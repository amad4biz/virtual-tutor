import crypto from 'node:crypto';

const KEY_LENGTH = 64;

/**
 * Hash a password or 4-digit parent PIN using Node's built-in scrypt KDF.
 * Stored format: "scrypt:<saltHex>:<derivedKeyHex>"
 */
export function hashSecret(plain) {
  const normalized = String(plain ?? '');
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(normalized, salt, KEY_LENGTH).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

/**
 * Timing-safe verification of a plaintext password or PIN against a stored hash.
 * Also supports legacy unhashed 4-digit PIN values during non-destructive upgrades.
 */
export function verifySecret(plain, stored) {
  if (!stored || typeof stored !== 'string') return false;
  const candidate = String(plain ?? '');

  if (!stored.startsWith('scrypt:')) {
    const a = Buffer.from(candidate);
    const b = Buffer.from(stored);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const [, salt, storedHex] = parts;

  const derived = crypto.scryptSync(candidate, salt, KEY_LENGTH);
  const storedBuf = Buffer.from(storedHex, 'hex');
  if (derived.length !== storedBuf.length) return false;

  return crypto.timingSafeEqual(derived, storedBuf);
}

export function isHashedSecret(stored) {
  return typeof stored === 'string' && stored.startsWith('scrypt:');
}
