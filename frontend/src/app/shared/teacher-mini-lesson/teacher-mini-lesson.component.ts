import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { DashboardService } from '../../core/services/dashboard.service';
import { TeacherExplainerService } from '../../core/services/teacher-explainer.service';
import { VoiceService } from '../../core/services/voice.service';
import { ExplainerSlideVisualComponent } from '../explainer-slide-visual/explainer-slide-visual.component';
import { OwlMascotComponent } from '../owl-mascot/owl-mascot.component';

@Component({
  selector: 'app-teacher-mini-lesson',
  standalone: true,
  imports: [CommonModule, OwlMascotComponent, ExplainerSlideVisualComponent],
  templateUrl: './teacher-mini-lesson.component.html',
  styleUrl: './teacher-mini-lesson.component.css',
})
export class TeacherMiniLessonComponent {
  readonly explainer = inject(TeacherExplainerService);
  readonly voiceService = inject(VoiceService);
  readonly dashboardService = inject(DashboardService);

  readonly isOpen = this.explainer.isOpen;
  readonly isLoading = this.explainer.isLoading;
  readonly lesson = this.explainer.lesson;
  readonly currentStep = this.explainer.currentStep;
  readonly currentSlideIndex = this.explainer.currentSlideIndex;
  readonly isPlayingSlides = this.explainer.isPlayingSlides;
  readonly currentTopicHint = this.explainer.currentTopicHint;
  readonly errorMessage = this.explainer.errorMessage;
  readonly slowMode = this.explainer.slowMode;
  readonly isSpeaking = this.voiceService.isSpeaking;
  readonly isLoadingAudio = this.voiceService.isLoadingAudio;
  readonly activeStudent = this.dashboardService.activeStudent;

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.explainer.close();
    }
  }
}
