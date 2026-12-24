import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';
import { PlatformConfigService } from '../../core/services/platform-config.service';

@Component({
  selector: 'app-auth-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './auth-page.component.html',
  styleUrl: './auth-page.component.css',
})
export class AuthPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  readonly platformConfig = inject(PlatformConfigService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly paymentsEnabled = this.platformConfig.paymentsEnabled;
  readonly requireApprovalWhenFree = this.platformConfig.requireApprovalWhenFree;
  readonly teacherSignupEnabled = this.platformConfig.teacherSignupEnabled;
  readonly trialDays = this.platformConfig.trialDays;

  readonly enableDemoMode = environment.enableDemoMode;
  readonly mode = signal<'login' | 'register' | 'forgot' | 'reset'>('login');
  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly pendingApprovalMessage = signal<string | null>(null);
  readonly verifyEmailMessage = signal<string | null>(null);
  readonly unverifiedEmail = signal<string>('');
  readonly isResendingVerify = signal<boolean>(false);

  // Login form state
  readonly loginEmail = signal<string>('');
  readonly loginPassword = signal<string>('');

  // Forgot / Reset Password state
  readonly forgotEmail = signal<string>('');
  readonly resetToken = signal<string>('');
  readonly resetNewPassword = signal<string>('');

  // Register form state
  readonly regAccountType = signal<'parent' | 'teacher'>('parent');
  readonly regClassroomName = signal<string>('');
  readonly regName = signal<string>('');
  readonly regEmail = signal<string>('');
  readonly regPassword = signal<string>('');
  readonly regPinCode = signal<string>('1234');
  readonly coppaConsent = signal<boolean>(false);
  readonly islamicOptIn = signal<boolean>(false);
  readonly honeypotWebsite = signal<string>('');
  readonly childName = signal<string>('');
  readonly childGrade = signal<number>(3);
  readonly childEmoji = signal<string>('🦊');
  readonly childColor = signal<string>('#2563EB');

  readonly avatarChoices = ['🦊', '🦉', '🐻', '🐼', '🦁', '🦄', '🐸', '🚀'];
  readonly colorChoices = ['#2563EB', '#0F766E', '#D97706', '#BE123C', '#7C3AED', '#15803D'];
  readonly grades = [
    { value: 0, label: 'Kindergarten (K)' },
    { value: 1, label: 'Grade 1' },
    { value: 2, label: 'Grade 2' },
    { value: 3, label: 'Grade 3' },
    { value: 4, label: 'Grade 4' },
    { value: 5, label: 'Grade 5' },
    { value: 6, label: 'Grade 6' },
  ];

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('resetToken');
    const tab = this.route.snapshot.queryParamMap.get('tab');
    const type = this.route.snapshot.queryParamMap.get('type');
    const verified = this.route.snapshot.queryParamMap.get('verified');
    if (token) {
      this.resetToken.set(token);
      this.mode.set('reset');
    } else if (verified === '1') {
      this.mode.set('login');
      this.successMessage.set(
        'Your email address is verified! Sign in below to continue to Tutor Balal.'
      );
    } else if (tab === 'register' || type === 'teacher') {
      this.mode.set('register');
      if (type === 'teacher' && this.teacherSignupEnabled()) {
        this.regAccountType.set('teacher');
      }
    }
  }

  setMode(next: 'login' | 'register' | 'forgot' | 'reset'): void {
    this.mode.set(next);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.pendingApprovalMessage.set(null);
    this.verifyEmailMessage.set(null);
    this.unverifiedEmail.set('');
  }

  resendVerification(targetEmail?: string): void {
    const email = (targetEmail || this.unverifiedEmail() || this.regEmail() || this.loginEmail()).trim();
    if (!email) {
      this.errorMessage.set('Please enter your email address first.');
      return;
    }
    this.isResendingVerify.set(true);
    this.errorMessage.set(null);
    this.authService.resendVerificationEmail(email).subscribe({
      next: (res) => {
        this.isResendingVerify.set(false);
        this.successMessage.set(res.message);
        if (res.verified) {
          this.unverifiedEmail.set('');
          this.verifyEmailMessage.set(null);
          this.mode.set('login');
        }
      },
      error: (err) => {
        this.isResendingVerify.set(false);
        this.errorMessage.set(
          err?.error?.error || 'Could not resend verification email right now. Please try again.'
        );
      },
    });
  }

  submitForgotPassword(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    const email = this.forgotEmail().trim();
    if (!email) {
      this.errorMessage.set('Please enter the parent email address for your account.');
      return;
    }

    this.isSubmitting.set(true);
    this.authService.forgotPassword(email).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        this.successMessage.set(res.message);
        if (res.devResetToken) {
          this.resetToken.set(res.devResetToken);
          this.mode.set('reset');
        }
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not start password reset right now.');
      },
    });
  }

  submitResetPassword(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
    const token = this.resetToken().trim();
    const newPassword = this.resetNewPassword();
    if (!token) {
      this.errorMessage.set('Reset token is missing. Please request a new password reset link.');
      return;
    }
    if (newPassword.length < 6) {
      this.errorMessage.set('New password must be at least 6 characters long.');
      return;
    }

    this.isSubmitting.set(true);
    this.authService.resetPassword(token, newPassword).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        this.resetNewPassword.set('');
        this.resetToken.set('');
        this.mode.set('login');
        this.successMessage.set(res.message);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(err?.error?.error || 'Could not reset password. Request a fresh link.');
      },
    });
  }

  fillDemoCredentials(): void {
    this.mode.set('login');
    this.loginEmail.set('jordan.rivera@professorowl.app');
    this.loginPassword.set('OwlTutor123!');
    this.errorMessage.set(null);
    this.submitLogin();
  }

  submitLogin(): void {
    this.errorMessage.set(null);
    const email = this.loginEmail().trim();
    const password = this.loginPassword();

    if (!email || !password) {
      this.errorMessage.set('Please enter both your parent email and password.');
      return;
    }

    this.isSubmitting.set(true);
    this.unverifiedEmail.set('');
    this.authService.login({ email, password }).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.platformConfig.clearBillingStatus();
        this.router.navigate(['/profiles']);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        if (err?.error?.code === 'EMAIL_NOT_VERIFIED') {
          this.unverifiedEmail.set(err?.error?.email || email);
        }
        this.errorMessage.set(err?.error?.error || 'Could not sign in. Check your credentials and try again.');
      },
    });
  }

  submitRegister(): void {
    this.errorMessage.set(null);
    const name = this.regName().trim();
    const email = this.regEmail().trim();
    const password = this.regPassword();
    const pinCode = this.regPinCode().trim();
    const accountType = this.teacherSignupEnabled() ? this.regAccountType() : 'parent';
    const classroomName = this.regClassroomName().trim();
    const firstChildName = this.childName().trim();

    if (!name || !email || password.length < 6) {
      this.errorMessage.set('Enter your name, a valid email, and a password of at least 6 characters.');
      return;
    }
    if (!/^\d{4}$/.test(pinCode)) {
      this.errorMessage.set(
        `${accountType === 'teacher' ? 'Teacher' : 'Parent'} PIN must be exactly 4 digits (for example: 1234).`
      );
      return;
    }
    if (!this.coppaConsent()) {
      this.errorMessage.set(
        'Please confirm consent to the Terms of Service and Children’s Privacy Policy (COPPA).'
      );
      return;
    }

    this.isSubmitting.set(true);
    this.pendingApprovalMessage.set(null);
    this.verifyEmailMessage.set(null);
    this.authService
      .register({
        name,
        email,
        password,
        pinCode,
        accountType,
        classroomName: accountType === 'teacher' && classroomName ? classroomName : undefined,
        coppaConsent: true,
        islamicStudiesEnabled: this.islamicOptIn(),
        website: this.honeypotWebsite(),
        firstChild: firstChildName
          ? {
              name: firstChildName,
              gradeLevel: this.childGrade(),
              avatarEmoji: this.childEmoji(),
              avatarColor: this.childColor(),
            }
          : undefined,
      })
      .subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          if (res.requiresEmailVerification) {
            this.unverifiedEmail.set(res.email || email);
            this.verifyEmailMessage.set(
              res.message ||
                `We sent a verification link to ${email}. Please click it before signing in.`
            );
            this.regPassword.set('');
            return;
          }
          if (res.pendingApproval) {
            this.pendingApprovalMessage.set(
              res.message ||
                'Your family account request has been submitted! You will be able to sign in as soon as an admin approves it.'
            );
            this.regPassword.set('');
            return;
          }
          this.platformConfig.clearBillingStatus();
          this.router.navigate(['/profiles']);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(err?.error?.error || 'Could not create family account.');
        },
      });
  }
}
