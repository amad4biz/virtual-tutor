import { CommonModule } from '@angular/common';
import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
  imports: [CommonModule, FormsModule, PrizeTrackerBannerComponent],
  templateUrl: './homework-snapper.component.html',
  styleUrl: './homework-snapper.component.css',
})
export class HomeworkSnapperComponent implements OnInit {
  private readonly router = inject(Router);
  readonly dashboardService = inject(DashboardService);
  readonly homeworkService = inject(HomeworkUploadService);

  readonly activeStudent = this.dashboardService.activeStudent;
  readonly existingSession = this.homeworkService.activeSession;

  readonly selectedGrade = signal<number>(3);
  readonly compressedImage = signal<CompressedImageResult | null>(null);
  readonly isCompressing = signal<boolean>(false);
  readonly isAnalyzing = signal<boolean>(false);
  readonly startingPracticeTag = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly cachedConcepts = signal<ConceptSummaryItem[]>([]);

  readonly grades = [
    { value: 0, label: 'Kindergarten (K)' },
    { value: 1, label: 'Grade 1' },
    { value: 2, label: 'Grade 2' },
    { value: 3, label: 'Grade 3' },
    { value: 4, label: 'Grade 4' },
    { value: 5, label: 'Grade 5' },
    { value: 6, label: 'Grade 6' },
  ];

  constructor() {
    effect(() => {
      const student = this.activeStudent();
      this.selectedGrade.set(student.gradeLevel);
    });

    effect(() => {
      const grade = this.selectedGrade();
      this.loadConceptsForGrade(grade);
    });
  }

  ngOnInit(): void {
    this.loadConceptsForGrade(this.selectedGrade());
  }

  private loadConceptsForGrade(gradeLevel: number): void {
    this.homeworkService.getCachedConcepts(gradeLevel).subscribe({
      next: (concepts) => this.cachedConcepts.set(concepts),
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
      const result = await this.homeworkService.compressImage(file, 1600, 0.82);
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
      .analyzeHomework(img.blob, this.activeStudent().id, this.selectedGrade())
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
