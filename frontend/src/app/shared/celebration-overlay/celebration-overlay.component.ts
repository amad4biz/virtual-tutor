import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { CelebrationService } from '../../core/services/celebration.service';

@Component({
  selector: 'app-celebration-overlay',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './celebration-overlay.component.html',
  styleUrl: './celebration-overlay.component.css',
})
export class CelebrationOverlayComponent {
  private readonly celebrationService = inject(CelebrationService);

  readonly celebration = this.celebrationService.activeCelebration;

  readonly confettiPieces = [
    { left: '8%', delay: '0s', emoji: '⭐', color: '#F59E0B' },
    { left: '16%', delay: '0.12s', emoji: '🎉', color: '#2563EB' },
    { left: '24%', delay: '0.05s', emoji: '✨', color: '#16A34A' },
    { left: '33%', delay: '0.18s', emoji: '🌟', color: '#E11D48' },
    { left: '42%', delay: '0.08s', emoji: '🦉', color: '#0F766E' },
    { left: '50%', delay: '0.02s', emoji: '⭐', color: '#F59E0B' },
    { left: '58%', delay: '0.15s', emoji: '🎊', color: '#7C3AED' },
    { left: '66%', delay: '0.06s', emoji: '✨', color: '#16A34A' },
    { left: '74%', delay: '0.2s', emoji: '🌟', color: '#2563EB' },
    { left: '83%', delay: '0.1s', emoji: '🎉', color: '#E11D48' },
    { left: '91%', delay: '0.04s', emoji: '⭐', color: '#F59E0B' },
  ];
}
