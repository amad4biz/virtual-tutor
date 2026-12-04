import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-auth-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './auth-page.component.html',
  styleUrl: './auth-page.component.css',
})
export class AuthPageComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly mode = signal<'login' | 'register'>('login');
  readonly isSubmitting = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  // Login form state
  readonly loginEmail = signal<string>('');
  readonly loginPassword = signal<string>('');

  // Register form state
  readonly regName = signal<string>('');
  readonly regEmail = signal<string>('');
  readonly regPassword = signal<string>('');
  readonly regPinCode = signal<string>('1234');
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

  setMode(next: 'login' | 'register'): void {
    this.mode.set(next);
    this.errorMessage.set(null);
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
    this.authService.login({ email, password }).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.router.navigate(['/profiles']);
      },
      error: (err) => {
        this.isSubmitting.set(false);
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
    const firstChildName = this.childName().trim();

    if (!name || !email || password.length < 6) {
      this.errorMessage.set('Enter your name, a valid email, and a password of at least 6 characters.');
      return;
    }
    if (!/^\d{4}$/.test(pinCode)) {
      this.errorMessage.set('Parent PIN must be exactly 4 digits (for example: 1234).');
      return;
    }

    this.isSubmitting.set(true);
    this.authService
      .register({
        name,
        email,
        password,
        pinCode,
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
        next: () => {
          this.isSubmitting.set(false);
          this.router.navigate(['/profiles']);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.errorMessage.set(err?.error?.error || 'Could not create family account.');
        },
      });
  }
}
