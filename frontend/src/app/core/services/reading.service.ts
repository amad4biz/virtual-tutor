import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, retry, tap } from 'rxjs';
import {
  ComprehensionCompleteResponse,
  ComprehensionQuizResponse,
  GeneratedStoryResponse,
  ReadingEvaluationResult,
  ReadingPassage,
  StorybookOcrResult,
  WordDefinitionResult,
} from '../models/tutor.models';
import { DashboardService } from './dashboard.service';
import { HomeworkUploadService } from './homework-upload.service';

@Injectable({
  providedIn: 'root',
})
export class ReadingService {
  private readonly http = inject(HttpClient);
  private readonly imageCompressor = inject(HomeworkUploadService);
  private readonly dashboardService = inject(DashboardService);

  getStarterPassages(gradeLevel?: number, studentId?: number): Observable<ReadingPassage[]> {
    const params: string[] = [];
    if (gradeLevel !== undefined && gradeLevel !== null) {
      params.push(`gradeLevel=${encodeURIComponent(String(gradeLevel))}`);
    }
    if (studentId !== undefined && studentId !== null && studentId > 0) {
      params.push(`studentId=${encodeURIComponent(String(studentId))}`);
    }
    const query = params.length > 0 ? `?${params.join('&')}` : '';
    return this.http
      .get<{ passages: ReadingPassage[] }>(`/api/reading/passages${query}`)
      .pipe(map((res) => res.passages || []));
  }

  generateStory(studentId: number, topic: string): Observable<GeneratedStoryResponse> {
    return this.http.post<GeneratedStoryResponse>('/api/reading/generate-story', {
      studentId,
      topic,
    });
  }

  async scanBookPage(imageFile: File): Promise<Observable<StorybookOcrResult>> {
    const compressed = await this.imageCompressor.compressImage(imageFile, 1600, 0.85);
    const formData = new FormData();
    formData.append('image', compressed.blob, 'book-page.jpg');
    return this.http.post<StorybookOcrResult>('/api/reading/scan-page', formData);
  }

  evaluateReading(params: {
    audioBlob: Blob;
    expectedText: string;
    passageTitle: string;
    studentId: number;
    durationSeconds: number;
    gradeLevel: number;
  }): Observable<ReadingEvaluationResult> {
    const ext = params.audioBlob.type.includes('mp4')
      ? 'm4a'
      : params.audioBlob.type.includes('ogg')
      ? 'ogg'
      : 'webm';

    const formData = new FormData();
    formData.append('audio', params.audioBlob, `read-aloud.${ext}`);
    formData.append('expectedText', params.expectedText);
    formData.append('passageTitle', params.passageTitle);
    formData.append('studentId', String(params.studentId));
    formData.append('durationSeconds', String(params.durationSeconds));
    formData.append('gradeLevel', String(params.gradeLevel));

    return this.http.post<ReadingEvaluationResult>('/api/reading/evaluate', formData);
  }

  defineWord(
    word: string,
    contextSentence: string,
    gradeLevel: number
  ): Observable<WordDefinitionResult> {
    return this.http
      .post<WordDefinitionResult>('/api/reading/define-word', {
        word,
        contextSentence,
        gradeLevel,
      })
      .pipe(retry({ count: 1, delay: 700 }));
  }

  getComprehensionQuiz(
    passageTitle: string,
    passageText: string,
    gradeLevel: number,
    fresh = false
  ): Observable<ComprehensionQuizResponse> {
    return this.http
      .post<ComprehensionQuizResponse>('/api/reading/comprehension', {
        passageTitle,
        passageText,
        gradeLevel,
        fresh,
      })
      .pipe(retry({ count: 1, delay: 700 }));
  }

  completeComprehension(
    studentId: number,
    scoreCorrect: number
  ): Observable<ComprehensionCompleteResponse> {
    return this.http
      .post<ComprehensionCompleteResponse>('/api/reading/comprehension/complete', {
        studentId,
        scoreCorrect,
      })
      .pipe(
        tap((res) => {
          if (res.student) {
            this.dashboardService.syncStudentProfile(res.student);
          }
        })
      );
  }
}
