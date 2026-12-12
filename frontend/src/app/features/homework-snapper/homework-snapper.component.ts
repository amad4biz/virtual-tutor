import { CommonModule } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  CompressedImageResult,
  ConceptSummaryItem,
  formatGradeLabel,
} from '../../core/models/tutor.models';
import { DashboardService } from '../../core/services/dashboard.service';
import { HomeworkUploadService } from '../../core/services/homework-upload.service';
import { PrizeTrackerBannerComponent } from '../../shared/prize-tracker-banner/prize-tracker-banner.component';

@Component({
  selector: 'app-homework-snapper',
  standalone: true,
  imports: [CommonModule, PrizeTrackerBannerComponent],
  templateUrl: './homework-snapper.component.html',
  styleUrl: './homework-snapper.component.css',
})
export class HomeworkSnapperComponent {
  private readonly router = inject(Router);
  readonly dashboardService = inject(DashboardService);
  readonly homeworkService = inject(HomeworkUploadService);

  readonly activeStudent = this.dashboardService.activeStudent;
  readonly existingSession = computed(() => {
    const session = this.homeworkService.activeSession();
    const student = this.activeStudent();
    if (!session || student.id <= 0) return null;
    return session.studentId === student.id ? session : null;
  });

  readonly compressedImage = signal<CompressedImageResult | null>(null);
  readonly isCompressing = signal<boolean>(false);
  readonly isAnalyzing = signal<boolean>(false);
  readonly startingPracticeTag = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly cachedConcepts = signal<ConceptSummaryItem[]>([]);

  private lastStudentKey = '';
  private conceptsLoadSeq = 0;

  constructor() {
    effect(() => {
      const student = this.activeStudent();
      if (!student || student.id <= 0) return;
      const key = `${student.id}:${student.gradeLevel}`;
      if (key === this.lastStudentKey) return;
      const hadPrevious = this.lastStudentKey !== '';
      this.lastStudentKey = key;
      if (hadPrevious) {
        this.compressedImage.set(null);
        this.errorMessage.set(null);
      }
      this.loadConceptsForStudent(student.id);
    });
  }

  private loadConceptsForStudent(studentId: number): void {
    const seq = ++this.conceptsLoadSeq;
    this.homeworkService.getCachedConcepts(studentId).subscribe({
      next: (concepts) => {
        if (seq !== this.conceptsLoadSeq) return;
        this.cachedConcepts.set(concepts);
      },
      error: () => {
        // Non-blocking if backend is starting up
      },
    });
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.errorMessage.set(null);
    this.isCompressing.set(true);

    try {
      const result = await this.homeworkService.compressImage(file, 1024, 0.75);
      this.compressedImage.set(result);
    } catch (err) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'Could not prepare this image. Please try another photo.'
      );
    } finally {
      this.isCompressing.set(false);
      input.value = '';
    }
  }

  clearPhoto(): void {
    this.compressedImage.set(null);
    this.errorMessage.set(null);
  }

  analyzeHomework(): void {
    const img = this.compressedImage();
    if (!img) {
      this.errorMessage.set('Snap or pick a clear photo of your math problem first!');
      return;
    }

    this.errorMessage.set(null);
    this.isAnalyzing.set(true);

    this.homeworkService
      .analyzeHomework(img.blob, this.activeStudent().id)
      .subscribe({
        next: () => {
          this.isAnalyzing.set(false);
          this.router.navigate(['/math/session']);
        },
        error: (err) => {
          this.isAnalyzing.set(false);
          this.errorMessage.set(
            err?.error?.error ||
              'Professor Owl could not analyze that photo yet. Check your API server and GEMINI_API_KEY.'
          );
        },
      });
  }

  practiceCachedConcept(conceptTag: string): void {
    this.errorMessage.set(null);
    this.startingPracticeTag.set(conceptTag);

    this.homeworkService
      .startPracticeConcept(conceptTag, this.activeStudent().id)
      .subscribe({
        next: () => {
          this.startingPracticeTag.set(null);
          this.router.navigate(['/math/session']);
        },
        error: (err) => {
          this.startingPracticeTag.set(null);
          this.errorMessage.set(
            err?.error?.error || 'Could not start practice session. Is the backend server running?'
          );
        },
      });
  }

  resumeActiveSession(): void {
    this.router.navigate(['/math/session']);
  }

  formatKb(bytes: number): string {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  gradeLabel(level: number): string {
    return formatGradeLabel(level);
  }
}
