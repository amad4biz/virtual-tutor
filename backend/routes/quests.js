import express from 'express';
import pool from '../config/mysql.js';
import { SPELLING_BANKS } from '../data/spellingBank.js';
import { resolveOwnedStudent } from '../middleware/auth.js';
import { awardStarsAndCheckBadges } from '../services/rewardsEngine.js';
import {
  enrichCustomSpellingWords,
  generateFreshSpellingWords,
} from '../services/spellingGenerator.js';
import { evaluateQuizScore } from '../utils/quizScoring.js';

const router = express.Router();

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function sanitizeWord(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .slice(0, 32);
}

function safeJsonParse(value, fallback = []) {
  if (Array.isArray(value)) return value;
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function buildNumericChoices(correct, minVal = 0, step = 1) {
  const set = new Set([correct]);
  const offsets = shuffle([-3, -2, -1, 1, 2, 3, 4, -4, 5, 10]);
  for (const offset of offsets) {
    if (set.size >= 4) break;
    const candidate = correct + offset * step;
    if (candidate >= minVal && candidate !== correct) {
      set.add(candidate);
    }
  }
  let bump = 1;
  while (set.size < 4) {
    set.add(correct + bump * step);
    bump++;
  }
  return shuffle([...set].map(String));
}

function generateMathFluencyQuestions(gradeLevel) {
  const grade = Math.max(0, Math.min(6, Number(gradeLevel ?? 3)));
  const questions = [];

  for (let i = 0; i < 5; i++) {
    if (grade === 0) {
      const a = randInt(1, 5);
      const b = randInt(1, 5);
      const ans = a + b;
      const isStory = i === 2 || i === 4;
      questions.push({
        id: `m-${i + 1}`,
        prompt: isStory
          ? `Story Problem: Pip found ${a} shiny acorns in the yard and ${b} more under a bush. How many acorns does Pip have altogether?`
          : `How many stars are ${a} + ${b}?`,
        visualHint: isStory
          ? `${'🌰'.repeat(a)}  +  ${'🌰'.repeat(b)}`
          : `${'⭐'.repeat(a)}  +  ${'⭐'.repeat(b)}`,
        choices: buildNumericChoices(ans, 1, 1),
        correctAnswer: String(ans),
        explanation: `${a} plus ${b} equals ${ans}! Count them all together.`,
      });
    } else if (grade <= 2) {
      const isAdd = i % 2 === 0;
      const isStory = i === 2 || i === 4;
      const maxNum = grade === 1 ? 10 : 20;
      if (isAdd) {
        const a = randInt(2, maxNum);
        const b = randInt(2, maxNum);
        const ans = a + b;
        questions.push({
          id: `m-${i + 1}`,
          prompt: isStory
            ? `Story Problem: Maya collected ${a} blue shells and ${b} yellow shells at the beach. How many shells did she collect in all?`
            : `What is ${a} + ${b}?`,
          visualHint: `Start at ${a} and count up ${b} more!`,
          choices: buildNumericChoices(ans, 1, 1),
          correctAnswer: String(ans),
          explanation: `Awesome! ${a} + ${b} = ${ans}.`,
        });
      } else {
        const b = randInt(2, Math.floor(maxNum * 0.7));
        const ans = randInt(2, maxNum);
        const a = ans + b;
        questions.push({
          id: `m-${i + 1}`,
          prompt: isStory
            ? `Story Problem: Leo had ${a} crayons in his box and lent ${b} crayons to his friends. How many crayons are left?`
            : `What is ${a} − ${b}?`,
          visualHint: `Start at ${a} and hop back ${b} steps!`,
          choices: buildNumericChoices(ans, 0, 1),
          correctAnswer: String(ans),
          explanation: `Great subtraction! ${a} − ${b} = ${ans}.`,
        });
      }
    } else if (grade <= 4) {
      const isMult = i % 3 !== 2;
      const isStory = i === 2 || i === 4;
      const maxFactor = grade === 3 ? 9 : 12;
      if (isMult) {
        const a = randInt(2, maxFactor);
        const b = randInt(2, maxFactor);
        const ans = a * b;
        questions.push({
          id: `m-${i + 1}`,
          prompt: isStory
            ? `Word Problem: A classroom has ${a} neat tables with ${b} markers on each table. How many markers are there altogether?`
            : `What is ${a} × ${b}?`,
          visualHint: `Picture ${a} equal rows with ${b} items in each row!`,
          choices: buildNumericChoices(ans, 2, a <= 4 ? 2 : 3),
          correctAnswer: String(ans),
          explanation: `Spot on! ${a} groups of ${b} equals ${ans}.`,
        });
      } else {
        const divisor = randInt(2, grade === 3 ? 8 : 11);
        const quotient = randInt(2, grade === 3 ? 9 : 12);
        const dividend = divisor * quotient;
        questions.push({
          id: `m-${i + 1}`,
          prompt: isStory
            ? `Word Problem: Tutor Balal shared ${dividend} cookies equally into ${divisor} baskets. How many cookies go in each basket?`
            : `What is ${dividend} ÷ ${divisor}?`,
          visualHint: `Think: ${divisor} × ? = ${dividend}`,
          choices: buildNumericChoices(quotient, 1, 1),
          correctAnswer: String(quotient),
          explanation: `You got it! ${dividend} ÷ ${divisor} = ${quotient} because ${divisor} × ${quotient} = ${dividend}.`,
        });
      }
    } else {
      const pattern = i % 3;
      const isStory = i === 2 || i === 4;
      if (pattern === 0) {
        const base = randInt(2, 9);
        const mult = randInt(2, 5);
        const addend = randInt(3, 12);
        const ans = base * mult + addend;
        questions.push({
          id: `m-${i + 1}`,
          prompt: isStory
            ? `Word Problem: Elena bought ${mult} notebooks at $${base} each plus a $${addend} backpack badge. What was her total cost in dollars?`
            : `Solve using order of operations: ${addend} + ${base} × ${mult}`,
          visualHint: `Multiply ${base} × ${mult} first, then add ${addend}!`,
          choices: buildNumericChoices(ans, 1, 2),
          correctAnswer: String(ans),
          explanation: `First ${base} × ${mult} = ${base * mult}, then ${addend} + ${base * mult} = ${ans}!`,
        });
      } else if (pattern === 1) {
        const tenthsA = randInt(12, 48);
        const tenthsB = randInt(11, 39);
        const ans = ((tenthsA + tenthsB) / 10).toFixed(1);
        const distractors = [
          ((tenthsA + tenthsB + 10) / 10).toFixed(1),
          ((tenthsA + tenthsB - 2) / 10).toFixed(1),
          ((tenthsA + tenthsB + 3) / 10).toFixed(1),
        ];
        questions.push({
          id: `m-${i + 1}`,
          prompt: isStory
            ? `Word Problem: A trail hiker walked ${(tenthsA / 10).toFixed(1)} miles before lunch and ${(tenthsB / 10).toFixed(1)} miles after lunch. How many miles did they walk in all?`
            : `Add the decimals: ${(tenthsA / 10).toFixed(1)} + ${(tenthsB / 10).toFixed(1)}`,
          visualHint: 'Line up the decimal points before adding tenths and ones.',
          choices: shuffle([ans, ...distractors]),
          correctAnswer: ans,
          explanation: `Nice decimal work! ${(tenthsA / 10).toFixed(1)} + ${(tenthsB / 10).toFixed(1)} = ${ans}.`,
        });
      } else {
        const pctOptions = [10, 20, 25, 50];
        const pct = pctOptions[randInt(0, pctOptions.length - 1)];
        const whole = randInt(2, 8) * 20;
        const ans = (whole * pct) / 100;
        questions.push({
          id: `m-${i + 1}`,
          prompt: isStory
            ? `Word Problem: A $${whole} scooter is ${pct}% off today! How many dollars is the discount?`
            : `What is ${pct}% of ${whole}?`,
          visualHint:
            pct === 50
              ? '50% means exactly half!'
              : pct === 25
              ? '25% means one quarter (divide by 4)!'
              : `Find 10% of ${whole} (${whole / 10}) first!`,
          choices: buildNumericChoices(ans, 1, 2),
          correctAnswer: String(ans),
          explanation: `Brilliant! ${pct}% of ${whole} is ${ans}.`,
        });
      }
    }
  }

  return questions;
}

async function getStudentSpellingStats(studentId) {
  const [masteryRows] = await pool.query(
    `SELECT word, status, correct_count, wrong_count, source, sentence, hint, last_practiced_at
     FROM student_spelling_mastery
     WHERE student_id = ?
     ORDER BY last_practiced_at DESC`,
    [studentId]
  );

  const [customRows] = await pool.query(
    `SELECT word, sentence, hint, created_at
     FROM spelling_word_bank
     WHERE scope_key = ?
     ORDER BY created_at DESC`,
    [`student_${studentId}`]
  );

  const masteredRows = masteryRows.filter((r) => r.status === 'mastered');
  const masteredSet = new Set(masteredRows.map((r) => r.word.toLowerCase()));
  const retryRows = masteryRows.filter((r) => r.status === 'learning' && Number(r.wrong_count) > 0);
  const unmasteredCustom = customRows.filter((r) => !masteredSet.has(r.word.toLowerCase()));

  return {
    masteredCount: masteredRows.length,
    retryCount: retryRows.length,
    customTotalCount: customRows.length,
    customRemainingCount: unmasteredCustom.length,
    masteredWords: masteredRows.slice(0, 24).map((r) => ({
      word: r.word,
      correctCount: Number(r.correct_count),
      source: r.source,
      lastPracticedAt: r.last_practiced_at,
    })),
    retryWords: retryRows.slice(0, 15).map((r) => ({
      word: r.word,
      wrongCount: Number(r.wrong_count),
      hint: r.hint,
      source: r.source,
    })),
    customWords: customRows.map((r) => ({
      word: r.word,
      sentence: r.sentence,
      hint: r.hint,
      mastered: masteredSet.has(r.word.toLowerCase()),
    })),
  };
}

/**
 * Adaptive Non-Repeating Spelling Bee Generator:
 * - Excludes words the student already mastered (unless mode === 'review_mastered')
 * - Tier 1: Parent Custom Weekly School Words (unmastered)
 * - Tier 2: Previously Missed Words (status='learning', wrong_count > 0 -> isRetry: true)
 * - Tier 3: Active Reading Coach Phonics Gaps (unmastered)
 * - Tier 4: Expanded 35-word Curated Grade Bank + Shared Cached AI Bank -> Auto Gemini Fresh Pack!
 */
async function generateSpellingQuestions(studentId, gradeLevel, mode = 'adaptive') {
  const grade = Math.max(0, Math.min(6, Number(gradeLevel ?? 3)));
  const scopeKey = `student_${studentId}`;

  const [masteryRows] = await pool.query(
    `SELECT word, status, wrong_count, sentence, hint, source, last_practiced_at
     FROM student_spelling_mastery
     WHERE student_id = ?
     ORDER BY last_practiced_at ASC`,
    [studentId]
  );

  const masteredRows = masteryRows.filter((r) => r.status === 'mastered');
  const masteredSet = new Set(masteredRows.map((r) => r.word.toLowerCase()));
  const retryRows = masteryRows.filter((r) => r.status === 'learning' && Number(r.wrong_count) > 0);

  // Lookup helper for fallback sentences/hints from curated banks
  const curatedLookup = new Map();
  for (const bankList of Object.values(SPELLING_BANKS)) {
    for (const item of bankList) {
      curatedLookup.set(item.word.toLowerCase(), item);
    }
  }

  const selected = [];
  const usedWords = new Set();

  const pushWord = (entry) => {
    const clean = sanitizeWord(entry.word);
    if (clean.length < 2 || clean.length > 20 || usedWords.has(clean)) return false;
    usedWords.add(clean);
    const curated = curatedLookup.get(clean);
    selected.push({
      word: clean,
      sentence:
        entry.sentence ||
        curated?.sentence ||
        `Listen carefully and spell the word "${clean}".`,
      hint:
        entry.hint ||
        curated?.hint ||
        `Starts with "${clean[0].toUpperCase()}" (${clean.length} letters).`,
      fromPhonicsGap: Boolean(entry.fromPhonicsGap),
      isRetry: Boolean(entry.isRetry),
      isCustomList: Boolean(entry.isCustomList),
      isReviewMode: Boolean(entry.isReviewMode),
      source: entry.source || 'curated',
    });
    return true;
  };

  // Optional Review Mastered Words Mode (when student/parent taps "Review Mastered Words")
  if (mode === 'review_mastered' && masteredRows.length > 0) {
    for (const row of masteredRows) {
      if (selected.length >= 5) break;
      pushWord({
        word: row.word,
        sentence: row.sentence,
        hint: row.hint,
        source: row.source,
        isReviewMode: true,
      });
    }
    return {
      questions: selected.map((entry, idx) => ({
        id: `s-${idx + 1}`,
        ...entry,
        scrambledLetters: shuffle(entry.word.split('')),
      })),
      modeUsed: 'review_mastered',
      reviewFallback: false,
    };
  }

  // If the student explicitly requested a Fresh AI Word Pack, skip Tiers 1-4A and go straight to Gemini!
  let focusPhonicsRules = [];
  if (mode !== 'fresh_ai') {
    // TIER 1: Parent Custom Weekly School Words (up to 3 unmastered)
    const [customRows] = await pool.query(
      `SELECT word, sentence, hint
       FROM spelling_word_bank
       WHERE scope_key = ?
       ORDER BY created_at DESC`,
      [scopeKey]
    );
    for (const row of shuffle(customRows)) {
      if (selected.length >= 3) break;
      const clean = sanitizeWord(row.word);
      if (!masteredSet.has(clean)) {
        pushWord({
          word: clean,
          sentence: row.sentence,
          hint: row.hint,
          source: 'parent_custom',
          isCustomList: true,
        });
      }
    }

    // TIER 2: Previously Missed Words (up to 2 retry words, oldest missed first)
    let retryAdded = 0;
    for (const row of retryRows) {
      if (selected.length >= 5 || retryAdded >= 2) break;
      const clean = sanitizeWord(row.word);
      if (!masteredSet.has(clean)) {
        if (
          pushWord({
            word: clean,
            sentence: row.sentence,
            hint: row.hint,
            source: row.source || 'curated',
            isRetry: true,
          })
        ) {
          retryAdded++;
        }
      }
    }

    // TIER 3: Active Reading Coach Phonics Gaps (up to 2 unmastered words)
    const [gaps] = await pool.query(
      `SELECT phonics_rule, explanation, example_words_json
       FROM student_phonics_gaps
       WHERE student_id = ? AND status IN ('active', 'improving')
       ORDER BY FIELD(status, 'active', 'improving'), last_seen_at DESC
       LIMIT 3`,
      [studentId]
    );

    let phonicsAdded = 0;
    focusPhonicsRules = gaps.map((g) => g.phonics_rule).filter(Boolean);
    for (const gap of gaps) {
      const words = safeJsonParse(gap.example_words_json, []);
      for (const rawWord of words) {
        if (selected.length >= 5 || phonicsAdded >= 2) break;
        const clean = sanitizeWord(rawWord);
        if (clean.length >= 3 && clean.length <= 12 && !masteredSet.has(clean)) {
          if (
            pushWord({
              word: clean,
              sentence: `Can you spell "${clean}"? This practices your focus skill: ${gap.phonics_rule}.`,
              hint: `Phonics Focus: ${gap.phonics_rule}`,
              fromPhonicsGap: true,
              source: 'phonics_gap',
            })
          ) {
            phonicsAdded++;
          }
        }
      }
    }

    // TIER 4A: Global Cached AI Words + Curated 35-Word Grade Bank (strictly excluding masteredSet)
    if (selected.length < 5) {
      const [aiCachedRows] = await pool.query(
        `SELECT word, sentence, hint
         FROM spelling_word_bank
         WHERE scope_key = 'global' AND grade_level = ?`,
        [grade]
      );

      const gradePool = shuffle([
        ...(SPELLING_BANKS[grade] || SPELLING_BANKS[3]).map((w) => ({ ...w, source: 'curated' })),
        ...aiCachedRows.map((r) => ({
          word: r.word,
          sentence: r.sentence,
          hint: r.hint,
          source: 'ai_generated',
        })),
      ]);

      for (const item of gradePool) {
        if (selected.length >= 5) break;
        const clean = sanitizeWord(item.word);
        if (!masteredSet.has(clean)) {
          pushWord(item);
        }
      }
    }
  }

  // TIER 4B: Dynamic Gemini Fresh Word Pack (triggered automatically when grade bank runs low OR mode === 'fresh_ai')
  let usedFreshAi = false;
  if (selected.length < 5) {
    const excludeWords = [...masteredSet, ...usedWords];
    const freshPack = await generateFreshSpellingWords({
      gradeLevel: grade,
      excludeWords,
      focusPhonicsRules,
      count: 10,
    });

    if (freshPack.length > 0) {
      usedFreshAi = true;
      for (const item of freshPack) {
        await pool.query(
          `INSERT IGNORE INTO spelling_word_bank (
            scope_key, student_id, grade_level, word, sentence, hint, source
          ) VALUES ('global', NULL, ?, ?, ?, ?, 'ai_generated')`,
          [grade, item.word, item.sentence, item.hint]
        );
        if (selected.length < 5 && !masteredSet.has(item.word)) {
          pushWord(item);
        }
      }
    }
  }

  // TIER 4C: Offline Challenge Overflow (try next grade up if Gemini was unavailable)
  if (selected.length < 5 && grade < 6) {
    const nextGradePool = shuffle(SPELLING_BANKS[grade + 1] || []);
    for (const item of nextGradePool) {
      if (selected.length >= 5) break;
      const clean = sanitizeWord(item.word);
      if (!masteredSet.has(clean)) {
        pushWord({
          ...item,
          hint: `Bonus Challenge Word! ${item.hint}`,
          source: 'curated',
        });
      }
    }
  }

  // Last Resort: Review oldest mastered words if completely offline and every bank is mastered
  let reviewFallback = false;
  if (selected.length < 5 && masteredRows.length > 0) {
    reviewFallback = true;
    for (const row of masteredRows) {
      if (selected.length >= 5) break;
      pushWord({
        word: row.word,
        sentence: row.sentence,
        hint: row.hint,
        source: row.source,
        isReviewMode: true,
      });
    }
  }

  return {
    questions: selected.map((entry, idx) => ({
      id: `s-${idx + 1}`,
      ...entry,
      scrambledLetters: shuffle(entry.word.split('')),
    })),
    modeUsed: usedFreshAi ? 'fresh_ai' : mode,
    reviewFallback,
  };
}

/**
 * GET /api/quests/spelling-stats/:studentId
 * Returns the child's mastered words count, missed retry words, and parent custom weekly list.
 */
router.get('/spelling-stats/:studentId', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.params.studentId, req.parent.id);
    const stats = await getStudentSpellingStats(student.id);
    return res.json({
      studentId: student.id,
      gradeLevel: student.grade_level,
      ...stats,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/quests/custom-words/:studentId
 * Parent adds weekly school spelling words (enriched with kid-friendly sentences & phonics hints).
 */
router.post('/custom-words/:studentId', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.params.studentId, req.parent.id);
    const rawInput = Array.isArray(req.body.words)
      ? req.body.words
      : String(req.body.wordsText || '')
          .split(/[\n,;\s]+/)
          .filter(Boolean);

    const enriched = await enrichCustomSpellingWords({
      words: rawInput,
      gradeLevel: student.grade_level,
    });

    if (enriched.length === 0) {
      return res.status(400).json({
        error: 'Please enter at least one valid English spelling word (2 to 20 letters).',
      });
    }

    const scopeKey = `student_${student.id}`;
    for (const item of enriched) {
      await pool.query(
        `INSERT INTO spelling_word_bank (
          scope_key, student_id, grade_level, word, sentence, hint, source
        ) VALUES (?, ?, ?, ?, ?, ?, 'parent_custom')
        ON DUPLICATE KEY UPDATE
          sentence = VALUES(sentence),
          hint = VALUES(hint)`,
        [scopeKey, student.id, student.grade_level, item.word, item.sentence, item.hint]
      );

      // If parent explicitly puts a word onto this week's list, make sure it is active to practice!
      await pool.query(
        `UPDATE student_spelling_mastery
         SET status = 'learning'
         WHERE student_id = ? AND word = ?`,
        [student.id, item.word]
      );
    }

    const stats = await getStudentSpellingStats(student.id);
    return res.status(201).json({
      addedCount: enriched.length,
      addedWords: enriched,
      stats,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/quests/custom-words/:studentId/:word
 * Parent removes a word from the child's custom weekly list.
 */
router.delete('/custom-words/:studentId/:word', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.params.studentId, req.parent.id);
    const clean = sanitizeWord(req.params.word);
    await pool.query(
      'DELETE FROM spelling_word_bank WHERE scope_key = ? AND word = ?',
      [`student_${student.id}`, clean]
    );
    const stats = await getStudentSpellingStats(student.id);
    return res.json({ deletedWord: clean, stats });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/quests/generate/:studentId?type=math_fluency|spelling_bee&mode=adaptive|review_mastered|fresh_ai
 */
router.get('/generate/:studentId', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.params.studentId, req.parent.id);
    const type = req.query.type === 'spelling_bee' ? 'spelling_bee' : 'math_fluency';

    if (type === 'math_fluency') {
      return res.json({
        questType: 'math_fluency',
        title: '5-Minute Math Fluency Quest',
        gradeLevel: student.grade_level,
        studentId: student.id,
        questions: generateMathFluencyQuestions(student.grade_level),
      });
    }

    const rawMode = String(req.query.mode || 'adaptive');
    const mode = ['adaptive', 'review_mastered', 'fresh_ai'].includes(rawMode)
      ? rawMode
      : 'adaptive';

    const generated = await generateSpellingQuestions(student.id, student.grade_level, mode);
    const stats = await getStudentSpellingStats(student.id);

    return res.json({
      questType: 'spelling_bee',
      title:
        mode === 'review_mastered'
          ? 'Mastered Words Refresher Bee'
          : 'Adaptive Audio Spelling Bee',
      gradeLevel: student.grade_level,
      studentId: student.id,
      questions: generated.questions,
      modeUsed: generated.modeUsed,
      reviewFallback: generated.reviewFallback,
      spellingStats: {
        masteredCount: stats.masteredCount,
        retryCount: stats.retryCount,
        customRemainingCount: stats.customRemainingCount,
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/quests/complete
 * Saves a completed skill quest run, persists per-word spelling mastery (mastered vs. retry),
 * awards stars (+total & +balance), and checks badges.
 */
router.post('/complete', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const questType = req.body.questType === 'spelling_bee' ? 'spelling_bee' : 'math_fluency';
    const totalQuestions = Math.max(1, Math.min(20, Number(req.body.totalQuestions || 5)));
    const scoreCorrect = Math.max(0, Math.min(totalQuestions, Number(req.body.scoreCorrect || 0)));
    const details = Array.isArray(req.body.details) ? req.body.details : [];

    // Persist per-word spelling mastery: correct -> mastered (retired), wrong -> learning (retry)
    let newlyMasteredWords = 0;
    if (questType === 'spelling_bee' && details.length > 0) {
      const allowedSources = new Set(['curated', 'phonics_gap', 'ai_generated', 'parent_custom']);
      for (const item of details) {
        const cleanWord = sanitizeWord(item?.word);
        if (cleanWord.length < 2) continue;

        const wasCorrect = Boolean(item?.correct);
        const source = allowedSources.has(item?.source) ? item.source : 'curated';
        const sentence = item?.sentence ? String(item.sentence).slice(0, 290) : null;
        const hint = item?.hint ? String(item.hint).slice(0, 230) : null;

        if (wasCorrect) {
          newlyMasteredWords++;
          await pool.query(
            `INSERT INTO student_spelling_mastery (
              student_id, word, grade_level, sentence, hint, source,
              status, correct_count, wrong_count, consecutive_correct, last_practiced_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'mastered', 1, 0, 1, NOW())
            ON DUPLICATE KEY UPDATE
              status = 'mastered',
              correct_count = correct_count + 1,
              consecutive_correct = consecutive_correct + 1,
              sentence = COALESCE(VALUES(sentence), sentence),
              hint = COALESCE(VALUES(hint), hint),
              last_practiced_at = NOW()`,
            [student.id, cleanWord, student.grade_level, sentence, hint, source]
          );
        } else {
          await pool.query(
            `INSERT INTO student_spelling_mastery (
              student_id, word, grade_level, sentence, hint, source,
              status, correct_count, wrong_count, consecutive_correct, last_practiced_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'learning', 0, 1, 0, NOW())
            ON DUPLICATE KEY UPDATE
              status = 'learning',
              wrong_count = wrong_count + 1,
              consecutive_correct = 0,
              sentence = COALESCE(VALUES(sentence), sentence),
              hint = COALESCE(VALUES(hint), hint),
              last_practiced_at = NOW()`,
            [student.id, cleanWord, student.grade_level, sentence, hint, source]
          );
        }
      }
    }

    const { passed, scorePct, requiredScorePct } = evaluateQuizScore({
      scoreCorrect,
      totalQuestions,
    });
    const starsEarned = passed ? (scorePct === 100 ? 6 : 5) : 0;

    const [insertRes] = await pool.query(
      `INSERT INTO skill_quest_runs (
        student_id, quest_type, grade_level, score_correct, total_questions, stars_earned, details_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        student.id,
        questType,
        student.grade_level,
        scoreCorrect,
        totalQuestions,
        starsEarned,
        JSON.stringify(details),
      ]
    );

    let rewardResult = { student: null, newlyUnlockedBadges: [] };
    if (passed) {
      const extraBadges = ['quest_champion'];
      if (questType === 'spelling_bee' && scoreCorrect >= 4) {
        extraBadges.push('spelling_star');
      }
      rewardResult = await awardStarsAndCheckBadges(student.id, starsEarned, extraBadges);
    }

    const spellingStats =
      questType === 'spelling_bee' ? await getStudentSpellingStats(student.id) : null;

    return res.status(201).json({
      questRunId: insertRes.insertId,
      questType,
      scoreCorrect,
      totalQuestions,
      scorePct,
      passed,
      requiredScorePct,
      completed: passed,
      starsEarned,
      newlyMasteredWords,
      spellingStats,
      student: rewardResult.student,
      newlyUnlockedBadges: rewardResult.newlyUnlockedBadges,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
