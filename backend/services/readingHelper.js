import { GoogleGenAI, Type } from '@google/genai';
import pool from '../config/mysql.js';
import { CURATED_STORIES } from '../database/seedContent.js';
import {
  getCachedAiResponse,
  hashCacheKey,
  logAiUsage,
  parseGeminiJson,
  setCachedAiResponse,
} from './aiCache.js';

const CURATED_QUIZZES_BY_TITLE = new Map(
  CURATED_STORIES.map((s) => [s.title.trim().toLowerCase(), s.questions])
);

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

const BUILTIN_KID_DICTIONARY = {
  lantern: {
    syllables: 'lan-tern',
    partOfSpeech: 'noun',
    kidDefinition: 'A lamp with a clear case that you can carry or hang outside to glow in the dark.',
    exampleSentence: 'We hung a warm paper lantern on the porch.',
    funEmoji: '🏮',
  },
  maple: {
    syllables: 'ma-ple',
    partOfSpeech: 'noun',
    kidDefinition: 'A tall tree with star-shaped leaves that turn red and gold in autumn—and gives us maple syrup!',
    exampleSentence: 'Red leaves floated down from the tall maple tree.',
    funEmoji: '🍁',
  },
  fireflies: {
    syllables: 'fire-flies',
    partOfSpeech: 'noun',
    kidDefinition: 'Small night-time beetles whose tails blink with a gentle yellow-green light.',
    exampleSentence: 'Fireflies flickered like tiny stars across the garden.',
    funEmoji: '✨',
  },
  breeze: {
    syllables: 'breeze',
    partOfSpeech: 'noun',
    kidDefinition: 'A light, gentle wind that feels cool on your face.',
    exampleSentence: 'A cool breeze lifted our kite high in the sky.',
    funEmoji: '🌬️',
  },
  retreat: {
    syllables: 're-treat',
    partOfSpeech: 'verb',
    kidDefinition: 'To pull back or move away slowly.',
    exampleSentence: 'The ocean waves retreat down the beach at low tide.',
    funEmoji: '🌊',
  },
  scuttle: {
    syllables: 'scut-tle',
    partOfSpeech: 'verb',
    kidDefinition: 'To run quickly with tiny, hurried steps—just like a crab!',
    exampleSentence: 'Hermit crabs scuttle across the wet sand.',
    funEmoji: '🦀',
  },
  telescope: {
    syllables: 'tel-e-scope',
    partOfSpeech: 'noun',
    kidDefinition: 'A tube with special lenses that makes faraway stars and planets look close up.',
    exampleSentence: 'Elena peered through the brass telescope to see Saturn.',
    funEmoji: '🔭',
  },
  shimmered: {
    syllables: 'shim-mered',
    partOfSpeech: 'verb',
    kidDefinition: 'Shone with a soft, twinkling, sparkling light.',
    exampleSentence: 'Moonlight shimmered across the calm lake.',
    funEmoji: '💫',
  },
  prairie: {
    syllables: 'prai-rie',
    partOfSpeech: 'noun',
    kidDefinition: 'A wide, flat area of open grassland with very few trees.',
    exampleSentence: 'Tall golden grass waved across the open prairie.',
    funEmoji: '🌾',
  },
  turbines: {
    syllables: 'tur-bines',
    partOfSpeech: 'noun',
    kidDefinition: 'Tall spinning machines whose blades turn moving wind or water into electricity.',
    exampleSentence: 'White wind turbines spun steadily on the hill.',
    funEmoji: '🌬️',
  },
  horizon: {
    syllables: 'ho-ri-zon',
    partOfSpeech: 'noun',
    kidDefinition: 'The faraway line where the earth or ocean appears to meet the sky.',
    exampleSentence: 'The sunset painted the horizon bright orange.',
    funEmoji: '🌅',
  },
  branch: {
    syllables: 'branch',
    partOfSpeech: 'noun',
    kidDefinition: 'An arm-like wooden part growing out from the trunk of a tree.',
    exampleSentence: 'An owl perched quietly on a sturdy branch.',
    funEmoji: '🌿',
  },
  shiny: {
    syllables: 'shi-ny',
    partOfSpeech: 'adjective',
    kidDefinition: 'Bright and glowing because it reflects light.',
    exampleSentence: 'He found a shiny gold coin in the sand.',
    funEmoji: '🌟',
  },
  velvet: {
    syllables: 'vel-vet',
    partOfSpeech: 'noun',
    kidDefinition: 'A super-soft, smooth fabric—often used to describe a dark, rich night sky.',
    exampleSentence: 'Stars sparkled across the velvet sky.',
    funEmoji: '🌌',
  },
};

const STARTER_COMPREHENSION_QUIZZES = {
  'Pip the Sunny Pup': [
    {
      question: 'What kind of animal is Pip?',
      choices: ['A little brown pup', 'A green frog', 'A sleepy owl', 'A striped cat'],
      correctChoice: 'A little brown pup',
      explanation: 'Right! The very first sentence tells us Pip is a little brown pup.',
    },
    {
      question: 'What does Pip like to do in the soft mud?',
      choices: ['Dig', 'Swim', 'Fly a kite', 'Take a nap'],
      correctChoice: 'Dig',
      explanation: 'Great listening! Pip can run in the sun and dig in the soft mud.',
    },
  ],
  'The Green Frog at the Pond': [
    {
      question: 'Where was the green frog sitting before he jumped?',
      choices: ['On a flat log', 'In a maple tree', 'On a windy hill', 'Inside a shell'],
      correctChoice: 'On a flat log',
      explanation: 'Spot on! The frog sat on a flat log by the pond.',
    },
    {
      question: 'Why did the frog jump into the cool water?',
      choices: ['To catch a shiny bug', 'To chase a kite', 'To find a lantern', 'To hide from rain'],
      correctChoice: 'To catch a shiny bug',
      explanation: 'Awesome reading! He splashed into the pond to catch a shiny bug.',
    },
  ],
  'The Striped Kite on Windy Hill': [
    {
      question: 'Who ran up the grassy hill together?',
      choices: ['Sam and Nia', 'Maya and Elena', 'Pip and Sam', 'Leo and Maya'],
      correctChoice: 'Sam and Nia',
      explanation: 'Correct! Sam and Nia ran up the hill with their striped kite.',
    },
    {
      question: 'What lifted the kite’s long tail above the pine trees?',
      choices: ['A gentle breeze', 'A giant bird', 'A long ladder', 'A wind turbine'],
      correctChoice: 'A gentle breeze',
      explanation: 'Nice detail! A gentle breeze lifted the kite high above the pine trees.',
    },
  ],
  'The Lantern in the Maple Tree': [
    {
      question: 'Where did Maya hang the bright paper lantern?',
      choices: [
        'On the tall maple branch',
        'Inside the kitchen window',
        'On a rocky tide pool',
        'On the roof telescope',
      ],
      correctChoice: 'On the tall maple branch',
      explanation: 'You noticed that detail! Maya hung it on the tall maple branch near the garden gate.',
    },
    {
      question: 'What danced around the golden glow when evening arrived?',
      choices: ['Fireflies', 'Butterflies', 'Hermit crabs', 'Pine cones'],
      correctChoice: 'Fireflies',
      explanation: 'Wonderful comprehension! Fireflies danced around the warm golden glow.',
    },
  ],
  'Secret Life in the Tide Pool': [
    {
      question: 'When do the rocky tide pools reveal their tiny worlds?',
      choices: ['At low tide when waves retreat', 'During a winter snowstorm', 'Only at midnight', 'On top of a prairie'],
      correctChoice: 'At low tide when waves retreat',
      explanation: 'Great science reading! Low tide lets the rocky pools appear.',
    },
    {
      question: 'Which two sea creatures are described in the tide pool?',
      choices: [
        'Sea stars and hermit crabs',
        'Whales and dolphins',
        'Frogs and fireflies',
        'Owls and puppies',
      ],
      correctChoice: 'Sea stars and hermit crabs',
      explanation: 'Spot on! Orange sea stars cling to stones while hermit crabs scuttle under seaweed.',
    },
  ],
  'Stargazing Through the Brass Telescope': [
    {
      question: 'Which planet floated into crisp focus for Elena?',
      choices: ['Saturn', 'Mars', 'Mercury', 'Neptune'],
      correctChoice: 'Saturn',
      explanation: 'Awesome! Elena adjusted the brass lens until Saturn floated into focus.',
    },
    {
      question: 'What did Saturn’s icy rings shimmer like?',
      choices: ['Silver dust', 'Paper lanterns', 'Golden maple leaves', 'Ocean foam'],
      correctChoice: 'Silver dust',
      explanation: 'Lovely imagery! The passage compares the icy rings to silver dust.',
    },
  ],
  'Harvesting the Prairie Wind': [
    {
      question: 'What do the sleek white wind turbines transform into clean electricity?',
      choices: ['Invisible air currents', 'Ocean tide pools', 'Maple tree branches', 'Brass lenses'],
      correctChoice: 'Invisible air currents',
      explanation: 'Exact match! Each sweeping rotation turns invisible air currents into electricity.',
    },
    {
      question: 'Where are the wind turbines located in this passage?',
      choices: ['Across the open prairie', 'Inside a rocky cave', 'By a small frog pond', 'In a garden gate'],
      correctChoice: 'Across the open prairie',
      explanation: 'Great attention to setting! They stand across the open prairie.',
    },
  ],
};

function roughSyllables(word) {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (clean.length <= 4) return clean;
  const parts = clean.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy](?![aeiouy]))?/g);
  return parts && parts.length > 1 ? parts.join('-') : clean;
}

function gradeBandFor(gradeLevel) {
  const g = Math.max(0, Math.min(6, Number(gradeLevel ?? 3)));
  if (g <= 1) return 'k1';
  if (g <= 3) return 'g23';
  return 'g46';
}

/**
 * Kid-friendly word definition with instant built-in lookup + persistent MySQL cache + Gemini fallback.
 */
export async function defineWordForChild({
  word,
  contextSentence = '',
  gradeLevel = 3,
  parentId = null,
  studentId = null,
}) {
  const cleanWord = String(word || '')
    .trim()
    .replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, '');
  const lower = cleanWord.toLowerCase();

  if (!lower) {
    const err = new Error('Please tap a valid word to define.');
    err.statusCode = 400;
    throw err;
  }

  if (BUILTIN_KID_DICTIONARY[lower]) {
    return {
      word: cleanWord,
      ...BUILTIN_KID_DICTIONARY[lower],
      source: 'built-in',
    };
  }

  const band = gradeBandFor(gradeLevel);
  const cacheKey = hashCacheKey('word_def_v1', lower, band);
  const cached = await getCachedAiResponse(cacheKey);
  if (cached) {
    logAiUsage({ feature: 'define_word', model: 'cache', cacheHit: true, parentId, studentId });
    return { word: cleanWord, ...cached, source: 'cache' };
  }

  const ai = getOptionalAiClient();
  if (ai) {
    try {
      const gradeLabel = Number(gradeLevel) === 0 ? 'Kindergarten' : `Grade ${gradeLevel}`;
      const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      const response = await ai.models.generateContent({
        model,
        contents: `Define "${cleanWord}" for a ${gradeLabel} student. Context: "${String(contextSentence || '').slice(0, 180)}".`,
        config: {
          systemInstruction:
            'You are Tutor Balal, a K-6 reading tutor. Give a short, kid-friendly 1-sentence definition.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              syllables: { type: Type.STRING },
              partOfSpeech: { type: Type.STRING },
              kidDefinition: { type: Type.STRING },
              exampleSentence: { type: Type.STRING },
              funEmoji: { type: Type.STRING },
            },
            required: ['syllables', 'partOfSpeech', 'kidDefinition', 'exampleSentence', 'funEmoji'],
          },
          temperature: 0.25,
          maxOutputTokens: 500,
        },
      });
      logAiUsage({
        feature: 'define_word',
        model,
        usageMetadata: response.usageMetadata,
        cacheHit: false,
        parentId,
        studentId,
      });
      const parsed = parseGeminiJson(response.text);
      await setCachedAiResponse(cacheKey, 'define_word', parsed);
      return { word: cleanWord, ...parsed, source: 'gemini' };
    } catch {
      // Fall through to clean phonics fallback
    }
  }

  return {
    word: cleanWord,
    syllables: roughSyllables(lower),
    partOfSpeech: 'story word',
    kidDefinition: `Sound out "${cleanWord}" slowly piece by piece (${roughSyllables(lower)}) and look at the nearby words in the story for clues!`,
    exampleSentence: contextSentence || `Try reading "${cleanWord}" aloud two times with expression.`,
    funEmoji: '🦉',
    source: 'phonics-helper',
  };
}

/**
 * Generates 4 kid-friendly reading comprehension questions for a passage.
 * Checks MySQL reading_passages first (if 4+ questions stored), then curated K-6 story quizzes,
 * then persistent AI cache, and finally Gemini 3.5 Flash Lite for scanned book pages / fresh quizzes.
 */
export async function generateComprehensionQuiz({
  passageTitle = '',
  passageText = '',
  gradeLevel = 3,
  fresh = false,
  parentId = null,
  studentId = null,
}) {
  const quizCacheKey = hashCacheKey(
    'comp_quiz_v2_4q',
    Number(gradeLevel ?? 3),
    String(passageTitle || '').trim().toLowerCase(),
    String(passageText || '').trim().slice(0, 600)
  );

  if (!fresh) {
    try {
      const [rows] = await pool.query(
        'SELECT comprehension_json FROM reading_passages WHERE title = ? AND comprehension_json IS NOT NULL LIMIT 1',
        [passageTitle]
      );
      if (rows.length > 0 && rows[0].comprehension_json) {
        const stored =
          typeof rows[0].comprehension_json === 'string'
            ? JSON.parse(rows[0].comprehension_json)
            : rows[0].comprehension_json;
        if (Array.isArray(stored) && stored.length >= 4) {
          return {
            passageTitle,
            questions: stored.slice(0, 4),
            source: 'database',
          };
        }
      }
    } catch {
      // Fall through to in-memory curated map or cache
    }

    const curatedByTitle = CURATED_QUIZZES_BY_TITLE.get(String(passageTitle || '').trim().toLowerCase());
    if (curatedByTitle && curatedByTitle.length >= 4) {
      return {
        passageTitle,
        questions: curatedByTitle.slice(0, 4),
        source: 'curated',
      };
    }

    if (STARTER_COMPREHENSION_QUIZZES[passageTitle]) {
      return {
        passageTitle,
        questions: STARTER_COMPREHENSION_QUIZZES[passageTitle],
        source: 'curated',
      };
    }

    const cachedQuiz = await getCachedAiResponse(quizCacheKey);
    if (cachedQuiz && Array.isArray(cachedQuiz.questions) && cachedQuiz.questions.length >= 4) {
      logAiUsage({ feature: 'comprehension_quiz', model: 'cache', cacheHit: true, parentId, studentId });
      return {
        passageTitle,
        questions: cachedQuiz.questions.slice(0, 4),
        source: 'cache',
      };
    }
  }

  const ai = getOptionalAiClient();
  if (ai && passageText.trim().length >= 20) {
    try {
      const gradeLabel = Number(gradeLevel) === 0 ? 'Kindergarten' : `Grade ${gradeLevel}`;
      const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
      const response = await ai.models.generateContent({
        model,
        contents: `Create 4 ${fresh ? 'brand-new different-angle' : 'fun'} reading comprehension MCQs for a ${gradeLabel} student based ONLY on "${passageTitle}":\n"""\n${passageText.slice(0, 900)}\n"""`,
        config: {
          systemInstruction:
            'You are Tutor Balal, a K-6 reading teacher. Write exactly 4 short MCQs with 4 clear choices each.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    choices: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctChoice: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['question', 'choices', 'correctChoice', 'explanation'],
                },
              },
            },
            required: ['questions'],
          },
          temperature: fresh ? 0.75 : 0.3,
          maxOutputTokens: 1400,
        },
      });
      logAiUsage({
        feature: 'comprehension_quiz',
        model,
        usageMetadata: response.usageMetadata,
        cacheHit: false,
        parentId,
        studentId,
      });
      const parsed = parseGeminiJson(response.text);
      if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
        const sliced = parsed.questions.slice(0, 4);
        for (const q of sliced) {
          if (Array.isArray(q.choices) && !q.choices.includes(q.correctChoice)) {
            q.choices[0] = q.correctChoice;
          }
        }
        if (!fresh) {
          await setCachedAiResponse(quizCacheKey, 'comprehension_quiz', { questions: sliced });
        }
        return {
          passageTitle,
          questions: sliced,
          source: 'gemini',
        };
      }
    } catch {
      // Fall through to clean generic reflection quiz
    }
  }

  return {
    passageTitle,
    questions: [
      {
        question: 'What is the best clue for understanding a brand-new word on a book page?',
        choices: [
          'Read the whole sentence around it and sound out the syllables',
          'Skip the entire page',
          'Close the book right away',
          'Guess a random word without looking',
        ],
        correctChoice: 'Read the whole sentence around it and sound out the syllables',
        explanation: 'Smart reader move! Context clues + phonics syllables unlock almost any new word.',
      },
      {
        question: 'After finishing a page, how can you check that you understood the story?',
        choices: [
          'Retell what happened in your own words',
          'Read backwards from the last word',
          'Count how many commas are on the page',
          'Whisper as fast as possible',
        ],
        correctChoice: 'Retell what happened in your own words',
        explanation: 'Yes! Retelling the main idea in your own words builds strong reading comprehension.',
      },
      {
        question: 'What should you do when you notice a punctuation mark like a period or question mark while reading aloud?',
        choices: [
          'Pause smoothly and let your voice match the sentence',
          'Speed up without taking a breath',
          'Skip the next two sentences',
          'Stop reading the story forever',
        ],
        correctChoice: 'Pause smoothly and let your voice match the sentence',
        explanation: 'Awesome fluency! Pausing at punctuation makes your read-aloud clear and expressive.',
      },
      {
        question: 'Why does rereading a tricky sentence slowly help strong readers?',
        choices: [
          'It helps your brain catch important details and new vocabulary',
          'It makes the story disappear',
          'It erases the words on the page',
          'It skips the main idea',
        ],
        correctChoice: 'It helps your brain catch important details and new vocabulary',
        explanation: 'Great habit! Even expert readers slow down and reread tricky parts to understand deeply.',
      },
    ],
    source: 'fallback',
  };
}

const GRADE_WORD_TARGETS = {
  0: '25 to 38 words using very short, simple decodable sentences',
  1: '38 to 55 words using friendly Grade 1 sentences',
  2: '50 to 72 words using clear Grade 2 sentences',
  3: '65 to 90 words using engaging Grade 3 vocabulary',
  4: '100 to 130 words (6-8 sentences) with vivid Grade 4 details',
  5: '120 to 155 words (7-9 sentences) with rich Grade 5 vocabulary',
  6: '140 to 175 words (8-11 sentences) with thoughtful Grade 6 vocabulary',
};

/**
 * Generates a brand-new, age-safe, grade-calibrated reading passage + 2 comprehension questions
 * using Gemini 3.5 Flash Lite, optionally weaving in the child's active phonics focus.
 */
export async function generateGradeStory({
  topic = 'Adventure',
  gradeLevel = 3,
  studentName = 'friend',
  focusPhonicsRule = null,
  parentId = null,
  studentId = null,
}) {
  const ai = getOptionalAiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is required to create custom AI stories.');
    err.statusCode = 503;
    throw err;
  }

  const safeGrade = Math.max(0, Math.min(6, Number(gradeLevel ?? 3)));
  const gradeLabel = safeGrade === 0 ? 'Kindergarten' : `Grade ${safeGrade}`;
  const lengthGuide = GRADE_WORD_TARGETS[safeGrade] || GRADE_WORD_TARGETS[3];
  const phonicsNote = focusPhonicsRule
    ? `Naturally include 2 or 3 words practicing "${focusPhonicsRule}".`
    : 'Use cheerful elementary vocabulary.';

  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const response = await ai.models.generateContent({
    model,
    contents: `Write a cheerful kid-safe short story about "${topic}" for ${studentName} (${gradeLabel}).
Length: ${lengthGuide}. ${phonicsNote}
Include 4 MCQs (4 choices each) grounded in the story.`,
    config: {
      systemInstruction:
        'You are Tutor Balal, a K-6 children’s author. Write warm, 100% kid-safe stories calibrated strictly to the requested grade.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          theme: { type: Type.STRING },
          passageText: { type: Type.STRING },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                choices: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctChoice: { type: Type.STRING },
                explanation: { type: Type.STRING },
              },
              required: ['question', 'choices', 'correctChoice', 'explanation'],
            },
          },
        },
        required: ['title', 'theme', 'passageText', 'questions'],
      },
      temperature: 0.75,
      maxOutputTokens: 1800,
    },
  });

  logAiUsage({
    feature: 'generate_story',
    model,
    usageMetadata: response.usageMetadata,
    cacheHit: false,
    parentId,
    studentId,
  });

  const parsed = parseGeminiJson(response.text);
  const questions = Array.isArray(parsed.questions) ? parsed.questions.slice(0, 4) : [];
  for (const q of questions) {
    if (Array.isArray(q.choices) && !q.choices.includes(q.correctChoice)) {
      q.choices[0] = q.correctChoice;
    }
  }

  return {
    title: String(parsed.title || `${topic} Adventure`).slice(0, 180),
    theme: String(parsed.theme || topic).slice(0, 60),
    passageText: String(parsed.passageText || '').trim(),
    questions,
  };
}
