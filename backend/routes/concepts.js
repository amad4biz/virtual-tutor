import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import pool from '../config/mysql.js';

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
 * GET /api/concepts?gradeLevel=3
 * Lists cached concepts in concept_library, optionally filtered to a specific grade level (0..6).
 */
router.get('/', async (req, res, next) => {
  try {
    const hasGrade = req.query.gradeLevel !== undefined && req.query.gradeLevel !== '';
    const gradeLevel = hasGrade ? Number(req.query.gradeLevel) : null;

    let rows;
    if (gradeLevel !== null && !Number.isNaN(gradeLevel) && gradeLevel >= 0 && gradeLevel <= 6) {
      [rows] = await pool.query(
        `SELECT concept_tag, title, grade_level, subject, summary,
                video_status, video_url, duration_seconds, updated_at
         FROM concept_library
         WHERE grade_level = ?
         ORDER BY updated_at DESC
         LIMIT 30`,
        [gradeLevel]
      );
    } else {
      [rows] = await pool.query(
        `SELECT concept_tag, title, grade_level, subject, summary,
                video_status, video_url, duration_seconds, updated_at
         FROM concept_library
         ORDER BY grade_level ASC, updated_at DESC
         LIMIT 40`
      );
    }

    res.json({
      concepts: rows.map((row) => ({
        conceptTag: row.concept_tag,
        title: row.title,
        gradeLevel: row.grade_level,
        subject: row.subject,
        summary: row.summary,
        videoStatus: row.video_status,
        videoUrl: row.video_url,
        durationSeconds: row.duration_seconds ? Number(row.duration_seconds) : null,
        updatedAt: row.updated_at,
      })),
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
