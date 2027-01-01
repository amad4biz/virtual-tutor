import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import {
  BulkCreateStudentItem,
  CompleteSessionResponse,
  CreateStudentPayload,
  FamilyTodaySummaryResponse,
  ParentDashboardAnalytics,
  ParentEmailPreferences,
  ParentEmailPreferencesResponse,
  ParentEmailPreviewResponse,
  ParentEmailSendResponse,
  StudentDailyActivityResponse,
  StudentProfile,
} from '../models/tutor.models';

const ACTIVE_STUDENT_KEY_PREFIX = 'professor_owl_active_student_';

const PLACEHOLDER_STUDENT: StudentProfile = {
  id: 0,
  parentId: 0,
  name: 'Learner',
  gradeLevel: 3,
  avatarEmoji: '🦉',
  avatarColor: '#2563EB',
  starsTotal: 0,
  currentStreakDays: 0,
};

function isSameStudentProfile(a: StudentProfile, b: StudentProfile): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof StudentProfile>;
  for (const key of keys) {
    if (a[key] !== b[key]) {
      return false;
    }
  }
  return true;
}

function isSameStudentList(a: StudentProfile[], b: StudentProfile[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item, idx) => isSameStudentProfile(item, b[idx]));
}

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  private readonly http = inject(HttpClient);

  readonly students = signal<StudentProfile[]>([]);
  readonly activeStudentId = signal<number>(0);
  readonly loadingStudents = signal<boolean>(false);
  readonly studentsLoaded = signal<boolean>(false);
  readonly apiOfflineNotice = signal<string | null>(null);

  private currentParentId = 0;

  readonly activeStudent = computed<StudentProfile>(() => {
    const list = this.students();
    const id = this.activeStudentId();
    return list.find((s) => s.id === id) || list[0] || PLACEHOLDER_STUDENT;
  });

  setStudentsFromAuth(list: StudentProfile[], parentId: number): void {
    this.currentParentId = parentId;
    if (!isSameStudentList(this.students(), list)) {
      this.students.set(list);
    }
    this.studentsLoaded.set(true);
    this.apiOfflineNotice.set(null);

    if (list.length === 0) {
      this.activeStudentId.set(0);
      return;
    }

    const savedId = this.readSavedStudentId(parentId);
    if (savedId && list.some((s) => s.id === savedId)) {
      this.activeStudentId.set(savedId);
    } else if (!list.some((s) => s.id === this.activeStudentId())) {
      this.activeStudentId.set(list[0].id);
      this.saveStudentId(parentId, list[0].id);
    }
  }

  clearSession(): void {
    this.currentParentId = 0;
    this.students.set([]);
    this.activeStudentId.set(0);
    this.studentsLoaded.set(false);
    this.apiOfflineNotice.set(null);
  }

  loadStudents(): Observable<StudentProfile[]> {
    this.loadingStudents.set(true);
    return this.http.get<{ students: StudentProfile[] }>('/api/dashboard/students').pipe(
      map((res) => res.students || []),
      tap((list) => {
        this.loadingStudents.set(false);
        this.apiOfflineNotice.set(null);
        const parentId = list[0]?.parentId || this.currentParentId;
        this.setStudentsFromAuth(list, parentId);
      }),
      catchError((err) => {
        this.loadingStudents.set(false);
        if (err?.status !== 401 && err?.status !== 402 && err?.status !== 403) {
          this.apiOfflineNotice.set(
            'Backend API or MySQL is not reachable yet. Start MySQL, run npm run db:init, and run npm run dev.'
          );
        }
        return of(this.students());
      })
    );
  }

  selectStudent(studentId: number): void {
    this.activeStudentId.set(studentId);
    const parentId = this.activeStudent().parentId || this.currentParentId;
    if (parentId) {
      this.saveStudentId(parentId, studentId);
    }
  }

  syncStudentProfile(updated: StudentProfile | null): void {
    if (!updated) return;
    this.students.update((list) => {
      const existing = list.find((s) => s.id === updated.id);
      if (!existing) return [...list, updated];
      const merged: StudentProfile = { ...existing, ...updated };
      if (isSameStudentProfile(existing, merged)) {
        return list;
      }
      return list.map((s) => (s.id === updated.id ? merged : s));
    });
  }

  createStudent(payload: CreateStudentPayload): Observable<StudentProfile> {
    return this.http
      .post<{ student: StudentProfile }>('/api/dashboard/students', payload)
      .pipe(
        map((res) => res.student),
        tap((student) => {
          this.students.update((list) => [...list, student]);
          this.selectStudent(student.id);
        })
      );
  }

  createStudentsBulk(
    students: BulkCreateStudentItem[],
    defaultGradeLevel = 3,
    classroomGroup?: string
  ): Observable<StudentProfile[]> {
    return this.http
      .post<{ students: StudentProfile[] }>('/api/dashboard/students/bulk', {
        students,
        defaultGradeLevel,
        classroomGroup: classroomGroup || undefined,
      })
      .pipe(
        map((res) => res.students || []),
        tap((created) => {
          if (created.length > 0) {
            this.students.update((list) => [...list, ...created]);
            if (!this.activeStudentId()) {
              this.selectStudent(created[0].id);
            }
          }
        })
      );
  }

  updateStudent(id: number, payload: Partial<CreateStudentPayload>): Observable<StudentProfile> {
    return this.http
      .put<{ student: StudentProfile }>(`/api/dashboard/students/${id}`, payload)
      .pipe(
        map((res) => res.student),
        tap((student) => this.syncStudentProfile(student))
      );
  }

  deleteStudent(id: number, pinCode: string): Observable<number> {
    return this.http
      .delete<{ deletedId: number }>(`/api/dashboard/students/${id}`, {
        headers: { 'X-Confirm-Pin': pinCode },
        body: { pinCode },
      })
      .pipe(
        map((res) => res.deletedId),
        tap((deletedId) => {
          this.students.update((list) => list.filter((s) => s.id !== deletedId));
          const remaining = this.students();
          if (remaining.length > 0 && this.activeStudentId() === deletedId) {
            this.selectStudent(remaining[0].id);
          } else if (remaining.length === 0) {
            this.activeStudentId.set(0);
          }
        })
      );
  }

  completeHomeworkSession(
    sessionId: number,
    studentAnswer: string,
    hintsUsed: number,
    problemsSolved = 1
  ): Observable<CompleteSessionResponse> {
    return this.http
      .post<CompleteSessionResponse>(`/api/dashboard/sessions/${sessionId}/complete`, {
        studentAnswer,
        hintsUsed,
        problemsSolved,
      })
      .pipe(
        tap((res) => {
          if (res.student) {
            this.syncStudentProfile(res.student);
          }
        })
      );
  }

  getParentAnalytics(studentId: number): Observable<ParentDashboardAnalytics> {
    return this.http.get<ParentDashboardAnalytics>(`/api/dashboard/parent/${studentId}`);
  }

  getStudentDailyActivity(
    studentId: number,
    days: 7 | 14 | 30 = 14
  ): Observable<StudentDailyActivityResponse> {
    const tz = this.resolveBrowserTimeZone();
    return this.http.get<StudentDailyActivityResponse>(
      `/api/dashboard/parent/${studentId}/daily-activity`,
      { params: { days: String(days), tz } }
    );
  }

  getFamilyTodaySummary(): Observable<FamilyTodaySummaryResponse> {
    const tz = this.resolveBrowserTimeZone();
    return this.http.get<FamilyTodaySummaryResponse>('/api/dashboard/family-today', {
      params: { tz },
    });
  }

  private resolveBrowserTimeZone(): string {
    try {
      return typeof Intl !== 'undefined'
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        : 'UTC';
    } catch {
      return 'UTC';
    }
  }

  updatePhonicsStatus(
    gapId: number,
    status: 'active' | 'improving' | 'mastered'
  ): Observable<{ id: number; status: string }> {
    return this.http.patch<{ id: number; status: string }>(
      `/api/dashboard/phonics/${gapId}`,
      { status }
    );
  }

  getEmailPreferences(): Observable<ParentEmailPreferencesResponse> {
    return this.http.get<ParentEmailPreferencesResponse>('/api/dashboard/email-preferences');
  }

  saveEmailPreferences(
    payload: Partial<ParentEmailPreferences>
  ): Observable<ParentEmailPreferencesResponse> {
    return this.http.put<ParentEmailPreferencesResponse>(
      '/api/dashboard/email-preferences',
      payload
    );
  }

  previewEmailReport(payload: {
    periodDays: number;
    studentId?: number | null;
  }): Observable<ParentEmailPreviewResponse> {
    return this.http.post<ParentEmailPreviewResponse>(
      '/api/dashboard/email-report/preview',
      payload
    );
  }

  sendEmailReport(payload: {
    periodDays: number;
    studentId?: number | null;
    recipientEmails?: string;
  }): Observable<ParentEmailSendResponse> {
    return this.http.post<ParentEmailSendResponse>(
      '/api/dashboard/email-report/send',
      payload
    );
  }

  exportFamilyData(): Observable<Blob> {
    return this.http.get('/api/dashboard/export', { responseType: 'blob' });
  }

  private readSavedStudentId(parentId: number): number | null {
    if (!parentId) return null;
    try {
      const raw = localStorage.getItem(`${ACTIVE_STUDENT_KEY_PREFIX}${parentId}`);
      const parsed = raw ? Number(raw) : NaN;
      return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
    } catch {
      return null;
    }
  }

  private saveStudentId(parentId: number, studentId: number): void {
    if (!parentId) return;
    try {
      localStorage.setItem(`${ACTIVE_STUDENT_KEY_PREFIX}${parentId}`, String(studentId));
    } catch {
      // Ignore
    }
  }
}
