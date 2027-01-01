import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';
import pool from '../config/mysql.js';
import { ARABIC_ALPHABET, ARABIC_LETTER_MAP } from '../data/arabicAlphabet.js';
import {
  ARABIC_READING_LEVELS,
  ARABIC_READING_LEVEL_MAP,
} from '../data/arabicReadingLessons.js';
import { DAILY_DUAS, ISLAMIC_LESSONS } from '../data/islamicCurriculum.js';
import {
  HIFZ_RECITERS,
  HIFZ_SURAH_MAP,
  QURAN_HIFZ_SURAHS,
  buildAyahAudioUrl,
  buildDailyHifzMission,
  computeNextReviewIntervalDays,
} from '../data/quranHifzSurahs.js';
import { requireParentPin, resolveOwnedStudent } from '../middleware/auth.js';
import { requireFeature } from '../middleware/featureGate.js';
import { ensureAuthHygieneSchema } from './auth.js';
import { checkDailyFeatureQuota } from '../services/aiCache.js';
import { evaluateHifzRecitation } from '../services/hifzEvaluator.js';
import { getPlatformConfig } from '../services/platformConfig.js';
import { awardStarsAndCheckBadges } from '../services/rewardsEngine.js';
import { evaluateQuizScore } from '../utils/quizScoring.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '..', 'uploads');

const audioUpload = multer({
  dest: uploadsDir,
  limits: { fileSize: 15 * 1024 * 1024 },
});

const router = express.Router();

export function canAccessIslamicStudies({ role = 'parent', islamicStudiesEnabled = false } = {}) {
  if (role === 'owner' || role === 'admin') {
    return true;
  }
  return Boolean(islamicStudiesEnabled);
}

router.use(async (req, res, next) => {
  try {
    const role = req.parent?.role || 'parent';
    if (role === 'owner' || role === 'admin') {
      return next();
    }
    await ensureAuthHygieneSchema();
    const [[row]] = await pool.query(
      'SELECT islamic_studies_enabled FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    if (!canAccessIslamicStudies({ role, islamicStudiesEnabled: Boolean(row?.islamic_studies_enabled) })) {
      return res.status(403).json({
        error: 'Islamic Studies is an optional curriculum. A parent can turn it on anytime in the Parent Dashboard.',
        code: 'ISLAMIC_OPT_IN_REQUIRED',
      });
    }
    return next();
  } catch (err) {
    return next(err);
  }
});

let islamicTablesEnsured = false;

export async function ensureIslamicTables() {
  if (islamicTablesEnsured) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS student_islamic_settings (
      student_id INT UNSIGNED NOT NULL,
      daily_ayat_goal TINYINT UNSIGNED NOT NULL DEFAULT 1,
      reciter_id VARCHAR(40) NOT NULL DEFAULT 'husary_muallim',
      active_surah_number SMALLINT UNSIGNED NOT NULL DEFAULT 108,
      assigned_surah_number SMALLINT UNSIGNED NULL,
      assigned_lesson_slug VARCHAR(80) NULL,
      assigned_phrase_id VARCHAR(80) NULL,
      assigned_qaida_id VARCHAR(80) NULL,
      assigned_note VARCHAR(240) NULL,
      lock_assignment BOOLEAN NOT NULL DEFAULT FALSE,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (student_id),
      CONSTRAINT fk_islamic_settings_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Idempotent migration if table was created before parent assignment columns existed
  try {
    const [cols] = await pool.query(
      `SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'student_islamic_settings'
         AND COLUMN_NAME IN ('assigned_surah_number', 'assigned_qaida_id', 'assigned_phrase_id')`
    );
    const existingCols = new Set(cols.map((c) => c.COLUMN_NAME));
    if (!existingCols.has('assigned_surah_number')) {
      await pool.query(`
        ALTER TABLE student_islamic_settings
          ADD COLUMN assigned_surah_number SMALLINT UNSIGNED NULL AFTER active_surah_number,
          ADD COLUMN assigned_lesson_slug VARCHAR(80) NULL AFTER assigned_surah_number,
          ADD COLUMN assigned_phrase_id VARCHAR(80) NULL AFTER assigned_lesson_slug,
          ADD COLUMN assigned_qaida_id VARCHAR(80) NULL AFTER assigned_phrase_id,
          ADD COLUMN assigned_note VARCHAR(240) NULL AFTER assigned_qaida_id,
          ADD COLUMN lock_assignment BOOLEAN NOT NULL DEFAULT FALSE AFTER assigned_note
      `);
    } else {
      if (!existingCols.has('assigned_qaida_id')) {
        await pool.query(`
          ALTER TABLE student_islamic_settings
            ADD COLUMN assigned_qaida_id VARCHAR(80) NULL AFTER assigned_lesson_slug
        `);
      }
      if (!existingCols.has('assigned_phrase_id')) {
        await pool.query(`
          ALTER TABLE student_islamic_settings
            ADD COLUMN assigned_phrase_id VARCHAR(80) NULL AFTER assigned_lesson_slug
        `);
      }
    }
  } catch {
    // Non-fatal if DB is still initializing
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS islamic_progress (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      student_id INT UNSIGNED NOT NULL,
      item_type ENUM('letter', 'lesson', 'dua', 'qaida') NOT NULL,
      item_key VARCHAR(80) NOT NULL,
      mastered BOOLEAN NOT NULL DEFAULT FALSE,
      practice_count INT UNSIGNED NOT NULL DEFAULT 1,
      best_score INT UNSIGNED NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_islamic_student_item (student_id, item_type, item_key),
      KEY idx_islamic_student_type (student_id, item_type),
      CONSTRAINT fk_islamic_progress_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Idempotent migration: add 'qaida' to islamic_progress.item_type ENUM if needed
  try {
    const [[enumCol]] = await pool.query(
      `SELECT COLUMN_TYPE
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'islamic_progress'
         AND COLUMN_NAME = 'item_type' LIMIT 1`
    );
    if (enumCol && !String(enumCol.COLUMN_TYPE || '').includes("'qaida'")) {
      await pool.query(
        `ALTER TABLE islamic_progress
         MODIFY COLUMN item_type ENUM('letter', 'lesson', 'dua', 'qaida') NOT NULL`
      );
    }
  } catch {
    // Non-fatal if DB is still initializing
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS quran_hifz_progress (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      student_id INT UNSIGNED NOT NULL,
      surah_number SMALLINT UNSIGNED NOT NULL,
      ayah_number SMALLINT UNSIGNED NOT NULL,
      memorized BOOLEAN NOT NULL DEFAULT FALSE,
      repetitions INT UNSIGNED NOT NULL DEFAULT 0,
      review_count INT UNSIGNED NOT NULL DEFAULT 0,
      memorized_at TIMESTAMP NULL,
      last_reviewed_at TIMESTAMP NULL,
      next_review_at TIMESTAMP NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_hifz_student_ayah (student_id, surah_number, ayah_number),
      KEY idx_hifz_student_review (student_id, memorized, next_review_at),
      CONSTRAINT fk_hifz_progress_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  islamicTablesEnsured = true;
}

function findRepeatLineById(phraseId) {
  const id = String(phraseId || '').trim();
  if (!id) return null;
  for (const lesson of ISLAMIC_LESSONS) {
    if (!Array.isArray(lesson.repeatLines)) continue;
    const line = lesson.repeatLines.find((ln) => ln.id === id);
    if (line) return { lesson, line };
  }
  return null;
}

export function buildAssignmentSummary({
  settings,
  surahProgressSummary = [],
  completedLessons = new Set(),
  completedQaida = new Set(),
}) {
  const assignedSurah = settings.assignedSurahNumber
    ? surahProgressSummary.find((s) => s.surahNumber === settings.assignedSurahNumber) || null
    : null;
  const phraseMatch = settings.assignedPhraseId ? findRepeatLineById(settings.assignedPhraseId) : null;
  const assignedLesson = settings.assignedLessonSlug
    ? ISLAMIC_LESSONS.find((l) => l.slug === settings.assignedLessonSlug) || null
    : phraseMatch?.lesson || null;
  const assignedPhrase =
    phraseMatch && assignedLesson && phraseMatch.lesson.slug === assignedLesson.slug
      ? phraseMatch.line
      : null;
  const assignedQaida = settings.assignedQaidaId
    ? ARABIC_READING_LEVEL_MAP.get(settings.assignedQaidaId) || null
    : null;

  return {
    hasAssignment: Boolean(
      assignedSurah || assignedLesson || assignedPhrase || assignedQaida || settings.assignedNote
    ),
    assignedSurahNumber: assignedSurah ? assignedSurah.surahNumber : null,
    assignedSurahName: assignedSurah ? assignedSurah.name : null,
    assignedSurahEmoji: assignedSurah ? assignedSurah.emoji : null,
    assignedSurahMemorized: assignedSurah ? assignedSurah.memorizedCount : 0,
    assignedSurahTotal: assignedSurah ? assignedSurah.totalAyat : 0,
    assignedSurahCompleted: assignedSurah ? Boolean(assignedSurah.completed) : false,
    assignedLessonSlug: assignedLesson ? assignedLesson.slug : null,
    assignedLessonTitle: assignedLesson ? assignedLesson.title : null,
    assignedLessonEmoji: assignedLesson ? assignedLesson.emoji : null,
    assignedLessonCompleted: assignedLesson ? completedLessons.has(assignedLesson.slug) : false,
    assignedPhraseId: assignedPhrase ? assignedPhrase.id : null,
    assignedPhraseLabel: assignedPhrase
      ? assignedPhrase.positionLabel || assignedPhrase.transliteration
      : null,
    assignedQaidaId: assignedQaida ? assignedQaida.id : null,
    assignedQaidaTitle: assignedQaida ? `${assignedQaida.badge}: ${assignedQaida.title}` : null,
    assignedQaidaEmoji: assignedQaida ? assignedQaida.emoji : null,
    assignedQaidaCompleted: assignedQaida ? completedQaida.has(assignedQaida.id) : false,
    assignedNote: settings.assignedNote || '',
    lockAssignment: Boolean(settings.lockAssignment),
  };
}

async function getStudentIslamicSettings(studentId) {
  await ensureIslamicTables();
  const [[row]] = await pool.query(
    `SELECT daily_ayat_goal, reciter_id, active_surah_number,
            assigned_surah_number, assigned_lesson_slug, assigned_phrase_id, assigned_qaida_id, assigned_note, lock_assignment
     FROM student_islamic_settings
     WHERE student_id = ? LIMIT 1`,
    [studentId]
  );
  if (row) {
    const assignedSurahNumber =
      row.assigned_surah_number && HIFZ_SURAH_MAP.has(Number(row.assigned_surah_number))
        ? Number(row.assigned_surah_number)
        : null;
    const phraseMatch = row.assigned_phrase_id ? findRepeatLineById(row.assigned_phrase_id) : null;
    const assignedLessonSlug =
      row.assigned_lesson_slug && ISLAMIC_LESSONS.some((l) => l.slug === row.assigned_lesson_slug)
        ? row.assigned_lesson_slug
        : phraseMatch
        ? phraseMatch.lesson.slug
        : null;
    const assignedPhraseId =
      phraseMatch && phraseMatch.lesson.slug === assignedLessonSlug ? phraseMatch.line.id : null;
    const assignedQaidaId =
      row.assigned_qaida_id && ARABIC_READING_LEVEL_MAP.has(String(row.assigned_qaida_id))
        ? String(row.assigned_qaida_id)
        : null;
    const lockAssignment = Boolean(row.lock_assignment);
    const activeSurahNumber = assignedSurahNumber
      ? assignedSurahNumber
      : HIFZ_SURAH_MAP.has(Number(row.active_surah_number))
      ? Number(row.active_surah_number)
      : 108;

    return {
      dailyAyatGoal: Number(row.daily_ayat_goal) === 2 ? 2 : 1,
      reciterId: HIFZ_RECITERS.some((r) => r.id === row.reciter_id) ? row.reciter_id : 'husary_muallim',
      activeSurahNumber,
      assignedSurahNumber,
      assignedLessonSlug,
      assignedPhraseId,
      assignedQaidaId,
      assignedNote: row.assigned_note ? String(row.assigned_note) : '',
      lockAssignment,
    };
  }
  return {
    dailyAyatGoal: 1,
    reciterId: 'husary_muallim',
    activeSurahNumber: 108,
    assignedSurahNumber: null,
    assignedLessonSlug: null,
    assignedPhraseId: null,
    assignedQaidaId: null,
    assignedNote: '',
    lockAssignment: false,
  };
}

/**
 * GET /api/islamic/overview?studentId=...
 * Returns the student's Arabic Alphabet mastery, Daily 1–2 Ayat Hifz mission + surah ladder,
 * grade-relevant K–6 Islamic lessons, and Daily Duas progress.
 */
router.get('/overview', async (req, res, next) => {
  try {
    await ensureIslamicTables();
    const student = await resolveOwnedStudent(req.query.studentId, req.parent.id);
    const [settings, [progressRows], [hifzRows]] = await Promise.all([
      getStudentIslamicSettings(student.id),
      pool.query(
        'SELECT item_type, item_key, mastered, practice_count, best_score FROM islamic_progress WHERE student_id = ?',
        [student.id]
      ),
      pool.query(
        `SELECT surah_number, ayah_number, memorized, repetitions, review_count,
                memorized_at, last_reviewed_at, next_review_at
         FROM quran_hifz_progress
         WHERE student_id = ?`,
        [student.id]
      ),
    ]);

    const letterProgress = new Map();
    const qaidaProgress = new Map();
    const completedLessons = new Set();
    const completedQaida = new Set();
    const memorizedDuas = new Set();

    for (const row of progressRows) {
      if (row.item_type === 'letter') {
        letterProgress.set(row.item_key, {
          mastered: Boolean(row.mastered),
          practiceCount: Number(row.practice_count || 0),
        });
      } else if (row.item_type === 'qaida') {
        qaidaProgress.set(row.item_key, {
          mastered: Boolean(row.mastered),
          practiceCount: Number(row.practice_count || 0),
          bestScore: row.best_score !== null && row.best_score !== undefined ? Number(row.best_score) : null,
        });
        if (row.mastered) {
          completedQaida.add(row.item_key);
        }
      } else if (row.item_type === 'lesson' && row.mastered) {
        completedLessons.add(row.item_key);
      } else if (row.item_type === 'dua' && row.mastered) {
        memorizedDuas.add(row.item_key);
      }
    }

    const alphabet = ARABIC_ALPHABET.map((item) => {
      const p = letterProgress.get(item.id);
      return {
        ...item,
        mastered: Boolean(p?.mastered),
        practiceCount: Number(p?.practiceCount || 0),
      };
    });

    const qaida = ARABIC_READING_LEVELS.map((level) => {
      const p = qaidaProgress.get(level.id);
      return {
        ...level,
        mastered: Boolean(p?.mastered),
        practiceCount: Number(p?.practiceCount || 0),
        bestScore: p?.bestScore ?? null,
      };
    });

    const hifzMission = buildDailyHifzMission({
      activeSurahNumber: settings.activeSurahNumber,
      dailyAyatGoal: settings.dailyAyatGoal,
      reciterId: settings.reciterId,
      progressRows: hifzRows,
    });

    const surahProgressSummary = QURAN_HIFZ_SURAHS.map((s) => {
      const memCount = hifzRows.filter(
        (r) => Number(r.surah_number) === s.surahNumber && Boolean(r.memorized)
      ).length;
      return {
        surahNumber: s.surahNumber,
        order: s.order,
        slug: s.slug,
        name: s.name,
        arabicName: s.arabicName,
        meaning: s.meaning,
        levelLabel: s.levelLabel,
        emoji: s.emoji,
        totalAyat: s.ayat.length,
        memorizedCount: memCount,
        completed: memCount >= s.ayat.length,
      };
    });

    const lessons = ISLAMIC_LESSONS.map((lesson) => ({
      ...lesson,
      completed: completedLessons.has(lesson.slug),
      recommendedForGrade:
        student.grade_level >= lesson.minGrade && student.grade_level <= lesson.maxGrade,
    }));

    const duas = DAILY_DUAS.map((dua) => ({
      ...dua,
      memorized: memorizedDuas.has(dua.id),
    }));

    const assignment = buildAssignmentSummary({
      settings,
      surahProgressSummary,
      completedLessons,
      completedQaida,
    });

    return res.json({
      student: {
        id: student.id,
        name: student.name,
        gradeLevel: student.grade_level,
      },
      settings,
      assignment,
      reciters: HIFZ_RECITERS,
      stats: {
        lettersMastered: alphabet.filter((l) => l.mastered).length,
        totalLetters: alphabet.length,
        qaidaMastered: qaida.filter((q) => q.mastered).length,
        totalQaidaLevels: qaida.length,
        ayatMemorized: hifzRows.filter((r) => Boolean(r.memorized)).length,
        surahsCompleted: surahProgressSummary.filter((s) => s.completed).length,
        lessonsCompleted: completedLessons.size,
        duasMemorized: memorizedDuas.size,
      },
      alphabet,
      qaida,
      hifz: {
        mission: hifzMission,
        surahs: surahProgressSummary,
      },
      lessons,
      duas,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PUT /api/islamic/settings
 * Updates the student's daily ayat goal (1 or 2/day), reciter, or active Surah.
 * When `lockAssignment` is enabled by a parent, the child can still switch reciters
 * but cannot change the assigned Surah or daily ayat goal without Parent PIN.
 */
router.put('/settings', async (req, res, next) => {
  try {
    await ensureIslamicTables();
    const student = await resolveOwnedStudent(req.body?.studentId, req.parent.id);
    const current = await getStudentIslamicSettings(student.id);

    if (current.lockAssignment) {
      const wantsGoalChange =
        req.body?.dailyAyatGoal !== undefined &&
        (Number(req.body.dailyAyatGoal) === 2 ? 2 : 1) !== current.dailyAyatGoal;
      const wantsSurahChange =
        req.body?.activeSurahNumber !== undefined &&
        current.assignedSurahNumber &&
        Number(req.body.activeSurahNumber) !== current.assignedSurahNumber;
      if (wantsGoalChange || wantsSurahChange) {
        return res.status(403).json({
          error: 'Your parent locked this Surah & daily goal in the Parent Dashboard. Ask Mom or Dad to change it!',
          code: 'ASSIGNMENT_LOCKED',
        });
      }
    }

    const dailyAyatGoal =
      req.body?.dailyAyatGoal !== undefined
        ? Number(req.body.dailyAyatGoal) === 2
          ? 2
          : 1
        : current.dailyAyatGoal;

    const reciterId =
      req.body?.reciterId && HIFZ_RECITERS.some((r) => r.id === req.body.reciterId)
        ? req.body.reciterId
        : current.reciterId;

    const activeSurahNumber = current.assignedSurahNumber
      ? current.assignedSurahNumber
      : req.body?.activeSurahNumber !== undefined &&
        HIFZ_SURAH_MAP.has(Number(req.body.activeSurahNumber))
      ? Number(req.body.activeSurahNumber)
      : current.activeSurahNumber;

    await pool.query(
      `INSERT INTO student_islamic_settings (student_id, daily_ayat_goal, reciter_id, active_surah_number)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         daily_ayat_goal = VALUES(daily_ayat_goal),
         reciter_id = VALUES(reciter_id),
         active_surah_number = VALUES(active_surah_number)`,
      [student.id, dailyAyatGoal, reciterId, activeSurahNumber]
    );

    const [hifzRows] = await pool.query(
      `SELECT surah_number, ayah_number, memorized, repetitions, review_count,
              memorized_at, last_reviewed_at, next_review_at
       FROM quran_hifz_progress
       WHERE student_id = ?`,
      [student.id]
    );

    const mission = buildDailyHifzMission({
      activeSurahNumber,
      dailyAyatGoal,
      reciterId,
      progressRows: hifzRows,
    });

    return res.json({
      settings: {
        ...current,
        dailyAyatGoal,
        reciterId,
        activeSurahNumber,
      },
      mission,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PUT /api/islamic/assignment
 * Parent-PIN-protected endpoint to assign a specific Surah and/or Islamic lesson
 * (plus daily ayat goal, reciter, optional note, and optional lock) to a child.
 */
router.put('/assignment', requireParentPin, async (req, res, next) => {
  try {
    await ensureIslamicTables();
    const student = await resolveOwnedStudent(req.body?.studentId, req.parent.id);
    const current = await getStudentIslamicSettings(student.id);

    const rawSurah = req.body?.assignedSurahNumber;
    const assignedSurahNumber =
      rawSurah === null || rawSurah === '' || rawSurah === 0
        ? null
        : rawSurah !== undefined && HIFZ_SURAH_MAP.has(Number(rawSurah))
        ? Number(rawSurah)
        : current.assignedSurahNumber;

    const rawLesson = req.body?.assignedLessonSlug;
    let assignedLessonSlug =
      rawLesson === null || rawLesson === ''
        ? null
        : rawLesson !== undefined && ISLAMIC_LESSONS.some((l) => l.slug === String(rawLesson))
        ? String(rawLesson)
        : current.assignedLessonSlug;

    const rawPhrase = req.body?.assignedPhraseId;
    let assignedPhraseId =
      rawPhrase === null || rawPhrase === ''
        ? null
        : rawPhrase !== undefined
        ? findRepeatLineById(rawPhrase)?.line.id || null
        : current.assignedPhraseId;

    if (assignedPhraseId) {
      const phraseMatch = findRepeatLineById(assignedPhraseId);
      if (!phraseMatch) {
        assignedPhraseId = null;
      } else if (!assignedLessonSlug) {
        assignedLessonSlug = phraseMatch.lesson.slug;
      } else if (phraseMatch.lesson.slug !== assignedLessonSlug) {
        assignedPhraseId = null;
      }
    }

    const rawQaida = req.body?.assignedQaidaId;
    const assignedQaidaId =
      rawQaida === null || rawQaida === ''
        ? null
        : rawQaida !== undefined && ARABIC_READING_LEVEL_MAP.has(String(rawQaida))
        ? String(rawQaida)
        : current.assignedQaidaId;

    const assignedNote =
      req.body?.assignedNote !== undefined
        ? String(req.body.assignedNote || '').trim().slice(0, 240)
        : current.assignedNote;

    const dailyAyatGoal =
      req.body?.dailyAyatGoal !== undefined
        ? Number(req.body.dailyAyatGoal) === 2
          ? 2
          : 1
        : current.dailyAyatGoal;

    const reciterId =
      req.body?.reciterId && HIFZ_RECITERS.some((r) => r.id === req.body.reciterId)
        ? req.body.reciterId
        : current.reciterId;

    const lockAssignment =
      req.body?.lockAssignment !== undefined
        ? Boolean(req.body.lockAssignment)
        : current.lockAssignment;

    const activeSurahNumber = assignedSurahNumber || current.activeSurahNumber || 108;

    await pool.query(
      `INSERT INTO student_islamic_settings (
         student_id, daily_ayat_goal, reciter_id, active_surah_number,
         assigned_surah_number, assigned_lesson_slug, assigned_phrase_id, assigned_qaida_id, assigned_note, lock_assignment
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         daily_ayat_goal = VALUES(daily_ayat_goal),
         reciter_id = VALUES(reciter_id),
         active_surah_number = VALUES(active_surah_number),
         assigned_surah_number = VALUES(assigned_surah_number),
         assigned_lesson_slug = VALUES(assigned_lesson_slug),
         assigned_phrase_id = VALUES(assigned_phrase_id),
         assigned_qaida_id = VALUES(assigned_qaida_id),
         assigned_note = VALUES(assigned_note),
         lock_assignment = VALUES(lock_assignment)`,
      [
        student.id,
        dailyAyatGoal,
        reciterId,
        activeSurahNumber,
        assignedSurahNumber,
        assignedLessonSlug,
        assignedPhraseId,
        assignedQaidaId,
        assignedNote || null,
        lockAssignment ? 1 : 0,
      ]
    );

    const [[progressRows], [hifzRows]] = await Promise.all([
      pool.query(
        `SELECT item_type, item_key FROM islamic_progress
         WHERE student_id = ? AND item_type IN ('lesson', 'qaida') AND mastered = TRUE`,
        [student.id]
      ),
      pool.query(
        `SELECT surah_number, ayah_number, memorized, repetitions, review_count,
                memorized_at, last_reviewed_at, next_review_at
         FROM quran_hifz_progress
         WHERE student_id = ?`,
        [student.id]
      ),
    ]);

    const completedLessons = new Set(
      progressRows.filter((r) => r.item_type === 'lesson').map((r) => r.item_key)
    );
    const completedQaida = new Set(
      progressRows.filter((r) => r.item_type === 'qaida').map((r) => r.item_key)
    );
    const surahProgressSummary = QURAN_HIFZ_SURAHS.map((s) => {
      const memCount = hifzRows.filter(
        (r) => Number(r.surah_number) === s.surahNumber && Boolean(r.memorized)
      ).length;
      return {
        surahNumber: s.surahNumber,
        name: s.name,
        emoji: s.emoji,
        totalAyat: s.ayat.length,
        memorizedCount: memCount,
        completed: memCount >= s.ayat.length,
      };
    });

    const nextSettings = {
      dailyAyatGoal,
      reciterId,
      activeSurahNumber,
      assignedSurahNumber,
      assignedLessonSlug,
      assignedPhraseId,
      assignedQaidaId,
      assignedNote,
      lockAssignment,
    };
    const assignment = buildAssignmentSummary({
      settings: nextSettings,
      surahProgressSummary,
      completedLessons,
      completedQaida,
    });
    const mission = buildDailyHifzMission({
      activeSurahNumber,
      dailyAyatGoal,
      reciterId,
      progressRows: hifzRows,
    });

    return res.json({
      settings: nextSettings,
      assignment,
      mission,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/islamic/alphabet/practice
 * Records letter tracing or quiz mastery and awards stars.
 */
router.post('/alphabet/practice', async (req, res, next) => {
  try {
    await ensureIslamicTables();
    const student = await resolveOwnedStudent(req.body?.studentId, req.parent.id);
    const letterId = String(req.body?.letterId || '').trim().toLowerCase();
    const mastered = Boolean(req.body?.mastered);

    if (!ARABIC_LETTER_MAP.has(letterId)) {
      return res.status(400).json({ error: 'Unknown Arabic letter ID.' });
    }

    const [[existing]] = await pool.query(
      `SELECT mastered FROM islamic_progress
       WHERE student_id = ? AND item_type = 'letter' AND item_key = ? LIMIT 1`,
      [student.id, letterId]
    );
    const wasMastered = Boolean(existing?.mastered);

    await pool.query(
      `INSERT INTO islamic_progress (student_id, item_type, item_key, mastered, practice_count)
       VALUES (?, 'letter', ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         mastered = GREATEST(mastered, VALUES(mastered)),
         practice_count = practice_count + 1`,
      [student.id, letterId, mastered ? 1 : 0]
    );

    const starsAwarded = !wasMastered && mastered ? 10 : 3;
    const reward = await awardStarsAndCheckBadges(student.id, starsAwarded);

    return res.json({
      letterId,
      mastered: wasMastered || mastered,
      starsAwarded,
      reward,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * Shared helper to record an Ayat as memorized (or reviewed), schedule next Muraja'ah,
 * and award stars (+15 first time, +8 review, +40 when completing the whole Surah).
 */
async function recordHifzAyatProgress({ studentId, surah, ayahNumber, repetitions = 3, isReview = false }) {
  const [[existing]] = await pool.query(
    `SELECT memorized, review_count FROM quran_hifz_progress
     WHERE student_id = ? AND surah_number = ? AND ayah_number = ? LIMIT 1`,
    [studentId, surah.surahNumber, ayahNumber]
  );

  const wasMemorized = Boolean(existing?.memorized);
  const nextReviewCount = wasMemorized || isReview ? Number(existing?.review_count || 0) + 1 : 0;
  const intervalDays = computeNextReviewIntervalDays(nextReviewCount);
  const nextReviewAt = new Date(Date.now() + intervalDays * 24 * 3600 * 1000);

  await pool.query(
    `INSERT INTO quran_hifz_progress (
       student_id, surah_number, ayah_number, memorized, repetitions, review_count,
       memorized_at, last_reviewed_at, next_review_at
     ) VALUES (?, ?, ?, TRUE, ?, ?, NOW(), NOW(), ?)
     ON DUPLICATE KEY UPDATE
       memorized = TRUE,
       repetitions = repetitions + VALUES(repetitions),
       review_count = VALUES(review_count),
       memorized_at = COALESCE(memorized_at, NOW()),
       last_reviewed_at = NOW(),
       next_review_at = VALUES(next_review_at)`,
    [studentId, surah.surahNumber, ayahNumber, repetitions, nextReviewCount, nextReviewAt]
  );

  // Check if this completed the entire Surah for the first time
  const [surahRows] = await pool.query(
    `SELECT COUNT(*) AS cnt FROM quran_hifz_progress
     WHERE student_id = ? AND surah_number = ? AND memorized = TRUE`,
    [studentId, surah.surahNumber]
  );
  const surahCompletedNow = !wasMemorized && Number(surahRows[0]?.cnt || 0) >= surah.ayat.length;

  const starsAwarded = surahCompletedNow ? 40 : !wasMemorized ? 15 : 8;
  const reward = await awardStarsAndCheckBadges(studentId, starsAwarded);

  const [settings, [allHifzRows]] = await Promise.all([
    getStudentIslamicSettings(studentId),
    pool.query(
      `SELECT surah_number, ayah_number, memorized, repetitions, review_count,
              memorized_at, last_reviewed_at, next_review_at
       FROM quran_hifz_progress
       WHERE student_id = ?`,
      [studentId]
    ),
  ]);

  const mission = buildDailyHifzMission({
    activeSurahNumber: settings.activeSurahNumber,
    dailyAyatGoal: settings.dailyAyatGoal,
    reciterId: settings.reciterId,
    progressRows: allHifzRows,
  });

  return {
    wasMemorized,
    surahCompletedNow,
    nextReviewInDays: intervalDays,
    starsAwarded,
    reward,
    mission,
  };
}

/**
 * POST /api/islamic/hifz/ayat-complete
 * Parent/Teacher PIN protected: records an ayat memorized (or spaced review completed),
 * schedules next Muraja'ah date, and awards stars (plus a Surah-completion bonus!).
 */
router.post('/hifz/ayat-complete', requireParentPin, async (req, res, next) => {
  try {
    await ensureIslamicTables();
    const student = await resolveOwnedStudent(req.body?.studentId, req.parent.id);
    const surahNumber = Number(req.body?.surahNumber);
    const ayahNumber = Number(req.body?.ayahNumber);
    const repetitions = Math.max(1, Math.min(50, Math.round(Number(req.body?.repetitions || 3))));
    const isReview = Boolean(req.body?.isReview);

    const surah = HIFZ_SURAH_MAP.get(surahNumber);
    if (!surah || !surah.ayat.some((a) => a.number === ayahNumber)) {
      return res.status(400).json({ error: 'Invalid Surah or Ayat number.' });
    }

    const result = await recordHifzAyatProgress({
      studentId: student.id,
      surah,
      ayahNumber,
      repetitions,
      isReview,
    });

    return res.json({
      surahNumber,
      ayahNumber,
      surahCompletedNow: result.surahCompletedNow,
      nextReviewInDays: result.nextReviewInDays,
      starsAwarded: result.starsAwarded,
      reward: result.reward,
      mission: result.mission,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/islamic/hifz/evaluate
 * COPPA-safe transient AI evaluation of a child's Quran ayat recitation against verified Arabic text.
 * Uploaded audio is deleted immediately in `finally`.
 */
router.post(
  '/hifz/evaluate',
  requireFeature('ai_hifz_recitation_check'),
  audioUpload.single('audio'),
  async (req, res, next) => {
  const uploadedPath = req.file?.path;
  try {
    await ensureIslamicTables();
    const platformConfig = await getPlatformConfig();
    if (platformConfig?.modules?.ai_hifz_recitation_check?.enabled === false) {
      return res.status(403).json({
        error: 'AI Hifz Recitation Check is currently hidden by the administrator.',
        code: 'MODULE_DISABLED',
        moduleKey: 'ai_hifz_recitation_check',
      });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Please record your recitation first before checking.' });
    }

    const student = await resolveOwnedStudent(req.body?.studentId, req.parent.id);
    const surahNumber = Number(req.body?.surahNumber);
    const ayahNumber = Number(req.body?.ayahNumber);

    const surah = HIFZ_SURAH_MAP.get(surahNumber);
    const ayah = surah?.ayat.find((a) => a.number === ayahNumber);
    if (!surah || !ayah) {
      return res.status(400).json({ error: 'Invalid Surah or Ayat number.' });
    }

    const isStaff = req.parent?.role === 'owner' || req.parent?.role === 'admin';
    if (!isStaff) {
      const quota = await checkDailyFeatureQuota({
        parentId: req.parent.id,
        feature: 'hifz_evaluate',
        maxPerDay: Number(process.env.MAX_HIFZ_CHECKS_PER_DAY || 30),
      });
      if (!quota.allowed) {
        return res.status(429).json({
          error: `Daily AI recitation check limit (${quota.limit}/day) reached. You can still use "Record & Hear Myself" unlimited times!`,
          code: 'HIFZ_DAILY_QUOTA',
        });
      }
    }

    const audioBuffer = await fs.readFile(uploadedPath);
    if (!audioBuffer || audioBuffer.length < 300) {
      return res.status(400).json({
        error: 'Recording was too short. Hold and recite the ayat clearly, then tap Stop & Check!',
      });
    }

    const evaluation = await evaluateHifzRecitation({
      audioBuffer,
      mimeType: req.file.mimetype || 'audio/webm',
      mode: 'hifz',
      surahName: surah.name,
      ayahNumber: ayah.number,
      expectedArabic: ayah.arabic,
      expectedTransliteration: ayah.transliteration,
      gradeLevel: student.grade_level,
      studentName: student.name,
      parentId: req.parent.id,
      studentId: student.id,
    });

    // Award points & mark Ayat memorized automatically when AI recitation match is 90% or higher
    let progressResult = null;
    if (Number(evaluation.accuracyPct || 0) >= 90) {
      progressResult = await recordHifzAyatProgress({
        studentId: student.id,
        surah,
        ayahNumber,
        repetitions: 1,
        isReview: false,
      });
    }

    return res.json({
      surahNumber,
      ayahNumber,
      ...evaluation,
      autoMemorized: Boolean(progressResult),
      starsAwarded: progressResult?.starsAwarded || 0,
      surahCompletedNow: Boolean(progressResult?.surahCompletedNow),
      nextReviewInDays: progressResult?.nextReviewInDays || null,
      reward: progressResult?.reward || null,
      mission: progressResult?.mission || null,
    });
  } catch (err) {
    return next(err);
  } finally {
    if (uploadedPath) {
      await fs.unlink(uploadedPath).catch(() => {});
    }
  }
});

/**
 * POST /api/islamic/qaida/complete
 * Marks an Arabic Reading (Qaida) blending level mastered and awards stars.
 */
router.post('/qaida/complete', async (req, res, next) => {
  try {
    await ensureIslamicTables();
    const student = await resolveOwnedStudent(req.body?.studentId, req.parent.id);
    const levelId = String(req.body?.levelId || '').trim();
    const score = Math.max(0, Math.min(100, Math.round(Number(req.body?.score ?? 100))));

    const level = ARABIC_READING_LEVEL_MAP.get(levelId);
    if (!level) {
      return res.status(404).json({ error: 'Arabic reading (Qaida) level not found.' });
    }

    const [[existing]] = await pool.query(
      `SELECT mastered FROM islamic_progress
       WHERE student_id = ? AND item_type = 'qaida' AND item_key = ? LIMIT 1`,
      [student.id, levelId]
    );
    const wasDone = Boolean(existing?.mastered);
    const { passed, scorePct, requiredScorePct } = evaluateQuizScore({ scorePct: score });

    await pool.query(
      `INSERT INTO islamic_progress (student_id, item_type, item_key, mastered, practice_count, best_score)
       VALUES (?, 'qaida', ?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE
         mastered = GREATEST(mastered, VALUES(mastered)),
         practice_count = practice_count + 1,
         best_score = GREATEST(COALESCE(best_score, 0), VALUES(best_score))`,
      [student.id, levelId, passed ? 1 : 0, scorePct]
    );

    const starsAwarded = passed ? (wasDone ? 5 : 15) : 0;
    const reward = passed ? await awardStarsAndCheckBadges(student.id, starsAwarded) : null;

    return res.json({
      levelId,
      score: scorePct,
      passed,
      requiredScorePct,
      mastered: wasDone || passed,
      starsAwarded,
      reward,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/islamic/qaida/evaluate
 * COPPA-safe transient AI audio check for reading a single joined Arabic Qaida word aloud.
 * Deletes temporary audio immediately in finally; never saves raw child audio.
 */
router.post('/qaida/evaluate', audioUpload.single('audio'), async (req, res, next) => {
  const uploadedPath = req.file?.path;
  try {
    await ensureIslamicTables();
    if (!uploadedPath) {
      return res.status(400).json({ error: 'Please record yourself reading the word first.' });
    }

    const student = await resolveOwnedStudent(req.body?.studentId, req.parent.id);
    const levelId = String(req.body?.levelId || '').trim();
    const wordId = String(req.body?.wordId || '').trim();

    const level = ARABIC_READING_LEVEL_MAP.get(levelId);
    const word = level?.words.find((w) => w.id === wordId);
    if (!level || !word) {
      return res.status(400).json({ error: 'Invalid Qaida reading level or word.' });
    }

    const isStaff = req.parent?.role === 'owner' || req.parent?.role === 'admin';
    if (!isStaff) {
      const quota = await checkDailyFeatureQuota({
        parentId: req.parent.id,
        feature: 'hifz_evaluate',
        maxPerDay: Number(process.env.MAX_HIFZ_CHECKS_PER_DAY || 30),
      });
      if (!quota.allowed) {
        return res.status(429).json({
          error: `Daily AI pronunciation check limit (${quota.limit}/day) reached. You can still tap Hear Word & play quizzes unlimited times!`,
          code: 'HIFZ_DAILY_QUOTA',
        });
      }
    }

    const audioBuffer = await fs.readFile(uploadedPath);
    if (!audioBuffer || audioBuffer.length < 300) {
      return res.status(400).json({
        error: 'Recording was too short. Read the Arabic word clearly, then tap Stop & Check!',
      });
    }

    const evaluation = await evaluateHifzRecitation({
      audioBuffer,
      mimeType: req.file.mimetype || 'audio/webm',
      mode: 'qaida',
      surahName: `${level.badge}: ${level.title}`,
      ayahNumber: 1,
      expectedArabic: word.arabic,
      expectedTransliteration: word.transliteration,
      gradeLevel: student.grade_level,
      studentName: student.name,
      parentId: req.parent.id,
      studentId: student.id,
    });

    return res.json({
      levelId,
      wordId,
      ...evaluation,
    });
  } catch (err) {
    return next(err);
  } finally {
    if (uploadedPath) {
      await fs.unlink(uploadedPath).catch(() => {});
    }
  }
});

/**
 * POST /api/islamic/lessons/evaluate-phrase
 * COPPA-safe transient AI audio check for repeating a single Arabic phrase from an
 * Islamic lesson (e.g., Azan or Iqamat repeatLines). Deletes temp audio immediately in finally.
 */
router.post('/lessons/evaluate-phrase', audioUpload.single('audio'), async (req, res, next) => {
  const uploadedPath = req.file?.path;
  try {
    await ensureIslamicTables();
    if (!uploadedPath) {
      return res.status(400).json({ error: 'Please record yourself repeating the phrase first.' });
    }

    const student = await resolveOwnedStudent(req.body?.studentId, req.parent.id);
    const slug = String(req.body?.slug || '').trim();
    const lineId = String(req.body?.lineId || '').trim();

    const lesson = ISLAMIC_LESSONS.find((l) => l.slug === slug);
    const line = lesson?.repeatLines?.find((ln) => ln.id === lineId);
    if (!lesson || !line) {
      return res.status(400).json({ error: 'Invalid lesson or phrase ID.' });
    }

    const isStaff = req.parent?.role === 'owner' || req.parent?.role === 'admin';
    if (!isStaff) {
      const quota = await checkDailyFeatureQuota({
        parentId: req.parent.id,
        feature: 'hifz_evaluate',
        maxPerDay: Number(process.env.MAX_HIFZ_CHECKS_PER_DAY || 30),
      });
      if (!quota.allowed) {
        return res.status(429).json({
          error: `Daily AI pronunciation check limit (${quota.limit}/day) reached. You can still listen & record yourself unlimited times!`,
          code: 'HIFZ_DAILY_QUOTA',
        });
      }
    }

    const audioBuffer = await fs.readFile(uploadedPath);
    if (!audioBuffer || audioBuffer.length < 300) {
      return res.status(400).json({
        error: 'Recording was too short. Repeat the Arabic phrase clearly, then tap Stop & Check!',
      });
    }

    const evaluation = await evaluateHifzRecitation({
      audioBuffer,
      mimeType: req.file.mimetype || 'audio/webm',
      mode: 'hifz',
      surahName: lesson.title,
      ayahNumber: Number(line.step || 1),
      expectedArabic: line.arabic,
      expectedTransliteration: line.transliteration,
      gradeLevel: student.grade_level,
      studentName: student.name,
      parentId: req.parent.id,
      studentId: student.id,
    });

    return res.json({
      slug,
      lineId,
      ...evaluation,
    });
  } catch (err) {
    return next(err);
  } finally {
    if (uploadedPath) {
      await fs.unlink(uploadedPath).catch(() => {});
    }
  }
});

/**
 * POST /api/islamic/lessons/complete
 * Marks a K–6 Islamic Studies lesson completed and awards stars.
 */
router.post('/lessons/complete', async (req, res, next) => {
  try {
    await ensureIslamicTables();
    const student = await resolveOwnedStudent(req.body?.studentId, req.parent.id);
    const slug = String(req.body?.slug || '').trim();
    const score = Math.max(0, Math.min(100, Math.round(Number(req.body?.score ?? 100))));

    const lesson = ISLAMIC_LESSONS.find((l) => l.slug === slug);
    if (!lesson) {
      return res.status(404).json({ error: 'Islamic Studies lesson not found.' });
    }

    const [[existing]] = await pool.query(
      `SELECT mastered FROM islamic_progress
       WHERE student_id = ? AND item_type = 'lesson' AND item_key = ? LIMIT 1`,
      [student.id, slug]
    );
    const wasDone = Boolean(existing?.mastered);
    const { passed, scorePct, requiredScorePct } = evaluateQuizScore({ scorePct: score });

    await pool.query(
      `INSERT INTO islamic_progress (student_id, item_type, item_key, mastered, practice_count, best_score)
       VALUES (?, 'lesson', ?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE
         mastered = GREATEST(mastered, VALUES(mastered)),
         practice_count = practice_count + 1,
         best_score = GREATEST(COALESCE(best_score, 0), VALUES(best_score))`,
      [student.id, slug, passed ? 1 : 0, scorePct]
    );

    const starsAwarded = passed ? (wasDone ? 5 : 20) : 0;
    const reward = passed ? await awardStarsAndCheckBadges(student.id, starsAwarded) : null;

    return res.json({
      slug,
      score: scorePct,
      passed,
      requiredScorePct,
      completed: wasDone || passed,
      starsAwarded,
      reward,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/islamic/duas/toggle
 * Toggles a Daily Dua memorized status and awards stars on first memorization.
 */
router.post('/duas/toggle', async (req, res, next) => {
  try {
    await ensureIslamicTables();
    const student = await resolveOwnedStudent(req.body?.studentId, req.parent.id);
    const duaId = String(req.body?.duaId || '').trim();
    const memorized = Boolean(req.body?.memorized);

    const dua = DAILY_DUAS.find((d) => d.id === duaId);
    if (!dua) {
      return res.status(404).json({ error: 'Daily Dua not found.' });
    }

    const [[existing]] = await pool.query(
      `SELECT mastered FROM islamic_progress
       WHERE student_id = ? AND item_type = 'dua' AND item_key = ? LIMIT 1`,
      [student.id, duaId]
    );
    const hadRecord = Boolean(existing);

    await pool.query(
      `INSERT INTO islamic_progress (student_id, item_type, item_key, mastered, practice_count)
       VALUES (?, 'dua', ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         mastered = VALUES(mastered),
         practice_count = practice_count + 1`,
      [student.id, duaId, memorized ? 1 : 0]
    );

    const starsAwarded = !hadRecord && memorized ? 10 : 0;
    const reward = starsAwarded > 0 ? await awardStarsAndCheckBadges(student.id, starsAwarded) : null;

    return res.json({
      duaId,
      memorized,
      starsAwarded,
      reward,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
