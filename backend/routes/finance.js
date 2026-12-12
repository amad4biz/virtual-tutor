import express from 'express';
import pool from '../config/mysql.js';
import {
  FINANCE_LESSONS,
  getFinanceLessonBySlug,
  getFinanceLessonsByGrade,
} from '../data/financeCurriculum.js';
import { resolveOwnedStudent } from '../middleware/auth.js';
import { generateFreshFinanceScenarios } from '../services/financeProblemGenerator.js';
import { awardStarsAndCheckBadges } from '../services/rewardsEngine.js';

const router = express.Router();

/**
 * GET /api/finance/lessons?studentId=1
 * Returns grade-calibrated Personal Finance lessons strictly locked to the student's grade level.
 */
router.get('/lessons', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.query.studentId, req.parent.id);
    const safeGrade = Math.max(0, Math.min(6, Number(student.grade_level ?? 3)));

    const lessons = getFinanceLessonsByGrade(safeGrade);

    const [historyRows] = await pool.query(
      `SELECT lesson_slug,
              COUNT(*) AS attempts,
              MAX(score_correct) AS best_score,
              MAX(total_questions) AS total_questions,
              MAX(created_at) AS last_completed_at
       FROM finance_sessions
       WHERE student_id = ?
       GROUP BY lesson_slug`,
      [student.id]
    );
    const historyMap = new Map(historyRows.map((r) => [r.lesson_slug, r]));

    const enriched = lessons.map((lesson) => {
      const stats = historyMap.get(lesson.slug);
      const completedCount = stats ? Number(stats.attempts) : 0;
      const isFreshSet = completedCount > 0;
      return {
        ...lesson,
        scenarios: isFreshSet
          ? generateFreshFinanceScenarios(lesson.slug, lesson.gradeLevel)
          : lesson.scenarios,
        isFreshSet,
        completedCount,
        bestScore: stats ? Number(stats.best_score) : null,
        lastCompletedAt: stats ? stats.last_completed_at : null,
      };
    });

    const [[totals]] = await pool.query(
      `SELECT COUNT(*) AS totalRuns,
              COUNT(DISTINCT lesson_slug) AS uniqueLessons,
              COALESCE(SUM(stars_earned), 0) AS totalStars
       FROM finance_sessions
       WHERE student_id = ?`,
      [student.id]
    );

    return res.json({
      studentId: student.id,
      gradeLevel: safeGrade,
      lessons: enriched,
      summary: {
        totalRuns: Number(totals?.totalRuns || 0),
        uniqueLessonsCompleted: Number(totals?.uniqueLessons || 0),
        totalCatalogLessons: FINANCE_LESSONS.length,
        totalFinanceStars: Number(totals?.totalStars || 0),
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/finance/fresh-scenarios
 * Generates 3 brand-new real-life scenarios for a Money Smarts lesson on demand.
 */
router.post('/fresh-scenarios', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const slug = String(req.body.lessonSlug || '').trim();
    const lesson = getFinanceLessonBySlug(slug);
    if (!lesson) {
      return res.status(404).json({ error: `Personal Finance lesson "${slug}" was not found.` });
    }
    if (Number(lesson.gradeLevel) !== Number(student.grade_level)) {
      return res.status(403).json({
        error: 'This Money Smarts lesson belongs to a different grade level.',
      });
    }

    const scenarios = generateFreshFinanceScenarios(lesson.slug, lesson.gradeLevel);
    return res.json({
      lessonSlug: lesson.slug,
      scenarios,
      isFreshSet: true,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/finance/complete
 * Saves a completed Personal Finance lesson, awards stars, and evaluates Money Smarts badges.
 */
router.post('/complete', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const slug = String(req.body.lessonSlug || '').trim();
    const lesson = getFinanceLessonBySlug(slug);
    if (!lesson) {
      return res.status(404).json({ error: `Personal Finance lesson "${slug}" was not found.` });
    }
    if (Number(lesson.gradeLevel) !== Number(student.grade_level)) {
      return res.status(403).json({
        error: 'This Money Smarts lesson belongs to a different grade level.',
      });
    }

    const totalQuestions = Math.max(
      1,
      Math.min(10, Number(req.body.totalQuestions || lesson.scenarios.length || 3))
    );
    const scoreCorrect = Math.max(0, Math.min(totalQuestions, Number(req.body.scoreCorrect || 0)));

    // Award 2 stars per correct scenario + 2 bonus stars for finishing the lesson
    const starsEarned = Math.max(2, scoreCorrect * 2 + (scoreCorrect === totalQuestions ? 2 : 1));

    const [insertRes] = await pool.query(
      `INSERT INTO finance_sessions (
        student_id, lesson_slug, lesson_title, grade_level,
        score_correct, total_questions, stars_earned
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        student.id,
        lesson.slug,
        lesson.title,
        lesson.gradeLevel,
        scoreCorrect,
        totalQuestions,
        starsEarned,
      ]
    );

    const { student: updatedStudent, newlyUnlockedBadges } = await awardStarsAndCheckBadges(
      student.id,
      starsEarned,
      []
    );

    return res.status(201).json({
      financeSessionId: insertRes.insertId,
      lessonSlug: lesson.slug,
      lessonTitle: lesson.title,
      scoreCorrect,
      totalQuestions,
      starsEarned,
      student: updatedStudent,
      newlyUnlockedBadges,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
