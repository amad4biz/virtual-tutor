export type UserRole = 'parent' | 'teacher' | 'admin' | 'owner';
export type ApprovalStatus = 'approved' | 'pending' | 'rejected';
export type ActivitySegment = 'pending' | 'active' | 'cooling' | 'not_using' | 'rejected';

export interface ParentAccount {
  id: number;
  email: string;
  name: string;
  role?: UserRole;
  classroomName?: string | null;
  approvalStatus?: ApprovalStatus;
  emailVerified?: boolean;
  islamicStudiesEnabled?: boolean;
  codingEnabled?: boolean;
  profileSwitchPinRequired?: boolean;
  createdAt?: string;
}

export interface AuthResponse {
  token?: string;
  pendingApproval?: boolean;
  requiresEmailVerification?: boolean;
  email?: string;
  devVerifyUrl?: string;
  message?: string;
  parent: ParentAccount;
  students: StudentProfile[];
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  pinCode: string;
  accountType?: 'parent' | 'teacher';
  classroomName?: string;
  coppaConsent: boolean;
  islamicStudiesEnabled?: boolean;
  website?: string;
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

export type ReadingCheckMode = 'manual' | 'auto_on_stop' | 'hands_free';

export type ShopCategory = 'vehicle' | 'toy' | 'pet' | 'owl_accessory' | 'avatar' | 'theme';
export type ShopRarity = 'starter' | 'cool' | 'epic' | 'legendary';
export type ShopSfxType =
  | 'vroom'
  | 'siren'
  | 'rocket'
  | 'arcade'
  | 'guitar'
  | 'roar'
  | 'bounce'
  | 'pet'
  | 'sparkle';

export interface StudentProfile {
  id: number;
  parentId?: number;
  name: string;
  gradeLevel: number; // 0 = Kindergarten, 1..6 = Grades 1-6
  classroomGroup?: string | null;
  avatarEmoji: string;
  avatarColor: string;
  starsTotal: number;
  starsBalance?: number;
  equippedOwlItem?: string;
  equippedVehicle?: string | null;
  equippedToy?: string | null;
  equippedPet?: string | null;
  equippedTheme?: string;
  equippedVehicleEmoji?: string | null;
  equippedToyEmoji?: string | null;
  equippedPetEmoji?: string | null;
  readingCheckMode?: ReadingCheckMode;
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
  category: ShopCategory;
  rarity?: ShopRarity;
  name: string;
  emoji: string;
  description: string;
  costStars: number;
  sfxType?: ShopSfxType;
  actionLabel?: string;
  unlocked: boolean;
  equipped: boolean;
  unlockedAt?: string | null;
}

export interface RewardsSummaryResponse {
  student: StudentProfile;
  shopItems: ShopItem[];
  badges: BadgeSummary[];
  unlockedItem?: ShopItem;
  newlyUnlockedBadges?: BadgeSummary[];
}

export interface MathFluencyQuestion {
  id: string;
  prompt: string;
  visualHint: string;
  choices: string[];
  correctAnswer: string;
  explanation: string;
}

export type SpellingBeeMode = 'adaptive' | 'review_mastered' | 'fresh_ai';

export interface SpellingBeeQuestion {
  id: string;
  word: string;
  sentence: string;
  hint: string;
  fromPhonicsGap: boolean;
  isRetry?: boolean;
  isCustomList?: boolean;
  isReviewMode?: boolean;
  source?: 'curated' | 'phonics_gap' | 'ai_generated' | 'parent_custom';
  scrambledLetters: string[];
}

export interface SpellingStatsResponse {
  studentId?: number;
  gradeLevel?: number;
  masteredCount: number;
  retryCount: number;
  customTotalCount?: number;
  customRemainingCount: number;
  masteredWords?: Array<{
    word: string;
    correctCount: number;
    source: string;
    lastPracticedAt: string;
  }>;
  retryWords?: Array<{
    word: string;
    wrongCount: number;
    hint: string | null;
    source: string;
  }>;
  customWords?: Array<{
    word: string;
    sentence: string;
    hint: string;
    mastered: boolean;
  }>;
}

export interface QuestGenerateResponse {
  questType: 'math_fluency' | 'spelling_bee';
  title: string;
  gradeLevel: number;
  studentId: number;
  modeUsed?: SpellingBeeMode;
  reviewFallback?: boolean;
  spellingStats?: {
    masteredCount: number;
    retryCount: number;
    customRemainingCount: number;
  };
  questions: Array<MathFluencyQuestion | SpellingBeeQuestion>;
}

export interface QuestCompleteResponse {
  questRunId: number;
  questType: 'math_fluency' | 'spelling_bee';
  scoreCorrect: number;
  totalQuestions: number;
  scorePct?: number;
  passed?: boolean;
  requiredScorePct?: number;
  completed?: boolean;
  starsEarned: number;
  newlyMasteredWords?: number;
  spellingStats?: SpellingStatsResponse | null;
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
  passed?: boolean;
  scoreCorrect?: number;
  totalQuestions?: number;
  scorePct?: number;
  requiredScorePct?: number;
  completed?: boolean;
  starsEarned: number;
  student: StudentProfile | null;
  newlyUnlockedBadges: BadgeSummary[];
}

export interface CreateStudentPayload {
  name: string;
  gradeLevel: number;
  classroomGroup?: string | null;
  avatarEmoji: string;
  avatarColor: string;
  readingCheckMode?: ReadingCheckMode;
}

export interface BulkCreateStudentItem {
  name: string;
  gradeLevel?: number;
  classroomGroup?: string | null;
  avatarEmoji?: string;
  avatarColor?: string;
}

export interface SlideVisualFractionBar {
  label: string;
  numerator: number;
  denominator: number;
  color?: string;
}

export interface SlideVisualBudgetItem {
  label: string;
  amount: number;
  color?: string;
}

export interface SlideVisualSpec {
  type: string;
  label?: string;
  caption?: string;
  itemEmoji?: string;
  secondEmoji?: string;
  // multiplication_array
  rows?: number;
  cols?: number;
  highlightMode?: 'rows' | 'skip_count' | 'total' | string;
  // division_groups
  total?: number;
  groups?: number;
  stage?: 'pile' | 'shared' | 'check' | string;
  groupLabel?: string;
  // fraction_bars
  bars?: SlideVisualFractionBar[];
  numeratorA?: number;
  denominatorA?: number;
  numeratorB?: number;
  denominatorB?: number;
  showAlignLine?: boolean;
  // ten_frame
  filled?: number;
  added?: number;
  // number_line
  start?: number;
  jump?: number;
  jumps?: number[];
  min?: number;
  max?: number;
  // place_value
  tensA?: number;
  onesA?: number;
  tensB?: number;
  onesB?: number;
  operator?: '+' | '-' | string;
  regroup?: boolean;
  // area_perimeter
  width?: number;
  height?: number;
  mode?: 'area' | 'perimeter' | string;
  unit?: string;
  hideDimensions?: boolean;
  // balance_scale
  leftExpr?: string;
  rightExpr?: string;
  action?: string;
  // money_coins
  coins?: number[];
  highlightUpTo?: number;
  // money_jars
  saveAmount?: number;
  spendAmount?: number;
  shareAmount?: number;
  // needs_vs_wants
  highlightSide?: 'needs' | 'wants' | 'both' | string;
  // budget_profit
  items?: SlideVisualBudgetItem[];
  // word_chunks
  chunks?: string[];
}

export interface TwinProblem {
  label?: string;
  question: string;
  visualModelText: string;
  choices: string[];
  correctChoice: string;
  celebrationExplanation: string;
  hint?: string;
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
  flowPrompt?: string;
  narration: string;
  onScreenText: string;
  visual?: SlideVisualSpec | null;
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
  practiceProblems?: TwinProblem[];
  isFreshSet?: boolean;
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
  domain?: string;
  isCurated?: boolean;
  practiced?: boolean;
  attemptsCount?: number;
  completedCount?: number;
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
  readCount?: number;
  bestAccuracyPct?: number | null;
}

export interface GeneratedStoryResponse {
  passage: ReadingPassage;
  focusPhonicsRule: string | null;
}

export type TeacherExplainMode =
  | 'math_concept'
  | 'reading_warmup'
  | 'quest_math'
  | 'quest_spelling'
  | 'finance_lesson'
  | 'islamic_hifz'
  | 'arabic_letter'
  | 'arabic_reading'
  | 'islamic_lesson';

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
  stepNarration?: string;
  visual?: SlideVisualSpec | null;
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
  | 'quests_completed'
  | 'finance_lessons';

export interface FinanceScenario {
  label: string;
  question: string;
  visualModelText: string;
  choices: string[];
  correctChoice: string;
  hint: string;
  celebrationExplanation: string;
}

export interface FinanceLesson {
  slug: string;
  gradeLevel: number;
  emoji: string;
  skillTag: string;
  title: string;
  summary: string;
  storyboard: FlowStoryboardScene[];
  scenarios: FinanceScenario[];
  isFreshSet?: boolean;
  completedCount: number;
  bestScore: number | null;
  lastCompletedAt: string | null;
}

export interface FinancePracticeDrill {
  slug: string;
  gradeLevel: number;
  emoji: string;
  skillTag: string;
  title: string;
  summary: string;
  questionCount: number;
  completedCount: number;
  bestScore: number | null;
  lastCompletedAt: string | null;
}

export interface FinanceLessonsResponse {
  studentId: number;
  gradeLevel: number;
  lessons: FinanceLesson[];
  practiceDrills?: FinancePracticeDrill[];
  summary: {
    totalRuns: number;
    uniqueLessonsCompleted: number;
    totalCatalogLessons: number;
    totalCatalogDrills?: number;
    totalFinanceStars: number;
  };
}

export interface FinanceCompleteResponse {
  financeSessionId: number;
  lessonSlug: string;
  lessonTitle: string;
  scoreCorrect: number;
  totalQuestions: number;
  scorePct?: number;
  passed?: boolean;
  requiredScorePct?: number;
  completed?: boolean;
  starsEarned: number;
  student: StudentProfile | null;
  newlyUnlockedBadges: BadgeSummary[];
}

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
    financeLessonsCompleted?: number;
    financeUniqueLessons?: number;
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
    finance?: Array<{
      id: number;
      lessonSlug: string;
      lessonTitle: string;
      gradeLevel: number;
      scoreCorrect: number;
      totalQuestions: number;
      starsEarned: number;
      createdAt: string;
    }>;
  };
  earnedBadges?: BadgeSummary[];
}

export type DailyActivityCategory =
  | 'math'
  | 'reading'
  | 'quests'
  | 'finance'
  | 'coding'
  | 'islamic';

export type DailyActivityTone = 'green' | 'teal' | 'blue' | 'gold' | 'coral';

export interface DailyActivityItem {
  id: string;
  category: DailyActivityCategory;
  categoryLabel: string;
  emoji: string;
  title: string;
  subtitle: string | null;
  highlightNote: string | null;
  outcomeLabel: string;
  outcomeTone: DailyActivityTone;
  isCompleted: boolean;
  starsEarned: number | null;
  timestamp: string;
}

export interface DailyActivityBadge {
  badgeKey: string;
  title: string;
  iconEmoji: string;
  earnedAt: string;
}

export interface DailyActivityDay {
  dateKey: string;
  isToday: boolean;
  isYesterday: boolean;
  totalActivities: number;
  completedActivities: number;
  starsEarned: number;
  subjectCounts: Record<DailyActivityCategory, number>;
  badgesEarned: DailyActivityBadge[];
  items: DailyActivityItem[];
}

export interface StudentDailyActivityResponse {
  studentId: number;
  timeZone: string;
  periodDays: number;
  todayKey: string;
  activeDaysCount: number;
  totalActivitiesInPeriod: number;
  totalStarsInPeriod: number;
  lastActiveDateKey: string | null;
  days: DailyActivityDay[];
}

export interface FamilyTodayStudentStats {
  activitiesToday: number;
  starsToday: number;
}

export interface FamilyTodaySummaryResponse {
  todayKey: string;
  timeZone: string;
  byStudentId: Record<string, FamilyTodayStudentStats>;
}

export type EmailUpdateFrequency = 'off' | 'daily' | 'weekly';

export interface ParentEmailPreferences {
  enabled: boolean;
  frequency: EmailUpdateFrequency;
  dayOfWeek: number;
  sendHour: number;
  timezone: string;
  recipientEmails: string;
  sendWhenInactive: boolean;
  lastSentAt?: string | null;
}

export interface EmailProviderStatus {
  provider: 'preview' | 'resend' | 'smtp';
  configured: boolean;
  fromAddress: string;
}

export interface EmailDeliveryLogItem {
  id: number;
  recipientEmails: string;
  periodDays: number;
  triggerType: 'manual' | 'scheduled';
  provider: string;
  status: 'sent' | 'preview' | 'failed';
  subject?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}

export interface ParentEmailPreferencesResponse {
  globalEmailEnabled?: boolean;
  preferences: ParentEmailPreferences;
  providerStatus: EmailProviderStatus;
  recentLogs: EmailDeliveryLogItem[];
}

export interface GlobalEmailSettings {
  emailSendingEnabled: boolean;
  emailSchedulerEnabled: boolean;
  maxManualPerDay: number;
  updatedAt?: string | null;
}

export type ModuleAccessTier = 'free' | 'paid';
export type IslamicAccessMode = 'self_opt_in' | 'admin_only';

export interface ModuleFeatureState {
  enabled: boolean;
  access: ModuleAccessTier;
}

export interface ModuleDefinition {
  key: string;
  label: string;
  category: 'module' | 'ai';
  route: string | null;
  icon: string;
  description: string;
  defaultEnabled: boolean;
  defaultAccess: ModuleAccessTier;
}

export interface PlatformFeatureConfig {
  paymentsEnabled: boolean;
  enforcePaywall: boolean;
  requireApprovalWhenFree?: boolean;
  teacherSignupEnabled?: boolean;
  islamicAccessMode?: IslamicAccessMode;
  trialDays: number;
  modules: Record<string, ModuleFeatureState>;
  definitions?: ModuleDefinition[];
  updatedAt?: string | null;
}

export interface StripeConfigStatus {
  configured: boolean;
  monthlyConfigured: boolean;
  annualConfigured: boolean;
  webhookConfigured: boolean;
  trialDays: number;
  enforcePaywall: boolean;
}

export interface AppErrorLogItem {
  id: number;
  severity: 'warn' | 'error' | 'fatal';
  source: 'api' | 'frontend' | 'ai' | 'billing' | 'email' | 'db';
  statusCode: number | null;
  method: string | null;
  path: string | null;
  errorCode: string | null;
  message: string;
  stackPreview: string | null;
  parentId: number | null;
  parentName: string | null;
  parentEmail: string | null;
  userAgent: string | null;
  resolved: boolean;
  resolvedAt: string | null;
  createdAt: string;
}

export interface AdminErrorLogsResponse {
  total: number;
  totalOpen: number;
  open24h: number;
  errors: AppErrorLogItem[];
}

export interface AdminEngagementStats {
  totalSignups: number;
  approvedFamilies: number;
  pendingApprovalCount: number;
  rejectedCount: number;
  active7dCount: number;
  coolingCount: number;
  notUsingCount: number;
  neverStartedCount: number;
  signupsLast7d: number;
  signupsLast30d: number;
}

export interface AdminFamilyRow {
  parentId: number;
  name: string;
  email: string;
  role: UserRole;
  classroomName?: string | null;
  approvalStatus: ApprovalStatus;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  lastLoginAt?: string | null;
  lastLearningAt?: string | null;
  lastActivityAt?: string | null;
  sessions7d: number;
  sessions30d: number;
  totalSessions: number;
  neverStarted: boolean;
  activitySegment: ActivitySegment;
  studentCount: number;
  studentNames: string;
  islamicStudiesEnabled?: boolean;
  subscription?: {
    planTier: string;
    status: string;
    trialEndsAt: string | null;
    hasStripeSubscription?: boolean;
  };
  emailPreferences: ParentEmailPreferences;
}

export interface AdminDeliveryLogItem extends EmailDeliveryLogItem {
  parentId: number;
  parentName: string;
}

export interface AdminOverviewResponse {
  viewerRole: UserRole;
  globalEmailSettings: GlobalEmailSettings;
  platformConfig?: PlatformFeatureConfig;
  moduleDefinitions?: ModuleDefinition[];
  providerStatus: EmailProviderStatus;
  stripeStatus?: StripeConfigStatus;
  engagementStats?: AdminEngagementStats;
  platformStats: {
    totalFamilies: number;
    totalTeachers?: number;
    totalStudents: number;
    optedInFamilies: number;
    emailsSent30d: number;
    aiTokens30d: number;
    aiCacheHitRatePct: number;
    openErrors24h?: number;
    totalOpenErrors?: number;
  };
  families: AdminFamilyRow[];
  recentLogs: AdminDeliveryLogItem[];
}

export interface ParentEmailPreviewResponse {
  subject: string;
  html: string;
  text: string;
  providerStatus: EmailProviderStatus;
}

export interface ParentEmailSendResponse {
  provider: string;
  status: 'sent' | 'preview' | 'failed';
  subject: string;
  periodDays: number;
  recipients: string[];
  note?: string;
  html?: string;
}

export interface BillingPlan {
  id: 'family_monthly' | 'family_annual';
  interval: 'monthly' | 'annual';
  name: string;
  priceDisplay: string;
  periodLabel: string;
  maxChildren: number;
  savingsBadge: string | null;
  features: string[];
}

export interface BillingPlansResponse {
  trialDays: number;
  stripeConfigured: boolean;
  paymentsEnabled?: boolean;
  enforcePaywall?: boolean;
  plans: BillingPlan[];
}

export interface BillingStatusResponse {
  planTier: 'free_trial' | 'family_monthly' | 'family_annual' | 'lifetime_admin';
  status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'expired';
  isEntitled: boolean;
  requiresCheckout?: boolean;
  eligibleForTrial?: boolean;
  trialDays?: number;
  trialEndsAt: string | null;
  trialDaysRemaining: number;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  maxChildren: number;
  hasStripeCustomer: boolean;
  hasStripeSubscription?: boolean;
  stripeConfigured: boolean;
  paymentsEnabled?: boolean;
  enforcePaywall: boolean;
}

export interface PromoCodeInfo {
  id: string;
  code: string;
  active: boolean;
  percentOff: number | null;
  amountOff: number | null;
  currency: string;
  duration: 'forever' | 'once' | 'repeating';
  durationInMonths: number | null;
  timesRedeemed: number;
  maxRedemptions: number | null;
  expiresAt: string | null;
  createdAt: string | null;
  isFreeForever: boolean;
  summary: string;
  valid?: boolean;
}

export interface ArabicLetterItem {
  id: string;
  order: number;
  letter: string;
  name: string;
  arabicName: string;
  transliteration: string;
  soundGuide: string;
  nonConnector: boolean;
  forms: {
    isolated: string;
    initial: string;
    medial: string;
    final: string;
  };
  harakat: {
    fatha: { text: string; sound: string };
    kasra: { text: string; sound: string };
    damma: { text: string; sound: string };
  };
  exampleWord: {
    arabic: string;
    transliteration: string;
    meaning: string;
    emoji: string;
  };
  mastered: boolean;
  practiceCount: number;
}

export interface HifzReciter {
  id: string;
  name: string;
  shortName: string;
  folder: string;
  description: string;
}

export interface HifzAyahItem {
  number: number;
  arabic: string;
  transliteration: string;
  english: string;
  surahNumber: number;
  surahName: string;
  arabicSurahName?: string;
  audioUrl: string;
  memorized?: boolean;
  repetitions?: number;
  reviewCount?: number;
  dueForReview?: boolean;
  nextReviewAt?: string | null;
}

export interface HifzSurahSummary {
  surahNumber: number;
  order: number;
  slug: string;
  name: string;
  arabicName: string;
  meaning: string;
  levelLabel: string;
  emoji: string;
  totalAyat: number;
  memorizedCount: number;
  completed: boolean;
}

export interface HifzMission {
  activeSurah: HifzSurahSummary & { ayat: HifzAyahItem[] };
  dailyAyatGoal: 1 | 2;
  memorizedTodayCount: number;
  dailyGoalReached: boolean;
  todaysNewAyat: HifzAyahItem[];
  chainAyat: HifzAyahItem[];
  dueReviews: HifzAyahItem[];
}

export interface IslamicRepeatLine {
  id: string;
  step: number;
  fajrOnly?: boolean;
  positionLabel?: string;
  imageUrl?: string;
  actionCue?: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  repeatLabel: string;
  note?: string;
  responseTip?: string;
}

export interface IslamicLesson {
  slug: string;
  minGrade: number;
  maxGrade: number;
  emoji: string;
  category: string;
  readingStory?: boolean;
  title: string;
  summary: string;
  moralTakeaway?: string;
  repeatLines?: IslamicRepeatLine[];
  slides: Array<{
    title: string;
    arabic: string;
    transliteration: string;
    body: string;
    imageUrl?: string;
    imageAlt?: string;
    actionCue?: string;
    quickChart?: Array<{
      emoji: string;
      label: string;
      value: string;
      note?: string;
    }>;
  }>;
  questions: Array<{
    question: string;
    choices: string[];
    correctChoice: string;
    hint: string;
    explanation: string;
  }>;
  completed: boolean;
  recommendedForGrade: boolean;
}

export interface DailyDuaItem {
  id: string;
  emoji: string;
  title: string;
  occasion: string;
  arabic: string;
  transliteration: string;
  english: string;
  memorized: boolean;
}

export interface ArabicReadingPiece {
  arabic: string;
  form: string;
  sound: string;
  nonConnector: boolean;
}

export interface ArabicReadingWord {
  id: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  emoji: string;
  pieces: ArabicReadingPiece[];
}

export interface ArabicReadingQuizQuestion {
  type: 'join' | 'listen';
  prompt: string;
  pieces: string[];
  audioArabic: string;
  choices: string[];
  correctChoice: string;
  explanation: string;
}

export interface ArabicReadingLevel {
  id: string;
  order: number;
  emoji: string;
  badge: string;
  title: string;
  ruleTitle: string;
  ruleSummary: string;
  tip: string;
  words: ArabicReadingWord[];
  quiz: ArabicReadingQuizQuestion[];
  mastered: boolean;
  practiceCount: number;
  bestScore: number | null;
}

export interface IslamicStudentSettings {
  dailyAyatGoal: 1 | 2;
  reciterId: string;
  activeSurahNumber: number;
  assignedSurahNumber?: number | null;
  assignedLessonSlug?: string | null;
  assignedPhraseId?: string | null;
  assignedQaidaId?: string | null;
  assignedNote?: string;
  lockAssignment?: boolean;
}

export interface IslamicAssignment {
  hasAssignment: boolean;
  assignedSurahNumber: number | null;
  assignedSurahName: string | null;
  assignedSurahEmoji: string | null;
  assignedSurahMemorized: number;
  assignedSurahTotal: number;
  assignedSurahCompleted: boolean;
  assignedLessonSlug: string | null;
  assignedLessonTitle: string | null;
  assignedLessonEmoji: string | null;
  assignedLessonCompleted: boolean;
  assignedPhraseId?: string | null;
  assignedPhraseLabel?: string | null;
  assignedQaidaId?: string | null;
  assignedQaidaTitle?: string | null;
  assignedQaidaEmoji?: string | null;
  assignedQaidaCompleted?: boolean;
  assignedNote: string;
  lockAssignment: boolean;
}

export interface IslamicOverviewResponse {
  student: { id: number; name: string; gradeLevel: number };
  settings: IslamicStudentSettings;
  assignment?: IslamicAssignment;
  reciters: HifzReciter[];
  stats: {
    lettersMastered: number;
    totalLetters: number;
    qaidaMastered?: number;
    totalQaidaLevels?: number;
    ayatMemorized: number;
    surahsCompleted: number;
    lessonsCompleted: number;
    duasMemorized: number;
  };
  alphabet: ArabicLetterItem[];
  qaida?: ArabicReadingLevel[];
  hifz: {
    mission: HifzMission;
    surahs: HifzSurahSummary[];
  };
  lessons: IslamicLesson[];
  duas: DailyDuaItem[];
}

export interface HifzEvaluationWord {
  expectedWord: string;
  status: 'correct' | 'needs_practice' | 'skipped';
}

export interface HifzEvaluationResult {
  surahNumber?: number;
  ayahNumber?: number;
  levelId?: string;
  wordId?: string;
  heardArabic: string;
  accuracyPct: number;
  passed: boolean;
  wordBreakdown: HifzEvaluationWord[];
  tajweedTip: string;
  encouragementMessage: string;
  autoMemorized?: boolean;
  starsAwarded?: number;
  surahCompletedNow?: boolean;
  nextReviewInDays?: number | null;
}

export type CodingBlockType =
  | 'forward'
  | 'turn_right'
  | 'turn_left'
  | 'repeat_2'
  | 'repeat_3'
  | 'repeat_4'
  | 'if_wall_right'
  | 'if_wall_left';

export type CodingDirection = 'N' | 'E' | 'S' | 'W';

export interface CodingGridPos {
  r: number;
  c: number;
}

export interface CodingTrack {
  id: string;
  order: number;
  emoji: string;
  title: string;
  gradeBand: string;
  minGrade: number;
  maxGrade: number;
  summary: string;
  totalLevels: number;
  completedCount: number;
  completed: boolean;
}

export interface CodingLevel {
  id: string;
  trackId: string;
  order: number;
  minGrade: number;
  maxGrade: number;
  emoji: string;
  concept: string;
  title: string;
  goalSummary: string;
  hint: string;
  rows: number;
  cols: number;
  start: { r: number; c: number; dir: CodingDirection };
  stars: CodingGridPos[];
  walls: CodingGridPos[];
  allowedBlocks: CodingBlockType[];
  starterProgram?: CodingBlockType[];
  parMoves: number;
  pseudocodeTip: string;
  completed: boolean;
  bestMoves: number | null;
  attempts: number;
  recommendedForGrade: boolean;
}

export interface CodingOverviewResponse {
  student: { id: number; name: string; gradeLevel: number };
  stats: {
    completedLevels: number;
    totalLevels: number;
    parMastered: number;
    tracksCompleted: number;
  };
  tracks: CodingTrack[];
  levels: CodingLevel[];
}

export function formatGradeLabel(gradeLevel: number): string {
  return gradeLevel === 0 ? 'Kindergarten' : `Grade ${gradeLevel}`;
}
