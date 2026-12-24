import express from 'express';
import pool from '../config/mysql.js';
import {
  ensureParentApprovalColumns,
  ensureParentRoleColumn,
  invalidateParentAccessCache,
  requireOwner,
  resolveEffectiveRole,
} from '../middleware/auth.js';
import { ensureAuthHygieneSchema } from './auth.js';
import {
  createStripePromoCode,
  deactivateStripePromoCode,
  ensureBillingTable,
  getStripeConfigStatus,
  listStripePromoCodes,
  setFamilyCompedAccess,
} from '../services/billingService.js';
import {
  ensureEmailTables,
  generateParentEmailPreview,
  getGlobalEmailSettings,
  saveParentEmailPreferences,
  sendParentProgressEmail,
  updateGlobalEmailSettings,
} from '../services/emailScheduler.js';
import { getEmailProviderStatus, sendEmail } from '../services/emailSender.js';
import {
  renderAccountApprovedEmail,
  renderAdminTestEmail,
} from '../services/emailTemplates.js';
import {
  clearAppErrors,
  ensureErrorLogsTable,
  listAppErrors,
  setAppErrorResolved,
} from '../services/errorLogger.js';
import {
  MODULE_DEFINITIONS,
  getPlatformConfig,
  updatePlatformConfig,
} from '../services/platformConfig.js';
import { hashSecret } from '../utils/password.js';

const router = express.Router();

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Classifies a family account into an actionable engagement/approval segment.
 */
export function classifyFamilyEngagement({
  approvalStatus = 'approved',
  role = 'parent',
  sessions7d = 0,
  sessions30d = 0,
  totalSessions = 0,
  lastActivityAt = null,
  nowMs = Date.now(),
} = {}) {
  const isStaff = role === 'owner' || role === 'admin';
  if (!isStaff) {
    if (approvalStatus === 'pending') return 'pending';
    if (approvalStatus === 'rejected') return 'rejected';
  }

  const lastMs = lastActivityAt ? new Date(lastActivityAt).getTime() : 0;
  const daysSinceLast = lastMs > 0 ? (nowMs - lastMs) / DAY_MS : Infinity;

  if (sessions7d > 0 || (totalSessions > 0 && daysSinceLast <= 7)) {
    return 'active';
  }
  if (sessions30d > 0 || (totalSessions > 0 && daysSinceLast <= 30)) {
    return 'cooling';
  }
  return 'not_using';
}

function getAppBaseUrl() {
  return String(process.env.APP_PUBLIC_URL || 'http://localhost:4200').replace(/\/+$/, '');
}

async function sendAccountApprovedEmail(parent) {
  const loginUrl = `${getAppBaseUrl()}/auth`;
  const emailContent = renderAccountApprovedEmail({
    parentName: parent.name,
    loginUrl,
  });
  await sendEmail({
    to: [parent.email],
    ...emailContent,
  });
}

/**
 * GET /api/admin/overview
 * Owner/Admin dashboard: engagement stats, approval queue, platform config, families, and delivery logs.
 */
router.get('/overview', async (req, res, next) => {
  try {
    await ensureParentRoleColumn();
    await ensureParentApprovalColumns();
    await ensureAuthHygieneSchema();
    await ensureEmailTables();
    await ensureBillingTable().catch(() => {});
    await ensureErrorLogsTable().catch(() => {});

    const [
      globalEmailSettings,
      platformConfig,
      [familyRows],
      [activityRows],
      [logRows],
      [emailCountRows],
      [aiUsageRows],
      [errorSummaryRows],
    ] = await Promise.all([
      getGlobalEmailSettings(),
      getPlatformConfig({ bypassCache: true }),
      pool.query(
        `SELECT p.id, p.name, p.email, p.role, p.classroom_name,
                p.approval_status, p.approved_at, p.rejection_reason, p.last_login_at,
                p.islamic_studies_enabled,
                p.created_at,
                COUNT(DISTINCT s.id) AS student_count,
                GROUP_CONCAT(DISTINCT s.name ORDER BY s.id SEPARATOR ', ') AS student_names,
                ep.enabled AS email_enabled,
                ep.frequency AS email_frequency,
                ep.day_of_week AS email_day_of_week,
                ep.send_hour AS email_send_hour,
                ep.timezone AS email_timezone,
                ep.recipient_emails AS email_recipients,
                ep.send_when_inactive AS email_send_when_inactive,
                ep.last_sent_at AS email_last_sent_at,
                fs.plan_tier AS sub_plan_tier,
                fs.status AS sub_status,
                fs.trial_ends_at AS sub_trial_ends_at,
                fs.stripe_subscription_id AS sub_stripe_id
         FROM parents p
         LEFT JOIN students s ON s.parent_id = p.id
         LEFT JOIN parent_email_preferences ep ON ep.parent_id = p.id
         LEFT JOIN family_subscriptions fs ON fs.parent_id = p.id
         GROUP BY p.id
         ORDER BY
           CASE WHEN p.approval_status = 'pending' THEN 0 ELSE 1 END ASC,
           p.created_at DESC`
      ),
      pool
        .query(
          `SELECT s.parent_id,
                  COUNT(*) AS total_sessions,
                  SUM(CASE WHEN a.created_at >= NOW() - INTERVAL 7 DAY THEN 1 ELSE 0 END) AS sessions_7d,
                  SUM(CASE WHEN a.created_at >= NOW() - INTERVAL 30 DAY THEN 1 ELSE 0 END) AS sessions_30d,
                  MAX(a.created_at) AS last_learning_at
           FROM students s
           INNER JOIN (
             SELECT student_id, created_at FROM homework_sessions
             UNION ALL
             SELECT student_id, created_at FROM reading_sessions
             UNION ALL
             SELECT student_id, created_at FROM skill_quest_runs
             UNION ALL
             SELECT student_id, created_at FROM finance_sessions
           ) a ON a.student_id = s.id
           GROUP BY s.parent_id`
        )
        .catch(() => [[]]),
      pool.query(
        `SELECT l.id, l.parent_id, p.name AS parent_name, l.recipient_emails,
                l.period_days, l.trigger_type, l.provider, l.status,
                l.subject, l.error_message, l.created_at
         FROM email_delivery_logs l
         LEFT JOIN parents p ON p.id = l.parent_id
         ORDER BY l.created_at DESC
         LIMIT 20`
      ),
      pool.query(
        `SELECT COUNT(*) AS sent_30d
         FROM email_delivery_logs
         WHERE status = 'sent' AND created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`
      ),
      pool
        .query(
          `SELECT COUNT(*) AS total_calls,
                  SUM(CASE WHEN cache_hit = TRUE THEN 1 ELSE 0 END) AS cache_hits,
                  COALESCE(SUM(total_tokens), 0) AS total_tokens
           FROM ai_usage_logs
           WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`
        )
        .catch(() => [[{ total_calls: 0, cache_hits: 0, total_tokens: 0 }]]),
      pool
        .query(
          `SELECT
             SUM(CASE WHEN resolved = FALSE THEN 1 ELSE 0 END) AS total_open,
             SUM(CASE WHEN resolved = FALSE AND created_at >= NOW() - INTERVAL 24 HOUR THEN 1 ELSE 0 END) AS open_24h
           FROM app_error_logs`
        )
        .catch(() => [[{ total_open: 0, open_24h: 0 }]]),
    ]);

    const activityByParent = new Map();
    for (const a of activityRows) {
      activityByParent.set(Number(a.parent_id), {
        totalSessions: Number(a.total_sessions || 0),
        sessions7d: Number(a.sessions_7d || 0),
        sessions30d: Number(a.sessions_30d || 0),
        lastLearningAt: a.last_learning_at || null,
      });
    }

    const nowMs = Date.now();
    const families = familyRows.map((r) => {
      const role = resolveEffectiveRole(r);
      const approvalStatus = role === 'owner' || role === 'admin' ? 'approved' : r.approval_status || 'approved';
      const act = activityByParent.get(Number(r.id)) || {
        totalSessions: 0,
        sessions7d: 0,
        sessions30d: 0,
        lastLearningAt: null,
      };

      const learnMs = act.lastLearningAt ? new Date(act.lastLearningAt).getTime() : 0;
      const loginMs = r.last_login_at ? new Date(r.last_login_at).getTime() : 0;
      const lastActivityAt =
        learnMs >= loginMs
          ? act.lastLearningAt || r.last_login_at || null
          : r.last_login_at || act.lastLearningAt || null;

      const activitySegment = classifyFamilyEngagement({
        approvalStatus,
        role,
        sessions7d: act.sessions7d,
        sessions30d: act.sessions30d,
        totalSessions: act.totalSessions,
        lastActivityAt,
        nowMs,
      });

      return {
        parentId: r.id,
        name: r.name,
        email: r.email,
        role,
        classroomName: r.classroom_name || null,
        approvalStatus,
        approvedAt: r.approved_at || null,
        rejectionReason: r.rejection_reason || null,
        createdAt: r.created_at,
        lastLoginAt: r.last_login_at || null,
        lastLearningAt: act.lastLearningAt,
        lastActivityAt,
        sessions7d: act.sessions7d,
        sessions30d: act.sessions30d,
        totalSessions: act.totalSessions,
        neverStarted: act.totalSessions === 0,
        activitySegment,
        studentCount: Number(r.student_count || 0),
        studentNames: r.student_names || '',
        islamicStudiesEnabled: Boolean(r.islamic_studies_enabled),
        subscription: {
          planTier: r.sub_plan_tier || 'free_trial',
          status: r.sub_status || 'trialing',
          trialEndsAt: r.sub_trial_ends_at || null,
          hasStripeSubscription: Boolean(r.sub_stripe_id),
        },
        emailPreferences: {
          enabled: Boolean(r.email_enabled),
          frequency: r.email_enabled ? r.email_frequency || 'weekly' : 'off',
          dayOfWeek: Number(r.email_day_of_week ?? 0),
          sendHour: Number(r.email_send_hour ?? 18),
          timezone: r.email_timezone || 'America/New_York',
          recipientEmails: r.email_recipients || r.email,
          sendWhenInactive: Boolean(r.email_send_when_inactive),
          lastSentAt: r.email_last_sent_at || null,
        },
      };
    });

    const engagementStats = {
      totalSignups: families.length,
      approvedFamilies: families.filter((f) => f.approvalStatus === 'approved').length,
      pendingApprovalCount: families.filter((f) => f.activitySegment === 'pending').length,
      rejectedCount: families.filter((f) => f.activitySegment === 'rejected').length,
      active7dCount: families.filter((f) => f.activitySegment === 'active').length,
      coolingCount: families.filter((f) => f.activitySegment === 'cooling').length,
      notUsingCount: families.filter((f) => f.activitySegment === 'not_using').length,
      neverStartedCount: families.filter(
        (f) => f.activitySegment === 'not_using' && f.neverStarted
      ).length,
      signupsLast7d: families.filter(
        (f) => f.createdAt && nowMs - new Date(f.createdAt).getTime() <= 7 * DAY_MS
      ).length,
      signupsLast30d: families.filter(
        (f) => f.createdAt && nowMs - new Date(f.createdAt).getTime() <= 30 * DAY_MS
      ).length,
    };

    const aiRow = aiUsageRows[0] || { total_calls: 0, cache_hits: 0, total_tokens: 0 };
    const totalAiCalls = Number(aiRow.total_calls || 0);
    const aiCacheHits = Number(aiRow.cache_hits || 0);
    const errRow = errorSummaryRows[0] || { total_open: 0, open_24h: 0 };

    return res.json({
      viewerRole: req.parent.role,
      globalEmailSettings,
      platformConfig,
      moduleDefinitions: MODULE_DEFINITIONS,
      providerStatus: getEmailProviderStatus(),
      stripeStatus: getStripeConfigStatus(),
      engagementStats,
      platformStats: {
        totalFamilies: families.length,
        totalTeachers: families.filter((f) => f.role === 'teacher').length,
        totalStudents: families.reduce((sum, f) => sum + f.studentCount, 0),
        optedInFamilies: families.filter((f) => f.emailPreferences.enabled).length,
        emailsSent30d: Number(emailCountRows[0]?.sent_30d || 0),
        aiTokens30d: Number(aiRow.total_tokens || 0),
        aiCacheHitRatePct: totalAiCalls > 0 ? Math.round((aiCacheHits / totalAiCalls) * 100) : 0,
        openErrors24h: Number(errRow.open_24h || 0),
        totalOpenErrors: Number(errRow.total_open || 0),
      },
      families,
      recentLogs: logRows.map((l) => ({
        id: l.id,
        parentId: l.parent_id,
        parentName: l.parent_name || `Family #${l.parent_id}`,
        recipientEmails: l.recipient_emails,
        periodDays: Number(l.period_days),
        triggerType: l.trigger_type,
        provider: l.provider,
        status: l.status,
        subject: l.subject,
        errorMessage: l.error_message,
        createdAt: l.created_at,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PUT /api/admin/settings/email
 * Turns global email sending / background scheduler ON or OFF across the entire platform.
 */
router.put('/settings/email', async (req, res, next) => {
  try {
    const updated = await updateGlobalEmailSettings(req.body || {}, req.parent.id);
    return res.json({
      globalEmailSettings: updated,
      providerStatus: getEmailProviderStatus(),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/admin/settings/email-test
 * Sends a quick live connectivity test email to the signed-in admin (or specified email).
 */
router.post('/settings/email-test', async (req, res, next) => {
  try {
    const targetEmail = String(req.body?.to || req.parent?.email || '').trim().toLowerCase();
    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      return res.status(400).json({ error: 'Valid recipient email is required.' });
    }
    const providerStatus = getEmailProviderStatus();
    const sentAt = new Date().toISOString();
    const emailContent = renderAdminTestEmail({
      provider: providerStatus.provider,
      fromAddress: providerStatus.fromAddress,
      replyTo: providerStatus.replyTo,
      sentAt,
    });
    const result = await sendEmail({
      to: [targetEmail],
      ...emailContent,
    });

    return res.json({
      ...result,
      to: targetEmail,
      providerStatus,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PUT /api/admin/families/:parentId/email
 * Enables/disables or updates email preferences for a specific family.
 */
router.put('/families/:parentId/email', async (req, res, next) => {
  try {
    const targetParentId = Number(req.params.parentId);
    if (!Number.isInteger(targetParentId) || targetParentId <= 0) {
      return res.status(400).json({ error: 'Invalid parentId.' });
    }
    const data = await saveParentEmailPreferences(targetParentId, req.body || {});
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/admin/families/:parentId/email-preview
 * Builds live HTML preview of a family's progress update email (0 tokens).
 */
router.post('/families/:parentId/email-preview', async (req, res, next) => {
  try {
    const targetParentId = Number(req.params.parentId);
    if (!Number.isInteger(targetParentId) || targetParentId <= 0) {
      return res.status(400).json({ error: 'Invalid parentId.' });
    }
    const periodDays = Number(req.body?.periodDays || 7);
    const preview = await generateParentEmailPreview({
      parentId: targetParentId,
      periodDays,
    });
    return res.json(preview);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/admin/families/:parentId/email-send
 * Sends an immediate progress email to a specific family (respects global email kill switch).
 */
router.post('/families/:parentId/email-send', async (req, res, next) => {
  try {
    const targetParentId = Number(req.params.parentId);
    if (!Number.isInteger(targetParentId) || targetParentId <= 0) {
      return res.status(400).json({ error: 'Invalid parentId.' });
    }
    const periodDays = Number(req.body?.periodDays || 7);
    const recipientEmails = req.body?.recipientEmails || null;
    const result = await sendParentProgressEmail({
      parentId: targetParentId,
      periodDays,
      recipientEmails,
      triggerType: 'manual',
    });
    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/admin/teachers
 * Admin/Owner endpoint to directly create a pre-approved, pre-verified Teacher account.
 */
router.post('/teachers', async (req, res, next) => {
  try {
    await ensureAuthHygieneSchema();
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const pinCode = String(req.body?.pinCode || '1234').trim();
    const classroomName = String(req.body?.classroomName || '').trim().slice(0, 120) || null;
    const compedAccess = req.body?.compedAccess !== undefined ? Boolean(req.body.compedAccess) : true;
    const islamicStudiesEnabled = Boolean(req.body?.islamicStudiesEnabled);

    if (!name || name.length > 120) {
      return res.status(400).json({ error: 'Please enter the teacher’s name (1 to 120 characters).' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid teacher email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Temporary password must be at least 6 characters long.' });
    }
    if (!/^\d{4}$/.test(pinCode)) {
      return res.status(400).json({ error: 'Teacher PIN must be exactly 4 digits.' });
    }

    const [existing] = await pool.query('SELECT id FROM parents WHERE email = ? LIMIT 1', [email]);
    if (existing.length > 0) {
      return res.status(409).json({
        error: 'An account with this email already exists. You can change its role to Teacher in the accounts list.',
      });
    }

    const [result] = await pool.query(
      `INSERT INTO parents (
         email, name, password_hash, pin_code, role, classroom_name,
         approval_status, approved_at, approved_by, email_verified,
         islamic_studies_enabled, coppa_consent_at, coppa_consent_version
       ) VALUES (?, ?, ?, ?, 'teacher', ?, 'approved', NOW(), ?, TRUE, ?, NOW(), 'admin-created-2026')`,
      [
        email,
        name,
        hashSecret(password),
        hashSecret(pinCode),
        classroomName,
        req.parent.id,
        islamicStudiesEnabled ? 1 : 0,
      ]
    );
    const teacherId = result.insertId;
    invalidateParentAccessCache(teacherId);

    if (compedAccess) {
      await setFamilyCompedAccess(teacherId, true).catch(() => {});
    }

    return res.status(201).json({
      teacher: {
        parentId: teacherId,
        name,
        email,
        role: 'teacher',
        classroomName,
        approvalStatus: 'approved',
        compedAccess,
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/admin/users/:parentId/role
 * Updates an account's role ('parent', 'teacher', or 'admin').
 * Only Owner may grant or revoke 'admin'; Admin and Owner may toggle 'parent' <-> 'teacher'.
 */
router.patch('/users/:parentId/role', async (req, res, next) => {
  try {
    await ensureParentRoleColumn();
    const targetParentId = Number(req.params.parentId);
    const nextRole = String(req.body?.role || '').trim().toLowerCase();

    if (!Number.isInteger(targetParentId) || targetParentId <= 0) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }
    if (!['parent', 'teacher', 'admin'].includes(nextRole)) {
      return res.status(400).json({ error: 'Role must be "parent", "teacher", or "admin".' });
    }
    if (targetParentId === req.parent.id) {
      return res.status(400).json({ error: 'You cannot change your own role.' });
    }

    const [rows] = await pool.query(
      'SELECT id, email, role FROM parents WHERE id = ? LIMIT 1',
      [targetParentId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    const currentRole = resolveEffectiveRole(rows[0]);
    if (currentRole === 'owner') {
      return res.status(400).json({ error: 'Cannot modify another Owner account.' });
    }
    if ((nextRole === 'admin' || currentRole === 'admin') && req.parent.role !== 'owner') {
      return res.status(403).json({
        error: 'Only the app Owner can grant or revoke Administrator roles.',
        code: 'OWNER_REQUIRED',
      });
    }

    await pool.query('UPDATE parents SET role = ? WHERE id = ?', [nextRole, targetParentId]);
    invalidateParentAccessCache(targetParentId);
    return res.json({ parentId: targetParentId, role: nextRole });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/admin/families/:parentId/approval
 * Approves, rejects, or returns a family account to pending review.
 */
router.patch('/families/:parentId/approval', async (req, res, next) => {
  try {
    await ensureParentApprovalColumns();
    const targetParentId = Number(req.params.parentId);
    const nextStatus = String(req.body?.status || '').trim().toLowerCase();
    const reason = String(req.body?.reason || '').trim().slice(0, 255) || null;

    if (!Number.isInteger(targetParentId) || targetParentId <= 0) {
      return res.status(400).json({ error: 'Invalid family ID.' });
    }
    if (!['approved', 'rejected', 'pending'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Status must be "approved", "rejected", or "pending".' });
    }

    const [rows] = await pool.query(
      'SELECT id, name, email, role, approval_status FROM parents WHERE id = ? LIMIT 1',
      [targetParentId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    const targetRole = resolveEffectiveRole(rows[0]);
    if (targetRole === 'owner' || targetRole === 'admin') {
      return res.status(400).json({ error: 'Owner and Admin accounts are always approved.' });
    }

    const wasApproved = rows[0].approval_status === 'approved';
    await pool.query(
      `UPDATE parents
       SET approval_status = ?,
           approved_at = CASE WHEN ? = 'approved' THEN NOW() ELSE approved_at END,
           approved_by = CASE WHEN ? = 'approved' THEN ? ELSE approved_by END,
           rejection_reason = CASE WHEN ? = 'rejected' THEN ? ELSE NULL END
       WHERE id = ?`,
      [nextStatus, nextStatus, nextStatus, req.parent.id, nextStatus, reason, targetParentId]
    );
    invalidateParentAccessCache(targetParentId);

    if (nextStatus === 'approved' && !wasApproved) {
      sendAccountApprovedEmail(rows[0]).catch(() => {});
    }

    return res.json({
      parentId: targetParentId,
      approvalStatus: nextStatus,
      rejectionReason: nextStatus === 'rejected' ? reason : null,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/admin/families/:parentId
 * Owner-only permanent deletion of spam or unwanted family accounts.
 */
router.delete('/families/:parentId', requireOwner, async (req, res, next) => {
  try {
    const targetParentId = Number(req.params.parentId);
    if (!Number.isInteger(targetParentId) || targetParentId <= 0) {
      return res.status(400).json({ error: 'Invalid family ID.' });
    }
    if (targetParentId === req.parent.id) {
      return res.status(400).json({ error: 'You cannot delete your own Owner account from here.' });
    }

    const [rows] = await pool.query(
      'SELECT id, email, role FROM parents WHERE id = ? LIMIT 1',
      [targetParentId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    if (resolveEffectiveRole(rows[0]) === 'owner') {
      return res.status(400).json({ error: 'Cannot delete an Owner account.' });
    }

    await pool.query('DELETE FROM parents WHERE id = ?', [targetParentId]);
    invalidateParentAccessCache(targetParentId);
    return res.json({ deleted: true, parentId: targetParentId });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/admin/config
 * Reads live platform feature toggles, payment switches, and module Free/Paid settings.
 */
router.get('/config', async (_req, res, next) => {
  try {
    const platformConfig = await getPlatformConfig({ bypassCache: true });
    return res.json({
      platformConfig,
      moduleDefinitions: MODULE_DEFINITIONS,
      stripeStatus: getStripeConfigStatus(),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PUT /api/admin/config
 * Updates payments toggle, paywall enforcement, trial days, and per-module enabled/free/paid flags.
 */
router.put('/config', async (req, res, next) => {
  try {
    const platformConfig = await updatePlatformConfig(req.body || {}, req.parent.id);
    return res.json({
      platformConfig,
      moduleDefinitions: MODULE_DEFINITIONS,
      stripeStatus: getStripeConfigStatus(),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/admin/errors
 * Lists persisted backend & frontend error logs with filtering and search.
 */
router.get('/errors', async (req, res, next) => {
  try {
    const result = await listAppErrors({
      severity: String(req.query.severity || ''),
      source: String(req.query.source || ''),
      resolved: String(req.query.resolved || ''),
      search: String(req.query.search || ''),
      limit: req.query.limit ? Number(req.query.limit) : 50,
      offset: req.query.offset ? Number(req.query.offset) : 0,
    });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/admin/errors/:id/resolve
 * Marks a specific error log as resolved or re-opened.
 */
router.patch('/errors/:id/resolve', async (req, res, next) => {
  try {
    const resolved = req.body?.resolved !== undefined ? Boolean(req.body.resolved) : true;
    const updated = await setAppErrorResolved(req.params.id, resolved, req.parent.id);
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/admin/errors
 * Owner-only cleanup of resolved (or all) error logs.
 */
router.delete('/errors', requireOwner, async (req, res, next) => {
  try {
    const mode = req.query.mode === 'all' ? 'all' : 'resolved';
    const result = await clearAppErrors(mode);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/admin/families/:parentId/islamic-access
 * Enables or hides the optional Islamic Studies module for an individual family.
 */
router.patch('/families/:parentId/islamic-access', async (req, res, next) => {
  try {
    await ensureAuthHygieneSchema();
    const targetParentId = Number(req.params.parentId);
    if (!Number.isInteger(targetParentId) || targetParentId <= 0) {
      return res.status(400).json({ error: 'Invalid family ID.' });
    }
    const enabled = Boolean(req.body?.enabled);
    await pool.query('UPDATE parents SET islamic_studies_enabled = ? WHERE id = ?', [
      enabled ? 1 : 0,
      targetParentId,
    ]);
    return res.json({
      parentId: targetParentId,
      islamicStudiesEnabled: enabled,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/admin/families/:parentId/subscription
 * Grants or revokes free comped Family Pro access for an individual family (bypassing /subscribe).
 */
router.patch('/families/:parentId/subscription', async (req, res, next) => {
  try {
    const targetParentId = Number(req.params.parentId);
    if (!Number.isInteger(targetParentId) || targetParentId <= 0) {
      return res.status(400).json({ error: 'Invalid family ID.' });
    }
    const comped = Boolean(req.body?.comped);
    const subscription = await setFamilyCompedAccess(targetParentId, comped);
    return res.json({
      parentId: targetParentId,
      comped,
      subscription: {
        planTier: subscription.planTier,
        status: subscription.status,
        trialEndsAt: subscription.trialEndsAt,
        hasStripeSubscription: Boolean(subscription.hasStripeSubscription),
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/admin/promo-codes
 * Lists Stripe promotion / discount codes (e.g. 100% off VIP invite codes, 50% off promos).
 */
router.get('/promo-codes', async (_req, res, next) => {
  try {
    const status = getStripeConfigStatus();
    if (!status.configured) {
      return res.json({ stripeConfigured: false, promoCodes: [] });
    }
    const promoCodes = await listStripePromoCodes();
    return res.json({ stripeConfigured: true, promoCodes });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/admin/promo-codes
 * Creates a Stripe coupon + shareable promotion code (including 100% off forever VIP codes).
 */
router.post('/promo-codes', async (req, res, next) => {
  try {
    const promo = await createStripePromoCode({
      code: req.body?.code,
      percentOff: req.body?.percentOff,
      duration: req.body?.duration,
      durationInMonths: req.body?.durationInMonths,
      maxRedemptions: req.body?.maxRedemptions,
      expiresInDays: req.body?.expiresInDays,
    });
    return res.status(201).json({ promoCode: promo });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/admin/promo-codes/:id
 * Deactivates a Stripe promotion code so it can no longer be redeemed.
 */
router.delete('/promo-codes/:id', async (req, res, next) => {
  try {
    const promo = await deactivateStripePromoCode(req.params.id);
    return res.json({ promoCode: promo });
  } catch (err) {
    return next(err);
  }
});

export default router;
