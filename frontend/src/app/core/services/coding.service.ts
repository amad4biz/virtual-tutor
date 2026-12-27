import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CodingOverviewResponse } from '../models/tutor.models';

@Injectable({
  providedIn: 'root',
})
export class CodingService {
  private readonly http = inject(HttpClient);

  getOverview(studentId: number): Observable<CodingOverviewResponse> {
    const params = new HttpParams().set('studentId', String(studentId));
    return this.http.get<CodingOverviewResponse>('/api/coding/overview', { params });
  }

  completeLevel(payload: {
    studentId: number;
    levelId: string;
    movesUsed: number;
  }): Observable<{
    levelId: string;
    completed: boolean;
    movesUsed: number;
    hitPar: boolean;
    starsAwarded: number;
    reward?: Record<string, unknown>;
  }> {
    return this.http.post<{
      levelId: string;
      completed: boolean;
      movesUsed: number;
      hitPar: boolean;
      starsAwarded: number;
      reward?: Record<string, unknown>;
    }>('/api/coding/complete', payload);
  }
}
