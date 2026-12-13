import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import pool from '../config/mysql.js';
import {
  CURATED_MATH_DOMAIN_BY_TAG,
  CURATED_MATH_ORDER_BY_TAG,
} from '../data/mathConcepts.js';
import { resolveOwnedStudent } from '../middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..', '..');

const router = express.Router();

function resolveVideosDir() {
  if (process.env.PUBLIC_VIDEOS_DIR) {
    return path.resolve(rootDir, process.env.PUBLIC_VIDEOS_DIR);
  }
  return path.resolve(__dirname, '..', 'public', 'videos');
}

function safeJsonParse(value, fallback = []) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

/**
 * GET /api/concepts?studentId=1&gradeLevel=3
 * Lists cached concepts in concept_library for the student's grade (or ±1 grade for Review/Challenge),
 * enriched with domain tags, curriculum order, and per-student practiced status.
 */
router.get('/', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.query.studentId, req.parent.id);
    const studentGradeLevel = Number(student.grade_level);
    let viewingGradeLevel = studentGradeLevel;

    if (req.query.gradeLevel !== undefined && req.query.gradeLevel !== '') {
      const requested = Number(req.query.gradeLevel);
      if (
        Number.isInteger(requested) &&
        requested >= 0 &&
        requested <= 6 &&
        Math.abs(requested - studentGradeLevel) <= 1
      ) {
        viewingGradeLevel = requested;
      }
    }

    const [rows] = await pool.query(
      `SELECT concept_tag, title, grade_level, subject, summary,
              video_status, video_url, duration_seconds, updated_at
       FROM concept_library
       WHERE grade_level = ?
       ORDER BY updated_at DESC
       LIMIT 100`,
      [viewingGradeLevel]
    );

    const [sessionRows] = await pool.query(
      `SELECT concept_tag, COUNT(*) AS attempts_count,
              SUM(CASE WHEN is_completed = TRUE THEN 1 ELSE 0 END) AS completed_count
       FROM homework_sessions
       WHERE student_id = ?
       GROUP BY concept_tag`,
      [student.id]
    );

    const progressByTag = new Map(
      sessionRows.map((r) => [
        r.concept_tag,
        {
          attemptsCount: Number(r.attempts_count || 0),
          completedCount: Number(r.completed_count || 0),
        },
      ])
    );

    const mapped = rows
      .map((row) => {
        const isCurated = Object.prototype.hasOwnProperty.call(
          CURATED_MATH_ORDER_BY_TAG,
          row.concept_tag
        );
        const prog = progressByTag.get(row.concept_tag) || {
          attemptsCount: 0,
          completedCount: 0,
        };
        return {
          conceptTag: row.concept_tag,
          title: row.title,
          gradeLevel: Number(row.grade_level),
          subject: row.subject,
          domain: CURATED_MATH_DOMAIN_BY_TAG[row.concept_tag] || 'Worksheet & Custom',
          isCurated,
          practiced: prog.completedCount > 0,
          attemptsCount: prog.attemptsCount,
          completedCount: prog.completedCount,
          summary: row.summary,
          videoStatus: row.video_status,
          videoUrl: row.video_url,
          durationSeconds: row.duration_seconds ? Number(row.duration_seconds) : null,
          updatedAt: row.updated_at,
          _order: isCurated ? CURATED_MATH_ORDER_BY_TAG[row.concept_tag] : 9999,
        };
      })
      .sort((a, b) => a._order - b._order)
      .map(({ _order, ...rest }) => rest);

    const curatedOnly = mapped.filter((c) => c.isCurated);
    const practicedCount = curatedOnly.filter((c) => c.practiced).length;

    res.json({
      studentId: student.id,
      gradeLevel: viewingGradeLevel,
      studentGradeLevel,
      practicedCount,
      totalCuratedCount: curatedOnly.length,
      concepts: mapped,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/concepts/:conceptTag/video
 * Polled every 4 seconds by the Angular TutorSessionComponent while the BullMQ media worker
 * stitches the Google Flow clips + ElevenLabs narration into an MP4.
 */
router.get('/:conceptTag/video', async (req, res, next) => {
  try {
    const conceptTag = String(req.params.conceptTag || '').trim();
    const [rows] = await pool.query(
      `SELECT concept_tag, title, grade_level, summary, video_status,
              video_url, duration_seconds, storyboard_json, last_error, updated_at
       FROM concept_library
       WHERE concept_tag = ?
       LIMIT 1`,
      [conceptTag]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        error: `No concept found for tag "${conceptTag}".`,
      });
    }

    const row = rows[0];
    let fileExists = false;

    if (row.video_url) {
      const fileName = path.basename(row.video_url);
      const fullPath = path.join(resolveVideosDir(), fileName);
      try {
        await fs.access(fullPath);
        fileExists = true;
      } catch {
        fileExists = false;
      }
    }

    return res.json({
      conceptTag: row.concept_tag,
      title: row.title,
      gradeLevel: row.grade_level,
      summary: row.summary,
      videoStatus: row.video_status,
      videoUrl: row.video_url,
      fileExists,
      durationSeconds: row.duration_seconds ? Number(row.duration_seconds) : null,
      storyboard: safeJsonParse(row.storyboard_json, []),
      lastError: row.last_error || null,
      updatedAt: row.updated_at,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
