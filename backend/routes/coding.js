import express from 'express';
import pool from '../config/mysql.js';
import { CODING_LEVELS, CODING_LEVEL_MAP, CODING_TRACKS } from '../data/codingCurriculum.js';
import { resolveOwnedStudent } from '../middleware/auth.js';
import { awardStarsAndCheckBadges } from '../services/rewardsEngine.js';
import { ensureAuthHygieneSchema } from './auth.js';

const router = express.Router();

export function canAccessCodingLab({ role = 'parent', codingEnabled = false } = {}) {
  if (role === 'owner' || role === 'admin') {
    return true;
  }
  return Boolean(codingEnabled);
}

router.use(async (req, res, next) => {
  try {
    const role = req.parent?.role || 'parent';
    if (role === 'owner' || role === 'admin') {
      return next();
    }
    await ensureAuthHygieneSchema();
    const [[row]] = await pool.query(
      'SELECT coding_enabled FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    if (!canAccessCodingLab({ role, codingEnabled: Boolean(row?.coding_enabled) })) {
      return res.status(403).json({
        error: 'Code Lab is an optional module. A parent can turn it on anytime in the Parent Dashboard.',
        code: 'CODING_OPT_IN_REQUIRED',
      });
    }
    return next();
  } catch (err) {
    return next(err);
  }
});

let codingTablesEnsured = false;

export async function ensureCodingTables() {
  if (codingTablesEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS coding_progress (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      student_id INT UNSIGNED NOT NULL,
      level_id VARCHAR(80) NOT NULL,
      completed BOOLEAN NOT NULL DEFAULT TRUE,
      best_moves SMALLINT UNSIGNED NULL,
      attempts INT UNSIGNED NOT NULL DEFAULT 1,
      stars_earned INT UNSIGNED NOT NULL DEFAULT 0,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_coding_student_level (student_id, level_id),
      KEY idx_coding_student (student_id),
      CONSTRAINT fk_coding_progress_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  codingTablesEnsured = true;
}

/**
 * GET /api/coding/overview?studentId=...
 * Returns K–6 Code Lab tracks, levels with student completion & best move counts, and summary stats.
 */
router.get('/overview', async (req, res, next) => {
  try {
    await ensureCodingTables();
    const student = await resolveOwnedStudent(req.query.studentId, req.parent.id);
    const [rows] = await pool.query(
      `SELECT level_id, completed, best_moves, attempts, stars_earned
       FROM coding_progress
       WHERE student_id = ?`,
      [student.id]
    );

    const progressMap = new Map();
    for (const r of rows) {
      progressMap.set(r.level_id, {
        completed: Boolean(r.completed),
        bestMoves: r.best_moves !== null && r.best_moves !== undefined ? Number(r.best_moves) : null,
        attempts: Number(r.attempts || 0),
        starsEarned: Number(r.stars_earned || 0),
      });
    }

    const levels = CODING_LEVELS.map((lvl) => {
      const p = progressMap.get(lvl.id);
      return {
        ...lvl,
        completed: Boolean(p?.completed),
        bestMoves: p?.bestMoves ?? null,
        attempts: p?.attempts ?? 0,
        recommendedForGrade: student.grade_level >= lvl.minGrade && student.grade_level <= lvl.maxGrade,
      };
    });

    const tracks = CODING_TRACKS.map((t) => {
      const trackLevels = levels.filter((l) => l.trackId === t.id);
      const completedCount = trackLevels.filter((l) => l.completed).length;
      return {
        ...t,
        totalLevels: trackLevels.length,
        completedCount,
        completed: completedCount >= trackLevels.length && trackLevels.length > 0,
      };
    });

    const completedLevels = levels.filter((l) => l.completed).length;
    const parMastered = levels.filter((l) => l.completed && l.bestMoves !== null && l.bestMoves <= l.parMoves).length;

    return res.json({
      student: {
        id: student.id,
        name: student.name,
        gradeLevel: student.grade_level,
      },
      stats: {
        completedLevels,
        totalLevels: levels.length,
        parMastered,
        tracksCompleted: tracks.filter((t) => t.completed).length,
      },
      tracks,
      levels,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/coding/complete
 * Records a completed Code Lab puzzle, updates best move count, and awards stars.
 */
router.post('/complete', async (req, res, next) => {
  try {
    await ensureCodingTables();
    const student = await resolveOwnedStudent(req.body?.studentId, req.parent.id);
    const levelId = String(req.body?.levelId || '').trim();
    const movesUsed = Math.max(1, Math.min(200, Math.round(Number(req.body?.movesUsed || 1))));

    const level = CODING_LEVEL_MAP.get(levelId);
    if (!level) {
      return res.status(404).json({ error: 'Coding puzzle level not found.' });
    }

    const [[existing]] = await pool.query(
      `SELECT completed, best_moves FROM coding_progress
       WHERE student_id = ? AND level_id = ? LIMIT 1`,
      [student.id, levelId]
    );
    const wasCompleted = Boolean(existing?.completed);
    const hitPar = movesUsed <= level.parMoves;
    const starsAwarded = !wasCompleted ? (hitPar ? 20 : 15) : 5;

    await pool.query(
      `INSERT INTO coding_progress (student_id, level_id, completed, best_moves, attempts, stars_earned)
       VALUES (?, ?, TRUE, ?, 1, ?)
       ON DUPLICATE KEY UPDATE
         completed = TRUE,
         best_moves = LEAST(COALESCE(best_moves, VALUES(best_moves)), VALUES(best_moves)),
         attempts = attempts + 1,
         stars_earned = stars_earned + VALUES(stars_earned)`,
      [student.id, levelId, movesUsed, starsAwarded]
    );

    const reward = await awardStarsAndCheckBadges(student.id, starsAwarded);

    return res.json({
      levelId,
      completed: true,
      movesUsed,
      hitPar,
      starsAwarded,
      reward,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
