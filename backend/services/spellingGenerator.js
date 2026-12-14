import { GoogleGenAI, Type } from '@google/genai';
import { logAiUsage, parseGeminiJson } from './aiCache.js';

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

const wordPackSchema = {
  type: Type.OBJECT,
  properties: {
    words: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          word: {
            type: Type.STRING,
            description: 'Single lowercase English word (letters a-z only, no spaces or hyphens).',
          },
          sentence: {
            type: Type.STRING,
            description: 'One short, cheerful kid-friendly sentence using the word naturally.',
          },
          hint: {
            type: Type.STRING,
            description:
              'Helpful phonics or syllable clue WITHOUT spelling out the entire word letter-by-letter (e.g., "Two syllables, ends with -et" or "Starts with sh- digraph").',
          },
        },
        required: ['word', 'sentence', 'hint'],
      },
    },
  },
  required: ['words'],
};

function sanitizeWord(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .slice(0, 24);
}

/**
 * Dynamically generates fresh grade-calibrated spelling words using Gemini Structured Outputs,
 * strictly excluding words the student has already mastered or seen.
 */
export async function generateFreshSpellingWords({
  gradeLevel = 3,
  excludeWords = [],
  focusPhonicsRules = [],
  count = 10,
  parentId = null,
  studentId = null,
}) {
  const ai = getOptionalAiClient();
  if (!ai) {
    return [];
  }

  const safeGrade = Math.max(0, Math.min(6, Number(gradeLevel ?? 3)));
  const gradeLabel = safeGrade === 0 ? 'Kindergarten' : `Grade ${safeGrade}`;
  const excludeSet = new Set(excludeWords.map(sanitizeWord).filter(Boolean));
  const excludeSample = [...excludeSet].slice(0, 70).join(', ');
  const phonicsNote =
    focusPhonicsRules.length > 0
      ? `Include 2-3 words practicing: ${focusPhonicsRules.slice(0, 2).join('; ')}.`
      : '';

  const prompt = `Generate ${count} fresh ${gradeLabel} English spelling words (single lowercase a-z words, ${safeGrade <= 1 ? '3-5' : safeGrade <= 3 ? '4-8' : '6-11'} letters).
Avoid: [${excludeSample}]
Give 1 short kid-friendly sentence + 1 phonics/syllable hint (do not spell the word) per word. ${phonicsNote}`;

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction:
          'Elementary spelling teacher creating concise, grade-accurate spelling lists.',
        responseMimeType: 'application/json',
        responseSchema: wordPackSchema,
        temperature: 0.7,
        maxOutputTokens: 1500,
      },
    });

    logAiUsage({
      feature: 'spelling_generate',
      model,
      usageMetadata: response.usageMetadata,
      cacheHit: false,
      parentId,
      studentId,
    });

    const parsed = parseGeminiJson(response.text);
    const results = [];
    const seen = new Set(excludeSet);

    for (const item of parsed.words || []) {
      const clean = sanitizeWord(item.word);
      if (clean.length >= 3 && clean.length <= 14 && !seen.has(clean)) {
        seen.add(clean);
        results.push({
          word: clean,
          sentence: String(item.sentence || `Use "${clean}" in a sentence.`).slice(0, 290),
          hint: String(item.hint || `Listen carefully to each syllable in this ${gradeLabel} word.`).slice(0, 230),
          source: 'ai_generated',
        });
      }
    }

    return results;
  } catch (err) {
    console.warn('⚠️  Fresh AI spelling generation unavailable:', err.message);
    return [];
  }
}

/**
 * Builds kid-friendly sentences & phonics hints for a parent's custom weekly school spelling list.
 * Uses Gemini when available, with an instant clean fallback offline.
 */
export async function enrichCustomSpellingWords({ words = [], gradeLevel = 3 }) {
  const cleanedWords = [...new Set(words.map(sanitizeWord).filter((w) => w.length >= 2 && w.length <= 20))].slice(
    0,
    20
  );
  if (cleanedWords.length === 0) return [];

  const fallback = cleanedWords.map((w) => ({
    word: w,
    sentence: `Listen closely and spell the weekly list word "${w}".`,
    hint: `Weekly school word (${w.length} letters, starts with "${w[0].toUpperCase()}")`,
    source: 'parent_custom',
  }));

  const ai = getOptionalAiClient();
  if (!ai) return fallback;

  const safeGrade = Math.max(0, Math.min(6, Number(gradeLevel ?? 3)));
  const gradeLabel = safeGrade === 0 ? 'Kindergarten' : `Grade ${safeGrade}`;

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const response = await ai.models.generateContent({
      model,
      contents: `For a ${gradeLabel} student, write 1 short sentence and 1 phonics hint (without spelling the word) for EACH word: ${cleanedWords.join(', ')}.`,
      config: {
        systemInstruction: 'Return exact matching words with short elementary sentences and phonics hints.',
        responseMimeType: 'application/json',
        responseSchema: wordPackSchema,
        temperature: 0.4,
        maxOutputTokens: 1500,
      },
    });

    logAiUsage({
      feature: 'spelling_enrich',
      model,
      usageMetadata: response.usageMetadata,
      cacheHit: false,
    });

    const parsed = parseGeminiJson(response.text);
    const aiMap = new Map(
      (parsed.words || []).map((item) => [sanitizeWord(item.word), item])
    );

    return cleanedWords.map((w, idx) => {
      const match = aiMap.get(w);
      if (!match) return fallback[idx];
      return {
        word: w,
        sentence: String(match.sentence || fallback[idx].sentence).slice(0, 290),
        hint: String(match.hint || fallback[idx].hint).slice(0, 230),
        source: 'parent_custom',
      };
    });
  } catch (err) {
    console.warn('⚠️  Falling back to local custom word hints:', err.message);
    return fallback;
  }
}
