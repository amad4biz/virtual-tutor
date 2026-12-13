import pool from '../config/mysql.js';
import { getEmailProviderStatus, parseRecipientEmails, sendEmail } from './emailSender.js';
import {
  buildParentProgressReport,
  renderParentProgressEmail,
  signUnsubscribeToken,
} from './parentReportBuilder.js';

let tablesEnsured = false;
let schedulerHandle = null;

/**
 * Idempotently ensures the email preference & delivery log tables exist
 * even if the user hasn't re-run `npm run db:init` yet.
 */
export async function ensureEmailTables() {
  if (tablesEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS parent_email_preferences (
      parent_id INT UNSIGNED NOT NULL,
      enabled BOOLEAN NOT NULL DEFAULT FALSE,
      frequency ENUM('off', 'daily', 'weekly') NOT NULL DEFAULT 'weekly',
      day_of_week TINYINT UNSIGNED NOT NULL DEFAULT 0,
      send_hour TINYINT UNSIGNED NOT NULL DEFAULT 18,
      timezone VARCHAR(64) NOT NULL DEFAULT 'America/New_York',
      recipient_emails VARCHAR(255) NULL,
      send_when_inactive BOOLEAN NOT NULL DEFAULT FALSE,
      last_sent_at TIMESTAMP NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (parent_id),
      KEY idx_email_pref_enabled_freq (enabled, frequency),
      CONSTRAINT fk_email_pref_parent FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS email_delivery_logs (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      parent_id INT UNSIGNED NOT NULL,
      recipient_emails VARCHAR(255) NOT NULL,
      period_days SMALLINT UNSIGNED NOT NULL DEFAULT 7,
      trigger_type ENUM('manual', 'scheduled') NOT NULL DEFAULT 'manual',
      provider VARCHAR(32) NOT NULL DEFAULT 'preview',
      status ENUM('sent', 'preview', 'failed') NOT NULL DEFAULT 'preview',
      subject VARCHAR(255) NULL,
      error_message TEXT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_email_logs_parent_created (parent_id, created_at),
      CONSTRAINT fk_email_logs_parent FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_settings (
      setting_key VARCHAR(64) NOT NULL,
      setting_value VARCHAR(255) NOT NULL DEFAULT '',
      updated_by INT UNSIGNED NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (setting_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  tablesEnsured = true;
}

/**
 * Reads global Owner/Admin email sending controls from app_settings.
 * Default: emailSendingEnabled = false until an Owner/Admin explicitly enables it.
 */
export async function getGlobalEmailSettings() {
  await ensureEmailTables();
  const [rows] = await pool.query(
    `SELECT setting_key, setting_value, updated_at
     FROM app_settings
     WHERE setting_key IN ('email_sending_enabled', 'email_scheduler_enabled', 'email_max_manual_per_day')`
  );
  const map = new Map(rows.map((r) => [r.setting_key, r.setting_value]));
  const updatedAt =
    rows.reduce((latest, r) => {
      if (!r.updated_at) return latest;
      return !latest || new Date(r.updated_at) > new Date(latest) ? r.updated_at : latest;
    }, null) || null;

  const rawEnabled = map.get('email_sending_enabled');
  const rawScheduler = map.get('email_scheduler_enabled');
  const rawCap = map.get('email_max_manual_per_day');

  return {
    emailSendingEnabled: rawEnabled === 'true',
    emailSchedulerEnabled: rawScheduler === undefined ? true : rawScheduler === 'true',
    maxManualPerDay: Math.max(
      1,
      Math.min(50, Number(rawCap || process.env.MAX_MANUAL_EMAILS_PER_DAY || 5))
    ),
    updatedAt,
  };
}

export async function updateGlobalEmailSettings(input = {}, updatedBy = null) {
  await ensureEmailTables();
  const current = await getGlobalEmailSettings();

  const nextEnabled =
    input.emailSendingEnabled !== undefined
      ? Boolean(input.emailSendingEnabled)
      : current.emailSendingEnabled;
  const nextScheduler =
    input.emailSchedulerEnabled !== undefined
      ? Boolean(input.emailSchedulerEnabled)
      : current.emailSchedulerEnabled;
  const nextCap =
    input.maxManualPerDay !== undefined
      ? Math.max(1, Math.min(50, Math.round(Number(input.maxManualPerDay) || 5)))
      : current.maxManualPerDay;

  const entries = [
    ['email_sending_enabled', nextEnabled ? 'true' : 'false'],
    ['email_scheduler_enabled', nextScheduler ? 'true' : 'false'],
    ['email_max_manual_per_day', String(nextCap)],
  ];

  for (const [k, v] of entries) {
    await pool.query(
      `INSERT INTO app_settings (setting_key, setting_value, updated_by)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
         setting_value = VALUES(setting_value),
         updated_by = VALUES(updated_by)`,
      [k, v, updatedBy ? Number(updatedBy) : null]
    );
  }

  return getGlobalEmailSettings();
}

export async function getParentEmailPreferences(parentId) {
  await ensureEmailTables();
  const [[parentRow]] = await pool.query(
    'SELECT id, email, name FROM parents WHERE id = ? LIMIT 1',
    [parentId]
  );
  const [[prefRow]] = await pool.query(
    'SELECT * FROM parent_email_preferences WHERE parent_id = ? LIMIT 1',
    [parentId]
  );
  const [recentLogs] = await pool.query(
    `SELECT id, recipient_emails, period_days, trigger_type, provider, status, subject, error_message, created_at
     FROM email_delivery_logs
     WHERE parent_id = ?
     ORDER BY created_at DESC
     LIMIT 8`,
    [parentId]
  );

  const globalSettings = await getGlobalEmailSettings();
  const defaultEmail = parentRow?.email || '';
  return {
    globalEmailEnabled: globalSettings.emailSendingEnabled,
    preferences: {
      enabled: Boolean(prefRow?.enabled),
      frequency: prefRow?.frequency || 'weekly',
      dayOfWeek: Number(prefRow?.day_of_week ?? 0),
      sendHour: Number(prefRow?.send_hour ?? 18),
      timezone: prefRow?.timezone || 'America/New_York',
      recipientEmails: prefRow?.recipient_emails || defaultEmail,
      sendWhenInactive: Boolean(prefRow?.send_when_inactive),
      lastSentAt: prefRow?.last_sent_at || null,
    },
    providerStatus: getEmailProviderStatus(),
    recentLogs: recentLogs.map((l) => ({
      id: l.id,
      recipientEmails: l.recipient_emails,
      periodDays: Number(l.period_days),
      triggerType: l.trigger_type,
      provider: l.provider,
      status: l.status,
      subject: l.subject,
      errorMessage: l.error_message,
      createdAt: l.created_at,
    })),
  };
}

export async function saveParentEmailPreferences(parentId, input = {}) {
  await ensureEmailTables();

  const [[parentRow]] = await pool.query('SELECT email FROM parents WHERE id = ? LIMIT 1', [parentId]);
  const fallbackEmail = parentRow?.email || '';

  const frequency = ['off', 'daily', 'weekly'].includes(input.frequency) ? input.frequency : 'weekly';
  const enabled = frequency !== 'off' && Boolean(input.enabled ?? true);
  const dayOfWeek = Math.max(0, Math.min(6, Number(input.dayOfWeek ?? 0)));
  const sendHour = Math.max(0, Math.min(23, Number(input.sendHour ?? 18)));
  const timezone = String(input.timezone || 'America/New_York').trim().slice(0, 64) || 'America/New_York';
  const sendWhenInactive = Boolean(input.sendWhenInactive);

  const parsedRecipients = parseRecipientEmails(input.recipientEmails, fallbackEmail);
  if (enabled && parsedRecipients.length === 0) {
    const err = new Error('Please enter at least one valid email address for parent updates.');
    err.statusCode = 400;
    throw err;
  }
  const recipientCsv = (parsedRecipients.length > 0 ? parsedRecipients : [fallbackEmail])
    .filter(Boolean)
    .join(', ')
    .slice(0, 255);

  await pool.query(
    `INSERT INTO parent_email_preferences (
       parent_id, enabled, frequency, day_of_week, send_hour,
       timezone, recipient_emails, send_when_inactive
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       enabled = VALUES(enabled),
       frequency = VALUES(frequency),
       day_of_week = VALUES(day_of_week),
       send_hour = VALUES(send_hour),
       timezone = VALUES(timezone),
       recipient_emails = VALUES(recipient_emails),
       send_when_inactive = VALUES(send_when_inactive)`,
    [
      parentId,
      enabled ? 1 : 0,
      enabled ? frequency : 'off',
      dayOfWeek,
      sendHour,
      timezone,
      recipientCsv,
      sendWhenInactive ? 1 : 0,
    ]
  );

  return getParentEmailPreferences(parentId);
}

function buildPublicUrls(parentId) {
  const appBase = String(process.env.APP_PUBLIC_URL || 'http://localhost:4200').replace(/\/+$/, '');
  const apiBase = String(process.env.API_PUBLIC_URL || appBase).replace(/\/+$/, '');
  const unsubToken = signUnsubscribeToken(parentId);
  return {
    dashboardUrl: `${appBase}/parents`,
    unsubscribeUrl: `${apiBase}/api/dashboard/email-unsubscribe?token=${encodeURIComponent(unsubToken)}`,
  };
}

export async function generateParentEmailPreview({
  parentId,
  studentId = null,
  periodDays = 7,
}) {
  const report = await buildParentProgressReport({ parentId, studentId, periodDays });
  const urls = buildPublicUrls(parentId);
  const rendered = renderParentProgressEmail(report, {
    ...urls,
    unsubscribeUrl: '#unsubscribe-preview',
  });
  return {
    ...rendered,
    report,
    providerStatus: getEmailProviderStatus(),
  };
}

export async function sendParentProgressEmail({
  parentId,
  studentId = null,
  periodDays = 7,
  recipientEmails = null,
  triggerType = 'manual',
}) {
  await ensureEmailTables();

  const globalSettings = await getGlobalEmailSettings();
  if (!globalSettings.emailSendingEnabled) {
    const err = new Error(
      'Email sending is currently turned OFF by the administrator. An Owner or Admin can turn it ON in the Admin Console.'
    );
    err.statusCode = 403;
    err.code = 'EMAIL_SENDING_DISABLED';
    throw err;
  }

  if (triggerType === 'manual') {
    const maxManualPerDay = globalSettings.maxManualPerDay;
    const [[row]] = await pool.query(
      `SELECT COUNT(*) AS cnt
       FROM email_delivery_logs
       WHERE parent_id = ? AND trigger_type = 'manual' AND created_at >= CURDATE()`,
      [parentId]
    );
    if (Number(row?.cnt || 0) >= maxManualPerDay) {
      const err = new Error(
        `You have already sent ${maxManualPerDay} manual progress emails today. Use "Preview Email" anytime, or try sending again tomorrow.`
      );
      err.statusCode = 429;
      throw err;
    }
  }

  const { preferences } = await getParentEmailPreferences(parentId);
  const report = await buildParentProgressReport({ parentId, studentId, periodDays });
  const recipients = parseRecipientEmails(
    recipientEmails || preferences.recipientEmails,
    report.parent.email
  );
  if (recipients.length === 0) {
    const err = new Error('Please enter a valid recipient email address before sending.');
    err.statusCode = 400;
    throw err;
  }

  const urls = buildPublicUrls(parentId);
  const rendered = renderParentProgressEmail(report, urls);

  try {
    const result = await sendEmail({
      to: recipients,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });

    await pool.query(
      `INSERT INTO email_delivery_logs (
         parent_id, recipient_emails, period_days, trigger_type, provider, status, subject
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        parentId,
        recipients.join(', ').slice(0, 255),
        report.periodDays,
        triggerType,
        result.provider,
        result.status,
        rendered.subject.slice(0, 255),
      ]
    );

    if (triggerType === 'scheduled' || result.status === 'sent') {
      await pool.query(
        `UPDATE parent_email_preferences SET last_sent_at = NOW() WHERE parent_id = ?`,
        [parentId]
      );
    }

    return {
      ...result,
      subject: rendered.subject,
      periodDays: report.periodDays,
      html: rendered.html,
    };
  } catch (err) {
    await pool
      .query(
        `INSERT INTO email_delivery_logs (
           parent_id, recipient_emails, period_days, trigger_type, provider, status, subject, error_message
         ) VALUES (?, ?, ?, ?, ?, 'failed', ?, ?)`,
        [
          parentId,
          recipients.join(', ').slice(0, 255),
          report.periodDays,
          triggerType,
          getEmailProviderStatus().provider,
          rendered.subject.slice(0, 255),
          String(err.message || err).slice(0, 500),
        ]
      )
      .catch(() => {});
    throw err;
  }
}

function getLocalClockParts(date, timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const wdMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const weekday = wdMap[parts.find((p) => p.type === 'weekday')?.value] ?? date.getDay();
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? date.getHours());
    return { weekday, hour };
  } catch {
    return { weekday: date.getDay(), hour: date.getHours() };
  }
}

async function runScheduledEmailTick() {
  try {
    const globalSettings = await getGlobalEmailSettings();
    if (!globalSettings.emailSendingEnabled || !globalSettings.emailSchedulerEnabled) {
      return;
    }

    const providerStatus = getEmailProviderStatus();
    if (!providerStatus.configured) {
      // Don't run background sends in preview mode without a configured email provider
      return;
    }

    await ensureEmailTables();
    const [rows] = await pool.query(
      `SELECT parent_id, frequency, day_of_week, send_hour, timezone,
              recipient_emails, send_when_inactive, last_sent_at
       FROM parent_email_preferences
       WHERE enabled = TRUE AND frequency IN ('daily', 'weekly')`
    );

    const now = new Date();
    for (const pref of rows) {
      const { weekday, hour } = getLocalClockParts(now, pref.timezone || 'America/New_York');
      if (hour !== Number(pref.send_hour)) continue;
      if (pref.frequency === 'weekly' && weekday !== Number(pref.day_of_week)) continue;

      const lastSentMs = pref.last_sent_at ? new Date(pref.last_sent_at).getTime() : 0;
      const minCooldownMs = pref.frequency === 'daily' ? 20 * 3600 * 1000 : 6 * 24 * 3600 * 1000;
      if (lastSentMs > 0 && Date.now() - lastSentMs < minCooldownMs) {
        continue;
      }

      const periodDays = pref.frequency === 'daily' ? 1 : 7;
      if (!pref.send_when_inactive) {
        const probe = await buildParentProgressReport({
          parentId: pref.parent_id,
          periodDays,
        });
        if (!probe.anyActivity) continue;
      }

      await sendParentProgressEmail({
        parentId: pref.parent_id,
        periodDays,
        recipientEmails: pref.recipient_emails,
        triggerType: 'scheduled',
      }).catch((err) => {
        console.warn(`⚠️  [EmailScheduler] Failed for parent #${pref.parent_id}:`, err.message);
      });
    }
  } catch {
    // Non-fatal if DB is temporarily offline
  }
}

/**
 * Starts the lightweight 15-minute parent digest scheduler (zero Redis required).
 */
export function startEmailScheduler() {
  if (String(process.env.ENABLE_EMAIL_SCHEDULER || 'true').toLowerCase() === 'false') {
    return;
  }
  if (schedulerHandle) return;
  schedulerHandle = setInterval(runScheduledEmailTick, 15 * 60 * 1000);
  if (typeof schedulerHandle.unref === 'function') {
    schedulerHandle.unref();
  }
}
