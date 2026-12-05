import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import {
  QuestCompleteResponse,
  QuestGenerateResponse,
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
    type: 'math_fluency' | 'spelling_bee'
  ): Observable<QuestGenerateResponse> {
    return this.http.get<QuestGenerateResponse>(
      `/api/quests/generate/${studentId}?type=${encodeURIComponent(type)}`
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
