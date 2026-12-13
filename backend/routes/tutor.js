import express from 'express';
import { resolveOwnedStudent } from '../middleware/auth.js';
import { checkDailyFeatureQuota } from '../services/aiCache.js';
import { generateTeacherMiniLesson } from '../services/teacherExplainer.js';

const router = express.Router();

const ALLOWED_MODES = new Set([
  'math_concept',
  'reading_warmup',
  'quest_math',
  'quest_spelling',
  'finance_lesson',
  'islamic_hifz',
  'arabic_letter',
  'arabic_reading',
  'islamic_lesson',
]);

/**
 * POST /api/tutor/explain-before
 * Generates a warm, teacher-style spoken mini-lesson (with 3 visual steps and everyday analogy)
 * BEFORE the student attempts a challenging math, reading, or quest task.
 */
router.post('/explain-before', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const mode = ALLOWED_MODES.has(req.body.mode) ? req.body.mode : 'math_concept';
    const topicTitle = String(req.body.topicTitle || '').trim().slice(0, 180);
    const contextText = String(req.body.contextText || '').trim().slice(0, 1200);
    const simpler = Boolean(req.body.simpler);
    const gradeLevel = Number(student.grade_level);

    const quota = await checkDailyFeatureQuota({
      parentId: req.parent.id,
      feature: 'teacher_explainer',
      maxPerDay: Number(process.env.MAX_TEACHER_LESSONS_PER_DAY || 30),
    });
    if (!quota.allowed) {
      return res.status(429).json({
        error: `Your family reached today’s limit of ${quota.limit} custom AI mini-lessons. Cached lessons and built-in visual slides remain available!`,
      });
    }

    const lesson = await generateTeacherMiniLesson({
      mode,
      studentName: student.name,
      gradeLevel,
      topicTitle,
      contextText,
      simpler,
      parentId: req.parent.id,
      studentId: student.id,
    });

    return res.json(lesson);
  } catch (err) {
    return next(err);
  }
});

export default router;
