import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PlatformConfigService } from '../../core/services/platform-config.service';

@Component({
  selector: 'app-feature-locked',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="locked-wrap">
      <article class="card locked-card">
        <div class="locked-emoji" aria-hidden="true">
          {{ isPaidLock() ? '👑' : '🚧' }}
        </div>
        <span class="badge" [class.badge-gold]="isPaidLock()" [class.badge-coral]="!isPaidLock()">
          {{ isPaidLock() ? 'Family Pro Module' : 'Temporarily Unavailable' }}
        </span>
        <h1>{{ moduleLabel() }}</h1>

        @if (isPaidLock()) {
          <p class="muted">
            This module is part of <strong>Tutor Balal Family Pro</strong>. Ask a parent to open the Parent Dashboard to unlock all paid modules for the whole family.
          </p>
        } @else {
          <p class="muted">
            This module is currently turned off by the site administrator. Try another learning activity in the meantime!
          </p>
        }

        <div class="locked-actions">
          @if (isPaidLock() && paymentsEnabled()) {
            <a class="btn btn-primary" routerLink="/parents">👑 Open Parent Dashboard to Upgrade</a>
          }
          <a class="btn btn-outline" routerLink="/math">🧮 Go to Math Helper</a>
          <a class="btn btn-outline" routerLink="/reading">📖 Go to Reading Coach</a>
        </div>
      </article>
    </section>
  `,
  styles: [
    `
      .locked-wrap {
        min-height: 60vh;
        display: grid;
        place-items: center;
        padding: 20px 12px;
      }

      .locked-card {
        max-width: 520px;
        width: 100%;
        text-align: center;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
        padding: 32px 24px;
      }

      .locked-emoji {
        font-size: 3rem;
        line-height: 1;
      }

      .locked-card h1 {
        margin: 0;
        font-size: 1.55rem;
      }

      .locked-card p {
        margin: 0;
        max-width: 44ch;
      }

      .locked-actions {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: center;
        margin-top: 8px;
      }
    `,
  ],
})
export class FeatureLockedComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly configService = inject(PlatformConfigService);

  readonly moduleKey = this.route.snapshot.paramMap.get('moduleKey') || '';
  readonly reason = this.route.snapshot.queryParamMap.get('reason') || 'disabled';

  readonly paymentsEnabled = this.configService.paymentsEnabled;
  readonly isPaidLock = computed(() => this.reason === 'paid');
  readonly moduleLabel = computed(() => this.configService.getModuleLabel(this.moduleKey));
}
