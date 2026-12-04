import express from 'express';
import pool from '../config/mysql.js';
import { requireAuth, signParentToken } from '../middleware/auth.js';
import { hashSecret, isHashedSecret, verifySecret } from '../utils/password.js';

const router = express.Router();

function mapParent(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    createdAt: row.created_at,
  };
}

function mapStudent(row) {
  return {
    id: row.id,
    parentId: row.parent_id,
    name: row.name,
    gradeLevel: row.grade_level,
    avatarEmoji: row.avatar_emoji,
    avatarColor: row.avatar_color,
    starsTotal: row.stars_total,
    currentStreakDays: row.current_streak_days,
    lastActiveDate: row.last_active_date,
    createdAt: row.created_at,
  };
}

/**
 * POST /api/auth/register
 * Registers a new parent account (and optionally creates their first child profile).
 */
router.post('/register', async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const pinCode = String(req.body.pinCode || '1234').trim();
    const firstChild = req.body.firstChild || null;

    if (!name || name.length > 120) {
      return res.status(400).json({ error: 'Please enter your name (1 to 120 characters).' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }
    if (!/^\d{4}$/.test(pinCode)) {
      return res.status(400).json({ error: 'Parent PIN must be exactly 4 digits (e.g., 1234).' });
    }

    const [existing] = await conn.query('SELECT id FROM parents WHERE email = ? LIMIT 1', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists. Try signing in instead.' });
    }

    await conn.beginTransaction();

    const passwordHash = hashSecret(password);
    const pinHash = hashSecret(pinCode);

    const [parentRes] = await conn.query(
      `INSERT INTO parents (email, name, password_hash, pin_code)
       VALUES (?, ?, ?, ?)`,
      [email, name, passwordHash, pinHash]
    );
    const parentId = parentRes.insertId;

    // Create initial child profile (either provided or a friendly default learner)
    const childName = String(firstChild?.name || '').trim() || `${name.split(/\s+/)[0]}'s Learner`;
    const childGrade = Number(firstChild?.gradeLevel ?? 3);
    const safeGrade = !Number.isNaN(childGrade) && childGrade >= 0 && childGrade <= 6 ? childGrade : 3;
    const childEmoji = String(firstChild?.avatarEmoji || '🦉').slice(0, 16);
    const childColor = String(firstChild?.avatarColor || '#2563EB').slice(0, 20);

    await conn.query(
      `INSERT INTO students (parent_id, name, grade_level, avatar_emoji, avatar_color, stars_total, current_streak_days)
       VALUES (?, ?, ?, ?, ?, 0, 0)`,
      [parentId, childName.slice(0, 80), safeGrade, childEmoji, childColor]
    );

    await conn.commit();

    const [[parentRow]] = await conn.query(
      'SELECT id, email, name, created_at FROM parents WHERE id = ?',
      [parentId]
    );
    const [studentRows] = await conn.query(
      'SELECT * FROM students WHERE parent_id = ? ORDER BY id ASC',
      [parentId]
    );

    const parent = mapParent(parentRow);
    const token = signParentToken(parent);

    return res.status(201).json({
      token,
      parent,
      students: studentRows.map(mapStudent),
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    return next(err);
  } finally {
    conn.release();
  }
});

/**
 * POST /api/auth/login
 * Signs in a parent with email + password and returns JWT + their children.
 */
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Please enter both your email and password.' });
    }

    const [rows] = await pool.query(
      'SELECT id, email, name, password_hash, created_at FROM parents WHERE email = ? LIMIT 1',
      [email]
    );
    if (rows.length === 0 || !verifySecret(password, rows[0].password_hash)) {
      return res.status(401).json({ error: 'Incorrect email or password. Please try again.' });
    }

    const parent = mapParent(rows[0]);
    const [studentRows] = await pool.query(
      'SELECT * FROM students WHERE parent_id = ? ORDER BY id ASC',
      [parent.id]
    );

    const token = signParentToken(parent);
    return res.json({
      token,
      parent,
      students: studentRows.map(mapStudent),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/auth/me
 * Returns the authenticated parent profile and all children belonging to this family.
 */
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, email, name, created_at FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Parent account no longer exists.' });
    }

    const [studentRows] = await pool.query(
      'SELECT * FROM students WHERE parent_id = ? ORDER BY id ASC',
      [req.parent.id]
    );

    return res.json({
      parent: mapParent(rows[0]),
      students: studentRows.map(mapStudent),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/verify-pin
 * Verifies the 4-digit Parent PIN used to unlock the Parent Progress Dashboard.
 */
router.post('/verify-pin', requireAuth, async (req, res, next) => {
  try {
    const pinCode = String(req.body.pinCode || '').trim();
    if (!/^\d{4}$/.test(pinCode)) {
      return res.status(400).json({ error: 'Enter a 4-digit PIN.' });
    }

    const [rows] = await pool.query(
      'SELECT id, pin_code FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Account not found.' });
    }

    const storedPin = rows[0].pin_code;
    if (!verifySecret(pinCode, storedPin)) {
      return res.status(401).json({ error: 'Incorrect 4-digit Parent PIN.' });
    }

    // Upgrade legacy plaintext PIN transparently if needed
    if (!isHashedSecret(storedPin)) {
      await pool.query('UPDATE parents SET pin_code = ? WHERE id = ?', [
        hashSecret(pinCode),
        req.parent.id,
      ]);
    }

    return res.json({ verified: true });
  } catch (err) {
    return next(err);
  }
});

/**
 * PUT /api/auth/pin
 * Updates the parent's 4-digit PIN after verifying their current PIN or password.
 */
router.put('/pin', requireAuth, async (req, res, next) => {
  try {
    const newPin = String(req.body.newPin || '').trim();
    const currentPin = req.body.currentPin !== undefined ? String(req.body.currentPin).trim() : '';
    const currentPassword = req.body.currentPassword !== undefined ? String(req.body.currentPassword) : '';

    if (!/^\d{4}$/.test(newPin)) {
      return res.status(400).json({ error: 'New PIN must be exactly 4 digits.' });
    }

    const [rows] = await pool.query(
      'SELECT id, password_hash, pin_code FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Account not found.' });
    }

    const verified =
      (currentPin && verifySecret(currentPin, rows[0].pin_code)) ||
      (currentPassword && verifySecret(currentPassword, rows[0].password_hash));

    if (!verified) {
      return res.status(401).json({ error: 'Current PIN or password did not match.' });
    }

    await pool.query('UPDATE parents SET pin_code = ? WHERE id = ?', [
      hashSecret(newPin),
      req.parent.id,
    ]);

    return res.json({ updated: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
