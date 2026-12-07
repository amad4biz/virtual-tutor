import { GoogleGenAI, Type } from '@google/genai';
import { validateLessonSlides } from './slideVisualValidator.js';

let cachedClient = null;

function getOptionalAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key') {
    return null;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

const slideVisualSchema = {
  type: Type.OBJECT,
  description:
    'Visual classroom slide illustration strictly synchronized with this teaching step. EVERY number, count, coin value, fraction, and itemEmoji MUST match the step text and narration 1-to-1.',
  properties: {
    type: {
      type: Type.STRING,
      description:
        'One of: multiplication_array, division_groups, fraction_bars, ten_frame, number_line, place_value, area_perimeter, balance_scale, money_coins, money_jars, needs_vs_wants, budget_profit, word_chunks',
    },
    rows: { type: Type.INTEGER, description: 'REQUIRED for multiplication_array (1..6). Must match rows described in text.' },
    cols: { type: Type.INTEGER, description: 'REQUIRED for multiplication_array (1..12). Must match items per row described in text.' },
    highlightMode: { type: Type.STRING, description: 'For multiplication_array: rows, skip_count, or total' },
    total: { type: Type.INTEGER, description: 'REQUIRED for division_groups (divisible by groups, 2..48).' },
    groups: { type: Type.INTEGER, description: 'REQUIRED for division_groups (2..6).' },
    groupLabel: { type: Type.STRING, description: 'For division_groups: Basket, Bag, Box, or Friend' },
    stage: { type: Type.STRING, description: 'For division_groups: pile, shared, or check' },
    filled: { type: Type.INTEGER, description: 'REQUIRED for ten_frame (0..10).' },
    added: { type: Type.INTEGER, description: 'REQUIRED for ten_frame (0..10 - filled).' },
    secondEmoji: { type: Type.STRING, description: 'Second emoji for ten_frame added counters' },
    start: { type: Type.INTEGER, description: 'REQUIRED for number_line starting number' },
    jumps: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: 'For number_line: array of jump deltas matching the narration' },
    min: { type: Type.INTEGER, description: 'For number_line min tick' },
    max: { type: Type.INTEGER, description: 'For number_line max tick' },
    tensA: { type: Type.INTEGER, description: 'For place_value: tens count of first number (0..9)' },
    onesA: { type: Type.INTEGER, description: 'For place_value: ones count of first number (0..15)' },
    tensB: { type: Type.INTEGER, description: 'For place_value: tens count of second number (0..9)' },
    onesB: { type: Type.INTEGER, description: 'For place_value: ones count of second number (0..15)' },
    operator: { type: Type.STRING, description: 'For place_value: + or -' },
    regroup: { type: Type.BOOLEAN, description: 'For place_value: true when trading 10 ones for 1 ten' },
    numeratorA: { type: Type.INTEGER, description: 'For fraction_bars top bar numerator' },
    denominatorA: { type: Type.INTEGER, description: 'For fraction_bars top bar denominator' },
    numeratorB: { type: Type.INTEGER, description: 'For fraction_bars bottom bar numerator' },
    denominatorB: { type: Type.INTEGER, description: 'For fraction_bars bottom bar denominator' },
    showAlignLine: { type: Type.BOOLEAN, description: 'For fraction_bars alignment guide' },
    width: { type: Type.INTEGER, description: 'REQUIRED for area_perimeter (2..8)' },
    height: { type: Type.INTEGER, description: 'REQUIRED for area_perimeter (2..5)' },
    mode: { type: Type.STRING, description: 'For area_perimeter: area or perimeter' },
    unit: { type: Type.STRING, description: 'For area_perimeter unit label like m, ft, in, cm' },
    leftExpr: { type: Type.STRING, description: 'For balance_scale left pan' },
    rightExpr: { type: Type.STRING, description: 'For balance_scale right pan' },
    action: { type: Type.STRING, description: 'For balance_scale operation note' },
    coins: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: 'REQUIRED for money_coins: coin/bill values in cents (1, 5, 10, 25, 100, 500) whose sum equals the narrated amount!' },
    highlightUpTo: { type: Type.INTEGER, description: 'For money_coins: how many coins to highlight' },
    saveAmount: { type: Type.INTEGER, description: 'REQUIRED for money_jars' },
    spendAmount: { type: Type.INTEGER, description: 'REQUIRED for money_jars' },
    shareAmount: { type: Type.INTEGER, description: 'REQUIRED for money_jars' },
    highlightSide: { type: Type.STRING, description: 'For needs_vs_wants: needs, wants, or both' },
    items: {
      type: Type.ARRAY,
      description: 'REQUIRED for budget_profit: labeled bars with exact dollar amounts matching narration',
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          amount: { type: Type.NUMBER },
          color: { type: Type.STRING },
        },
        required: ['label', 'amount'],
      },
    },
    chunks: { type: Type.ARRAY, items: { type: Type.STRING }, description: 'REQUIRED for word_chunks' },
    itemEmoji: { type: Type.STRING, description: 'Single emoji matching the exact object named in the slide (e.g. 🧱 for blocks, 🍎 for apples, 🍪 for cookies, ⭐ for stars)' },
    label: { type: Type.STRING, description: 'Short caption below diagram matching the exact numbers shown' },
  },
  required: ['type', 'label'],
};

const teacherLessonSchema = {
  type: Type.OBJECT,
  properties: {
    lessonTitle: {
      type: Type.STRING,
      description: 'Short, friendly mini-lesson title (max 60 characters).',
    },
    teacherVoiceScript: {
      type: Type.STRING,
      description:
        'Warm, patient spoken mini-lesson (55 to 90 words) written strictly for voice playback like an elementary teacher talking clearly to a child. Spell out math symbols as words ("times", "divided by", "one half", "equals") and avoid markdown or parentheses.',
    },
    everydayAnalogy: {
      type: Type.STRING,
      description: 'One fun, concrete kid-friendly real-life example (e.g., pizza slices, cookie baskets, piggy banks) with emoji.',
    },
    visualSteps: {
      type: Type.ARRAY,
      description: 'Exactly 3 illustrated teaching slides that walk through a DIFFERENT easy example step by step.',
      items: {
        type: Type.OBJECT,
        properties: {
          stepNumber: { type: Type.INTEGER },
          heading: { type: Type.STRING },
          detail: { type: Type.STRING },
          stepNarration: {
            type: Type.STRING,
            description: 'Spoken teacher voice line (~15-26 words) explaining THIS slide aloud clearly.',
          },
          visual: slideVisualSchema,
        },
        required: ['stepNumber', 'heading', 'detail', 'stepNarration', 'visual'],
      },
    },
    readyCheckLine: {
      type: Type.STRING,
      description: 'Short encouraging send-off telling the child they are ready to try.',
    },
  },
  required: ['lessonTitle', 'teacherVoiceScript', 'everydayAnalogy', 'visualSteps', 'readyCheckLine'],
};

function buildFallbackLesson({ mode, studentName, topicTitle, contextText = '', simpler }) {
  const combined = `${topicTitle} ${contextText}`.toLowerCase();

  if (mode === 'reading_warmup') {
    return {
      lessonTitle: `Story Warm-Up: ${topicTitle || 'Reading Together'}`,
      teacherVoiceScript: `Hi ${studentName}! Before you read out loud, let us take a calm breath together. When you spot a long word, break it into tiny sound chunks like lan and tern, blend them smoothly, and tap any word on the page if you want to hear it first!`,
      everydayAnalogy: '🪜 Think of a long word like climbing stairs—take one small syllable step at a time!',
      visualSteps: [
        {
          stepNumber: 1,
          heading: 'Spot the Sound Chunks',
          detail: 'Break longer words into small friendly pieces you already know.',
          stepNarration: `Hi ${studentName}! Whenever you see a big word, split it into small sound chunks like lan and tern.`,
          visual: { type: 'word_chunks', chunks: ['lan', 'tern'], label: 'Break big words into tiny syllables!' },
        },
        {
          stepNumber: 2,
          heading: 'Blend Smoothly Together',
          detail: 'Say each chunk slowly, then slide them together smoothly.',
          stepNarration: 'Now slide the pieces together gently: lan... tern... lantern! Take a calm breath and never rush.',
          visual: { type: 'word_chunks', chunks: ['sun', 'flow', 'er'], label: 'sun + flow + er = sunflower!' },
        },
        {
          stepNumber: 3,
          heading: 'Tap Any Tricky Word',
          detail: 'Tap a word anytime on the reading page to hear Professor Owl say and define it.',
          stepNarration: 'Remember, you can tap any tricky word on the page anytime to hear me say it first. You have got this!',
          visual: { type: 'word_chunks', chunks: ['Read', 'Calm', 'ly!'], label: 'Tap any word to hear it aloud!' },
        },
      ],
      readyCheckLine: `You have got this, ${studentName}! Tap "I’m Ready to Try" whenever you want.`,
    };
  }

  if (mode === 'quest_spelling') {
    return {
      lessonTitle: simpler ? 'Super-Simple Sound-It-Out Trick' : 'How to Crack Any Spelling Word',
      teacherVoiceScript: `Hi ${studentName}! Great spellers stretch a word slowly like a turtle so they hear the start, middle vowel, and ending sound. Match each sound to its letters and peek at the phonics clue if you need a nudge!`,
      everydayAnalogy: '🐢 Stretch the word slowly like a turtle walking across the grass so you can hear every single sound!',
      visualSteps: [
        {
          stepNumber: 1,
          heading: 'Stretch the Word Slowly',
          detail: 'Say the word out loud slowly after Professor Owl so you hear every sound.',
          stepNarration: `Hi ${studentName}! First, repeat the word slowly like a turtle so your ears catch every single sound.`,
          visual: { type: 'word_chunks', chunks: ['sh', 'i', 'ne'], label: 'Stretch sounds: sh - i - ne!' },
        },
        {
          stepNumber: 2,
          heading: 'Check Vowel Teams & Silent E',
          detail: 'Listen for long vowels or partner letters like sh, ch, th, or Magic E.',
          stepNarration: 'Listen carefully to the middle vowel sound—a silent e at the end makes the vowel say its own name!',
          visual: { type: 'word_chunks', chunks: ['c', 'a', 'p', 'e'], label: 'Silent e makes "a" say its long name!' },
        },
        {
          stepNumber: 3,
          heading: 'Read Back Your Letters',
          detail: 'Tap your letters in order and whisper the word to check if it matches.',
          stepNarration: 'Read your tapped letters back softly before hitting Check. Every try makes your spelling brain stronger!',
          visual: { type: 'word_chunks', chunks: ['Check', 'Each', 'Sound!'], label: 'Listen -> Build -> Check!' },
        },
      ],
      readyCheckLine: `Ready to spell like a champion, ${studentName}? Let’s go!`,
    };
  }

  if (mode === 'finance_lesson') {
    return {
      lessonTitle: simpler ? `Easy Money Guide: ${topicTitle || 'Smart Choices'}` : `Money Smarts: ${topicTitle || 'How Money Works'}`,
      teacherVoiceScript: `Hi ${studentName}! Smart money habits are easy when you split your money with a plan. Put some into your Save jar for big dreams, some into Spend for today, and a little into Share to help others!`,
      everydayAnalogy: '🐷 Think of your money like three glowing jars—Save for big dreams, Spend for today, and Share to help others!',
      visualSteps: [
        {
          stepNumber: 1,
          heading: 'Know What You Have',
          detail: 'Count your coins or dollars carefully before making a choice.',
          stepNarration: `Hi ${studentName}! Smart money thinkers always count how much they have first—like two crisp five-dollar bills that add up to ten dollars.`,
          visual: { type: 'money_coins', coins: [500, 500], highlightUpTo: 2, label: 'Step 1: $5 + $5 = $10 total!' },
        },
        {
          stepNumber: 2,
          heading: 'Use the 3 Money Jars',
          detail: 'Split money into Save (future goals), Spend (today), and Share (kindness).',
          stepNarration: 'Try splitting ten dollars across three jars: five to Save, four to Spend, and one to Share!',
          visual: { type: 'money_jars', saveAmount: 5, spendAmount: 4, shareAmount: 1, label: 'Save $5 · Spend $4 · Share $1' },
        },
        {
          stepNumber: 3,
          heading: 'Check Needs Before Wants',
          detail: 'Cover important needs first, then save patiently for fun wants!',
          stepNarration: 'Cover needs first, save a little each week, and watch your savings goal get closer and closer!',
          visual: { type: 'needs_vs_wants', label: 'Needs first, then plan for Wants!' },
        },
      ],
      readyCheckLine: `You are becoming a Money Smarts pro, ${studentName}! Ready to try?`,
    };
  }

  // Math smart fallbacks tailored to division, multiplication, or fractions!
  if (combined.includes('divid') || combined.includes('÷') || combined.includes('share') || combined.includes('ratio')) {
    return {
      lessonTitle: simpler ? 'Easy Sharing: How Division Works' : `How Division Works (${topicTitle || 'Equal Groups'})`,
      teacherVoiceScript: `Hi ${studentName}! Division is simply sharing fairly into equal baskets! Picture twelve cookies shared among three baskets. Deal one into each basket until they are all gone—each basket gets four cookies, so twelve divided by three equals four!`,
      everydayAnalogy: '🍪 Think of division like sharing warm cookies equally into lunchboxes so every friend gets the exact same amount!',
      visualSteps: [
        {
          stepNumber: 1,
          heading: 'Start with the Total Pile',
          detail: 'Picture all 12 cookies ready to be shared into 3 equal baskets.',
          stepNarration: `Hi ${studentName}! Picture twelve cookies waiting to be shared fairly into three equal baskets.`,
          visual: { type: 'division_groups', total: 12, groups: 3, stage: 'pile', itemEmoji: '🍪', groupLabel: 'Basket', label: '12 cookies ÷ 3 baskets' },
        },
        {
          stepNumber: 2,
          heading: 'Share One-by-One Fairly',
          detail: 'Deal them evenly until all 12 are placed—each basket holds 4 cookies!',
          stepNarration: 'Deal them evenly into every basket until all twelve are shared—each basket gets exactly four cookies!',
          visual: { type: 'division_groups', total: 12, groups: 3, stage: 'shared', itemEmoji: '🍪', groupLabel: 'Basket', label: '4 in every basket -> 12 ÷ 3 = 4' },
        },
        {
          stepNumber: 3,
          heading: 'Check with Multiplication',
          detail: '3 baskets times 4 cookies equals 12 total—a perfect match!',
          stepNarration: 'Check your answer backwards with multiplication: three times four equals twelve! Now try your problem!',
          visual: { type: 'division_groups', total: 12, groups: 3, stage: 'check', itemEmoji: '🍪', groupLabel: 'Basket', label: 'Check: 3 × 4 = 12!' },
        },
      ],
      readyCheckLine: `You have got division down, ${studentName}—give it a try!`,
    };
  }

  if (combined.includes('fraction') || combined.includes('/')) {
    return {
      lessonTitle: simpler ? 'Easy Fractions with Pizza Bars' : `Seeing Fractions Clearly`,
      teacherVoiceScript: `Hi ${studentName}! A fraction just tells how many equal slices are shaded out of the whole bar. Line up two equal bars to compare sizes—one half stops at the exact same spot as two fourths!`,
      everydayAnalogy: '🍕 Think of fractions like slicing identical fruit bars into equal pieces and lining them up side by side!',
      visualSteps: [
        {
          stepNumber: 1,
          heading: 'Bottom = Equal Pieces',
          detail: 'The bottom denominator tells how many equal pieces make 1 whole.',
          stepNarration: `Hi ${studentName}! The bottom number tells how many equal pieces the whole bar is cut into.`,
          visual: { type: 'fraction_bars', bars: [{ label: '1/2', numerator: 1, denominator: 2, color: '#38bdf8' }], caption: '1 out of 2 equal pieces shaded!' },
        },
        {
          stepNumber: 2,
          heading: 'Line Up Equal Bars',
          detail: 'Notice how 1/2 and 2/4 stop at the exact same halfway line!',
          stepNarration: 'When we line up halves and fourths, one half covers the exact same length as two fourths!',
          visual: { type: 'fraction_bars', bars: [{ label: '1/2', numerator: 1, denominator: 2, color: '#38bdf8' }, { label: '2/4', numerator: 2, denominator: 4, color: '#fbbf24' }], showAlignLine: true, caption: '1/2 = 2/4 (Same shaded size!)' },
        },
        {
          stepNumber: 3,
          heading: 'Use the Same Rule',
          detail: 'Multiply top and bottom by the same number to make matching pieces!',
          stepNarration: 'Multiply top and bottom by the same number and your fraction pieces match every time. Ready to try?',
          visual: { type: 'fraction_bars', bars: [{ label: '1/2', numerator: 1, denominator: 2, color: '#38bdf8' }, { label: '2/4', numerator: 2, denominator: 4, color: '#fbbf24' }, { label: '3/6', numerator: 3, denominator: 6, color: '#34d399' }], showAlignLine: true, caption: '1/2 = 2/4 = 3/6!' },
        },
      ],
      readyCheckLine: `You are ready to crack fractions, ${studentName}!`,
    };
  }

  return {
    lessonTitle: simpler ? `Easy Picture Guide: ${topicTitle || 'Equal Groups'}` : `Picture ${topicTitle || 'Math'} Step by Step`,
    teacherVoiceScript: `Hi ${studentName}! Multiplication and math problems feel super clear when you draw equal rows! Look at three rows of four shiny stars. Skip-count each row—four, eight, twelve—and three times four equals twelve!`,
    everydayAnalogy: '⭐ Picture math numbers like neat rows of bright stars you can group and skip-count with your eyes!',
    visualSteps: [
      {
        stepNumber: 1,
        heading: 'Build Equal Rows',
        detail: 'Line up 3 neat rows with 4 stars in every row.',
        stepNarration: `Hi ${studentName}! Picture three neat rows with four shiny stars in each row.`,
        visual: { type: 'multiplication_array', rows: 3, cols: 4, highlightMode: 'rows', itemEmoji: '⭐', label: '3 equal rows of 4 stars' },
      },
      {
        stepNumber: 2,
        heading: 'Skip-Count Each Row',
        detail: 'Count row by row: 4, then 8, then 12!',
        stepNarration: 'Now skip-count across each row together: four... eight... twelve!',
        visual: { type: 'multiplication_array', rows: 3, cols: 4, highlightMode: 'skip_count', itemEmoji: '⭐', label: 'Skip-count: 4 → 8 → 12!' },
      },
      {
        stepNumber: 3,
        heading: 'Double-Check Your Total',
        detail: '3 rows × 4 stars = 12 total stars!',
        stepNarration: 'Three equal groups of four always make twelve. Use this exact same picture strategy on your problem!',
        visual: { type: 'multiplication_array', rows: 3, cols: 4, highlightMode: 'total', itemEmoji: '⭐', label: '3 × 4 = 12!' },
      },
    ],
    readyCheckLine: `Take your time, ${studentName}—you are ready to try!`,
  };
}

/**
 * Generates a warm, teacher-like spoken mini-lesson with 3 illustrated slides
 * BEFORE a student tackles a hard task. Never reveals the exact answer to their problem.
 */
export async function generateTeacherMiniLesson({
  mode = 'math_concept',
  studentName = 'friend',
  gradeLevel = 3,
  topicTitle = '',
  contextText = '',
  simpler = false,
}) {
  const safeGrade = Math.max(0, Math.min(6, Number(gradeLevel ?? 3)));
  const effectiveGrade = simpler ? Math.max(0, safeGrade - 1) : safeGrade;
  const gradeLabel = effectiveGrade === 0 ? 'Kindergarten' : `Grade ${effectiveGrade}`;

  const ai = getOptionalAiClient();
  if (!ai) {
    return {
      ...buildFallbackLesson({ mode, studentName, topicTitle, contextText, simpler }),
      simpler,
      source: 'fallback',
    };
  }

  const modeInstructions = {
    math_concept: [
      `Teach the math concept "${topicTitle}" before ${studentName} tries the practice problem.`,
      'Use a brand-new, concrete everyday example with DIFFERENT smaller numbers (like 3x4 stars, 12 cookies shared into 3 baskets, or 1/2 = 2/4 bars) and fill in matching `visual` diagrams for all 3 slides.',
      'CRITICAL: NEVER state or solve the exact numbers from contextText.',
    ].join(' '),
    reading_warmup: [
      `Warm up ${studentName} BEFORE reading the story "${topicTitle}" aloud.`,
      'Pick 2 or 3 tricky words in contextText, put their syllables into `visual: { type: "word_chunks", chunks: [...], label: "..." }`, and explain clearly how to sound them out.',
    ].join(' '),
    quest_math: [
      `Explain the step-by-step math strategy for a problem like "${contextText}" BEFORE ${studentName} chooses an answer.`,
      'Demonstrate the strategy on a DIFFERENT easy example with different numbers and matching `visual` slide diagrams so you NEVER give away the answer to their actual question!',
    ].join(' '),
    quest_spelling: [
      `Coach ${studentName} on the phonics/spelling pattern in "${contextText}" BEFORE they spell their target word.`,
      'CRITICAL: NEVER spell out the target word! Teach the rule using a DIFFERENT friendly rhyming helper word with `visual: { type: "word_chunks", chunks: [...], label: "..." }`.',
    ].join(' '),
    finance_lesson: [
      `Teach the kid personal finance idea "${topicTitle}" clearly before ${studentName} answers the money scenario.`,
      'Use a DIFFERENT simple kid money example (coins, 3 Save/Spend/Share jars, Needs vs Wants, or a lemonade stand) with matching `visual` diagrams (money_coins, money_jars, needs_vs_wants, or budget_profit).',
      'CRITICAL: NEVER give away the exact answer to the scenario in contextText.',
    ].join(' '),
  };

  const systemInstruction = [
    'You are Professor Owl, a patient, warm, beloved elementary school classroom teacher.',
    'Explain clearly out loud with 3 illustrated teaching slides BEFORE a child attempts a task.',
    'SPEECH RULES: Write teacherVoiceScript and every visualSteps[].stepNarration to sound completely natural when read aloud by ElevenLabs TTS.',
    'STRICT ILLUSTRATION ACCURACY RULE: Every diagram field in visualSteps[].visual MUST EXACTLY match the numbers, counts, coins, and objects described in heading, detail, stepNarration, and visual.label! Never leave out rows/cols/total/groups/coins/items/itemEmoji: e.g. if you say "two rows of three toy blocks", you MUST output rows: 2, cols: 3, itemEmoji: "🧱" — NEVER omit cols or use a mismatched emoji!',
    'Spell out math symbols in words ("three times four", "twelve divided by three", "one half", "dollars", "equals") and write no markdown or asterisks in spoken scripts.',
    simpler
      ? 'The child asked for an EVEN SIMPLER explanation: use extra-simple everyday words, concrete toys/snacks, and tiny numbers (like 2x3 or 6÷2).'
      : `Tailor your explanation clearly for a ${gradeLabel} learner.`,
  ].join(' ');

  const prompt = `Student: ${studentName} (explain at ${gradeLabel} level${simpler ? ' — EXTRA SIMPLE MODE' : ''})
Mode: ${mode}
Topic: ${topicTitle || 'Learning Practice'}
Context (for teaching the strategy—do NOT spoil the exact answer!):
"""
${String(contextText || '').slice(0, 900)}
"""

${modeInstructions[mode] || modeInstructions.math_concept}
Return a joyful teacher mini-lesson with lessonTitle, teacherVoiceScript (55-90 words), everydayAnalogy, exactly 3 visualSteps (each with heading, detail, stepNarration, and concrete visual diagram), and readyCheckLine.`;

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: teacherLessonSchema,
        temperature: simpler ? 0.35 : 0.45,
      },
    });

    const parsed = validateLessonSlides(JSON.parse(response.text));
    return {
      ...parsed,
      simpler,
      source: 'gemini',
    };
  } catch (err) {
    console.warn('⚠️  Falling back to built-in teacher mini-lesson:', err.message);
    return {
      ...buildFallbackLesson({ mode, studentName, topicTitle, contextText, simpler }),
      simpler,
      source: 'fallback',
    };
  }
}
