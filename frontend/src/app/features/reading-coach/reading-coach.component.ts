import { CommonModule } from '@angular/common';
import { Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BadgeSummary,
  ComprehensionQuestion,
  ReadingCheckMode,
  ReadingEvaluationResult,
  ReadingPassage,
  WordDefinitionResult,
  WordReadStatus,
  formatGradeLabel,
} from '../../core/models/tutor.models';
import { CelebrationService } from '../../core/services/celebration.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { ReadingService } from '../../core/services/reading.service';
import { TeacherExplainerService } from '../../core/services/teacher-explainer.service';
import { VoiceService } from '../../core/services/voice.service';
import { PrizeTrackerBannerComponent } from '../../shared/prize-tracker-banner/prize-tracker-banner.component';

const LOCAL_FALLBACK_PASSAGES: ReadingPassage[] = [
  {
    id: 'g3-lantern-maple',
    gradeLevel: 3,
    title: 'The Lantern in the Maple Tree',
    text: 'Maya hung a bright paper lantern on the tall maple branch near the garden gate. As evening arrived, fireflies danced around the warm golden glow.',
  },
];

@Component({
  selector: 'app-reading-coach',
  standalone: true,
  imports: [CommonModule, FormsModule, PrizeTrackerBannerComponent],
  templateUrl: './reading-coach.component.html',
  styleUrl: './reading-coach.component.css',
})
export class ReadingCoachComponent implements OnDestroy {
  private readonly readingService = inject(ReadingService);
  private readonly dashboardService = inject(DashboardService);
  private readonly voiceService = inject(VoiceService);
  private readonly celebrationService = inject(CelebrationService);
  private readonly teacherExplainer = inject(TeacherExplainerService);

  readonly activeStudent = this.dashboardService.activeStudent;

  readonly passages = signal<ReadingPassage[]>(LOCAL_FALLBACK_PASSAGES);
  readonly loadingPassages = signal<boolean>(false);
  readonly selectedPassageId = signal<string>('g3-lantern-maple');
  readonly passageTitle = signal<string>(LOCAL_FALLBACK_PASSAGES[0].title);
  readonly passageText = signal<string>(LOCAL_FALLBACK_PASSAGES[0].text);
  readonly passageSummary = signal<string | null>(null);
  readonly largeTextMode = signal<boolean>(false);

  // AI Story Maker state
  readonly storyTopics = [
    { label: 'Dinosaurs', emoji: '🦕' },
    { label: 'Space', emoji: '🚀' },
    { label: 'Animals', emoji: '🐾' },
    { label: 'Sports', emoji: '⚽' },
    { label: 'Nature', emoji: '🌲' },
    { label: 'Robots', emoji: '🤖' },
  ];
  readonly generatingTopic = signal<string | null>(null);
  readonly storyCreatorNote = signal<string | null>(null);
  readonly showStoryMaker = signal<boolean>(false);

  // Reading Ruler state (dyslexia-friendly sentence focus)
  readonly rulerEnabled = signal<boolean>(false);
  readonly activeSentenceIndex = signal<number>(0);

  // Auto-Scroll & Read-Along Follow state
  readonly isListeningStory = signal<boolean>(false);
  readonly listeningSentenceIndex = signal<number>(-1);
  readonly scrollPaused = signal<boolean>(false);
  readonly scrollPauseReason = signal<'button' | 'manual' | 'word' | null>(null);
  readonly scrollPace = signal<'slow' | 'normal'>('normal');

  readonly sentences = computed<string[]>(() => {
    const text = this.passageText().trim();
    if (!text) return [];
    const parts = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g);
    return (parts || [text]).map((s) => s.trim()).filter(Boolean);
  });

  // Tap-to-Define Word Dictionary state
  readonly loadingWord = signal<string | null>(null);
  readonly activeWordDef = signal<WordDefinitionResult | null>(null);

  // Book Page OCR state
  readonly isScanningPage = signal<boolean>(false);

  // MediaRecorder state
  readonly isRecording = signal<boolean>(false);
  readonly recordingSeconds = signal<number>(0);
  readonly recordedBlob = signal<Blob | null>(null);
  readonly recordedAudioUrl = signal<string | null>(null);

  // Read-Aloud Evaluation state
  readonly isEvaluating = signal<boolean>(false);
  readonly evaluation = signal<ReadingEvaluationResult | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly infoNotice = signal<string | null>(null);

  // Configurable Auto-Check & Hands-Free Finish Detection state
  readonly readingCheckMode = computed<ReadingCheckMode>(
    () => this.activeStudent().readingCheckMode || 'auto_on_stop'
  );
  readonly autoFinishCountdown = signal<number | null>(null);
  readonly autoFinishReason = signal<'end_of_text' | 'silence' | null>(null);

  // Story Comprehension Quiz state
  readonly loadingQuiz = signal<boolean>(false);
  readonly comprehensionQuestions = signal<ComprehensionQuestion[]>([]);
  readonly quizAnswers = signal<Record<number, string>>({});
  readonly quizSubmitted = signal<boolean>(false);
  readonly quizScore = signal<number>(0);
  readonly quizStarsEarned = signal<number | null>(null);
  readonly quizNewBadges = signal<BadgeSummary[]>([]);

  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private audioChunks: BlobPart[] = [];
  private timerHandle: ReturnType<typeof setInterval> | null = null;
  private recordingStartedAt = 0;
  private shouldAutoSubmitOnStop = false;

  // Hands-free Web Audio silence & SpeechRecognition end-of-passage trackers
  private audioContext: AudioContext | null = null;
  private vadIntervalHandle: ReturnType<typeof setInterval> | null = null;
  private speechRecognition: {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    onresult: ((ev: unknown) => void) | null;
    onerror: ((ev: unknown) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
  } | null = null;
  private countdownHandle: ReturnType<typeof setInterval> | null = null;
  private speechDetectedDuringRecording = false;
  private vadReady = false;
  private ambientNoiseFloor = 0.022;
  private noiseSamples: number[] = [];
  private lastSpeechAt = 0;
  private spokenMs = 0;
  private reachedPassageEnd = false;
  private expectedPassageWords: string[] = [];

  private listenToken = 0;
  private scrollRafId: number | null = null;
  private scrollDelayTimer: ReturnType<typeof setTimeout> | null = null;
  private scrollLastTs = 0;
  private scrollAccum = 0;
  private manualScrollAttached = false;

  private readonly handleManualScroll = (): void => {
    if ((this.isListeningStory() || this.isRecording()) && !this.scrollPaused()) {
      this.scrollPaused.set(true);
      this.scrollPauseReason.set('manual');
    }
  };

  private lastLoadedKey = '';
  private passagesLoadSeq = 0;

  readonly nextUnreadPassage = computed<ReadingPassage | null>(() => {
    const curId = this.selectedPassageId();
    return (
      this.passages().find((p) => p.id !== curId && (p.readCount || 0) === 0) || null
    );
  });

  readonly unreadCount = computed<number>(
    () => this.passages().filter((p) => (p.readCount || 0) === 0).length
  );

  constructor() {
    effect(() => {
      const student = this.activeStudent();
      if (!student || student.id <= 0) return;
      const key = `${student.id}:${student.gradeLevel}`;
      if (key === this.lastLoadedKey) return;
      const switching = this.lastLoadedKey !== '';
      this.lastLoadedKey = key;

      if (switching) {
        this.stopStoryListen();
        this.stopTeleprompterScroll();
        if (this.isRecording()) {
          this.stopRecording(false);
        }
        this.showStoryMaker.set(false);
        this.storyCreatorNote.set(null);
        this.activeWordDef.set(null);
        this.evaluation.set(null);
        this.resetQuiz();
        this.clearRecording();
      }
      this.loadPassagesForGrade(student.gradeLevel, student.id);
    });
  }

  private loadPassagesForGrade(gradeLevel: number, studentId?: number): void {
    const seq = ++this.passagesLoadSeq;
    this.loadingPassages.set(true);
    this.readingService.getStarterPassages(gradeLevel, studentId).subscribe({
      next: (list) => {
        if (seq !== this.passagesLoadSeq) return;
        this.loadingPassages.set(false);
        if (list.length === 0) return;
        this.passages.set(list);
        this.selectPassage(list[0]);
      },
      error: () => {
        if (seq !== this.passagesLoadSeq) return;
        this.loadingPassages.set(false);
      },
    });
  }

  openNextUnreadStory(): void {
    const next = this.nextUnreadPassage();
    if (!next) return;
    this.selectPassage(next);
    this.evaluation.set(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  generateRandomFreshStory(): void {
    const randomTopic =
      this.storyTopics[Math.floor(Math.random() * this.storyTopics.length)]?.label || 'Adventure';
    this.createAiStory(randomTopic);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  createAiStory(topic: string): void {
    const student = this.activeStudent();
    if (!student?.id || this.generatingTopic()) return;

    this.errorMessage.set(null);
    this.storyCreatorNote.set(null);
    this.generatingTopic.set(topic);

    this.readingService.generateStory(student.id, topic).subscribe({
      next: (res) => {
        this.generatingTopic.set(null);
        this.showStoryMaker.set(false);
        this.passages.update((curr) => [
          res.passage,
          ...curr.filter((p) => p.id !== res.passage.id),
        ]);
        this.selectPassage(res.passage);
        this.storyCreatorNote.set(
          res.focusPhonicsRule
            ? `✨ Brand-new ${this.gradeLabel(student.gradeLevel)} story ready (with "${res.focusPhonicsRule}" practice woven in)!`
            : `✨ Brand-new ${this.gradeLabel(student.gradeLevel)} story ready for ${student.name}!`
        );
      },
      error: (err) => {
        this.generatingTopic.set(null);
        this.errorMessage.set(
          err?.error?.error || 'Could not create a new story right now. Check your GEMINI_API_KEY.'
        );
      },
    });
  }

  ngOnDestroy(): void {
    this.stopStoryListen();
    this.stopTeleprompterScroll();
    this.detachManualScrollListeners();
    this.cleanupRecorder();
    this.revokeAudioUrl();
    this.voiceService.stop();
  }

  onSelectPassageId(passageId: string): void {
    const found = this.passages().find((p) => p.id === passageId);
    if (found) {
      this.selectPassage(found);
    }
  }

  private selectPassage(passage: ReadingPassage): void {
    if (this.isRecording()) {
      this.stopRecording(false);
    }
    this.stopStoryListen();
    this.stopTeleprompterScroll();
    this.selectedPassageId.set(passage.id);
    this.passageTitle.set(passage.title);
    this.passageText.set(passage.text);
    this.passageSummary.set(null);
    this.activeSentenceIndex.set(0);
    this.activeWordDef.set(null);
    this.errorMessage.set(null);
    this.infoNotice.set(null);
    this.evaluation.set(null);
    this.resetQuiz();
    this.clearRecording();
  }

  openReadingWarmup(): void {
    const student = this.activeStudent();
    if (!student?.id) return;
    this.teacherExplainer.openLesson({
      studentId: student.id,
      mode: 'reading_warmup',
      topicTitle: this.passageTitle(),
      contextText: this.passageText(),
      gradeLevel: student.gradeLevel,
    });
  }

  // --- Reading Ruler Controls ---
  toggleRuler(): void {
    this.rulerEnabled.update((v) => !v);
    this.activeSentenceIndex.set(0);
  }

  prevSentence(): void {
    this.activeSentenceIndex.update((i) => Math.max(0, i - 1));
  }

  nextSentence(): void {
    const maxIdx = Math.max(0, this.sentences().length - 1);
    this.activeSentenceIndex.update((i) => Math.min(maxIdx, i + 1));
  }

  splitWords(sentence: string): string[] {
    return sentence.split(/\s+/).filter(Boolean);
  }

  // --- Tap-to-Define Word Helper ---
  onTapStoryWord(rawWord: string, contextSentence: string): void {
    const clean = rawWord.replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, '');
    if (!clean) return;

    if (this.isListeningStory()) {
      this.stopStoryListen();
    }
    if (this.isRecording()) {
      this.cancelAutoFinishCountdown(5000);
      if (!this.scrollPaused()) {
        this.scrollPaused.set(true);
        this.scrollPauseReason.set('word');
      }
    }

    this.speakText(clean);
    this.loadingWord.set(clean);

    this.readingService
      .defineWord(clean, contextSentence, this.activeStudent().gradeLevel)
      .subscribe({
        next: (def) => {
          this.loadingWord.set(null);
          this.activeWordDef.set(def);
        },
        error: () => {
          this.loadingWord.set(null);
        },
      });
  }

  closeWordDef(): void {
    this.activeWordDef.set(null);
  }

  // --- Story Comprehension Quiz ---
  openComprehensionQuiz(fresh = false): void {
    this.stopStoryListen();
    this.resetQuiz();
    this.loadingQuiz.set(true);
    this.errorMessage.set(null);

    this.readingService
      .getComprehensionQuiz(
        this.passageTitle(),
        this.passageText(),
        this.activeStudent().gradeLevel,
        fresh
      )
      .subscribe({
        next: (res) => {
          this.loadingQuiz.set(false);
          this.comprehensionQuestions.set(res.questions || []);
          setTimeout(() => {
            document
              .querySelector('.quiz-card')
              ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }, 60);
        },
        error: (err) => {
          this.loadingQuiz.set(false);
          this.errorMessage.set(
            err?.error?.error ||
              (err?.status ? `Could not load story quiz (HTTP ${err.status}). Please tap Story Quiz again.` : 'Could not load story quiz right now. Please try again.')
          );
        },
      });
  }

  pickQuizChoice(qIdx: number, choice: string): void {
    if (this.quizSubmitted()) return;
    this.quizAnswers.update((curr) => ({ ...curr, [qIdx]: choice }));
  }

  allQuizAnswered(): boolean {
    const qs = this.comprehensionQuestions();
    if (qs.length === 0) return false;
    const ans = this.quizAnswers();
    return qs.every((_, idx) => Boolean(ans[idx]));
  }

  submitComprehensionQuiz(): void {
    const qs = this.comprehensionQuestions();
    const ans = this.quizAnswers();
    if (!this.allQuizAnswered() || this.quizSubmitted()) return;

    let correct = 0;
    qs.forEach((q, idx) => {
      if (ans[idx] === q.correctChoice) correct++;
    });

    const total = qs.length;
    const scorePct = total > 0 ? Math.round((correct / total) * 100) : 0;
    const passed = total > 0 && correct * 100 >= total * 75;

    this.quizScore.set(correct);
    this.quizSubmitted.set(true);

    const learnerName = this.activeStudent().name;
    if (passed && correct === total) {
      this.celebrationService.celebrateBigWin({
        title: `Great Job, ${learnerName}!`,
        subtitle: `Perfect ${correct}/${total} on the Story Quiz!`,
        spokenPhrase: `Hoo-hoo! Great job, ${learnerName}! You got every story question right!`,
        emoji: '🏆',
      });
    } else if (passed) {
      this.celebrationService.celebrateQuickWin(
        `Awesome Story Detective work, ${learnerName}! (${correct}/${total} • ${scorePct}%)`,
        `Great job, ${learnerName}! You passed the story quiz with ${scorePct} percent!`
      );
    }

    this.readingService
      .completeComprehension(this.activeStudent().id, correct, total)
      .subscribe({
        next: (res) => {
          this.quizStarsEarned.set(res.starsEarned);
          this.quizNewBadges.set(res.newlyUnlockedBadges || []);
        },
        error: () => {
          // Non-blocking
        },
      });
  }

  quizScorePct(): number {
    const total = this.comprehensionQuestions().length;
    return total > 0 ? Math.round((this.quizScore() / total) * 100) : 0;
  }

  quizPassed(): boolean {
    const total = this.comprehensionQuestions().length;
    return total > 0 && this.quizScore() * 100 >= total * 75;
  }

  retryCurrentQuiz(): void {
    this.quizAnswers.set({});
    this.quizSubmitted.set(false);
    this.quizScore.set(0);
    this.quizStarsEarned.set(null);
    this.quizNewBadges.set([]);
  }

  private resetQuiz(): void {
    this.comprehensionQuestions.set([]);
    this.quizAnswers.set({});
    this.quizSubmitted.set(false);
    this.quizScore.set(0);
    this.quizStarsEarned.set(null);
    this.quizNewBadges.set([]);
  }

  // --- Book Page OCR ---
  async onBookPageSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.errorMessage.set(null);
    this.isScanningPage.set(true);

    try {
      const scan$ = await this.readingService.scanBookPage(file);
      scan$.subscribe({
        next: (ocr) => {
          this.stopStoryListen();
          this.stopTeleprompterScroll();
          this.isScanningPage.set(false);
          this.selectedPassageId.set('custom-scan');
          this.passageTitle.set(ocr.title || 'Scanned Book Page');
          this.passageText.set(ocr.cleanedText);
          this.passageSummary.set(ocr.illustrativeSummary || null);
          this.activeSentenceIndex.set(0);
          this.activeWordDef.set(null);
          this.evaluation.set(null);
          this.resetQuiz();
          this.clearRecording();
        },
        error: (err) => {
          this.stopStoryListen();
          this.stopTeleprompterScroll();
          this.isScanningPage.set(false);
          this.errorMessage.set(
            err?.error?.error ||
              'Could not scan that book page yet. Check your API server and GEMINI_API_KEY.'
          );
        },
      });
    } catch (err) {
      this.isScanningPage.set(false);
      this.errorMessage.set(err instanceof Error ? err.message : 'Could not compress book page image.');
    } finally {
      input.value = '';
    }
  }

  // --- MediaRecorder Read-Aloud ---
  async toggleRecording(): Promise<void> {
    if (this.isRecording()) {
      this.stopRecording(true);
    } else {
      await this.startRecording();
    }
  }

  private async startRecording(): Promise<void> {
    this.errorMessage.set(null);
    this.infoNotice.set(null);
    this.evaluation.set(null);
    this.clearRecording();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.errorMessage.set('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = this.pickAudioMimeType();
      this.audioChunks = [];
      this.shouldAutoSubmitOnStop = false;
      this.speechDetectedDuringRecording = false;
      this.vadReady = false;
      this.ambientNoiseFloor = 0.022;
      this.noiseSamples = [];
      this.lastSpeechAt = Date.now();
      this.spokenMs = 0;
      this.reachedPassageEnd = false;
      this.expectedPassageWords = this.extractNormalizedWords(this.passageText());

      this.mediaRecorder = preferredMime
        ? new MediaRecorder(this.mediaStream, { mimeType: preferredMime })
        : new MediaRecorder(this.mediaStream);

      this.mediaRecorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          this.audioChunks.push(evt.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        const mimeType = this.mediaRecorder?.mimeType || preferredMime || '';
        const blob = mimeType
          ? new Blob(this.audioChunks, { type: mimeType })
          : new Blob(this.audioChunks);
        const autoSubmit = this.shouldAutoSubmitOnStop;
        const durationSec = Math.max(0, (Date.now() - this.recordingStartedAt) / 1000);
        const heardSpeech = !this.vadReady || this.speechDetectedDuringRecording;
        this.shouldAutoSubmitOnStop = false;

        this.stopAutoFinishMonitors();
        this.stopMediaTracks();

        if (blob.size < 400) {
          this.clearRecording();
          this.infoNotice.set(
            'We did not hear your voice yet — tap "Start Reading Aloud" and read the story when ready!'
          );
          return;
        }

        this.recordedBlob.set(blob);
        this.revokeAudioUrl();
        this.recordedAudioUrl.set(URL.createObjectURL(blob));

        if (autoSubmit && this.readingCheckMode() !== 'manual') {
          if (durationSec < 1.8 || !heardSpeech) {
            this.infoNotice.set(
              'We did not hear your voice yet — tap "Start Reading Aloud" and read the story when ready!'
            );
          } else {
            this.submitRecording();
          }
        }
      };

      this.stopStoryListen();
      if (preferredMime?.includes('mp4')) {
        this.mediaRecorder.start();
      } else {
        this.mediaRecorder.start(250);
      }
      this.recordingStartedAt = Date.now();
      this.recordingSeconds.set(0);
      this.isRecording.set(true);
      this.scrollPaused.set(false);
      this.scrollPauseReason.set(null);
      this.attachManualScrollListeners();
      this.startTeleprompterScroll();
      this.startAutoFinishMonitors();

      this.timerHandle = setInterval(() => {
        const elapsed = Math.floor((Date.now() - this.recordingStartedAt) / 1000);
        this.recordingSeconds.set(elapsed);
      }, 250);
    } catch {
      this.stopTeleprompterScroll();
      this.cleanupRecorder();
      this.errorMessage.set(
        'Microphone permission was denied. Please allow microphone access in your browser to read aloud!'
      );
    }
  }

  private stopRecording(allowAutoCheck = true): void {
    this.shouldAutoSubmitOnStop = allowAutoCheck && this.readingCheckMode() !== 'manual';
    this.isRecording.set(false);
    this.stopAutoFinishMonitors();
    this.stopTeleprompterScroll();
    this.detachManualScrollListeners();
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
    const elapsedSec = Math.max(1, (Date.now() - this.recordingStartedAt) / 1000);
    this.recordingSeconds.set(Math.round(elapsedSec));

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    } else {
      this.shouldAutoSubmitOnStop = false;
      this.stopMediaTracks();
    }
  }

  cancelAutoFinishCountdown(extraPauseMs = 3500): void {
    if (this.countdownHandle) {
      clearInterval(this.countdownHandle);
      this.countdownHandle = null;
    }
    this.autoFinishCountdown.set(null);
    this.autoFinishReason.set(null);
    if (this.isRecording()) {
      this.lastSpeechAt = Date.now() + extraPauseMs;
    }
  }

  private startAutoFinishCountdown(reason: 'end_of_text' | 'silence'): void {
    if (!this.isRecording() || this.countdownHandle) return;
    this.autoFinishReason.set(reason);
    this.autoFinishCountdown.set(3);

    this.countdownHandle = setInterval(() => {
      if (!this.isRecording()) {
        this.cancelAutoFinishCountdown(0);
        return;
      }
      const next = (this.autoFinishCountdown() ?? 1) - 1;
      if (next <= 0) {
        this.cancelAutoFinishCountdown(0);
        this.stopRecording(true);
      } else {
        this.autoFinishCountdown.set(next);
      }
    }, 1000);
  }

  private startAutoFinishMonitors(): void {
    this.stopAutoFinishMonitors();
    if (this.readingCheckMode() === 'manual' || !this.mediaStream) return;

    // 1. Live Web Audio API voice-activity & silence detector (0 extra API tokens)
    try {
      const AudioCtx =
        (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
          .AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      if (AudioCtx) {
        this.audioContext = new AudioCtx();
        const source = this.audioContext.createMediaStreamSource(this.mediaStream);
        const analyser = this.audioContext.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);

        const sampleBuffer = new Uint8Array(analyser.fftSize);
        this.vadReady = true;

        this.vadIntervalHandle = setInterval(() => {
          if (!this.isRecording()) return;
          analyser.getByteTimeDomainData(sampleBuffer);

          let sumSq = 0;
          for (let i = 0; i < sampleBuffer.length; i++) {
            const norm = (sampleBuffer[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / sampleBuffer.length);
          const now = Date.now();

          if (this.noiseSamples.length < 4) {
            this.noiseSamples.push(rms);
            const avg =
              this.noiseSamples.reduce((acc, v) => acc + v, 0) / this.noiseSamples.length;
            this.ambientNoiseFloor = Math.min(0.065, Math.max(0.015, avg * 1.85));
            return;
          }

          const speechThreshold = Math.max(0.022, this.ambientNoiseFloor);
          if (rms >= speechThreshold) {
            this.speechDetectedDuringRecording = true;
            this.lastSpeechAt = now;
            this.spokenMs += 120;
            if (this.autoFinishCountdown() !== null) {
              this.cancelAutoFinishCountdown(0);
            }
            return;
          }

          if (this.readingCheckMode() !== 'hands_free') return;
          if (this.autoFinishCountdown() !== null) return;
          if (this.activeWordDef() || this.loadingWord()) return;

          const silenceMs = now - this.lastSpeechAt;
          if (this.reachedPassageEnd && this.speechDetectedDuringRecording && silenceMs >= 1500) {
            this.startAutoFinishCountdown('end_of_text');
          } else if (
            this.speechDetectedDuringRecording &&
            this.spokenMs >= 2800 &&
            silenceMs >= 4500
          ) {
            this.startAutoFinishCountdown('silence');
          }
        }, 120);
      }
    } catch {
      this.vadReady = false;
    }

    // 2. Optional browser SpeechRecognition end-of-passage matcher (hands_free only)
    if (this.readingCheckMode() === 'hands_free') {
      this.startPassageEndRecognition();
    }
  }

  private startPassageEndRecognition(): void {
    if (typeof window === 'undefined' || this.expectedPassageWords.length === 0) return;

    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => NonNullable<ReadingCoachComponent['speechRecognition']> })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => NonNullable<ReadingCoachComponent['speechRecognition']> })
        .webkitSpeechRecognition;

    if (!SpeechRecCtor) return;

    try {
      const rec = new SpeechRecCtor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      const tailWords = this.expectedPassageWords.slice(-3);
      const lastWord = this.expectedPassageWords[this.expectedPassageWords.length - 1];
      const minSpokenCount = Math.max(3, Math.floor(this.expectedPassageWords.length * 0.55));

      rec.onresult = (rawEvent: unknown) => {
        if (!this.isRecording()) return;
        const evt = rawEvent as {
          results?: ArrayLike<{ 0?: { transcript?: string } }>;
        };
        if (!evt.results) return;

        let combined = '';
        for (let i = 0; i < evt.results.length; i++) {
          combined += ' ' + (evt.results[i]?.[0]?.transcript || '');
        }
        const spokenWords = this.extractNormalizedWords(combined);
        if (spokenWords.length === 0) return;

        this.speechDetectedDuringRecording = true;

        if (spokenWords.length >= minSpokenCount) {
          const recentWindow = spokenWords.slice(-8);
          const recentSet = new Set(recentWindow);
          const matchedTailCount = tailWords.filter((w) => recentSet.has(w)).length;
          const matchedLastStrongWord =
            Boolean(lastWord) && lastWord.length >= 4 && recentWindow.slice(-3).includes(lastWord);

          if (matchedTailCount >= Math.min(2, tailWords.length) || matchedLastStrongWord) {
            this.reachedPassageEnd = true;
          }
        }
      };

      rec.onerror = () => {
        // Silently fall back to Web Audio silence detector
      };

      rec.onend = () => {
        if (this.isRecording() && this.speechRecognition === rec && !this.reachedPassageEnd) {
          try {
            rec.start();
          } catch {
            // Ignore restart failure
          }
        }
      };

      this.speechRecognition = rec;
      rec.start();
    } catch {
      this.speechRecognition = null;
    }
  }

  private stopAutoFinishMonitors(): void {
    if (this.countdownHandle) {
      clearInterval(this.countdownHandle);
      this.countdownHandle = null;
    }
    this.autoFinishCountdown.set(null);
    this.autoFinishReason.set(null);

    if (this.vadIntervalHandle) {
      clearInterval(this.vadIntervalHandle);
      this.vadIntervalHandle = null;
    }
    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
    if (this.speechRecognition) {
      const rec = this.speechRecognition;
      this.speechRecognition = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore
      }
    }
  }

  private extractNormalizedWords(text: string): string[] {
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9'\s]+/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
  }

  submitRecording(): void {
    const blob = this.recordedBlob();
    const expectedText = this.passageText().trim();
    if (!blob || blob.size < 400) {
      this.errorMessage.set('Tap "Start Reading Aloud" and read the story aloud for a couple of seconds first!');
      return;
    }
    if (!expectedText) {
      this.errorMessage.set('Please select or scan a reading passage first.');
      return;
    }

    this.errorMessage.set(null);
    this.infoNotice.set(null);
    this.isEvaluating.set(true);

    this.readingService
      .evaluateReading({
        audioBlob: blob,
        expectedText,
        passageTitle: this.passageTitle(),
        studentId: this.activeStudent().id,
        durationSeconds: Math.max(1, this.recordingSeconds()),
        gradeLevel: this.activeStudent().gradeLevel,
      })
      .subscribe({
        next: (result) => {
          this.isEvaluating.set(false);
          this.evaluation.set(result);
          const curTitle = this.passageTitle().trim().toLowerCase();
          this.passages.update((list) =>
            list.map((p) =>
              p.title.trim().toLowerCase() === curTitle
                ? {
                    ...p,
                    readCount: (p.readCount || 0) + 1,
                    bestAccuracyPct: Math.max(p.bestAccuracyPct || 0, Math.round(result.accuracyPct)),
                  }
                : p
            )
          );
          if (result.student) {
            this.dashboardService.syncStudentProfile(result.student);
          }
          const learnerName = this.activeStudent().name;
          this.celebrationService.celebrateBigWin({
            title: `Great Job Reading, ${learnerName}!`,
            subtitle: `${Math.round(result.accuracyPct)}% accuracy • +${result.starsEarned} ⭐`,
            spokenPhrase: `Great job reading aloud, ${learnerName}! ${result.encouragementMessage}`,
            emoji: '📖',
          });
        },
        error: (err) => {
          this.isEvaluating.set(false);
          this.errorMessage.set(
            err?.error?.error ||
              'Tutor Balal could not check your recording yet. Verify the API server and GEMINI_API_KEY.'
          );
        },
      });
  }

  clearRecording(): void {
    this.recordedBlob.set(null);
    this.recordingSeconds.set(0);
    this.infoNotice.set(null);
    this.revokeAudioUrl();
  }

  readingCheckModeBadge(): string {
    switch (this.readingCheckMode()) {
      case 'hands_free':
        return '🪄 Hands-Free Auto-Check';
      case 'auto_on_stop':
        return '⚡ Auto-Check on Stop';
      default:
        return '✋ Review Before Check';
    }
  }

  // --- Read-Along Sentence-Synced Auto-Scroll & Teleprompter Controls ---
  toggleStoryListen(): void {
    if (this.isListeningStory()) {
      this.stopStoryListen();
      return;
    }
    const list = this.sentences();
    if (list.length === 0) return;

    this.scrollPaused.set(false);
    this.scrollPauseReason.set(null);
    this.isListeningStory.set(true);
    this.attachManualScrollListeners();

    const startIdx = this.rulerEnabled() ? Math.min(this.activeSentenceIndex(), list.length - 1) : 0;
    const token = ++this.listenToken;
    this.playSentenceAt(startIdx, token);
  }

  stopStoryListen(): void {
    this.listenToken++;
    if (this.isListeningStory()) {
      this.isListeningStory.set(false);
      this.listeningSentenceIndex.set(-1);
      this.voiceService.stop();
    }
    if (!this.isRecording()) {
      this.detachManualScrollListeners();
    }
  }

  private playSentenceAt(idx: number, token: number): void {
    const list = this.sentences();
    if (token !== this.listenToken || !this.isListeningStory()) return;
    if (idx >= list.length) {
      this.stopStoryListen();
      return;
    }

    this.listeningSentenceIndex.set(idx);
    if (this.rulerEnabled()) {
      this.activeSentenceIndex.set(idx);
    }

    if (!this.scrollPaused()) {
      this.scrollSentenceIntoView(idx);
    }

    // Warm the next sentence in client cache while this sentence plays for seamless ElevenLabs chaining
    if (idx + 1 < list.length) {
      this.voiceService.prefetch(list[idx + 1], { style: 'teacher' });
    }

    this.voiceService.speak(
      list[idx],
      () => {
        if (token !== this.listenToken || !this.isListeningStory()) return;
        this.playSentenceAt(idx + 1, token);
      },
      { style: 'teacher' }
    );
  }

  private scrollSentenceIntoView(idx: number): void {
    if (typeof document === 'undefined') return;
    const el = document.querySelector(`[data-sentence-index="${idx}"]`) as HTMLElement | null;
    if (!el) return;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'center',
    });
  }

  toggleScrollPause(): void {
    const nextPaused = !this.scrollPaused();
    this.scrollPaused.set(nextPaused);
    this.scrollPauseReason.set(nextPaused ? 'button' : null);

    if (!nextPaused) {
      this.scrollLastTs = 0;
      if (this.isListeningStory() && this.listeningSentenceIndex() >= 0) {
        this.scrollSentenceIntoView(this.listeningSentenceIndex());
      }
    }
  }

  toggleScrollPace(): void {
    this.scrollPace.update((p) => (p === 'normal' ? 'slow' : 'normal'));
  }

  private startTeleprompterScroll(): void {
    this.stopTeleprompterScroll();
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const bookEl = document.querySelector('.book-page-box') as HTMLElement | null;
    if (bookEl) {
      bookEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    this.scrollDelayTimer = setTimeout(() => {
      this.scrollDelayTimer = null;
      if (!this.isRecording()) return;
      this.scrollLastTs = 0;
      this.scrollAccum = 0;
      const tick = (ts: number): void => {
        if (!this.isRecording()) {
          this.scrollRafId = null;
          return;
        }
        if (this.scrollPaused()) {
          this.scrollLastTs = 0;
          this.scrollRafId = window.requestAnimationFrame(tick);
          return;
        }
        const box = document.querySelector('.book-page-box') as HTMLElement | null;
        if (box) {
          const rect = box.getBoundingClientRect();
          const clearanceBottom = window.innerWidth < 1120 ? 155 : 105;
          if (rect.bottom > window.innerHeight - clearanceBottom) {
            if (this.scrollLastTs > 0) {
              const dtSec = Math.min(0.1, (ts - this.scrollLastTs) / 1000);
              const pxPerSec = this.getTeleprompterPxPerSec();
              this.scrollAccum += pxPerSec * dtSec;
              if (this.scrollAccum >= 1) {
                const movePx = Math.floor(this.scrollAccum);
                this.scrollAccum -= movePx;
                window.scrollBy({ top: movePx, behavior: 'auto' });
              }
            }
            this.scrollLastTs = ts;
          }
        }
        this.scrollRafId = window.requestAnimationFrame(tick);
      };
      this.scrollRafId = window.requestAnimationFrame(tick);
    }, 1200);
  }

  private getTeleprompterPxPerSec(): number {
    const grade = this.activeStudent().gradeLevel ?? 3;
    const isSlow = this.scrollPace() === 'slow';
    if (grade <= 1) return isSlow ? 9 : 14;
    if (grade <= 3) return isSlow ? 13 : 20;
    return isSlow ? 17 : 26;
  }

  private stopTeleprompterScroll(): void {
    if (this.scrollDelayTimer) {
      clearTimeout(this.scrollDelayTimer);
      this.scrollDelayTimer = null;
    }
    if (this.scrollRafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.scrollRafId);
      this.scrollRafId = null;
    }
    this.scrollLastTs = 0;
    this.scrollAccum = 0;
  }

  private attachManualScrollListeners(): void {
    if (this.manualScrollAttached || typeof window === 'undefined') return;
    window.addEventListener('wheel', this.handleManualScroll, { passive: true });
    window.addEventListener('touchmove', this.handleManualScroll, { passive: true });
    this.manualScrollAttached = true;
  }

  private detachManualScrollListeners(): void {
    if (!this.manualScrollAttached || typeof window === 'undefined') return;
    window.removeEventListener('wheel', this.handleManualScroll);
    window.removeEventListener('touchmove', this.handleManualScroll);
    this.manualScrollAttached = false;
  }

  speakText(text: string): void {
    this.voiceService.speak(text);
  }

  formatTimer(totalSeconds: number): string {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  wordStatusLabel(status: WordReadStatus): string {
    switch (status) {
      case 'correct':
        return 'Read accurately';
      case 'mispronounced':
        return 'Practice this word';
      case 'skipped':
        return 'Skipped word';
      case 'self_corrected':
        return 'Self-corrected!';
    }
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }

  private pickAudioMimeType(): string | null {
    if (typeof MediaRecorder === 'undefined') return null;
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ];
    return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || null;
  }

  private stopMediaTracks(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
  }

  private cleanupRecorder(): void {
    this.shouldAutoSubmitOnStop = false;
    this.stopAutoFinishMonitors();
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore
      }
    }
    this.stopMediaTracks();
  }

  private revokeAudioUrl(): void {
    const current = this.recordedAudioUrl();
    if (current) {
      URL.revokeObjectURL(current);
      this.recordedAudioUrl.set(null);
    }
  }
}
