import { GoogleGenAI, Type } from '@google/genai';
import {
  getCachedAiResponse,
  hashCacheKey,
  logAiUsage,
  parseGeminiJson,
  setCachedAiResponse,
} from './aiCache.js';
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

const wordChunksVisualSchema = {
  type: Type.OBJECT,
  description: 'Syllable/phonics chunks diagram for reading or spelling.',
  properties: {
    type: { type: Type.STRING, description: 'Always "word_chunks".' },
    chunks: { type: Type.ARRAY, items: { type: Type.STRING }, description: '2 to 5 syllable or sound chunks.' },
    label: { type: Type.STRING, description: 'Short caption (max 50 chars).' },
  },
  required: ['type', 'chunks', 'label'],
};

const financeVisualSchema = {
  type: Type.OBJECT,
  description: 'Kids personal finance slide illustration matching exact narration numbers.',
  properties: {
    type: {
      type: Type.STRING,
      description: 'One of: money_coins, money_jars, needs_vs_wants, budget_profit, balance_scale',
    },
    coins: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: 'For money_coins: cent values (1,5,10,25,100,500) matching narration.' },
    highlightUpTo: { type: Type.INTEGER },
    saveAmount: { type: Type.INTEGER, description: 'For money_jars' },
    spendAmount: { type: Type.INTEGER, description: 'For money_jars' },
    shareAmount: { type: Type.INTEGER, description: 'For money_jars' },
    highlightSide: { type: Type.STRING, description: 'For needs_vs_wants: needs, wants, or both' },
    leftExpr: { type: Type.STRING, description: 'For balance_scale' },
    rightExpr: { type: Type.STRING, description: 'For balance_scale' },
    action: { type: Type.STRING, description: 'For balance_scale' },
    items: {
      type: Type.ARRAY,
      description: 'For budget_profit labeled bars matching narration amounts.',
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
    label: { type: Type.STRING, description: 'Short caption matching exact numbers.' },
  },
  required: ['type', 'label'],
};

const mathVisualSchema = {
  type: Type.OBJECT,
  description:
    'Math slide illustration strictly synchronized with the teaching step. Every number and itemEmoji MUST match narration 1-to-1.',
  properties: {
    type: {
      type: Type.STRING,
      description:
        'One of: multiplication_array, division_groups, fraction_bars, ten_frame, number_line, place_value, area_perimeter, balance_scale, money_coins',
    },
    rows: { type: Type.INTEGER, description: 'REQUIRED for multiplication_array (1..6).' },
    cols: { type: Type.INTEGER, description: 'REQUIRED for multiplication_array (1..12).' },
    highlightMode: { type: Type.STRING, description: 'rows, skip_count, or total' },
    total: { type: Type.INTEGER, description: 'REQUIRED for division_groups (divisible by groups, 2..48).' },
    groups: { type: Type.INTEGER, description: 'REQUIRED for division_groups (2..6).' },
    groupLabel: { type: Type.STRING },
    stage: { type: Type.STRING, description: 'pile, shared, or check' },
    filled: { type: Type.INTEGER, description: 'For ten_frame (0..10).' },
    added: { type: Type.INTEGER, description: 'For ten_frame (0..10 - filled).' },
    secondEmoji: { type: Type.STRING },
    start: { type: Type.INTEGER, description: 'For number_line.' },
    jumps: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: 'For number_line jump deltas.' },
    tensA: { type: Type.INTEGER },
    onesA: { type: Type.INTEGER },
    tensB: { type: Type.INTEGER },
    onesB: { type: Type.INTEGER },
    operator: { type: Type.STRING },
    regroup: { type: Type.BOOLEAN },
    numeratorA: { type: Type.INTEGER },
    denominatorA: { type: Type.INTEGER },
    numeratorB: { type: Type.INTEGER },
    denominatorB: { type: Type.INTEGER },
    showAlignLine: { type: Type.BOOLEAN },
    width: { type: Type.INTEGER, description: 'For area_perimeter (2..8).' },
    height: { type: Type.INTEGER, description: 'For area_perimeter (2..5).' },
    mode: { type: Type.STRING, description: 'area or perimeter' },
    unit: { type: Type.STRING },
    leftExpr: { type: Type.STRING },
    rightExpr: { type: Type.STRING },
    action: { type: Type.STRING },
    coins: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: 'For money_coins in cents.' },
    itemEmoji: { type: Type.STRING, description: 'Single emoji matching exact object named in text (e.g. 🧱, 🍎, 🍪, ⭐).' },
    label: { type: Type.STRING, description: 'Short caption matching exact numbers shown.' },
  },
  required: ['type', 'label'],
};

function buildTeacherLessonSchema(mode) {
  const visualSchema =
    mode === 'reading_warmup' ||
    mode === 'quest_spelling' ||
    mode === 'islamic_hifz' ||
    mode === 'arabic_letter' ||
    mode === 'arabic_reading' ||
    mode === 'islamic_lesson'
      ? wordChunksVisualSchema
      : mode === 'finance_lesson'
        ? financeVisualSchema
        : mathVisualSchema;

  return {
    type: Type.OBJECT,
    properties: {
      lessonTitle: {
        type: Type.STRING,
        description: 'Short friendly mini-lesson title (max 60 chars).',
      },
      teacherVoiceScript: {
        type: Type.STRING,
        description:
          'Warm spoken mini-lesson (50 to 80 words) for TTS. Spell out math symbols as words; no markdown or parentheses.',
      },
      everydayAnalogy: {
        type: Type.STRING,
        description: 'One concrete kid-friendly real-life example with emoji.',
      },
      visualSteps: {
        type: Type.ARRAY,
        description: 'Exactly 3 illustrated slides teaching a DIFFERENT easy example step by step.',
        items: {
          type: Type.OBJECT,
          properties: {
            stepNumber: { type: Type.INTEGER },
            heading: { type: Type.STRING },
            detail: { type: Type.STRING },
            stepNarration: {
              type: Type.STRING,
              description: 'Spoken teacher line (14-24 words) explaining this slide aloud.',
            },
            visual: visualSchema,
          },
          required: ['stepNumber', 'heading', 'detail', 'stepNarration', 'visual'],
        },
      },
      readyCheckLine: {
        type: Type.STRING,
        description: 'Short encouraging send-off.',
      },
    },
    required: ['lessonTitle', 'teacherVoiceScript', 'everydayAnalogy', 'visualSteps', 'readyCheckLine'],
  };
}

function personalizeLesson(lesson, studentName) {
  const safeName = String(studentName || 'friend').trim() || 'friend';
  const replaceToken = (str) =>
    typeof str === 'string' ? str.replace(/\{\{NAME\}\}/g, safeName) : str;

  return {
    ...lesson,
    lessonTitle: replaceToken(lesson.lessonTitle),
    teacherVoiceScript: replaceToken(lesson.teacherVoiceScript),
    everydayAnalogy: replaceToken(lesson.everydayAnalogy),
    readyCheckLine: replaceToken(lesson.readyCheckLine),
    visualSteps: Array.isArray(lesson.visualSteps)
      ? lesson.visualSteps.map((s) => ({
          ...s,
          heading: replaceToken(s.heading),
          detail: replaceToken(s.detail),
          stepNarration: replaceToken(s.stepNarration),
        }))
      : [],
  };
}

export function buildFallbackLesson({ mode, studentName, topicTitle, contextText = '', simpler }) {
  const combined = `${topicTitle} ${contextText}`.toLowerCase();

  if (mode === 'islamic_hifz') {
    return {
      lessonTitle: simpler
        ? `Easy Hifz Guide: ${topicTitle || 'Today’s Ayat'}`
        : `Memorize Gently: ${topicTitle || 'Today’s Ayat'}`,
      teacherVoiceScript: `Assalamu Alaikum ${studentName}! Memorizing Quran one ayat at a time is peaceful and fun. First listen carefully to the slow teacher voice three times, notice the rhythm and meaning, then tap Peek Words to test your memory before reciting from your heart!`,
      everydayAnalogy: '🌱 Memorizing one ayat a day is like watering a little tree—every gentle repeat makes your memory roots deeper!',
      visualSteps: [
        {
          stepNumber: 1,
          heading: 'Listen & Repeat Slowly (×3)',
          detail: 'Play the slow teacher voice three times and repeat aloud during each pause.',
          stepNarration: `Assalamu Alaikum ${studentName}! First, listen calmly to the slow teacher voice three times and echo each word softly.`,
          visual: { type: 'word_chunks', chunks: ['Listen', 'Pause', 'Repeat ×3'], label: 'Muallim rhythm builds strong memory!' },
        },
        {
          stepNumber: 2,
          heading: 'Use Peek Words Mode',
          detail: 'Switch to Peek Words so the verse softly blurs—tap any word if you want a quick clue.',
          stepNarration: 'Next, tap Peek Words! Try reciting the ayat and only tap a blurred word if you need a friendly hint.',
          visual: { type: 'word_chunks', chunks: ['Read Along', 'Peek', 'From Heart'], label: '3 gentle steps to memorize!' },
        },
        {
          stepNumber: 3,
          heading: 'Connect With Earlier Ayat',
          detail: 'Use Connect Together so this ayat links smoothly with the ayat you learned before.',
          stepNarration: 'Finally, connect this ayat with the earlier ones so the whole Surah flows smoothly. MashaAllah, you have got this!',
          visual: { type: 'word_chunks', chunks: ['Ayat 1', '+', 'Today’s Ayat'], label: 'Chain verses together!' },
        },
      ],
      readyCheckLine: `Bismillah, ${studentName}! Tap "I’m Ready to Try" to start your Hifz mission.`,
    };
  }

  if (mode === 'arabic_reading') {
    return {
      lessonTitle: simpler
        ? `Easy Word Blending: ${topicTitle || 'Arabic Reading'}`
        : `Blend & Read: ${topicTitle || 'Arabic Words'}`,
      teacherVoiceScript: `Assalamu Alaikum ${studentName}! Reading Arabic words is just like snapping puzzle pieces together from right to left. First tap each letter tile to hear its vowel sound, watch how friendly letters hold hands while the six shy letters leave a small space on the left, then glide the sounds together into one smooth word!`,
      everydayAnalogy: '🧩 Connecting Arabic letters is like linking train cars from right to left—every vowel tells each car which sound to sing!',
      visualSteps: [
        {
          stepNumber: 1,
          heading: 'Read Right → Left Piece by Piece',
          detail: 'Tap each separated Arabic letter tile from right to left and say its short sound aloud.',
          stepNarration: `Assalamu Alaikum ${studentName}! Start on the right side and tap each letter tile one by one to hear its exact vowel sound.`,
          visual: { type: 'word_chunks', chunks: ['كَ', 'تَ', 'بَ'], label: 'Step 1: Say each piece clearly!' },
        },
        {
          stepNumber: 2,
          heading: 'Watch Friendly Letters Hold Hands',
          detail: 'Friendly letters connect smoothly, while the 6 shy letters (ا د ذ ر ز و) never connect on the left.',
          stepNarration: 'Now notice which letters stretch out a hand to connect, and watch out for the six shy letters that stay solo on the left!',
          visual: { type: 'word_chunks', chunks: ['كَـ', 'ـتَـ', 'ـبَ'], label: 'Step 2: Connect the shapes smoothly!' },
        },
        {
          stepNumber: 3,
          heading: 'Snap Together & Read Smoothly',
          detail: 'Blend the pieces in one gentle breath—then try reading the word aloud or taking the 3-question check!',
          stepNarration: 'Finally, glide the sounds together smoothly into one real Arabic word. MashaAllah, you are reading Quranic words!',
          visual: { type: 'word_chunks', chunks: ['كَتَبَ', '=', 'ka-ta-ba'], label: 'Step 3: Blend into the full word!' },
        },
      ],
      readyCheckLine: `Bismillah, ${studentName}! Ready to blend and read ${topicTitle || 'these Arabic words'}?`,
    };
  }

  if (mode === 'arabic_letter') {
    return {
      lessonTitle: simpler
        ? `Easy Letter Trick: ${topicTitle || 'Arabic Letter'}`
        : `Meet Arabic Letter ${topicTitle || ''}`.trim(),
      teacherVoiceScript: `Assalamu Alaikum ${studentName}! Every Arabic letter has its own special shape and dots so you can spot it right away. Look at how it sits alone and connects inside words, tap Fatha, Kasra, and Damma to hear its vowel sounds, and trace it right to left!`,
      everydayAnalogy: '🎨 Think of Arabic letters like friendly shapes wearing little dot hats or boots so you always recognize them!',
      visualSteps: [
        {
          stepNumber: 1,
          heading: 'Spot the Shape & Dots',
          detail: 'Notice the letter’s curve and count whether its dots are above, below, or inside.',
          stepNarration: `Hi ${studentName}! First, look closely at ${topicTitle || 'this letter'}—its curve and dots are its special superpower clue.`,
          visual: { type: 'word_chunks', chunks: ['Curve', 'Dots', 'Sound'], label: 'Spot the shape & dot clues!' },
        },
        {
          stepNumber: 2,
          heading: 'Try Fatha, Kasra & Damma',
          detail: 'Tap the three vowel marks to hear how the letter sounds with a, i, and u.',
          stepNarration: 'Now tap Fatha, Kasra, and Damma! A dash on top makes ah, below makes ee, and a tiny loop makes oo.',
          visual: { type: 'word_chunks', chunks: ['Fatha (a)', 'Kasra (i)', 'Damma (u)'], label: '3 short Arabic vowels (Harakat)!' },
        },
        {
          stepNumber: 3,
          heading: 'Trace Right to Left',
          detail: 'Arabic is read and written from right to left—trace slowly on the pad to earn stars!',
          stepNarration: 'Remember, Arabic goes from right to left! Trace the guide smoothly on the drawing pad and earn your stars.',
          visual: { type: 'word_chunks', chunks: ['Right', '→', 'Left'], label: 'Trace smoothly to master it!' },
        },
      ],
      readyCheckLine: `MashaAllah, ${studentName}! Ready to trace and master ${topicTitle || 'this letter'}?`,
    };
  }

  if (mode === 'islamic_lesson') {
    return {
      lessonTitle: simpler
        ? `Easy Story Guide: ${topicTitle || 'Islamic Studies'}`
        : `Let’s Explore: ${topicTitle || 'Islamic Studies'}`,
      teacherVoiceScript: `Assalamu Alaikum ${studentName}! Today we are learning about ${topicTitle || 'beautiful Islamic values'}. Take your time reading each short slide, notice the Arabic phrase and what it means, and think of one kind way you can practice it at home today!`,
      everydayAnalogy: '🌟 Learning about Islam is like carrying a warm lantern—every lesson helps us bring kindness and peace everywhere we go!',
      visualSteps: [
        {
          stepNumber: 1,
          heading: 'Learn the Key Phrase',
          detail: 'Notice the Arabic words and their simple English meaning on each slide.',
          stepNarration: `Assalamu Alaikum ${studentName}! Start by listening closely to the key phrase in ${topicTitle || 'today’s lesson'} and what it means.`,
          visual: { type: 'word_chunks', chunks: ['Arabic', 'Meaning', 'Practice'], label: 'Understand with your heart!' },
        },
        {
          stepNumber: 2,
          heading: 'Connect It to Everyday Life',
          detail: 'Think of one moment today at home or school where you can use this lesson.',
          stepNarration: 'Picture one real moment today—like helping your parents, greeting a friend, or thanking Allah—where you can use this!',
          visual: { type: 'word_chunks', chunks: ['At Home', 'At School', 'With Kindness'], label: 'Live what you learn!' },
        },
        {
          stepNumber: 3,
          heading: 'Try the 3-Question Check',
          detail: 'After the slides, answer 3 friendly questions—you can always peek at a hint!',
          stepNarration: 'When you finish the slides, try the three quick questions to earn stars. Remember, you can always use a hint!',
          visual: { type: 'word_chunks', chunks: ['Slides', '3 Questions', '⭐ Stars!'], label: 'You are ready to shine!' },
        },
      ],
      readyCheckLine: `Bismillah, ${studentName}! Tap "I’m Ready to Try" to begin!`,
    };
  }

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
          detail: 'Tap a word anytime on the reading page to hear Tutor Balal say and define it.',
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
          detail: 'Say the word out loud slowly after Tutor Balal so you hear every sound.',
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
  parentId = null,
  studentId = null,
}) {
  const safeGrade = Math.max(0, Math.min(6, Number(gradeLevel ?? 3)));
  const effectiveGrade = simpler ? Math.max(0, safeGrade - 1) : safeGrade;
  const gradeLabel = effectiveGrade === 0 ? 'Kindergarten' : `Grade ${effectiveGrade}`;

  // Name-agnostic persistent MySQL cache so siblings & reloads hit 0 tokens!
  const normalizedTopic = String(topicTitle || '').trim().toLowerCase().slice(0, 120);
  const normalizedCtx = String(contextText || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 260);
  const cacheKey = hashCacheKey('teacher_lesson_v2', mode, effectiveGrade, simpler ? '1' : '0', normalizedTopic, normalizedCtx);

  const cached = await getCachedAiResponse(cacheKey);
  if (cached) {
    logAiUsage({ feature: 'teacher_explainer', model: 'cache', cacheHit: true, parentId, studentId });
    return {
      ...personalizeLesson(cached, studentName),
      simpler,
      source: 'cache',
    };
  }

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
      `Teach "${topicTitle}" before {{NAME}} tries their problem.`,
      'Use a DIFFERENT easy example with smaller numbers and matching visual diagrams on all 3 slides. NEVER solve contextText.',
    ].join(' '),
    reading_warmup: [
      `Warm up {{NAME}} before reading "${topicTitle}".`,
      'Pick 2-3 tricky words from contextText and put their syllables into word_chunks diagrams.',
    ].join(' '),
    quest_math: [
      `Teach the math strategy for "${contextText}" using a DIFFERENT easy example with matching visual slides.`,
      'NEVER reveal the answer to contextText.',
    ].join(' '),
    quest_spelling: [
      `Coach {{NAME}} on the phonics pattern in "${contextText}" using a DIFFERENT rhyming helper word in word_chunks.`,
      'NEVER spell the target word!',
    ].join(' '),
    finance_lesson: [
      `Teach "${topicTitle}" using a DIFFERENT simple kid money example with matching visual diagrams.`,
      'NEVER reveal the answer to contextText.',
    ].join(' '),
    islamic_hifz: [
      `Warm up {{NAME}} before memorizing "${topicTitle}".`,
      'Stay STRICTLY grounded in the verified Arabic text, transliteration, and meaning inside contextText—NEVER invent, alter, or quote any other Quran verses or rulings.',
      'Put 2 to 4 short Arabic words or transliteration chunks from contextText into the word_chunks visual diagrams across the 3 slides, explaining what the ayat means and how to memorize it gently.',
    ].join(' '),
    arabic_letter: [
      `Teach {{NAME}} the Arabic letter "${topicTitle}" using ONLY the verified forms, dots, Harakat vowels, and example word inside contextText.`,
      'Show the letter shapes or vowel syllables (e.g. isolated/connected forms or Fatha/Kasra/Damma) inside word_chunks diagrams across the 3 slides.',
    ].join(' '),
    arabic_reading: [
      `Teach {{NAME}} the Arabic letter-joining and word-reading skill "${topicTitle}" using ONLY the verified rule and vocalized Arabic words inside contextText.`,
      'Show how individual vocalized Arabic letter pieces snap together from right to left into a connected word inside the word_chunks diagrams across the 3 slides, and NEVER invent Arabic words or alter Tashkeel.',
    ].join(' '),
    islamic_lesson: [
      `Warm up {{NAME}} before learning "${topicTitle}".`,
      'Stay STRICTLY grounded in the curated facts and Arabic phrases inside contextText—do NOT invent religious rulings or spoil quiz answers.',
      'Put key Arabic phrases or simple 2-3 word takeaway chunks into word_chunks diagrams across the 3 slides.',
    ].join(' '),
  };

  const systemInstruction = [
    'You are Tutor Balal, a warm elementary classroom teacher.',
    'Address the child using the exact placeholder {{NAME}} where a name fits.',
    'SPEECH RULES: Write teacherVoiceScript and stepNarration naturally for TTS—spell math symbols as words, no markdown.',
    'VISUAL ACCURACY RULE: Every number, count, coin, fraction, and itemEmoji in visual MUST match heading, detail, stepNarration, and visual.label 1-to-1.',
    simpler
      ? 'EXTRA SIMPLE MODE: use tiny numbers (like 2x3 or 6÷2) and everyday toys/snacks.'
      : `Calibrate clearly for ${gradeLabel}.`,
  ].join(' ');

  const prompt = `Grade: ${gradeLabel}${simpler ? ' (EXTRA SIMPLE)' : ''}
Mode: ${mode}
Topic: ${topicTitle || 'Learning Practice'}
Context (strategy only—do NOT spoil!):
"""
${String(contextText || '').slice(0, 600)}
"""
${modeInstructions[mode] || modeInstructions.math_concept}`;

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: buildTeacherLessonSchema(mode),
        temperature: simpler ? 0.35 : 0.45,
        maxOutputTokens: 2200,
      },
    });

    logAiUsage({
      feature: 'teacher_explainer',
      model,
      usageMetadata: response.usageMetadata,
      cacheHit: false,
      parentId,
      studentId,
    });

    const parsed = validateLessonSlides(parseGeminiJson(response.text));
    await setCachedAiResponse(cacheKey, 'teacher_explainer', parsed);

    return {
      ...personalizeLesson(parsed, studentName),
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
