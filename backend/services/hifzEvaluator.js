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
 * Deterministically aligns verified Quran ayat words against Gemini's transcription
 * and exception list (`needsPracticeWords`) to compute exact per-word status & accuracy.
 */
export function buildArabicWordBreakdown(expectedArabic, heardArabic = '', needsPracticeWords = []) {
  const rawTokens = String(expectedArabic || '')
    .trim()
    .split(/\s+/)
    .filter((tok) => normalizeArabicToken(tok).length > 0);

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

  const wordBreakdown = rawTokens.map((rawWord) => {
    const norm = normalizeArabicToken(rawWord);
    if (silent) {
      return { expectedWord: rawWord, status: 'skipped' };
    }
    const q = exceptionQueues.get(norm);
    if (q && q.length > 0) {
      return { expectedWord: rawWord, status: q.shift() };
    }
    return { expectedWord: rawWord, status: 'correct' };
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
 * Evaluates a child's Quran ayat recitation audio clip strictly against our verified
 * curated Arabic text (never generates or alters Quranic verses).
 */
export async function evaluateHifzRecitation({
  audioBuffer,
  mimeType,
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

  const systemInstruction = [
    'You are Tutor Balal, a warm, gentle K-6 Quran memorization (Hifz) coach.',
    'Listen carefully to the child reciting the given Quran ayat in Arabic.',
    'Compare ONLY against expectedArabic. Be encouraging and age-appropriate for young children.',
    'If the audio is silent or unintelligible, return empty heardArabic and mark all words skipped.',
    'Otherwise list ONLY skipped or clearly mispronounced words from expectedArabic in needsPracticeWords (omit correct words).',
    'Never invent, alter, or quote other verses; give 1 gentle tajweedTip and 1 warm encouragementMessage in English.',
  ].join(' ');

  const prompt = `Student: ${studentName} (${gradeLabel})
Surah: ${surahName}, Ayat ${ayahNumber}
Expected Arabic (verified):
${cleanArabic}
Transliteration reference: ${expectedTransliteration}

Transcribe what the child recited in heardArabic, report ONLY words needing practice or skipped in needsPracticeWords, and give 1 gentle tajweedTip and 1 warm encouragementMessage.`;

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
        temperature: 0.2,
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
