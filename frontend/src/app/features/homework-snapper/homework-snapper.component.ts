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
  readonly isLoadingConcepts = signal<boolean>(false);
  readonly selectedGradeOffset = signal<-1 | 0 | 1>(0);
  readonly selectedDomain = signal<string>('All');

  readonly canReviewPrevGrade = computed(() => this.activeStudent().gradeLevel > 0);
  readonly canChallengeNextGrade = computed(() => this.activeStudent().gradeLevel < 6);
  readonly viewingGradeLevel = computed(() => {
    const base = this.activeStudent().gradeLevel;
    const offset = this.selectedGradeOffset();
    return Math.max(0, Math.min(6, base + offset));
  });

  readonly curatedConcepts = computed(() =>
    this.cachedConcepts().filter((c) => c.isCurated !== false)
  );
  readonly practicedCount = computed(
    () => this.curatedConcepts().filter((c) => c.practiced).length
  );
  readonly totalCuratedCount = computed(() => this.curatedConcepts().length);
  readonly progressPct = computed(() => {
    const total = this.totalCuratedCount();
    return total > 0 ? Math.round((this.practicedCount() / total) * 100) : 0;
  });

  readonly upNextConcept = computed<ConceptSummaryItem | null>(() => {
    const list = this.curatedConcepts();
    if (list.length === 0) return this.cachedConcepts()[0] || null;
    return list.find((c) => !c.practiced) || list[0];
  });

  readonly domainFilters = computed<Array<{ label: string; count: number; emoji: string }>>(() => {
    const all = this.cachedConcepts();
    const order = [
      'Numbers & Place Value',
      'Operations',
      'Fractions & Decimals',
      'Geometry & Measurement',
      'Algebra, Ratios & Data',
      'Worksheet & Custom',
    ];
    const counts = new Map<string, number>();
    for (const c of all) {
      const dom = c.domain || 'Operations';
      counts.set(dom, (counts.get(dom) || 0) + 1);
    }
    const items: Array<{ label: string; count: number; emoji: string }> = [
      { label: 'All', count: all.length, emoji: '📚' },
    ];
    for (const dom of order) {
      const cnt = counts.get(dom) || 0;
      if (cnt > 0) {
        items.push({ label: dom, count: cnt, emoji: this.domainEmoji(dom) });
      }
    }
    for (const [dom, cnt] of counts.entries()) {
      if (!order.includes(dom) && cnt > 0) {
        items.push({ label: dom, count: cnt, emoji: '🧮' });
      }
    }
    return items;
  });

  readonly filteredConcepts = computed(() => {
    const dom = this.selectedDomain();
    const list = this.cachedConcepts();
    if (dom === 'All') return list;
    return list.filter((c) => (c.domain || 'Operations') === dom);
  });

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
      this.selectedGradeOffset.set(0);
      this.selectedDomain.set('All');
      if (hadPrevious) {
        this.compressedImage.set(null);
        this.errorMessage.set(null);
      }
      this.loadConceptsForStudent(student.id, student.gradeLevel);
    });
  }

  selectGradeOffset(offset: -1 | 0 | 1): void {
    const student = this.activeStudent();
    if (!student || student.id <= 0) return;
    const target = Math.max(0, Math.min(6, student.gradeLevel + offset));
    const normalizedOffset = (target - student.gradeLevel) as -1 | 0 | 1;
    if (normalizedOffset === this.selectedGradeOffset()) return;
    this.selectedGradeOffset.set(normalizedOffset);
    this.selectedDomain.set('All');
    this.loadConceptsForStudent(student.id, target);
  }

  selectDomain(domain: string): void {
    this.selectedDomain.set(domain);
  }

  domainEmoji(domain?: string): string {
    switch (domain) {
      case 'Numbers & Place Value':
        return '🔢';
      case 'Operations':
        return '➕';
      case 'Fractions & Decimals':
        return '🍕';
      case 'Geometry & Measurement':
        return '📐';
      case 'Algebra, Ratios & Data':
        return '📊';
      case 'Worksheet & Custom':
        return '📷';
      default:
        return '🧮';
    }
  }

  private loadConceptsForStudent(studentId: number, gradeLevel: number): void {
    const seq = ++this.conceptsLoadSeq;
    this.isLoadingConcepts.set(true);
    this.homeworkService.getCachedConcepts(studentId, gradeLevel).subscribe({
      next: (concepts) => {
        if (seq !== this.conceptsLoadSeq) return;
        this.isLoadingConcepts.set(false);
        this.cachedConcepts.set(concepts);
      },
      error: () => {
        if (seq !== this.conceptsLoadSeq) return;
        this.isLoadingConcepts.set(false);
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
              'Tutor Balal could not analyze that photo yet. Check your API server and GEMINI_API_KEY.'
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
