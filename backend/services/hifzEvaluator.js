import { GoogleGenAI, Type } from '@google/genai';
import { logAiUsage, parseGeminiJson } from './aiCache.js';
import { normalizeGeminiAudioError, prepareAudioForGemini } from './audioNormalizer.js';

let cachedClient = null;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add your Google Gemini API key to .env to check Quran recitation.'
    );
    err.statusCode = 503;
    throw err;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

const hifzEvaluationSchema = {
  type: Type.OBJECT,
  properties: {
    heardArabic: {
      type: Type.STRING,
      description: 'Verbatim Arabic transcription of what the child actually recited (empty string if silent).',
    },
    needsPracticeWords: {
      type: Type.ARRAY,
      description:
        'ONLY words from expectedArabic that were skipped or clearly mispronounced. Leave empty if recited accurately.',
      items: {
        type: Type.OBJECT,
        properties: {
          expectedWord: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ['needs_practice', 'skipped'],
          },
        },
        required: ['expectedWord', 'status'],
      },
    },
    tajweedTip: {
      type: Type.STRING,
      description: 'One short, gentle, child-friendly pronunciation or pacing tip in English (1 sentence).',
    },
    encouragementMessage: {
      type: Type.STRING,
      description: 'Warm, encouraging 1-sentence praise celebrating the child’s Quran memorization effort.',
    },
  },
  required: ['heardArabic', 'needsPracticeWords', 'tajweedTip', 'encouragementMessage'],
};

/**
 * Strips Tashkeel / Quranic pause marks and normalizes Arabic letter variants
 * for reliable deterministic word-level comparison.
 */
export function normalizeArabicToken(word) {
  return String(word || '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0621-\u064A]/g, '')
    .trim();
}

/**
 * Computes Levenshtein edit distance between two normalized Arabic tokens.
 */
function levenshteinDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

function isArabicTokenMatch(expectedNorm, heardNorm) {
  if (!expectedNorm || !heardNorm) return false;
  if (expectedNorm === heardNorm) return true;
  const maxLen = Math.max(expectedNorm.length, heardNorm.length);
  if (maxLen <= 2) return false;
  const dist = levenshteinDistance(expectedNorm, heardNorm);
  return 1 - dist / maxLen >= 0.72;
}

/**
 * Deterministically aligns verified Arabic words against Gemini's raw transcription
 * (`heardArabic`) and exception list (`needsPracticeWords`) using ordered LCS alignment
 * so wrong words, English speech, or skipped verses are never falsely marked 100% correct.
 */
export function buildArabicWordBreakdown(expectedArabic, heardArabic = '', needsPracticeWords = []) {
  const rawTokens = String(expectedArabic || '')
    .trim()
    .split(/\s+/)
    .filter((tok) => normalizeArabicToken(tok).length > 0);

  const expNorms = rawTokens.map(normalizeArabicToken);

  const exceptionQueues = new Map();
  for (const item of Array.isArray(needsPracticeWords) ? needsPracticeWords : []) {
    const key = normalizeArabicToken(item?.expectedWord);
    if (!key) continue;
    const status = item.status === 'skipped' ? 'skipped' : 'needs_practice';
    if (!exceptionQueues.has(key)) exceptionQueues.set(key, []);
    exceptionQueues.get(key).push(status);
  }

  const heardNormTokens = String(heardArabic || '')
    .trim()
    .split(/\s+/)
    .map(normalizeArabicToken)
    .filter(Boolean);

  const silent = heardNormTokens.length === 0;
  if (silent) {
    return {
      wordBreakdown: rawTokens.map((rawWord) => ({ expectedWord: rawWord, status: 'skipped' })),
      accuracyPct: 0,
      passed: false,
    };
  }

  // Ordered LCS alignment between expected Arabic tokens and genuinely heard Arabic tokens
  const m = expNorms.length;
  const n = heardNormTokens.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (isArabicTokenMatch(expNorms[i], heardNormTokens[j])) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const matchedExpected = new Set();
  const matchedHeard = new Set();
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (isArabicTokenMatch(expNorms[i], heardNormTokens[j]) && dp[i][j] === 1 + dp[i + 1][j + 1]) {
      matchedExpected.add(i);
      matchedHeard.add(j);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  let unmatchedHeardRemaining = n - matchedHeard.size;

  const wordBreakdown = rawTokens.map((rawWord, idx) => {
    const norm = expNorms[idx];
    const q = exceptionQueues.get(norm);
    const flaggedStatus = q && q.length > 0 ? q.shift() : null;

    if (matchedExpected.has(idx)) {
      if (flaggedStatus) {
        return { expectedWord: rawWord, status: flaggedStatus };
      }
      return { expectedWord: rawWord, status: 'correct' };
    }

    if (flaggedStatus) {
      return { expectedWord: rawWord, status: flaggedStatus };
    }

    if (unmatchedHeardRemaining > 0) {
      unmatchedHeardRemaining -= 1;
      return { expectedWord: rawWord, status: 'needs_practice' };
    }
    return { expectedWord: rawWord, status: 'skipped' };
  });

  const total = wordBreakdown.length;
  const correctCount = wordBreakdown.filter((w) => w.status === 'correct').length;
  const accuracyPct = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  return {
    wordBreakdown,
    accuracyPct,
    passed: accuracyPct >= 75,
  };
}

/**
 * Evaluates a child's Quran ayat recitation or single Qaida Arabic word reading audio clip
 * strictly against our verified curated Arabic text (never generates or alters Quranic verses).
 */
export async function evaluateHifzRecitation({
  audioBuffer,
  mimeType,
  mode = 'hifz',
  surahName,
  ayahNumber,
  expectedArabic,
  expectedTransliteration = '',
  gradeLevel = 3,
  studentName = 'learner',
  parentId = null,
  studentId = null,
}) {
  const ai = getAiClient();
  const gradeLabel = Number(gradeLevel) === 0 ? 'Kindergarten' : `Grade ${gradeLevel}`;
  const cleanArabic = String(expectedArabic || '').trim();
  const isQaida = mode === 'qaida';

  const systemInstruction = isQaida
    ? [
        'You are Tutor Balal, a warm, honest K-6 Arabic reading (Qaida) pronunciation coach.',
        'STEP 1: Listen strictly to the raw audio and transcribe ONLY the exact Arabic word or sounds you genuinely hear in heardArabic.',
        'CRITICAL HONESTY RULE: NEVER copy expectedArabic into heardArabic if the child said a different word, spoke English, coughed, or stayed silent. For silence, noise, or non-Arabic speech, return an empty string "" for heardArabic.',
        'STEP 2: Compare what you genuinely heard against expectedArabic and expectedTransliteration (checking BOTH consonants AND short vowel Harakat: Fatha "a", Kasra "i", Damma "u").',
        'If the child said a different word, missed a letter, or used the wrong vowel sound, include expectedArabic in needsPracticeWords with status "needs_practice" (or "skipped" if silent).',
        'Give 1 short, gentle pronunciation tip in tajweedTip and 1 warm encouragementMessage in English.',
      ].join(' ')
    : [
        'You are Tutor Balal, a warm, honest K-6 Quran memorization (Hifz) coach.',
        'STEP 1: Listen strictly to the raw audio and transcribe ONLY the exact Arabic words you genuinely hear in heardArabic.',
        'CRITICAL HONESTY RULE: NEVER copy expectedArabic into heardArabic if the child recited a different verse, skipped words, spoke English, or stayed silent. For silence, background noise, or non-Arabic speech, return an empty string "" for heardArabic.',
        'STEP 2: Compare ONLY what you genuinely heard against expectedArabic. List every skipped or mispronounced word from expectedArabic in needsPracticeWords (omit only words the child genuinely recited accurately).',
        'Never invent, alter, or quote other verses; give 1 gentle tajweedTip and 1 warm encouragementMessage in English.',
      ].join(' ');

  const prompt = isQaida
    ? `Student: ${studentName} (${gradeLabel})
Qaida Practice: ${surahName}
Target Arabic Word: ${cleanArabic}
Target Pronunciation: ${expectedTransliteration}

1) First, transcribe ONLY what you actually hear in the audio into heardArabic (or "" if silent/noise/English — do NOT copy the target word if the child did not say it!).
2) If the child did not pronounce "${cleanArabic}" (${expectedTransliteration}) accurately, list it in needsPracticeWords.
3) Return 1 gentle pronunciation tip and 1 warm encouragementMessage.`
    : `Student: ${studentName} (${gradeLabel})
Surah: ${surahName}, Ayat ${ayahNumber}
Expected Arabic (verified):
${cleanArabic}
Transliteration reference: ${expectedTransliteration}

1) First, transcribe ONLY the Arabic words you actually hear in the audio into heardArabic (or "" if silent/noise/English — do NOT copy expectedArabic if the child did not recite it!).
2) List EVERY skipped or mispronounced word in needsPracticeWords.
3) Give 1 gentle tajweedTip and 1 warm encouragementMessage.`;

  const normalizedAudio = await prepareAudioForGemini(audioBuffer, mimeType);
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  let response;
  try {
    response = await ai.models.generateContent({
      model,
      contents: [
        {
          inlineData: {
            mimeType: normalizedAudio.mimeType,
            data: normalizedAudio.buffer.toString('base64'),
          },
        },
        prompt,
      ],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: hifzEvaluationSchema,
        temperature: 0.1,
        maxOutputTokens: 1800,
      },
    });
  } catch (err) {
    throw normalizeGeminiAudioError(err);
  }

  logAiUsage({
    feature: 'hifz_evaluate',
    model,
    usageMetadata: response.usageMetadata,
    cacheHit: false,
    parentId,
    studentId,
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response while checking recitation audio.');
  }

  const parsed = parseGeminiJson(rawText);
  const { wordBreakdown, accuracyPct, passed } = buildArabicWordBreakdown(
    cleanArabic,
    parsed.heardArabic,
    parsed.needsPracticeWords
  );

  return {
    heardArabic: String(parsed.heardArabic || '').trim(),
    accuracyPct,
    passed,
    wordBreakdown,
    tajweedTip:
      parsed.tajweedTip ||
      'Listen once more to the slow teacher voice and stretch the long vowels gently!',
    encouragementMessage:
      parsed.encouragementMessage ||
      `MashaAllah, ${studentName}! Keep repeating with the slow teacher voice—you are doing great!`,
  };
}
