import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

import {
  requireOwner,
  requireParentPin,
  resolveEffectiveRole,
  signParentPinToken,
} from '../middleware/auth.js';
import {
  checkPinLockout,
  clearPinFailures,
  createRateLimiter,
  recordPinFailure,
  securityHeaders,
} from '../middleware/security.js';
import { getPlanCatalog, verifyStripeWebhookSignature } from '../services/billingService.js';
import { parseRecipientEmails } from '../services/emailSender.js';
import { generateFreshFinanceScenarios } from '../services/financeProblemGenerator.js';
import { generateFreshMathProblems } from '../services/mathProblemGenerator.js';
import {
  extractMissedReadingWords,
  renderParentProgressEmail,
  signUnsubscribeToken,
  verifyUnsubscribeToken,
} from '../services/parentReportBuilder.js';
import { buildWordBreakdown } from '../services/readingEvaluator.js';
import { validateAndRepairSlideVisual } from '../services/slideVisualValidator.js';
import { hashSecret, isHashedSecret, verifySecret } from '../utils/password.js';

function makeMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    removeHeader(k) {
      delete this.headers[k.toLowerCase()];
    },
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('scrypt secret hashing & timing-safe verification', () => {
  const hashed = hashSecret('OwlTutor123!');
  assert.equal(isHashedSecret(hashed), true);
  assert.equal(verifySecret('OwlTutor123!', hashed), true);
  assert.equal(verifySecret('WrongPass!', hashed), false);
  assert.equal(verifySecret('1234', '1234'), true);
});

test('Parent PIN JWT token & requireParentPin middleware', () => {
  const res1 = makeMockRes();
  let nextCalled = false;
  requireParentPin({ headers: {}, parent: { id: 1 } }, res1, () => {
    nextCalled = true;
  });
  assert.equal(res1.statusCode, 403);
  assert.equal(res1.body?.code, 'PARENT_PIN_REQUIRED');
  assert.equal(nextCalled, false);

  const token = signParentPinToken(1);
  const res2 = makeMockRes();
  requireParentPin({ headers: { 'x-parent-pin-token': token }, parent: { id: 2 } }, res2, () => {
    nextCalled = true;
  });
  assert.equal(res2.statusCode, 403);
  assert.equal(nextCalled, false);

  const res3 = makeMockRes();
  requireParentPin({ headers: { 'x-parent-pin-token': token }, parent: { id: 1 } }, res3, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});

test('Owner/Admin role resolution & requireOwner guard', () => {
  assert.equal(resolveEffectiveRole({ id: 1, email: 'a@b.com', role: 'owner' }), 'owner');
  assert.equal(resolveEffectiveRole({ id: 2, email: 'c@d.com', role: 'admin' }), 'admin');
  assert.equal(resolveEffectiveRole({ id: 3, email: 'e@f.com', role: 'parent' }), 'parent');

  const prev = process.env.OWNER_EMAILS;
  process.env.OWNER_EMAILS = 'founder@professorowl.app';
  try {
    assert.equal(resolveEffectiveRole({ id: 9, email: 'founder@professorowl.app', role: 'parent' }), 'owner');
  } finally {
    process.env.OWNER_EMAILS = prev || '';
  }

  const resAdmin = makeMockRes();
  let ok = false;
  requireOwner({ parent: { id: 2, role: 'admin' } }, resAdmin, () => {
    ok = true;
  });
  assert.equal(resAdmin.statusCode, 403);
  assert.equal(ok, false);

  const resOwner = makeMockRes();
  requireOwner({ parent: { id: 1, role: 'owner' } }, resOwner, () => {
    ok = true;
  });
  assert.equal(ok, true);
});

test('security headers, rate limiter, and 5-attempt PIN lockout', () => {
  const res = makeMockRes();
  let called = false;
  securityHeaders({ secure: true }, res, () => {
    called = true;
  });
  assert.equal(called, true);
  assert.equal(res.headers['x-frame-options'], 'DENY');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');

  const limiter = createRateLimiter({ windowMs: 60_000, max: 2, keyPrefix: 'unit' });
  let passed = 0;
  for (let i = 0; i < 3; i++) {
    const r = makeMockRes();
    limiter({ ip: '10.0.0.1' }, r, () => {
      passed++;
    });
    if (i === 2) assert.equal(r.statusCode, 429);
  }
  assert.equal(passed, 2);

  const testParentId = 888_888;
  clearPinFailures(testParentId);
  for (let i = 1; i <= 4; i++) {
    assert.equal(recordPinFailure(testParentId).locked, false);
  }
  assert.equal(recordPinFailure(testParentId).locked, true);
  assert.equal(checkPinLockout(testParentId).locked, true);
  clearPinFailures(testParentId);
  assert.equal(checkPinLockout(testParentId).locked, false);
});

test('Stripe webhook HMAC-SHA256 verification & plan catalog', () => {
  const secret = 'whsec_unit_test_secret';
  const payload = JSON.stringify({ id: 'evt_test_1', type: 'checkout.session.completed' });
  const ts = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', secret).update(`${ts}.${payload}`).digest('hex');

  assert.equal(verifyStripeWebhookSignature(Buffer.from(payload), `t=${ts},v1=${sig}`, secret), true);
  assert.equal(
    verifyStripeWebhookSignature(Buffer.from(payload), `t=${ts},v1=${'0'.repeat(64)}`, secret),
    false
  );

  const staleTs = ts - 600;
  const staleSig = crypto.createHmac('sha256', secret).update(`${staleTs}.${payload}`).digest('hex');
  assert.equal(
    verifyStripeWebhookSignature(Buffer.from(payload), `t=${staleTs},v1=${staleSig}`, secret),
    false
  );

  const catalog = getPlanCatalog();
  assert.equal(catalog.plans.length, 2);
});

test('deterministic reading word breakdown & accuracy calculation', () => {
  const res = buildWordBreakdown(
    'Maya hung a bright paper lantern',
    'Maya hung a bright paper lanter',
    [{ expectedWord: 'lantern', spokenWord: 'lanter', status: 'mispronounced' }]
  );
  assert.equal(res.wordBreakdown.length, 6);
  assert.equal(res.wordBreakdown[5].status, 'mispronounced');
  assert.equal(res.accuracyPct, Math.round((5 / 6) * 100));

  const silent = buildWordBreakdown('Pip is a pup', '', []);
  assert.equal(silent.accuracyPct, 0);
  assert.equal(silent.wordBreakdown.every((w) => w.status === 'skipped'), true);
});

test('slide visual validator repairs mismatched dimensions and emojis', () => {
  const repairedMult = validateAndRepairSlideVisual(
    { type: 'multiplication_array', rows: 9, cols: 9, itemEmoji: '⭐', label: '3 rows of 4 apples' },
    'Picture 3 equal rows of 4 apples!'
  );
  assert.equal(repairedMult.rows, 3);
  assert.equal(repairedMult.cols, 4);
  assert.equal(repairedMult.itemEmoji, '🍎');

  const repairedDiv = validateAndRepairSlideVisual(
    { type: 'division_groups', total: 13, groups: 3, label: 'Share fairly' },
    'Share cookies into 3 baskets'
  );
  assert.equal(repairedDiv.total % repairedDiv.groups, 0);
});

test('parent progress email report escapes HTML and parses missed words & recipients', () => {
  const missed = extractMissedReadingWords([
    {
      passage_title: 'Maple Tree',
      word_breakdown_json: JSON.stringify([
        { expectedWord: 'lantern', spokenWord: 'lanter', status: 'mispronounced' },
        { expectedWord: 'glow', spokenWord: 'glow', status: 'correct' },
      ]),
    },
  ]);
  assert.equal(missed.length, 1);
  assert.equal(missed[0].expectedWord, 'lantern');

  const recipients = parseRecipientEmails('Parent1@Test.com, parent2@test.com, extra@test.com, bad');
  assert.deepEqual(recipients, ['parent1@test.com', 'parent2@test.com']);

  const unsub = signUnsubscribeToken(7);
  assert.equal(verifyUnsubscribeToken(unsub), 7);
  assert.equal(verifyUnsubscribeToken('tampered'), null);

  const email = renderParentProgressEmail({
    periodDays: 7,
    periodLabel: 'Weekly',
    parent: { id: 1, name: 'Jordan <script>alert(1)</script>', email: 'j@test.com' },
    children: [],
  });
  assert.equal(email.html.includes('<script>'), false);
  assert.equal(email.html.includes('&lt;script&gt;'), true);
});

test('deterministic math & finance generators produce verified 4-choice problems across K-6', () => {
  for (let grade = 0; grade <= 6; grade++) {
    const mathProblems = generateFreshMathProblems('unknown_fallback', grade);
    assert.ok(mathProblems.length >= 3);
    for (const p of mathProblems) {
      assert.equal(p.choices.length, 4);
      assert.equal(new Set(p.choices).size, 4);
      assert.ok(p.choices.includes(p.correctChoice));
    }

    const finProblems = generateFreshFinanceScenarios('unknown_fallback', grade);
    assert.ok(finProblems.length >= 3);
    for (const f of finProblems) {
      assert.equal(f.choices.length, 4);
      assert.equal(new Set(f.choices).size, 4);
      assert.ok(f.choices.includes(f.correctChoice));
    }
  }
});
