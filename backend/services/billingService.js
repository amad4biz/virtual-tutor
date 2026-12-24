import crypto from 'node:crypto';
import pool from '../config/mysql.js';
import { ensurePlatformConfigTable, getPlatformConfig } from './platformConfig.js';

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

  // One-time grandfather migration: existing approved families who signed up before paid checkout
  // keep free comped access (no forced /subscribe redirect); all new signups require checkout.
  try {
    await ensurePlatformConfigTable();
    const [[gfRow]] = await pool.query(
      `SELECT setting_key FROM app_settings WHERE setting_key = 'existing_families_comped_v1' LIMIT 1`
    );
    if (!gfRow) {
      await pool.query(`
        INSERT INTO family_subscriptions (parent_id, plan_tier, status)
        SELECT p.id, 'family_annual', 'active'
        FROM parents p
        WHERE COALESCE(p.approval_status, 'approved') = 'approved'
        ON DUPLICATE KEY UPDATE
          plan_tier = IF(stripe_subscription_id IS NULL OR status != 'active', 'family_annual', plan_tier),
          status = IF(stripe_subscription_id IS NULL OR status != 'active', 'active', status)
      `);
      await pool.query(
        `INSERT INTO app_settings (setting_key, setting_value)
         VALUES ('existing_families_comped_v1', ?)
         ON DUPLICATE KEY UPDATE setting_key = setting_key`,
        [new Date().toISOString()]
      );
    }
  } catch (err) {
    console.warn('[Billing Grandfather Warning]', err?.message || err);
  }

  billingTableEnsured = true;
}

export async function setFamilyCompedAccess(parentId, comped) {
  await ensureBillingTable();
  const id = Number(parentId);
  if (!Number.isInteger(id) || id <= 0) {
    const err = new Error('Invalid family ID.');
    err.statusCode = 400;
    throw err;
  }

  if (comped) {
    await pool.query(
      `INSERT INTO family_subscriptions (parent_id, plan_tier, status, trial_ends_at, cancel_at_period_end)
       VALUES (?, 'family_annual', 'active', NULL, FALSE)
       ON DUPLICATE KEY UPDATE
         plan_tier = 'family_annual',
         status = 'active',
         trial_ends_at = NULL,
         cancel_at_period_end = FALSE`,
      [id]
    );
  } else {
    await pool.query(
      `INSERT INTO family_subscriptions (parent_id, plan_tier, status, stripe_subscription_id)
       VALUES (?, 'free_trial', 'expired', NULL)
       ON DUPLICATE KEY UPDATE
         plan_tier = 'free_trial',
         status = 'expired',
         stripe_subscription_id = NULL,
         trial_ends_at = NULL`,
      [id]
    );
  }

  return getSubscriptionStatus(id, 'parent');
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
  const paymentsEnabled = Boolean(liveConfig.paymentsEnabled);

  let status = row.status;
  const nowMs = Date.now();
  const trialEndMs = row.trial_ends_at ? new Date(row.trial_ends_at).getTime() : null;
  const periodEndMs = row.current_period_end ? new Date(row.current_period_end).getTime() : null;
  const hasStripeSubscription = Boolean(row.stripe_subscription_id);

  if (!isStaff && status === 'trialing' && trialEndMs && trialEndMs < nowMs) {
    status = 'expired';
    await pool
      .query(`UPDATE family_subscriptions SET status = 'expired' WHERE parent_id = ?`, [parentId])
      .catch(() => {});
  }

  const trialDaysRemaining =
    status === 'trialing' && trialEndMs && (hasStripeSubscription || !paymentsEnabled)
      ? Math.max(0, Math.ceil((trialEndMs - nowMs) / (24 * 3600 * 1000)))
      : 0;

  const isCompedActive = row.plan_tier !== 'free_trial' && status === 'active';
  const hasValidStripeEntitlement =
    hasStripeSubscription &&
    (status === 'active' ||
      status === 'trialing' ||
      status === 'past_due' ||
      (status === 'canceled' && Boolean(periodEndMs && periodEndMs > nowMs)));

  const isEntitled = paymentsEnabled
    ? isStaff || isCompedActive || hasValidStripeEntitlement
    : isStaff ||
      status === 'active' ||
      status === 'trialing' ||
      status === 'past_due' ||
      (status === 'canceled' && Boolean(periodEndMs && periodEndMs > nowMs));

  const requiresCheckout = paymentsEnabled && !isEntitled;
  const eligibleForTrial = !hasStripeSubscription;
  const teacherMaxStudents = Math.max(10, Number(process.env.TEACHER_MAX_STUDENTS || 35));
  const maxChildren =
    role === 'teacher'
      ? teacherMaxStudents
      : isStaff || row.plan_tier === 'family_monthly' || row.plan_tier === 'family_annual'
      ? 6
      : 4;

  return {
    planTier: isStaff ? 'lifetime_admin' : row.plan_tier,
    status: isStaff ? 'active' : requiresCheckout && !hasStripeSubscription ? 'expired' : status,
    isEntitled,
    requiresCheckout,
    eligibleForTrial,
    trialDays: liveConfig.trialDays || cfg.trialDays,
    trialEndsAt: hasStripeSubscription || !paymentsEnabled ? row.trial_ends_at || null : null,
    trialDaysRemaining,
    currentPeriodEnd: row.current_period_end || null,
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    maxChildren,
    hasStripeCustomer: Boolean(row.stripe_customer_id),
    hasStripeSubscription,
    stripeConfigured: cfg.configured,
    paymentsEnabled,
    enforcePaywall: Boolean(paymentsEnabled && liveConfig.enforcePaywall),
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

function formatPromoSummary(coupon) {
  if (!coupon) return 'Discount applied';
  const duration = coupon.duration || 'once';
  const durationLabel =
    duration === 'forever'
      ? 'forever'
      : duration === 'repeating' && coupon.duration_in_months
      ? `for ${coupon.duration_in_months} ${coupon.duration_in_months === 1 ? 'month' : 'months'}`
      : 'on first invoice';

  if (coupon.percent_off) {
    const pct = Number(coupon.percent_off);
    if (pct === 100 && duration === 'forever') {
      return '100% off forever ($0.00 — no card required)';
    }
    return `${pct}% off ${durationLabel}`;
  }
  if (coupon.amount_off) {
    const dollars = (Number(coupon.amount_off) / 100).toFixed(2);
    return `$${dollars} off ${durationLabel}`;
  }
  return `Discount (${durationLabel})`;
}

async function resolvePromoCoupon(promo) {
  let coupon = promo?.promotion?.coupon || promo?.coupon || null;
  if (typeof coupon === 'string') {
    coupon = await stripeRequest(`/coupons/${encodeURIComponent(coupon)}`, 'GET').catch(() => null);
  }
  return coupon;
}

function serializePromoCode(promo, coupon) {
  const percentOff = coupon?.percent_off != null ? Number(coupon.percent_off) : null;
  const amountOff = coupon?.amount_off != null ? Number(coupon.amount_off) : null;
  const duration = coupon?.duration || 'once';
  const durationInMonths = coupon?.duration_in_months ? Number(coupon.duration_in_months) : null;
  const isFreeForever = percentOff === 100 && duration === 'forever';

  return {
    id: promo.id,
    code: promo.code,
    active: Boolean(promo.active),
    percentOff,
    amountOff,
    currency: coupon?.currency || 'usd',
    duration,
    durationInMonths,
    timesRedeemed: Number(promo.times_redeemed || 0),
    maxRedemptions: promo.max_redemptions != null ? Number(promo.max_redemptions) : null,
    expiresAt: promo.expires_at ? new Date(promo.expires_at * 1000).toISOString() : null,
    createdAt: promo.created ? new Date(promo.created * 1000).toISOString() : null,
    isFreeForever,
    summary: formatPromoSummary(coupon),
  };
}

export async function validateStripePromoCode(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code || code.length < 2 || code.length > 64) {
    const err = new Error('Please enter a valid discount code.');
    err.statusCode = 400;
    throw err;
  }

  const list = await stripeRequest(
    `/promotion_codes?code=${encodeURIComponent(code)}&active=true&limit=5&expand[]=data.promotion.coupon`,
    'GET'
  );
  const match = (list.data || []).find(
    (p) => String(p.code || '').toUpperCase() === code && p.active === true
  );
  if (!match) {
    const err = new Error(`Discount code "${code}" is invalid or no longer active.`);
    err.statusCode = 400;
    throw err;
  }
  if (match.expires_at && match.expires_at * 1000 < Date.now()) {
    const err = new Error(`Discount code "${code}" has expired.`);
    err.statusCode = 400;
    throw err;
  }
  if (match.max_redemptions != null && Number(match.times_redeemed || 0) >= Number(match.max_redemptions)) {
    const err = new Error(`Discount code "${code}" has reached its redemption limit.`);
    err.statusCode = 400;
    throw err;
  }

  const coupon = await resolvePromoCoupon(match);
  if (!coupon || coupon.valid === false) {
    const err = new Error(`Discount code "${code}" is no longer valid.`);
    err.statusCode = 400;
    throw err;
  }

  return {
    valid: true,
    ...serializePromoCode(match, coupon),
  };
}

export async function listStripePromoCodes() {
  const list = await stripeRequest(
    '/promotion_codes?limit=50&expand[]=data.promotion.coupon',
    'GET'
  );
  const items = [];
  for (const promo of list.data || []) {
    const coupon = await resolvePromoCoupon(promo);
    items.push(serializePromoCode(promo, coupon));
  }
  return items;
}

/**
 * Builds a receipt-friendly Stripe coupon name guaranteed to respect Stripe's 40-char limit.
 */
export function buildStripeCouponName(cleanCode, pct, cleanDuration, months = null) {
  const durationSuffix =
    cleanDuration === 'repeating' && months
      ? `${pct}% off ${months}mo`
      : `${pct}% off ${cleanDuration}`;

  const branded = `Tutor Balal ${cleanCode} (${durationSuffix})`;
  if (branded.length <= 40) return branded;

  const compact = `${cleanCode} (${durationSuffix})`;
  if (compact.length <= 40) return compact;

  const shortSuffix = `${pct}% off`;
  const maxCodeLen = Math.max(3, 40 - shortSuffix.length - 3);
  return `${cleanCode.slice(0, maxCodeLen)} (${shortSuffix})`.slice(0, 40);
}

export async function createStripePromoCode({
  code,
  percentOff = 100,
  duration = 'forever',
  durationInMonths = null,
  maxRedemptions = null,
  expiresInDays = null,
}) {
  const cleanCode = String(code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode || cleanCode.length < 3 || cleanCode.length > 32) {
    const err = new Error('Promo code must be 3–32 letters, numbers, dashes, or underscores.');
    err.statusCode = 400;
    throw err;
  }

  const pct = Math.max(1, Math.min(100, Math.round(Number(percentOff || 100))));
  const cleanDuration = ['forever', 'once', 'repeating'].includes(duration) ? duration : 'forever';
  const months =
    cleanDuration === 'repeating'
      ? Math.max(1, Math.min(36, Math.round(Number(durationInMonths || 3))))
      : null;

  const couponParams = {
    percent_off: String(pct),
    duration: cleanDuration,
    name: buildStripeCouponName(cleanCode, pct, cleanDuration, months),
  };
  if (cleanDuration === 'repeating' && months) {
    couponParams.duration_in_months = String(months);
  }

  const coupon = await stripeRequest('/coupons', 'POST', couponParams);

  const basePromoParams = {
    code: cleanCode,
    active: 'true',
  };
  if (maxRedemptions != null && Number(maxRedemptions) > 0) {
    basePromoParams.max_redemptions = String(Math.round(Number(maxRedemptions)));
  }
  if (expiresInDays != null && Number(expiresInDays) > 0) {
    const expiresAtSec = Math.floor(Date.now() / 1000) + Math.round(Number(expiresInDays)) * 86400;
    basePromoParams.expires_at = String(expiresAtSec);
  }

  let promo;
  try {
    promo = await stripeRequest('/promotion_codes', 'POST', {
      ...basePromoParams,
      'promotion[type]': 'coupon',
      'promotion[coupon]': coupon.id,
    });
  } catch (err) {
    // Fallback for older Stripe API versions that expect top-level `coupon`
    if (String(err.message || '').includes('promotion')) {
      promo = await stripeRequest('/promotion_codes', 'POST', {
        ...basePromoParams,
        coupon: coupon.id,
      });
    } else {
      await stripeRequest(`/coupons/${encodeURIComponent(coupon.id)}`, 'DELETE').catch(() => {});
      throw err;
    }
  }

  return serializePromoCode(promo, coupon);
}

export async function deactivateStripePromoCode(promotionCodeId) {
  const id = String(promotionCodeId || '').trim();
  if (!id || !id.startsWith('promo_')) {
    const err = new Error('Invalid promotion code ID.');
    err.statusCode = 400;
    throw err;
  }
  const updated = await stripeRequest(`/promotion_codes/${encodeURIComponent(id)}`, 'POST', {
    active: 'false',
  });
  const coupon = await resolvePromoCoupon(updated);
  return serializePromoCode(updated, coupon);
}

export async function createStripeCheckoutSession({ parent, interval = 'annual', promoCode = '' }) {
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

  const [subRow, liveConfig] = await Promise.all([
    ensureFamilyTrial(parent.id, parent.role),
    getPlatformConfig(),
  ]);
  const appBase = String(process.env.APP_PUBLIC_URL || 'http://localhost:4200').replace(/\/+$/, '');
  const trialDays = Math.max(0, Math.min(30, Number(liveConfig.trialDays ?? getStripeConfigStatus().trialDays ?? 7)));
  const eligibleForTrial = !subRow?.stripe_subscription_id;

  const trimmedPromo = String(promoCode || '').trim();
  const validatedPromo = trimmedPromo ? await validateStripePromoCode(trimmedPromo) : null;

  const form = {
    mode: 'subscription',
    'line_items[0][price]': priceId,
    'line_items[0][quantity]': '1',
    success_url: `${appBase}/subscribe?billing=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appBase}/subscribe?billing=canceled`,
    client_reference_id: String(parent.id),
    'metadata[parentId]': String(parent.id),
    'metadata[planTier]': interval === 'monthly' ? 'family_monthly' : 'family_annual',
    'subscription_data[metadata][parentId]': String(parent.id),
    'subscription_data[metadata][planTier]': interval === 'monthly' ? 'family_monthly' : 'family_annual',
  };

  if (validatedPromo) {
    form['discounts[0][promotion_code]'] = validatedPromo.id;
    if (validatedPromo.isFreeForever) {
      // 100% off forever VIP invite: allow $0 checkout without requiring a credit card
      form.payment_method_collection = 'if_required';
    } else {
      form.payment_method_collection = 'always';
      if (eligibleForTrial && trialDays > 0) {
        form['subscription_data[trial_period_days]'] = String(trialDays);
      }
    }
  } else {
    // Standard anti-spam flow: $0 due today for 7-day trial, card required, promo box open in Checkout
    form.allow_promotion_codes = 'true';
    form.payment_method_collection = 'always';
    if (eligibleForTrial && trialDays > 0) {
      form['subscription_data[trial_period_days]'] = String(trialDays);
    }
  }

  if (subRow?.stripe_customer_id) {
    form.customer = subRow.stripe_customer_id;
  } else if (parent.email) {
    form.customer_email = parent.email;
  }

  const session = await stripeRequest('/checkout/sessions', 'POST', form);
  return {
    sessionId: session.id,
    url: session.url,
    appliedPromo: validatedPromo,
  };
}

export async function verifyCheckoutSession({ parentId, role = 'parent', sessionId }) {
  const cleanId = String(sessionId || '').trim();
  if (!cleanId || !cleanId.startsWith('cs_')) {
    const err = new Error('Invalid Stripe Checkout session ID.');
    err.statusCode = 400;
    throw err;
  }

  const session = await stripeRequest(
    `/checkout/sessions/${encodeURIComponent(cleanId)}?expand[]=subscription`,
    'GET'
  );
  const ownerParentId = Number(session.metadata?.parentId || session.client_reference_id || 0);
  if (ownerParentId !== Number(parentId)) {
    const err = new Error('This checkout session does not belong to your account.');
    err.statusCode = 403;
    throw err;
  }

  if (session.status !== 'complete') {
    const err = new Error('Checkout is not complete yet.');
    err.statusCode = 400;
    throw err;
  }

  await ensureBillingTable();
  const subObj = session.subscription && typeof session.subscription === 'object' ? session.subscription : null;
  const planTier = inferPlanTierFromStripe(subObj || session);
  const status = subObj ? mapStripeStatus(subObj.status) : 'active';
  const trialEndsAt = subObj?.trial_end ? new Date(subObj.trial_end * 1000) : null;
  const rawPeriodEnd = subObj?.current_period_end ?? subObj?.items?.data?.[0]?.current_period_end ?? null;
  const periodEnd = rawPeriodEnd ? new Date(rawPeriodEnd * 1000) : null;
  const stripeSubId = subObj?.id || (typeof session.subscription === 'string' ? session.subscription : null);
  const stripeCustId = typeof session.customer === 'string' ? session.customer : session.customer?.id || null;

  await pool.query(
    `INSERT INTO family_subscriptions (
       parent_id, plan_tier, status, trial_ends_at, current_period_end,
       stripe_customer_id, stripe_subscription_id, cancel_at_period_end
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       plan_tier = VALUES(plan_tier),
       status = VALUES(status),
       trial_ends_at = VALUES(trial_ends_at),
       current_period_end = COALESCE(VALUES(current_period_end), current_period_end),
       stripe_customer_id = COALESCE(VALUES(stripe_customer_id), stripe_customer_id),
       stripe_subscription_id = COALESCE(VALUES(stripe_subscription_id), stripe_subscription_id),
       cancel_at_period_end = VALUES(cancel_at_period_end)`,
    [
      parentId,
      planTier,
      status,
      trialEndsAt,
      periodEnd,
      stripeCustId,
      stripeSubId,
      subObj?.cancel_at_period_end ? 1 : 0,
    ]
  );

  return getSubscriptionStatus(parentId, role);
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
  const portalParams = {
    customer: row.stripe_customer_id,
    return_url: `${appBase}/parents`,
  };
  const portalConfigId = String(process.env.STRIPE_PORTAL_CONFIG_ID || '').trim();
  if (portalConfigId) {
    portalParams.configuration = portalConfigId;
  }
  const portal = await stripeRequest('/billing_portal/sessions', 'POST', portalParams);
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
         status = IF(status = 'trialing' AND stripe_subscription_id IS NOT NULL, 'trialing', 'active'),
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
    const trialEndsAt = obj.trial_end ? new Date(obj.trial_end * 1000) : null;
    const rawPeriodEnd = obj.current_period_end ?? obj.items?.data?.[0]?.current_period_end ?? null;
    const periodEnd = rawPeriodEnd ? new Date(rawPeriodEnd * 1000) : null;

    await pool.query(
      `INSERT INTO family_subscriptions (
         parent_id, plan_tier, status, trial_ends_at, current_period_end,
         stripe_customer_id, stripe_subscription_id, cancel_at_period_end
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         plan_tier = VALUES(plan_tier),
         status = VALUES(status),
         trial_ends_at = VALUES(trial_ends_at),
         current_period_end = VALUES(current_period_end),
         stripe_customer_id = COALESCE(VALUES(stripe_customer_id), stripe_customer_id),
         stripe_subscription_id = COALESCE(VALUES(stripe_subscription_id), stripe_subscription_id),
         cancel_at_period_end = VALUES(cancel_at_period_end)`,
      [
        parentId,
        planTier,
        status,
        trialEndsAt,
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
