import express from 'express';
import pool from '../config/mysql.js';
import { requireParentPin, resolveEffectiveRole, resolveOwnedStudent } from '../middleware/auth.js';
import { checkPinLockout, clearPinFailures, recordPinFailure } from '../middleware/security.js';
import { getAiUsageSummary } from '../services/aiCache.js';
import { getSubscriptionStatus } from '../services/billingService.js';
import {
  buildFamilyTodaySummary,
  buildStudentDailyActivity,
} from '../services/dailyActivityBuilder.js';
import {
  generateParentEmailPreview,
  getParentEmailPreferences,
  saveParentEmailPreferences,
  sendParentProgressEmail,
} from '../services/emailScheduler.js';
import { awardStarsAndCheckBadges, mapStudentRow } from '../services/rewardsEngine.js';
import { verifySecret } from '../utils/password.js';
import { PASSED_SCORE_SQL } from '../utils/quizScoring.js';

const router = express.Router();

function safeJsonParse(value, fallback = []) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

/**
 * GET /api/dashboard/students
 * Lists all elementary student profiles belonging to the authenticated parent.
 */
router.get('/students', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM students WHERE parent_id = ? ORDER BY id ASC',
      [req.parent.id]
    );
    res.json({ students: rows.map(mapStudentRow) });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/dashboard/students
 * Creates a new child profile under the authenticated parent.
 * First-child onboarding (0 existing children) is allowed without a PIN token;
 * adding additional children requires an unlocked Parent PIN session.
 */
router.post('/students', async (req, res, next) => {
  try {
    const parentId = req.parent.id;
    const [[childCnt]] = await pool.query('SELECT COUNT(*) AS cnt FROM students WHERE parent_id = ?', [parentId]);
    const existingCount = Number(childCnt?.cnt || 0);

    if (existingCount > 0) {
      const pinGatePassed = await new Promise((resolve) => {
        requireParentPin(req, res, () => resolve(true));
        if (res.headersSent) resolve(false);
      });
      if (!pinGatePassed || res.headersSent) return;
    }

    const name = String(req.body.name || '').trim();
    const gradeLevel = Number(req.body.gradeLevel ?? 3);
    const classroomGroup = String(req.body.classroomGroup || '').trim().slice(0, 80) || null;
    const avatarEmoji = String(req.body.avatarEmoji || '🦉').slice(0, 16);
    const avatarColor = String(req.body.avatarColor || '#2563EB').slice(0, 20);

    if (!name || name.length > 80) {
      return res.status(400).json({ error: 'Please enter a student name (1 to 80 characters).' });
    }
    if (Number.isNaN(gradeLevel) || gradeLevel < 0 || gradeLevel > 6) {
      return res.status(400).json({ error: 'Grade level must be between 0 (Kindergarten) and 6.' });
    }

    const [[parentRow]] = await pool.query('SELECT id, email, role FROM parents WHERE id = ? LIMIT 1', [parentId]);
    const effectiveRole = resolveEffectiveRole(parentRow || req.parent);
    const sub = await getSubscriptionStatus(parentId, effectiveRole);
    if (existingCount >= sub.maxChildren) {
      return res.status(403).json({
        error:
          effectiveRole === 'teacher'
            ? `Your classroom roster supports up to ${sub.maxChildren} student profiles.`
            : `Your current plan supports up to ${sub.maxChildren} child profiles. Upgrade to Family Pro in the Parent Dashboard to add up to 6 children.`,
      });
    }

    const [result] = await pool.query(
      `INSERT INTO students (parent_id, name, grade_level, classroom_group, avatar_emoji, avatar_color, stars_total, current_streak_days)
       VALUES (?, ?, ?, ?, ?, ?, 0, 0)`,
      [parentId, name, gradeLevel, classroomGroup, avatarEmoji, avatarColor]
    );

    const [rows] = await pool.query('SELECT * FROM students WHERE id = ?', [result.insertId]);
    return res.status(201).json({ student: mapStudentRow(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

const BULK_AVATAR_EMOJIS = ['🦉', '🦊', '🐼', '🦁', '🐸', '🦄', '🚀', '🌟', '🐻', '🐯'];
const BULK_AVATAR_COLORS = ['#2563EB', '#0D9488', '#D97706', '#E11D48', '#7C3AED', '#059669'];

/**
 * POST /api/dashboard/students/bulk
 * Creates multiple student profiles at once (ideal for Teachers adding a classroom roster).
 */
router.post('/students/bulk', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const parentId = req.parent.id;
    const [[childCnt]] = await conn.query('SELECT COUNT(*) AS cnt FROM students WHERE parent_id = ?', [parentId]);
    const existingCount = Number(childCnt?.cnt || 0);

    if (existingCount > 0) {
      const pinGatePassed = await new Promise((resolve) => {
        requireParentPin(req, res, () => resolve(true));
        if (res.headersSent) resolve(false);
      });
      if (!pinGatePassed || res.headersSent) return;
    }

    const rawList = Array.isArray(req.body?.students) ? req.body.students : [];
    if (rawList.length === 0) {
      return res.status(400).json({ error: 'Please provide at least one student to add.' });
    }

    const cleaned = [];
    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i] || {};
      const name = String(item.name || '').trim().slice(0, 80);
      if (!name) continue;
      const gradeLevel = Number(item.gradeLevel ?? req.body?.defaultGradeLevel ?? 3);
      if (Number.isNaN(gradeLevel) || gradeLevel < 0 || gradeLevel > 6) {
        return res.status(400).json({ error: `Invalid grade level for "${name}" (must be 0-6).` });
      }
      const classroomGroup =
        String(item.classroomGroup ?? req.body?.classroomGroup ?? '').trim().slice(0, 80) || null;
      const avatarEmoji = String(
        item.avatarEmoji || BULK_AVATAR_EMOJIS[(existingCount + i) % BULK_AVATAR_EMOJIS.length]
      ).slice(0, 16);
      const avatarColor = String(
        item.avatarColor || BULK_AVATAR_COLORS[(existingCount + i) % BULK_AVATAR_COLORS.length]
      ).slice(0, 20);

      cleaned.push({ name, gradeLevel, classroomGroup, avatarEmoji, avatarColor });
    }

    if (cleaned.length === 0) {
      return res.status(400).json({ error: 'Please enter at least one valid student name.' });
    }

    const [[parentRow]] = await conn.query('SELECT id, email, role FROM parents WHERE id = ? LIMIT 1', [parentId]);
    const effectiveRole = resolveEffectiveRole(parentRow || req.parent);
    const sub = await getSubscriptionStatus(parentId, effectiveRole);
    const remainingSlots = Math.max(0, sub.maxChildren - existingCount);

    if (cleaned.length > remainingSlots) {
      return res.status(403).json({
        error:
          remainingSlots === 0
            ? `Roster limit reached (${sub.maxChildren} students max).`
            : `You can add up to ${remainingSlots} more student(s) (limit: ${sub.maxChildren}).`,
      });
    }

    await conn.beginTransaction();
    const insertedIds = [];
    for (const s of cleaned) {
      const [result] = await conn.query(
        `INSERT INTO students (parent_id, name, grade_level, classroom_group, avatar_emoji, avatar_color, stars_total, current_streak_days)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0)`,
        [parentId, s.name, s.gradeLevel, s.classroomGroup, s.avatarEmoji, s.avatarColor]
      );
      insertedIds.push(result.insertId);
    }
    await conn.commit();

    const [rows] = await conn.query(
      `SELECT * FROM students WHERE id IN (${insertedIds.map(() => '?').join(',')}) ORDER BY id ASC`,
      insertedIds
    );
    return res.status(201).json({ students: rows.map(mapStudentRow) });
  } catch (err) {
    await conn.rollback().catch(() => {});
    return next(err);
  } finally {
    conn.release();
  }
});

const ALLOWED_READING_CHECK_MODES = new Set(['manual', 'auto_on_stop', 'hands_free']);

/**
 * PUT /api/dashboard/students/:id
 * Updates a child profile owned by the authenticated parent.
 */
router.put('/students/:id', requireParentPin, async (req, res, next) => {
  try {
    const current = await resolveOwnedStudent(req.params.id, req.parent.id);

    const name = req.body.name !== undefined ? String(req.body.name).trim() : current.name;
    const gradeLevel = req.body.gradeLevel !== undefined ? Number(req.body.gradeLevel) : current.grade_level;
    const classroomGroup =
      req.body.classroomGroup !== undefined
        ? String(req.body.classroomGroup || '').trim().slice(0, 80) || null
        : current.classroom_group || null;
    const avatarEmoji = req.body.avatarEmoji !== undefined ? String(req.body.avatarEmoji).slice(0, 16) : current.avatar_emoji;
    const avatarColor = req.body.avatarColor !== undefined ? String(req.body.avatarColor).slice(0, 20) : current.avatar_color;
    const readingCheckMode =
      req.body.readingCheckMode !== undefined
        ? String(req.body.readingCheckMode).trim()
        : current.reading_check_mode || 'auto_on_stop';

    if (!name || Number.isNaN(gradeLevel) || gradeLevel < 0 || gradeLevel > 6) {
      return res.status(400).json({ error: 'Invalid name or grade level (0-6).' });
    }
    if (!ALLOWED_READING_CHECK_MODES.has(readingCheckMode)) {
      return res.status(400).json({
        error: 'readingCheckMode must be manual, auto_on_stop, or hands_free.',
      });
    }

    try {
      await pool.query(
        `UPDATE students
         SET name = ?, grade_level = ?, classroom_group = ?, avatar_emoji = ?, avatar_color = ?, reading_check_mode = ?
         WHERE id = ? AND parent_id = ?`,
        [name, gradeLevel, classroomGroup, avatarEmoji, avatarColor, readingCheckMode, current.id, req.parent.id]
      );
    } catch (err) {
      if (err?.code === 'ER_BAD_FIELD_ERROR') {
        await pool.query(
          `ALTER TABLE students
           ADD COLUMN reading_check_mode ENUM('manual', 'auto_on_stop', 'hands_free') NOT NULL DEFAULT 'auto_on_stop' AFTER equipped_owl_item`
        ).catch(() => {});
        await pool.query(
          `ALTER TABLE students
           ADD COLUMN classroom_group VARCHAR(80) NULL AFTER grade_level`
        ).catch(() => {});
        await pool.query(
          `UPDATE students
           SET name = ?, grade_level = ?, classroom_group = ?, avatar_emoji = ?, avatar_color = ?, reading_check_mode = ?
           WHERE id = ? AND parent_id = ?`,
          [name, gradeLevel, classroomGroup, avatarEmoji, avatarColor, readingCheckMode, current.id, req.parent.id]
        );
      } else {
        throw err;
      }
    }

    const [updated] = await pool.query('SELECT * FROM students WHERE id = ?', [current.id]);
    return res.json({ student: mapStudentRow(updated[0]) });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/dashboard/students/:id
 * Deletes a child profile owned by the authenticated parent (keeping at least 1 child per family).
 */
router.delete('/students/:id', requireParentPin, async (req, res, next) => {
  try {
    const lockout = checkPinLockout(req.parent.id);
    if (lockout.locked) {
      return res.status(429).json({
        error: `Parent PIN is temporarily locked. Try again in ${lockout.retryAfterMinutes} minute(s).`,
        code: 'PIN_LOCKED',
      });
    }

    const confirmPin = String(req.headers['x-confirm-pin'] || req.body?.pinCode || '').trim();
    if (!/^\d{4}$/.test(confirmPin)) {
      return res.status(400).json({
        error: 'Please enter your 4-digit Parent PIN to confirm removing this child profile.',
      });
    }

    const [parentRows] = await pool.query(
      'SELECT pin_code FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    if (parentRows.length === 0 || !verifySecret(confirmPin, parentRows[0].pin_code)) {
      recordPinFailure(req.parent.id);
      return res.status(403).json({
        error: 'Incorrect 4-digit Parent PIN. Profile was not removed.',
      });
    }
    clearPinFailures(req.parent.id);

    const target = await resolveOwnedStudent(req.params.id, req.parent.id);

    await pool.query('DELETE FROM students WHERE id = ? AND parent_id = ?', [
      target.id,
      req.parent.id,
    ]);
    return res.json({ deletedId: target.id });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/dashboard/sessions/:id/complete
 * Marks a math Twin Problem homework session complete (owned by this family),
 * awards star rewards, updates streak, and boosts concept mastery.
 */
router.post('/sessions/:id/complete', async (req, res, next) => {
  try {
    const sessionId = Number(req.params.id);
    const studentAnswer = String(req.body.studentAnswer || '').slice(0, 255);
    const hintsUsed = Math.max(0, Math.min(9, Number(req.body.hintsUsed || 0)));
    const problemsSolved = Math.max(1, Math.min(10, Number(req.body.problemsSolved || 1)));

    const [sessions] = await pool.query(
      `SELECT hs.*
       FROM homework_sessions hs
       INNER JOIN students s ON s.id = hs.student_id
       WHERE hs.id = ? AND s.parent_id = ?
       LIMIT 1`,
      [sessionId, req.parent.id]
    );
    if (sessions.length === 0) {
      return res.status(404).json({ error: 'Homework session not found in your family account.' });
    }

    const session = sessions[0];
    if (session.is_completed) {
      const [studentRows] = await pool.query('SELECT * FROM students WHERE id = ?', [session.student_id]);
      return res.json({
        alreadyCompleted: true,
        sessionId,
        starsEarned: session.stars_earned,
        student: studentRows[0] ? mapStudentRow(studentRows[0]) : null,
      });
    }

    const baseStars = hintsUsed <= 1 ? 5 : hintsUsed === 2 ? 4 : 3;
    const setBonus = problemsSolved >= 3 ? 3 : problemsSolved === 2 ? 1 : 0;
    const starsEarned = baseStars + setBonus;
    const masteryGain = hintsUsed === 0 ? 22 : hintsUsed === 1 ? 18 : 14;

    await pool.query(
      `UPDATE homework_sessions
       SET student_answer = ?, hints_used = ?, is_completed = TRUE,
           stars_earned = ?, completed_at = NOW()
       WHERE id = ?`,
      [studentAnswer, hintsUsed, starsEarned, sessionId]
    );

    const [conceptRows] = await pool.query(
      'SELECT title FROM concept_library WHERE concept_tag = ? LIMIT 1',
      [session.concept_tag]
    );
    const conceptTitle = conceptRows[0]?.title || session.concept_tag;

    await pool.query(
      `INSERT INTO student_concept_mastery (
        student_id, concept_tag, concept_title, mastery_score, attempts_count, completed_count, last_practiced_at
      ) VALUES (?, ?, ?, LEAST(100, 50 + ?), 1, 1, NOW())
      ON DUPLICATE KEY UPDATE
        concept_title = VALUES(concept_title),
        mastery_score = LEAST(100, mastery_score + ?),
        completed_count = completed_count + 1,
        last_practiced_at = NOW()`,
      [session.student_id, session.concept_tag, conceptTitle, masteryGain, masteryGain]
    );

    const rewardResult = await awardStarsAndCheckBadges(session.student_id, starsEarned, ['math_explorer']);
    return res.json({
      alreadyCompleted: false,
      sessionId,
      starsEarned,
      student: rewardResult.student,
      newlyUnlockedBadges: rewardResult.newlyUnlockedBadges,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/dashboard/phonics/:gapId
 * Lets the authenticated parent update a phonics gap status for one of their children.
 */
router.patch('/phonics/:gapId', async (req, res, next) => {
  try {
    const gapId = Number(req.params.gapId);
    const status = String(req.body.status || '');
    if (!['active', 'improving', 'mastered'].includes(status)) {
      return res.status(400).json({ error: 'status must be active, improving, or mastered.' });
    }

    const [result] = await pool.query(
      `UPDATE student_phonics_gaps g
       INNER JOIN students s ON s.id = g.student_id
       SET g.status = ?
       WHERE g.id = ? AND s.parent_id = ?`,
      [status, gapId, req.parent.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Phonics gap record not found in your family account.' });
    }
    return res.json({ id: gapId, status });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/dashboard/parent/:studentId
 * Full Parent Progress Dashboard analytics scoped strictly to the authenticated parent's child.
 */
router.get('/parent/:studentId', async (req, res, next) => {
  try {
    const studentRow = await resolveOwnedStudent(req.params.studentId, req.parent.id);
    const student = mapStudentRow(studentRow);
    const studentId = student.id;

    const [[mathStats]] = await pool.query(
      `SELECT COUNT(*) AS totalSessions,
              SUM(CASE WHEN is_completed = TRUE THEN 1 ELSE 0 END) AS completedSessions,
              COALESCE(SUM(stars_earned), 0) AS mathStars
       FROM homework_sessions
       WHERE student_id = ?`,
      [studentId]
    );

    const [[readingStats]] = await pool.query(
      `SELECT COUNT(*) AS totalReadings,
              ROUND(AVG(accuracy_pct), 1) AS avgAccuracyPct,
              ROUND(AVG(wpm), 0) AS avgWpm,
              COALESCE(SUM(stars_earned), 0) AS readingStars
       FROM reading_sessions
       WHERE student_id = ?`,
      [studentId]
    );

    const [conceptMasteryRows] = await pool.query(
      `SELECT id, concept_tag, concept_title, mastery_score, attempts_count, completed_count, last_practiced_at
       FROM student_concept_mastery
       WHERE student_id = ?
       ORDER BY mastery_score ASC, last_practiced_at DESC`,
      [studentId]
    );

    const [phonicsGapRows] = await pool.query(
      `SELECT id, phonics_rule, explanation, example_words_json, occurrence_count, status, last_seen_at
       FROM student_phonics_gaps
       WHERE student_id = ?
       ORDER BY FIELD(status, 'active', 'improving', 'mastered'), last_seen_at DESC`,
      [studentId]
    );

    const [recentMath] = await pool.query(
      `SELECT hs.id, hs.concept_tag, cl.title AS concept_title, hs.detected_problem_summary,
              hs.is_completed, hs.stars_earned, hs.created_at
       FROM homework_sessions hs
       LEFT JOIN concept_library cl ON cl.concept_tag = hs.concept_tag
       WHERE hs.student_id = ?
       ORDER BY hs.created_at DESC
       LIMIT 6`,
      [studentId]
    );

    const [recentReading] = await pool.query(
      `SELECT id, passage_title, accuracy_pct, wpm, focus_phonics_rule, stars_earned, created_at
       FROM reading_sessions
       WHERE student_id = ?
       ORDER BY created_at DESC
       LIMIT 6`,
      [studentId]
    );

    const [recentQuests] = await pool.query(
      `SELECT id, quest_type, grade_level, score_correct, total_questions, stars_earned, created_at
       FROM skill_quest_runs
       WHERE student_id = ?
       ORDER BY created_at DESC
       LIMIT 6`,
      [studentId]
    );

    const [recentFinance] = await pool.query(
      `SELECT id, lesson_slug, lesson_title, grade_level, score_correct, total_questions, stars_earned, created_at
       FROM finance_sessions
       WHERE student_id = ?
       ORDER BY created_at DESC
       LIMIT 6`,
      [studentId]
    );

    const [[financeStats]] = await pool.query(
      `SELECT COUNT(*) AS totalLessons,
              COUNT(DISTINCT lesson_slug) AS uniqueLessons,
              COALESCE(SUM(stars_earned), 0) AS financeStars
       FROM finance_sessions
       WHERE student_id = ? AND ${PASSED_SCORE_SQL}`,
      [studentId]
    );

    const [earnedBadges] = await pool.query(
      `SELECT badge_key, title, icon_emoji, description, earned_at
       FROM student_badges
       WHERE student_id = ?
       ORDER BY earned_at DESC`,
      [studentId]
    );

    const avgMasteryScore =
      conceptMasteryRows.length > 0
        ? Math.round(
            conceptMasteryRows.reduce((sum, item) => sum + Number(item.mastery_score), 0) /
              conceptMasteryRows.length
          )
        : 0;

    return res.json({
      student,
      kpis: {
        starsTotal: student.starsTotal,
        currentStreakDays: student.currentStreakDays,
        mathSessionsTotal: Number(mathStats.totalSessions || 0),
        mathSessionsCompleted: Number(mathStats.completedSessions || 0),
        avgConceptMastery: avgMasteryScore,
        readingSessionsTotal: Number(readingStats.totalReadings || 0),
        avgReadingAccuracyPct: readingStats.avgAccuracyPct ? Number(readingStats.avgAccuracyPct) : 0,
        avgReadingWpm: readingStats.avgWpm ? Number(readingStats.avgWpm) : 0,
        financeLessonsCompleted: Number(financeStats?.totalLessons || 0),
        financeUniqueLessons: Number(financeStats?.uniqueLessons || 0),
      },
      conceptMastery: conceptMasteryRows.map((row) => ({
        id: row.id,
        conceptTag: row.concept_tag,
        conceptTitle: row.concept_title,
        masteryScore: Number(row.mastery_score),
        attemptsCount: Number(row.attempts_count),
        completedCount: Number(row.completed_count),
        lastPracticedAt: row.last_practiced_at,
      })),
      phonicsGaps: phonicsGapRows.map((row) => ({
        id: row.id,
        phonicsRule: row.phonics_rule,
        explanation: row.explanation,
        exampleWords: safeJsonParse(row.example_words_json, []),
        occurrenceCount: Number(row.occurrence_count),
        status: row.status,
        lastSeenAt: row.last_seen_at,
      })),
      recentActivity: {
        math: recentMath.map((row) => ({
          id: row.id,
          conceptTag: row.concept_tag,
          conceptTitle: row.concept_title || row.concept_tag,
          summary: row.detected_problem_summary,
          isCompleted: Boolean(row.is_completed),
          starsEarned: Number(row.stars_earned),
          createdAt: row.created_at,
        })),
        reading: recentReading.map((row) => ({
          id: row.id,
          passageTitle: row.passage_title,
          accuracyPct: Number(row.accuracy_pct),
          wpm: Number(row.wpm),
          focusPhonicsRule: row.focus_phonics_rule,
          starsEarned: Number(row.stars_earned),
          createdAt: row.created_at,
        })),
        quests: recentQuests.map((row) => ({
          id: row.id,
          questType: row.quest_type,
          gradeLevel: row.grade_level,
          scoreCorrect: Number(row.score_correct),
          totalQuestions: Number(row.total_questions),
          starsEarned: Number(row.stars_earned),
          createdAt: row.created_at,
        })),
        finance: recentFinance.map((row) => ({
          id: row.id,
          lessonSlug: row.lesson_slug,
          lessonTitle: row.lesson_title,
          gradeLevel: row.grade_level,
          scoreCorrect: Number(row.score_correct),
          totalQuestions: Number(row.total_questions),
          starsEarned: Number(row.stars_earned),
          createdAt: row.created_at,
        })),
      },
      earnedBadges: earnedBadges.map((row) => ({
        badgeKey: row.badge_key,
        title: row.title,
        iconEmoji: row.icon_emoji,
        description: row.description,
        earnedAt: row.earned_at,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/dashboard/family-today?tz=America/New_York
 * Returns today's activity & star counts per child so parents see at a glance who practiced today.
 */
router.get('/family-today', async (req, res, next) => {
  try {
    const summary = await buildFamilyTodaySummary({
      parentId: req.parent.id,
      timeZone: req.query.tz,
    });
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/dashboard/parent/:studentId/daily-activity?days=14&tz=America/New_York
 * Returns a day-by-day breakdown of all child activities in the parent's local timezone.
 */
router.get('/parent/:studentId/daily-activity', async (req, res, next) => {
  try {
    const studentRow = await resolveOwnedStudent(req.params.studentId, req.parent.id);
    const days = Number(req.query.days || 14);
    const data = await buildStudentDailyActivity({
      studentId: studentRow.id,
      days,
      timeZone: req.query.tz,
    });
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/dashboard/ai-usage
 * Returns 30-day & today Gemini token usage and cache hit savings for the authenticated family.
 */
router.get('/ai-usage', async (req, res, next) => {
  try {
    const summary = await getAiUsageSummary(req.parent.id);
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/dashboard/email-preferences
 * Returns parent progress email schedule, provider status, and recent delivery history.
 */
router.get('/email-preferences', requireParentPin, async (req, res, next) => {
  try {
    const data = await getParentEmailPreferences(req.parent.id);
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

/**
 * PUT /api/dashboard/email-preferences
 * Saves parent progress email update frequency, day/hour/timezone, and recipients.
 */
router.put('/email-preferences', requireParentPin, async (req, res, next) => {
  try {
    const data = await saveParentEmailPreferences(req.parent.id, req.body || {});
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/dashboard/email-report/preview
 * Generates a live rendered HTML + text parent progress email preview (0 tokens, no email sent).
 */
router.post('/email-report/preview', requireParentPin, async (req, res, next) => {
  try {
    const periodDays = Number(req.body?.periodDays || 7);
    const studentId = req.body?.studentId ? Number(req.body.studentId) : null;
    const preview = await generateParentEmailPreview({
      parentId: req.parent.id,
      studentId,
      periodDays,
    });
    return res.json(preview);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/dashboard/email-report/send
 * Sends (or saves local preview of) a parent progress update email right now.
 */
router.post('/email-report/send', requireParentPin, async (req, res, next) => {
  try {
    const periodDays = Number(req.body?.periodDays || 7);
    const studentId = req.body?.studentId ? Number(req.body.studentId) : null;
    const recipientEmails = req.body?.recipientEmails || null;
    const result = await sendParentProgressEmail({
      parentId: req.parent.id,
      studentId,
      periodDays,
      recipientEmails,
      triggerType: 'manual',
    });
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/dashboard/export
 * COPPA Parent Data Right: exports all family & children learning records as JSON.
 */
router.get('/export', requireParentPin, async (req, res, next) => {
  try {
    const [[parentRow]] = await pool.query(
      'SELECT id, email, name, created_at FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    const [students] = await pool.query(
      'SELECT * FROM students WHERE parent_id = ? ORDER BY id ASC',
      [req.parent.id]
    );

    const exportedChildren = [];
    for (const s of students) {
      const [
        [homeworkSessions],
        [readingSessions],
        [conceptMastery],
        [phonicsGaps],
        [questRuns],
        [financeSessions],
        [spellingMastery],
        [badges],
      ] = await Promise.all([
        pool.query(
          'SELECT id, concept_tag, detected_problem_summary, hints_used, is_completed, stars_earned, created_at, completed_at FROM homework_sessions WHERE student_id = ? ORDER BY created_at DESC',
          [s.id]
        ),
        pool.query(
          'SELECT id, passage_title, accuracy_pct, wpm, focus_phonics_rule, stars_earned, created_at FROM reading_sessions WHERE student_id = ? ORDER BY created_at DESC',
          [s.id]
        ),
        pool.query(
          'SELECT concept_tag, concept_title, mastery_score, attempts_count, completed_count, last_practiced_at FROM student_concept_mastery WHERE student_id = ?',
          [s.id]
        ),
        pool.query(
          'SELECT phonics_rule, explanation, status, occurrence_count, last_seen_at FROM student_phonics_gaps WHERE student_id = ?',
          [s.id]
        ),
        pool.query(
          'SELECT quest_type, grade_level, score_correct, total_questions, stars_earned, created_at FROM skill_quest_runs WHERE student_id = ? ORDER BY created_at DESC',
          [s.id]
        ),
        pool.query(
          'SELECT lesson_slug, lesson_title, score_correct, total_questions, stars_earned, created_at FROM finance_sessions WHERE student_id = ? ORDER BY created_at DESC',
          [s.id]
        ),
        pool.query(
          'SELECT word, status, correct_count, wrong_count, last_practiced_at FROM student_spelling_mastery WHERE student_id = ?',
          [s.id]
        ),
        pool.query(
          'SELECT badge_key, title, earned_at FROM student_badges WHERE student_id = ?',
          [s.id]
        ),
      ]);

      exportedChildren.push({
        profile: mapStudentRow(s),
        homeworkSessions,
        readingSessions,
        conceptMastery,
        phonicsGaps,
        questRuns,
        financeSessions,
        spellingMastery,
        badges,
      });
    }

    res.setHeader('Content-Disposition', 'attachment; filename="tutor-balal-family-data.json"');
    return res.json({
      exportedAt: new Date().toISOString(),
      parent: parentRow,
      children: exportedChildren,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
