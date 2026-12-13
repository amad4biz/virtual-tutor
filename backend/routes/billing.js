import express from 'express';
import pool from '../config/mysql.js';
import { requireAuth, requireParentPin, resolveEffectiveRole } from '../middleware/auth.js';
import { requirePaymentsEnabled } from '../middleware/featureGate.js';
import { getPlatformConfig } from '../services/platformConfig.js';
import {
  createStripeCheckoutSession,
  createStripePortalSession,
  getPlanCatalog,
  getSubscriptionStatus,
  handleStripeWebhookEvent,
  validateStripePromoCode,
  verifyCheckoutSession,
  verifyStripeWebhookSignature,
} from '../services/billingService.js';

const router = express.Router();

/**
 * GET /api/billing/plans
 * Public plan catalog for pricing / upgrade UI.
 */
router.get('/plans', async (_req, res, next) => {
  try {
    const liveConfig = await getPlatformConfig();
    const catalog = getPlanCatalog();
    return res.json({
      ...catalog,
      trialDays: liveConfig.trialDays || catalog.trialDays,
      paymentsEnabled: Boolean(liveConfig.paymentsEnabled),
      enforcePaywall: Boolean(liveConfig.paymentsEnabled && liveConfig.enforcePaywall),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/billing/status
 * Returns the authenticated family's trial / subscription status.
 */
router.get('/status', requireAuth, async (req, res, next) => {
  try {
    const [[parentRow]] = await pool.query(
      'SELECT id, email, role FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    const role = resolveEffectiveRole(parentRow || req.parent);
    const status = await getSubscriptionStatus(req.parent.id, role);
    return res.json(status);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/billing/validate-promo
 * Validates a Stripe promotion/discount code before checkout and previews the savings.
 */
router.post('/validate-promo', requireAuth, requirePaymentsEnabled, async (req, res, next) => {
  try {
    const code = String(req.body?.code || '').trim();
    const promo = await validateStripePromoCode(code);
    return res.json(promo);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/billing/checkout
 * Starts a Stripe Checkout session (with $0 7-day free trial or pre-applied promo code).
 * Unsubscribed parents on the onboarding /subscribe gate can start checkout right after login;
 * already-entitled families must verify Parent PIN so kids cannot change plans.
 */
router.post('/checkout', requireAuth, requirePaymentsEnabled, async (req, res, next) => {
  try {
    const interval = req.body?.interval === 'monthly' ? 'monthly' : 'annual';
    const promoCode = String(req.body?.promoCode || '').trim();
    const [[parentRow]] = await pool.query(
      'SELECT id, email, name, role FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    if (!parentRow) {
      return res.status(404).json({ error: 'Parent account not found.' });
    }
    const role = resolveEffectiveRole(parentRow);
    const currentStatus = await getSubscriptionStatus(parentRow.id, role);

    const runCheckout = async () => {
      const session = await createStripeCheckoutSession({
        parent: { ...parentRow, role },
        interval,
        promoCode,
      });
      return res.json(session);
    };

    if (currentStatus.isEntitled && !currentStatus.requiresCheckout) {
      return requireParentPin(req, res, (pinErr) => {
        if (pinErr) return next(pinErr);
        runCheckout().catch(next);
      });
    }

    return await runCheckout();
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/billing/verify-session
 * Confirms a completed Stripe Checkout session immediately on redirect so the parent
 * enters the app right away without waiting on webhook latency.
 */
router.post('/verify-session', requireAuth, requirePaymentsEnabled, async (req, res, next) => {
  try {
    const sessionId = String(req.body?.sessionId || '').trim();
    const [[parentRow]] = await pool.query(
      'SELECT id, email, role FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    const role = resolveEffectiveRole(parentRow || req.parent);
    const status = await verifyCheckoutSession({
      parentId: req.parent.id,
      role,
      sessionId,
    });
    return res.json(status);
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/billing/portal
 * Opens Stripe Customer Portal for self-serve plan changes, invoices, or cancellation.
 */
router.post('/portal', requireAuth, requireParentPin, requirePaymentsEnabled, async (req, res, next) => {
  try {
    const portal = await createStripePortalSession({ parentId: req.parent.id });
    return res.json(portal);
  } catch (err) {
    return next(err);
  }
});

/**
 * Raw-body Stripe webhook handler (mounted before express.json() in server.js).
 */
export async function stripeWebhookHandler(req, res) {
  try {
    const secret = String(process.env.STRIPE_WEBHOOK_SECRET || '').trim();
    const sig = req.headers['stripe-signature'];

    if (!secret) {
      return res.status(503).json({ error: 'STRIPE_WEBHOOK_SECRET is not configured.' });
    }
    if (!verifyStripeWebhookSignature(req.body, sig, secret)) {
      return res.status(400).json({ error: 'Invalid Stripe webhook signature.' });
    }

    const event = JSON.parse(Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body));
    const result = await handleStripeWebhookEvent(event);
    return res.json({ received: true, ...result });
  } catch (err) {
    console.error('[Stripe Webhook Error]', err.message);
    return res.status(400).json({ error: 'Webhook processing failed.' });
  }
}

export default router;
