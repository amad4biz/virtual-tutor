import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ArabicLetterItem,
  ArabicReadingLevel,
  ArabicReadingWord,
  DailyDuaItem,
  HifzAyahItem,
  HifzEvaluationResult,
  IslamicLesson,
  IslamicOverviewResponse,
  IslamicRepeatLine,
  ReadingCheckMode,
  ReadingEvaluationResult,
  WordDefinitionResult,
  WordReadStatus,
} from '../../core/models/tutor.models';
import { AuthService } from '../../core/services/auth.service';
import { CelebrationService } from '../../core/services/celebration.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { IslamicService } from '../../core/services/islamic.service';
import { PlatformConfigService } from '../../core/services/platform-config.service';
import { ReadingService } from '../../core/services/reading.service';
import { TeacherExplainerService } from '../../core/services/teacher-explainer.service';
import { VoiceService } from '../../core/services/voice.service';

export type IslamicTab = 'hifz' | 'alphabet' | 'qaida' | 'lessons' | 'duas';
export type RecallStage = 'read' | 'peek' | 'heart';
export type LessonCategoryFilter = 'all' | 'stories' | 'foundations' | 'character';

interface AlphabetQuizRound {
  target: ArabicLetterItem;
  choices: ArabicLetterItem[];
  answeredId: string | null;
  correct: boolean | null;
}

@Component({
  selector: 'app-islamic-hub',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './islamic-hub.component.html',
  styleUrl: './islamic-hub.component.css',
})
export class IslamicHubComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthService);
  private readonly islamicService = inject(IslamicService);
  readonly isParentPinUnlocked = this.authService.parentPinUnlocked;
  private readonly platformConfig = inject(PlatformConfigService);
  private readonly readingService = inject(ReadingService);
  private readonly dashboardService = inject(DashboardService);
  private readonly celebrationService = inject(CelebrationService);
  private readonly teacherExplainer = inject(TeacherExplainerService);
  readonly voiceService = inject(VoiceService);

  @ViewChild('traceCanvas') traceCanvasRef?: ElementRef<HTMLCanvasElement>;

  readonly activeStudent = this.dashboardService.activeStudent;
  readonly activeTab = signal<IslamicTab>('hifz');

  readonly overview = signal<IslamicOverviewResponse | null>(null);
  readonly isLoading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);
  readonly noticeMessage = signal<string | null>(null);

  // ---- Daily 1–2 Ayat Hifz Studio state ----
  readonly selectedAyahNumber = signal<number>(1);
  readonly recallStage = signal<RecallStage>('read');
  readonly showTransliteration = signal<boolean>(true);
  readonly revealedWords = signal<Set<number>>(new Set());
  readonly surahSearchQuery = signal<string>('');
  readonly surahSortMode = signal<'ladder' | 'mushaf'>('ladder');
  readonly surahFilterMode = signal<'all' | 'in_progress' | 'completed'>('all');
  readonly showAllSurahs = signal<boolean>(false);

  readonly repeatTarget = signal<number>(3); // 1, 3, 5, 7, or 0 for infinite
  readonly currentRepeat = signal<number>(0);
  readonly completedRepeatsForAyah = signal<number>(0);
  readonly playbackSpeed = signal<number>(0.85);
  readonly teacherPauseEnabled = signal<boolean>(true);
  readonly isPlayingAudio = signal<boolean>(false);
  readonly isTeacherPausing = signal<boolean>(false);
  readonly isChaining = signal<boolean>(false);
  readonly isPlayingFullSurah = signal<boolean>(false);
  readonly activeChainIndex = signal<number>(-1);
  readonly tappedWordIndex = signal<number>(-1);
  readonly tappedWordText = signal<string>('');
  readonly practicedWordIndices = signal<Set<number>>(new Set());
  readonly isCombiningAyah = signal<boolean>(false);
  readonly combineRepeatStep = signal<number>(0);
  readonly audioProgressPct = signal<number>(0);
  readonly isSavingHifz = signal<boolean>(false);

  // Local-only in-browser recording ("Record & Compare") + optional AI Recitation Check
  readonly isRecordingSelf = signal<boolean>(false);
  readonly recordingMode = signal<'self' | 'ai' | 'qaida' | 'phrase_self' | 'phrase_ai'>('self');
  readonly selfRecordingUrl = signal<string | null>(null);
  readonly isCheckingRecitation = signal<boolean>(false);
  readonly hifzEvaluation = signal<HifzEvaluationResult | null>(null);
  readonly micError = signal<string | null>(null);
  readonly isSpeakingArabic = signal<boolean>(false);
  readonly showHifzRecitationCheck = computed<boolean>(() =>
    this.platformConfig.isModuleEnabled('ai_hifz_recitation_check')
  );

  // ---- Arabic Blending & Reading (Qaida) Studio state ----
  readonly selectedQaidaLevelId = signal<string>('qaida-1-joining');
  readonly selectedQaidaWordIndex = signal<number>(0);
  readonly qaidaWordBlended = signal<boolean>(true);
  readonly qaidaActivePieceIndex = signal<number>(-1);
  readonly isBlendingSequence = signal<boolean>(false);
  readonly inQaidaQuiz = signal<boolean>(false);
  readonly qaidaQuestionIndex = signal<number>(0);
  readonly qaidaSelectedChoice = signal<string | null>(null);
  readonly qaidaCorrectCount = signal<number>(0);
  readonly qaidaQuizResult = signal<{
    score: number;
    correct: number;
    total: number;
    passed: boolean;
    starsAwarded: number;
  } | null>(null);
  readonly isSavingQaida = signal<boolean>(false);
  readonly qaidaEvaluation = signal<HifzEvaluationResult | null>(null);
  readonly isCheckingQaidaWord = signal<boolean>(false);
  readonly qaidaMicError = signal<string | null>(null);

  // ---- Arabic Alphabet Studio state ----
  readonly selectedLetterId = signal<string>('alif');
  readonly activeHarakat = signal<'base' | 'fatha' | 'kasra' | 'damma'>('base');
  readonly alphabetQuizMode = signal<boolean>(false);
  readonly quizRound = signal<AlphabetQuizRound | null>(null);
  readonly quizStreak = signal<number>(0);
  readonly isSavingLetter = signal<boolean>(false);
  readonly hasTracedStroke = signal<boolean>(false);

  // ---- K–6 Islamic Lessons & Inspiring Stories state ----
  readonly lessonCategoryFilter = signal<LessonCategoryFilter>('all');
  readonly selectedLessonSlug = signal<string>('');
  readonly lessonSlideIndex = signal<number>(0);
  readonly inLessonQuiz = signal<boolean>(false);
  readonly lessonQuestionIndex = signal<number>(0);
  readonly lessonSelectedChoice = signal<string | null>(null);
  readonly lessonCorrectCount = signal<number>(0);
  readonly lessonQuizResult = signal<{
    score: number;
    correct: number;
    total: number;
    passed: boolean;
    starsAwarded: number;
  } | null>(null);
  readonly showLessonHint = signal<boolean>(false);
  readonly isSavingLesson = signal<boolean>(false);

  // ---- Worship Repeat & Learn Studio state (Azan & Iqamat) ----
  readonly selectedRepeatLineIndex = signal<number>(0);
  readonly repeatLineMode = signal<'read' | 'arabic' | 'memory'>('read');
  readonly repeatLinePeekedIds = signal<Set<string>>(new Set());
  readonly practicedRepeatLineIds = signal<Set<string>>(new Set());
  readonly repeatLineCountTarget = signal<1 | 3 | 5>(3);
  readonly repeatLineTeacherPause = signal<boolean>(true);
  readonly repeatLineSpeed = signal<number>(0.85);
  readonly includeFajrAzanLine = signal<boolean>(false);
  readonly isPlayingRepeatStudio = signal<boolean>(false);
  readonly isRepeatStudioPausing = signal<boolean>(false);
  readonly repeatStudioStatus = signal<string>('');
  readonly repeatStudioLoopCount = signal<number>(0);
  readonly isCheckingRepeatPhrase = signal<boolean>(false);
  readonly repeatPhraseEvaluation = signal<HifzEvaluationResult | null>(null);
  readonly repeatPhraseMicError = signal<string | null>(null);
  readonly tappedRepeatWordIndex = signal<number>(-1);
  readonly tappedRepeatWordText = signal<string>('');
  readonly practicedRepeatWordIndices = signal<Set<number>>(new Set());
  readonly hasFajrOnlyRepeatLine = computed<boolean>(() =>
    (this.activeLesson()?.repeatLines || []).some((l) => Boolean(l.fajrOnly))
  );
  readonly assignedPhraseId = computed<string | null>(
    () => this.parentAssignment()?.assignedPhraseId ?? null
  );
  readonly isPhraseFocusedByParent = computed<boolean>(() => {
    const pid = this.assignedPhraseId();
    if (!pid) return false;
    return (this.activeLesson()?.repeatLines || []).some((l) => l.id === pid);
  });
  readonly activeRepeatLines = computed<IslamicRepeatLine[]>(() => {
    const all = this.activeLesson()?.repeatLines || [];
    const focusedId = this.assignedPhraseId();
    if (focusedId) {
      const match = all.filter((l) => l.id === focusedId);
      if (match.length > 0) return match;
    }
    const includeFajr = this.includeFajrAzanLine();
    return all.filter((l) => !l.fajrOnly || includeFajr);
  });
  readonly activeRepeatLine = computed<IslamicRepeatLine | null>(() => {
    const lines = this.activeRepeatLines();
    if (lines.length === 0) return null;
    const idx = Math.max(0, Math.min(lines.length - 1, this.selectedRepeatLineIndex()));
    return lines[idx] || lines[0];
  });
  readonly practicedRepeatLinesCount = computed<number>(() => {
    const lines = this.activeRepeatLines();
    const practiced = this.practicedRepeatLineIds();
    return lines.filter((l) => practiced.has(l.id)).length;
  });

  // ---- Story Read-Aloud Coach state (matching main Reading Coach) ----
  readonly storyFullView = signal<boolean>(true);
  readonly storyRulerEnabled = signal<boolean>(false);
  readonly storyActiveSentenceIndex = signal<number>(0);
  readonly storyLargeText = signal<boolean>(false);
  readonly isListeningStory = signal<boolean>(false);
  readonly listeningSentenceIndex = signal<number>(-1);
  readonly loadingStoryWord = signal<string | null>(null);
  readonly activeStoryWordDef = signal<WordDefinitionResult | null>(null);
  readonly activeStoryWordDefArabic = signal<{ arabic: string; fallback: string } | null>(null);

  readonly isRecordingStory = signal<boolean>(false);
  readonly storyRecordingSeconds = signal<number>(0);
  readonly storyRecordedBlob = signal<Blob | null>(null);
  readonly storyRecordedAudioUrl = signal<string | null>(null);
  readonly isEvaluatingStory = signal<boolean>(false);
  readonly storyEvaluation = signal<ReadingEvaluationResult | null>(null);
  readonly storyReadError = signal<string | null>(null);
  readonly storyReadingCheckMode = computed<ReadingCheckMode>(
    () => this.activeStudent().readingCheckMode || 'auto_on_stop'
  );
  readonly readingCheckModeBadge = computed<string>(() => {
    const mode = this.storyReadingCheckMode();
    if (mode === 'hands_free') return '🪄 Hands-Free';
    if (mode === 'manual') return '✋ Manual Review';
    return '⚡ Auto-Check on Stop';
  });
  readonly activeLesson = computed<IslamicLesson | null>(() => {
    const list = this.visibleLessons();
    if (list.length === 0) return null;
    const assigned = this.assignedLessonSlug();
    if (assigned) {
      return list.find((l) => l.slug === assigned) || list[0];
    }
    const slug = this.selectedLessonSlug();
    return list.find((l) => l.slug === slug) || list[0];
  });
  readonly unreadLessonsCount = computed<number>(
    () => this.visibleLessons().filter((l) => !l.completed).length
  );
  readonly isActiveLessonStory = computed<boolean>(() => {
    const lesson = this.activeLesson();
    return Boolean(lesson && (lesson.category === 'Inspiring Story' || lesson.readingStory));
  });
  readonly activeStoryReadingText = computed<string>(() => {
    const lesson = this.activeLesson();
    if (!lesson || lesson.slides.length === 0) return '';
    if (this.storyFullView()) {
      return lesson.slides.map((s) => s.body.trim()).filter(Boolean).join(' ');
    }
    const slide = lesson.slides[this.lessonSlideIndex()] || lesson.slides[0];
    return (slide?.body || '').trim();
  });
  readonly activeStorySentences = computed<string[]>(() => {
    const text = this.activeStoryReadingText();
    if (!text) return [];
    const parts = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g);
    return (parts || [text]).map((s) => s.trim()).filter(Boolean);
  });

  // ---- Daily Duas state ----
  readonly busyDuaId = signal<string | null>(null);
  readonly tappedDuaWordKey = signal<string>('');
  readonly practicedDuaWordKeys = signal<Set<string>>(new Set());

  // Computed helpers
  readonly hifzMission = computed(() => this.overview()?.hifz.mission || null);
  readonly filteredSurahs = computed(() => {
    const all = this.overview()?.hifz.surahs || [];
    const q = this.surahSearchQuery().trim().toLowerCase();
    const filter = this.surahFilterMode();
    const sort = this.surahSortMode();

    let list = all.filter((s) => {
      if (filter === 'completed' && !s.completed) return false;
      if (filter === 'in_progress' && (s.completed || s.memorizedCount === 0)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.meaning.toLowerCase().includes(q) ||
        s.arabicName.includes(q) ||
        String(s.surahNumber) === q ||
        `#${s.surahNumber}` === q
      );
    });

    if (sort === 'mushaf') {
      list = [...list].sort((a, b) => a.surahNumber - b.surahNumber);
    } else {
      list = [...list].sort((a, b) => a.order - b.order);
    }
    return list;
  });
  readonly displayedSurahs = computed(() => {
    const list = this.filteredSurahs();
    if (this.showAllSurahs() || this.surahSearchQuery().trim() || this.surahFilterMode() !== 'all') {
      return list;
    }
    const top = list.slice(0, 8);
    const activeNum = this.hifzMission()?.activeSurah?.surahNumber;
    if (activeNum && !top.some((s) => s.surahNumber === activeNum)) {
      const activeItem = list.find((s) => s.surahNumber === activeNum);
      if (activeItem) return [activeItem, ...top.slice(0, 7)];
    }
    return top;
  });
  readonly parentAssignment = computed(() => this.overview()?.assignment || null);
  readonly isAssignmentLocked = computed<boolean>(() =>
    Boolean(this.parentAssignment()?.lockAssignment)
  );
  readonly assignedSurahNumber = computed<number | null>(
    () => this.parentAssignment()?.assignedSurahNumber ?? null
  );
  readonly assignedLessonSlug = computed<string | null>(
    () => this.parentAssignment()?.assignedLessonSlug ?? null
  );
  readonly assignedQaidaId = computed<string | null>(
    () => this.parentAssignment()?.assignedQaidaId ?? null
  );
  readonly visibleQaidaLevels = computed<ArabicReadingLevel[]>(() => {
    const list = this.overview()?.qaida || [];
    const assigned = this.assignedQaidaId();
    if (!assigned) return list;
    const match = list.filter((l) => l.id === assigned);
    return match.length > 0 ? match : list;
  });
  readonly activeQaidaLevel = computed<ArabicReadingLevel | null>(() => {
    const list = this.visibleQaidaLevels();
    if (list.length === 0) return null;
    const assigned = this.assignedQaidaId();
    if (assigned) {
      return list.find((l) => l.id === assigned) || list[0];
    }
    return list.find((l) => l.id === this.selectedQaidaLevelId()) || list[0];
  });
  readonly activeQaidaWord = computed<ArabicReadingWord | null>(() => {
    const level = this.activeQaidaLevel();
    if (!level || level.words.length === 0) return null;
    const idx = Math.max(0, Math.min(level.words.length - 1, this.selectedQaidaWordIndex()));
    return level.words[idx] || level.words[0];
  });
  readonly assignedSurahSummary = computed(() => {
    const num = this.assignedSurahNumber();
    if (!num) return null;
    return (this.overview()?.hifz.surahs || []).find((s) => s.surahNumber === num) || null;
  });
  readonly visibleDueReviews = computed(() => {
    const list = this.hifzMission()?.dueReviews || [];
    const assigned = this.assignedSurahNumber();
    return assigned ? list.filter((r) => r.surahNumber === assigned) : list;
  });
  readonly visibleLessons = computed<IslamicLesson[]>(() => {
    const list = this.overview()?.lessons || [];
    const slug = this.assignedLessonSlug();
    if (slug) {
      const match = list.filter((l) => l.slug === slug);
      return match.length > 0 ? match : list;
    }
    const filter = this.lessonCategoryFilter();
    if (filter === 'stories') {
      return list.filter((l) => l.category === 'Inspiring Story');
    }
    if (filter === 'foundations') {
      return list.filter((l) => l.category === 'Foundations' || l.category === 'Worship');
    }
    if (filter === 'character') {
      return list.filter((l) => l.category.includes('Manners') || l.category.includes('Character'));
    }
    return list;
  });
  readonly lessonFilterCounts = computed(() => {
    const list = this.overview()?.lessons || [];
    return {
      all: list.length,
      stories: list.filter((l) => l.category === 'Inspiring Story').length,
      foundations: list.filter((l) => l.category === 'Foundations' || l.category === 'Worship').length,
      character: list.filter((l) => l.category.includes('Manners') || l.category.includes('Character')).length,
    };
  });
  readonly activeSurah = computed(() => this.hifzMission()?.activeSurah || null);
  readonly currentAyah = computed<HifzAyahItem | null>(() => {
    const surah = this.activeSurah();
    if (!surah || surah.ayat.length === 0) return null;
    return (
      surah.ayat.find((a) => a.number === this.selectedAyahNumber()) ||
      this.hifzMission()?.todaysNewAyat?.[0] ||
      surah.ayat[0]
    );
  });
  readonly currentAyahWords = computed<string[]>(() => {
    const text = this.currentAyah()?.arabic || '';
    return text.split(/\s+/).filter(Boolean);
  });
  readonly totalArabicWordCount = computed<number>(
    () => this.currentAyahWords().filter((w) => this.isArabicWordToken(w)).length
  );
  readonly practicedWordCount = computed<number>(() => this.practicedWordIndices().size);

  readonly selectedLetter = computed<ArabicLetterItem | null>(() => {
    const list = this.overview()?.alphabet || [];
    return list.find((l) => l.id === this.selectedLetterId()) || list[0] || null;
  });

  readonly activeTraceDisplay = computed<string>(() => {
    const l = this.selectedLetter();
    if (!l) return '';
    const h = this.activeHarakat();
    if (h === 'fatha') return l.harakat.fatha.text;
    if (h === 'kasra') return l.harakat.kasra.text;
    if (h === 'damma') return l.harakat.damma.text;
    return l.letter;
  });

  private audioEl: HTMLAudioElement | null = null;
  private arabicAudioEl: HTMLAudioElement | null = null;
  private readonly arabicAudioCache = new Map<string, string>();
  private blendSequenceToken = 0;
  private repeatStudioToken = 0;
  private wordTapToken = 0;
  private pauseTimer: ReturnType<typeof setTimeout> | null = null;
  private wordRepeatTimer: ReturnType<typeof setTimeout> | null = null;
  private audioRafId: number | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private storyMediaRecorder: MediaRecorder | null = null;
  private storyMediaStream: MediaStream | null = null;
  private storyAudioChunks: BlobPart[] = [];
  private storyTimerHandle: ReturnType<typeof setInterval> | null = null;
  private storyRecordingStartedAt = 0;
  private storyShouldAutoSubmit = false;
  private storyListenToken = 0;
  private isDrawing = false;
  private lastLoadedStudentId = 0;

  constructor() {
    effect(() => {
      const studentId = this.activeStudent()?.id || 0;
      if (studentId > 0 && studentId !== this.lastLoadedStudentId) {
        this.lastLoadedStudentId = studentId;
        this.loadOverview(studentId);
      }
    });
  }

  ngOnInit(): void {
    this.platformConfig.ensureConfigLoaded().subscribe();
    const studentId = this.activeStudent()?.id || 0;
    if (studentId > 0 && studentId !== this.lastLoadedStudentId) {
      this.lastLoadedStudentId = studentId;
      this.loadOverview(studentId);
    }
  }

  ngOnDestroy(): void {
    this.blendSequenceToken++;
    this.stopRepeatStudio();
    this.stopAudioPlayback();
    this.stopArabicAudio();
    this.stopStoryListen();
    this.stopStoryRecording(false);
    this.clearStoryRecording();
    this.voiceService.stop();
    this.stopSelfRecording();
    this.clearSelfRecordingUrl();
    for (const url of this.arabicAudioCache.values()) {
      URL.revokeObjectURL(url);
    }
    this.arabicAudioCache.clear();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  loadOverview(studentId: number): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.islamicService.getOverview(studentId).subscribe({
      next: (data) => {
        this.isLoading.set(false);
        this.overview.set(data);
        const firstNew = data.hifz.mission.todaysNewAyat[0];
        this.selectedAyahNumber.set(firstNew ? firstNew.number : 1);
        const assignedQaida = data.assignment?.assignedQaidaId;
        if (assignedQaida) {
          this.selectedQaidaLevelId.set(assignedQaida);
        } else if (data.qaida && data.qaida.length > 0) {
          const currentExists = data.qaida.some((q) => q.id === this.selectedQaidaLevelId());
          if (!currentExists) {
            const firstUnmastered = data.qaida.find((q) => !q.mastered) || data.qaida[0];
            this.selectedQaidaLevelId.set(firstUnmastered.id);
          }
        }
        const assignedLesson = data.assignment?.assignedLessonSlug;
        if (assignedLesson) {
          this.selectedLessonSlug.set(assignedLesson);
          const match = data.lessons.find((l) => l.slug === assignedLesson);
          if (match) this.storyFullView.set(match.category === 'Inspiring Story');
        } else if (data.lessons && data.lessons.length > 0) {
          const exists = data.lessons.some((l) => l.slug === this.selectedLessonSlug());
          if (!exists) {
            const firstUnreadStory =
              data.lessons.find((l) => l.category === 'Inspiring Story' && !l.completed) ||
              data.lessons.find((l) => !l.completed) ||
              data.lessons[0];
            this.selectedLessonSlug.set(firstUnreadStory.slug);
            this.storyFullView.set(firstUnreadStory.category === 'Inspiring Story');
          }
        }
        this.resetRecallForAyah();
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Could not load Islamic Studies right now. Please try again.'
        );
      },
    });
  }

  setTab(tab: IslamicTab): void {
    this.blendSequenceToken++;
    this.isBlendingSequence.set(false);
    this.qaidaActivePieceIndex.set(-1);
    this.stopRepeatStudio();
    this.stopAudioPlayback();
    this.stopArabicAudio();
    this.stopStoryListen();
    this.stopStoryRecording(false);
    this.voiceService.stop();
    this.activeTab.set(tab);
    this.noticeMessage.set(null);
    if (tab === 'alphabet') {
      setTimeout(() => this.resetTraceCanvas(), 40);
    }
  }

  // =========================================================================
  // Tutor Balal "Teach Me First" Illustrated Voice Mini-Lessons
  // =========================================================================

  teachCurrentAyah(): void {
    const ayah = this.currentAyah();
    const student = this.activeStudent();
    if (!ayah || !student?.id) return;
    this.stopAudioPlayback();
    this.teacherExplainer.openLesson({
      studentId: student.id,
      mode: 'islamic_hifz',
      topicTitle: `${ayah.surahName} — Ayat ${ayah.number}`,
      contextText: `Arabic: ${ayah.arabic}\nTransliteration: ${ayah.transliteration}\nMeaning: ${ayah.english}`,
      gradeLevel: student.gradeLevel,
    });
  }

  teachCurrentLetter(): void {
    const l = this.selectedLetter();
    const student = this.activeStudent();
    if (!l || !student?.id) return;
    this.stopArabicAudio();
    this.teacherExplainer.openLesson({
      studentId: student.id,
      mode: 'arabic_letter',
      topicTitle: `${l.name} (${l.letter})`,
      contextText: [
        `Letter: ${l.letter} (${l.name} / ${l.arabicName})`,
        `Sound guide: ${l.soundGuide}`,
        `Forms: Alone ${l.forms.isolated}, Start ${l.forms.initial}, Middle ${l.forms.medial}, End ${l.forms.final}`,
        `Harakat: Fatha ${l.harakat.fatha.text} (${l.harakat.fatha.sound}), Kasra ${l.harakat.kasra.text} (${l.harakat.kasra.sound}), Damma ${l.harakat.damma.text} (${l.harakat.damma.sound})`,
        `Example word: ${l.exampleWord.arabic} (${l.exampleWord.transliteration} = ${l.exampleWord.meaning})`,
      ].join('\n'),
      gradeLevel: student.gradeLevel,
    });
  }

  teachIslamicLesson(lesson: IslamicLesson): void {
    const student = this.activeStudent();
    if (!student?.id) return;
    const summaryText = lesson.slides
      .map((s) => `${s.title} (${s.arabic} / ${s.transliteration}): ${s.body}`)
      .join('\n');
    this.teacherExplainer.openLesson({
      studentId: student.id,
      mode: 'islamic_lesson',
      topicTitle: lesson.title,
      contextText: summaryText,
      gradeLevel: student.gradeLevel,
    });
  }

  teachDua(dua: DailyDuaItem): void {
    const student = this.activeStudent();
    if (!student?.id) return;
    this.stopArabicAudio();
    this.teacherExplainer.openLesson({
      studentId: student.id,
      mode: 'islamic_lesson',
      topicTitle: `Dua: ${dua.title}`,
      contextText: `Occasion: ${dua.occasion}\nArabic: ${dua.arabic}\nTransliteration: ${dua.transliteration}\nMeaning: ${dua.english}`,
      gradeLevel: student.gradeLevel,
    });
  }

  openAssignedSurah(): void {
    const surahNum = this.parentAssignment()?.assignedSurahNumber;
    if (!surahNum) return;
    this.setTab('hifz');
    if (this.activeSurah()?.surahNumber !== surahNum) {
      this.selectSurah(surahNum);
    }
  }

  openAssignedLesson(): void {
    const slug = this.parentAssignment()?.assignedLessonSlug;
    if (!slug) return;
    const lesson = (this.overview()?.lessons || []).find((l) => l.slug === slug);
    if (!lesson) return;
    this.setTab('lessons');
    this.openLesson(lesson);
  }

  openAssignedQaida(): void {
    const qaidaId = this.parentAssignment()?.assignedQaidaId;
    if (!qaidaId) return;
    this.setTab('qaida');
    this.selectQaidaLevel(qaidaId);
  }

  teachQaidaLevel(): void {
    const level = this.activeQaidaLevel();
    const student = this.activeStudent();
    if (!level || !student?.id) return;
    this.stopArabicAudio();
    const sampleWords = level.words
      .slice(0, 4)
      .map(
        (w) =>
          `${w.pieces.map((p) => p.arabic).join(' + ')} = ${w.arabic} (${w.transliteration}, "${w.meaning}")`
      )
      .join('\n');
    this.teacherExplainer.openLesson({
      studentId: student.id,
      mode: 'arabic_reading',
      topicTitle: `${level.badge}: ${level.title}`,
      contextText: `Rule: ${level.ruleTitle}\n${level.ruleSummary}\nTip: ${level.tip}\nWords:\n${sampleWords}`,
      gradeLevel: student.gradeLevel,
    });
  }

  // =========================================================================
  // Daily 1–2 Ayat Hifz Studio
  // =========================================================================

  setDailyGoal(goal: 1 | 2): void {
    const studentId = this.activeStudent().id;
    if (!studentId || this.isAssignmentLocked()) return;
    this.islamicService.updateSettings({ studentId, dailyAyatGoal: goal }).subscribe({
      next: (res) => {
        this.overview.update((curr) =>
          curr
            ? { ...curr, settings: res.settings, hifz: { ...curr.hifz, mission: res.mission } }
            : curr
        );
        this.noticeMessage.set(
          goal === 1
            ? '🌱 Daily goal set to 1 Ayat per day — calm, steady memorization!'
            : '🚀 Daily goal set to 2 Ayat per day!'
        );
      },
    });
  }

  setReciter(reciterId: string): void {
    const studentId = this.activeStudent().id;
    if (!studentId) return;
    this.stopAudioPlayback();
    this.islamicService.updateSettings({ studentId, reciterId }).subscribe({
      next: (res) => {
        this.overview.update((curr) =>
          curr
            ? { ...curr, settings: res.settings, hifz: { ...curr.hifz, mission: res.mission } }
            : curr
        );
      },
    });
  }

  selectSurah(surahNumber: number): void {
    const studentId = this.activeStudent().id;
    if (!studentId) return;
    const lockedSurah = this.parentAssignment()?.assignedSurahNumber;
    if (this.isAssignmentLocked() && lockedSurah && surahNumber !== lockedSurah) {
      this.noticeMessage.set(
        '🔒 Your parent assigned this Surah for you right now. Ask Mom or Dad in the Parent Dashboard to switch!'
      );
      return;
    }
    this.stopAudioPlayback();
    this.islamicService.updateSettings({ studentId, activeSurahNumber: surahNumber }).subscribe({
      next: (res) => {
        this.overview.update((curr) =>
          curr
            ? { ...curr, settings: res.settings, hifz: { ...curr.hifz, mission: res.mission } }
            : curr
        );
        const nextAyah = res.mission.todaysNewAyat[0] || res.mission.activeSurah.ayat[0];
        if (nextAyah) {
          this.selectedAyahNumber.set(nextAyah.number);
          this.resetRecallForAyah();
        }
      },
    });
  }

  selectAyah(ayahNumber: number): void {
    this.stopAudioPlayback();
    this.selectedAyahNumber.set(ayahNumber);
    this.resetRecallForAyah();
  }

  setRecallStage(stage: RecallStage): void {
    this.recallStage.set(stage);
    this.revealedWords.set(new Set());
  }

  toggleWordReveal(idx: number): void {
    this.revealedWords.update((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  }

  isWordRevealed(idx: number): boolean {
    return this.revealedWords().has(idx);
  }

  private resetRecallForAyah(): void {
    this.recallStage.set('read');
    this.revealedWords.set(new Set());
    this.completedRepeatsForAyah.set(0);
    this.hifzEvaluation.set(null);
    this.clearSelfRecordingUrl();
    this.micError.set(null);
  }

  playCurrentAyahLoop(): void {
    const ayah = this.currentAyah();
    if (!ayah) return;
    if (this.isPlayingAudio() || this.isTeacherPausing()) {
      this.stopAudioPlayback();
      return;
    }

    this.isChaining.set(false);
    this.activeChainIndex.set(-1);
    this.currentRepeat.set(1);
    this.playSingleAudio(ayah.audioUrl, () => {
      this.completedRepeatsForAyah.update((n) => n + 1);
      const target = this.repeatTarget();
      const done = this.currentRepeat();
      const shouldContinue = target === 0 || done < target;

      if (!shouldContinue) {
        this.isPlayingAudio.set(false);
        this.isTeacherPausing.set(false);
        this.currentRepeat.set(0);
        return;
      }

      const scheduleNext = () => {
        this.isTeacherPausing.set(false);
        this.currentRepeat.update((n) => n + 1);
        this.playSingleAudio(ayah.audioUrl, () => {
          // Re-enter loop cleanly via helper
          this.handleLoopStepDone(ayah.audioUrl);
        });
      };

      if (this.teacherPauseEnabled()) {
        this.isPlayingAudio.set(false);
        this.isTeacherPausing.set(true);
        const pauseMs = Math.max(2500, Math.min(7000, Math.round((this.audioEl?.duration || 3.5) * 1150)));
        this.pauseTimer = setTimeout(scheduleNext, pauseMs);
      } else {
        this.pauseTimer = setTimeout(scheduleNext, 450);
      }
    });
  }

  private handleLoopStepDone(audioUrl: string): void {
    this.completedRepeatsForAyah.update((n) => n + 1);
    const target = this.repeatTarget();
    const done = this.currentRepeat();
    if (target !== 0 && done >= target) {
      this.isPlayingAudio.set(false);
      this.isTeacherPausing.set(false);
      this.currentRepeat.set(0);
      return;
    }

    const runNext = () => {
      this.isTeacherPausing.set(false);
      this.currentRepeat.update((n) => n + 1);
      this.playSingleAudio(audioUrl, () => this.handleLoopStepDone(audioUrl));
    };

    if (this.teacherPauseEnabled()) {
      this.isPlayingAudio.set(false);
      this.isTeacherPausing.set(true);
      const pauseMs = Math.max(2500, Math.min(7000, Math.round((this.audioEl?.duration || 3.5) * 1150)));
      this.pauseTimer = setTimeout(runNext, pauseMs);
    } else {
      this.pauseTimer = setTimeout(runNext, 450);
    }
  }

  playChainTogether(): void {
    const chain = this.hifzMission()?.chainAyat || [];
    if (chain.length === 0) return;
    if (this.isChaining()) {
      this.stopAudioPlayback();
      return;
    }
    this.stopAudioPlayback();
    this.isChaining.set(true);
    this.playChainIndex(chain, 0);
  }

  private playChainIndex(chain: HifzAyahItem[], idx: number): void {
    if (!this.isChaining() || idx >= chain.length) {
      this.isChaining.set(false);
      this.activeChainIndex.set(-1);
      this.isPlayingAudio.set(false);
      this.resetWordHighlight();
      return;
    }
    this.activeChainIndex.set(idx);
    this.selectedAyahNumber.set(chain[idx].number);
    this.scrollAyahPillIntoView(chain[idx].number);
    this.playSingleAudio(chain[idx].audioUrl, () => {
      this.pauseTimer = setTimeout(() => this.playChainIndex(chain, idx + 1), 650);
    });
  }

  playFullSurah(): void {
    const allAyat = this.hifzMission()?.activeSurah.ayat || [];
    if (allAyat.length === 0) return;
    if (this.isPlayingFullSurah()) {
      this.stopAudioPlayback();
      return;
    }
    this.stopAudioPlayback();
    this.isPlayingFullSurah.set(true);
    this.playFullSurahIndex(allAyat, 0);
  }

  private playFullSurahIndex(allAyat: HifzAyahItem[], idx: number): void {
    if (!this.isPlayingFullSurah() || idx >= allAyat.length) {
      this.isPlayingFullSurah.set(false);
      this.isPlayingAudio.set(false);
      this.resetWordHighlight();
      return;
    }
    this.selectedAyahNumber.set(allAyat[idx].number);
    this.scrollAyahPillIntoView(allAyat[idx].number);
    this.playSingleAudio(allAyat[idx].audioUrl, () => {
      this.pauseTimer = setTimeout(() => this.playFullSurahIndex(allAyat, idx + 1), 500);
    });
  }

  private scrollAyahPillIntoView(ayahNumber: number): void {
    if (typeof document === 'undefined') return;
    setTimeout(() => {
      document
        .getElementById(`ayah-pill-${ayahNumber}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }, 30);
  }

  playReviewAyah(item: HifzAyahItem): void {
    this.stopAudioPlayback();
    this.playSingleAudio(item.audioUrl, () => {
      this.isPlayingAudio.set(false);
    });
  }

  isArabicWordToken(token: string): boolean {
    return /[\u0621-\u064A\u0671]/.test(String(token || ''));
  }

  resetPracticedWords(): void {
    this.clearTappedWordState(true);
    this.stopArabicAudio();
  }

  /**
   * Restarts playback cleanly from the beginning of the current full Ayat
   * (used by the Repeat button in the word-by-word bar).
   */
  replayCurrentAyahFromStart(): void {
    const ayah = this.currentAyah();
    if (!ayah?.audioUrl) return;
    this.stopAudioPlayback(true);
    this.stopArabicAudio();
    this.tappedWordIndex.set(-1);
    this.tappedWordText.set('');
    this.currentRepeat.set(1);
    this.playSingleAudio(ayah.audioUrl, () => {
      this.isPlayingAudio.set(false);
      this.currentRepeat.set(0);
    });
  }

  tapAyahWord(index: number, word: string): void {
    const clean = String(word || '').trim();
    if (!clean || !this.isArabicWordToken(clean)) return;

    const ayah = this.currentAyah();
    // Stop any running full-ayah audio without erasing already-practiced words in this Ayah
    this.stopAudioPlayback(true);
    this.stopArabicAudio();
    this.isCombiningAyah.set(false);
    const myToken = ++this.wordTapToken;

    this.tappedWordIndex.set(index);
    this.tappedWordText.set(clean);

    // Track this word as practiced; if all words were already completed, start a fresh pass
    const totalWords = this.totalArabicWordCount();
    const prevSet = this.practicedWordIndices();
    const nextSet = prevSet.size >= totalWords ? new Set<number>() : new Set(prevSet);
    nextSet.add(index);
    this.practicedWordIndices.set(nextSet);

    const shouldCombineAfterWord = Boolean(ayah?.audioUrl) && totalWords > 0 && nextSet.size >= totalWords;

    const playCombinedPass = (pass: number) => {
      if (this.wordTapToken !== myToken || !ayah?.audioUrl) return;
      this.isCombiningAyah.set(true);
      this.combineRepeatStep.set(pass);
      this.tappedWordIndex.set(-1);
      this.playSingleAudio(
        ayah.audioUrl,
        () => {
          if (this.wordTapToken !== myToken) return;
          if (pass < 2) {
            this.isPlayingAudio.set(false);
            this.wordRepeatTimer = setTimeout(() => playCombinedPass(2), 750);
          } else {
            this.isPlayingAudio.set(false);
            this.isCombiningAyah.set(false);
            this.combineRepeatStep.set(0);
          }
        },
        true
      );
    };

    const triggerCombineIfReady = () => {
      if (this.wordTapToken !== myToken || !shouldCombineAfterWord || !ayah?.audioUrl) return;
      this.wordRepeatTimer = setTimeout(() => playCombinedPass(1), 550);
    };

    const playWordOnce = (blobUrl: string) => {
      if (this.wordTapToken !== myToken) return;
      this.stopArabicAudio();
      const audio = new Audio(blobUrl);
      audio.playbackRate = Math.min(1, Math.max(0.75, this.playbackSpeed()));
      this.arabicAudioEl = audio;
      this.isSpeakingArabic.set(true);

      audio.onended = () => {
        this.isSpeakingArabic.set(false);
        triggerCombineIfReady();
      };
      audio.onerror = () => {
        this.isSpeakingArabic.set(false);
        this.speakArabicBrowserFallback(clean, '');
        triggerCombineIfReady();
      };
      audio.play().catch(() => {
        this.isSpeakingArabic.set(false);
        this.speakArabicBrowserFallback(clean, '');
        triggerCombineIfReady();
      });
    };

    const cachedUrl = this.arabicAudioCache.get(clean);
    if (cachedUrl) {
      playWordOnce(cachedUrl);
      return;
    }

    this.isSpeakingArabic.set(true);
    this.islamicService.synthesizeArabicSpeech(clean).subscribe({
      next: (blob) => {
        if (this.wordTapToken !== myToken) return;
        if (!blob || blob.size < 100) {
          this.isSpeakingArabic.set(false);
          this.speakArabicBrowserFallback(clean, '');
          triggerCombineIfReady();
          return;
        }
        const url = URL.createObjectURL(blob);
        this.arabicAudioCache.set(clean, url);
        playWordOnce(url);
      },
      error: () => {
        if (this.wordTapToken !== myToken) return;
        this.isSpeakingArabic.set(false);
        this.speakArabicBrowserFallback(clean, '');
        triggerCombineIfReady();
      },
    });
  }

  private clearTappedWordState(clearPracticed = true): void {
    this.wordTapToken += 1;
    if (this.wordRepeatTimer) {
      clearTimeout(this.wordRepeatTimer);
      this.wordRepeatTimer = null;
    }
    this.tappedWordIndex.set(-1);
    this.tappedWordText.set('');
    this.isCombiningAyah.set(false);
    this.combineRepeatStep.set(0);
    if (clearPracticed) {
      this.practicedWordIndices.set(new Set());
    }
  }

  private startAudioProgressTracker(audio: HTMLAudioElement): void {
    this.stopAudioProgressTracker();
    const tick = () => {
      if (this.audioEl !== audio || audio.paused || audio.ended) return;
      const dur = audio.duration;
      if (Number.isFinite(dur) && dur > 0) {
        const ratio = Math.max(0, Math.min(1, audio.currentTime / dur));
        this.audioProgressPct.set(Math.round(ratio * 100));
      }
      this.audioRafId = requestAnimationFrame(tick);
    };
    this.audioRafId = requestAnimationFrame(tick);
  }

  private stopAudioProgressTracker(): void {
    if (this.audioRafId !== null) {
      cancelAnimationFrame(this.audioRafId);
      this.audioRafId = null;
    }
  }

  private resetWordHighlight(): void {
    this.stopAudioProgressTracker();
    this.audioProgressPct.set(0);
  }

  private playSingleAudio(url: string, onEnded: () => void, preserveCombinedState = false): void {
    if (!preserveCombinedState) {
      this.clearTappedWordState(false);
    }
    this.stopArabicAudio();
    this.stopAudioProgressTracker();
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.onended = null;
      this.audioEl.onerror = null;
    }
    const audio = new Audio(url);
    audio.currentTime = 0;
    audio.playbackRate = this.playbackSpeed();
    this.audioEl = audio;
    this.isPlayingAudio.set(true);
    this.audioProgressPct.set(0);

    audio.onended = () => {
      this.resetWordHighlight();
      onEnded();
    };
    audio.onerror = () => {
      this.resetWordHighlight();
      this.isPlayingAudio.set(false);
      this.isTeacherPausing.set(false);
      this.isChaining.set(false);
      this.isPlayingFullSurah.set(false);
      this.isCombiningAyah.set(false);
      this.errorMessage.set('Could not load recitation audio right now. Check your internet connection.');
    };
    audio
      .play()
      .then(() => this.startAudioProgressTracker(audio))
      .catch(() => {
        this.resetWordHighlight();
        this.isPlayingAudio.set(false);
        this.isChaining.set(false);
        this.isPlayingFullSurah.set(false);
        this.isCombiningAyah.set(false);
      });
  }

  stopAudioPlayback(preservePracticed = false): void {
    this.clearTappedWordState(!preservePracticed);
    this.resetWordHighlight();
    if (this.pauseTimer) {
      clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.onended = null;
      this.audioEl.onerror = null;
      this.audioEl = null;
    }
    this.isPlayingAudio.set(false);
    this.isTeacherPausing.set(false);
    this.isChaining.set(false);
    this.isPlayingFullSurah.set(false);
    this.isCombiningAyah.set(false);
    this.activeChainIndex.set(-1);
    this.currentRepeat.set(0);
  }

  // Browser mic recording: 'self' stays 100% local, 'ai' checks Hifz ayat, 'qaida' checks joined Arabic word,
  // 'phrase_self'/'phrase_ai' records or checks Azan/Iqamat Repeat & Learn lines
  async toggleSelfRecording(
    mode: 'self' | 'ai' | 'qaida' | 'phrase_self' | 'phrase_ai' = 'self'
  ): Promise<void> {
    this.micError.set(null);
    this.qaidaMicError.set(null);
    this.repeatPhraseMicError.set(null);
    if (this.isRecordingSelf()) {
      this.stopSelfRecording();
      return;
    }
    if (mode === 'ai' && !this.showHifzRecitationCheck()) {
      return;
    }
    this.stopRepeatStudio();
    this.stopAudioPlayback();
    this.stopArabicAudio();
    this.clearSelfRecordingUrl();
    if (mode === 'ai') {
      this.hifzEvaluation.set(null);
    } else if (mode === 'qaida') {
      this.qaidaEvaluation.set(null);
    } else if (mode === 'phrase_ai' || mode === 'phrase_self') {
      this.repeatPhraseEvaluation.set(null);
    }
    this.recordingMode.set(mode);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const msg = 'Microphone recording is not supported in this browser.';
      if (mode === 'qaida') this.qaidaMicError.set(msg);
      else if (mode === 'phrase_self' || mode === 'phrase_ai') this.repeatPhraseMicError.set(msg);
      else this.micError.set(msg);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = this.pickSupportedAudioMime();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      this.recordedChunks = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.recordedChunks.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const mimeType = recorder.mimeType || preferredMime || '';
        const blob = mimeType
          ? new Blob(this.recordedChunks, { type: mimeType })
          : new Blob(this.recordedChunks);
        this.isRecordingSelf.set(false);
        if (blob.size < 400) {
          const shortMsg = 'Recording was too short to hear — tap Record and read aloud clearly for a second or two!';
          if (this.recordingMode() === 'qaida') this.qaidaMicError.set(shortMsg);
          else if (this.recordingMode() === 'phrase_self' || this.recordingMode() === 'phrase_ai') {
            this.repeatPhraseMicError.set(shortMsg);
          } else if (this.recordingMode() === 'ai') this.micError.set(shortMsg);
          return;
        }
        const url = URL.createObjectURL(blob);
        this.selfRecordingUrl.set(url);
        if (this.recordingMode() === 'ai') {
          this.submitAiRecitationCheck(blob);
        } else if (this.recordingMode() === 'qaida') {
          this.submitQaidaWordCheck(blob);
        } else if (this.recordingMode() === 'phrase_ai') {
          this.submitLessonPhraseCheck(blob);
        }
      };
      this.mediaRecorder = recorder;
      recorder.start();
      this.isRecordingSelf.set(true);
    } catch {
      const msg = 'Please allow microphone access to record your reading.';
      if (mode === 'qaida') this.qaidaMicError.set(msg);
      else if (mode === 'phrase_self' || mode === 'phrase_ai') this.repeatPhraseMicError.set(msg);
      else this.micError.set(msg);
      this.isRecordingSelf.set(false);
    }
  }

  private submitLessonPhraseCheck(audioBlob: Blob): void {
    const lesson = this.activeLesson();
    const line = this.activeRepeatLine();
    const studentId = this.activeStudent().id;
    if (!lesson || !line || !studentId) return;

    this.isCheckingRepeatPhrase.set(true);
    this.repeatPhraseMicError.set(null);
    this.islamicService
      .evaluateLessonPhrase({
        studentId,
        slug: lesson.slug,
        lineId: line.id,
        audioBlob,
      })
      .subscribe({
        next: (result) => {
          this.isCheckingRepeatPhrase.set(false);
          this.repeatPhraseEvaluation.set(result);
          if (result.passed) {
            this.markRepeatLinePracticed(line.id);
            this.celebrationService.celebrateQuickWin(
              `MashaAllah, ${this.activeStudent().name}! Beautiful recitation (${result.accuracyPct}% match)!`
            );
          }
        },
        error: (err) => {
          this.isCheckingRepeatPhrase.set(false);
          this.repeatPhraseMicError.set(
            err?.error?.error || 'Could not check your recitation right now. Listen & try again!'
          );
        },
      });
  }

  private submitQaidaWordCheck(audioBlob: Blob): void {
    const level = this.activeQaidaLevel();
    const word = this.activeQaidaWord();
    const studentId = this.activeStudent().id;
    if (!level || !word || !studentId) return;

    this.isCheckingQaidaWord.set(true);
    this.qaidaMicError.set(null);
    this.islamicService
      .evaluateQaidaWord({
        studentId,
        levelId: level.id,
        wordId: word.id,
        audioBlob,
      })
      .subscribe({
        next: (result) => {
          this.isCheckingQaidaWord.set(false);
          this.qaidaEvaluation.set(result);
          if (result.passed) {
            this.celebrationService.celebrateQuickWin(
              `MashaAllah, ${this.activeStudent().name}! Great reading of "${word.arabic}" (${result.accuracyPct}% match)!`
            );
          }
        },
        error: (err) => {
          this.isCheckingQaidaWord.set(false);
          this.qaidaMicError.set(
            err?.error?.error || 'Could not check your reading right now. Tap Hear Word and try again!'
          );
        },
      });
  }

  private submitAiRecitationCheck(audioBlob: Blob): void {
    const ayah = this.currentAyah();
    const studentId = this.activeStudent().id;
    if (!ayah || !studentId) return;

    this.isCheckingRecitation.set(true);
    this.micError.set(null);
    this.islamicService
      .evaluateHifzRecitation({
        studentId,
        surahNumber: ayah.surahNumber,
        ayahNumber: ayah.number,
        audioBlob,
      })
      .subscribe({
        next: (result) => {
          this.isCheckingRecitation.set(false);
          this.hifzEvaluation.set(result);
          if (result.autoMemorized && result.starsAwarded) {
            this.dashboardService.loadStudents().subscribe();
            this.loadOverview(studentId);
            if (result.surahCompletedNow) {
              this.celebrationService.celebrateBigWin({
                title: `MashaAllah, ${this.activeStudent().name}!`,
                subtitle: `${result.accuracyPct}% match — you completed ${ayah.surahName}! (+${result.starsAwarded} ⭐)`,
                spokenPhrase: `MashaAllah ${this.activeStudent().name}! You completed the entire Surah!`,
              });
            } else {
              this.celebrationService.celebrateQuickWin(
                `MashaAllah, ${this.activeStudent().name}! ${result.accuracyPct}% match — Ayat ${ayah.number} saved (+${result.starsAwarded} ⭐)!`
              );
            }
          } else if (result.passed) {
            this.celebrationService.celebrateQuickWin(
              `MashaAllah, ${this.activeStudent().name}! ${result.accuracyPct}% recitation match!`
            );
          }
        },
        error: (err) => {
          this.isCheckingRecitation.set(false);
          this.micError.set(
            err?.error?.error || 'Could not run AI recitation check right now. Try again or listen back locally!'
          );
        },
      });
  }

  private stopSelfRecording(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore
      }
    }
    this.mediaRecorder = null;
  }

  private clearSelfRecordingUrl(): void {
    const prev = this.selfRecordingUrl();
    if (prev) {
      URL.revokeObjectURL(prev);
      this.selfRecordingUrl.set(null);
    }
  }

  markCurrentAyahMemorized(): void {
    const ayah = this.currentAyah();
    const studentId = this.activeStudent().id;
    if (!ayah || !studentId || this.isSavingHifz()) return;

    this.stopAudioPlayback();
    this.isSavingHifz.set(true);
    this.errorMessage.set(null);

    this.islamicService
      .completeHifzAyat({
        studentId,
        surahNumber: ayah.surahNumber,
        ayahNumber: ayah.number,
        repetitions: Math.max(1, this.completedRepeatsForAyah() || this.repeatTarget() || 3),
        isReview: Boolean(ayah.memorized),
      })
      .subscribe({
        next: (res) => {
          this.isSavingHifz.set(false);
          this.dashboardService.loadStudents().subscribe();
          this.loadOverview(studentId);

          if (res.surahCompletedNow) {
            this.celebrationService.celebrateBigWin({
              title: `MashaAllah, ${this.activeStudent().name}!`,
              subtitle: `You memorized all of ${ayah.surahName}! (+${res.starsAwarded} ⭐)`,
              spokenPhrase: `MashaAllah ${this.activeStudent().name}! You memorized the entire Surah!`,
            });
          } else {
            this.celebrationService.celebrateQuickWin(
              `MashaAllah! Ayat ${ayah.number} saved (+${res.starsAwarded} ⭐). Review scheduled in ${res.nextReviewInDays} day(s)!`
            );
          }
        },
        error: (err) => {
          this.isSavingHifz.set(false);
          this.errorMessage.set(err?.error?.error || 'Could not save memorization progress.');
        },
      });
  }

  completeReviewAyah(item: HifzAyahItem): void {
    const studentId = this.activeStudent().id;
    if (!studentId || this.isSavingHifz()) return;
    this.isSavingHifz.set(true);
    this.islamicService
      .completeHifzAyat({
        studentId,
        surahNumber: item.surahNumber,
        ayahNumber: item.number,
        repetitions: 1,
        isReview: true,
      })
      .subscribe({
        next: (res) => {
          this.isSavingHifz.set(false);
          this.dashboardService.loadStudents().subscribe();
          this.loadOverview(studentId);
          this.noticeMessage.set(
            `✅ Reviewed ${item.surahName} Ayat ${item.number}! (+${res.starsAwarded} ⭐ • Next review in ${res.nextReviewInDays} days)`
          );
        },
        error: () => this.isSavingHifz.set(false),
      });
  }

  // =========================================================================
  // Arabic Alphabet Studio (28 Letters + Forms + Harakat + Tracing + Quiz)
  // =========================================================================

  selectLetter(item: ArabicLetterItem): void {
    this.selectedLetterId.set(item.id);
    this.activeHarakat.set('base');
    this.alphabetQuizMode.set(false);
    this.speakArabic(item.arabicName, item.name);
    setTimeout(() => this.resetTraceCanvas(), 30);
  }

  selectHarakat(kind: 'base' | 'fatha' | 'kasra' | 'damma'): void {
    const l = this.selectedLetter();
    if (!l) return;
    this.activeHarakat.set(kind);
    if (kind === 'base') {
      this.speakArabic(l.arabicName, l.name);
    } else {
      this.speakArabic(l.harakat[kind].text, l.harakat[kind].sound);
    }
    setTimeout(() => this.resetTraceCanvas(), 30);
  }

  private stopArabicAudio(): void {
    if (this.arabicAudioEl) {
      this.arabicAudioEl.pause();
      this.arabicAudioEl.onended = null;
      this.arabicAudioEl.onerror = null;
      this.arabicAudioEl = null;
    }
    this.isSpeakingArabic.set(false);
  }

  private playCachedArabicBlobUrl(url: string, fallbackArabic: string, fallbackEnglish: string): void {
    this.stopArabicAudio();
    const audio = new Audio(url);
    this.arabicAudioEl = audio;
    this.isSpeakingArabic.set(true);
    audio.onended = () => this.isSpeakingArabic.set(false);
    audio.onerror = () => {
      this.isSpeakingArabic.set(false);
      this.speakArabicBrowserFallback(fallbackArabic, fallbackEnglish);
    };
    audio.play().catch(() => {
      this.isSpeakingArabic.set(false);
      this.speakArabicBrowserFallback(fallbackArabic, fallbackEnglish);
    });
  }

  private speakArabicBrowserFallback(arabicText: string, fallbackEnglish = ''): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const voices = window.speechSynthesis.getVoices();
      const arabicVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
      const utter = new SpeechSynthesisUtterance(
        arabicVoice ? arabicText : fallbackEnglish || arabicText
      );
      utter.lang = arabicVoice ? arabicVoice.lang : 'en-US';
      if (arabicVoice) utter.voice = arabicVoice;
      utter.rate = 0.8;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech errors
    }
  }

  speakArabic(arabicText: string, fallbackEnglish = ''): void {
    const clean = String(arabicText || '').trim();
    if (!clean) return;
    this.stopArabicAudio();

    const cachedUrl = this.arabicAudioCache.get(clean);
    if (cachedUrl) {
      this.playCachedArabicBlobUrl(cachedUrl, clean, fallbackEnglish);
      return;
    }

    this.isSpeakingArabic.set(true);
    this.islamicService.synthesizeArabicSpeech(clean).subscribe({
      next: (blob) => {
        if (!blob || blob.size < 100) {
          this.isSpeakingArabic.set(false);
          this.speakArabicBrowserFallback(clean, fallbackEnglish);
          return;
        }
        const url = URL.createObjectURL(blob);
        this.arabicAudioCache.set(clean, url);
        this.playCachedArabicBlobUrl(url, clean, fallbackEnglish);
      },
      error: () => {
        this.isSpeakingArabic.set(false);
        this.speakArabicBrowserFallback(clean, fallbackEnglish);
      },
    });
  }

  resetTraceCanvas(): void {
    const canvas = this.traceCanvasRef?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle baseline & guide glyph for kids to trace over
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(16, canvas.height * 0.68);
    ctx.lineTo(canvas.width - 16, canvas.height * 0.68);
    ctx.stroke();
    ctx.setLineDash([]);

    const glyph = this.activeTraceDisplay();
    if (glyph) {
      ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
      ctx.font = '700 116px "Noto Naskh Arabic", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyph, canvas.width / 2, canvas.height * 0.52);
    }
    this.hasTracedStroke.set(false);
  }

  onTracePointerDown(ev: PointerEvent): void {
    const canvas = this.traceCanvasRef?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(ev.pointerId);
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((ev.clientY - rect.top) / rect.height) * canvas.height;
    this.isDrawing = true;
    this.hasTracedStroke.set(true);
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  onTracePointerMove(ev: PointerEvent): void {
    if (!this.isDrawing) return;
    const canvas = this.traceCanvasRef?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((ev.clientY - rect.top) / rect.height) * canvas.height;
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  onTracePointerUp(): void {
    this.isDrawing = false;
  }

  saveLetterPractice(mastered = true): void {
    const l = this.selectedLetter();
    const studentId = this.activeStudent().id;
    if (!l || !studentId || this.isSavingLetter()) return;

    this.isSavingLetter.set(true);
    this.islamicService
      .recordAlphabetPractice({ studentId, letterId: l.id, mastered })
      .subscribe({
        next: (res) => {
          this.isSavingLetter.set(false);
          this.dashboardService.loadStudents().subscribe();
          this.overview.update((curr) => {
            if (!curr) return curr;
            const updatedAlphabet = curr.alphabet.map((item) =>
              item.id === l.id
                ? { ...item, mastered: res.mastered, practiceCount: item.practiceCount + 1 }
                : item
            );
            return {
              ...curr,
              alphabet: updatedAlphabet,
              stats: {
                ...curr.stats,
                lettersMastered: updatedAlphabet.filter((x) => x.mastered).length,
              },
            };
          });
          this.celebrationService.celebrateQuickWin(
            `Awesome tracing, ${this.activeStudent().name}! You practiced "${l.name}" (+${res.starsAwarded} ⭐)!`
          );
          this.resetTraceCanvas();
        },
        error: () => this.isSavingLetter.set(false),
      });
  }

  startAlphabetQuiz(): void {
    this.alphabetQuizMode.set(true);
    this.quizStreak.set(0);
    this.nextAlphabetQuizRound();
  }

  nextAlphabetQuizRound(): void {
    const list = this.overview()?.alphabet || [];
    if (list.length < 4) return;
    const unmastered = list.filter((l) => !l.mastered);
    const pool = unmastered.length > 0 ? unmastered : list;
    const target = pool[Math.floor(Math.random() * pool.length)];

    const distractors = list
      .filter((l) => l.id !== target.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    const choices = [target, ...distractors].sort(() => Math.random() - 0.5);

    this.quizRound.set({ target, choices, answeredId: null, correct: null });
    this.speakArabic(target.arabicName, target.name);
  }

  answerAlphabetQuiz(choice: ArabicLetterItem): void {
    const round = this.quizRound();
    if (!round || round.answeredId) return;
    const isCorrect = choice.id === round.target.id;
    this.quizRound.set({ ...round, answeredId: choice.id, correct: isCorrect });

    if (isCorrect) {
      this.quizStreak.update((n) => n + 1);
      const studentId = this.activeStudent().id;
      if (studentId) {
        this.islamicService
          .recordAlphabetPractice({ studentId, letterId: round.target.id, mastered: true })
          .subscribe({
            next: () => {
              this.dashboardService.loadStudents().subscribe();
              this.overview.update((curr) => {
                if (!curr) return curr;
                const updated = curr.alphabet.map((x) =>
                  x.id === round.target.id ? { ...x, mastered: true } : x
                );
                return {
                  ...curr,
                  alphabet: updated,
                  stats: {
                    ...curr.stats,
                    lettersMastered: updated.filter((x) => x.mastered).length,
                  },
                };
              });
            },
          });
      }
    } else {
      this.quizStreak.set(0);
    }
  }

  // =========================================================================
  // Arabic Blending & Reading (Qaida) Studio
  // =========================================================================

  selectQaidaLevel(levelId: string): void {
    this.blendSequenceToken++;
    this.isBlendingSequence.set(false);
    this.qaidaActivePieceIndex.set(-1);
    this.stopArabicAudio();
    this.selectedQaidaLevelId.set(levelId);
    this.selectedQaidaWordIndex.set(0);
    this.qaidaWordBlended.set(true);
    this.inQaidaQuiz.set(false);
    this.qaidaQuestionIndex.set(0);
    this.qaidaSelectedChoice.set(null);
    this.qaidaCorrectCount.set(0);
    this.qaidaQuizResult.set(null);
    this.qaidaEvaluation.set(null);
    this.qaidaMicError.set(null);
  }

  selectQaidaWord(index: number): void {
    const level = this.activeQaidaLevel();
    if (!level || index < 0 || index >= level.words.length) return;
    this.blendSequenceToken++;
    this.isBlendingSequence.set(false);
    this.qaidaActivePieceIndex.set(-1);
    this.stopArabicAudio();
    this.selectedQaidaWordIndex.set(index);
    this.qaidaWordBlended.set(true);
    this.qaidaEvaluation.set(null);
    this.qaidaMicError.set(null);
  }

  prevQaidaWord(): void {
    const idx = this.selectedQaidaWordIndex();
    if (idx > 0) this.selectQaidaWord(idx - 1);
  }

  nextQaidaWord(): void {
    const level = this.activeQaidaLevel();
    if (!level) return;
    const idx = this.selectedQaidaWordIndex();
    if (idx + 1 < level.words.length) {
      this.selectQaidaWord(idx + 1);
    }
  }

  private speakArabicPromise(
    arabicText: string,
    fallbackEnglish = '',
    playbackRate = 1
  ): Promise<void> {
    return new Promise((resolve) => {
      const clean = String(arabicText || '').trim();
      if (!clean) {
        resolve();
        return;
      }

      const playBlobUrl = (url: string) => {
        this.stopArabicAudio();
        const audio = new Audio(url);
        audio.playbackRate = playbackRate;
        this.arabicAudioEl = audio;
        this.isSpeakingArabic.set(true);
        audio.onended = () => {
          this.isSpeakingArabic.set(false);
          resolve();
        };
        audio.onerror = () => {
          this.isSpeakingArabic.set(false);
          this.speakArabicBrowserFallback(clean, fallbackEnglish);
          setTimeout(resolve, 650);
        };
        audio.play().catch(() => {
          this.isSpeakingArabic.set(false);
          this.speakArabicBrowserFallback(clean, fallbackEnglish);
          setTimeout(resolve, 650);
        });
      };

      const cached = this.arabicAudioCache.get(clean);
      if (cached) {
        playBlobUrl(cached);
        return;
      }

      this.isSpeakingArabic.set(true);
      this.islamicService.synthesizeArabicSpeech(clean).subscribe({
        next: (blob) => {
          if (!blob || blob.size < 100) {
            this.isSpeakingArabic.set(false);
            this.speakArabicBrowserFallback(clean, fallbackEnglish);
            setTimeout(resolve, 650);
            return;
          }
          const url = URL.createObjectURL(blob);
          this.arabicAudioCache.set(clean, url);
          playBlobUrl(url);
        },
        error: () => {
          this.isSpeakingArabic.set(false);
          this.speakArabicBrowserFallback(clean, fallbackEnglish);
          setTimeout(resolve, 650);
        },
      });
    });
  }

  async playBlendSequence(): Promise<void> {
    const word = this.activeQaidaWord();
    if (!word) return;

    if (this.isBlendingSequence()) {
      this.blendSequenceToken++;
      this.isBlendingSequence.set(false);
      this.qaidaActivePieceIndex.set(-1);
      this.stopArabicAudio();
      return;
    }

    const token = ++this.blendSequenceToken;
    this.isBlendingSequence.set(true);
    this.qaidaWordBlended.set(false);

    for (let i = 0; i < word.pieces.length; i++) {
      if (this.blendSequenceToken !== token) return;
      this.qaidaActivePieceIndex.set(i);
      await this.speakArabicPromise(word.pieces[i].arabic, word.pieces[i].sound);
      if (this.blendSequenceToken !== token) return;
      await new Promise((r) => setTimeout(r, 220));
    }

    if (this.blendSequenceToken !== token) return;
    this.qaidaActivePieceIndex.set(-1);
    this.qaidaWordBlended.set(true);
    await this.speakArabicPromise(word.arabic, word.transliteration);

    if (this.blendSequenceToken === token) {
      this.isBlendingSequence.set(false);
    }
  }

  startQaidaQuiz(): void {
    const level = this.activeQaidaLevel();
    if (!level || level.quiz.length === 0) return;
    this.blendSequenceToken++;
    this.isBlendingSequence.set(false);
    this.qaidaActivePieceIndex.set(-1);
    this.inQaidaQuiz.set(true);
    this.qaidaQuestionIndex.set(0);
    this.qaidaSelectedChoice.set(null);
    this.qaidaCorrectCount.set(0);
    this.qaidaQuizResult.set(null);
    const firstQ = level.quiz[0];
    if (firstQ?.audioArabic) {
      this.speakArabic(firstQ.audioArabic, firstQ.correctChoice);
    }
  }

  exitQaidaQuiz(): void {
    this.inQaidaQuiz.set(false);
    this.qaidaSelectedChoice.set(null);
    this.qaidaQuizResult.set(null);
  }

  chooseQaidaAnswer(choice: string): void {
    if (this.qaidaSelectedChoice()) return;
    const level = this.activeQaidaLevel();
    if (!level) return;
    const q = level.quiz[this.qaidaQuestionIndex()];
    this.qaidaSelectedChoice.set(choice);
    if (choice === q.correctChoice) {
      this.qaidaCorrectCount.update((c) => c + 1);
    }
  }

  nextQaidaQuestion(): void {
    const level = this.activeQaidaLevel();
    if (!level) return;
    if (this.qaidaQuestionIndex() + 1 < level.quiz.length) {
      const nextIdx = this.qaidaQuestionIndex() + 1;
      this.qaidaQuestionIndex.set(nextIdx);
      this.qaidaSelectedChoice.set(null);
      const nextQ = level.quiz[nextIdx];
      if (nextQ?.audioArabic) {
        this.speakArabic(nextQ.audioArabic, nextQ.correctChoice);
      }
      return;
    }

    const studentId = this.activeStudent().id;
    const correctCount = this.qaidaCorrectCount();
    const totalCount = level.quiz.length;
    const score = Math.round((correctCount / totalCount) * 100);
    this.isSavingQaida.set(true);
    this.islamicService.completeQaidaLevel({ studentId, levelId: level.id, score }).subscribe({
      next: (res) => {
        this.isSavingQaida.set(false);
        const passed = res.passed ?? correctCount * 100 >= totalCount * 75;
        this.dashboardService.loadStudents().subscribe();
        this.overview.update((curr) => {
          if (!curr || !curr.qaida) return curr;
          const updated = curr.qaida.map((q) =>
            q.id === level.id
              ? {
                  ...q,
                  mastered: res.mastered,
                  practiceCount: q.practiceCount + 1,
                  bestScore: Math.max(q.bestScore || 0, score),
                }
              : q
          );
          return {
            ...curr,
            qaida: updated,
            assignment: curr.assignment
              ? {
                  ...curr.assignment,
                  assignedQaidaCompleted:
                    curr.assignment.assignedQaidaId === level.id
                      ? Boolean(res.mastered)
                      : curr.assignment.assignedQaidaCompleted,
                }
              : curr.assignment,
            stats: {
              ...curr.stats,
              qaidaMastered: updated.filter((q) => q.mastered).length,
            },
          };
        });

        if (passed) {
          this.inQaidaQuiz.set(false);
          this.qaidaQuizResult.set(null);
          this.celebrationService.celebrateBigWin({
            title: `MashaAllah, ${this.activeStudent().name}!`,
            subtitle: `You passed ${level.badge}: ${level.title} (${correctCount}/${totalCount} • +${res.starsAwarded} ⭐)!`,
            spokenPhrase: `MashaAllah ${this.activeStudent().name}! You are reading Arabic words like a pro!`,
          });
        } else {
          this.qaidaQuizResult.set({
            score,
            correct: correctCount,
            total: totalCount,
            passed: false,
            starsAwarded: 0,
          });
        }
      },
      error: () => {
        this.isSavingQaida.set(false);
        this.inQaidaQuiz.set(false);
      },
    });
  }

  // =========================================================================
  // K–6 Islamic Studies Lessons
  // =========================================================================

  openLesson(lesson: IslamicLesson): void {
    this.stopRepeatStudio();
    this.stopStoryListen();
    this.stopStoryRecording(false);
    this.clearStoryRecording();
    this.voiceService.stop();
    this.stopArabicAudio();
    this.selectedLessonSlug.set(lesson.slug);
    this.lessonSlideIndex.set(0);
    this.selectedRepeatLineIndex.set(0);
    this.includeFajrAzanLine.set(false);
    this.repeatLineMode.set('read');
    this.repeatLinePeekedIds.set(new Set());
    this.clearRepeatTappedWordState();
    this.repeatPhraseEvaluation.set(null);
    this.repeatPhraseMicError.set(null);
    this.clearSelfRecordingUrl();
    this.storyFullView.set(lesson.category === 'Inspiring Story' || Boolean(lesson.readingStory));
    this.storyRulerEnabled.set(false);
    this.storyActiveSentenceIndex.set(0);
    this.activeStoryWordDef.set(null);
    this.loadingStoryWord.set(null);
    this.storyEvaluation.set(null);
    this.storyReadError.set(null);
    this.inLessonQuiz.set(false);
    this.lessonQuestionIndex.set(0);
    this.lessonSelectedChoice.set(null);
    this.lessonCorrectCount.set(0);
    this.lessonQuizResult.set(null);
    this.showLessonHint.set(false);
  }

  selectLessonBySlug(slug: string): void {
    const match = this.visibleLessons().find((l) => l.slug === slug);
    if (match) {
      this.openLesson(match);
    }
  }

  setLessonCategoryFilter(filter: LessonCategoryFilter): void {
    if (this.lessonCategoryFilter() === filter) return;
    this.lessonCategoryFilter.set(filter);
    const list = this.visibleLessons();
    if (list.length > 0 && !list.some((l) => l.slug === this.selectedLessonSlug())) {
      this.openLesson(list[0]);
    }
  }

  closeLesson(): void {
    this.stopRepeatStudio();
    this.stopStoryListen();
    this.stopStoryRecording(false);
    this.voiceService.stop();
    this.stopArabicAudio();
    this.inLessonQuiz.set(false);
    this.lessonQuizResult.set(null);
  }

  // =========================================================================
  // Worship Repeat & Learn Studio (Azan & Iqamat)
  // =========================================================================

  stopRepeatStudio(): void {
    this.repeatStudioToken++;
    this.stopArabicAudio();
    this.isPlayingRepeatStudio.set(false);
    this.isRepeatStudioPausing.set(false);
    this.repeatStudioStatus.set('');
    this.repeatStudioLoopCount.set(0);
  }

  selectRepeatLine(index: number, autoPlay = true): void {
    const lines = this.activeRepeatLines();
    if (index < 0 || index >= lines.length) return;
    this.stopRepeatStudio();
    this.clearRepeatTappedWordState();
    this.selectedRepeatLineIndex.set(index);
    this.repeatPhraseEvaluation.set(null);
    this.repeatPhraseMicError.set(null);
    this.clearSelfRecordingUrl();
    if (autoPlay) {
      const line = lines[index];
      void this.speakArabicPromise(line.arabic, line.transliteration, this.repeatLineSpeed());
    }
  }

  setRepeatLineMode(mode: 'read' | 'arabic' | 'memory'): void {
    this.repeatLineMode.set(mode);
    this.repeatLinePeekedIds.set(new Set());
  }

  setIncludeFajrAzanLine(includeFajr: boolean): void {
    if (this.includeFajrAzanLine() === includeFajr) return;
    this.stopRepeatStudio();
    this.clearRepeatTappedWordState();
    this.includeFajrAzanLine.set(includeFajr);
    this.selectedRepeatLineIndex.set(0);
    this.repeatPhraseEvaluation.set(null);
    this.repeatPhraseMicError.set(null);
  }

  toggleRepeatLinePeek(lineId: string): void {
    this.repeatLinePeekedIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(lineId)) next.delete(lineId);
      else next.add(lineId);
      return next;
    });
  }

  isRepeatLinePeeked(lineId: string): boolean {
    return this.repeatLinePeekedIds().has(lineId);
  }

  markRepeatLinePracticed(lineId: string): void {
    this.practicedRepeatLineIds.update((prev) => {
      if (prev.has(lineId)) return prev;
      const next = new Set(prev);
      next.add(lineId);
      return next;
    });
  }

  toggleRepeatLinePracticed(lineId: string): void {
    this.practicedRepeatLineIds.update((prev) => {
      const next = new Set(prev);
      if (next.has(lineId)) next.delete(lineId);
      else next.add(lineId);
      return next;
    });
  }

  isRepeatLinePracticed(lineId: string): boolean {
    return this.practicedRepeatLineIds().has(lineId);
  }

  splitRepeatArabicWords(arabic: string): string[] {
    return String(arabic || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }

  private clearRepeatTappedWordState(): void {
    this.tappedRepeatWordIndex.set(-1);
    this.tappedRepeatWordText.set('');
    this.practicedRepeatWordIndices.set(new Set());
  }

  async tapRepeatArabicWord(index: number, rawWord: string): Promise<void> {
    const clean = String(rawWord || '')
      .replace(/[،؛:.!؟۝()\[\]«»"']/g, '')
      .trim();
    if (!clean || !this.isArabicWordToken(clean)) return;

    this.stopRepeatStudio();
    this.stopStoryListen();
    this.voiceService.stop();
    this.tappedRepeatWordIndex.set(index);
    this.tappedRepeatWordText.set(clean);
    this.practicedRepeatWordIndices.update((prev) => {
      const next = new Set(prev);
      next.add(index);
      return next;
    });

    await this.speakArabicPromise(clean, clean, this.repeatLineSpeed());
  }

  async repeatTappedArabicWord(): Promise<void> {
    const word = this.tappedRepeatWordText().trim();
    if (!word) return;
    if (this.isPlayingRepeatStudio()) {
      this.stopRepeatStudio();
      return;
    }

    const token = ++this.repeatStudioToken;
    this.stopStoryListen();
    this.voiceService.stop();
    this.isPlayingRepeatStudio.set(true);
    this.isRepeatStudioPausing.set(false);

    for (let rep = 1; rep <= 3; rep++) {
      if (this.repeatStudioToken !== token) return;
      this.isRepeatStudioPausing.set(false);
      this.repeatStudioStatus.set(`🔊 Word practice (${rep}/3): ${word}`);
      await this.speakArabicPromise(word, word, this.repeatLineSpeed());
      if (this.repeatStudioToken !== token) return;

      if (this.repeatLineTeacherPause()) {
        this.isRepeatStudioPausing.set(true);
        this.repeatStudioStatus.set(`🗣️ Your turn! Repeat “${word}” (${rep}/3)...`);
        const ok = await this.waitRepeatPause(2200, token);
        if (!ok) return;
      } else if (rep < 3) {
        const ok = await this.waitRepeatPause(500, token);
        if (!ok) return;
      }
    }

    if (this.repeatStudioToken === token) {
      this.isPlayingRepeatStudio.set(false);
      this.isRepeatStudioPausing.set(false);
      this.repeatStudioStatus.set('');
    }
  }

  private waitRepeatPause(ms: number, token: number): Promise<boolean> {
    return new Promise((resolve) => {
      setTimeout(() => resolve(this.repeatStudioToken === token), ms);
    });
  }

  async playSelectedRepeatLineLoop(): Promise<void> {
    const line = this.activeRepeatLine();
    if (!line) return;
    if (this.isPlayingRepeatStudio()) {
      this.stopRepeatStudio();
      return;
    }

    const token = ++this.repeatStudioToken;
    const total = this.repeatLineCountTarget();
    this.stopStoryListen();
    this.voiceService.stop();
    this.isPlayingRepeatStudio.set(true);
    this.isRepeatStudioPausing.set(false);

    for (let rep = 1; rep <= total; rep++) {
      if (this.repeatStudioToken !== token) return;
      const lineNum = this.selectedRepeatLineIndex() + 1;
      this.repeatStudioLoopCount.set(rep);
      this.isRepeatStudioPausing.set(false);
      this.repeatStudioStatus.set(`🔊 Listening (${rep}/${total}) — Line ${lineNum}`);
      await this.speakArabicPromise(line.arabic, line.transliteration, this.repeatLineSpeed());
      if (this.repeatStudioToken !== token) return;

      if (this.repeatLineTeacherPause()) {
        this.isRepeatStudioPausing.set(true);
        this.repeatStudioStatus.set(`🗣️ Your turn! Repeat Line ${lineNum} aloud (${rep}/${total})...`);
        const ok = await this.waitRepeatPause(3200, token);
        if (!ok) return;
      } else if (rep < total) {
        const ok = await this.waitRepeatPause(550, token);
        if (!ok) return;
      }
    }

    if (this.repeatStudioToken === token) {
      this.markRepeatLinePracticed(line.id);
      this.isPlayingRepeatStudio.set(false);
      this.isRepeatStudioPausing.set(false);
      this.repeatStudioStatus.set('');
      this.repeatStudioLoopCount.set(0);
    }
  }

  async playAllRepeatLines(): Promise<void> {
    const lines = this.activeRepeatLines();
    if (lines.length === 0) return;
    if (this.isPlayingRepeatStudio()) {
      this.stopRepeatStudio();
      return;
    }

    const token = ++this.repeatStudioToken;
    this.stopStoryListen();
    this.voiceService.stop();
    this.isPlayingRepeatStudio.set(true);
    this.isRepeatStudioPausing.set(false);

    for (let i = 0; i < lines.length; i++) {
      if (this.repeatStudioToken !== token) return;
      const line = lines[i];
      this.selectedRepeatLineIndex.set(i);
      this.isRepeatStudioPausing.set(false);
      this.repeatStudioStatus.set(`🔊 Line ${i + 1} of ${lines.length} — Listen closely`);
      await this.speakArabicPromise(line.arabic, line.transliteration, this.repeatLineSpeed());
      if (this.repeatStudioToken !== token) return;

      if (this.repeatLineTeacherPause()) {
        this.isRepeatStudioPausing.set(true);
        this.repeatStudioStatus.set(`🗣️ Your turn! Repeat Line ${i + 1} aloud...`);
        const ok = await this.waitRepeatPause(3400, token);
        if (!ok) return;
      } else {
        const ok = await this.waitRepeatPause(650, token);
        if (!ok) return;
      }

      this.markRepeatLinePracticed(line.id);
    }

    if (this.repeatStudioToken === token) {
      this.isPlayingRepeatStudio.set(false);
      this.isRepeatStudioPausing.set(false);
      this.repeatStudioStatus.set('');
      this.celebrationService.celebrateQuickWin(
        `MashaAllah, ${this.activeStudent().name}! You practiced all ${lines.length} lines!`
      );
    }
  }

  setStoryViewMode(fullStory: boolean): void {
    if (this.storyFullView() === fullStory) return;
    this.stopStoryListen();
    this.stopStoryRecording(false);
    this.clearStoryRecording();
    this.storyFullView.set(fullStory);
    this.storyActiveSentenceIndex.set(0);
    this.activeStoryWordDef.set(null);
    this.storyEvaluation.set(null);
    this.storyReadError.set(null);
  }

  splitStoryWords(sentence: string): string[] {
    return sentence.split(/\s+/).filter(Boolean);
  }

  toggleStoryRuler(): void {
    const next = !this.storyRulerEnabled();
    this.storyRulerEnabled.set(next);
    if (next) {
      this.storyActiveSentenceIndex.set(0);
    }
  }

  prevStorySentence(): void {
    this.storyActiveSentenceIndex.update((i) => Math.max(0, i - 1));
  }

  nextStorySentence(): void {
    const maxIdx = Math.max(0, this.activeStorySentences().length - 1);
    this.storyActiveSentenceIndex.update((i) => Math.min(maxIdx, i + 1));
  }

  toggleStoryListen(): void {
    if (this.isListeningStory()) {
      this.stopStoryListen();
      return;
    }
    const list = this.activeStorySentences();
    if (list.length === 0) return;

    this.stopArabicAudio();
    this.stopAudioPlayback();
    this.voiceService.stop();
    const token = ++this.storyListenToken;
    this.isListeningStory.set(true);
    const startIdx = this.storyRulerEnabled() ? this.storyActiveSentenceIndex() : 0;

    const speakIdx = (idx: number) => {
      if (token !== this.storyListenToken) return;
      if (idx >= list.length) {
        this.isListeningStory.set(false);
        this.listeningSentenceIndex.set(-1);
        return;
      }
      this.listeningSentenceIndex.set(idx);
      if (this.storyRulerEnabled()) {
        this.storyActiveSentenceIndex.set(idx);
      }
      if (idx + 1 < list.length) {
        this.voiceService.prefetch(list[idx + 1], { style: 'teacher' });
      }
      this.voiceService.speak(
        list[idx],
        () => {
          if (token !== this.storyListenToken) return;
          speakIdx(idx + 1);
        },
        { style: 'teacher', playbackRate: 0.94 }
      );
    };

    speakIdx(startIdx);
  }

  stopStoryListen(): void {
    this.storyListenToken++;
    if (this.isListeningStory()) {
      this.isListeningStory.set(false);
      this.listeningSentenceIndex.set(-1);
      this.voiceService.stop();
    }
  }

  private matchIslamicHonorific(rawWord: string): {
    arabic: string;
    fallback: string;
    def: WordDefinitionResult;
  } | null {
    const token = String(rawWord || '').trim();
    if (!token) return null;

    if (token.includes('ﷺ')) {
      return {
        arabic: 'صَلَّى اللَّهُ عَلَيْهِ وَسَلَّم',
        fallback: 'Sallallahu Alayhi wa Sallam',
        def: {
          word: 'ﷺ — Sallallahu ‘Alayhi wa Sallam (صَلَّى اللَّهُ عَلَيْهِ وَسَلَّم)',
          syllables: 'Sal-lal-laa-hu A-lay-hi wa Sal-lam',
          partOfSpeech: 'Islamic Honorific',
          kidDefinition:
            'A special prayer of love and respect we say after Prophet Muhammad’s name. It means “May Allah’s peace and blessings be upon him.”',
          exampleSentence: 'Whenever we hear the name of Prophet Muhammad ﷺ, we say Sallallahu ‘Alayhi wa Sallam.',
          funEmoji: '🕌',
          source: 'islamic-honorific',
        },
      };
    }

    if (/\(\s*a\.?\s*s\.?\s*\)/i.test(token)) {
      return {
        arabic: 'عَلَيْهِ السَّلَام',
        fallback: 'Alayhis-Salaam',
        def: {
          word: '(AS) — ‘Alayhis-Salaam (عَلَيْهِ السَّلَام)',
          syllables: 'A-lay-his Sa-laam',
          partOfSpeech: 'Islamic Honorific',
          kidDefinition:
            'Short for ‘Alayhis-Salaam, which means “Peace be upon him.” Muslims say it out of respect after the name of a Prophet of Allah.',
          exampleSentence: 'Prophet Nuh (AS) and Prophet Ibrahim (AS) trusted Allah with patience.',
          funEmoji: '🌙',
          source: 'islamic-honorific',
        },
      };
    }

    if (/\(\s*r\.?\s*a\.?\s*\)/i.test(token)) {
      return {
        arabic: 'رَضِيَ اللَّهُ عَنْهُ',
        fallback: 'Radiyallahu Anhu',
        def: {
          word: '(RA) — Radiyallahu ‘Anhu (رَضِيَ اللَّهُ عَنْهُ)',
          syllables: 'Ra-di-yal-laa-hu An-hu',
          partOfSpeech: 'Islamic Honorific',
          kidDefinition:
            'Short for Radiyallahu ‘Anhu, which means “May Allah be pleased with him.” Muslims say it after the name of a noble Companion of Prophet Muhammad ﷺ.',
          exampleSentence: 'Bilal (RA) and Abu Bakr (RA) were beloved companions of the Prophet ﷺ.',
          funEmoji: '🌟',
          source: 'islamic-honorific',
        },
      };
    }

    return null;
  }

  onTapStoryWord(rawWord: string, contextSentence: string): void {
    const honorific = this.matchIslamicHonorific(rawWord);
    if (honorific) {
      if (this.isListeningStory()) {
        this.stopStoryListen();
      }
      this.voiceService.stop();
      this.loadingStoryWord.set(null);
      this.activeStoryWordDefArabic.set({
        arabic: honorific.arabic,
        fallback: honorific.fallback,
      });
      this.activeStoryWordDef.set(honorific.def);
      this.speakArabic(honorific.arabic, honorific.fallback);
      return;
    }

    const clean = rawWord.replace(/^[^a-zA-Z0-9’']+|[^a-zA-Z0-9’']+$/g, '');
    if (!clean) return;

    if (this.isListeningStory()) {
      this.stopStoryListen();
    }
    this.stopArabicAudio();
    this.voiceService.speak(clean, undefined, { style: 'teacher', playbackRate: 0.9 });
    this.loadingStoryWord.set(clean);
    this.activeStoryWordDefArabic.set(null);
    this.activeStoryWordDef.set(null);

    this.readingService
      .defineWord(clean, contextSentence, this.activeStudent().gradeLevel)
      .subscribe({
        next: (def) => {
          this.loadingStoryWord.set(null);
          this.activeStoryWordDef.set(def);
        },
        error: () => {
          this.loadingStoryWord.set(null);
        },
      });
  }

  replayActiveStoryWordDef(): void {
    const ar = this.activeStoryWordDefArabic();
    if (ar) {
      this.voiceService.stop();
      this.speakArabic(ar.arabic, ar.fallback);
      return;
    }
    const wDef = this.activeStoryWordDef();
    if (wDef) {
      this.speakEnglishText(`${wDef.word}. ${wDef.kidDefinition}`);
    }
  }

  closeStoryWordDef(): void {
    this.activeStoryWordDef.set(null);
    this.activeStoryWordDefArabic.set(null);
    this.loadingStoryWord.set(null);
  }

  speakEnglishText(text: string): void {
    this.stopArabicAudio();
    this.voiceService.speak(text, undefined, { style: 'teacher', playbackRate: 0.94 });
  }

  openStoryHardWords(): void {
    const lesson = this.activeLesson();
    const student = this.activeStudent();
    if (!lesson || !student?.id) return;
    this.stopStoryListen();
    this.teacherExplainer.openLesson({
      studentId: student.id,
      mode: 'reading_warmup',
      topicTitle: lesson.title,
      contextText: this.activeStoryReadingText(),
      gradeLevel: student.gradeLevel,
    });
  }

  formatStoryTimer(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }

  storyWordStatusLabel(status: WordReadStatus): string {
    switch (status) {
      case 'correct':
        return 'Read accurately!';
      case 'mispronounced':
        return 'Needs a little practice';
      case 'skipped':
        return 'Skipped word';
      case 'self_corrected':
        return 'Great self-correction!';
      default:
        return '';
    }
  }

  async toggleStoryRecording(): Promise<void> {
    if (this.isRecordingStory()) {
      const autoSubmit = this.storyReadingCheckMode() !== 'manual';
      this.stopStoryRecording(autoSubmit);
      return;
    }

    this.stopStoryListen();
    this.stopAudioPlayback();
    this.stopArabicAudio();
    this.voiceService.stop();
    this.clearStoryRecording();
    this.storyEvaluation.set(null);
    this.storyReadError.set(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.storyReadError.set('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.storyMediaStream = stream;
      const preferredMime = this.pickSupportedAudioMime();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      this.storyAudioChunks = [];
      this.storyShouldAutoSubmit = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.storyAudioChunks.push(ev.data);
      };
      recorder.onstop = () => {
        this.cleanupStoryStream();
        const mimeType = recorder.mimeType || preferredMime || '';
        const blob = mimeType
          ? new Blob(this.storyAudioChunks, { type: mimeType })
          : new Blob(this.storyAudioChunks);
        if (blob.size >= 400) {
          this.storyRecordedBlob.set(blob);
          this.storyRecordedAudioUrl.set(URL.createObjectURL(blob));
          if (this.storyShouldAutoSubmit) {
            this.storyShouldAutoSubmit = false;
            this.submitStoryRecording();
          }
        } else {
          this.storyShouldAutoSubmit = false;
          this.storyReadError.set(
            'That recording was too short to hear — tap Read Aloud and read for a couple of seconds!'
          );
        }
      };

      this.storyMediaRecorder = recorder;
      this.storyRecordingStartedAt = Date.now();
      this.storyRecordingSeconds.set(0);
      this.isRecordingStory.set(true);
      recorder.start();

      this.storyTimerHandle = setInterval(() => {
        const secs = Math.max(1, Math.floor((Date.now() - this.storyRecordingStartedAt) / 1000));
        this.storyRecordingSeconds.set(secs);
      }, 400);
    } catch {
      this.storyReadError.set('Please allow microphone access to record yourself reading the story aloud!');
      this.isRecordingStory.set(false);
    }
  }

  private stopStoryRecording(autoSubmit: boolean): void {
    this.storyShouldAutoSubmit = autoSubmit;
    if (this.storyTimerHandle) {
      clearInterval(this.storyTimerHandle);
      this.storyTimerHandle = null;
    }
    this.isRecordingStory.set(false);
    if (this.storyMediaRecorder && this.storyMediaRecorder.state !== 'inactive') {
      try {
        this.storyMediaRecorder.stop();
      } catch {
        this.cleanupStoryStream();
      }
    } else {
      this.cleanupStoryStream();
    }
    this.storyMediaRecorder = null;
  }

  private cleanupStoryStream(): void {
    if (this.storyMediaStream) {
      this.storyMediaStream.getTracks().forEach((t) => t.stop());
      this.storyMediaStream = null;
    }
  }

  clearStoryRecording(): void {
    const prev = this.storyRecordedAudioUrl();
    if (prev) {
      URL.revokeObjectURL(prev);
    }
    this.storyRecordedAudioUrl.set(null);
    this.storyRecordedBlob.set(null);
    this.storyRecordingSeconds.set(0);
    this.storyEvaluation.set(null);
    this.storyReadError.set(null);
  }

  private pickSupportedAudioMime(): string | null {
    if (typeof MediaRecorder === 'undefined') return null;
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ];
    return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || null;
  }

  submitStoryRecording(): void {
    const blob = this.storyRecordedBlob();
    const lesson = this.activeLesson();
    const student = this.activeStudent();
    const expectedText = this.activeStoryReadingText();
    if (!blob || blob.size < 400 || !lesson || !student?.id || !expectedText || this.isEvaluatingStory()) return;

    const elapsedSec = Math.max(
      2,
      this.storyRecordingSeconds() || Math.round((Date.now() - this.storyRecordingStartedAt) / 1000)
    );
    const titleLabel =
      lesson.category === 'Inspiring Story' && !this.storyFullView()
        ? `${lesson.title} (Page ${this.lessonSlideIndex() + 1})`
        : lesson.title;

    this.isEvaluatingStory.set(true);
    this.storyReadError.set(null);

    this.readingService
      .evaluateReading({
        audioBlob: blob,
        expectedText,
        passageTitle: titleLabel,
        studentId: student.id,
        durationSeconds: elapsedSec,
        gradeLevel: student.gradeLevel,
      })
      .subscribe({
        next: (result) => {
          this.isEvaluatingStory.set(false);
          this.storyEvaluation.set(result);
          this.dashboardService.loadStudents().subscribe();
          if (result.accuracyPct >= 85) {
            this.celebrationService.celebrateBigWin({
              title: `Awesome Reading, ${student.name}!`,
              subtitle: `${Math.round(result.accuracyPct)}% accuracy • ${result.wpm} WPM (+${result.starsEarned} ⭐)`,
              spokenPhrase: result.encouragementMessage,
            });
          } else {
            this.celebrationService.celebrateQuickWin(
              `Great reading practice! ${Math.round(result.accuracyPct)}% accuracy (+${result.starsEarned} ⭐)`
            );
          }
        },
        error: (err) => {
          this.isEvaluatingStory.set(false);
          this.storyReadError.set(
            err?.error?.error || 'Could not evaluate your read-aloud right now. Please try again!'
          );
        },
      });
  }

  startLessonQuizNow(): void {
    this.stopStoryListen();
    this.stopStoryRecording(false);
    this.voiceService.stop();
    this.stopArabicAudio();
    this.lessonQuestionIndex.set(0);
    this.lessonSelectedChoice.set(null);
    this.lessonCorrectCount.set(0);
    this.showLessonHint.set(false);
    this.lessonQuizResult.set(null);
    this.inLessonQuiz.set(true);
  }

  readCurrentLessonSlideAloud(): void {
    const lesson = this.activeLesson();
    if (!lesson) return;
    if (this.voiceService.isSpeaking()) {
      this.voiceService.stop();
      return;
    }
    const slide = lesson.slides[this.lessonSlideIndex()];
    if (!slide) return;
    this.stopArabicAudio();
    const isLast = this.lessonSlideIndex() + 1 >= lesson.slides.length;
    const actionPart = slide.actionCue ? ` What to do: ${slide.actionCue}` : '';
    const extraMoral = isLast && lesson.moralTakeaway ? ` Lesson for your life: ${lesson.moralTakeaway}` : '';
    const script = `${slide.title}.${actionPart} ${slide.body}${extraMoral}`;
    this.voiceService.speak(script, undefined, { style: 'teacher', playbackRate: 0.94 });
  }

  nextLessonSlide(): void {
    const lesson = this.activeLesson();
    if (!lesson) return;
    this.stopStoryListen();
    this.stopStoryRecording(false);
    this.clearStoryRecording();
    this.activeStoryWordDef.set(null);
    this.storyActiveSentenceIndex.set(0);
    this.voiceService.stop();
    this.stopArabicAudio();
    if (this.lessonSlideIndex() + 1 < lesson.slides.length) {
      this.lessonSlideIndex.update((i) => i + 1);
    } else {
      this.inLessonQuiz.set(true);
    }
  }

  prevLessonSlide(): void {
    if (this.lessonSlideIndex() > 0) {
      this.stopStoryListen();
      this.stopStoryRecording(false);
      this.clearStoryRecording();
      this.activeStoryWordDef.set(null);
      this.storyActiveSentenceIndex.set(0);
      this.voiceService.stop();
      this.stopArabicAudio();
      this.lessonSlideIndex.update((i) => i - 1);
    }
  }

  chooseLessonAnswer(choice: string): void {
    if (this.lessonSelectedChoice()) return;
    const lesson = this.activeLesson();
    if (!lesson) return;
    const q = lesson.questions[this.lessonQuestionIndex()];
    this.lessonSelectedChoice.set(choice);
    if (choice === q.correctChoice) {
      this.lessonCorrectCount.update((c) => c + 1);
    }
  }

  nextLessonQuestion(): void {
    const lesson = this.activeLesson();
    if (!lesson) return;
    if (this.lessonQuestionIndex() + 1 < lesson.questions.length) {
      this.lessonQuestionIndex.update((i) => i + 1);
      this.lessonSelectedChoice.set(null);
      this.showLessonHint.set(false);
      return;
    }

    const studentId = this.activeStudent().id;
    const correctCount = this.lessonCorrectCount();
    const totalCount = lesson.questions.length;
    const score = Math.round((correctCount / totalCount) * 100);
    this.isSavingLesson.set(true);
    this.islamicService.completeLesson({ studentId, slug: lesson.slug, score }).subscribe({
      next: (res) => {
        this.isSavingLesson.set(false);
        const passed = res.passed ?? correctCount * 100 >= totalCount * 75;
        this.dashboardService.loadStudents().subscribe();
        this.overview.update((curr) => {
          if (!curr) return curr;
          const updated = curr.lessons.map((l) =>
            l.slug === lesson.slug ? { ...l, completed: res.completed } : l
          );
          return {
            ...curr,
            lessons: updated,
            assignment: curr.assignment
              ? {
                  ...curr.assignment,
                  assignedLessonCompleted:
                    curr.assignment.assignedLessonSlug === lesson.slug
                      ? Boolean(res.completed)
                      : curr.assignment.assignedLessonCompleted,
                }
              : curr.assignment,
            stats: {
              ...curr.stats,
              lessonsCompleted: updated.filter((l) => l.completed).length,
            },
          };
        });
        if (passed) {
          this.inLessonQuiz.set(false);
          this.lessonQuizResult.set(null);
          this.celebrationService.celebrateBigWin({
            title: `MashaAllah, ${this.activeStudent().name}!`,
            subtitle: `You passed "${lesson.title}" (${correctCount}/${totalCount} • +${res.starsAwarded} ⭐)!`,
            spokenPhrase: `MashaAllah ${this.activeStudent().name}! Great job finishing your Islamic Studies lesson!`,
          });
        } else {
          this.lessonQuizResult.set({
            score,
            correct: correctCount,
            total: totalCount,
            passed: false,
            starsAwarded: 0,
          });
        }
      },
      error: () => {
        this.isSavingLesson.set(false);
        this.inLessonQuiz.set(false);
      },
    });
  }

  // =========================================================================
  // Daily Duas
  // =========================================================================

  async tapDuaArabicWord(duaId: string, index: number, rawWord: string): Promise<void> {
    const clean = String(rawWord || '')
      .replace(/[،؛:.!؟۝()\[\]«»"']/g, '')
      .trim();
    if (!clean || !this.isArabicWordToken(clean)) return;

    this.stopRepeatStudio();
    this.voiceService.stop();
    const key = `${duaId}:${index}`;
    this.tappedDuaWordKey.set(key);
    this.practicedDuaWordKeys.update((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });

    await this.speakArabicPromise(clean, clean, 0.85);
  }

  toggleDua(dua: DailyDuaItem): void {
    const studentId = this.activeStudent().id;
    if (!studentId || this.busyDuaId()) return;
    this.busyDuaId.set(dua.id);
    const nextState = !dua.memorized;

    this.islamicService
      .toggleDuaMemorized({ studentId, duaId: dua.id, memorized: nextState })
      .subscribe({
        next: (res) => {
          this.busyDuaId.set(null);
          if (res.starsAwarded > 0) {
            this.dashboardService.loadStudents().subscribe();
            this.celebrationService.celebrateQuickWin(
              `MashaAllah! You memorized "${dua.title}" (+${res.starsAwarded} ⭐)!`
            );
          }
          this.overview.update((curr) => {
            if (!curr) return curr;
            const updated = curr.duas.map((d) =>
              d.id === dua.id ? { ...d, memorized: res.memorized } : d
            );
            return {
              ...curr,
              duas: updated,
              stats: {
                ...curr.stats,
                duasMemorized: updated.filter((d) => d.memorized).length,
              },
            };
          });
        },
        error: () => this.busyDuaId.set(null),
      });
  }
}
