import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import {
  ChallengePrizeOption,
  CreateChallengePayload,
  FamilyChallenge,
} from '../models/tutor.models';

@Injectable({
  providedIn: 'root',
})
export class ChallengesService {
  private readonly http = inject(HttpClient);

  readonly challenges = signal<FamilyChallenge[]>([]);
  readonly loading = signal<boolean>(false);

  /** Primary live challenge shown to the child (prioritizing ready_to_claim -> active -> claimed). */
  readonly primaryKidChallenge = computed<FamilyChallenge | null>(() => {
    const list = this.challenges();
    return (
      list.find((c) => c.status === 'ready_to_claim') ||
      list.find((c) => c.status === 'active') ||
      list.find((c) => c.status === 'claimed') ||
      null
    );
  });

  loadChallenges(studentId: number): Observable<FamilyChallenge[]> {
    if (!studentId || studentId <= 0) {
      this.challenges.set([]);
      return of([]);
    }
    this.loading.set(true);
    return this.http.get<{ challenges: FamilyChallenge[] }>(`/api/challenges/${studentId}`).pipe(
      map((res) => res.challenges || []),
      tap((list) => {
        this.loading.set(false);
        this.challenges.set(list);
      }),
      catchError(() => {
        this.loading.set(false);
        return of(this.challenges());
      })
    );
  }

  createChallenge(
    studentId: number,
    payload: CreateChallengePayload
  ): Observable<FamilyChallenge> {
    return this.http
      .post<{ challenge: FamilyChallenge }>(`/api/challenges/${studentId}`, payload)
      .pipe(
        map((res) => res.challenge),
        tap((created) => {
          this.challenges.update((list) => [created, ...list]);
        })
      );
  }

  selectPrize(challengeId: number, option: ChallengePrizeOption): Observable<FamilyChallenge> {
    return this.http
      .post<{ challenge: FamilyChallenge }>(`/api/challenges/${challengeId}/select-prize`, {
        label: option.label,
      })
      .pipe(
        map((res) => res.challenge),
        tap((updated) => this.replaceChallenge(updated))
      );
  }

  claimPrize(challengeId: number): Observable<FamilyChallenge> {
    return this.http
      .post<{ challenge: FamilyChallenge }>(`/api/challenges/${challengeId}/claim`, {})
      .pipe(
        map((res) => res.challenge),
        tap((updated) => this.replaceChallenge(updated))
      );
  }

  deliverPrize(challengeId: number): Observable<FamilyChallenge> {
    return this.http
      .post<{ challenge: FamilyChallenge }>(`/api/challenges/${challengeId}/deliver`, {})
      .pipe(
        map((res) => res.challenge),
        tap((updated) => this.replaceChallenge(updated))
      );
  }

  deleteChallenge(challengeId: number): Observable<number> {
    return this.http
      .delete<{ deletedId: number }>(`/api/challenges/${challengeId}`)
      .pipe(
        map((res) => res.deletedId),
        tap((deletedId) => {
          this.challenges.update((list) => list.filter((c) => c.id !== deletedId));
        })
      );
  }

  clear(): void {
    this.challenges.set([]);
  }

  private replaceChallenge(updated: FamilyChallenge): void {
    this.challenges.update((list) =>
      list.map((item) => (item.id === updated.id ? updated : item))
    );
  }
}
