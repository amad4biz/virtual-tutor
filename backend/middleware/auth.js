import jwt from 'jsonwebtoken';
import pool from '../config/mysql.js';

let warnedFallbackSecret = false;
let parentRoleColumnEnsured = false;
let parentApprovalColumnsEnsured = false;
const parentAccessCache = new Map();
const PARENT_ACCESS_CACHE_TTL_MS = 10_000;

function parseEmailList(raw) {
  return new Set(
    String(raw || '')
      .split(/[,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function getOwnerNotificationEmails() {
  return Array.from(parseEmailList(process.env.OWNER_EMAILS));
}

export function invalidateParentAccessCache(parentId = null) {
  if (parentId === null || parentId === undefined) {
    parentAccessCache.clear();
  } else {
    parentAccessCache.delete(Number(parentId));
  }
}

export async function ensureParentApprovalColumns() {
  if (parentApprovalColumnsEnsured) return;
  await ensureParentRoleColumn();
  try {
    const [cols] = await pool.query(
      `SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'parents'
         AND COLUMN_NAME IN ('approval_status', 'last_login_at')`
    );
    const existing = new Set(cols.map((c) => c.COLUMN_NAME));
    if (!existing.has('approval_status')) {
      await pool.query(
        `ALTER TABLE parents
         ADD COLUMN approval_status ENUM('approved', 'pending', 'rejected') NOT NULL DEFAULT 'approved' AFTER role,
         ADD COLUMN approved_at TIMESTAMP NULL AFTER approval_status,
         ADD COLUMN approved_by INT UNSIGNED NULL AFTER approved_at,
         ADD COLUMN rejection_reason VARCHAR(255) NULL AFTER approved_by,
         ADD COLUMN last_login_at TIMESTAMP NULL AFTER rejection_reason`
      );
    } else if (!existing.has('last_login_at')) {
      await pool.query(
        `ALTER TABLE parents
         ADD COLUMN last_login_at TIMESTAMP NULL AFTER rejection_reason`
      );
    }
    parentApprovalColumnsEnsured = true;
  } catch {
    // Non-fatal if DB isn't ready yet
  }
}

async function getParentAccessState(parentId) {
  const id = Number(parentId);
  const now = Date.now();
  const cached = parentAccessCache.get(id);
  if (cached && now - cached.at < PARENT_ACCESS_CACHE_TTL_MS) {
    return cached.state;
  }

  await ensureParentApprovalColumns();
  const [rows] = await pool.query(
    'SELECT id, email, name, role, approval_status, email_verified FROM parents WHERE id = ? LIMIT 1',
    [id]
  );
  const state =
    rows.length === 0
      ? null
      : {
          id: rows[0].id,
          email: rows[0].email,
          name: rows[0].name,
          role: resolveEffectiveRole(rows[0]),
          approvalStatus: rows[0].approval_status || 'approved',
          emailVerified: rows[0].email_verified === undefined ? true : Boolean(rows[0].email_verified),
        };

  parentAccessCache.set(id, { state, at: now });
  return state;
}

export async function ensureParentRoleColumn() {
  if (parentRoleColumnEnsured) return;
  try {
    const [cols] = await pool.query(
      `SELECT COLUMN_NAME, COLUMN_TYPE
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'parents'
         AND COLUMN_NAME IN ('role', 'classroom_name')`
    );
    const colMap = new Map(cols.map((c) => [c.COLUMN_NAME, String(c.COLUMN_TYPE || '')]));

    if (!colMap.has('role')) {
      await pool.query(
        `ALTER TABLE parents
         ADD COLUMN role ENUM('parent', 'teacher', 'admin', 'owner') NOT NULL DEFAULT 'parent' AFTER pin_code`
      );
      await pool.query(
        `UPDATE parents SET role = 'owner' WHERE id = 1 OR email = 'jordan.rivera@professorowl.app'`
      );
    } else if (!colMap.get('role').includes("'teacher'")) {
      await pool.query(
        `ALTER TABLE parents
         MODIFY COLUMN role ENUM('parent', 'teacher', 'admin', 'owner') NOT NULL DEFAULT 'parent'`
      );
    }

    if (!colMap.has('classroom_name')) {
      await pool.query(
        `ALTER TABLE parents
         ADD COLUMN classroom_name VARCHAR(120) NULL AFTER role`
      );
    }

    const [studentCols] = await pool.query(
      `SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'students'
         AND COLUMN_NAME = 'classroom_group'`
    );
    if (studentCols.length === 0) {
      await pool.query(
        `ALTER TABLE students
         ADD COLUMN classroom_group VARCHAR(80) NULL AFTER grade_level`
      );
    }

    parentRoleColumnEnsured = true;
  } catch {
    // Non-fatal if DB isn't ready yet
  }
}

export function resolveEffectiveRole(parentRow) {
  const email = String(parentRow?.email || '').trim().toLowerCase();
  const ownerEnv = parseEmailList(process.env.OWNER_EMAILS);
  const adminEnv = parseEmailList(process.env.ADMIN_EMAILS);

  if (email && ownerEnv.has(email)) return 'owner';
  if (parentRow?.role === 'owner') return 'owner';
  if (email && adminEnv.has(email)) return 'admin';
  if (parentRow?.role === 'admin') return 'admin';
  if (parentRow?.role === 'teacher') return 'teacher';
  if (process.env.NODE_ENV !== 'production' && Number(parentRow?.id) === 1 && !parentRow?.role) return 'owner';
  return 'parent';
}

/**
 * Express middleware (after requireAuth): verifies live DB role is owner or admin.
 */
export async function requireAdmin(req, res, next) {
  try {
    await ensureParentRoleColumn();
    const [rows] = await pool.query(
      'SELECT id, email, name, role FROM parents WHERE id = ? LIMIT 1',
      [req.parent?.id]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Account not found.' });
    }
    const role = resolveEffectiveRole(rows[0]);
    req.parent.role = role;
    if (role !== 'owner' && role !== 'admin') {
      return res.status(403).json({
        error: 'Owner or Admin access is required for this page.',
        code: 'ADMIN_REQUIRED',
      });
    }
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Express middleware (after requireAdmin): restricts sensitive actions to owner only.
 */
export function requireOwner(req, res, next) {
  if (req.parent?.role !== 'owner') {
    return res.status(403).json({
      error: 'Only the app Owner can change administrator roles.',
      code: 'OWNER_REQUIRED',
    });
  }
  return next();
}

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
 * Issues a short-lived JWT proving the 4-digit Parent PIN was verified on the server.
 */
export function signParentPinToken(parentId) {
  return jwt.sign(
    {
      sub: String(parentId),
      scope: 'parent_pin',
    },
    getJwtSecret(),
    {
      expiresIn: process.env.PARENT_PIN_TOKEN_EXPIRES_IN || '2h',
    }
  );
}

/**
 * Express middleware (after requireAuth): requires a valid X-Parent-Pin-Token header
 * belonging to the authenticated parent before allowing sensitive child profile changes.
 */
export function requireParentPin(req, res, next) {
  const rawHeader = req.headers['x-parent-pin-token'];
  const pinToken = typeof rawHeader === 'string' ? rawHeader.trim() : '';
  if (!pinToken) {
    return res.status(403).json({
      error: 'Parent PIN verification is required to change child profiles or grade levels.',
      code: 'PARENT_PIN_REQUIRED',
    });
  }

  try {
    const payload = jwt.verify(pinToken, getJwtSecret());
    if (payload.scope !== 'parent_pin' || Number(payload.sub) !== Number(req.parent?.id)) {
      return res.status(403).json({
        error: 'Parent PIN session is invalid. Please re-enter your 4-digit Parent PIN.',
        code: 'PARENT_PIN_REQUIRED',
      });
    }
    return next();
  } catch {
    return res.status(403).json({
      error: 'Parent PIN session expired. Please re-enter your 4-digit Parent PIN.',
      code: 'PARENT_PIN_REQUIRED',
    });
  }
}

/**
 * Express middleware: requires a valid Authorization: Bearer <JWT> header,
 * verifies live account approval status for non-staff accounts,
 * and populates req.parent = { id, email, name, role }.
 */
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in as a parent.' });
  }

  const token = header.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is missing.' });
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch {
    return res.status(401).json({ error: 'Your session expired. Please sign in again.' });
  }

  const parentId = Number(payload.sub);
  if (!Number.isInteger(parentId) || parentId <= 0) {
    return res.status(401).json({ error: 'Invalid authentication token.' });
  }

  try {
    const access = await getParentAccessState(parentId);
    if (!access) {
      return res.status(401).json({ error: 'Account no longer exists. Please sign in again.' });
    }
    if (access.role !== 'owner' && access.role !== 'admin') {
      if (access.approvalStatus === 'pending') {
        return res.status(403).json({
          code: 'ACCOUNT_PENDING_APPROVAL',
          error: 'Your family account is waiting for admin approval. You will be able to sign in as soon as it is approved.',
        });
      }
      if (access.approvalStatus === 'rejected') {
        return res.status(403).json({
          code: 'ACCOUNT_REJECTED',
          error: 'This account does not have access to Tutor Balal. Contact tutor@balalpoulo.com if you believe this is a mistake.',
        });
      }
      if (access.emailVerified === false) {
        return res.status(403).json({
          code: 'EMAIL_NOT_VERIFIED',
          error: 'Please verify your email address before signing in. Check your inbox or request a fresh verification link.',
        });
      }
    }

    req.parent = {
      id: parentId,
      email: access.email || String(payload.email || ''),
      name: access.name || String(payload.name || ''),
      role: access.role,
    };
    return next();
  } catch (err) {
    return next(err);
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
