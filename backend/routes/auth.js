import crypto from 'node:crypto';
import express from 'express';
import pool from '../config/mysql.js';
import {
  ensureParentApprovalColumns,
  ensureParentRoleColumn,
  getOwnerNotificationEmails,
  invalidateParentAccessCache,
  requireAuth,
  requireParentPin,
  resolveEffectiveRole,
  signParentPinToken,
  signParentToken,
} from '../middleware/auth.js';
import {
  checkPinLockout,
  clearPinFailures,
  createRateLimiter,
  getClientIp,
  recordPinFailure,
} from '../middleware/security.js';
import {
  cancelStripeSubscriptionForParent,
  ensureFamilyTrial,
} from '../services/billingService.js';
import { sendEmail } from '../services/emailSender.js';
import {
  renderPasswordResetEmail,
  renderPendingSignupOwnerAlertEmail,
  renderVerifyEmail,
} from '../services/emailTemplates.js';
import { ensurePlatformConfigTable, getPlatformConfig } from '../services/platformConfig.js';
import { mapStudentRow } from '../services/rewardsEngine.js';
import { hashSecret, isHashedSecret, verifySecret } from '../utils/password.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const router = express.Router();

let authHygieneEnsured = false;

const authFormLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: Number(process.env.AUTH_RATE_LIMIT_PER_15M || 20),
  keyPrefix: 'auth_form',
  message: 'Too many sign-in or recovery attempts. Please wait a few minutes and try again.',
});

const registerLimiter = createRateLimiter({
  windowMs: 60 * 60_000,
  max: Number(process.env.REGISTER_RATE_LIMIT_PER_HOUR || 5),
  keyPrefix: 'auth_register',
  message: 'Too many account signups from this network. Please wait an hour or contact tutor@balalpoulo.com.',
});

const pinRouteLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: Number(process.env.PIN_IP_LIMIT_PER_15M || 30),
  keyPrefix: 'pin_ip',
  message: 'Too many Parent PIN attempts from this network. Please try again later.',
});

export async function ensureAuthHygieneSchema() {
  if (authHygieneEnsured) return;
  await ensureParentRoleColumn();
  await ensureParentApprovalColumns();
  try {
    const [cols] = await pool.query(
      `SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'parents' AND COLUMN_NAME = 'email_verified'`
    );
    if (cols.length === 0) {
      await pool.query(
        `ALTER TABLE parents
         ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE AFTER role`
      );
      await pool.query(
        `UPDATE parents SET email_verified = TRUE WHERE id = 1 OR email = 'jordan.rivera@professorowl.app'`
      );
    }

    const [coppaCols] = await pool.query(
      `SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'parents' AND COLUMN_NAME = 'coppa_consent_at'`
    );
    if (coppaCols.length === 0) {
      await pool.query(
        `ALTER TABLE parents
         ADD COLUMN coppa_consent_at TIMESTAMP NULL AFTER email_verified,
         ADD COLUMN coppa_consent_version VARCHAR(32) NULL AFTER coppa_consent_at,
         ADD COLUMN coppa_consent_ip VARCHAR(64) NULL AFTER coppa_consent_version`
      );
    }

    const [islamicCols] = await pool.query(
      `SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'parents' AND COLUMN_NAME = 'islamic_studies_enabled'`
    );
    if (islamicCols.length === 0) {
      await pool.query(
        `ALTER TABLE parents
         ADD COLUMN islamic_studies_enabled BOOLEAN NOT NULL DEFAULT FALSE AFTER email_verified`
      );
    }

    const [profilePinCols] = await pool.query(
      `SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'parents' AND COLUMN_NAME = 'profile_switch_pin_required'`
    );
    if (profilePinCols.length === 0) {
      await pool.query(
        `ALTER TABLE parents
         ADD COLUMN profile_switch_pin_required BOOLEAN NOT NULL DEFAULT TRUE AFTER islamic_studies_enabled`
      );
      await pool.query(
        `UPDATE parents SET profile_switch_pin_required = FALSE WHERE role = 'teacher'`
      );
    }

    const [codingCols] = await pool.query(
      `SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'parents' AND COLUMN_NAME = 'coding_enabled'`
    );
    if (codingCols.length === 0) {
      await pool.query(
        `ALTER TABLE parents
         ADD COLUMN coding_enabled BOOLEAN NOT NULL DEFAULT FALSE AFTER profile_switch_pin_required`
      );
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS auth_action_tokens (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        parent_id INT UNSIGNED NOT NULL,
        token_hash CHAR(64) NOT NULL,
        purpose ENUM('password_reset', 'email_verify') NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        used_at TIMESTAMP NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_auth_token_hash (token_hash),
        KEY idx_auth_tokens_parent_purpose (parent_id, purpose),
        CONSTRAINT fk_auth_tokens_parent FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // One-time grandfather migration: mark all pre-existing parent accounts as verified so only new signups must verify
    await ensurePlatformConfigTable();
    const [[gfRow]] = await pool.query(
      `SELECT setting_key FROM app_settings WHERE setting_key = 'email_verify_grandfather_v1' LIMIT 1`
    );
    if (!gfRow) {
      await pool.query(`UPDATE parents SET email_verified = TRUE WHERE email_verified = FALSE`);
      await pool.query(
        `INSERT INTO app_settings (setting_key, setting_value)
         VALUES ('email_verify_grandfather_v1', ?)
         ON DUPLICATE KEY UPDATE setting_key = setting_key`,
        [new Date().toISOString()]
      );
    }

    authHygieneEnsured = true;
  } catch {
    // Non-fatal if DB is still booting
  }
}

function hashActionToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

async function createActionToken(parentId, purpose, ttlMinutes) {
  await ensureAuthHygieneSchema();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashActionToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);

  await pool.query(
    `INSERT INTO auth_action_tokens (parent_id, token_hash, purpose, expires_at)
     VALUES (?, ?, ?, ?)`,
    [parentId, tokenHash, purpose, expiresAt]
  );

  return rawToken;
}

function getAppBaseUrl() {
  return String(process.env.APP_PUBLIC_URL || 'http://localhost:4200').replace(/\/+$/, '');
}

function getApiBaseUrl() {
  return String(process.env.API_PUBLIC_URL || getAppBaseUrl()).replace(/\/+$/, '');
}

async function sendVerificationEmail(parent) {
  const rawToken = await createActionToken(parent.id, 'email_verify', 24 * 60);
  const verifyUrl = `${getApiBaseUrl()}/api/auth/verify-email?token=${encodeURIComponent(rawToken)}`;
  const emailContent = renderVerifyEmail({ parentName: parent.name, verifyUrl });

  await sendEmail({
    to: [parent.email],
    ...emailContent,
  });

  return verifyUrl;
}

export function resolveProfileSwitchPinRequired(row) {
  if (row && row.profile_switch_pin_required !== undefined && row.profile_switch_pin_required !== null) {
    return Boolean(row.profile_switch_pin_required);
  }
  return resolveEffectiveRole(row) !== 'teacher';
}

function mapParent(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: resolveEffectiveRole(row),
    classroomName: row.classroom_name || null,
    approvalStatus: row.approval_status || 'approved',
    emailVerified: Boolean(row.email_verified),
    islamicStudiesEnabled: Boolean(row.islamic_studies_enabled),
    codingEnabled: Boolean(row.coding_enabled),
    profileSwitchPinRequired: resolveProfileSwitchPinRequired(row),
    createdAt: row.created_at,
  };
}

async function notifyOwnerOfPendingSignup(parent, childCount) {
  const ownerEmails = getOwnerNotificationEmails();
  if (ownerEmails.length === 0) return;
  const adminUrl = `${getAppBaseUrl()}/admin`;
  const emailContent = renderPendingSignupOwnerAlertEmail({
    parentName: parent.name,
    parentEmail: parent.email,
    childCount,
    adminUrl,
  });

  await sendEmail({
    to: ownerEmails,
    ...emailContent,
  });
}

function mapStudent(row) {
  return mapStudentRow(row);
}

/**
 * POST /api/auth/register
 * Registers a new parent account (and optionally creates their first child profile).
 * When Payments are OFF and requireApprovalWhenFree is ON, new non-staff accounts enter 'pending' review.
 */
router.post('/register', registerLimiter, async (req, res, next) => {
  await ensureAuthHygieneSchema();
  const conn = await pool.getConnection();
  try {
    // Honeypot anti-bot check (real users never fill this hidden input)
    if (String(req.body.website || '').trim()) {
      return res.status(400).json({ error: 'Unable to process registration request.' });
    }

    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const pinCode = String(req.body.pinCode || '1234').trim();
    const accountType = String(req.body.accountType || 'parent').trim().toLowerCase() === 'teacher' ? 'teacher' : 'parent';
    const classroomName = String(req.body.classroomName || '').trim().slice(0, 120) || null;
    const coppaConsent = Boolean(req.body.coppaConsent);
    const islamicStudiesEnabled = Boolean(req.body.islamicStudiesEnabled);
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
      return res.status(400).json({ error: `${accountType === 'teacher' ? 'Teacher' : 'Parent'} PIN must be exactly 4 digits (e.g., 1234).` });
    }
    if (!coppaConsent) {
      return res.status(400).json({
        error: 'Parent, legal guardian, or authorized educator consent to the Terms of Service and Children’s Privacy Policy (COPPA) is required to create an account.',
      });
    }

    const [existing] = await conn.query('SELECT id FROM parents WHERE email = ? LIMIT 1', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists. Try signing in instead.' });
    }

    const platformConfig = await getPlatformConfig();
    if (accountType === 'teacher' && !platformConfig.teacherSignupEnabled) {
      return res.status(403).json({
        code: 'TEACHER_SIGNUP_DISABLED',
        error: 'Public teacher sign-up is currently invite-only. Please contact the administrator to be added as a teacher.',
      });
    }
    const initialRole = resolveEffectiveRole({ email, role: accountType });
    const allowSelfOptIn =
      initialRole === 'owner' ||
      initialRole === 'admin' ||
      platformConfig.islamicAccessMode !== 'admin_only';
    const effectiveIslamicOptIn = allowSelfOptIn ? islamicStudiesEnabled : false;
    const needsApproval =
      !platformConfig.paymentsEnabled &&
      platformConfig.requireApprovalWhenFree !== false &&
      (initialRole === 'parent' || initialRole === 'teacher');
    const approvalStatus = needsApproval ? 'pending' : 'approved';

    await conn.beginTransaction();

    const passwordHash = hashSecret(password);
    const pinHash = hashSecret(pinCode);

    const [parentRes] = await conn.query(
      `INSERT INTO parents (
         email, name, password_hash, pin_code, role, classroom_name,
         approval_status, approved_at, last_login_at,
         islamic_studies_enabled, profile_switch_pin_required,
         coppa_consent_at, coppa_consent_version, coppa_consent_ip
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), '2026-01', ?)`,
      [
        email,
        name,
        passwordHash,
        pinHash,
        initialRole,
        accountType === 'teacher' ? classroomName : null,
        approvalStatus,
        needsApproval ? null : new Date(),
        needsApproval ? null : new Date(),
        effectiveIslamicOptIn ? 1 : 0,
        initialRole === 'teacher' ? 0 : 1,
        getClientIp(req).slice(0, 64),
      ]
    );
    const parentId = parentRes.insertId;

    const rawChildName = String(firstChild?.name || '').trim();
    if (rawChildName) {
      const childGrade = Number(firstChild?.gradeLevel ?? 3);
      const safeGrade = !Number.isNaN(childGrade) && childGrade >= 0 && childGrade <= 6 ? childGrade : 3;
      const childEmoji = String(firstChild?.avatarEmoji || '🦉').slice(0, 16);
      const childColor = String(firstChild?.avatarColor || '#2563EB').slice(0, 20);

      await conn.query(
        `INSERT INTO students (parent_id, name, grade_level, avatar_emoji, avatar_color, stars_total, current_streak_days)
         VALUES (?, ?, ?, ?, ?, 0, 0)`,
        [parentId, rawChildName.slice(0, 80), safeGrade, childEmoji, childColor]
      );
    }

    await conn.commit();
    invalidateParentAccessCache(parentId);

    const [[parentRow]] = await conn.query(
      'SELECT id, email, name, role, classroom_name, approval_status, email_verified, islamic_studies_enabled, coding_enabled, profile_switch_pin_required, created_at FROM parents WHERE id = ?',
      [parentId]
    );
    const [studentRows] = await conn.query(
      'SELECT * FROM students WHERE parent_id = ? ORDER BY id ASC',
      [parentId]
    );

    const parent = mapParent(parentRow);
    await ensureFamilyTrial(parent.id, parent.role).catch(() => {});

    // Staff/owner accounts sign in directly; all new parent accounts must verify their email before login
    if (parent.role === 'owner' || parent.role === 'admin') {
      await pool.query('UPDATE parents SET email_verified = TRUE WHERE id = ?', [parent.id]).catch(() => {});
      parent.emailVerified = true;
      const token = signParentToken(parent);
      return res.status(201).json({
        pendingApproval: false,
        requiresEmailVerification: false,
        token,
        parent,
        students: studentRows.map(mapStudent),
      });
    }

    if (needsApproval) {
      notifyOwnerOfPendingSignup(parent, studentRows.length).catch(() => {});
    }

    let devVerifyUrl;
    try {
      const verifyUrl = await sendVerificationEmail(parent);
      if (process.env.NODE_ENV !== 'production') {
        devVerifyUrl = verifyUrl;
      }
    } catch (mailErr) {
      console.error('[Register Verify Email Error]', mailErr?.message || mailErr);
    }

    return res.status(201).json({
      requiresEmailVerification: true,
      pendingApproval: needsApproval,
      email: parent.email,
      message: needsApproval
        ? `We sent a verification link to ${parent.email}. Please verify your email while an admin reviews your free early-access request.`
        : `We sent a verification link to ${parent.email}. Please click the link in your inbox to verify your email before signing in.`,
      parent,
      students: studentRows.map(mapStudent),
      ...(devVerifyUrl ? { devVerifyUrl } : {}),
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
router.post('/login', authFormLimiter, async (req, res, next) => {
  try {
    await ensureAuthHygieneSchema();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Please enter both your email and password.' });
    }

    const [rows] = await pool.query(
      'SELECT id, email, name, role, classroom_name, approval_status, rejection_reason, email_verified, islamic_studies_enabled, coding_enabled, profile_switch_pin_required, password_hash, created_at FROM parents WHERE email = ? LIMIT 1',
      [email]
    );
    if (rows.length === 0 || !verifySecret(password, rows[0].password_hash)) {
      return res.status(401).json({ error: 'Incorrect email or password. Please try again.' });
    }

    const parent = mapParent(rows[0]);
    if (parent.role !== 'owner' && parent.role !== 'admin') {
      if (parent.approvalStatus === 'pending') {
        return res.status(403).json({
          code: 'ACCOUNT_PENDING_APPROVAL',
          error:
            'Your family account is waiting for admin approval. You will be able to sign in as soon as it is approved!',
        });
      }
      if (parent.approvalStatus === 'rejected') {
        return res.status(403).json({
          code: 'ACCOUNT_REJECTED',
          error:
            'This account does not have access to Tutor Balal. Please contact tutor@balalpoulo.com if you believe this is a mistake.',
        });
      }
      if (!parent.emailVerified) {
        return res.status(403).json({
          code: 'EMAIL_NOT_VERIFIED',
          email: parent.email,
          error:
            'Please verify your email address before signing in. Check your inbox (and spam folder) or click "Resend Verification Email" below.',
        });
      }
    }

    await pool.query('UPDATE parents SET last_login_at = NOW() WHERE id = ?', [parent.id]).catch(() => {});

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
    await ensureAuthHygieneSchema();
    const [rows] = await pool.query(
      'SELECT id, email, name, role, classroom_name, approval_status, last_login_at, email_verified, islamic_studies_enabled, coding_enabled, profile_switch_pin_required, created_at FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Parent account no longer exists.' });
    }

    const lastLoginMs = rows[0].last_login_at ? new Date(rows[0].last_login_at).getTime() : 0;
    if (!lastLoginMs || Date.now() - lastLoginMs > 3600_000) {
      await pool.query('UPDATE parents SET last_login_at = NOW() WHERE id = ?', [req.parent.id]).catch(() => {});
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
 * PUT /api/auth/preferences
 * Parent-PIN-protected endpoint to update family preferences (e.g. Islamic Studies opt-in,
 * Profile Switch Parent PIN lock).
 */
router.put('/preferences', requireAuth, requireParentPin, async (req, res, next) => {
  try {
    await ensureAuthHygieneSchema();
    const hasIslamic = req.body?.islamicStudiesEnabled !== undefined;
    const hasCoding = req.body?.codingEnabled !== undefined;
    const hasProfilePin = req.body?.profileSwitchPinRequired !== undefined;

    if (!hasIslamic && !hasCoding && !hasProfilePin) {
      return res.status(400).json({ error: 'No preference updates provided.' });
    }

    const updates = [];
    const params = [];

    if (hasIslamic) {
      const islamicStudiesEnabled = Boolean(req.body.islamicStudiesEnabled);
      const isStaff = req.parent?.role === 'owner' || req.parent?.role === 'admin';
      if (!isStaff) {
        const platformConfig = await getPlatformConfig();
        if (platformConfig.islamicAccessMode === 'admin_only') {
          return res.status(403).json({
            error: 'Islamic Studies access is currently managed by the administrator.',
            code: 'ISLAMIC_ADMIN_ONLY',
          });
        }
      }
      updates.push('islamic_studies_enabled = ?');
      params.push(islamicStudiesEnabled ? 1 : 0);
    }

    if (hasCoding) {
      const codingEnabled = Boolean(req.body.codingEnabled);
      updates.push('coding_enabled = ?');
      params.push(codingEnabled ? 1 : 0);
    }

    if (hasProfilePin) {
      const profileSwitchPinRequired = Boolean(req.body.profileSwitchPinRequired);
      updates.push('profile_switch_pin_required = ?');
      params.push(profileSwitchPinRequired ? 1 : 0);
    }

    params.push(req.parent.id);
    await pool.query(
      `UPDATE parents SET ${updates.join(', ')} WHERE id = ?`,
      params
    );

    const [[row]] = await pool.query(
      'SELECT id, email, name, role, classroom_name, approval_status, email_verified, islamic_studies_enabled, coding_enabled, profile_switch_pin_required, created_at FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );

    return res.json({
      parent: mapParent(row),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/verify-pin
 * Verifies the 4-digit Parent PIN with brute-force lockout (5 failures -> 15 min cooldown).
 */
router.post('/verify-pin', requireAuth, pinRouteLimiter, async (req, res, next) => {
  try {
    const lockout = checkPinLockout(req.parent.id);
    if (lockout.locked) {
      return res.status(429).json({
        error: `Too many incorrect PIN attempts. Try again in ${lockout.retryAfterMinutes} minute(s), or use "Forgot PIN?" with your password.`,
        code: 'PIN_LOCKED',
        retryAfterSeconds: lockout.retryAfterSeconds,
      });
    }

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
      const fail = recordPinFailure(req.parent.id);
      if (fail.locked) {
        return res.status(429).json({
          error: `Too many incorrect PIN attempts. Parent PIN is locked for ${fail.retryAfterMinutes} minutes. You can still reset it using your account password.`,
          code: 'PIN_LOCKED',
        });
      }
      return res.status(401).json({
        error: `Incorrect 4-digit Parent PIN (${fail.attemptsRemaining} ${fail.attemptsRemaining === 1 ? 'try' : 'tries'} left).`,
      });
    }

    clearPinFailures(req.parent.id);

    // Upgrade legacy plaintext PIN transparently if needed
    if (!isHashedSecret(storedPin)) {
      await pool.query('UPDATE parents SET pin_code = ? WHERE id = ?', [
        hashSecret(pinCode),
        req.parent.id,
      ]);
    }

    return res.json({
      verified: true,
      pinToken: signParentPinToken(req.parent.id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PUT /api/auth/pin
 * Updates (or resets) the parent's 4-digit PIN after verifying current PIN or account password.
 */
router.put('/pin', requireAuth, pinRouteLimiter, async (req, res, next) => {
  try {
    const newPin = String(req.body.newPin || '').trim();
    const currentPin = req.body.currentPin !== undefined ? String(req.body.currentPin).trim() : '';
    const currentPassword = req.body.currentPassword !== undefined ? String(req.body.currentPassword) : '';

    if (!/^\d{4}$/.test(newPin)) {
      return res.status(400).json({ error: 'New PIN must be exactly 4 digits.' });
    }

    // If using currentPin (not password recovery), respect PIN lockout
    if (!currentPassword) {
      const lockout = checkPinLockout(req.parent.id);
      if (lockout.locked) {
        return res.status(429).json({
          error: `PIN entry is temporarily locked for ${lockout.retryAfterMinutes} minute(s). Use your account password to reset your PIN.`,
          code: 'PIN_LOCKED',
        });
      }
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
      if (currentPin && !currentPassword) {
        recordPinFailure(req.parent.id);
      }
      return res.status(401).json({ error: 'Current PIN or account password did not match.' });
    }

    clearPinFailures(req.parent.id);
    await pool.query('UPDATE parents SET pin_code = ? WHERE id = ?', [
      hashSecret(newPin),
      req.parent.id,
    ]);

    return res.json({
      updated: true,
      pinToken: signParentPinToken(req.parent.id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/forgot-password
 * Sends a single-use 30-minute password reset link to the parent's email.
 */
router.post('/forgot-password', authFormLimiter, async (req, res, next) => {
  try {
    await ensureAuthHygieneSchema();
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid parent email address.' });
    }

    const genericResponse = {
      sent: true,
      message: 'If an account matches that email, a password reset link has been sent (valid for 30 minutes).',
    };

    const [rows] = await pool.query(
      'SELECT id, name, email FROM parents WHERE email = ? LIMIT 1',
      [email]
    );
    if (rows.length === 0) {
      return res.json(genericResponse);
    }

    const parent = rows[0];
    const rawToken = await createActionToken(parent.id, 'password_reset', 30);
    const resetUrl = `${getAppBaseUrl()}/auth?resetToken=${encodeURIComponent(rawToken)}`;

    const emailContent = renderPasswordResetEmail({ parentName: parent.name, resetUrl });
    const sendRes = await sendEmail({
      to: [parent.email],
      ...emailContent,
    });

    if (process.env.NODE_ENV !== 'production' && sendRes.provider === 'preview') {
      return res.json({
        ...genericResponse,
        devResetToken: rawToken,
        message: 'Dev Preview Mode: password reset link generated (email provider not configured yet).',
      });
    }

    return res.json(genericResponse);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/reset-password
 * Completes password reset using a valid single-use reset token.
 */
router.post('/reset-password', authFormLimiter, async (req, res, next) => {
  try {
    await ensureAuthHygieneSchema();
    const rawToken = String(req.body.token || '').trim();
    const newPassword = String(req.body.newPassword || '');

    if (!rawToken) {
      return res.status(400).json({ error: 'Reset token is missing.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }

    const tokenHash = hashActionToken(rawToken);
    const [rows] = await pool.query(
      `SELECT id, parent_id, expires_at, used_at
       FROM auth_action_tokens
       WHERE token_hash = ? AND purpose = 'password_reset'
       LIMIT 1`,
      [tokenHash]
    );

    if (rows.length === 0 || rows[0].used_at || new Date(rows[0].expires_at).getTime() < Date.now()) {
      return res.status(400).json({
        error: 'This password reset link is invalid or has expired. Please request a new one.',
      });
    }

    await pool.query('UPDATE parents SET password_hash = ? WHERE id = ?', [
      hashSecret(newPassword),
      rows[0].parent_id,
    ]);
    await pool.query('UPDATE auth_action_tokens SET used_at = NOW() WHERE id = ?', [rows[0].id]);
    clearPinFailures(rows[0].parent_id);

    return res.json({
      reset: true,
      message: 'Your password has been updated! You can now sign in with your new password.',
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/auth/resend-verification
 * Sends a fresh 24-hour verification link. Works both for logged-in parents (Bearer token)
 * AND unauthenticated parents blocked at login (via `{ email }` body).
 */
router.post('/resend-verification', authFormLimiter, async (req, res, next) => {
  try {
    await ensureAuthHygieneSchema();

    let parentRow = null;
    const authHeader = String(req.headers.authorization || '');
    if (authHeader.startsWith('Bearer ')) {
      try {
        const jwtMod = await import('jsonwebtoken');
        const { getJwtSecret } = await import('../middleware/auth.js');
        const payload = jwtMod.default.verify(authHeader.slice(7).trim(), getJwtSecret());
        const parsedId = Number(payload?.sub);
        if (Number.isInteger(parsedId) && parsedId > 0) {
          const [rows] = await pool.query(
            'SELECT id, name, email, email_verified FROM parents WHERE id = ? LIMIT 1',
            [parsedId]
          );
          if (rows.length > 0) parentRow = rows[0];
        }
      } catch {
        // Fall through to email lookup
      }
    }

    if (!parentRow) {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      const [rows] = await pool.query(
        'SELECT id, name, email, email_verified FROM parents WHERE email = ? LIMIT 1',
        [email]
      );
      if (rows.length === 0) {
        return res.json({
          sent: true,
          message: 'If an unverified account exists for that email, a fresh verification link has been sent.',
        });
      }
      parentRow = rows[0];
    }

    if (parentRow.email_verified) {
      return res.json({
        verified: true,
        message: 'Your email is already verified! You can sign in right now.',
      });
    }

    const verifyUrl = await sendVerificationEmail(parentRow);
    return res.json({
      sent: true,
      message: `A fresh verification link has been sent to ${parentRow.email}. Please check your inbox (and spam folder).`,
      ...(process.env.NODE_ENV !== 'production' ? { devVerifyUrl: verifyUrl } : {}),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/auth/verify-email?token=...
 * Public verification link clicked from the parent's inbox.
 */
router.get('/verify-email', async (req, res) => {
  try {
    await ensureAuthHygieneSchema();
    const rawToken = String(req.query.token || '').trim();
    if (!rawToken) {
      return res
        .status(400)
        .type('html')
        .send('<!doctype html><html><body style="font-family:sans-serif;max-width:480px;margin:48px auto;text-align:center;"><h2>⚠️ Missing Verification Token</h2></body></html>');
    }

    const tokenHash = hashActionToken(rawToken);
    const [rows] = await pool.query(
      `SELECT id, parent_id, expires_at, used_at
       FROM auth_action_tokens
       WHERE token_hash = ? AND purpose = 'email_verify'
       LIMIT 1`,
      [tokenHash]
    );

    if (rows.length === 0 || rows[0].used_at || new Date(rows[0].expires_at).getTime() < Date.now()) {
      return res
        .status(400)
        .type('html')
        .send(
          '<!doctype html><html><body style="font-family:sans-serif;max-width:480px;margin:48px auto;text-align:center;"><h2>⚠️ Link Expired</h2><p>This verification link is invalid or expired. Please request a fresh one from your Parent Dashboard.</p></body></html>'
        );
    }

    await pool.query('UPDATE parents SET email_verified = TRUE WHERE id = ?', [rows[0].parent_id]);
    await pool.query('UPDATE auth_action_tokens SET used_at = NOW() WHERE id = ?', [rows[0].id]);
    invalidateParentAccessCache(rows[0].parent_id);

    const signInUrl = `${getAppBaseUrl()}/auth?verified=1`;
    return res
      .status(200)
      .type('html')
      .send(
        `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="3;url=${escapeHtml(signInUrl)}"></head><body style="font-family:sans-serif;max-width:480px;margin:48px auto;text-align:center;"><h2>✅ Email Verified!</h2><p>Thank you — your Tutor Balal parent email is confirmed. Redirecting you to sign in...</p><p><a href="${escapeHtml(signInUrl)}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:700;">Continue to Sign In →</a></p></body></html>`
      );
  } catch {
    return res
      .status(500)
      .type('html')
      .send('<!doctype html><html><body style="font-family:sans-serif;max-width:480px;margin:48px auto;text-align:center;"><h2>⚠️ Verification Error</h2><p>Please try again in a moment.</p></body></html>');
  }
});

/**
 * DELETE /api/auth/account
 * COPPA Parent Data Right: permanently deletes the parent account and cascades all children & learning records.
 * Requires BOTH account password and 4-digit Parent PIN.
 */
router.delete('/account', requireAuth, pinRouteLimiter, async (req, res, next) => {
  try {
    const lockout = checkPinLockout(req.parent.id);
    if (lockout.locked) {
      return res.status(429).json({
        error: `Parent PIN is temporarily locked. Try again in ${lockout.retryAfterMinutes} minute(s).`,
        code: 'PIN_LOCKED',
      });
    }

    const password = String(req.body?.password || '');
    const pinCode = String(req.headers['x-confirm-pin'] || req.body?.pinCode || '').trim();

    if (!password || !/^\d{4}$/.test(pinCode)) {
      return res.status(400).json({
        error: 'Please enter both your account password and 4-digit Parent PIN to permanently delete your family account.',
      });
    }

    const [rows] = await pool.query(
      'SELECT id, password_hash, pin_code FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    if (!verifySecret(pinCode, rows[0].pin_code)) {
      recordPinFailure(req.parent.id);
      return res.status(403).json({ error: 'Incorrect 4-digit Parent PIN. Account was not deleted.' });
    }

    if (!verifySecret(password, rows[0].password_hash)) {
      return res.status(403).json({ error: 'Incorrect account password. Account was not deleted.' });
    }

    clearPinFailures(req.parent.id);
    await cancelStripeSubscriptionForParent(req.parent.id);
    await pool.query('DELETE FROM parents WHERE id = ?', [req.parent.id]);

    return res.json({
      deleted: true,
      message: 'Your family account and all child learning records have been permanently deleted.',
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
