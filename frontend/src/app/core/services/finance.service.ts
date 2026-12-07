import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import {
  FinanceCompleteResponse,
  FinanceLessonsResponse,
  FinanceScenario,
} from '../models/tutor.models';
import { DashboardService } from './dashboard.service';

@Injectable({
  providedIn: 'root',
})
export class FinanceService {
  private readonly http = inject(HttpClient);
  private readonly dashboardService = inject(DashboardService);

  getLessons(studentId: number, gradeLevel: number): Observable<FinanceLessonsResponse> {
    return this.http.get<FinanceLessonsResponse>(
      `/api/finance/lessons?studentId=${studentId}&gradeLevel=${gradeLevel}`
    );
  }

  getFreshScenarios(
    studentId: number,
    lessonSlug: string
  ): Observable<{ lessonSlug: string; scenarios: FinanceScenario[]; isFreshSet: boolean }> {
    return this.http.post<{ lessonSlug: string; scenarios: FinanceScenario[]; isFreshSet: boolean }>(
      '/api/finance/fresh-scenarios',
      { studentId, lessonSlug }
    );
  }

  completeLesson(payload: {
    studentId: number;
    lessonSlug: string;
    scoreCorrect: number;
    totalQuestions: number;
  }): Observable<FinanceCompleteResponse> {
    return this.http.post<FinanceCompleteResponse>('/api/finance/complete', payload).pipe(
      tap((res) => {
        if (res.student) {
          this.dashboardService.syncStudentProfile(res.student);
        }
      })
    );
  }
}
