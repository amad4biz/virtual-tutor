import crypto from 'node:crypto';
import express from 'express';
import pool from '../config/mysql.js';
import {
  ensureParentApprovalColumns,
  ensureParentRoleColumn,
  getOwnerNotificationEmails,
  invalidateParentAccessCache,
  requireAuth,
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
import { escapeHtml } from '../services/parentReportBuilder.js';
import { getPlatformConfig } from '../services/platformConfig.js';
import { mapStudentRow } from '../services/rewardsEngine.js';
import { hashSecret, isHashedSecret, verifySecret } from '../utils/password.js';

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

async function ensureAuthHygieneSchema() {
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

  await sendEmail({
    to: [parent.email],
    subject: '🦉 Verify your Tutor Balal parent email',
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <h2>🦉 Welcome to Tutor Balal, ${escapeHtml(parent.name)}!</h2>
      <p>Please confirm your parent email address so you can recover your password, receive progress updates, and manage your family’s privacy settings.</p>
      <p style="margin:24px 0;">
        <a href="${escapeHtml(verifyUrl)}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:700;">
          ✅ Verify My Email Address
        </a>
      </p>
      <p style="color:#64748b;font-size:13px;">This link expires in 24 hours. If you didn’t create this account, you can safely ignore this email.</p>
    </div>`,
    text: `Welcome to Tutor Balal, ${parent.name}!\nVerify your parent email address (expires in 24 hours):\n${verifyUrl}`,
  });

  return verifyUrl;
}

function mapParent(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: resolveEffectiveRole(row),
    approvalStatus: row.approval_status || 'approved',
    emailVerified: Boolean(row.email_verified),
    createdAt: row.created_at,
  };
}

async function notifyOwnerOfPendingSignup(parent, childCount) {
  const ownerEmails = getOwnerNotificationEmails();
  if (ownerEmails.length === 0) return;
  const adminUrl = `${getAppBaseUrl()}/admin`;
  await sendEmail({
    to: ownerEmails,
    subject: `🛡️ New Tutor Balal signup waiting for approval: ${parent.name}`,
    html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
      <h2>🛡️ New Family Account Pending Approval</h2>
      <p><strong>${escapeHtml(parent.name)}</strong> (${escapeHtml(parent.email)}) just requested free access to Tutor Balal${childCount > 0 ? ` with ${childCount} child profile` : ''}.</p>
      <p style="margin:24px 0;">
        <a href="${escapeHtml(adminUrl)}" style="display:inline-block;background:#1d4ed8;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:700;">
          Review &amp; Approve in Admin Console
        </a>
      </p>
    </div>`,
    text: `New Tutor Balal signup pending approval: ${parent.name} (${parent.email}). Review at ${adminUrl}`,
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
    const coppaConsent = Boolean(req.body.coppaConsent);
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
    if (!coppaConsent) {
      return res.status(400).json({
        error: 'Parent or legal guardian consent to the Terms of Service and Children’s Privacy Policy (COPPA) is required to create an account.',
      });
    }

    const [existing] = await conn.query('SELECT id FROM parents WHERE email = ? LIMIT 1', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists. Try signing in instead.' });
    }

    const platformConfig = await getPlatformConfig();
    const initialRole = resolveEffectiveRole({ email, role: 'parent' });
    const needsApproval =
      !platformConfig.paymentsEnabled &&
      platformConfig.requireApprovalWhenFree !== false &&
      initialRole === 'parent';
    const approvalStatus = needsApproval ? 'pending' : 'approved';

    await conn.beginTransaction();

    const passwordHash = hashSecret(password);
    const pinHash = hashSecret(pinCode);

    const [parentRes] = await conn.query(
      `INSERT INTO parents (
         email, name, password_hash, pin_code,
         approval_status, approved_at, last_login_at,
         coppa_consent_at, coppa_consent_version, coppa_consent_ip
       ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), '2026-01', ?)`,
      [
        email,
        name,
        passwordHash,
        pinHash,
        approvalStatus,
        needsApproval ? null : new Date(),
        needsApproval ? null : new Date(),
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
      'SELECT id, email, name, role, approval_status, email_verified, created_at FROM parents WHERE id = ?',
      [parentId]
    );
    const [studentRows] = await conn.query(
      'SELECT * FROM students WHERE parent_id = ? ORDER BY id ASC',
      [parentId]
    );

    const parent = mapParent(parentRow);
    await ensureFamilyTrial(parent.id, parent.role).catch(() => {});

    if (needsApproval) {
      notifyOwnerOfPendingSignup(parent, studentRows.length).catch(() => {});
      return res.status(201).json({
        pendingApproval: true,
        message:
          'Your family account request has been received! Tutor Balal is currently in free early access — your account will be activated as soon as an admin approves it.',
        parent,
        students: studentRows.map(mapStudent),
      });
    }

    const token = signParentToken(parent);
    sendVerificationEmail(parent).catch(() => {});

    return res.status(201).json({
      pendingApproval: false,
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
router.post('/login', authFormLimiter, async (req, res, next) => {
  try {
    await ensureAuthHygieneSchema();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Please enter both your email and password.' });
    }

    const [rows] = await pool.query(
      'SELECT id, email, name, role, approval_status, rejection_reason, email_verified, password_hash, created_at FROM parents WHERE email = ? LIMIT 1',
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
      'SELECT id, email, name, role, approval_status, last_login_at, email_verified, created_at FROM parents WHERE id = ? LIMIT 1',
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

    const sendRes = await sendEmail({
      to: [parent.email],
      subject: '🔐 Reset your Tutor Balal parent password',
      html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
        <h2>🔐 Password Reset Request</h2>
        <p>Hi ${escapeHtml(parent.name)}, click the button below to choose a new password for your Tutor Balal family account:</p>
        <p style="margin:24px 0;">
          <a href="${escapeHtml(resetUrl)}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:700;">
            Reset My Password
          </a>
        </p>
        <p style="color:#64748b;font-size:13px;">This link expires in 30 minutes and can only be used once. If you didn’t request this, ignore this email.</p>
      </div>`,
      text: `Hi ${parent.name},\nReset your Tutor Balal password (expires in 30 minutes):\n${resetUrl}`,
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
 * Sends a fresh 24-hour verification link to the authenticated parent's email.
 */
router.post('/resend-verification', requireAuth, authFormLimiter, async (req, res, next) => {
  try {
    await ensureAuthHygieneSchema();
    const [rows] = await pool.query(
      'SELECT id, name, email, email_verified FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    if (rows[0].email_verified) {
      return res.json({ verified: true, message: 'Your email is already verified!' });
    }

    const verifyUrl = await sendVerificationEmail(rows[0]);
    return res.json({
      sent: true,
      message: `Verification email sent to ${rows[0].email}.`,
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

    const dashboardUrl = `${getAppBaseUrl()}/parents`;
    return res
      .status(200)
      .type('html')
      .send(
        `<!doctype html><html><body style="font-family:sans-serif;max-width:480px;margin:48px auto;text-align:center;"><h2>✅ Parent Email Verified!</h2><p>Thank you — your Tutor Balal parent email is confirmed.</p><p><a href="${escapeHtml(dashboardUrl)}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:700;">Open Parent Dashboard →</a></p></body></html>`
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
