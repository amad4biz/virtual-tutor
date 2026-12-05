import express from 'express';
import pool from '../config/mysql.js';
import { resolveOwnedStudent } from '../middleware/auth.js';
import { awardStarsAndCheckBadges } from '../services/rewardsEngine.js';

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
      // Kindergarten: counting & addition within 10
      const a = randInt(1, 5);
      const b = randInt(1, 5);
      const ans = a + b;
      questions.push({
        id: `m-${i + 1}`,
        prompt: `How many stars are ${a} + ${b}?`,
        visualHint: `${'⭐'.repeat(a)}  +  ${'⭐'.repeat(b)}`,
        choices: buildNumericChoices(ans, 1, 1),
        correctAnswer: String(ans),
        explanation: `${a} plus ${b} equals ${ans}! Count all the stars together.`,
      });
    } else if (grade <= 2) {
      // Grades 1–2: addition & subtraction within 20 / 40
      const isAdd = i % 2 === 0;
      const maxNum = grade === 1 ? 10 : 20;
      if (isAdd) {
        const a = randInt(2, maxNum);
        const b = randInt(2, maxNum);
        const ans = a + b;
        questions.push({
          id: `m-${i + 1}`,
          prompt: `What is ${a} + ${b}?`,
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
          prompt: `What is ${a} − ${b}?`,
          visualHint: `Start at ${a} and hop back ${b} steps!`,
          choices: buildNumericChoices(ans, 0, 1),
          correctAnswer: String(ans),
          explanation: `Great subtraction! ${a} − ${b} = ${ans}.`,
        });
      }
    } else if (grade <= 4) {
      // Grades 3–4: multiplication & division facts
      const isMult = i % 3 !== 2;
      const maxFactor = grade === 3 ? 9 : 12;
      if (isMult) {
        const a = randInt(2, maxFactor);
        const b = randInt(2, maxFactor);
        const ans = a * b;
        questions.push({
          id: `m-${i + 1}`,
          prompt: `What is ${a} × ${b}?`,
          visualHint: `Picture ${a} equal rows with ${b} stars in each row!`,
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
          prompt: `What is ${dividend} ÷ ${divisor}?`,
          visualHint: `Think: ${divisor} × ? = ${dividend}`,
          choices: buildNumericChoices(quotient, 1, 1),
          correctAnswer: String(quotient),
          explanation: `You got it! ${dividend} ÷ ${divisor} = ${quotient} because ${divisor} × ${quotient} = ${dividend}.`,
        });
      }
    } else {
      // Grades 5–6: equivalent fractions, percentages, order of operations & decimals
      const pattern = i % 3;
      if (pattern === 0) {
        const base = randInt(2, 9);
        const mult = randInt(2, 5);
        const addend = randInt(3, 12);
        const ans = base * mult + addend;
        questions.push({
          id: `m-${i + 1}`,
          prompt: `Solve using order of operations: ${addend} + ${base} × ${mult}`,
          visualHint: `Remember PEMDAS: multiply ${base} × ${mult} first!`,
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
          prompt: `Add the decimals: ${(tenthsA / 10).toFixed(1)} + ${(tenthsB / 10).toFixed(1)}`,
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
          prompt: `What is ${pct}% of ${whole}?`,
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

const SPELLING_BANKS = {
  0: [
    { word: 'sun', sentence: 'The bright sun warms the park.', hint: 'Short u sound: s - u - n' },
    { word: 'cat', sentence: 'A fluffy cat sat on the mat.', hint: 'Ends with the -at word family' },
    { word: 'dog', sentence: 'The happy dog wags its tail.', hint: 'Short o sound: d - o - g' },
    { word: 'hat', sentence: 'Put on your cozy red hat.', hint: 'Rhymes with cat and bat' },
    { word: 'hop', sentence: 'Watch the little bunny hop!', hint: 'Short o sound: h - o - p' },
    { word: 'pig', sentence: 'The pink pig loves mud.', hint: 'Short i sound: p - i - g' },
    { word: 'bug', sentence: 'A tiny red bug sat on a leaf.', hint: 'Ends with -ug' },
    { word: 'bed', sentence: 'Time to hop into bed!', hint: 'Short e sound: b - e - d' },
    { word: 'cup', sentence: 'Fill the blue cup with water.', hint: 'Rhymes with pup' },
    { word: 'map', sentence: 'Follow the treasure map!', hint: 'Short a sound: m - a - p' },
    { word: 'red', sentence: 'She drew a bright red apple.', hint: 'Rhymes with bed' },
    { word: 'ten', sentence: 'Count all ten fingers!', hint: 'Short e sound: t - e - n' },
    { word: 'fox', sentence: 'A clever orange fox ran by.', hint: 'Ends with x' },
    { word: 'jam', sentence: 'Spread sweet berry jam on toast.', hint: 'Short a sound: j - a - m' },
    { word: 'bus', sentence: 'The yellow bus stopped at school.', hint: 'Short u sound: b - u - s' },
  ],
  1: [
    { word: 'frog', sentence: 'A green frog jumped on the log.', hint: 'Starts with the fr- blend' },
    { word: 'ship', sentence: 'The tall ship sailed across the bay.', hint: 'Starts with the sh- digraph' },
    { word: 'cake', sentence: 'We baked a sweet birthday cake.', hint: 'Magic silent e makes a say its name' },
    { word: 'star', sentence: 'A shiny star twinkled at night.', hint: 'Bossy r: ar says /ar/' },
    { word: 'play', sentence: 'Let us play a fun game together.', hint: 'Ends with vowel team ay' },
    { word: 'tree', sentence: 'A bluebird nested in the oak tree.', hint: 'Double ee makes the long e sound' },
    { word: 'fish', sentence: 'An orange fish swam in the bowl.', hint: 'Ends with the sh digraph' },
    { word: 'bike', sentence: 'He rode his blue bike down the path.', hint: 'Magic silent e makes i long' },
    { word: 'rain', sentence: 'Soft rain tapped on the roof.', hint: 'Vowel team ai says long a' },
    { word: 'duck', sentence: 'The yellow duck splashed in the pond.', hint: 'Ends with ck' },
    { word: 'moon', sentence: 'The round moon glowed tonight.', hint: 'Double oo says /oo/' },
    { word: 'jump', sentence: 'How high can you jump?', hint: 'Ends with the -mp blend' },
    { word: 'bird', sentence: 'A robin is a cheerful spring bird.', hint: 'Bossy r: ir says /er/' },
    { word: 'snow', sentence: 'White snow covered the grass.', hint: 'Ends with ow making long o' },
    { word: 'chin', sentence: 'Rest your chin on your hand.', hint: 'Starts with ch digraph' },
  ],
  2: [
    { word: 'kite', sentence: 'Her colorful kite soared in the breeze.', hint: 'Magic silent e makes i long' },
    { word: 'train', sentence: 'The fast train rolled over the bridge.', hint: 'Vowel team ai makes long a' },
    { word: 'beach', sentence: 'We built a sandcastle at the beach.', hint: 'Vowel team ea + ch ending' },
    { word: 'smile', sentence: 'Your warm smile brightens the room.', hint: 'Starts with sm- and ends with silent e' },
    { word: 'cloud', sentence: 'A puffy white cloud drifted by.', hint: 'Vowel team ou says /ow/' },
    { word: 'brush', sentence: 'Remember to brush your teeth!', hint: 'Starts with br- and ends with sh' },
    { word: 'plant', sentence: 'Water the little green plant.', hint: 'Starts with pl- and ends with -nt' },
    { word: 'dream', sentence: 'I had a funny dream about flying.', hint: 'Starts with dr- + ea vowel team' },
    { word: 'spoon', sentence: 'Stir the soup with a silver spoon.', hint: 'Starts with sp- + double oo' },
    { word: 'chalk', sentence: 'Draw a rainbow with sidewalk chalk.', hint: 'Watch the silent l in -alk' },
    { word: 'light', sentence: 'Turn on the reading light.', hint: '-igh makes the long i sound' },
    { word: 'peach', sentence: 'A ripe peach tastes super sweet.', hint: 'Vowel team ea + ch' },
    { word: 'bread', sentence: 'Warm bread smelled delicious.', hint: 'ea makes a short e sound here' },
    { word: 'crown', sentence: 'The golden crown sparkled.', hint: 'Starts with cr- + ow' },
    { word: 'bench', sentence: 'We rested on the sunny park bench.', hint: 'Ends with -nch' },
  ],
  3: [
    { word: 'maple', sentence: 'Golden leaves fell from the tall maple tree.', hint: 'Two syllables: ma - ple' },
    { word: 'bright', sentence: 'A bright paper lantern lit the yard.', hint: 'The -igh pattern makes long i' },
    { word: 'garden', sentence: 'Fresh carrots grew in the sunny garden.', hint: 'Two syllables: gar - den' },
    { word: 'planet', sentence: 'Earth is our amazing home planet.', hint: 'Two syllables: plan - et' },
    { word: 'stream', sentence: 'Cool water bubbled down the forest stream.', hint: 'Three-letter str- blend + ea team' },
    { word: 'castle', sentence: 'The stone castle stood on the hilltop.', hint: 'Watch out for the silent t!' },
    { word: 'basket', sentence: 'Carry the apples in a woven basket.', hint: 'Two syllables: bas - ket' },
    { word: 'rocket', sentence: 'The silver rocket zoomed past the clouds.', hint: 'Two syllables: rock - et' },
    { word: 'bridge', sentence: 'Cars crossed the wide wooden bridge.', hint: 'Ends with -dge for the /j/ sound' },
    { word: 'puzzle', sentence: 'We finished a hundred-piece puzzle!', hint: 'Double z before -le' },
    { word: 'forest', sentence: 'Owls hoot softly in the quiet forest.', hint: 'Two syllables: for - est' },
    { word: 'knight', sentence: 'The brave knight rode a white horse.', hint: 'Silent k at the start + igh' },
    { word: 'summer', sentence: 'Fireflies glow on warm summer nights.', hint: 'Double m in the middle' },
    { word: 'shadow', sentence: 'Your shadow grows long at sunset.', hint: 'Starts with sh + ow ending' },
    { word: 'pencil', sentence: 'Sharpen your yellow pencil.', hint: 'Soft c makes the /s/ sound before i' },
  ],
  4: [
    { word: 'island', sentence: 'A lighthouse stood on the rocky island.', hint: 'Tricky silent s in is-land' },
    { word: 'fraction', sentence: 'One half is a common fraction.', hint: 'Ends with the -tion suffix' },
    { word: 'ocean', sentence: 'Whales migrate across the deep ocean.', hint: 'Two syllables: o - cean' },
    { word: 'library', sentence: 'Maya borrowed three mystery books from the library.', hint: 'Do not forget the first r: li-brar-y' },
    { word: 'compass', sentence: 'A compass needle always points north.', hint: 'Double s at the end' },
    { word: 'harvest', sentence: 'Farmers harvest pumpkins in autumn.', hint: 'Two syllables: har - vest' },
    { word: 'volcano', sentence: 'Hot lava bubbled inside the volcano.', hint: 'Three syllables: vol - ca - no' },
    { word: 'migrate', sentence: 'Monarch butterflies migrate south every fall.', hint: 'Long i + silent e ending' },
    { word: 'crystal', sentence: 'A shiny quartz crystal sparkled in the light.', hint: 'Uses y for the short i sound' },
    { word: 'mystery', sentence: 'The detective solved the clever mystery.', hint: 'Starts with mys- + -tery' },
    { word: 'lantern', sentence: 'The paper lantern glowed warmly.', hint: 'Two syllables: lan - tern' },
    { word: 'captain', sentence: 'The soccer captain cheered for her team.', hint: 'Ends with -tain' },
    { word: 'glacier', sentence: 'A giant river of ice is called a glacier.', hint: 'Two syllables: gla - cier' },
    { word: 'journal', sentence: 'Write your observations in a science journal.', hint: 'Starts with jour- + -nal' },
    { word: 'weather', sentence: 'Sunny weather is perfect for flying kites.', hint: 'ea makes the short e sound' },
  ],
  5: [
    { word: 'telescope', sentence: 'She spotted Saturn’s rings through the telescope.', hint: 'Greek roots: tele (far) + scope (see)' },
    { word: 'discover', sentence: 'Scientists love to discover new patterns.', hint: 'Prefix dis- + cover' },
    { word: 'equation', sentence: 'Balance both sides of the math equation.', hint: 'Ends with -tion' },
    { word: 'horizon', sentence: 'The orange sun dipped below the horizon.', hint: 'Three syllables: ho - ri - zon' },
    { word: 'measure', sentence: 'Use a ruler to measure the perimeter.', hint: 'ea makes the short e sound here' },
    { word: 'journey', sentence: 'Every great journey begins with one step.', hint: 'Ends with -ey' },
    { word: 'gravity', sentence: 'Gravity keeps the planets orbiting the sun.', hint: 'Three syllables: grav - i - ty' },
    { word: 'habitat', sentence: 'A coral reef is a vibrant ocean habitat.', hint: 'Three syllables: hab - i - tat' },
    { word: 'triangle', sentence: 'Triangles make truss bridges extra strong.', hint: 'tri- (three) + angle' },
    { word: 'eclipse', sentence: 'The moon covered the sun during the eclipse.', hint: 'Ends with silent e after ps' },
    { word: 'century', sentence: 'One hundred years make a century.', hint: 'Three syllables: cen - tu - ry' },
    { word: 'oxygen', sentence: 'Green trees release fresh oxygen into the air.', hint: 'Uses y in the middle: ox-y-gen' },
    { word: 'mineral', sentence: 'Every rock is made of one or more minerals.', hint: 'Three syllables: min - er - al' },
    { word: 'inventor', sentence: 'The young inventor sketched a solar oven.', hint: 'Ends with -or' },
    { word: 'parallel', sentence: 'Railroad tracks stay parallel forever.', hint: 'Double l in the middle, single l at the end' },
  ],
  6: [
    { word: 'electric', sentence: 'Wind turbines generate clean electric power.', hint: 'Three syllables: e - lec - tric' },
    { word: 'symmetry', sentence: 'A butterfly’s wings show mirror symmetry.', hint: 'Double m and y in the middle' },
    { word: 'estimate', sentence: 'Round the numbers first to estimate your sum.', hint: 'Three syllables: es - ti - mate' },
    { word: 'prairie', sentence: 'Tall grasses swayed across the wide prairie.', hint: 'Notice ai then ie: prai-rie' },
    { word: 'curiosity', sentence: 'Curiosity leads to incredible inventions.', hint: 'Starts with curi- + -osity' },
    { word: 'atmosphere', sentence: 'Earth’s atmosphere protects living things.', hint: 'Greek root sphere uses ph for /f/' },
    { word: 'ecosystem', sentence: 'Every species plays a role in its ecosystem.', hint: 'eco- + system' },
    { word: 'variable', sentence: 'The letter x is a variable in an equation.', hint: 'Four syllables: var - i - a - ble' },
    { word: 'molecule', sentence: 'Water is a molecule made of hydrogen and oxygen.', hint: 'Three syllables: mol - e - cule' },
    { word: 'navigate', sentence: 'Birds navigate thousands of miles by the stars.', hint: 'Three syllables: nav - i - gate' },
    { word: 'renewable', sentence: 'Wind and sunlight are renewable energy sources.', hint: 're- + new + -able' },
    { word: 'astronomy', sentence: 'Astronomy is the study of stars and galaxies.', hint: 'Four syllables: as - tron - o - my' },
    { word: 'perimeter', sentence: 'Add all side lengths to find the perimeter.', hint: 'peri- (around) + meter' },
    { word: 'hypothesis', sentence: 'Test your hypothesis with a careful experiment.', hint: 'Starts with hypo- + thesis' },
    { word: 'equivalent', sentence: 'One half and three sixths are equivalent fractions.', hint: 'Starts with equi- (equal)' },
  ],
};

function safeJsonParse(value, fallback = []) {
  if (Array.isArray(value)) return value;
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

async function generateSpellingQuestions(studentId, gradeLevel) {
  const grade = Math.max(0, Math.min(6, Number(gradeLevel ?? 3)));
  const selected = [];
  const usedWords = new Set();

  // 1. Prioritize active/improving phonics gap practice words from MySQL!
  const [gaps] = await pool.query(
    `SELECT phonics_rule, explanation, example_words_json
     FROM student_phonics_gaps
     WHERE student_id = ? AND status IN ('active', 'improving')
     ORDER BY FIELD(status, 'active', 'improving'), last_seen_at DESC
     LIMIT 3`,
    [studentId]
  );

  for (const gap of gaps) {
    const words = safeJsonParse(gap.example_words_json, []);
    for (const rawWord of words) {
      if (selected.length >= 2) break;
      const clean = String(rawWord || '').toLowerCase().replace(/[^a-z]/g, '');
      if (clean.length >= 3 && clean.length <= 12 && !usedWords.has(clean)) {
        usedWords.add(clean);
        selected.push({
          word: clean,
          sentence: `Can you spell "${clean}"? This practices your focus skill: ${gap.phonics_rule}.`,
          hint: `Phonics Focus: ${gap.phonics_rule}`,
          fromPhonicsGap: true,
        });
      }
    }
  }

  // 2. Fill remaining up to 5 words from curated K–6 grade bank
  const bank = shuffle(SPELLING_BANKS[grade] || SPELLING_BANKS[3]);
  for (const item of bank) {
    if (selected.length >= 5) break;
    if (!usedWords.has(item.word)) {
      usedWords.add(item.word);
      selected.push({
        ...item,
        fromPhonicsGap: false,
      });
    }
  }

  return selected.map((entry, idx) => ({
    id: `s-${idx + 1}`,
    word: entry.word,
    sentence: entry.sentence,
    hint: entry.hint,
    fromPhonicsGap: entry.fromPhonicsGap,
    scrambledLetters: shuffle(entry.word.split('')),
  }));
}

/**
 * GET /api/quests/generate/:studentId?type=math_fluency|spelling_bee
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

    const spellingWords = await generateSpellingQuestions(student.id, student.grade_level);
    return res.json({
      questType: 'spelling_bee',
      title: 'Audio Spelling & Sight-Word Bee',
      gradeLevel: student.grade_level,
      studentId: student.id,
      questions: spellingWords,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/quests/complete
 * Saves a completed skill quest run, awards stars (+total & +balance), and checks badges.
 */
router.post('/complete', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.body.studentId, req.parent.id);
    const questType = req.body.questType === 'spelling_bee' ? 'spelling_bee' : 'math_fluency';
    const totalQuestions = Math.max(1, Math.min(20, Number(req.body.totalQuestions || 5)));
    const scoreCorrect = Math.max(0, Math.min(totalQuestions, Number(req.body.scoreCorrect || 0)));
    const details = Array.isArray(req.body.details) ? req.body.details : [];

    // Generous elementary star rewards: 6 stars for perfect, 5 for >=80%, 4 for >=60%, 3 for finishing!
    const pct = scoreCorrect / totalQuestions;
    const starsEarned = pct === 1 ? 6 : pct >= 0.8 ? 5 : pct >= 0.6 ? 4 : 3;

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

    const extraBadges = ['quest_champion'];
    if (questType === 'spelling_bee' && scoreCorrect >= 4) {
      extraBadges.push('spelling_star');
    }

    const rewardResult = await awardStarsAndCheckBadges(student.id, starsEarned, extraBadges);

    return res.status(201).json({
      questRunId: insertRes.insertId,
      questType,
      scoreCorrect,
      totalQuestions,
      starsEarned,
      student: rewardResult.student,
      newlyUnlockedBadges: rewardResult.newlyUnlockedBadges,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
