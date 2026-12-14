import { GoogleGenAI, Type } from '@google/genai';
import { logAiUsage, parseGeminiJson } from './aiCache.js';
import { normalizeGeminiAudioError, prepareAudioForGemini } from './audioNormalizer.js';

let cachedClient = null;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add your Google Gemini API key to .env to evaluate read-aloud audio.'
    );
    err.statusCode = 503;
    throw err;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

/**
 * Compact schema: Gemini emits ONLY transcript + exception words (misreadWords) + 1 phonics rule,
 * instead of 80-130 verbose per-word JSON objects — cutting output tokens by ~65-70%!
 */
const readingEvaluationSchema = {
  type: Type.OBJECT,
  properties: {
    transcript: {
      type: Type.STRING,
      description: 'Verbatim transcription of what the student spoke.',
    },
    misreadWords: {
      type: Type.ARRAY,
      description:
        'ONLY expected words that were mispronounced, skipped, or self_corrected. Leave empty if all words were read correctly.',
      items: {
        type: Type.OBJECT,
        properties: {
          expectedWord: { type: Type.STRING },
          spokenWord: {
            type: Type.STRING,
            description: 'What the child actually said, or empty string if skipped.',
          },
          status: {
            type: Type.STRING,
            enum: ['mispronounced', 'skipped', 'self_corrected'],
          },
        },
        required: ['expectedWord', 'spokenWord', 'status'],
      },
    },
    focusPhonicsRule: {
      type: Type.STRING,
      description: 'STRICTLY ONE age-appropriate phonics or decoding rule to focus on next.',
    },
    phonicsExplanation: {
      type: Type.STRING,
      description: 'Kid-friendly 1-2 sentence coaching tip explaining that single phonics rule.',
    },
    practiceWords: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '4 short practice words reinforcing the single focus phonics rule.',
    },
    encouragementMessage: {
      type: Type.STRING,
      description: 'Warm, specific 1-sentence praise celebrating the student reading effort.',
    },
  },
  required: [
    'transcript',
    'misreadWords',
    'focusPhonicsRule',
    'phonicsExplanation',
    'practiceWords',
    'encouragementMessage',
  ],
};

function cleanToken(word) {
  return String(word || '')
    .toLowerCase()
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '');
}

/**
 * Matches parenthesized Islamic honorific markers like (AS), (RA), or the ﷺ symbol
 * without ever matching normal English words like "as".
 */
export function isIslamicHonorificToken(word) {
  const raw = String(word || '').trim();
  if (!raw) return false;
  return (
    raw.includes('ﷺ') ||
    /^\(\s*a\.?\s*s\.?\s*\)[’'s.,!?;:]*$/i.test(raw) ||
    /^\(\s*r\.?\s*a\.?\s*\)[’'s.,!?;:]*$/i.test(raw)
  );
}

/**
 * Deterministically aligns expected passage words against Gemini's verbatim transcript
 * and exception list (`misreadWords`) to compute exact wordBreakdown and accuracyPct at 0 extra tokens.
 */
export function buildWordBreakdown(expectedText, transcript = '', misreadWords = []) {
  const expectedWords = String(expectedText || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  // Queue exceptions by normalized expectedWord so repeated words are matched in order
  const exceptionQueues = new Map();
  for (const item of Array.isArray(misreadWords) ? misreadWords : []) {
    if (isIslamicHonorificToken(item?.expectedWord)) continue;
    const key = cleanToken(item?.expectedWord);
    if (!key) continue;
    const status = ['mispronounced', 'skipped', 'self_corrected'].includes(item.status)
      ? item.status
      : 'mispronounced';
    if (!exceptionQueues.has(key)) exceptionQueues.set(key, []);
    exceptionQueues.get(key).push({
      spokenWord: String(item.spokenWord || ''),
      status,
    });
  }

  const spokenTokens = String(transcript || '')
    .trim()
    .split(/\s+/)
    .map(cleanToken)
    .filter(Boolean);

  const scoredExpectedCount = expectedWords.filter((w) => !isIslamicHonorificToken(w)).length;

  // If transcript is completely empty, mark all words skipped
  const emptySpeech = spokenTokens.length === 0;
  let spokenCursor = 0;

  const breakdown = expectedWords.map((rawWord) => {
    const norm = cleanToken(rawWord);

    if (emptySpeech) {
      return { expectedWord: rawWord, spokenWord: '', status: 'skipped' };
    }

    // Never penalize written Islamic honorific markers like (AS), (RA), or ﷺ
    if (isIslamicHonorificToken(rawWord)) {
      return { expectedWord: rawWord, spokenWord: rawWord, status: 'correct' };
    }

    const q = exceptionQueues.get(norm);
    if (q && q.length > 0) {
      const exc = q.shift();
      // Advance spokenCursor modestly if spokenWord matches nearby
      const excNorm = cleanToken(exc.spokenWord);
      if (excNorm) {
        const hit = spokenTokens.indexOf(excNorm, spokenCursor);
        if (hit >= 0 && hit <= spokenCursor + 4) {
          spokenCursor = hit + 1;
        }
      }
      return {
        expectedWord: rawWord,
        spokenWord: exc.spokenWord,
        status: exc.status,
      };
    }

    // Check if expected word appears in transcript within a reasonable lookahead window
    if (norm) {
      const idx = spokenTokens.indexOf(norm, spokenCursor);
      if (idx >= 0 && idx <= spokenCursor + 6) {
        spokenCursor = idx + 1;
        return { expectedWord: rawWord, spokenWord: rawWord, status: 'correct' };
      }
    }

    // If Gemini did not flag it as misread and transcript wasn't tiny/cut off,
    // check whether spoken words ran out far before the end of the passage
    if (spokenCursor >= spokenTokens.length && spokenTokens.length < scoredExpectedCount * 0.85) {
      return { expectedWord: rawWord, spokenWord: '', status: 'skipped' };
    }

    return { expectedWord: rawWord, spokenWord: rawWord, status: 'correct' };
  });

  const total = Math.max(1, breakdown.length);
  const accurateCount = breakdown.filter(
    (w) => w.status === 'correct' || w.status === 'self_corrected'
  ).length;
  const accuracyPct = Math.round((accurateCount / total) * 100);

  return { wordBreakdown: breakdown, accuracyPct };
}

/**
 * Evaluate a child's read-aloud audio clip against an expected reading passage
 * using Gemini multimodal audio understanding + deterministic Node.js alignment.
 */
export async function evaluateReadingAudio({
  audioBuffer,
  mimeType,
  expectedText,
  durationSeconds = 0,
  gradeLevel = 3,
  studentName = 'reader',
  parentId = null,
  studentId = null,
}) {
  const ai = getAiClient();
  const gradeLabel = Number(gradeLevel) === 0 ? 'Kindergarten' : `Grade ${gradeLevel}`;
  const cleanExpected = String(expectedText || '').trim();
  const expectedWords = cleanExpected.split(/\s+/).filter(Boolean);

  const systemInstruction = [
    'You are Tutor Balal, a warm K-6 reading specialist.',
    'Transcribe the child audio accurately and compare against expectedText.',
    'List ONLY words that were mispronounced, skipped, or self_corrected in misreadWords (omit correct words).',
    'Treat Islamic honorific abbreviations/symbols like (AS), (RA), and ﷺ as optional honorifics (whether the child says Alayhis-Salaam, Radiyallahu Anhu, Sallallahu Alayhi wa Sallam, or reads past them — never mark (AS), (RA), or ﷺ as mispronounced or skipped).',
    'Select STRICTLY ONE highest-leverage focusPhonicsRule with 4 short practiceWords.',
  ].join(' ');

  const prompt = `Student: ${studentName} (${gradeLabel})
Expected passage (${expectedWords.length} words):
"""
${cleanExpected}
"""
Transcribe the child's audio, report ONLY non-correct words in misreadWords, and give 1 focusPhonicsRule + 4 practiceWords + 1 warm praise sentence.`;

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
        responseSchema: readingEvaluationSchema,
        temperature: 0.2,
        maxOutputTokens: 2500,
      },
    });
  } catch (err) {
    throw normalizeGeminiAudioError(err);
  }

  logAiUsage({
    feature: 'reading_evaluate',
    model,
    usageMetadata: response.usageMetadata,
    cacheHit: false,
    parentId,
    studentId,
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response while evaluating reading audio.');
  }

  const parsed = parseGeminiJson(rawText);
  const { wordBreakdown, accuracyPct } = buildWordBreakdown(
    cleanExpected,
    parsed.transcript,
    parsed.misreadWords
  );

  const spokenCount = String(parsed.transcript || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const safeDuration = Math.max(1, Number(durationSeconds || 0));
  const wpm =
    spokenCount > 0 && Number(durationSeconds) > 0
      ? Math.min(240, Math.max(10, Math.round((spokenCount / safeDuration) * 60)))
      : Math.max(0, Math.round(spokenCount * 2));

  return {
    transcript: String(parsed.transcript || '').trim(),
    accuracyPct,
    wpm,
    wordBreakdown,
    focusPhonicsRule: parsed.focusPhonicsRule || 'Smooth Expression & Sight Words',
    phonicsExplanation:
      parsed.phonicsExplanation || 'Take a calm breath at each period and sound out tricky syllables!',
    practiceWords: Array.isArray(parsed.practiceWords) ? parsed.practiceWords.slice(0, 4) : [],
    encouragementMessage:
      parsed.encouragementMessage || `Wonderful effort reading aloud, ${studentName}!`,
  };
}
