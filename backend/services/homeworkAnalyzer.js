import { GoogleGenAI, Type } from '@google/genai';
import { validateLessonSlides } from './slideVisualValidator.js';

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

const slideVisualSchema = {
  type: Type.OBJECT,
  description:
    'Visual classroom illustration strictly synchronized with the slide narration and onScreenText. Every number, count, coin value, fraction, and itemEmoji MUST match the text 1-to-1.',
  properties: {
    type: {
      type: Type.STRING,
      description:
        'One of: multiplication_array, division_groups, fraction_bars, ten_frame, number_line, place_value, area_perimeter, balance_scale, money_coins, budget_profit',
    },
    rows: { type: Type.INTEGER, description: 'REQUIRED for multiplication_array (1 to 6)' },
    cols: { type: Type.INTEGER, description: 'REQUIRED for multiplication_array (1 to 12)' },
    highlightMode: {
      type: Type.STRING,
      description: 'For multiplication_array: rows, skip_count, or total',
    },
    total: { type: Type.INTEGER, description: 'REQUIRED for division_groups total items (divisible by groups, 2 to 48)' },
    groups: { type: Type.INTEGER, description: 'REQUIRED for division_groups equal baskets (2 to 6)' },
    groupLabel: { type: Type.STRING, description: 'For division_groups: Basket, Bag, Box, or Friend' },
    stage: { type: Type.STRING, description: 'For division_groups: pile, shared, or check' },
    filled: { type: Type.INTEGER, description: 'REQUIRED for ten_frame starting counters (0 to 10)' },
    added: { type: Type.INTEGER, description: 'REQUIRED for ten_frame partner counters added (0 to 10 - filled)' },
    secondEmoji: { type: Type.STRING, description: 'Second emoji for ten_frame added counters' },
    start: { type: Type.INTEGER, description: 'REQUIRED for number_line starting number' },
    jumps: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: 'REQUIRED for number_line jump deltas (positive or negative)' },
    min: { type: Type.INTEGER, description: 'For number_line min tick' },
    max: { type: Type.INTEGER, description: 'For number_line max tick' },
    tensA: { type: Type.INTEGER, description: 'For place_value tens of first number' },
    onesA: { type: Type.INTEGER, description: 'For place_value ones of first number' },
    tensB: { type: Type.INTEGER, description: 'For place_value tens of second number' },
    onesB: { type: Type.INTEGER, description: 'For place_value ones of second number' },
    operator: { type: Type.STRING, description: 'For place_value: + or -' },
    regroup: { type: Type.BOOLEAN, description: 'For place_value regrouping' },
    numeratorA: { type: Type.INTEGER, description: 'For fraction_bars top bar numerator' },
    denominatorA: { type: Type.INTEGER, description: 'For fraction_bars top bar denominator' },
    numeratorB: { type: Type.INTEGER, description: 'For fraction_bars bottom bar numerator' },
    denominatorB: { type: Type.INTEGER, description: 'For fraction_bars bottom bar denominator' },
    showAlignLine: { type: Type.BOOLEAN, description: 'For fraction_bars align guide' },
    width: { type: Type.INTEGER, description: 'REQUIRED for area_perimeter rectangle width (2 to 8)' },
    height: { type: Type.INTEGER, description: 'REQUIRED for area_perimeter rectangle height (2 to 5)' },
    mode: { type: Type.STRING, description: 'For area_perimeter: area or perimeter' },
    unit: { type: Type.STRING, description: 'For area_perimeter unit (m, ft, in, cm)' },
    leftExpr: { type: Type.STRING, description: 'For balance_scale left pan expression' },
    rightExpr: { type: Type.STRING, description: 'For balance_scale right pan expression' },
    action: { type: Type.STRING, description: 'For balance_scale balanced operation note' },
    coins: { type: Type.ARRAY, items: { type: Type.INTEGER }, description: 'REQUIRED for money_coins: values in cents matching narration' },
    highlightUpTo: { type: Type.INTEGER, description: 'For money_coins: count of highlighted coins' },
    items: {
      type: Type.ARRAY,
      description: 'REQUIRED for budget_profit bars',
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
    itemEmoji: { type: Type.STRING, description: 'Single kid-friendly emoji matching the object named in narration (e.g. 🧱, ⭐, 🍎, 🍪)' },
    label: { type: Type.STRING, description: 'Short caption below the diagram matching the exact numbers shown (max 55 chars)' },
  },
  required: ['type', 'label'],
};

const problemItemSchema = {
  type: Type.OBJECT,
  properties: {
    label: {
      type: Type.STRING,
      description: 'Short label like "Visual Warm-Up", "Skill Practice", or "Word Problem".',
    },
    question: {
      type: Type.STRING,
      description: 'Problem prompt in cheerful, clear elementary language using DIFFERENT numbers from the worksheet.',
    },
    visualModelText: {
      type: Type.STRING,
      description: 'Simple text/emoji diagram illustrating the problem.',
    },
    choices: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Exactly 4 multiple-choice answer options, one correct and three plausible distractors.',
    },
    correctChoice: {
      type: Type.STRING,
      description: 'The exact string from choices that is the right answer.',
    },
    celebrationExplanation: {
      type: Type.STRING,
      description: 'Warm 2-sentence explanation shown after the child solves the problem.',
    },
  },
  required: ['label', 'question', 'visualModelText', 'choices', 'correctChoice', 'celebrationExplanation'],
};

const homeworkResponseSchema = {
  type: Type.OBJECT,
  properties: {
    conceptTag: {
      type: Type.STRING,
      description:
        'Canonical snake_case concept slug including grade prefix, e.g. grade3_equivalent_fractions or grade3_division_equal_sharing',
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
    twinProblem: problemItemSchema,
    practiceProblems: {
      type: Type.ARRAY,
      description:
        'Exactly 3 progressive practice Twin Problems using DIFFERENT numbers from the homework: 1) Visual Warm-Up, 2) Skill Practice, 3) Real-World Word Problem.',
      items: problemItemSchema,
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
        'A 3-slide interactive illustrated audio chalkboard lesson teaching the underlying math concept step by step.',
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
          visual: slideVisualSchema,
        },
        required: ['sceneNumber', 'clipKey', 'flowPrompt', 'narration', 'onScreenText', 'visual'],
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
    'practiceProblems',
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

function normalizeProblemChoice(problem) {
  if (!problem || !Array.isArray(problem.choices)) return problem;
  if (!problem.choices.includes(problem.correctChoice)) {
    problem.choices[0] = problem.correctChoice;
  }
  return problem;
}

/**
 * Analyze a math homework photo using Gemini Vision with strict Structured Outputs.
 * Never solves the student's actual homework problem; instead builds a 3-slide illustrated
 * audio chalkboard lesson, 3 progressive Twin Problems (including a real-world word problem),
 * and 3 Socratic hints.
 */
export async function analyzeHomeworkImage({ imageBuffer, mimeType, gradeLevel = 3, studentName = 'friend' }) {
  const ai = getAiClient();
  const gradeLabel = Number(gradeLevel) === 0 ? 'Kindergarten' : `Grade ${gradeLevel}`;

  const systemInstruction = [
    'You are Professor Owl, a joyful, patient elementary school math tutor for Grades K-6.',
    'PEDAGOGICAL RULE #1: NEVER give the final numerical answer to the exact problem written in the homework image.',
    'Instead, identify the underlying math skill and create 3 brand-new progressive "Twin Problems" with DIFFERENT numbers (1 Visual Warm-Up, 1 Skill Practice, and 1 Real-World Word Problem).',
    'Write 3 progressive Socratic hints that ask gentle guiding questions without spoiling their worksheet answer.',
    'Generate a 3-slide illustrated audio chalkboard lesson where every slide includes a concrete `visual` diagram specification (using small friendly example numbers different from the worksheet) and natural spoken narration for ElevenLabs TTS.',
    'STRICT ILLUSTRATION ACCURACY RULE: Every number, count, coin, fraction, and itemEmoji in storyboard[].visual MUST EXACTLY match onScreenText, narration, and visual.label (never omit rows/cols/total/groups/coins/itemEmoji!).',
    'Use clear, warm, elementary-appropriate vocabulary with short sentences.',
  ].join(' ');

  const prompt = `Look at this ${gradeLabel} student's (${studentName}) math homework photo.
1. Identify the core math skill and assign a reusable canonical snake_case conceptTag (e.g., grade3_multiplication_arrays, grade3_division_equal_sharing, grade2_subtraction_regrouping).
2. Create 3 engaging progressive Twin Problems in practiceProblems (1 Visual Warm-Up, 1 Skill Practice, 1 Real-World Word Problem) using DIFFERENT numbers from the photo, and copy problem #1 into twinProblem.
3. Write 3 progressive Socratic hints that guide thinking without spoiling their worksheet answer.
4. Write a 3-slide illustrated audio chalkboard lesson in storyboard with natural spoken narration AND matching structured visual diagrams.`;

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

  const parsed = validateLessonSlides(JSON.parse(rawText));
  parsed.conceptTag = normalizeConceptTag(parsed.conceptTag, gradeLevel);

  parsed.twinProblem = normalizeProblemChoice(parsed.twinProblem);
  if (Array.isArray(parsed.practiceProblems) && parsed.practiceProblems.length > 0) {
    parsed.practiceProblems = parsed.practiceProblems.map(normalizeProblemChoice);
    if (!parsed.twinProblem) {
      parsed.twinProblem = parsed.practiceProblems[0];
    }
  } else if (parsed.twinProblem) {
    parsed.practiceProblems = [parsed.twinProblem];
  }

  return parsed;
}
