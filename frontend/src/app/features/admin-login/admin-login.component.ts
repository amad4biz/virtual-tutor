import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { OwlMascotComponent } from '../../shared/owl-mascot/owl-mascot.component';

@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, OwlMascotComponent],
  template: `
    <section class="admin-login-wrap">
      <article class="card admin-login-card">
        <div class="login-brand">
          <span class="owl-circle" aria-hidden="true">
            <app-owl-mascot equippedItem="classic_cap" [size]="54" />
          </span>
          <span class="badge badge-blue">🛡️ Owner &amp; Admin Access</span>
          <h1>Tutor Balal Admin Console</h1>
          <p class="muted">
            Sign in with an Owner or Admin account to toggle payments, configure Free/Paid modules, and inspect error logs.
          </p>
        </div>

        @if (errorMessage()) {
          <div class="alert alert-error" role="alert">
            <span aria-hidden="true">⚠️</span>
            <span>{{ errorMessage() }}</span>
          </div>
        }

        @if (isAuthenticated() && !isStaff()) {
          <div class="alert alert-info" role="status">
            <span aria-hidden="true">ℹ️</span>
            <span>
              Currently signed in as <strong>{{ parent()?.email }}</strong> (Parent role). Sign out to switch to an Owner/Admin account.
            </span>
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-primary" (click)="switchAccount()">
              Sign Out &amp; Use Admin Account
            </button>
            <a class="btn btn-outline" routerLink="/profiles">Back to App</a>
          </div>
        } @else {
          <form class="login-form" (ngSubmit)="submit()">
            <div class="field">
              <label for="adminEmail">Admin Email</label>
              <input
                id="adminEmail"
                name="email"
                type="email"
                class="input-control"
                autocomplete="email"
                placeholder="owner@yourdomain.com"
                [ngModel]="email()"
                (ngModelChange)="email.set($event)"
                required
              />
            </div>

            <div class="field">
              <label for="adminPassword">Password</label>
              <input
                id="adminPassword"
                name="password"
                type="password"
                class="input-control"
                autocomplete="current-password"
                placeholder="Enter your password"
                [ngModel]="password()"
                (ngModelChange)="password.set($event)"
                required
              />
            </div>

            <button
              type="submit"
              class="btn btn-primary btn-lg submit-btn"
              [disabled]="isSubmitting()"
            >
              {{ isSubmitting() ? 'Signing in...' : '🛡️ Sign In to Admin Console' }}
            </button>
          </form>

          <div class="login-footer">
            <a class="muted-link" routerLink="/auth">← Family Sign In</a>
            <a class="muted-link" routerLink="/">Home</a>
          </div>
        }
      </article>
    </section>
  `,
  styles: [
    `
      .admin-login-wrap {
        min-height: 72vh;
        display: grid;
        place-items: center;
        padding: 24px 12px;
      }

      .admin-login-card {
        width: 100%;
        max-width: 460px;
        display: flex;
        flex-direction: column;
        gap: 18px;
        padding: 28px;
      }

      .login-brand {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 8px;
      }

      .owl-circle {
        width: 72px;
        height: 72px;
        border-radius: 20px;
        background: linear-gradient(135deg, #dbeafe, #eff6ff);
        display: grid;
        place-items: center;
        border: 2px solid #bfdbfe;
      }

      .login-brand h1 {
        margin: 4px 0 0;
        font-size: 1.55rem;
      }

      .login-brand p {
        margin: 0;
        font-size: 0.94rem;
      }

      .login-form {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .field label {
        font-size: 0.88rem;
        font-weight: 800;
        color: #1e293b;
      }

      .submit-btn {
        width: 100%;
        margin-top: 4px;
      }

      .btn-row {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: center;
      }

      .login-footer {
        display: flex;
        justify-content: space-between;
        padding-top: 8px;
        border-top: 1px solid #e2e8f0;
        font-size: 0.9rem;
      }

      .muted-link {
        color: #475569;
        text-decoration: none;
        font-weight: 700;
      }

      .muted-link:hover {
        color: #1d4ed8;
        text-decoration: underline;
      }
    `,
  ],
})
export class AdminLoginComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly isAuthenticated = this.authService.isAuthenticated;
  readonly parent = this.authService.parent;

  readonly email = signal<string>('');
  readonly password = signal<string>('');
  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  isStaff(): boolean {
    const role = this.parent()?.role;
    return role === 'owner' || role === 'admin';
  }

  ngOnInit(): void {
    if (this.isAuthenticated() && this.isStaff()) {
      this.router.navigate(['/admin']);
    }
  }

  switchAccount(): void {
    this.authService.logout(false);
    this.errorMessage.set(null);
  }

  submit(): void {
    const email = this.email().trim();
    const password = this.password();
    if (!email || !password || this.isSubmitting()) return;

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    this.authService.login({ email, password }).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        const role = res.parent?.role;
        if (role === 'owner' || role === 'admin') {
          this.router.navigate(['/admin']);
        } else {
          this.authService.logout(false);
          this.errorMessage.set(
            'This account does not have Owner or Admin permissions. Sign in with an Owner/Admin email.'
          );
        }
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Sign-in failed. Please check your admin email and password.'
        );
      },
    });
  }
}
