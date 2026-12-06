import express from 'express';
import { resolveOwnedStudent } from '../middleware/auth.js';
import { generateTeacherMiniLesson } from '../services/teacherExplainer.js';

const router = express.Router();

const ALLOWED_MODES = new Set([
  'math_concept',
  'reading_warmup',
  'quest_math',
  'quest_spelling',
  'finance_lesson',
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
    const requestedGrade =
      req.body.gradeLevel !== undefined && req.body.gradeLevel !== null
        ? Number(req.body.gradeLevel)
        : student.grade_level;
    const gradeLevel = !Number.isNaN(requestedGrade) ? requestedGrade : student.grade_level;

    const lesson = await generateTeacherMiniLesson({
      mode,
      studentName: student.name,
      gradeLevel,
      topicTitle,
      contextText,
      simpler,
    });

    return res.json(lesson);
  } catch (err) {
    return next(err);
  }
});

export default router;
