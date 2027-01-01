import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';
import pool from '../config/mysql.js';
import { requireAuth, resolveOwnedStudent } from '../middleware/auth.js';
import { requireAnyFeature, requireFeature } from '../middleware/featureGate.js';
import { checkDailyFeatureQuota } from '../services/aiCache.js';
import { evaluateReadingAudio } from '../services/readingEvaluator.js';
import {
  defineWordForChild,
  generateComprehensionQuiz,
  generateGradeStory,
} from '../services/readingHelper.js';
import { awardStarsAndCheckBadges } from '../services/rewardsEngine.js';
import { extractBookPageText } from '../services/storybookOcr.js';
import { evaluateQuizScore } from '../utils/quizScoring.js';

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
    text: 'When the ocean waves retreat at low tide, rocky pools along the coast reveal miniature underwater worlds. Bright orange sea stars cling tightly to smooth stones using hundreds of tiny tube feet so crashing surf cannot wash them away. Beneath ribbons of swaying green seaweed, clever hermit crabs scuttle sideways, searching for larger empty shells to turn into new homes. Near the sunlit surface, pale green sea anemones wave their soft tentacles to trap drifting snacks, then fold into jelly-like domes whenever a shadow passes overhead. Exploring a tide pool gently—looking closely without disturbing its fragile residents—shows how remarkably ocean animals adapt to surviving between sea and shore.',
  },
  {
    id: 'g5-telescope-roof',
    gradeLevel: 5,
    title: 'Stargazing Through the Brass Telescope',
    text: 'After the summer sun dipped beneath the neighborhood rooftops, Elena carried her grandfather’s polished brass telescope out onto the flat wooden deck. She checked her laminated star chart, aligned the slender finder scope with a steady golden point low in the southern sky, and turned the focusing knob a millimeter at a time. Suddenly, a blurry speck sharpened into the unmistakable globe of Saturn! Its wide, icy rings shimmered like silver dust suspended across dark velvet, while a tiny pinpoint beside the planet revealed Titan, Saturn’s largest moon. Elena sketched the tilted rings carefully in her observation notebook, marveling that the starlight reaching her eye had traveled across hundreds of millions of miles of silent space just to greet her on a clear Friday night.',
  },
  {
    id: 'g6-renewable-wind',
    gradeLevel: 6,
    title: 'Harvesting the Prairie Wind',
    text: 'Across the wide, sunlit expanse of the Great Plains, rows of sleek white wind turbines rise more than two hundred feet above the waving prairie grass. Even on calm-feeling afternoons, steady air currents sweep across the open flatlands and push against each turbine’s sculpted aerodynamic blades—shaped much like the wings of an airplane. As the rotor turns, a gearbox inside the elevated housing accelerates the motion to spin an electrical generator, transforming invisible kinetic energy from moving air into clean electricity without burning fossil fuels or releasing smoke. Underground cables gather power from dozens of neighboring turbines and carry it to substations that light homes, schools, and farms miles away. Because farmers can still graze cattle and grow crops right up to the base of each tower, wind farms allow rural communities to harvest both food and renewable energy from the very same land.',
  },
];

const router = express.Router();

/**
 * GET /api/reading/passages?studentId=1
 * Returns reading passages from MySQL filtered strictly to the student's profile grade level
 * (including curated global K-6 passages + private AI stories created by this family).
 */
router.get('/passages', requireAuth, requireFeature('reading'), async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.query.studentId, req.parent.id);
    const gradeLevel = Number(student.grade_level);

    const readMap = new Map();
    const [readRows] = await pool.query(
      `SELECT passage_title, COUNT(*) AS read_count, ROUND(MAX(accuracy_pct), 0) AS best_acc
       FROM reading_sessions
       WHERE student_id = ?
       GROUP BY passage_title`,
      [student.id]
    );
    for (const r of readRows) {
      readMap.set(String(r.passage_title || '').trim().toLowerCase(), {
        readCount: Number(r.read_count || 0),
        bestAccuracyPct: r.best_acc !== null ? Number(r.best_acc) : null,
      });
    }

    const [rows] = await pool.query(
      `SELECT slug, parent_id, grade_level, theme, title, passage_text, created_at
       FROM reading_passages
       WHERE (parent_id IS NULL OR parent_id = ?) AND grade_level = ?
       ORDER BY (parent_id IS NOT NULL) DESC, id ASC`,
      [req.parent.id, gradeLevel]
    );

    const mapped =
      rows.length > 0
        ? rows.map((r) => {
            const hist = readMap.get(String(r.title || '').trim().toLowerCase());
            return {
              id: r.slug,
              gradeLevel: Number(r.grade_level),
              theme: r.theme || 'Story',
              title: r.title,
              text: r.passage_text,
              isCustomAi: r.parent_id !== null,
              readCount: hist?.readCount || 0,
              bestAccuracyPct: hist?.bestAccuracyPct ?? null,
            };
          })
        : STARTER_PASSAGES.filter((p) => gradeLevel === null || p.gradeLevel === gradeLevel).map(
            (p) => {
              const hist = readMap.get(String(p.title || '').trim().toLowerCase());
              return {
                ...p,
                theme: 'Story',
                isCustomAi: false,
                readCount: hist?.readCount || 0,
                bestAccuracyPct: hist?.bestAccuracyPct ?? null,
              };
            }
          );

    // Sort UNREAD stories first so the child always lands on a fresh story they haven't read yet!
    const passages = [...mapped].sort((a, b) => {
      const aRead = a.readCount > 0 ? 1 : 0;
      const bRead = b.readCount > 0 ? 1 : 0;
      return aRead - bRead;
    });

    return res.json({ passages });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/reading/generate-story
 * Creates a brand-new grade-calibrated AI story for the active student and saves it
 * to reading_passages scoped strictly to this family.
 */
router.post('/generate-story', requireAuth, requireFeature('ai_story_maker'), async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const topic = String(req.body.topic || 'Adventure').trim().slice(0, 60);

    // Pull 1 active phonics gap so Tutor Balal weaves practice words into the new story!
    const [gaps] = await pool.query(
      `SELECT phonics_rule FROM student_phonics_gaps
       WHERE student_id = ? AND status IN ('active', 'improving')
       ORDER BY FIELD(status, 'active', 'improving'), last_seen_at DESC
       LIMIT 1`,
      [student.id]
    );
    const focusPhonicsRule = gaps[0]?.phonics_rule || null;

    const quota = await checkDailyFeatureQuota({
      parentId: req.parent.id,
      feature: 'generate_story',
      maxPerDay: Number(process.env.MAX_AI_STORIES_PER_DAY || 10),
    });
    if (!quota.allowed) {
      return res.status(429).json({
        error: `Hoo-hoo! Your family already created ${quota.limit} brand-new AI stories today. Pick any story from your library above, and we can write more tomorrow!`,
      });
    }

    const generated = await generateGradeStory({
      topic,
      gradeLevel: student.grade_level,
      studentName: student.name,
      focusPhonicsRule,
      parentId: req.parent.id,
      studentId: student.id,
    });

    const slug = `ai-p${req.parent.id}-g${student.grade_level}-${Date.now()}`;
    await pool.query(
      `INSERT INTO reading_passages (
        slug, parent_id, grade_level, theme, title, passage_text, comprehension_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        slug,
        req.parent.id,
        student.grade_level,
        generated.theme || topic,
        generated.title,
        generated.passageText,
        JSON.stringify(generated.questions || []),
      ]
    );

    return res.status(201).json({
      passage: {
        id: slug,
        gradeLevel: student.grade_level,
        theme: generated.theme || topic,
        title: generated.title,
        text: generated.passageText,
        isCustomAi: true,
      },
      focusPhonicsRule,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/reading/scan-page
 * Runs Gemini 2.5 Flash Vision OCR on a photographed storybook page and returns clean readable text.
 */
router.post('/scan-page', requireAuth, requireFeature('reading'), imageUpload.single('image'), async (req, res, next) => {
  const tempFilePath = req.file?.path;
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please take or upload a photo of a book page first.' });
    }

    const quota = await checkDailyFeatureQuota({
      parentId: req.parent.id,
      feature: 'book_ocr',
      maxPerDay: Number(process.env.MAX_BOOK_SCANS_PER_DAY || 20),
    });
    if (!quota.allowed) {
      return res.status(429).json({
        error: `Your family has scanned ${quota.limit} book pages today! Try any story from your grade library, or scan more tomorrow.`,
      });
    }

    const imageBuffer = await fs.readFile(tempFilePath);
    const ocrResult = await extractBookPageText({
      imageBuffer,
      mimeType: req.file.mimetype,
      parentId: req.parent.id,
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
router.post('/evaluate', requireAuth, requireAnyFeature(['reading', 'islamic_studies']), audioUpload.single('audio'), async (req, res, next) => {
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
    const gradeLevel = Number(student.grade_level);

    const quota = await checkDailyFeatureQuota({
      parentId: req.parent.id,
      feature: 'reading_evaluate',
      maxPerDay: Number(process.env.MAX_READING_EVALS_PER_DAY || 30),
    });
    if (!quota.allowed) {
      return res.status(429).json({
        error: `Awesome reading today! Your family reached today’s limit of ${quota.limit} AI read-aloud checks. Try a Story Quiz or Math Quest, and come back tomorrow!`,
      });
    }

    const audioBuffer = await fs.readFile(tempFilePath);
    const evaluation = await evaluateReadingAudio({
      audioBuffer,
      mimeType: req.file.mimetype || 'audio/webm',
      expectedText,
      durationSeconds,
      gradeLevel,
      studentName: student.name,
      parentId: req.parent.id,
      studentId: student.id,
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

    // Award stars (+total & +balance), update daily streak, and check achievement badges
    const rewardResult = await awardStarsAndCheckBadges(student.id, starsEarned, ['bookworm']);

    return res.status(201).json({
      readingSessionId: insertRes.insertId,
      passageTitle,
      ...evaluation,
      starsEarned,
      student: rewardResult.student,
      newlyUnlockedBadges: rewardResult.newlyUnlockedBadges,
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
 * POST /api/reading/define-word
 * Kid-friendly dictionary definition & syllable breakdown for any tapped story word.
 */
router.post('/define-word', requireAuth, requireAnyFeature(['reading', 'islamic_studies']), async (req, res, next) => {
  try {
    const word = String(req.body.word || '').trim();
    const contextSentence = String(req.body.contextSentence || '').trim();
    const gradeLevel = Number(req.body.gradeLevel ?? 3);

    const definition = await defineWordForChild({
      word,
      contextSentence,
      gradeLevel,
      parentId: req.parent.id,
    });
    return res.json(definition);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/reading/comprehension
 * Generates 2 kid-friendly comprehension questions for the current reading passage.
 */
router.post('/comprehension', requireAuth, requireFeature('reading'), async (req, res, next) => {
  try {
    const passageTitle = String(req.body.passageTitle || 'Story Passage').trim();
    const passageText = String(req.body.passageText || '').trim();
    const gradeLevel = Number(req.body.gradeLevel ?? 3);
    const fresh = Boolean(req.body.fresh);

    const quiz = await generateComprehensionQuiz({
      passageTitle,
      passageText,
      gradeLevel,
      fresh,
      parentId: req.parent.id,
    });
    return res.json(quiz);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/reading/comprehension/complete
 * Awards bonus stars (+3) and checks the Story Detective badge after a comprehension quiz.
 */
router.post('/comprehension/complete', requireAuth, requireFeature('reading'), async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const scoreCorrect = Math.max(0, Number(req.body.scoreCorrect || 0));
    const totalQuestions = Math.max(
      1,
      Math.min(20, Number(req.body.totalQuestions || Math.max(4, scoreCorrect)))
    );
    const { passed, scorePct, requiredScorePct } = evaluateQuizScore({
      scoreCorrect,
      totalQuestions,
    });
    const starsEarned = passed ? 3 : 0;

    const rewardResult = passed
      ? await awardStarsAndCheckBadges(student.id, starsEarned, ['story_detective'])
      : { student: null, newlyUnlockedBadges: [] };

    return res.json({
      passed,
      scoreCorrect,
      totalQuestions,
      scorePct,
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
