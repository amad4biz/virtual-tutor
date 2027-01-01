import express from 'express';
import pool from '../config/mysql.js';
import { resolveOwnedStudent } from '../middleware/auth.js';
import { PASSED_SCORE_SQL } from '../utils/quizScoring.js';

const router = express.Router();

const ALLOWED_GOAL_TYPES = new Set([
  'stars_target',
  'reading_streak_accuracy',
  'math_sessions',
  'quests_completed',
  'finance_lessons',
]);

function safeJsonParse(value, fallback = []) {
  if (Array.isArray(value)) return value;
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function computeLongestConsecutiveDays(dateStrings) {
  if (!Array.isArray(dateStrings) || dateStrings.length === 0) return 0;
  const dayNumbers = [
    ...new Set(
      dateStrings
        .map((d) => {
          const parts = String(d).split('-').map(Number);
          if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
          return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86_400_000);
        })
        .filter((n) => n !== null)
    ),
  ].sort((a, b) => a - b);

  let best = 1;
  let current = 1;
  for (let i = 1; i < dayNumbers.length; i++) {
    if (dayNumbers[i] === dayNumbers[i - 1] + 1) {
      current++;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }
  return best;
}

async function computeChallengeWithProgress(row, student) {
  const targetValue = Math.max(1, Number(row.target_count || 1));
  let currentValue = 0;
  let unitLabel = 'points';

  if (row.goal_type === 'stars_target') {
    currentValue = Math.max(0, Number(student.stars_total || 0) - Number(row.baseline_stars || 0));
    unitLabel = targetValue === 1 ? 'point' : 'points';
  } else if (row.goal_type === 'reading_streak_accuracy') {
    const minAcc = Number(row.min_accuracy_pct ?? 80);
    const [dayRows] = await pool.query(
      `SELECT DISTINCT DATE_FORMAT(created_at, '%Y-%m-%d') AS read_day
       FROM reading_sessions
       WHERE student_id = ?
         AND DATE(created_at) >= DATE(?)
         AND accuracy_pct >= ?
       ORDER BY read_day ASC`,
      [student.id, row.created_at, minAcc]
    );
    currentValue = computeLongestConsecutiveDays(dayRows.map((d) => d.read_day));
    unitLabel = targetValue === 1 ? 'straight reading day' : 'straight reading days';
  } else if (row.goal_type === 'math_sessions') {
    const [[cntRow]] = await pool.query(
      `SELECT COUNT(*) AS cnt
       FROM homework_sessions
       WHERE student_id = ? AND is_completed = TRUE AND completed_at >= ?`,
      [student.id, row.created_at]
    );
    currentValue = Number(cntRow?.cnt || 0);
    unitLabel = targetValue === 1 ? 'math problem' : 'math problems';
  } else if (row.goal_type === 'quests_completed') {
    const [[cntRow]] = await pool.query(
      `SELECT COUNT(*) AS cnt
       FROM skill_quest_runs
       WHERE student_id = ? AND created_at >= ? AND ${PASSED_SCORE_SQL}`,
      [student.id, row.created_at]
    );
    currentValue = Number(cntRow?.cnt || 0);
    unitLabel = targetValue === 1 ? 'daily quest' : 'daily quests';
  } else if (row.goal_type === 'finance_lessons') {
    const [[cntRow]] = await pool.query(
      `SELECT COUNT(*) AS cnt
       FROM finance_sessions
       WHERE student_id = ? AND created_at >= ? AND ${PASSED_SCORE_SQL}`,
      [student.id, row.created_at]
    );
    currentValue = Number(cntRow?.cnt || 0);
    unitLabel = targetValue === 1 ? 'money lesson' : 'money lessons';
  }

  const clampedCurrent = Math.min(currentValue, targetValue);
  const remainingValue = Math.max(0, targetValue - currentValue);
  const progressPct = Math.min(100, Math.round((clampedCurrent / targetValue) * 100));
  const isAchieved = currentValue >= targetValue;

  let status = row.status;
  if (status === 'active' && isAchieved) {
    status = 'ready_to_claim';
    await pool.query('UPDATE family_challenges SET status = ? WHERE id = ?', [
      'ready_to_claim',
      row.id,
    ]);
  }

  let progressLabel = `${clampedCurrent} / ${targetValue} ${unitLabel}`;
  if (row.goal_type === 'reading_streak_accuracy' && row.min_accuracy_pct) {
    progressLabel = `${clampedCurrent} / ${targetValue} straight days at ${row.min_accuracy_pct}%+`;
  }

  const prizeOptions = safeJsonParse(row.prize_options_json, []);

  return {
    id: row.id,
    parentId: row.parent_id,
    studentId: row.student_id,
    title: row.title,
    goalType: row.goal_type,
    targetCount: targetValue,
    minAccuracyPct: row.min_accuracy_pct !== null ? Number(row.min_accuracy_pct) : null,
    baselineStars: Number(row.baseline_stars || 0),
    prizeOptions,
    selectedPrizeLabel: row.selected_prize_label || null,
    selectedPrizeEmoji: row.selected_prize_emoji || null,
    status,
    currentValue: clampedCurrent,
    remainingValue,
    progressPct,
    progressLabel,
    unitLabel,
    isAchieved,
    createdAt: row.created_at,
    claimedAt: row.claimed_at,
    deliveredAt: row.delivered_at,
  };
}

/**
 * GET /api/challenges/:studentId
 * Lists all family prize challenges for the child with live-calculated progress.
 */
router.get('/:studentId', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.params.studentId, req.parent.id);
    const [rows] = await pool.query(
      `SELECT * FROM family_challenges
       WHERE student_id = ? AND parent_id = ?
       ORDER BY FIELD(status, 'ready_to_claim', 'active', 'claimed', 'delivered'), created_at DESC
       LIMIT 20`,
      [student.id, req.parent.id]
    );

    const challenges = [];
    for (const row of rows) {
      challenges.push(await computeChallengeWithProgress(row, student));
    }

    return res.json({ challenges });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/challenges/:studentId
 * Parent creates a new real-world prize challenge for their child.
 */
router.post('/:studentId', async (req, res, next) => {
  try {
    const student = await resolveOwnedStudent(req.params.studentId, req.parent.id);

    const title = String(req.body.title || '').trim().slice(0, 180);
    const goalType = ALLOWED_GOAL_TYPES.has(req.body.goalType)
      ? req.body.goalType
      : 'stars_target';
    const targetCount = Math.max(1, Math.min(500, Number(req.body.targetCount || 3)));
    const rawAcc =
      goalType === 'reading_streak_accuracy'
        ? Math.max(50, Math.min(100, Number(req.body.minAccuracyPct ?? 90)))
        : null;

    const rawOptions = Array.isArray(req.body.prizeOptions) ? req.body.prizeOptions : [];
    const cleanedOptions = rawOptions
      .map((opt, idx) => ({
        id: String(opt?.id || `prize-${idx + 1}`).slice(0, 64),
        label: String(opt?.label || '').trim().slice(0, 120),
        emoji: String(opt?.emoji || '🎁').slice(0, 16),
      }))
      .filter((opt) => opt.label.length > 0)
      .slice(0, 6);

    if (!title) {
      return res.status(400).json({ error: 'Please enter a challenge title.' });
    }
    if (cleanedOptions.length === 0) {
      return res.status(400).json({ error: 'Please select at least 1 prize option for your child.' });
    }

    // If only 1 prize option was provided, pre-select it automatically; if 2+, let the child pick!
    const autoSelected = cleanedOptions.length === 1 ? cleanedOptions[0] : null;
    const baselineStars = Number(student.stars_total || 0);

    const [insertRes] = await pool.query(
      `INSERT INTO family_challenges (
        parent_id, student_id, title, goal_type, target_count, min_accuracy_pct,
        baseline_stars, prize_options_json, selected_prize_label, selected_prize_emoji, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        req.parent.id,
        student.id,
        title,
        goalType,
        targetCount,
        rawAcc,
        baselineStars,
        JSON.stringify(cleanedOptions),
        autoSelected ? autoSelected.label : null,
        autoSelected ? autoSelected.emoji : null,
      ]
    );

    const [[createdRow]] = await pool.query('SELECT * FROM family_challenges WHERE id = ?', [
      insertRes.insertId,
    ]);
    const challenge = await computeChallengeWithProgress(createdRow, student);

    return res.status(201).json({ challenge });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/challenges/:challengeId/select-prize
 * Child picks their favorite prize from the parent-approved prize options.
 */
router.post('/:challengeId/select-prize', async (req, res, next) => {
  try {
    const challengeId = Number(req.params.challengeId);
    const [rows] = await pool.query(
      'SELECT * FROM family_challenges WHERE id = ? AND parent_id = ? LIMIT 1',
      [challengeId, req.parent.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Challenge not found in your family account.' });
    }

    const row = rows[0];
    if (row.status === 'claimed' || row.status === 'delivered') {
      return res.status(400).json({ error: 'This prize has already been claimed!' });
    }

    const options = safeJsonParse(row.prize_options_json, []);
    const requestedLabel = String(req.body.label || '').trim();
    const match = options.find(
      (opt) => opt.label.toLowerCase() === requestedLabel.toLowerCase()
    );
    if (!match) {
      return res.status(400).json({ error: 'Please pick one of the parent-approved prizes.' });
    }

    await pool.query(
      'UPDATE family_challenges SET selected_prize_label = ?, selected_prize_emoji = ? WHERE id = ?',
      [match.label, match.emoji, row.id]
    );

    const [[updatedRow]] = await pool.query('SELECT * FROM family_challenges WHERE id = ?', [row.id]);
    const student = await resolveOwnedStudent(row.student_id, req.parent.id);
    const challenge = await computeChallengeWithProgress(updatedRow, student);

    return res.json({ challenge });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/challenges/:challengeId/claim
 * Child claims their earned prize once 100% of the challenge goal is met.
 */
router.post('/:challengeId/claim', async (req, res, next) => {
  try {
    const challengeId = Number(req.params.challengeId);
    const [rows] = await pool.query(
      'SELECT * FROM family_challenges WHERE id = ? AND parent_id = ? LIMIT 1',
      [challengeId, req.parent.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Challenge not found in your family account.' });
    }

    const row = rows[0];
    const student = await resolveOwnedStudent(row.student_id, req.parent.id);
    const evaluated = await computeChallengeWithProgress(row, student);

    if (!evaluated.isAchieved && row.status === 'active') {
      return res.status(400).json({
        error: `Almost there! You still need ${evaluated.remainingValue} more ${evaluated.unitLabel} to claim this prize.`,
      });
    }

    let prizeLabel = row.selected_prize_label;
    let prizeEmoji = row.selected_prize_emoji;
    if (!prizeLabel) {
      const firstOpt = evaluated.prizeOptions[0];
      prizeLabel = firstOpt?.label || 'Special Family Prize';
      prizeEmoji = firstOpt?.emoji || '🎁';
    }

    await pool.query(
      `UPDATE family_challenges
       SET status = 'claimed',
           selected_prize_label = ?,
           selected_prize_emoji = ?,
           claimed_at = NOW()
       WHERE id = ?`,
      [prizeLabel, prizeEmoji, row.id]
    );

    const [[updatedRow]] = await pool.query('SELECT * FROM family_challenges WHERE id = ?', [row.id]);
    const challenge = await computeChallengeWithProgress(updatedRow, student);

    return res.json({ challenge });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/challenges/:challengeId/deliver
 * Parent marks a claimed prize as delivered!
 */
router.post('/:challengeId/deliver', async (req, res, next) => {
  try {
    const challengeId = Number(req.params.challengeId);
    const [rows] = await pool.query(
      'SELECT * FROM family_challenges WHERE id = ? AND parent_id = ? LIMIT 1',
      [challengeId, req.parent.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Challenge not found in your family account.' });
    }

    await pool.query(
      `UPDATE family_challenges
       SET status = 'delivered', delivered_at = NOW()
       WHERE id = ?`,
      [challengeId]
    );

    const [[updatedRow]] = await pool.query('SELECT * FROM family_challenges WHERE id = ?', [
      challengeId,
    ]);
    const student = await resolveOwnedStudent(updatedRow.student_id, req.parent.id);
    const challenge = await computeChallengeWithProgress(updatedRow, student);

    return res.json({ challenge });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/challenges/:challengeId
 * Parent removes a challenge.
 */
router.delete('/:challengeId', async (req, res, next) => {
  try {
    const challengeId = Number(req.params.challengeId);
    const [result] = await pool.query(
      'DELETE FROM family_challenges WHERE id = ? AND parent_id = ?',
      [challengeId, req.parent.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Challenge not found in your family account.' });
    }
    return res.json({ deletedId: challengeId });
  } catch (err) {
    return next(err);
  }
});

export default router;
