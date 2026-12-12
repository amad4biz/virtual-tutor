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
 * POST /api/billing/checkout
 * Starts a Stripe Checkout session (requires Parent PIN so kids can never start a purchase!).
 */
router.post('/checkout', requireAuth, requireParentPin, requirePaymentsEnabled, async (req, res, next) => {
  try {
    const interval = req.body?.interval === 'monthly' ? 'monthly' : 'annual';
    const [[parentRow]] = await pool.query(
      'SELECT id, email, name, role FROM parents WHERE id = ? LIMIT 1',
      [req.parent.id]
    );
    if (!parentRow) {
      return res.status(404).json({ error: 'Parent account not found.' });
    }
    const session = await createStripeCheckoutSession({
      parent: { ...parentRow, role: resolveEffectiveRole(parentRow) },
      interval,
    });
    return res.json(session);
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
