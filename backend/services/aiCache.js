import crypto from 'node:crypto';
import pool from '../config/mysql.js';

/**
 * Produces a deterministic 64-char SHA-256 cache key from strings or Buffers.
 */
export function hashCacheKey(...parts) {
  const hash = crypto.createHash('sha256');
  for (const part of parts) {
    if (Buffer.isBuffer(part)) {
      hash.update(part);
    } else {
      hash.update(String(part ?? ''));
    }
    hash.update('\x1f');
  }
  return hash.digest('hex');
}

/**
 * Looks up a cached AI JSON response in MySQL (non-fatal if DB table isn't ready yet).
 */
export async function getCachedAiResponse(cacheKey) {
  try {
    const [rows] = await pool.query(
      'SELECT response_json FROM ai_response_cache WHERE cache_key = ? LIMIT 1',
      [cacheKey]
    );
    if (rows.length === 0) return null;

    // Non-blocking hit counter update
    pool
      .query(
        'UPDATE ai_response_cache SET hit_count = hit_count + 1, last_hit_at = NOW() WHERE cache_key = ?',
        [cacheKey]
      )
      .catch(() => {});

    const raw = rows[0].response_json;
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
}

/**
 * Persists a validated AI JSON payload to MySQL for 0-token reuse.
 */
export async function setCachedAiResponse(cacheKey, feature, payload) {
  try {
    await pool.query(
      `INSERT INTO ai_response_cache (cache_key, feature, response_json, hit_count, last_hit_at)
       VALUES (?, ?, ?, 0, NOW())
       ON DUPLICATE KEY UPDATE
         response_json = VALUES(response_json),
         last_hit_at = NOW()`,
      [cacheKey, String(feature || 'general').slice(0, 40), JSON.stringify(payload)]
    );
  } catch {
    // Non-blocking cache write
  }
}

/**
 * Logs Gemini token usage (or a 0-token cache hit) into ai_usage_logs.
 */
export function logAiUsage({
  feature = 'general',
  model = '',
  usageMetadata = null,
  cacheHit = false,
  parentId = null,
  studentId = null,
}) {
  const promptTokens = cacheHit ? 0 : Math.max(0, Number(usageMetadata?.promptTokenCount || 0));
  const outputTokens = cacheHit ? 0 : Math.max(0, Number(usageMetadata?.candidatesTokenCount || 0));
  const totalTokens = cacheHit
    ? 0
    : Math.max(
        promptTokens + outputTokens,
        Number(usageMetadata?.totalTokenCount || 0)
      );

  pool
    .query(
      `INSERT INTO ai_usage_logs (
        parent_id, student_id, feature, model, cache_hit,
        prompt_tokens, output_tokens, total_tokens
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        parentId ? Number(parentId) : null,
        studentId ? Number(studentId) : null,
        String(feature).slice(0, 40),
        String(model || '').slice(0, 64),
        cacheHit ? 1 : 0,
        promptTokens,
        outputTokens,
        totalTokens,
      ]
    )
    .catch(() => {});
}

/**
 * Soft daily per-family quota check (only counts billable non-cached AI calls).
 */
export async function checkDailyFeatureQuota({ parentId, feature, maxPerDay }) {
  const limit = Number(maxPerDay || 0);
  if (!parentId || !Number.isFinite(limit) || limit <= 0) {
    return { allowed: true, usedToday: 0, limit: 0 };
  }

  try {
    const [[row]] = await pool.query(
      `SELECT COUNT(*) AS cnt
       FROM ai_usage_logs
       WHERE parent_id = ?
         AND feature = ?
         AND cache_hit = FALSE
         AND created_at >= CURDATE()`,
      [Number(parentId), String(feature).slice(0, 40)]
    );
    const usedToday = Number(row?.cnt || 0);
    return {
      allowed: usedToday < limit,
      usedToday,
      limit,
    };
  } catch {
    return { allowed: true, usedToday: 0, limit };
  }
}

/**
 * Returns 30-day & today token usage + cache-hit savings breakdown for a parent family.
 */
export async function getAiUsageSummary(parentId) {
  try {
    const [byFeature] = await pool.query(
      `SELECT feature,
              COUNT(*) AS total_calls,
              SUM(CASE WHEN cache_hit = TRUE THEN 1 ELSE 0 END) AS cache_hits,
              COALESCE(SUM(prompt_tokens), 0) AS prompt_tokens,
              COALESCE(SUM(output_tokens), 0) AS output_tokens,
              COALESCE(SUM(total_tokens), 0) AS total_tokens,
              COALESCE(SUM(CASE WHEN created_at >= CURDATE() THEN total_tokens ELSE 0 END), 0) AS today_tokens
       FROM ai_usage_logs
       WHERE (parent_id = ? OR parent_id IS NULL)
         AND created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
       GROUP BY feature
       ORDER BY total_tokens DESC`,
      [Number(parentId)]
    );

    let totalCalls = 0;
    let totalCacheHits = 0;
    let totalTokens30d = 0;
    let todayTokens = 0;

    const features = byFeature.map((r) => {
      const calls = Number(r.total_calls || 0);
      const hits = Number(r.cache_hits || 0);
      const tokens = Number(r.total_tokens || 0);
      const today = Number(r.today_tokens || 0);
      totalCalls += calls;
      totalCacheHits += hits;
      totalTokens30d += tokens;
      todayTokens += today;
      return {
        feature: r.feature,
        totalCalls: calls,
        cacheHits: hits,
        cacheHitRatePct: calls > 0 ? Math.round((hits / calls) * 100) : 0,
        promptTokens: Number(r.prompt_tokens || 0),
        outputTokens: Number(r.output_tokens || 0),
        totalTokens: tokens,
        todayTokens: today,
      };
    });

    return {
      todayTokens,
      totalTokens30d,
      totalCalls30d: totalCalls,
      cacheHits30d: totalCacheHits,
      overallCacheHitRatePct: totalCalls > 0 ? Math.round((totalCacheHits / totalCalls) * 100) : 0,
      features,
    };
  } catch {
    return {
      todayTokens: 0,
      totalTokens30d: 0,
      totalCalls30d: 0,
      cacheHits30d: 0,
      overallCacheHitRatePct: 0,
      features: [],
    };
  }
}
