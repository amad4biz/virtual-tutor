import express from 'express';
import pool from '../config/mysql.js';
import {
  ensureParentRoleColumn,
  requireOwner,
  resolveEffectiveRole,
} from '../middleware/auth.js';
import {
  ensureEmailTables,
  generateParentEmailPreview,
  getGlobalEmailSettings,
  saveParentEmailPreferences,
  sendParentProgressEmail,
  updateGlobalEmailSettings,
} from '../services/emailScheduler.js';
import { getEmailProviderStatus } from '../services/emailSender.js';

const router = express.Router();

/**
 * GET /api/admin/overview
 * Owner/Admin dashboard: global email kill switch, provider status, all families, and delivery logs.
 */
router.get('/overview', async (req, res, next) => {
  try {
    await ensureParentRoleColumn();
    await ensureEmailTables();

    const [
      globalEmailSettings,
      [familyRows],
      [logRows],
      [emailCountRows],
      [aiUsageRows],
    ] = await Promise.all([
      getGlobalEmailSettings(),
      pool.query(
        `SELECT p.id, p.name, p.email, p.role, p.created_at,
                COUNT(DISTINCT s.id) AS student_count,
                GROUP_CONCAT(DISTINCT s.name ORDER BY s.id SEPARATOR ', ') AS student_names,
                ep.enabled AS email_enabled,
                ep.frequency AS email_frequency,
                ep.day_of_week AS email_day_of_week,
                ep.send_hour AS email_send_hour,
                ep.timezone AS email_timezone,
                ep.recipient_emails AS email_recipients,
                ep.send_when_inactive AS email_send_when_inactive,
                ep.last_sent_at AS email_last_sent_at
         FROM parents p
         LEFT JOIN students s ON s.parent_id = p.id
         LEFT JOIN parent_email_preferences ep ON ep.parent_id = p.id
         GROUP BY p.id
         ORDER BY p.id ASC`
      ),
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
    ]);

    const families = familyRows.map((r) => ({
      parentId: r.id,
      name: r.name,
      email: r.email,
      role: resolveEffectiveRole(r),
      createdAt: r.created_at,
      studentCount: Number(r.student_count || 0),
      studentNames: r.student_names || '',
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
    }));

    const aiRow = aiUsageRows[0] || { total_calls: 0, cache_hits: 0, total_tokens: 0 };
    const totalAiCalls = Number(aiRow.total_calls || 0);
    const aiCacheHits = Number(aiRow.cache_hits || 0);

    return res.json({
      viewerRole: req.parent.role,
      globalEmailSettings,
      providerStatus: getEmailProviderStatus(),
      platformStats: {
        totalFamilies: families.length,
        totalStudents: families.reduce((sum, f) => sum + f.studentCount, 0),
        optedInFamilies: families.filter((f) => f.emailPreferences.enabled).length,
        emailsSent30d: Number(emailCountRows[0]?.sent_30d || 0),
        aiTokens30d: Number(aiRow.total_tokens || 0),
        aiCacheHitRatePct: totalAiCalls > 0 ? Math.round((aiCacheHits / totalAiCalls) * 100) : 0,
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
 * PATCH /api/admin/users/:parentId/role
 * Owner-only endpoint to grant or revoke 'admin' access for another account.
 */
router.patch('/users/:parentId/role', requireOwner, async (req, res, next) => {
  try {
    await ensureParentRoleColumn();
    const targetParentId = Number(req.params.parentId);
    const nextRole = String(req.body?.role || '').trim().toLowerCase();

    if (!Number.isInteger(targetParentId) || targetParentId <= 0) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }
    if (nextRole !== 'parent' && nextRole !== 'admin') {
      return res.status(400).json({ error: 'Role must be either "parent" or "admin".' });
    }
    if (targetParentId === req.parent.id) {
      return res.status(400).json({ error: 'You cannot change your own Owner role.' });
    }

    const [rows] = await pool.query(
      'SELECT id, email, role FROM parents WHERE id = ? LIMIT 1',
      [targetParentId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    if (resolveEffectiveRole(rows[0]) === 'owner') {
      return res.status(400).json({ error: 'Cannot modify another Owner account.' });
    }

    await pool.query('UPDATE parents SET role = ? WHERE id = ?', [nextRole, targetParentId]);
    return res.json({ parentId: targetParentId, role: nextRole });
  } catch (err) {
    return next(err);
  }
});

export default router;
