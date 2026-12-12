import pool from '../config/mysql.js';

const MAX_STORED_ERRORS = 2000;
const VALID_SEVERITIES = new Set(['error', 'warn', 'fatal']);
const VALID_SOURCES = new Set(['api', 'frontend', 'ai', 'billing', 'email', 'db']);

let errorTableEnsured = false;
let writesSincePrune = 0;

/**
 * Scrubs Bearer tokens, API keys, passwords, and PINs before persisting any log text.
 */
export function redactSensitiveText(input, maxLength = 2000) {
  if (input === null || input === undefined) return '';
  let text = String(input);
  text = text
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/\b(sk_(?:live|test)_[A-Za-z0-9]+|sk_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]+|re_[A-Za-z0-9_]+|AQ\.[A-Za-z0-9._-]+)\b/g, '[REDACTED_KEY]')
    .replace(/("(?:password|pinCode|pin_code|token|secret|authorization|apiKey|api_key)"\s*:\s*")[^"]*(")/gi, '$1[REDACTED]$2')
    .replace(/((?:password|token|secret|api_key|apikey)=)[^&\s]+/gi, '$1[REDACTED]');
  return text.slice(0, maxLength);
}

export async function ensureErrorLogsTable() {
  if (errorTableEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_error_logs (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      severity ENUM('warn', 'error', 'fatal') NOT NULL DEFAULT 'error',
      source ENUM('api', 'frontend', 'ai', 'billing', 'email', 'db') NOT NULL DEFAULT 'api',
      status_code SMALLINT UNSIGNED NULL,
      method VARCHAR(12) NULL,
      path VARCHAR(255) NULL,
      error_code VARCHAR(64) NULL,
      message VARCHAR(500) NOT NULL,
      stack_preview TEXT NULL,
      parent_id INT UNSIGNED NULL,
      user_agent VARCHAR(255) NULL,
      resolved BOOLEAN NOT NULL DEFAULT FALSE,
      resolved_by INT UNSIGNED NULL,
      resolved_at TIMESTAMP NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_err_created (created_at),
      KEY idx_err_resolved_created (resolved, created_at),
      KEY idx_err_source_severity (source, severity)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  errorTableEnsured = true;
}

export function inferErrorSource(pathStr = '', message = '') {
  const p = String(pathStr || '').toLowerCase();
  const m = String(message || '').toLowerCase();
  if (p.includes('/billing') || m.includes('stripe')) return 'billing';
  if (p.includes('/email') || m.includes('resend') || m.includes('smtp')) return 'email';
  if (
    p.includes('/homework/analyze') ||
    p.includes('/reading/evaluate') ||
    p.includes('/reading/generate-story') ||
    p.includes('/tutor/explain-before') ||
    p.includes('/tts/') ||
    m.includes('gemini') ||
    m.includes('elevenlabs')
  ) {
    return 'ai';
  }
  if (m.includes('mysql') || m.includes('er_') || m.includes('econnrefused') || m.includes('deadlock')) {
    return 'db';
  }
  return 'api';
}

/**
 * Safely persists an application error to MySQL. Never throws to callers.
 */
export async function logAppError({
  severity = 'error',
  source = 'api',
  statusCode = null,
  method = null,
  path = null,
  errorCode = null,
  message = 'Unknown error',
  stack = null,
  parentId = null,
  userAgent = null,
} = {}) {
  try {
    await ensureErrorLogsTable();
    const safeSeverity = VALID_SEVERITIES.has(severity) ? severity : 'error';
    const safeSource = VALID_SOURCES.has(source) ? source : 'api';
    const safeStatus = Number.isInteger(Number(statusCode)) && Number(statusCode) > 0 ? Number(statusCode) : null;
    const safeMethod = method ? String(method).toUpperCase().slice(0, 12) : null;
    const safePath = path ? redactSensitiveText(path, 255) : null;
    const safeCode = errorCode ? String(errorCode).slice(0, 64) : null;
    const safeMessage = redactSensitiveText(message || 'Unknown error', 500) || 'Unknown error';
    const safeStack = stack ? redactSensitiveText(stack, 3000) : null;
    const safeParentId = Number.isInteger(Number(parentId)) && Number(parentId) > 0 ? Number(parentId) : null;
    const safeUa = userAgent ? String(userAgent).slice(0, 255) : null;

    await pool.query(
      `INSERT INTO app_error_logs (
         severity, source, status_code, method, path, error_code,
         message, stack_preview, parent_id, user_agent
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        safeSeverity,
        safeSource,
        safeStatus,
        safeMethod,
        safePath,
        safeCode,
        safeMessage,
        safeStack,
        safeParentId,
        safeUa,
      ]
    );

    writesSincePrune += 1;
    if (writesSincePrune >= 50) {
      writesSincePrune = 0;
      await pool
        .query(
          `DELETE FROM app_error_logs
           WHERE id NOT IN (
             SELECT id FROM (
               SELECT id FROM app_error_logs ORDER BY id DESC LIMIT ?
             ) AS keep_rows
           )`,
          [MAX_STORED_ERRORS]
        )
        .catch(() => {});
    }
  } catch (err) {
    // Never crash request handling if error logging itself fails
    console.error('[ErrorLogger] Could not persist error log:', err?.message || err);
  }
}

export async function listAppErrors({
  severity = '',
  source = '',
  resolved = '',
  search = '',
  limit = 50,
  offset = 0,
} = {}) {
  await ensureErrorLogsTable();

  const where = [];
  const params = [];

  if (severity && VALID_SEVERITIES.has(severity)) {
    where.push('e.severity = ?');
    params.push(severity);
  }
  if (source && VALID_SOURCES.has(source)) {
    where.push('e.source = ?');
    params.push(source);
  }
  if (resolved === 'true' || resolved === true) {
    where.push('e.resolved = TRUE');
  } else if (resolved === 'false' || resolved === false) {
    where.push('e.resolved = FALSE');
  }
  const cleanSearch = String(search || '').trim();
  if (cleanSearch) {
    const like = `%${cleanSearch}%`;
    where.push('(e.message LIKE ? OR e.path LIKE ? OR e.error_code LIKE ? OR e.stack_preview LIKE ?)');
    params.push(like, like, like, like);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const safeLimit = Math.max(1, Math.min(200, Number(limit || 50)));
  const safeOffset = Math.max(0, Number(offset || 0));

  const [[rows], [[countRow]], [[summaryRow]]] = await Promise.all([
    pool.query(
      `SELECT e.id, e.severity, e.source, e.status_code, e.method, e.path,
              e.error_code, e.message, e.stack_preview, e.parent_id,
              p.name AS parent_name, p.email AS parent_email,
              e.user_agent, e.resolved, e.resolved_at, e.created_at
       FROM app_error_logs e
       LEFT JOIN parents p ON p.id = e.parent_id
       ${whereSql}
       ORDER BY e.created_at DESC, e.id DESC
       LIMIT ? OFFSET ?`,
      [...params, safeLimit, safeOffset]
    ),
    pool.query(`SELECT COUNT(*) AS total FROM app_error_logs e ${whereSql}`, params),
    pool.query(
      `SELECT
         SUM(CASE WHEN resolved = FALSE THEN 1 ELSE 0 END) AS total_open,
         SUM(CASE WHEN resolved = FALSE AND created_at >= NOW() - INTERVAL 24 HOUR THEN 1 ELSE 0 END) AS open_24h
       FROM app_error_logs`
    ),
  ]);

  return {
    total: Number(countRow?.total || 0),
    totalOpen: Number(summaryRow?.total_open || 0),
    open24h: Number(summaryRow?.open_24h || 0),
    errors: rows.map((r) => ({
      id: Number(r.id),
      severity: r.severity,
      source: r.source,
      statusCode: r.status_code ? Number(r.status_code) : null,
      method: r.method || null,
      path: r.path || null,
      errorCode: r.error_code || null,
      message: r.message,
      stackPreview: r.stack_preview || null,
      parentId: r.parent_id ? Number(r.parent_id) : null,
      parentName: r.parent_name || null,
      parentEmail: r.parent_email || null,
      userAgent: r.user_agent || null,
      resolved: Boolean(r.resolved),
      resolvedAt: r.resolved_at || null,
      createdAt: r.created_at,
    })),
  };
}

export async function setAppErrorResolved(id, resolved, resolvedBy = null) {
  await ensureErrorLogsTable();
  const safeId = Number(id);
  if (!Number.isInteger(safeId) || safeId <= 0) {
    const err = new Error('Invalid error log ID.');
    err.statusCode = 400;
    throw err;
  }
  const flag = Boolean(resolved);
  await pool.query(
    `UPDATE app_error_logs
     SET resolved = ?,
         resolved_by = ?,
         resolved_at = ?
     WHERE id = ?`,
    [flag ? 1 : 0, flag ? resolvedBy || null : null, flag ? new Date() : null, safeId]
  );
  return { id: safeId, resolved: flag };
}

export async function clearAppErrors(mode = 'resolved') {
  await ensureErrorLogsTable();
  if (mode === 'all') {
    const [res] = await pool.query(`DELETE FROM app_error_logs`);
    return { deletedCount: Number(res.affectedRows || 0), mode: 'all' };
  }
  const [res] = await pool.query(`DELETE FROM app_error_logs WHERE resolved = TRUE`);
  return { deletedCount: Number(res.affectedRows || 0), mode: 'resolved' };
}
