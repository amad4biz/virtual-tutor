import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ReadingEvaluationResult,
  ReadingPassage,
  WordReadStatus,
  formatGradeLabel,
} from '../../core/models/tutor.models';
import { DashboardService } from '../../core/services/dashboard.service';
import { ReadingService } from '../../core/services/reading.service';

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
  imports: [CommonModule, FormsModule],
  templateUrl: './reading-coach.component.html',
  styleUrl: './reading-coach.component.css',
})
export class ReadingCoachComponent implements OnInit, OnDestroy {
  private readonly readingService = inject(ReadingService);
  private readonly dashboardService = inject(DashboardService);

  readonly activeStudent = this.dashboardService.activeStudent;

  readonly passages = signal<ReadingPassage[]>(LOCAL_FALLBACK_PASSAGES);
  readonly selectedPassageId = signal<string>('g3-lantern-maple');
  readonly passageTitle = signal<string>(LOCAL_FALLBACK_PASSAGES[0].title);
  readonly passageText = signal<string>(LOCAL_FALLBACK_PASSAGES[0].text);
  readonly passageSummary = signal<string | null>(null);
  readonly largeTextMode = signal<boolean>(false);

  // Book Page OCR state
  readonly isScanningPage = signal<boolean>(false);

  // MediaRecorder state
  readonly isRecording = signal<boolean>(false);
  readonly recordingSeconds = signal<number>(0);
  readonly recordedBlob = signal<Blob | null>(null);
  readonly recordedAudioUrl = signal<string | null>(null);

  // Evaluation state
  readonly isEvaluating = signal<boolean>(false);
  readonly evaluation = signal<ReadingEvaluationResult | null>(null);
  readonly errorMessage = signal<string | null>(null);

  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private audioChunks: BlobPart[] = [];
  private timerHandle: ReturnType<typeof setInterval> | null = null;
  private recordingStartedAt = 0;

  ngOnInit(): void {
    this.readingService.getStarterPassages().subscribe({
      next: (list) => {
        if (list.length === 0) return;
        this.passages.set(list);
        const gradeMatch =
          list.find((p) => p.gradeLevel === this.activeStudent().gradeLevel) || list[0];
        this.selectPassage(gradeMatch);
      },
      error: () => {
        // Keep local fallback passage
      },
    });
  }

  ngOnDestroy(): void {
    this.cleanupRecorder();
    this.revokeAudioUrl();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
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
    this.evaluation.set(null);
    this.clearRecording();
  }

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
          this.evaluation.set(null);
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
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.88;
    utterance.pitch = 1.05;
    window.speechSynthesis.speak(utterance);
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
