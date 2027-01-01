import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  HifzEvaluationResult,
  HifzMission,
  IslamicAssignment,
  IslamicOverviewResponse,
  IslamicStudentSettings,
} from '../models/tutor.models';

@Injectable({
  providedIn: 'root',
})
export class IslamicService {
  private readonly http = inject(HttpClient);

  getOverview(studentId: number): Observable<IslamicOverviewResponse> {
    const params = new HttpParams().set('studentId', String(studentId));
    return this.http.get<IslamicOverviewResponse>('/api/islamic/overview', { params });
  }

  updateSettings(payload: {
    studentId: number;
    dailyAyatGoal?: 1 | 2;
    reciterId?: string;
    activeSurahNumber?: number;
  }): Observable<{ settings: IslamicStudentSettings; mission: HifzMission }> {
    return this.http.put<{ settings: IslamicStudentSettings; mission: HifzMission }>(
      '/api/islamic/settings',
      payload
    );
  }

  saveParentAssignment(payload: {
    studentId: number;
    assignedSurahNumber?: number | null;
    assignedLessonSlug?: string | null;
    assignedPhraseId?: string | null;
    assignedQaidaId?: string | null;
    assignedNote?: string;
    dailyAyatGoal?: 1 | 2;
    reciterId?: string;
    lockAssignment?: boolean;
  }): Observable<{
    settings: IslamicStudentSettings;
    assignment: IslamicAssignment;
    mission: HifzMission;
  }> {
    return this.http.put<{
      settings: IslamicStudentSettings;
      assignment: IslamicAssignment;
      mission: HifzMission;
    }>('/api/islamic/assignment', payload);
  }

  recordAlphabetPractice(payload: {
    studentId: number;
    letterId: string;
    mastered: boolean;
  }): Observable<{
    letterId: string;
    mastered: boolean;
    starsAwarded: number;
    reward?: Record<string, unknown>;
  }> {
    return this.http.post<{
      letterId: string;
      mastered: boolean;
      starsAwarded: number;
      reward?: Record<string, unknown>;
    }>('/api/islamic/alphabet/practice', payload);
  }

  completeHifzAyat(payload: {
    studentId: number;
    surahNumber: number;
    ayahNumber: number;
    repetitions?: number;
    isReview?: boolean;
  }): Observable<{
    surahNumber: number;
    ayahNumber: number;
    surahCompletedNow: boolean;
    nextReviewInDays: number;
    starsAwarded: number;
    reward?: Record<string, unknown>;
    mission: HifzMission;
  }> {
    return this.http.post<{
      surahNumber: number;
      ayahNumber: number;
      surahCompletedNow: boolean;
      nextReviewInDays: number;
      starsAwarded: number;
      reward?: Record<string, unknown>;
      mission: HifzMission;
    }>('/api/islamic/hifz/ayat-complete', payload);
  }

  completeLesson(payload: {
    studentId: number;
    slug: string;
    score?: number;
  }): Observable<{
    slug: string;
    score?: number;
    passed?: boolean;
    requiredScorePct?: number;
    completed: boolean;
    starsAwarded: number;
    reward?: Record<string, unknown> | null;
  }> {
    return this.http.post<{
      slug: string;
      score?: number;
      passed?: boolean;
      requiredScorePct?: number;
      completed: boolean;
      starsAwarded: number;
      reward?: Record<string, unknown> | null;
    }>('/api/islamic/lessons/complete', payload);
  }

  toggleDuaMemorized(payload: {
    studentId: number;
    duaId: string;
    memorized: boolean;
  }): Observable<{
    duaId: string;
    memorized: boolean;
    starsAwarded: number;
    reward?: Record<string, unknown> | null;
  }> {
    return this.http.post<{
      duaId: string;
      memorized: boolean;
      starsAwarded: number;
      reward?: Record<string, unknown> | null;
    }>('/api/islamic/duas/toggle', payload);
  }

  completeQaidaLevel(payload: {
    studentId: number;
    levelId: string;
    score?: number;
  }): Observable<{
    levelId: string;
    score?: number;
    passed?: boolean;
    requiredScorePct?: number;
    mastered: boolean;
    starsAwarded: number;
    reward?: Record<string, unknown> | null;
  }> {
    return this.http.post<{
      levelId: string;
      score?: number;
      passed?: boolean;
      requiredScorePct?: number;
      mastered: boolean;
      starsAwarded: number;
      reward?: Record<string, unknown> | null;
    }>('/api/islamic/qaida/complete', payload);
  }

  private audioExtForBlob(blob: Blob): string {
    if (blob.type.includes('mp4') || blob.type.includes('m4a')) return 'm4a';
    if (blob.type.includes('ogg')) return 'ogg';
    if (blob.type.includes('wav')) return 'wav';
    return 'webm';
  }

  evaluateQaidaWord(payload: {
    studentId: number;
    levelId: string;
    wordId: string;
    audioBlob: Blob;
  }): Observable<HifzEvaluationResult> {
    const ext = this.audioExtForBlob(payload.audioBlob);
    const formData = new FormData();
    formData.append('studentId', String(payload.studentId));
    formData.append('levelId', payload.levelId);
    formData.append('wordId', payload.wordId);
    formData.append('audio', payload.audioBlob, `qaida-word.${ext}`);
    return this.http.post<HifzEvaluationResult>('/api/islamic/qaida/evaluate', formData);
  }

  evaluateHifzRecitation(payload: {
    studentId: number;
    surahNumber: number;
    ayahNumber: number;
    audioBlob: Blob;
  }): Observable<HifzEvaluationResult> {
    const ext = this.audioExtForBlob(payload.audioBlob);
    const formData = new FormData();
    formData.append('studentId', String(payload.studentId));
    formData.append('surahNumber', String(payload.surahNumber));
    formData.append('ayahNumber', String(payload.ayahNumber));
    formData.append('audio', payload.audioBlob, `recitation.${ext}`);
    return this.http.post<HifzEvaluationResult>('/api/islamic/hifz/evaluate', formData);
  }

  evaluateLessonPhrase(payload: {
    studentId: number;
    slug: string;
    lineId: string;
    audioBlob: Blob;
  }): Observable<HifzEvaluationResult> {
    const ext = this.audioExtForBlob(payload.audioBlob);
    const formData = new FormData();
    formData.append('studentId', String(payload.studentId));
    formData.append('slug', payload.slug);
    formData.append('lineId', payload.lineId);
    formData.append('audio', payload.audioBlob, `lesson-phrase.${ext}`);
    return this.http.post<HifzEvaluationResult>('/api/islamic/lessons/evaluate-phrase', formData);
  }

  synthesizeArabicSpeech(text: string): Observable<Blob> {
    return this.http.post(
      '/api/tts/speak',
      { text, style: 'teacher', language: 'ar' },
      { responseType: 'blob' }
    );
  }
}
