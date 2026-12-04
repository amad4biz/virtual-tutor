import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';
import pool from '../config/mysql.js';
import { requireAuth, resolveOwnedStudent } from '../middleware/auth.js';
import { evaluateReadingAudio } from '../services/readingEvaluator.js';
import { extractBookPageText } from '../services/storybookOcr.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '..', 'uploads');

const audioUpload = multer({
  dest: uploadsDir,
  limits: { fileSize: 20 * 1024 * 1024 },
});

const imageUpload = multer({
  dest: uploadsDir,
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Please upload a clear image of a book page.'));
    }
  },
});

const STARTER_PASSAGES = [
  {
    id: 'k-sunny-pup',
    gradeLevel: 0,
    title: 'Pip the Sunny Pup',
    text: 'Pip is a little brown pup. Pip can run in the sun and dig in the soft mud. Hop, Pip, hop!',
  },
  {
    id: 'g1-frog-pond',
    gradeLevel: 1,
    title: 'The Green Frog at the Pond',
    text: 'A small green frog sat on a flat log by the pond. Splish, splash! He jumped right into the cool water to catch a shiny bug.',
  },
  {
    id: 'g2-kite-hill',
    gradeLevel: 2,
    title: 'The Striped Kite on Windy Hill',
    text: 'Sam and Nia ran up the grassy hill with their bright striped kite. A gentle breeze lifted the long tail high above the pine trees.',
  },
  {
    id: 'g3-lantern-maple',
    gradeLevel: 3,
    title: 'The Lantern in the Maple Tree',
    text: 'Maya hung a bright paper lantern on the tall maple branch near the garden gate. As evening arrived, fireflies danced around the warm golden glow.',
  },
  {
    id: 'g4-tide-pool',
    gradeLevel: 4,
    title: 'Secret Life in the Tide Pool',
    text: 'When the ocean waves retreat at low tide, rocky pools reveal tiny worlds. Orange sea stars cling tightly to smooth stones while hermit crabs scuttle beneath swaying seaweed.',
  },
  {
    id: 'g5-telescope-roof',
    gradeLevel: 5,
    title: 'Stargazing Through the Brass Telescope',
    text: 'Elena adjusted the brass lens carefully until Saturn floated into crisp focus. Its icy rings shimmered like silver dust across the dark velvet sky.',
  },
  {
    id: 'g6-renewable-wind',
    gradeLevel: 6,
    title: 'Harvesting the Prairie Wind',
    text: 'Across the open prairie, sleek white wind turbines turn steadily against the horizon. Each sweeping rotation transforms invisible air currents into clean electricity for nearby towns.',
  },
];

const router = express.Router();

/**
 * GET /api/reading/passages
 * Returns curated Grades K-6 reading passages so kids can practice immediately or scan their own book page.
 */
router.get('/passages', (_req, res) => {
  res.json({ passages: STARTER_PASSAGES });
});

/**
 * POST /api/reading/scan-page
 * Runs Gemini 2.5 Flash Vision OCR on a photographed storybook page and returns clean readable text.
 */
router.post('/scan-page', requireAuth, imageUpload.single('image'), async (req, res, next) => {
  const tempFilePath = req.file?.path;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please take or upload a photo of a book page first.' });
    }

    const imageBuffer = await fs.readFile(tempFilePath);
    const ocrResult = await extractBookPageText({
      imageBuffer,
      mimeType: req.file.mimetype,
    });

    return res.json(ocrResult);
  } catch (err) {
    return next(err);
  } finally {
    if (tempFilePath) {
      await fs.unlink(tempFilePath).catch(() => {});
    }
  }
});

/**
 * POST /api/reading/evaluate
 * Evaluates a student's read-aloud audio blob via Gemini 2.5 Flash Audio,
 * saves reading_sessions, tracks the single focus phonics gap, and awards stars.
 */
router.post('/evaluate', requireAuth, audioUpload.single('audio'), async (req, res, next) => {
  const tempFilePath = req.file?.path;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio recording was uploaded. Tap the microphone and read aloud!' });
    }

    const expectedText = String(req.body.expectedText || '').trim();
    if (!expectedText) {
      return res.status(400).json({ error: 'expectedText is required to evaluate reading accuracy.' });
    }

    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const passageTitle = String(req.body.passageTitle || 'Storybook Practice').slice(0, 180);
    const durationSeconds = Number(req.body.durationSeconds || 0);
    const requestedGrade = req.body.gradeLevel !== undefined ? Number(req.body.gradeLevel) : null;
    const gradeLevel =
      requestedGrade !== null && !Number.isNaN(requestedGrade) ? requestedGrade : student.grade_level;

    const audioBuffer = await fs.readFile(tempFilePath);
    const evaluation = await evaluateReadingAudio({
      audioBuffer,
      mimeType: req.file.mimetype || 'audio/webm',
      expectedText,
      durationSeconds,
      gradeLevel,
      studentName: student.name,
    });

    // Reward stars based on effort + accuracy (always generous for elementary encouragement!)
    const starsEarned = evaluation.accuracyPct >= 90 ? 6 : evaluation.accuracyPct >= 75 ? 4 : 3;

    const [insertRes] = await pool.query(
      `INSERT INTO reading_sessions (
        student_id, passage_title, expected_text, transcript_text,
        accuracy_pct, wpm, word_breakdown_json, focus_phonics_rule,
        phonics_explanation, practice_words_json, encouragement_note, stars_earned
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        student.id,
        passageTitle,
        expectedText,
        evaluation.transcript,
        evaluation.accuracyPct,
        evaluation.wpm,
        JSON.stringify(evaluation.wordBreakdown || []),
        evaluation.focusPhonicsRule,
        evaluation.phonicsExplanation,
        JSON.stringify(evaluation.practiceWords || []),
        evaluation.encouragementMessage,
        starsEarned,
      ]
    );

    // Upsert the single focus phonics rule for the Parent Dashboard
    if (evaluation.focusPhonicsRule) {
      const nextStatus = evaluation.accuracyPct >= 95 ? 'improving' : 'active';
      await pool.query(
        `INSERT INTO student_phonics_gaps (
          student_id, phonics_rule, explanation, example_words_json, occurrence_count, status, last_seen_at
        ) VALUES (?, ?, ?, ?, 1, ?, NOW())
        ON DUPLICATE KEY UPDATE
          explanation = VALUES(explanation),
          example_words_json = VALUES(example_words_json),
          occurrence_count = occurrence_count + 1,
          status = IF(status = 'mastered' AND VALUES(status) = 'active', 'improving', VALUES(status)),
          last_seen_at = NOW()`,
        [
          student.id,
          evaluation.focusPhonicsRule,
          evaluation.phonicsExplanation,
          JSON.stringify(evaluation.practiceWords || []),
          nextStatus,
        ]
      );
    }

    // Award stars and update daily streak on student record
    await pool.query(
      `UPDATE students
       SET stars_total = stars_total + ?,
           current_streak_days = CASE
             WHEN last_active_date = CURDATE() THEN GREATEST(current_streak_days, 1)
             WHEN last_active_date = CURDATE() - INTERVAL 1 DAY THEN current_streak_days + 1
             ELSE 1
           END,
           last_active_date = CURDATE()
       WHERE id = ?`,
      [starsEarned, student.id]
    );

    const [updatedStudents] = await pool.query(
      'SELECT id, name, grade_level, avatar_emoji, avatar_color, stars_total, current_streak_days FROM students WHERE id = ?',
      [student.id]
    );

    return res.status(201).json({
      readingSessionId: insertRes.insertId,
      passageTitle,
      ...evaluation,
      starsEarned,
      student: updatedStudents[0]
        ? {
            id: updatedStudents[0].id,
            name: updatedStudents[0].name,
            gradeLevel: updatedStudents[0].grade_level,
            avatarEmoji: updatedStudents[0].avatar_emoji,
            avatarColor: updatedStudents[0].avatar_color,
            starsTotal: updatedStudents[0].stars_total,
            currentStreakDays: updatedStudents[0].current_streak_days,
          }
        : null,
    });
  } catch (err) {
    return next(err);
  } finally {
    if (tempFilePath) {
      await fs.unlink(tempFilePath).catch(() => {});
    }
  }
});

export default router;
