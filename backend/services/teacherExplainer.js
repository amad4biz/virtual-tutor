import { GoogleGenAI, Type } from '@google/genai';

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

const teacherLessonSchema = {
  type: Type.OBJECT,
  properties: {
    lessonTitle: {
      type: Type.STRING,
      description: 'Short, friendly mini-lesson title (max 60 characters).',
    },
    teacherVoiceScript: {
      type: Type.STRING,
      description:
        'Warm, patient spoken mini-lesson (55 to 90 words) written strictly for voice playback like an elementary teacher talking clearly to a child. Spell out math symbols as words ("times", "divided by", "one half", "equals") and avoid markdown or parentheses.',
    },
    everydayAnalogy: {
      type: Type.STRING,
      description: 'One fun, concrete kid-friendly real-life example (e.g., pizza slices, toy blocks, stepping stones) with emoji.',
    },
    visualSteps: {
      type: Type.ARRAY,
      description: 'Exactly 3 simple, numbered visual steps the student can glance at while listening.',
      items: {
        type: Type.OBJECT,
        properties: {
          stepNumber: { type: Type.INTEGER },
          heading: { type: Type.STRING },
          detail: { type: Type.STRING },
        },
        required: ['stepNumber', 'heading', 'detail'],
      },
    },
    readyCheckLine: {
      type: Type.STRING,
      description: 'Short encouraging send-off telling the child they are ready to try.',
    },
  },
  required: ['lessonTitle', 'teacherVoiceScript', 'everydayAnalogy', 'visualSteps', 'readyCheckLine'],
};

function buildFallbackLesson({ mode, studentName, topicTitle, simpler }) {
  if (mode === 'reading_warmup') {
    return {
      lessonTitle: `Story Warm-Up: ${topicTitle || 'Reading Together'}`,
      teacherVoiceScript: `Hi ${studentName}! Before you read out loud, let us take a calm breath together. Reading is not a race! When you spot a long word, break it into tiny chunks, sound out each piece slowly, and listen to how the sentence makes sense. You can also tap any tricky word on the page to hear me say it first. Whenever you feel ready, tap I am ready to try!`,
      everydayAnalogy: '🪜 Think of a long word like climbing stairs—take one small syllable step at a time!',
      visualSteps: [
        { stepNumber: 1, heading: 'Take a Calm Breath', detail: 'Read at a smooth, comfortable pace—there is no rush.' },
        { stepNumber: 2, heading: 'Chunk Long Words', detail: 'Split bigger words into smaller sound pieces (like lan - tern).' },
        { stepNumber: 3, heading: 'Tap Any Tricky Word', detail: 'Tap a word anytime to hear Professor Owl pronounce and explain it.' },
      ],
      readyCheckLine: `You have got this, ${studentName}! Tap "I’m Ready to Try" whenever you want.`,
    };
  }

  if (mode === 'quest_spelling') {
    return {
      lessonTitle: simpler ? 'Super-Simple Sound-It-Out Trick' : 'How to Crack Any Spelling Word',
      teacherVoiceScript: `Hi ${studentName}! Let us practice how great spellers think before they tap a single letter. First, listen closely to the word and say it slowly out loud like a turtle. Listen for the starting sound, the middle vowel sound, and the ending sound. Then match each sound to the letters you know. Give it a try—every try helps your brain grow stronger!`,
      everydayAnalogy: '🐢 Stretch the word slowly like a turtle walking across the grass so you can hear every single sound!',
      visualSteps: [
        { stepNumber: 1, heading: 'Say It Slowly', detail: 'Repeat the word out loud slowly after Professor Owl.' },
        { stepNumber: 2, heading: 'Listen for Beginning, Middle & End', detail: 'Break the word into sounds from start to finish.' },
        { stepNumber: 3, heading: 'Check Your Phonics Clue', detail: 'Look at the yellow phonics hint to spot silent letters or vowel teams.' },
      ],
      readyCheckLine: `Ready to spell like a champion, ${studentName}? Let’s go!`,
    };
  }

  return {
    lessonTitle: simpler ? `Easy Guide: ${topicTitle || 'Math Step by Step'}` : `How ${topicTitle || 'This Math Skill'} Works`,
    teacherVoiceScript: `Hi ${studentName}! Do not worry if this looks tricky at first—let us break it down together like we are at the classroom whiteboard. First, picture the numbers as real things you can count, like apples, pizza slices, or neat rows of stars. Next, work one tiny step at a time using our Math Toolbox below. Finally, check if your answer makes sense with your picture. You are ready to give it a try!`,
    everydayAnalogy: '🧱 Picture math numbers like colorful building blocks you can group, line up, and count with your eyes!',
    visualSteps: [
      { stepNumber: 1, heading: 'Picture the Problem', detail: 'Imagine real objects—stars, blocks, or pizza slices—representing the numbers.' },
      { stepNumber: 2, heading: 'Use Equal Steps', detail: 'Count, skip-count, or compare one small step at a time.' },
      { stepNumber: 3, heading: 'Double-Check Your Picture', detail: 'Ask yourself: does my answer match what I pictured?' },
    ],
    readyCheckLine: `Take your time, ${studentName}—you are ready to try!`,
  };
}

/**
 * Generates a warm, teacher-like spoken mini-lesson before a student tackles a hard task.
 * Never reveals the exact answer to the student's current problem or spelling word.
 */
export async function generateTeacherMiniLesson({
  mode = 'math_concept',
  studentName = 'friend',
  gradeLevel = 3,
  topicTitle = '',
  contextText = '',
  simpler = false,
}) {
  const safeGrade = Math.max(0, Math.min(6, Number(gradeLevel ?? 3)));
  const effectiveGrade = simpler ? Math.max(0, safeGrade - 1) : safeGrade;
  const gradeLabel = effectiveGrade === 0 ? 'Kindergarten' : `Grade ${effectiveGrade}`;

  const ai = getOptionalAiClient();
  if (!ai) {
    return {
      ...buildFallbackLesson({ mode, studentName, topicTitle, simpler }),
      simpler,
      source: 'fallback',
    };
  }

  const modeInstructions = {
    math_concept: [
      `Teach the math concept "${topicTitle}" before ${studentName} tries the Twin Problem.`,
      'Use a brand-new, concrete everyday example with DIFFERENT smaller numbers (like pizza slices, apples, or toy cars).',
      'CRITICAL: NEVER state or solve the exact numbers from contextText.',
    ].join(' '),
    reading_warmup: [
      `Warm up ${studentName} BEFORE reading the story "${topicTitle}" aloud.`,
      'Pick 2 or 3 of the trickiest words in contextText, gently model how to break each word into easy spoken sound chunks (e.g., "lan... tern"), and share 1 encouraging reading tip.',
    ].join(' '),
    quest_math: [
      `Explain the step-by-step mental math strategy for a problem like "${contextText}" BEFORE ${studentName} chooses an answer.`,
      'Demonstrate the strategy on a DIFFERENT easy example with different numbers so you NEVER give away the answer to their actual question!',
    ].join(' '),
    quest_spelling: [
      `Coach ${studentName} on the phonics/spelling pattern in "${contextText}" BEFORE they spell their target word.`,
      'CRITICAL: NEVER spell out the target word! Teach the rule using a DIFFERENT friendly rhyming or similar helper word.',
    ].join(' '),
  };

  const systemInstruction = [
    'You are Professor Owl, a patient, warm, beloved elementary school classroom teacher.',
    'Explain clearly out loud to a child BEFORE they attempt a task that feels hard.',
    'SPEECH RULES: Write teacherVoiceScript to sound natural when read aloud by ElevenLabs TTS.',
    'Spell out all math symbols in words ("three times four", "one half", "plus", "minus", "equals") and write no asterisks, slashes, or markdown in teacherVoiceScript.',
    'Use short, reassuring sentences with gentle pauses.',
    simpler
      ? 'The child asked for an EVEN SIMPLER explanation: use extra-simple everyday words, a super-concrete hands-on analogy (fingers, snacks, toys), and smaller numbers.'
      : `Tailor your explanation clearly for a ${gradeLabel} learner.`,
  ].join(' ');

  const prompt = `Student: ${studentName} (explain at ${gradeLabel} level${simpler ? ' — EXTRA SIMPLE MODE' : ''})
Mode: ${mode}
Topic: ${topicTitle || 'Learning Practice'}
Context (for teaching the strategy—do NOT spoil the exact answer!):
"""
${String(contextText || '').slice(0, 900)}
"""

${modeInstructions[mode] || modeInstructions.math_concept}
Return a joyful teacher mini-lesson with lessonTitle, teacherVoiceScript (55-90 words), everydayAnalogy, 3 visualSteps, and readyCheckLine.`;

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: teacherLessonSchema,
        temperature: simpler ? 0.35 : 0.45,
      },
    });

    const parsed = JSON.parse(response.text);
    return {
      ...parsed,
      simpler,
      source: 'gemini',
    };
  } catch (err) {
    console.warn('⚠️  Falling back to built-in teacher mini-lesson:', err.message);
    return {
      ...buildFallbackLesson({ mode, studentName, topicTitle, simpler }),
      simpler,
      source: 'fallback',
    };
  }
}
