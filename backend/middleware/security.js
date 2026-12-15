/**
 * Production Security Middleware (Zero External Dependencies)
 * - Security HTTP headers (HSTS, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy)
 * - IP-based API & auth rate limiters
 * - Per-account 4-digit Parent PIN brute-force lockout (5 failures -> 15 min cooldown)
 */

export function securityHeaders(req, res, next) {
  res.removeHeader('X-Powered-By');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');

  if (process.env.NODE_ENV === 'production' || req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return next();
}

export function getClientIp(req) {
  const raw = req.ip || req.socket?.remoteAddress || 'unknown';
  return String(raw).replace(/^::ffff:/, '');
}

/**
 * Normalizes an HTTP or custom-scheme origin string (strips trailing slashes/paths, lowercases).
 */
export function normalizeOrigin(raw) {
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === '*') return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.origin && parsed.origin !== 'null') {
      return parsed.origin.toLowerCase();
    }
    if (parsed.protocol && parsed.host) {
      return `${parsed.protocol}//${parsed.host}`.toLowerCase();
    }
  } catch {
    // Fall back to lowercased trimmed origin string
  }
  return trimmed.toLowerCase();
}

/**
 * Builds the normalized Set of allowed origins from CORS_ORIGIN plus APP_PUBLIC_URL,
 * API_PUBLIC_URL, and RAILWAY_PUBLIC_DOMAIN so same-host API/app requests never fail CORS.
 */
export function buildAllowedOrigins(env = process.env) {
  const rawList = (
    env.CORS_ORIGIN ||
    'http://localhost:4200,capacitor://localhost,http://localhost,https://localhost'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (env.APP_PUBLIC_URL) rawList.push(env.APP_PUBLIC_URL);
  if (env.API_PUBLIC_URL) rawList.push(env.API_PUBLIC_URL);
  if (env.RAILWAY_PUBLIC_DOMAIN) {
    const domain = String(env.RAILWAY_PUBLIC_DOMAIN).trim();
    if (domain) {
      rawList.push(domain.includes('://') ? domain : `https://${domain}`);
    }
  }

  return new Set(rawList.map(normalizeOrigin).filter(Boolean));
}

/**
 * Express `cors(...)` options delegate:
 * - Allows requests without an Origin header, configured CORS_ORIGIN entries,
 *   APP_PUBLIC_URL, API_PUBLIC_URL, RAILWAY_PUBLIC_DOMAIN, and same-origin requests
 *   whose Origin matches the incoming Host / X-Forwarded-Host header.
 * - Rejects untrusted cross-origin requests with 403 Forbidden (instead of an unhandled 500 error).
 */
export function createCorsOptionsDelegate(allowedOrigins = buildAllowedOrigins()) {
  return function corsOptionsDelegate(req, cb) {
    const rawOrigin = req?.headers?.origin;
    if (!rawOrigin) {
      return cb(null, { origin: true, credentials: true });
    }

    const normalizedOrigin = normalizeOrigin(rawOrigin);
    const host = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '')
      .split(',')[0]
      .trim();
    const proto = String(req?.headers?.['x-forwarded-proto'] || req?.protocol || 'http')
      .split(',')[0]
      .trim();
    const selfOrigin = host ? normalizeOrigin(`${proto}://${host}`) : '';

    if (
      allowedOrigins.has('*') ||
      allowedOrigins.has(normalizedOrigin) ||
      (selfOrigin && normalizedOrigin === selfOrigin)
    ) {
      return cb(null, { origin: true, credentials: true });
    }

    const err = new Error(`CORS blocked for origin: ${rawOrigin}`);
    err.statusCode = 403;
    err.code = 'CORS_NOT_ALLOWED';
    return cb(err);
  };
}

/**
 * Creates a lightweight in-memory rate-limiting Express middleware.
 */
export function createRateLimiter({
  windowMs = 60_000,
  max = 120,
  keyPrefix = 'rl',
  keyGenerator = null,
  message = 'Too many requests. Please pause a moment and try again.',
} = {}) {
  const buckets = new Map();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, Math.max(30_000, Math.min(windowMs, 300_000)));

  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const rawKey = keyGenerator ? keyGenerator(req) : getClientIp(req);
    const key = `${keyPrefix}:${rawKey}`;

    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: message,
        code: 'RATE_LIMITED',
        retryAfterSeconds: retryAfterSec,
      });
    }

    return next();
  };
}

// ============================================================================
// 4-Digit Parent PIN Brute-Force Lockout (Per-Parent Account)
// ============================================================================
const PIN_MAX_FAILURES = Number(process.env.PIN_MAX_FAILURES || 5);
const PIN_LOCKOUT_MS = Number(process.env.PIN_LOCKOUT_MINUTES || 15) * 60_000;
const pinFailureBuckets = new Map();

export function checkPinLockout(parentId) {
  const key = String(parentId);
  const entry = pinFailureBuckets.get(key);
  if (!entry) {
    return { locked: false, attemptsRemaining: PIN_MAX_FAILURES };
  }

  const now = Date.now();
  if (entry.lockedUntil && entry.lockedUntil > now) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000));
    const retryAfterMinutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
    return {
      locked: true,
      retryAfterSeconds,
      retryAfterMinutes,
      attemptsRemaining: 0,
    };
  }

  if (entry.lockedUntil && entry.lockedUntil <= now) {
    pinFailureBuckets.delete(key);
    return { locked: false, attemptsRemaining: PIN_MAX_FAILURES };
  }

  return {
    locked: false,
    attemptsRemaining: Math.max(0, PIN_MAX_FAILURES - entry.failures),
  };
}

export function recordPinFailure(parentId) {
  const key = String(parentId);
  const now = Date.now();
  const prev = pinFailureBuckets.get(key);
  const failures = (prev && (!prev.lockedUntil || prev.lockedUntil <= now) ? prev.failures : 0) + 1;

  if (failures >= PIN_MAX_FAILURES) {
    const lockedUntil = now + PIN_LOCKOUT_MS;
    pinFailureBuckets.set(key, { failures, lockedUntil });
    const retryAfterMinutes = Math.max(1, Math.ceil(PIN_LOCKOUT_MS / 60_000));
    return {
      locked: true,
      failures,
      attemptsRemaining: 0,
      retryAfterMinutes,
    };
  }

  pinFailureBuckets.set(key, { failures, lockedUntil: null });
  return {
    locked: false,
    failures,
    attemptsRemaining: Math.max(0, PIN_MAX_FAILURES - failures),
    retryAfterMinutes: 0,
  };
}

export function clearPinFailures(parentId) {
  pinFailureBuckets.delete(String(parentId));
}
