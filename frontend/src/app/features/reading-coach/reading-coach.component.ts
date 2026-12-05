import { CommonModule } from '@angular/common';
import { Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BadgeSummary,
  ComprehensionQuestion,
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

  // Reading Ruler state (dyslexia-friendly sentence focus)
  readonly rulerEnabled = signal<boolean>(false);
  readonly activeSentenceIndex = signal<number>(0);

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

  private lastLoadedKey = '';

  constructor() {
    effect(() => {
      const student = this.activeStudent();
      if (!student || student.id <= 0) return;
      const key = `${student.id}:${student.gradeLevel}`;
      if (key === this.lastLoadedKey) return;
      this.lastLoadedKey = key;
      this.loadPassagesForGrade(student.gradeLevel);
    });
  }

  private loadPassagesForGrade(gradeLevel: number): void {
    this.readingService.getStarterPassages(gradeLevel).subscribe({
      next: (list) => {
        if (list.length === 0) return;
        this.passages.set(list);
        this.selectPassage(list[0]);
      },
      error: () => {
        // Keep local fallback passage
      },
    });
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
    this.selectedPassageId.set(passage.id);
    this.passageTitle.set(passage.title);
    this.passageText.set(passage.text);
    this.passageSummary.set(null);
    this.activeSentenceIndex.set(0);
    this.activeWordDef.set(null);
    this.errorMessage.set(null);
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
  openComprehensionQuiz(): void {
    this.resetQuiz();
    this.loadingQuiz.set(true);
    this.errorMessage.set(null);

    this.readingService
      .getComprehensionQuiz(
        this.passageTitle(),
        this.passageText(),
        this.activeStudent().gradeLevel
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

    this.quizScore.set(correct);
    this.quizSubmitted.set(true);

    const learnerName = this.activeStudent().name;
    if (correct === qs.length) {
      this.celebrationService.celebrateBigWin({
        title: `Great Job, ${learnerName}!`,
        subtitle: `Perfect ${correct}/${qs.length} on the Story Quiz!`,
        spokenPhrase: `Hoo-hoo! Great job, ${learnerName}! You got every story question right!`,
        emoji: '🏆',
      });
    } else if (correct >= 1) {
      this.celebrationService.celebrateQuickWin(
        `Awesome Story Detective work, ${learnerName}!`,
        `Great job, ${learnerName}! You are a super story detective!`
      );
    }

    this.readingService
      .completeComprehension(this.activeStudent().id, correct)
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
      this.stopRecording();
    } else {
      await this.startRecording();
    }
  }

  private async startRecording(): Promise<void> {
    this.errorMessage.set(null);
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

      this.mediaRecorder = preferredMime
        ? new MediaRecorder(this.mediaStream, { mimeType: preferredMime })
        : new MediaRecorder(this.mediaStream);

      this.mediaRecorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          this.audioChunks.push(evt.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        const mimeType = this.mediaRecorder?.mimeType || 'audio/webm';
        const blob = new Blob(this.audioChunks, { type: mimeType });
        this.recordedBlob.set(blob);
        this.revokeAudioUrl();
        this.recordedAudioUrl.set(URL.createObjectURL(blob));
        this.stopMediaTracks();
      };

      this.mediaRecorder.start(250);
      this.recordingStartedAt = Date.now();
      this.recordingSeconds.set(0);
      this.isRecording.set(true);

      this.timerHandle = setInterval(() => {
        const elapsed = Math.floor((Date.now() - this.recordingStartedAt) / 1000);
        this.recordingSeconds.set(elapsed);
      }, 250);
    } catch {
      this.cleanupRecorder();
      this.errorMessage.set(
        'Microphone permission was denied. Please allow microphone access in your browser to read aloud!'
      );
    }
  }

  private stopRecording(): void {
    this.isRecording.set(false);
    if (this.timerHandle) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
    const elapsedSec = Math.max(1, (Date.now() - this.recordingStartedAt) / 1000);
    this.recordingSeconds.set(Math.round(elapsedSec));

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    } else {
      this.stopMediaTracks();
    }
  }

  submitRecording(): void {
    const blob = this.recordedBlob();
    const expectedText = this.passageText().trim();
    if (!blob) {
      this.errorMessage.set('Tap "Start Reading Aloud" and read the story first!');
      return;
    }
    if (!expectedText) {
      this.errorMessage.set('Please select or scan a reading passage first.');
      return;
    }

    this.errorMessage.set(null);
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
              'Professor Owl could not check your recording yet. Verify the API server and GEMINI_API_KEY.'
          );
        },
      });
  }

  clearRecording(): void {
    this.recordedBlob.set(null);
    this.recordingSeconds.set(0);
    this.revokeAudioUrl();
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
