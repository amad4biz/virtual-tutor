import express from 'express';
import pool from '../config/mysql.js';
import { resolveOwnedStudent } from '../middleware/auth.js';
import { awardStarsAndCheckBadges, mapStudentRow } from '../services/rewardsEngine.js';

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
 */
router.post('/students', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const gradeLevel = Number(req.body.gradeLevel ?? 3);
    const avatarEmoji = String(req.body.avatarEmoji || '🦉').slice(0, 16);
    const avatarColor = String(req.body.avatarColor || '#2563EB').slice(0, 20);
    const parentId = req.parent.id;

    if (!name || name.length > 80) {
      return res.status(400).json({ error: 'Please enter a child name (1 to 80 characters).' });
    }
    if (Number.isNaN(gradeLevel) || gradeLevel < 0 || gradeLevel > 6) {
      return res.status(400).json({ error: 'Grade level must be between 0 (Kindergarten) and 6.' });
    }

    const [result] = await pool.query(
      `INSERT INTO students (parent_id, name, grade_level, avatar_emoji, avatar_color, stars_total, current_streak_days)
       VALUES (?, ?, ?, ?, ?, 0, 0)`,
      [parentId, name, gradeLevel, avatarEmoji, avatarColor]
    );

    const [rows] = await pool.query('SELECT * FROM students WHERE id = ?', [result.insertId]);
    return res.status(201).json({ student: mapStudentRow(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

/**
 * PUT /api/dashboard/students/:id
 * Updates a child profile owned by the authenticated parent.
 */
router.put('/students/:id', async (req, res, next) => {
  try {
    const current = await resolveOwnedStudent(req.params.id, req.parent.id);

    const name = req.body.name !== undefined ? String(req.body.name).trim() : current.name;
    const gradeLevel = req.body.gradeLevel !== undefined ? Number(req.body.gradeLevel) : current.grade_level;
    const avatarEmoji = req.body.avatarEmoji !== undefined ? String(req.body.avatarEmoji).slice(0, 16) : current.avatar_emoji;
    const avatarColor = req.body.avatarColor !== undefined ? String(req.body.avatarColor).slice(0, 20) : current.avatar_color;

    if (!name || Number.isNaN(gradeLevel) || gradeLevel < 0 || gradeLevel > 6) {
      return res.status(400).json({ error: 'Invalid name or grade level (0-6).' });
    }

    await pool.query(
      `UPDATE students
       SET name = ?, grade_level = ?, avatar_emoji = ?, avatar_color = ?
       WHERE id = ? AND parent_id = ?`,
      [name, gradeLevel, avatarEmoji, avatarColor, current.id, req.parent.id]
    );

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
router.delete('/students/:id', async (req, res, next) => {
  try {
    const target = await resolveOwnedStudent(req.params.id, req.parent.id);

    const [countRows] = await pool.query(
      'SELECT COUNT(*) AS total FROM students WHERE parent_id = ?',
      [req.parent.id]
    );
    if (countRows[0].total <= 1) {
      return res.status(400).json({ error: 'At least one child profile must remain in your family account.' });
    }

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
       WHERE student_id = ?`,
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

export default router;
