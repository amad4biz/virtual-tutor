import { GoogleGenAI, Type } from '@google/genai';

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

const readingEvaluationSchema = {
  type: Type.OBJECT,
  properties: {
    transcript: {
      type: Type.STRING,
      description: 'Verbatim transcription of what the student actually spoke in the audio recording.',
    },
    accuracyPct: {
      type: Type.NUMBER,
      description: 'Percentage of expected words read accurately (0 to 100).',
    },
    wpm: {
      type: Type.INTEGER,
      description: 'Estimated reading pace in words per minute (WPM).',
    },
    wordBreakdown: {
      type: Type.ARRAY,
      description: 'Ordered word-by-word alignment against every word in the expected passage.',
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
            enum: ['correct', 'mispronounced', 'skipped', 'self_corrected'],
          },
        },
        required: ['expectedWord', 'spokenWord', 'status'],
      },
    },
    focusPhonicsRule: {
      type: Type.STRING,
      description:
        'EXACTLY ONE age-appropriate phonics or decoding rule to focus on next (e.g. "Silent E (Magic E) Long Vowels" or "Consonant Digraph th").',
    },
    phonicsExplanation: {
      type: Type.STRING,
      description: 'Kid-friendly 1-2 sentence coaching tip explaining that single phonics rule.',
    },
    practiceWords: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '4 short, fun practice words that reinforce the single focus phonics rule.',
    },
    encouragementMessage: {
      type: Type.STRING,
      description: 'Warm, specific praise from Professor Owl celebrating the student reading effort.',
    },
  },
  required: [
    'transcript',
    'accuracyPct',
    'wpm',
    'wordBreakdown',
    'focusPhonicsRule',
    'phonicsExplanation',
    'practiceWords',
    'encouragementMessage',
  ],
};

/**
 * Evaluate a child's read-aloud audio clip against an expected reading passage
 * using Gemini 2.5 Flash multimodal audio understanding and strict Structured Outputs.
 */
export async function evaluateReadingAudio({
  audioBuffer,
  mimeType,
  expectedText,
  durationSeconds = 0,
  gradeLevel = 3,
  studentName = 'reader',
}) {
  const ai = getAiClient();
  const gradeLabel = Number(gradeLevel) === 0 ? 'Kindergarten' : `Grade ${gradeLevel}`;
  const cleanExpected = String(expectedText || '').trim();
  const expectedWords = cleanExpected.split(/\s+/).filter(Boolean);

  const systemInstruction = [
    'You are Professor Owl, a warm, encouraging elementary reading specialist (Grades K-6).',
    'Listen carefully to the child reading aloud and compare every word against the expected passage.',
    'Mark each expected word as: correct, mispronounced, skipped, or self_corrected.',
    'Be gentle with minor natural child speech variations while catching genuine decoding mistakes.',
    'Always select STRICTLY ONE highest-leverage phonics rule as focusPhonicsRule so the child is never overwhelmed.',
    'If the child read with 100% accuracy, celebrate their fluency and highlight one fun vocabulary/phonics pattern from the passage.',
  ].join(' ');

  const durationHint =
    Number(durationSeconds) > 0
      ? `The audio recording duration is approximately ${Number(durationSeconds).toFixed(1)} seconds.`
      : 'Estimate reading duration from the audio clip length to compute WPM.';

  const prompt = `Student: ${studentName} (${gradeLabel})
${durationHint}

Expected passage (${expectedWords.length} words):
"""
${cleanExpected}
"""

Transcribe the student's read-aloud audio, align every expected word in order, calculate accuracyPct (0-100) and WPM, identify strictly ONE focusPhonicsRule with 4 practiceWords, and write an encouraging message.`;

  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        inlineData: {
          mimeType: mimeType || 'audio/webm',
          data: audioBuffer.toString('base64'),
        },
      },
      prompt,
    ],
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: readingEvaluationSchema,
      temperature: 0.2,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response while evaluating reading audio.');
  }

  const parsed = JSON.parse(rawText);

  // Clamp and normalize numeric metrics cleanly
  parsed.accuracyPct = Math.max(0, Math.min(100, Number(parsed.accuracyPct || 0)));
  if ((!parsed.wpm || parsed.wpm <= 0) && Number(durationSeconds) > 0 && parsed.transcript) {
    const spokenCount = parsed.transcript.trim().split(/\s+/).filter(Boolean).length;
    parsed.wpm = Math.round((spokenCount / Number(durationSeconds)) * 60);
  } else {
    parsed.wpm = Math.max(0, Math.round(Number(parsed.wpm || 0)));
  }

  return parsed;
}
