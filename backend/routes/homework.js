import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';
import pool from '../config/mysql.js';
import { CONCEPT_PRACTICE_PRESETS } from '../database/seedContent.js';
import { resolveOwnedStudent } from '../middleware/auth.js';
import { requireFeature } from '../middleware/featureGate.js';
import { checkDailyFeatureQuota } from '../services/aiCache.js';
import { analyzeHomeworkImage } from '../services/homeworkAnalyzer.js';
import { generateFreshMathProblems } from '../services/mathProblemGenerator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '..', 'uploads');

const upload = multer({
  dest: uploadsDir,
  limits: {
    fileSize: 12 * 1024 * 1024, // 12 MB max
  },
  fileFilter(_req, file, cb) {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Please upload an image file (JPEG, PNG, or WebP) of the math homework.'));
    }
  },
});

const router = express.Router();

function safeJsonParse(value, fallback = null) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

/**
 * POST /api/homework/analyze
 * Accepts a compressed homework image upload, analyzes it via Gemini 2.5 Flash Vision,
 * checks concept_library cache, enqueues a BullMQ video job on cache miss, and saves the session.
 */
router.post('/analyze', requireFeature('ai_homework_scan'), upload.single('image'), async (req, res, next) => {
  const tempFilePath = req.file?.path;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No homework image was uploaded. Please snap or choose a photo.' });
    }

    // Verify student belongs to the authenticated parent and lock strictly to their profile grade
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const gradeLevel = Number(student.grade_level);

    const quota = await checkDailyFeatureQuota({
      parentId: req.parent.id,
      feature: 'homework_scan',
      maxPerDay: Number(process.env.MAX_HOMEWORK_SCANS_PER_DAY || 20),
    });
    if (!quota.allowed) {
      return res.status(429).json({
        error: `Tutor Balal has analyzed ${quota.limit} worksheets for your family today! Try the Practice Library below, or scan more tomorrow.`,
      });
    }

    const imageBuffer = await fs.readFile(tempFilePath);
    const analysis = await analyzeHomeworkImage({
      imageBuffer,
      mimeType: req.file.mimetype,
      gradeLevel,
      studentName: student.name,
      parentId: req.parent.id,
      studentId: student.id,
    });

    // Check concept_library cache
    const [existingConcepts] = await pool.query(
      'SELECT concept_tag, title, video_status, video_url, duration_seconds, storyboard_json FROM concept_library WHERE concept_tag = ? LIMIT 1',
      [analysis.conceptTag]
    );

    let videoStatus = 'ready';
    let videoUrl = null;
    let storyboard = analysis.storyboard;

    if (existingConcepts.length > 0) {
      videoUrl = existingConcepts[0].video_url;
      const cachedBoard = safeJsonParse(existingConcepts[0].storyboard_json);
      if (Array.isArray(cachedBoard) && cachedBoard.length > 0) {
        storyboard = cachedBoard;
      }
    } else {
      // Save concept immediately as ready for instant ElevenLabs Audio Chalkboard playback
      await pool.query(
        `INSERT INTO concept_library (
          concept_tag, title, grade_level, subject, summary,
          video_status, video_url, storyboard_json, last_error
        ) VALUES (?, ?, ?, ?, ?, 'ready', NULL, ?, NULL)
        ON DUPLICATE KEY UPDATE
          title = VALUES(title),
          summary = VALUES(summary),
          video_status = 'ready',
          storyboard_json = VALUES(storyboard_json),
          last_error = NULL`,
        [
          analysis.conceptTag,
          analysis.conceptTitle,
          analysis.estimatedGradeLevel ?? gradeLevel,
          analysis.subject || 'Math',
          analysis.conceptSummary,
          JSON.stringify(analysis.storyboard),
        ]
      );
    }

    // Persist homework session
    const [sessionResult] = await pool.query(
      `INSERT INTO homework_sessions (
        student_id, concept_tag, detected_problem_summary,
        twin_problem_json, socratic_hints_json
      ) VALUES (?, ?, ?, ?, ?)`,
      [
        student.id,
        analysis.conceptTag,
        analysis.detectedProblemSummary,
        JSON.stringify(analysis.twinProblem),
        JSON.stringify(analysis.socraticHints),
      ]
    );

    // Track concept attempt in mastery table
    await pool.query(
      `INSERT INTO student_concept_mastery (
        student_id, concept_tag, concept_title, mastery_score, attempts_count, completed_count, last_practiced_at
      ) VALUES (?, ?, ?, 35, 1, 0, NOW())
      ON DUPLICATE KEY UPDATE
        concept_title = VALUES(concept_title),
        attempts_count = attempts_count + 1,
        last_practiced_at = NOW()`,
      [student.id, analysis.conceptTag, analysis.conceptTitle]
    );

    return res.status(201).json({
      sessionId: sessionResult.insertId,
      studentId: student.id,
      conceptTag: analysis.conceptTag,
      conceptTitle: analysis.conceptTitle,
      subject: analysis.subject || 'Math',
      gradeLevel: analysis.estimatedGradeLevel ?? gradeLevel,
      detectedProblemSummary: analysis.detectedProblemSummary,
      conceptSummary: analysis.conceptSummary,
      twinProblem: analysis.twinProblem,
      practiceProblems:
        Array.isArray(analysis.practiceProblems) && analysis.practiceProblems.length > 0
          ? analysis.practiceProblems
          : [analysis.twinProblem],
      socraticHints: analysis.socraticHints,
      encouragement: analysis.encouragement,
      videoStatus,
      videoUrl,
      storyboard,
    });
  } catch (err) {
    return next(err);
  } finally {
    if (tempFilePath) {
      await fs.unlink(tempFilePath).catch(() => {});
    }
  }
});

/**
 * POST /api/homework/practice-concept
 * Starts an instant Twin Problem session from an already-cached concept in concept_library
 * (great for practicing seeded concepts or reviewing past skills without uploading a new photo).
 */
router.post('/practice-concept', requireFeature('math'), async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const studentId = student.id;
    const conceptTag = String(req.body.conceptTag || '').trim();
    if (!conceptTag) {
      return res.status(400).json({ error: 'conceptTag is required.' });
    }

    const [concepts] = await pool.query(
      'SELECT * FROM concept_library WHERE concept_tag = ? LIMIT 1',
      [conceptTag]
    );
    if (concepts.length === 0) {
      return res.status(404).json({ error: `Concept "${conceptTag}" was not found.` });
    }
    const concept = concepts[0];

    if (Math.abs(Number(concept.grade_level) - Number(student.grade_level)) > 1) {
      const [[existingForStudent]] = await pool.query(
        'SELECT id FROM homework_sessions WHERE student_id = ? AND concept_tag = ? LIMIT 1',
        [studentId, concept.concept_tag]
      );
      if (!existingForStudent) {
        return res.status(403).json({
          error: 'This math skill is more than one grade away from your profile grade. Ask a parent to update your grade if needed.',
        });
      }
    }

    const presets = {
      grade3_multiplication_arrays: {
        detectedProblemSummary: 'Using equal rows and columns (arrays) to solve multiplication.',
        twinProblem: {
          question: 'Tutor Balal arranged shiny acorns in 4 equal rows with 5 acorns in each row. How many acorns are there in total?',
          visualModelText: '🌰 🌰 🌰 🌰 🌰\n🌰 🌰 🌰 🌰 🌰\n🌰 🌰 🌰 🌰 🌰\n🌰 🌰 🌰 🌰 🌰',
          choices: ['15', '20', '24', '9'],
          correctChoice: '20',
          celebrationExplanation: 'Spot on! 4 rows of 5 acorns skip-count to 5, 10, 15, 20. So 4 x 5 = 20!',
        },
        socraticHints: [
          {
            stepNumber: 1,
            title: 'Count One Row First',
            hintText: 'Look across the very top row of acorns.',
            guidingQuestion: 'How many acorns do you see in just 1 row?',
          },
          {
            stepNumber: 2,
            title: 'Count the Equal Rows',
            hintText: 'Now count how many rows are stacked going down.',
            guidingQuestion: 'How many equal groups of 5 do we have?',
          },
          {
            stepNumber: 3,
            title: 'Skip-Count by 5s',
            hintText: 'Count by 5s once for every row: 5, 10, 15...',
            guidingQuestion: 'What number do you land on after the 4th row?',
          },
        ],
        encouragement: 'Hoo-hoo! Arrays turn multiplication into an easy picture you can count!',
      },
      grade3_equivalent_fractions: {
        detectedProblemSummary: 'Recognizing equivalent fractions that cover the same part of a whole.',
        twinProblem: {
          question: 'Maya cut a fruit bar into 2 equal pieces and ate 1 piece (1/2). Leo cut an identical bar into 6 equal pieces. How many pieces must Leo eat to match Maya?',
          visualModelText: 'Maya: [ ██████ |        ]  (1/2)\nLeo:  [ ██|██|██ |  |  |  ]  (?/6)',
          choices: ['2/6', '3/6', '4/6', '1/6'],
          correctChoice: '3/6',
          celebrationExplanation: 'Fantastic fraction thinking! 3 out of 6 pieces is half the bar, so 1/2 = 3/6!',
        },
        socraticHints: [
          {
            stepNumber: 1,
            title: 'Find the Halfway Mark',
            hintText: 'Look at the middle line on Maya’s bar showing 1/2.',
            guidingQuestion: 'Where does that exact same halfway line land on Leo’s 6-piece bar?',
          },
          {
            stepNumber: 2,
            title: 'Split 6 Into Two Equal Halves',
            hintText: 'Half of 6 equal pieces means both sides of the bar have the same number of pieces.',
            guidingQuestion: 'What number plus itself equals 6?',
          },
          {
            stepNumber: 3,
            title: 'Check With Multiplication',
            hintText: 'To change the denominator from 2 to 6, we multiplied by 3.',
            guidingQuestion: 'If we also multiply the numerator 1 by 3, what fraction do we get?',
          },
        ],
        encouragement: 'You are a fraction detective! Compare the size of the shaded bars!',
      },
    };

    const fallbackPreset = {
      detectedProblemSummary: concept.summary || `Practicing ${concept.title}.`,
      twinProblem: {
        question: `Warm-up check for "${concept.title}": Which strategy helps you double-check your math step by step?`,
        visualModelText: 'Step 1: Draw a picture -> Step 2: Check equal groups -> Step 3: Verify!',
        choices: [
          'Draw a quick model and check each step',
          'Guess quickly without checking',
          'Skip the numbers in the question',
          'Erase the problem',
        ],
        correctChoice: 'Draw a quick model and check each step',
        celebrationExplanation: 'Great habit! Drawing a model makes every math concept easier to see and verify.',
      },
      socraticHints: [
        {
          stepNumber: 1,
          title: 'Read Carefully',
          hintText: 'Look for the key numbers and what the question asks.',
          guidingQuestion: 'What are we trying to find out?',
        },
        {
          stepNumber: 2,
          title: 'Picture It',
          hintText: 'A sketch, number line, or array makes hidden patterns pop out.',
          guidingQuestion: 'How could you draw this problem on a whiteboard?',
        },
        {
          stepNumber: 3,
          title: 'Check Your Work',
          hintText: 'Test your answer to see if it makes sense.',
          guidingQuestion: 'Does your answer match your picture?',
        },
      ],
      encouragement: 'Hoo-hoo! Let us practice this skill together!',
    };

    const chosen = CONCEPT_PRACTICE_PRESETS[concept.concept_tag] || fallbackPreset;
    const [[prevDone]] = await pool.query(
      `SELECT COUNT(*) AS cnt
       FROM homework_sessions
       WHERE student_id = ? AND concept_tag = ? AND is_completed = TRUE`,
      [studentId, concept.concept_tag]
    );
    const useFresh = Boolean(req.body.fresh) || Number(prevDone?.cnt || 0) > 0;
    const practiceProblems = useFresh
      ? generateFreshMathProblems(concept.concept_tag, concept.grade_level)
      : Array.isArray(chosen.practiceProblems) && chosen.practiceProblems.length > 0
      ? chosen.practiceProblems
      : [chosen.twinProblem];
    const primaryProblem = practiceProblems[0] || chosen.twinProblem;

    const [sessionResult] = await pool.query(
      `INSERT INTO homework_sessions (
        student_id, concept_tag, detected_problem_summary,
        twin_problem_json, socratic_hints_json
      ) VALUES (?, ?, ?, ?, ?)`,
      [
        studentId,
        concept.concept_tag,
        chosen.detectedProblemSummary,
        JSON.stringify(primaryProblem),
        JSON.stringify(chosen.socraticHints),
      ]
    );

    return res.status(201).json({
      sessionId: sessionResult.insertId,
      studentId,
      conceptTag: concept.concept_tag,
      conceptTitle: concept.title,
      subject: concept.subject,
      gradeLevel: concept.grade_level,
      detectedProblemSummary: chosen.detectedProblemSummary,
      conceptSummary: concept.summary,
      twinProblem: primaryProblem,
      practiceProblems,
      isFreshSet: useFresh,
      socraticHints: chosen.socraticHints,
      encouragement: chosen.encouragement,
      videoStatus: concept.video_status,
      videoUrl: concept.video_url,
      storyboard: safeJsonParse(concept.storyboard_json, []),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/homework/fresh-problems
 * Generates 3 brand-new math practice problems for the same concept right inside an active Tutor Session,
 * creating a fresh homework_session so solving them awards new stars and mastery!
 */
router.post('/fresh-problems', requireFeature('math'), async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const conceptTag = String(req.body.conceptTag || '').trim();
    const gradeLevel = Number(student.grade_level);

    if (!conceptTag) {
      return res.status(400).json({ error: 'conceptTag is required.' });
    }

    const [concepts] = await pool.query(
      'SELECT concept_tag, title, grade_level, summary FROM concept_library WHERE concept_tag = ? LIMIT 1',
      [conceptTag]
    );
    const concept = concepts[0];

    if (concept && Number(concept.grade_level) !== Number(student.grade_level)) {
      const [[existingForStudent]] = await pool.query(
        'SELECT id FROM homework_sessions WHERE student_id = ? AND concept_tag = ? LIMIT 1',
        [student.id, concept.concept_tag]
      );
      if (!existingForStudent) {
        return res.status(403).json({
          error: 'This math skill belongs to a different grade level. Ask a parent to update your grade if needed.',
        });
      }
    }
    const resolvedGrade = concept ? Number(concept.grade_level) : gradeLevel;
    const preset = CONCEPT_PRACTICE_PRESETS[conceptTag];

    const practiceProblems = generateFreshMathProblems(conceptTag, resolvedGrade);
    const socraticHints = preset?.socraticHints || [
      { stepNumber: 1, title: 'Read Carefully', hintText: 'Spot the numbers and what the question asks.', guidingQuestion: 'What are we finding?' },
      { stepNumber: 2, title: 'Use the Helper Tool', hintText: 'Open the Helper Tool below to model the numbers visually.', guidingQuestion: 'What picture matches the problem?' },
      { stepNumber: 3, title: 'Double-Check', hintText: 'Test your answer back in the story.', guidingQuestion: 'Does your answer make sense?' },
    ];

    let sessionId = null;
    if (concept) {
      const [sessionResult] = await pool.query(
        `INSERT INTO homework_sessions (
          student_id, concept_tag, detected_problem_summary,
          twin_problem_json, socratic_hints_json
        ) VALUES (?, ?, ?, ?, ?)`,
        [
          student.id,
          concept.concept_tag,
          preset?.detectedProblemSummary || concept.summary || `Fresh practice for ${concept.title}`,
          JSON.stringify(practiceProblems[0]),
          JSON.stringify(socraticHints),
        ]
      );
      sessionId = sessionResult.insertId;
    }

    return res.status(201).json({
      sessionId,
      conceptTag,
      twinProblem: practiceProblems[0],
      practiceProblems,
      socraticHints,
      isFreshSet: true,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
