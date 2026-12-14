import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { RewardsSummaryResponse } from '../models/tutor.models';
import { DashboardService } from './dashboard.service';

@Injectable({
  providedIn: 'root',
})
export class RewardsService {
  private readonly http = inject(HttpClient);
  private readonly dashboardService = inject(DashboardService);

  getRewards(studentId: number): Observable<RewardsSummaryResponse> {
    return this.http.get<RewardsSummaryResponse>(`/api/rewards/${studentId}`).pipe(
      tap((res) => {
        if (res.student) {
          this.dashboardService.syncStudentProfile(res.student);
        }
      })
    );
  }

  unlockItem(studentId: number, itemKey: string): Observable<RewardsSummaryResponse> {
    return this.http
      .post<RewardsSummaryResponse>(`/api/rewards/${studentId}/unlock`, { itemKey })
      .pipe(
        tap((res) => {
          if (res.student) {
            this.dashboardService.syncStudentProfile(res.student);
          }
        })
      );
  }

  equipItem(studentId: number, itemKey: string): Observable<RewardsSummaryResponse> {
    return this.http
      .post<RewardsSummaryResponse>(`/api/rewards/${studentId}/equip`, { itemKey })
      .pipe(
        tap((res) => {
          if (res.student) {
            this.dashboardService.syncStudentProfile(res.student);
          }
        })
      );
  }

  unequipCategory(
    studentId: number,
    unequipCategory: 'vehicle' | 'toy' | 'pet'
  ): Observable<RewardsSummaryResponse> {
    return this.http
      .post<RewardsSummaryResponse>(`/api/rewards/${studentId}/equip`, { unequipCategory })
      .pipe(
        tap((res) => {
          if (res.student) {
            this.dashboardService.syncStudentProfile(res.student);
          }
        })
      );
  }
}
