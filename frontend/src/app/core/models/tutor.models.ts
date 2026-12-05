export interface ParentAccount {
  id: number;
  email: string;
  name: string;
  createdAt?: string;
}

export interface AuthResponse {
  token: string;
  parent: ParentAccount;
  students: StudentProfile[];
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  pinCode: string;
  firstChild?: {
    name: string;
    gradeLevel: number;
    avatarEmoji: string;
    avatarColor: string;
  };
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface StudentProfile {
  id: number;
  parentId?: number;
  name: string;
  gradeLevel: number; // 0 = Kindergarten, 1..6 = Grades 1-6
  avatarEmoji: string;
  avatarColor: string;
  starsTotal: number;
  starsBalance?: number;
  equippedOwlItem?: string;
  currentStreakDays: number;
  lastActiveDate?: string | null;
  createdAt?: string;
}

export interface BadgeSummary {
  badgeKey: string;
  title: string;
  iconEmoji: string;
  description: string;
  goalHint?: string;
  earned?: boolean;
  earnedAt?: string | null;
}

export interface ShopItem {
  itemKey: string;
  category: 'owl_accessory' | 'avatar';
  name: string;
  emoji: string;
  description: string;
  costStars: number;
  unlocked: boolean;
  equipped: boolean;
  unlockedAt?: string | null;
}

export interface RewardsSummaryResponse {
  student: StudentProfile;
  shopItems: ShopItem[];
  badges: BadgeSummary[];
  unlockedItem?: ShopItem;
}

export interface MathFluencyQuestion {
  id: string;
  prompt: string;
  visualHint: string;
  choices: string[];
  correctAnswer: string;
  explanation: string;
}

export interface SpellingBeeQuestion {
  id: string;
  word: string;
  sentence: string;
  hint: string;
  fromPhonicsGap: boolean;
  scrambledLetters: string[];
}

export interface QuestGenerateResponse {
  questType: 'math_fluency' | 'spelling_bee';
  title: string;
  gradeLevel: number;
  studentId: number;
  questions: Array<MathFluencyQuestion | SpellingBeeQuestion>;
}

export interface QuestCompleteResponse {
  questRunId: number;
  questType: 'math_fluency' | 'spelling_bee';
  scoreCorrect: number;
  totalQuestions: number;
  starsEarned: number;
  student: StudentProfile | null;
  newlyUnlockedBadges: BadgeSummary[];
}

export interface WordDefinitionResult {
  word: string;
  syllables: string;
  partOfSpeech: string;
  kidDefinition: string;
  exampleSentence: string;
  funEmoji: string;
  source: string;
}

export interface ComprehensionQuestion {
  question: string;
  choices: string[];
  correctChoice: string;
  explanation: string;
}

export interface ComprehensionQuizResponse {
  passageTitle: string;
  questions: ComprehensionQuestion[];
  source: string;
}

export interface ComprehensionCompleteResponse {
  starsEarned: number;
  student: StudentProfile | null;
  newlyUnlockedBadges: BadgeSummary[];
}

export interface CreateStudentPayload {
  name: string;
  gradeLevel: number;
  avatarEmoji: string;
  avatarColor: string;
}

export interface TwinProblem {
  question: string;
  visualModelText: string;
  choices: string[];
  correctChoice: string;
  celebrationExplanation: string;
}

export interface SocraticHint {
  stepNumber: number;
  title: string;
  hintText: string;
  guidingQuestion: string;
}

export interface FlowStoryboardScene {
  sceneNumber: number;
  clipKey: string;
  flowPrompt: string;
  narration: string;
  onScreenText: string;
}

export type VideoStatus = 'ready' | 'queued' | 'processing' | 'failed';

export interface HomeworkAnalysisResponse {
  sessionId: number;
  studentId: number;
  conceptTag: string;
  conceptTitle: string;
  subject: string;
  gradeLevel: number;
  detectedProblemSummary: string;
  conceptSummary: string;
  twinProblem: TwinProblem;
  socraticHints: SocraticHint[];
  encouragement: string;
  videoStatus: VideoStatus;
  videoUrl: string | null;
  storyboard: FlowStoryboardScene[];
}

export interface ConceptVideoResponse {
  conceptTag: string;
  title: string;
  gradeLevel: number;
  summary: string | null;
  videoStatus: VideoStatus;
  videoUrl: string | null;
  fileExists: boolean;
  durationSeconds: number | null;
  storyboard: FlowStoryboardScene[];
  lastError: string | null;
  updatedAt: string;
}

export interface ConceptSummaryItem {
  conceptTag: string;
  title: string;
  gradeLevel: number;
  subject: string;
  summary: string | null;
  videoStatus: VideoStatus;
  videoUrl: string | null;
  durationSeconds: number | null;
  updatedAt: string;
}

export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

export interface ReadingPassage {
  id: string;
  gradeLevel: number;
  theme?: string;
  title: string;
  text: string;
  isCustomAi?: boolean;
}

export interface GeneratedStoryResponse {
  passage: ReadingPassage;
  focusPhonicsRule: string | null;
}

export type TeacherExplainMode =
  | 'math_concept'
  | 'reading_warmup'
  | 'quest_math'
  | 'quest_spelling';

export interface TeacherMiniLessonRequest {
  studentId: number;
  mode: TeacherExplainMode;
  topicTitle: string;
  contextText: string;
  gradeLevel?: number;
  simpler?: boolean;
}

export interface TeacherMiniLessonStep {
  stepNumber: number;
  heading: string;
  detail: string;
}

export interface TeacherMiniLesson {
  lessonTitle: string;
  teacherVoiceScript: string;
  everydayAnalogy: string;
  visualSteps: TeacherMiniLessonStep[];
  readyCheckLine: string;
  simpler: boolean;
  source: string;
}

export type ChallengeGoalType =
  | 'stars_target'
  | 'reading_streak_accuracy'
  | 'math_sessions'
  | 'quests_completed';

export type ChallengeStatus = 'active' | 'ready_to_claim' | 'claimed' | 'delivered';

export interface ChallengePrizeOption {
  id: string;
  label: string;
  emoji: string;
}

export interface FamilyChallenge {
  id: number;
  parentId: number;
  studentId: number;
  title: string;
  goalType: ChallengeGoalType;
  targetCount: number;
  minAccuracyPct: number | null;
  baselineStars: number;
  prizeOptions: ChallengePrizeOption[];
  selectedPrizeLabel: string | null;
  selectedPrizeEmoji: string | null;
  status: ChallengeStatus;
  currentValue: number;
  remainingValue: number;
  progressPct: number;
  progressLabel: string;
  unitLabel: string;
  isAchieved: boolean;
  createdAt: string;
  claimedAt: string | null;
  deliveredAt: string | null;
}

export interface CreateChallengePayload {
  title: string;
  goalType: ChallengeGoalType;
  targetCount: number;
  minAccuracyPct?: number | null;
  prizeOptions: ChallengePrizeOption[];
}

export interface StorybookOcrResult {
  title: string;
  cleanedText: string;
  estimatedGradeLevel: number;
  wordCount: number;
  illustrativeSummary: string;
}

export type WordReadStatus = 'correct' | 'mispronounced' | 'skipped' | 'self_corrected';

export interface WordBreakdownItem {
  expectedWord: string;
  spokenWord: string;
  status: WordReadStatus;
}

export interface ReadingEvaluationResult {
  readingSessionId: number;
  passageTitle: string;
  transcript: string;
  accuracyPct: number;
  wpm: number;
  wordBreakdown: WordBreakdownItem[];
  focusPhonicsRule: string;
  phonicsExplanation: string;
  practiceWords: string[];
  encouragementMessage: string;
  starsEarned: number;
  student: StudentProfile | null;
  newlyUnlockedBadges?: BadgeSummary[];
}

export interface CompleteSessionResponse {
  alreadyCompleted: boolean;
  sessionId: number;
  starsEarned: number;
  student: StudentProfile | null;
  newlyUnlockedBadges?: BadgeSummary[];
}

export interface ConceptMasteryItem {
  id: number;
  conceptTag: string;
  conceptTitle: string;
  masteryScore: number;
  attemptsCount: number;
  completedCount: number;
  lastPracticedAt: string;
}

export interface PhonicsGapItem {
  id: number;
  phonicsRule: string;
  explanation: string | null;
  exampleWords: string[];
  occurrenceCount: number;
  status: 'active' | 'improving' | 'mastered';
  lastSeenAt: string;
}

export interface ParentDashboardAnalytics {
  student: StudentProfile;
  kpis: {
    starsTotal: number;
    currentStreakDays: number;
    mathSessionsTotal: number;
    mathSessionsCompleted: number;
    avgConceptMastery: number;
    readingSessionsTotal: number;
    avgReadingAccuracyPct: number;
    avgReadingWpm: number;
  };
  conceptMastery: ConceptMasteryItem[];
  phonicsGaps: PhonicsGapItem[];
  recentActivity: {
    math: Array<{
      id: number;
      conceptTag: string;
      conceptTitle: string;
      summary: string;
      isCompleted: boolean;
      starsEarned: number;
      createdAt: string;
    }>;
    reading: Array<{
      id: number;
      passageTitle: string;
      accuracyPct: number;
      wpm: number;
      focusPhonicsRule: string;
      starsEarned: number;
      createdAt: string;
    }>;
    quests?: Array<{
      id: number;
      questType: 'math_fluency' | 'spelling_bee';
      gradeLevel: number;
      scoreCorrect: number;
      totalQuestions: number;
      starsEarned: number;
      createdAt: string;
    }>;
  };
  earnedBadges?: BadgeSummary[];
}

export function formatGradeLabel(gradeLevel: number): string {
  return gradeLevel === 0 ? 'Kindergarten' : `Grade ${gradeLevel}`;
}
