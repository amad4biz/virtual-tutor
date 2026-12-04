import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  ReadingEvaluationResult,
  ReadingPassage,
  StorybookOcrResult,
} from '../models/tutor.models';
import { HomeworkUploadService } from './homework-upload.service';

@Injectable({
  providedIn: 'root',
})
export class ReadingService {
  private readonly http = inject(HttpClient);
  private readonly imageCompressor = inject(HomeworkUploadService);

  getStarterPassages(): Observable<ReadingPassage[]> {
    return this.http
      .get<{ passages: ReadingPassage[] }>('/api/reading/passages')
      .pipe(map((res) => res.passages || []));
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
}
