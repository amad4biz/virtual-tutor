import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlatformConfigService } from '../../core/services/platform-config.service';

@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './landing-page.component.html',
  styleUrl: './landing-page.component.css',
})
export class LandingPageComponent {
  private readonly platformConfig = inject(PlatformConfigService);

  readonly paymentsEnabled = this.platformConfig.paymentsEnabled;
  readonly teacherSignupEnabled = this.platformConfig.teacherSignupEnabled;
  readonly trialDays = this.platformConfig.trialDays;
  readonly openFaqIndex = signal<number | null>(0);

  readonly features = [
    {
      emoji: '🧮',
      badge: 'Math Without Spoilers',
      title: 'Snap Homework → Twin Problems & Visual Slides',
      desc: 'Snap any K–6 worksheet photo. Tutor Balal never spoils the homework answer — instead it teaches the concept with illustrated audio slides, Socratic hints, and 3 Twin Problems.',
    },
    {
      emoji: '📖',
      badge: 'Hands-Free Read-Aloud',
      title: 'Live Reading Coach & Phonics Spotlight',
      desc: 'Kids read grade-matched stories or scan real book pages. Tutor Balal checks accuracy, WPM, highlights tricky words, and coaches 1 age-appropriate phonics rule at a time.',
    },
    {
      emoji: '⚡',
      badge: 'Daily 5-Minute Habits',
      title: 'Math Fluency & Adaptive Spelling Bee',
      desc: 'Mastered spelling words retire automatically while missed words return until nailed — plus parents can paste this week’s school spelling list directly into the app.',
    },
    {
      emoji: '💰',
      badge: 'Life Skills K–6',
      title: 'Money Smarts & 3-Jar Goal Lab',
      desc: 'Age-calibrated personal finance lessons from counting coins (K–2) to budgets, lemonade-stand profit, and compound interest (Grades 4–6).',
    },
  ];

  readonly faqs = computed(() => [
    {
      q: 'Will Tutor Balal just give my child the homework answer?',
      a: 'Never! Tutor Balal uses Socratic hints and Twin Problems with different numbers so your child actually learns how to solve their worksheet independently.',
    },
    {
      q: 'Can my child switch themselves down to Kindergarten to earn easy stars?',
      a: 'No — every child’s grade level is parent-locked across Math, Reading, Quests, and Money Smarts. Only a parent with the 4-digit PIN can change a child’s grade.',
    },
    {
      q: 'Is Tutor Balal safe and private for kids under 13?',
      a: 'Yes. There are zero ads, zero chat rooms, and zero behavioral trackers. Worksheet photos and read-aloud clips are processed transiently and deleted immediately. Parents can export or delete all family data anytime.',
    },
    this.paymentsEnabled()
      ? {
          q: 'How many children are included in one Family Pro subscription?',
          a: 'One Family Pro plan covers up to 6 children (Grades K–6), each with their own avatar, locked grade level, stars, streaks, and Parent Dashboard analytics.',
        }
      : {
          q: 'How many children can I add to one family account?',
          a: 'One family account supports up to 6 children (Grades K–6), each with their own avatar, locked grade level, stars, streaks, and Parent Dashboard analytics.',
        },
  ]);

  toggleFaq(idx: number): void {
    this.openFaqIndex.update((cur) => (cur === idx ? null : idx));
  }
}
