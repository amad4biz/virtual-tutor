import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import {
  QuestCompleteResponse,
  QuestGenerateResponse,
  SpellingBeeMode,
  SpellingStatsResponse,
} from '../models/tutor.models';
import { DashboardService } from './dashboard.service';

@Injectable({
  providedIn: 'root',
})
export class QuestsService {
  private readonly http = inject(HttpClient);
  private readonly dashboardService = inject(DashboardService);

  generateQuest(
    studentId: number,
    type: 'math_fluency' | 'spelling_bee',
    mode: SpellingBeeMode = 'adaptive'
  ): Observable<QuestGenerateResponse> {
    const modeQuery = type === 'spelling_bee' ? `&mode=${encodeURIComponent(mode)}` : '';
    return this.http.get<QuestGenerateResponse>(
      `/api/quests/generate/${studentId}?type=${encodeURIComponent(type)}${modeQuery}`
    );
  }

  getSpellingStats(studentId: number): Observable<SpellingStatsResponse> {
    return this.http.get<SpellingStatsResponse>(`/api/quests/spelling-stats/${studentId}`);
  }

  addCustomSpellingWords(
    studentId: number,
    wordsText: string
  ): Observable<{ addedCount: number; stats: SpellingStatsResponse }> {
    return this.http.post<{ addedCount: number; stats: SpellingStatsResponse }>(
      `/api/quests/custom-words/${studentId}`,
      { wordsText }
    );
  }

  deleteCustomSpellingWord(
    studentId: number,
    word: string
  ): Observable<{ deletedWord: string; stats: SpellingStatsResponse }> {
    return this.http.delete<{ deletedWord: string; stats: SpellingStatsResponse }>(
      `/api/quests/custom-words/${studentId}/${encodeURIComponent(word)}`
    );
  }

  completeQuest(payload: {
    studentId: number;
    questType: 'math_fluency' | 'spelling_bee';
    scoreCorrect: number;
    totalQuestions: number;
    details?: unknown[];
  }): Observable<QuestCompleteResponse> {
    return this.http.post<QuestCompleteResponse>('/api/quests/complete', payload).pipe(
      tap((res) => {
        if (res.student) {
          this.dashboardService.syncStudentProfile(res.student);
        }
      })
    );
  }
}
