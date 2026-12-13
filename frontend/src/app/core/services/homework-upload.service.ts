import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import {
  CompressedImageResult,
  ConceptSummaryItem,
  ConceptVideoResponse,
  HomeworkAnalysisResponse,
} from '../models/tutor.models';

const ACTIVE_SESSION_STORAGE_KEY = 'professor_owl_active_math_session';

@Injectable({
  providedIn: 'root',
})
export class HomeworkUploadService {
  private readonly http = inject(HttpClient);

  readonly activeSession = signal<HomeworkAnalysisResponse | null>(this.restoreSession());

  private restoreSession(): HomeworkAnalysisResponse | null {
    try {
      const raw = sessionStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as HomeworkAnalysisResponse) : null;
    } catch {
      return null;
    }
  }

  setActiveSession(session: HomeworkAnalysisResponse | null): void {
    this.activeSession.set(session);
    try {
      if (session) {
        sessionStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        sessionStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  clearIfNotForStudent(studentId: number, gradeLevel?: number): void {
    const curr = this.activeSession();
    if (!curr) return;
    const wrongStudent = curr.studentId !== studentId;
    const wrongGrade =
      gradeLevel !== undefined &&
      gradeLevel !== null &&
      Math.abs(curr.gradeLevel - gradeLevel) > 1;
    if (wrongStudent || wrongGrade) {
      this.setActiveSession(null);
    }
  }

  /**
   * Compress a camera or gallery image on an HTML5 <canvas> before uploading
   * so mobile photos stay crisp for Gemini Vision OCR while uploading quickly.
   */
  compressImage(file: File, maxDimension = 1024, quality = 0.75): Promise<CompressedImageResult> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read the selected photo.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('The selected file is not a valid image.'));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Browser canvas is unavailable for image compression.'));
            return;
          }

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Failed to compress homework image.'));
                return;
              }
              const dataUrl = canvas.toDataURL('image/jpeg', quality);
              resolve({
                blob,
                dataUrl,
                originalBytes: file.size,
                compressedBytes: blob.size,
                width,
                height,
              });
            },
            'image/jpeg',
            quality
          );
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  analyzeHomework(
    compressedBlob: Blob,
    studentId: number
  ): Observable<HomeworkAnalysisResponse> {
    const formData = new FormData();
    formData.append('image', compressedBlob, 'homework.jpg');
    formData.append('studentId', String(studentId));

    return this.http
      .post<HomeworkAnalysisResponse>('/api/homework/analyze', formData)
      .pipe(tap((session) => this.setActiveSession(session)));
  }

  startPracticeConcept(conceptTag: string, studentId: number): Observable<HomeworkAnalysisResponse> {
    return this.http
      .post<HomeworkAnalysisResponse>('/api/homework/practice-concept', {
        conceptTag,
        studentId,
      })
      .pipe(tap((session) => this.setActiveSession(session)));
  }

  loadFreshProblems(
    studentId: number,
    conceptTag: string,
    gradeLevel: number
  ): Observable<{
    sessionId: number | null;
    conceptTag: string;
    twinProblem: HomeworkAnalysisResponse['twinProblem'];
    practiceProblems: NonNullable<HomeworkAnalysisResponse['practiceProblems']>;
    socraticHints: HomeworkAnalysisResponse['socraticHints'];
    isFreshSet: boolean;
  }> {
    return this.http.post<{
      sessionId: number | null;
      conceptTag: string;
      twinProblem: HomeworkAnalysisResponse['twinProblem'];
      practiceProblems: NonNullable<HomeworkAnalysisResponse['practiceProblems']>;
      socraticHints: HomeworkAnalysisResponse['socraticHints'];
      isFreshSet: boolean;
    }>('/api/homework/fresh-problems', {
      studentId,
      conceptTag,
      gradeLevel,
    });
  }

  getCachedConcepts(studentId?: number, gradeLevel?: number): Observable<ConceptSummaryItem[]> {
    const params: string[] = [];
    if (studentId !== undefined && studentId !== null && studentId > 0) {
      params.push(`studentId=${encodeURIComponent(String(studentId))}`);
    }
    if (gradeLevel !== undefined && gradeLevel !== null && gradeLevel >= 0 && gradeLevel <= 6) {
      params.push(`gradeLevel=${encodeURIComponent(String(gradeLevel))}`);
    }
    const query = params.length > 0 ? `?${params.join('&')}` : '';
    return this.http
      .get<{ concepts: ConceptSummaryItem[] }>(`/api/concepts${query}`)
      .pipe(map((res) => res.concepts || []));
  }

  pollConceptVideo(conceptTag: string): Observable<ConceptVideoResponse> {
    return this.http.get<ConceptVideoResponse>(
      `/api/concepts/${encodeURIComponent(conceptTag)}/video`
    );
  }
}
