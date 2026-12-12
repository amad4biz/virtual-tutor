import crypto from 'node:crypto';
import pool from '../config/mysql.js';
import { getPlatformConfig } from './platformConfig.js';

let billingTableEnsured = false;

export async function ensureBillingTable() {
  if (billingTableEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS family_subscriptions (
      parent_id INT UNSIGNED NOT NULL,
      plan_tier ENUM('free_trial', 'family_monthly', 'family_annual', 'lifetime_admin') NOT NULL DEFAULT 'free_trial',
      status ENUM('trialing', 'active', 'past_due', 'canceled', 'expired') NOT NULL DEFAULT 'trialing',
      trial_ends_at TIMESTAMP NULL,
      current_period_end TIMESTAMP NULL,
      stripe_customer_id VARCHAR(120) NULL,
      stripe_subscription_id VARCHAR(120) NULL,
      cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (parent_id),
      KEY idx_sub_stripe_customer (stripe_customer_id),
      KEY idx_sub_stripe_subscription (stripe_subscription_id),
      CONSTRAINT fk_sub_parent FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  billingTableEnsured = true;
}

export function getStripeConfigStatus() {
  const secretKey = String(process.env.STRIPE_SECRET_KEY || '').trim();
  const monthlyPrice = String(process.env.STRIPE_PRICE_MONTHLY || '').trim();
  const annualPrice = String(process.env.STRIPE_PRICE_ANNUAL || '').trim();
  const webhookSecret = String(process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  const trialDays = Math.max(1, Math.min(30, Number(process.env.STRIPE_TRIAL_DAYS || 7)));
  const enforcePaywall = String(process.env.STRIPE_ENFORCE_PAYWALL || 'false').toLowerCase() === 'true';

  const hasSecret = Boolean(secretKey && !secretKey.includes('your_stripe'));
  return {
    configured: hasSecret && Boolean(monthlyPrice || annualPrice),
    monthlyConfigured: hasSecret && Boolean(monthlyPrice),
    annualConfigured: hasSecret && Boolean(annualPrice),
    webhookConfigured: Boolean(webhookSecret),
    trialDays,
    enforcePaywall,
  };
}

export function getPlanCatalog() {
  const cfg = getStripeConfigStatus();
  return {
    trialDays: cfg.trialDays,
    stripeConfigured: cfg.configured,
    plans: [
      {
        id: 'family_monthly',
        interval: 'monthly',
        name: 'Family Pro Monthly',
        priceDisplay: '$12.99',
        periodLabel: '/ month',
        maxChildren: 6,
        savingsBadge: null,
        features: [
          'Up to 6 K–6 child profiles with parent-locked grades',
          'Math Homework Snapper + Visual Audio Slides + Twin Problems',
          'Read-Aloud Coach with Hands-Free Auto-Check & Phonics Coaching',
          'Daily Quests, Adaptive Spelling Bee & Money Smarts',
          'Weekly Parent Progress Email Digests & Prize Challenges',
        ],
      },
      {
        id: 'family_annual',
        interval: 'annual',
        name: 'Family Pro Annual',
        priceDisplay: '$99',
        periodLabel: '/ year',
        maxChildren: 6,
        savingsBadge: 'Save 36% ($8.25/mo)',
        features: [
          'Everything in Family Pro Monthly',
          'Up to 6 K–6 child profiles included',
          'Priority support & all upcoming K–6 curriculum updates',
          'Cancel anytime from Parent Dashboard in 1 click',
        ],
      },
    ],
  };
}

export async function ensureFamilyTrial(parentId, role = 'parent') {
  await ensureBillingTable();
  const [existing] = await pool.query(
    'SELECT * FROM family_subscriptions WHERE parent_id = ? LIMIT 1',
    [parentId]
  );
  if (existing.length > 0) return existing[0];

  if (role === 'owner' || role === 'admin') {
    await pool.query(
      `INSERT INTO family_subscriptions (parent_id, plan_tier, status)
       VALUES (?, 'lifetime_admin', 'active')
       ON DUPLICATE KEY UPDATE parent_id = parent_id`,
      [parentId]
    );
  } else {
    const liveConfig = await getPlatformConfig();
    const trialDays = liveConfig.trialDays || getStripeConfigStatus().trialDays;
    const trialEndsAt = new Date(Date.now() + trialDays * 24 * 3600 * 1000);
    await pool.query(
      `INSERT INTO family_subscriptions (parent_id, plan_tier, status, trial_ends_at)
       VALUES (?, 'free_trial', 'trialing', ?)
       ON DUPLICATE KEY UPDATE parent_id = parent_id`,
      [parentId, trialEndsAt]
    );
  }

  const [[row]] = await pool.query(
    'SELECT * FROM family_subscriptions WHERE parent_id = ? LIMIT 1',
    [parentId]
  );
  return row;
}

export async function getSubscriptionStatus(parentId, role = 'parent') {
  const [row, liveConfig] = await Promise.all([
    ensureFamilyTrial(parentId, role),
    getPlatformConfig(),
  ]);
  const cfg = getStripeConfigStatus();
  const isStaff = role === 'owner' || role === 'admin';

  let status = row.status;
  const nowMs = Date.now();
  const trialEndMs = row.trial_ends_at ? new Date(row.trial_ends_at).getTime() : null;
  const periodEndMs = row.current_period_end ? new Date(row.current_period_end).getTime() : null;

  if (!isStaff && status === 'trialing' && trialEndMs && trialEndMs < nowMs) {
    status = 'expired';
    await pool
      .query(`UPDATE family_subscriptions SET status = 'expired' WHERE parent_id = ?`, [parentId])
      .catch(() => {});
  }

  const trialDaysRemaining =
    status === 'trialing' && trialEndMs
      ? Math.max(0, Math.ceil((trialEndMs - nowMs) / (24 * 3600 * 1000)))
      : 0;

  const isEntitled =
    isStaff ||
    status === 'active' ||
    status === 'trialing' ||
    status === 'past_due' ||
    (status === 'canceled' && Boolean(periodEndMs && periodEndMs > nowMs));

  const maxChildren = isStaff || row.plan_tier === 'family_monthly' || row.plan_tier === 'family_annual' ? 6 : 4;

  return {
    planTier: isStaff ? 'lifetime_admin' : row.plan_tier,
    status: isStaff ? 'active' : status,
    isEntitled,
    trialEndsAt: row.trial_ends_at || null,
    trialDaysRemaining,
    currentPeriodEnd: row.current_period_end || null,
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    maxChildren,
    hasStripeCustomer: Boolean(row.stripe_customer_id),
    stripeConfigured: cfg.configured,
    paymentsEnabled: Boolean(liveConfig.paymentsEnabled),
    enforcePaywall: Boolean(liveConfig.paymentsEnabled && liveConfig.enforcePaywall),
  };
}

async function stripeRequest(endpoint, method = 'POST', params = null) {
  const secretKey = String(process.env.STRIPE_SECRET_KEY || '').trim();
  if (!secretKey) {
    const err = new Error(
      'Stripe is not configured yet. Add STRIPE_SECRET_KEY, STRIPE_PRICE_MONTHLY, and STRIPE_PRICE_ANNUAL to .env.'
    );
    err.statusCode = 503;
    throw err;
  }

  const headers = {
    Authorization: `Bearer ${secretKey}`,
  };
  let body;
  if (params) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(params).toString();
  }

  const res = await fetch(`https://api.stripe.com/v1${endpoint}`, {
    method,
    headers,
    ...(body ? { body } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `Stripe API error (${res.status})`;
    const err = new Error(msg);
    err.statusCode = res.status >= 400 && res.status < 500 ? res.status : 502;
    throw err;
  }
  return data;
}

export async function createStripeCheckoutSession({ parent, interval = 'annual' }) {
  await ensureBillingTable();
  const priceId =
    interval === 'monthly'
      ? String(process.env.STRIPE_PRICE_MONTHLY || '').trim()
      : String(process.env.STRIPE_PRICE_ANNUAL || '').trim();

  if (!priceId) {
    const err = new Error(
      `Stripe price ID for "${interval}" is not configured in .env yet (STRIPE_PRICE_${interval.toUpperCase()}).`
    );
    err.statusCode = 503;
    throw err;
  }

  const subRow = await ensureFamilyTrial(parent.id, parent.role);
  const appBase = String(process.env.APP_PUBLIC_URL || 'http://localhost:4200').replace(/\/+$/, '');

  const form = {
    mode: 'subscription',
    'line_items[0][price]': priceId,
    'line_items[0][quantity]': '1',
    success_url: `${appBase}/parents?billing=success`,
    cancel_url: `${appBase}/parents?billing=canceled`,
    client_reference_id: String(parent.id),
    'metadata[parentId]': String(parent.id),
    'metadata[planTier]': interval === 'monthly' ? 'family_monthly' : 'family_annual',
    'subscription_data[metadata][parentId]': String(parent.id),
    'subscription_data[metadata][planTier]': interval === 'monthly' ? 'family_monthly' : 'family_annual',
    allow_promotion_codes: 'true',
  };

  if (subRow?.stripe_customer_id) {
    form.customer = subRow.stripe_customer_id;
  } else if (parent.email) {
    form.customer_email = parent.email;
  }

  const session = await stripeRequest('/checkout/sessions', 'POST', form);
  return {
    sessionId: session.id,
    url: session.url,
  };
}

export async function createStripePortalSession({ parentId }) {
  await ensureBillingTable();
  const [[row]] = await pool.query(
    'SELECT stripe_customer_id FROM family_subscriptions WHERE parent_id = ? LIMIT 1',
    [parentId]
  );
  if (!row?.stripe_customer_id) {
    const err = new Error('No Stripe billing profile exists yet. Choose a Family Pro plan first.');
    err.statusCode = 400;
    throw err;
  }

  const appBase = String(process.env.APP_PUBLIC_URL || 'http://localhost:4200').replace(/\/+$/, '');
  const portal = await stripeRequest('/billing_portal/sessions', 'POST', {
    customer: row.stripe_customer_id,
    return_url: `${appBase}/parents`,
  });
  return { url: portal.url };
}

export async function cancelStripeSubscriptionForParent(parentId) {
  try {
    if (!process.env.STRIPE_SECRET_KEY) return;
    await ensureBillingTable();
    const [[row]] = await pool.query(
      'SELECT stripe_subscription_id FROM family_subscriptions WHERE parent_id = ? LIMIT 1',
      [parentId]
    );
    if (row?.stripe_subscription_id) {
      await stripeRequest(`/subscriptions/${encodeURIComponent(row.stripe_subscription_id)}`, 'DELETE');
    }
  } catch (err) {
    console.warn(`⚠️  Could not cancel Stripe subscription for parent #${parentId}:`, err.message);
  }
}

/**
 * Verifies Stripe webhook signature (t=<timestamp>,v1=<hmac>) using timing-safe comparison.
 */
export function verifyStripeWebhookSignature(rawBody, signatureHeader, webhookSecret, toleranceSec = 300) {
  if (!rawBody || !signatureHeader || !webhookSecret) return false;
  const parts = String(signatureHeader).split(',');
  let timestamp = '';
  const v1Sigs = [];

  for (const part of parts) {
    const [k, v] = part.trim().split('=');
    if (k === 't' && v) timestamp = v;
    if (k === 'v1' && v) v1Sigs.push(v);
  }

  if (!timestamp || v1Sigs.length === 0) return false;
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > toleranceSec) {
    return false;
  }

  const payloadString = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
  const expectedHex = crypto
    .createHmac('sha256', webhookSecret)
    .update(`${timestamp}.${payloadString}`)
    .digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');

  for (const sigHex of v1Sigs) {
    if (!/^[a-f0-9]+$/i.test(sigHex) || sigHex.length !== expectedHex.length) continue;
    const candidateBuf = Buffer.from(sigHex, 'hex');
    if (crypto.timingSafeEqual(expectedBuf, candidateBuf)) {
      return true;
    }
  }
  return false;
}

function mapStripeStatus(stripeStatus) {
  switch (stripeStatus) {
    case 'active':
      return 'active';
    case 'trialing':
      return 'trialing';
    case 'past_due':
    case 'unpaid':
      return 'past_due';
    case 'canceled':
    case 'incomplete_expired':
      return 'canceled';
    default:
      return 'expired';
  }
}

function inferPlanTierFromStripe(obj) {
  const metaTier = obj?.metadata?.planTier;
  if (metaTier === 'family_monthly' || metaTier === 'family_annual') return metaTier;
  const priceId = obj?.items?.data?.[0]?.price?.id;
  if (priceId && priceId === process.env.STRIPE_PRICE_ANNUAL) return 'family_annual';
  if (priceId && priceId === process.env.STRIPE_PRICE_MONTHLY) return 'family_monthly';
  const interval = obj?.items?.data?.[0]?.price?.recurring?.interval;
  return interval === 'year' ? 'family_annual' : 'family_monthly';
}

export async function handleStripeWebhookEvent(event) {
  await ensureBillingTable();
  const type = event?.type;
  const obj = event?.data?.object;
  if (!type || !obj) return { handled: false };

  if (type === 'checkout.session.completed') {
    const parentId = Number(obj.metadata?.parentId || obj.client_reference_id || 0);
    if (!parentId) return { handled: false };
    const planTier = inferPlanTierFromStripe(obj);

    await pool.query(
      `INSERT INTO family_subscriptions (
         parent_id, plan_tier, status, stripe_customer_id, stripe_subscription_id, cancel_at_period_end
       ) VALUES (?, ?, 'active', ?, ?, FALSE)
       ON DUPLICATE KEY UPDATE
         plan_tier = VALUES(plan_tier),
         status = 'active',
         stripe_customer_id = COALESCE(VALUES(stripe_customer_id), stripe_customer_id),
         stripe_subscription_id = COALESCE(VALUES(stripe_subscription_id), stripe_subscription_id),
         cancel_at_period_end = FALSE`,
      [parentId, planTier, obj.customer || null, obj.subscription || null]
    );
    return { handled: true, type, parentId };
  }

  if (
    type === 'customer.subscription.created' ||
    type === 'customer.subscription.updated' ||
    type === 'customer.subscription.deleted'
  ) {
    let parentId = Number(obj.metadata?.parentId || 0);
    if (!parentId && obj.customer) {
      const [[row]] = await pool.query(
        'SELECT parent_id FROM family_subscriptions WHERE stripe_customer_id = ? LIMIT 1',
        [obj.customer]
      );
      parentId = Number(row?.parent_id || 0);
    }
    if (!parentId) return { handled: false };

    const planTier = inferPlanTierFromStripe(obj);
    const status = type === 'customer.subscription.deleted' ? 'canceled' : mapStripeStatus(obj.status);
    const periodEnd = obj.current_period_end ? new Date(obj.current_period_end * 1000) : null;

    await pool.query(
      `INSERT INTO family_subscriptions (
         parent_id, plan_tier, status, current_period_end,
         stripe_customer_id, stripe_subscription_id, cancel_at_period_end
       ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         plan_tier = VALUES(plan_tier),
         status = VALUES(status),
         current_period_end = VALUES(current_period_end),
         stripe_customer_id = COALESCE(VALUES(stripe_customer_id), stripe_customer_id),
         stripe_subscription_id = COALESCE(VALUES(stripe_subscription_id), stripe_subscription_id),
         cancel_at_period_end = VALUES(cancel_at_period_end)`,
      [
        parentId,
        planTier,
        status,
        periodEnd,
        obj.customer || null,
        obj.id || null,
        obj.cancel_at_period_end ? 1 : 0,
      ]
    );
    return { handled: true, type, parentId };
  }

  if (type === 'invoice.payment_failed' && obj.customer) {
    await pool.query(
      `UPDATE family_subscriptions SET status = 'past_due' WHERE stripe_customer_id = ?`,
      [obj.customer]
    );
    return { handled: true, type };
  }

  return { handled: false, type };
}
