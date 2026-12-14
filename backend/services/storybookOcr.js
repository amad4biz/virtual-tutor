import { GoogleGenAI, Type } from '@google/genai';
import {
  getCachedAiResponse,
  hashCacheKey,
  logAiUsage,
  parseGeminiJson,
  setCachedAiResponse,
} from './aiCache.js';

let cachedClient = null;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add your Google Gemini API key to .env to scan book pages.'
    );
    err.statusCode = 503;
    throw err;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

const storybookOcrSchema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Chapter title, story heading, or a short 3-6 word descriptive title for this book page.',
    },
    cleanedText: {
      type: Type.STRING,
      description:
        'Clean, fluent reading passage extracted from the book page. Omit page numbers, running headers, publisher footers, and stray artifacts.',
    },
    estimatedGradeLevel: {
      type: Type.INTEGER,
      description: 'Estimated elementary reading grade level from 0 (Kindergarten) to 6.',
    },
    wordCount: {
      type: Type.INTEGER,
      description: 'Exact number of words in cleanedText.',
    },
    illustrativeSummary: {
      type: Type.STRING,
      description: 'One short kid-friendly sentence describing the scene or mood on the page.',
    },
  },
  required: ['title', 'cleanedText', 'estimatedGradeLevel', 'wordCount', 'illustrativeSummary'],
};

/**
 * Extract clean reading passage text from a photo of a children's storybook page
 * using Gemini 2.5 Flash Vision with strict Structured Outputs.
 */
export async function extractBookPageText({ imageBuffer, mimeType, parentId = null }) {
  const cacheKey = hashCacheKey('book_ocr_v1', imageBuffer);
  const cached = await getCachedAiResponse(cacheKey);
  if (cached) {
    logAiUsage({ feature: 'book_ocr', model: 'cache', cacheHit: true, parentId });
    return cached;
  }

  const ai = getAiClient();

  const systemInstruction =
    'Accurate K-6 reading OCR. Extract ONLY the main story text from the book page photo; fix hyphen breaks, omit page numbers/headers/footers.';

  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        inlineData: {
          mimeType: mimeType || 'image/jpeg',
          data: imageBuffer.toString('base64'),
        },
      },
      'Extract the clean readable passage from this children’s book page.',
    ],
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: storybookOcrSchema,
      temperature: 0.1,
      maxOutputTokens: 2000,
    },
  });

  logAiUsage({
    feature: 'book_ocr',
    model,
    usageMetadata: response.usageMetadata,
    cacheHit: false,
    parentId,
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response while scanning the book page.');
  }

  const parsed = parseGeminiJson(rawText);
  const words = String(parsed.cleanedText || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  parsed.wordCount = words.length;

  await setCachedAiResponse(cacheKey, 'book_ocr', parsed);
  return parsed;
}
