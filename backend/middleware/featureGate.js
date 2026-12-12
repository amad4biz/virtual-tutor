import pool from '../config/mysql.js';
import { resolveEffectiveRole } from './auth.js';
import { getSubscriptionStatus } from '../services/billingService.js';
import { getModuleDefinition, getPlatformConfig } from '../services/platformConfig.js';

/**
 * Pure access decision helper (used by requireFeature middleware & unit tests).
 */
export function evaluateFeatureAccess({ config, moduleKey, role = 'parent', isEntitled = true }) {
  const isStaff = role === 'owner' || role === 'admin';
  if (isStaff) {
    return { allowed: true, reason: 'staff_bypass' };
  }

  const def = getModuleDefinition(moduleKey);
  const label = def?.label || moduleKey;
  const mod = config?.modules?.[moduleKey];

  if (mod && mod.enabled === false) {
    return {
      allowed: false,
      statusCode: 403,
      code: 'MODULE_DISABLED',
      moduleKey,
      error: `${label} is temporarily disabled by the Tutor Balal administrator.`,
    };
  }

  const requiresPaid =
    Boolean(config?.paymentsEnabled) &&
    Boolean(config?.enforcePaywall) &&
    mod?.access === 'paid';

  if (requiresPaid && !isEntitled) {
    return {
      allowed: false,
      statusCode: 402,
      code: 'SUBSCRIPTION_REQUIRED',
      moduleKey,
      error: `${label} is a Family Pro module. Ask a parent to upgrade in the Parent Dashboard to unlock it.`,
    };
  }

  return { allowed: true, reason: 'ok' };
}

/**
 * Express middleware (after requireAuth): enforces admin-configured module enablement
 * and Free/Paid tier gating in real time.
 */
export function requireFeature(moduleKey) {
  return async function featureGateMiddleware(req, res, next) {
    try {
      const config = await getPlatformConfig();

      // Resolve fresh role (owner/admin always bypass locks for live testing)
      let role = req.parent?.role || 'parent';
      if (req.parent?.id) {
        const [[parentRow]] = await pool
          .query('SELECT id, email, role FROM parents WHERE id = ? LIMIT 1', [req.parent.id])
          .catch(() => [[]]);
        if (parentRow) {
          role = resolveEffectiveRole(parentRow);
          req.parent.role = role;
        }
      }

      if (role === 'owner' || role === 'admin') {
        return next();
      }

      const mod = config.modules?.[moduleKey];
      const needsSubscriptionCheck =
        mod?.enabled !== false &&
        Boolean(config.paymentsEnabled) &&
        Boolean(config.enforcePaywall) &&
        mod?.access === 'paid';

      let isEntitled = true;
      if (needsSubscriptionCheck && req.parent?.id) {
        const sub = await getSubscriptionStatus(req.parent.id, role);
        isEntitled = Boolean(sub.isEntitled);
      }

      const decision = evaluateFeatureAccess({ config, moduleKey, role, isEntitled });
      if (!decision.allowed) {
        return res.status(decision.statusCode).json({
          error: decision.error,
          code: decision.code,
          moduleKey: decision.moduleKey,
        });
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

/**
 * Express middleware for Stripe checkout/portal endpoints: ensures payments are enabled.
 */
export async function requirePaymentsEnabled(_req, res, next) {
  try {
    const config = await getPlatformConfig();
    if (!config.paymentsEnabled) {
      return res.status(403).json({
        error: 'Payments and paid subscriptions are currently turned off — enjoy all enabled Tutor Balal modules for free!',
        code: 'PAYMENTS_DISABLED',
      });
    }
    return next();
  } catch (err) {
    return next(err);
  }
}
