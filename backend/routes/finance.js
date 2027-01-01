import express from 'express';
import pool from '../config/mysql.js';
import {
  FINANCE_LESSONS,
  getFinanceLessonBySlug,
  getFinanceLessonsByGrade,
} from '../data/financeCurriculum.js';
import { resolveOwnedStudent } from '../middleware/auth.js';
import {
  FINANCE_PRACTICE_DRILLS,
  generateFinancePracticeDrillQuestions,
  generateFreshFinanceScenarios,
  getFinancePracticeDrillBySlug,
  getFinancePracticeDrillsByGrade,
} from '../services/financeProblemGenerator.js';
import { awardStarsAndCheckBadges } from '../services/rewardsEngine.js';
import { PASSED_SCORE_SQL, evaluateQuizScore } from '../utils/quizScoring.js';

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
       WHERE student_id = ? AND ${PASSED_SCORE_SQL}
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

    const practiceDrills = getFinancePracticeDrillsByGrade(safeGrade).map((drill) => {
      const stats = historyMap.get(drill.slug);
      return {
        ...drill,
        completedCount: stats ? Number(stats.attempts) : 0,
        bestScore: stats ? Number(stats.best_score) : null,
        lastCompletedAt: stats ? stats.last_completed_at : null,
      };
    });

    const [[totals]] = await pool.query(
      `SELECT COUNT(*) AS totalRuns,
              COUNT(DISTINCT lesson_slug) AS uniqueLessons,
              COALESCE(SUM(stars_earned), 0) AS totalStars
       FROM finance_sessions
       WHERE student_id = ? AND ${PASSED_SCORE_SQL}`,
      [student.id]
    );

    return res.json({
      studentId: student.id,
      gradeLevel: safeGrade,
      lessons: enriched,
      practiceDrills,
      summary: {
        totalRuns: Number(totals?.totalRuns || 0),
        uniqueLessonsCompleted: Number(totals?.uniqueLessons || 0),
        totalCatalogLessons: FINANCE_LESSONS.length,
        totalCatalogDrills: FINANCE_PRACTICE_DRILLS.length,
        totalFinanceStars: Number(totals?.totalStars || 0),
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/finance/practice-drill
 * Generates a fresh randomized 10-question Money Smarts Practice Drill for the student's grade.
 */
router.post('/practice-drill', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const slug = String(req.body.drillSlug || '').trim();
    const drill = getFinancePracticeDrillBySlug(slug);
    if (!drill) {
      return res.status(404).json({ error: `Money Smarts practice drill "${slug}" was not found.` });
    }
    if (Number(drill.gradeLevel) !== Number(student.grade_level)) {
      return res.status(403).json({
        error: 'This Money Smarts practice drill belongs to a different grade level.',
      });
    }

    const scenarios = generateFinancePracticeDrillQuestions(
      drill.slug,
      drill.gradeLevel,
      drill.questionCount || 10
    );

    return res.json({
      drill,
      scenarios,
      isFreshSet: true,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/finance/fresh-scenarios
 * Generates brand-new real-life scenarios for a Money Smarts lesson or 10-question practice drill.
 */
router.post('/fresh-scenarios', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const slug = String(req.body.lessonSlug || '').trim();
    const lesson = getFinanceLessonBySlug(slug);
    const drill = lesson ? null : getFinancePracticeDrillBySlug(slug);
    const target = lesson || drill;
    if (!target) {
      return res.status(404).json({ error: `Personal Finance lesson "${slug}" was not found.` });
    }
    if (Number(target.gradeLevel) !== Number(student.grade_level)) {
      return res.status(403).json({
        error: 'This Money Smarts lesson belongs to a different grade level.',
      });
    }

    const scenarios = drill
      ? generateFinancePracticeDrillQuestions(drill.slug, drill.gradeLevel, drill.questionCount || 10)
      : generateFreshFinanceScenarios(lesson.slug, lesson.gradeLevel);
    return res.json({
      lessonSlug: target.slug,
      scenarios,
      isFreshSet: true,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/finance/complete
 * Saves a completed Personal Finance lesson or practice drill, awards stars, and evaluates badges.
 */
router.post('/complete', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const slug = String(req.body.lessonSlug || '').trim();
    const lesson = getFinanceLessonBySlug(slug);
    const drill = lesson ? null : getFinancePracticeDrillBySlug(slug);
    const target = lesson || drill;
    if (!target) {
      return res.status(404).json({ error: `Personal Finance lesson "${slug}" was not found.` });
    }
    if (Number(target.gradeLevel) !== Number(student.grade_level)) {
      return res.status(403).json({
        error: 'This Money Smarts lesson belongs to a different grade level.',
      });
    }

    const defaultQuestions = drill ? drill.questionCount || 10 : lesson.scenarios.length || 4;
    const totalQuestions = Math.max(
      1,
      Math.min(20, Number(req.body.totalQuestions || defaultQuestions))
    );
    const scoreCorrect = Math.max(0, Math.min(totalQuestions, Number(req.body.scoreCorrect || 0)));
    const { passed, scorePct, requiredScorePct } = evaluateQuizScore({
      scoreCorrect,
      totalQuestions,
    });

    // Only award completion stars when the student scores at least 75% on the quiz
    const starsEarned = passed
      ? drill
        ? Math.max(3, scoreCorrect + (scoreCorrect === totalQuestions ? 3 : 1))
        : Math.max(4, scoreCorrect * 2 + (scoreCorrect === totalQuestions ? 2 : 0))
      : 0;

    const [insertRes] = await pool.query(
      `INSERT INTO finance_sessions (
        student_id, lesson_slug, lesson_title, grade_level,
        score_correct, total_questions, stars_earned
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        student.id,
        target.slug,
        target.title,
        target.gradeLevel,
        scoreCorrect,
        totalQuestions,
        starsEarned,
      ]
    );

    const rewardResult = passed
      ? await awardStarsAndCheckBadges(student.id, starsEarned, [])
      : { student: null, newlyUnlockedBadges: [] };

    return res.status(201).json({
      financeSessionId: insertRes.insertId,
      lessonSlug: target.slug,
      lessonTitle: target.title,
      scoreCorrect,
      totalQuestions,
      scorePct,
      passed,
      requiredScorePct,
      completed: passed,
      starsEarned,
      student: rewardResult.student,
      newlyUnlockedBadges: rewardResult.newlyUnlockedBadges,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
