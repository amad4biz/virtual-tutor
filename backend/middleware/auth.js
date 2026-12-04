import jwt from 'jsonwebtoken';
import pool from '../config/mysql.js';

let warnedFallbackSecret = false;

export function getJwtSecret() {
  const configured = process.env.JWT_SECRET;
  if (configured && configured !== 'replace_with_a_long_random_secret_string') {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production.');
  }
  if (!warnedFallbackSecret) {
    warnedFallbackSecret = true;
    console.warn('⚠️  JWT_SECRET not set in .env; using local development fallback secret.');
  }
  return 'professor-owl-local-dev-secret-change-me';
}

export function signParentToken(parent) {
  return jwt.sign(
    {
      sub: String(parent.id),
      email: parent.email,
      name: parent.name,
    },
    getJwtSecret(),
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
}

/**
 * Express middleware: requires a valid Authorization: Bearer <JWT> header
 * and populates req.parent = { id, email, name }.
 */
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in as a parent.' });
  }

  const token = header.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is missing.' });
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    const parentId = Number(payload.sub);
    if (!Number.isInteger(parentId) || parentId <= 0) {
      return res.status(401).json({ error: 'Invalid authentication token.' });
    }
    req.parent = {
      id: parentId,
      email: String(payload.email || ''),
      name: String(payload.name || ''),
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Your session expired. Please sign in again.' });
  }
}

/**
 * Verifies that a student profile belongs to the authenticated parent.
 * If studentId is omitted, falls back to that parent's first child profile.
 */
export async function resolveOwnedStudent(studentIdInput, parentId) {
  const parsedId =
    studentIdInput !== undefined && studentIdInput !== null && studentIdInput !== ''
      ? Number(studentIdInput)
      : null;

  if (parsedId !== null) {
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      const err = new Error('Invalid studentId.');
      err.statusCode = 400;
      throw err;
    }

    const [rows] = await pool.query(
      'SELECT * FROM students WHERE id = ? AND parent_id = ? LIMIT 1',
      [parsedId, parentId]
    );
    if (rows.length === 0) {
      const err = new Error('Student profile not found in your family account.');
      err.statusCode = 403;
      throw err;
    }
    return rows[0];
  }

  const [fallbackRows] = await pool.query(
    'SELECT * FROM students WHERE parent_id = ? ORDER BY id ASC LIMIT 1',
    [parentId]
  );
  if (fallbackRows.length === 0) {
    const err = new Error('No child profile exists yet. Please add a child in the Parent Dashboard.');
    err.statusCode = 400;
    throw err;
  }
  return fallbackRows[0];
}
