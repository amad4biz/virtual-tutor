import { GoogleGenAI, Type } from '@google/genai';

let cachedClient = null;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add your Google Gemini API key to .env to analyze homework photos.'
    );
    err.statusCode = 503;
    throw err;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

const homeworkResponseSchema = {
  type: Type.OBJECT,
  properties: {
    conceptTag: {
      type: Type.STRING,
      description:
        'Canonical snake_case concept slug including grade prefix, e.g. grade3_equivalent_fractions or grade2_two_digit_regrouping',
    },
    conceptTitle: {
      type: Type.STRING,
      description: 'Friendly kid-readable title for the math skill being practiced.',
    },
    subject: {
      type: Type.STRING,
      description: 'Subject area, typically Math.',
    },
    estimatedGradeLevel: {
      type: Type.INTEGER,
      description: 'Estimated elementary grade level from 0 (Kindergarten) to 6.',
    },
    detectedProblemSummary: {
      type: Type.STRING,
      description:
        'Brief summary of the math concept seen on the worksheet WITHOUT revealing the answer to the child homework problem.',
    },
    conceptSummary: {
      type: Type.STRING,
      description: 'One friendly 1-2 sentence explanation of the math idea for a child.',
    },
    twinProblem: {
      type: Type.OBJECT,
      description:
        'A brand-new Twin Problem using the EXACT same skill with DIFFERENT numbers so the student practices without being handed their homework answer.',
      properties: {
        question: {
          type: Type.STRING,
          description: 'The Twin Problem prompt in cheerful, clear elementary language.',
        },
        visualModelText: {
          type: Type.STRING,
          description: 'Simple text/emoji diagram (like rows of stars or fraction bars) illustrating the Twin Problem.',
        },
        choices: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Exactly 4 multiple-choice answer options, one correct and three plausible distractors.',
        },
        correctChoice: {
          type: Type.STRING,
          description: 'The exact string from choices that is the right answer to the Twin Problem.',
        },
        celebrationExplanation: {
          type: Type.STRING,
          description: 'Warm 2-sentence explanation shown after the child solves the Twin Problem.',
        },
      },
      required: ['question', 'visualModelText', 'choices', 'correctChoice', 'celebrationExplanation'],
    },
    socraticHints: {
      type: Type.ARRAY,
      description: 'Exactly 3 progressive Socratic guiding hints that lead the student to think step-by-step.',
      items: {
        type: Type.OBJECT,
        properties: {
          stepNumber: { type: Type.INTEGER },
          title: { type: Type.STRING },
          hintText: { type: Type.STRING },
          guidingQuestion: { type: Type.STRING },
        },
        required: ['stepNumber', 'title', 'hintText', 'guidingQuestion'],
      },
    },
    storyboard: {
      type: Type.ARRAY,
      description:
        'A 3-slide interactive audio chalkboard lesson teaching the underlying math concept step by step.',
      items: {
        type: Type.OBJECT,
        properties: {
          sceneNumber: { type: Type.INTEGER },
          clipKey: {
            type: Type.STRING,
            description:
              'Visual slide icon key: owl_intro_whiteboard, whiteboard_step_demo, or owl_celebrate_recap.',
          },
          flowPrompt: {
            type: Type.STRING,
            description: 'Short kid-friendly visual description of what to picture on the chalkboard.',
          },
          narration: {
            type: Type.STRING,
            description:
              'Warm, clear teacher-style spoken script (~18-28 words) written for ElevenLabs TTS. Spell out math symbols as words ("times", "divided by", "one half", "equals").',
          },
          onScreenText: {
            type: Type.STRING,
            description: 'Short bold chalkboard equation or takeaway shown on the slide (max 40 characters).',
          },
        },
        required: ['sceneNumber', 'clipKey', 'flowPrompt', 'narration', 'onScreenText'],
      },
    },
    encouragement: {
      type: Type.STRING,
      description: 'Short, warm cheer from Professor Owl tailored to the student.',
    },
  },
  required: [
    'conceptTag',
    'conceptTitle',
    'subject',
    'estimatedGradeLevel',
    'detectedProblemSummary',
    'conceptSummary',
    'twinProblem',
    'socraticHints',
    'storyboard',
    'encouragement',
  ],
};

function normalizeConceptTag(rawTag, fallbackGrade = 3) {
  const cleaned = String(rawTag || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 100);
  if (!cleaned) {
    return `grade${fallbackGrade}_math_concept`;
  }
  return cleaned;
}

/**
 * Analyze a math homework photo using Gemini 2.5 Flash Vision with strict Structured Outputs.
 * Never solves the student's actual homework problem; instead builds a Twin Problem, Socratic hints,
 * and a 3-scene Google Flow (@WhiteboardStyle & @TutorOwl) storyboard.
 */
export async function analyzeHomeworkImage({ imageBuffer, mimeType, gradeLevel = 3, studentName = 'friend' }) {
  const ai = getAiClient();
  const gradeLabel = Number(gradeLevel) === 0 ? 'Kindergarten' : `Grade ${gradeLevel}`;

  const systemInstruction = [
    'You are Professor Owl, a joyful, patient elementary school math tutor for Grades K-6.',
    'PEDAGOGICAL RULE #1: NEVER give the final numerical answer to the exact problem written in the homework image.',
    'Instead, identify the underlying math skill and create a brand-new "Twin Problem" with DIFFERENT numbers.',
    'Write 3 progressive Socratic hints that ask gentle guiding questions to help the student solve the Twin Problem and then apply the same method to their worksheet.',
    'Generate a 3-scene Google Flow storyboard where every scene references both @WhiteboardStyle and @TutorOwl.',
    'Use clear, warm, elementary-appropriate vocabulary with short sentences.',
  ].join(' ');

  const prompt = `Look at this ${gradeLabel} student's (${studentName}) math homework photo.
1. Identify the core math skill and assign a reusable canonical snake_case conceptTag (e.g., grade3_multiplication_arrays, grade2_subtraction_regrouping, grade4_area_perimeter).
2. Create an engaging Twin Problem with DIFFERENT numbers so ${studentName} can practice right away (with 4 choices).
3. Write 3 progressive Socratic hints that guide thinking without spoiling their worksheet answer.
4. Write a 3-scene Google Flow video storyboard featuring @TutorOwl and @WhiteboardStyle with narration suitable for ElevenLabs TTS.`;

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
      prompt,
    ],
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: homeworkResponseSchema,
      temperature: 0.35,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response while analyzing homework.');
  }

  const parsed = JSON.parse(rawText);
  parsed.conceptTag = normalizeConceptTag(parsed.conceptTag, gradeLevel);

  // Guarantee correctChoice appears in choices
  if (
    parsed.twinProblem &&
    Array.isArray(parsed.twinProblem.choices) &&
    !parsed.twinProblem.choices.includes(parsed.twinProblem.correctChoice)
  ) {
    parsed.twinProblem.choices[0] = parsed.twinProblem.correctChoice;
  }

  return parsed;
}
