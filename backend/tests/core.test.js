import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

import { buildCuratedIslamicMiniLesson } from '../services/teacherExplainer.js';
import { CURATED_STORIES } from '../database/seedContent.js';
import {
  requireOwner,
  requireParentPin,
  resolveEffectiveRole,
  signParentPinToken,
} from '../middleware/auth.js';
import { evaluateFeatureAccess } from '../middleware/featureGate.js';
import { classifyFamilyEngagement } from '../routes/admin.js';
import { resolveProfileSwitchPinRequired } from '../routes/auth.js';
import { canAccessCodingLab } from '../routes/coding.js';
import { buildAssignmentSummary, canAccessIslamicStudies } from '../routes/islamic.js';
import { CODING_LEVELS, CODING_TRACKS } from '../data/codingCurriculum.js';
import {
  createConcurrencyLimiter,
  expandIslamicHonorificsForSpeech,
  shouldRetryElevenLabsStatus,
} from '../routes/tts.js';
import {
  buildAllowedOrigins,
  checkPinLockout,
  clearPinFailures,
  createCorsOptionsDelegate,
  createRateLimiter,
  normalizeOrigin,
  recordPinFailure,
  securityHeaders,
} from '../middleware/security.js';
import { parseGeminiJson } from '../services/aiCache.js';
import {
  detectAudioMimeType,
  normalizeGeminiAudioError,
  prepareAudioForGemini,
} from '../services/audioNormalizer.js';
import {
  buildStripeCouponName,
  getPlanCatalog,
  verifyStripeWebhookSignature,
} from '../services/billingService.js';
import { getEmailProviderStatus, parseRecipientEmails } from '../services/emailSender.js';
import {
  renderAccountApprovedEmail,
  renderAdminTestEmail,
  renderPasswordResetEmail,
  renderPendingSignupOwnerAlertEmail,
  renderVerifyEmail,
} from '../services/emailTemplates.js';
import { inferErrorSource, redactSensitiveText } from '../services/errorLogger.js';
import { ARABIC_ALPHABET } from '../data/arabicAlphabet.js';
import { ARABIC_READING_LEVELS } from '../data/arabicReadingLessons.js';
import { DAILY_DUAS, ISLAMIC_LESSONS } from '../data/islamicCurriculum.js';
import { FINANCE_LESSONS } from '../data/financeCurriculum.js';
import { CURATED_MATH_CONCEPTS, getStoryboardForConcept } from '../data/mathConcepts.js';
import {
  QURAN_HIFZ_SURAHS,
  buildAyahAudioUrl,
  buildDailyHifzMission,
  computeNextReviewIntervalDays,
} from '../data/quranHifzSurahs.js';
import {
  FINANCE_PRACTICE_DRILLS,
  SUPPORTED_FINANCE_GENERATOR_SLUGS,
  generateFinancePracticeDrillQuestions,
  generateFreshFinanceScenarios,
} from '../services/financeProblemGenerator.js';
import { buildArabicWordBreakdown, normalizeArabicToken } from '../services/hifzEvaluator.js';
import { buildFallbackLesson } from '../services/teacherExplainer.js';
import {
  SUPPORTED_MATH_GENERATOR_TAGS,
  generateFreshMathProblems,
} from '../services/mathProblemGenerator.js';
import {
  getDefaultPlatformConfig,
  sanitizePlatformConfigPatch,
} from '../services/platformConfig.js';
import {
  extractMissedReadingWords,
  renderParentProgressEmail,
  signUnsubscribeToken,
  verifyUnsubscribeToken,
} from '../services/parentReportBuilder.js';
import {
  buildDateWindowKeys,
  formatDateKeyInTimeZone,
  groupActivitiesByDay,
  sanitizeTimeZone,
} from '../services/dailyActivityBuilder.js';
import { buildWordBreakdown, isIslamicHonorificToken } from '../services/readingEvaluator.js';
import {
  BADGE_CATALOG,
  SHOP_CATALOG,
  isShopItemEquipped,
  mapStudentRow,
} from '../services/rewardsEngine.js';
import { validateAndRepairSlideVisual } from '../services/slideVisualValidator.js';
import { hashSecret, isHashedSecret, verifySecret } from '../utils/password.js';
import { QUIZ_PASS_THRESHOLD_PCT, evaluateQuizScore } from '../utils/quizScoring.js';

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

  const recipients = parseRecipientEmails('Parent1@Test.com, parent2@test.com, extra@test.com, fourth@test.com, bad');
  assert.deepEqual(recipients, ['parent1@test.com', 'parent2@test.com', 'extra@test.com']);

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

test('platformConfig sanitizes payments, trialDays, and per-module free/paid toggles', () => {
  const defaults = getDefaultPlatformConfig();
  assert.equal(defaults.modules.math.enabled, true);
  assert.equal(defaults.modules.finance.access, 'paid');

  // Turning paymentsEnabled OFF forces enforcePaywall OFF
  const off = sanitizePlatformConfigPatch(defaults, {
    paymentsEnabled: false,
    enforcePaywall: true,
    trialDays: 99,
    modules: {
      finance: { enabled: false, access: 'free' },
      reading: { access: 'paid' },
    },
  });
  assert.equal(off.paymentsEnabled, false);
  assert.equal(off.enforcePaywall, false);
  assert.equal(off.trialDays, 30);
  assert.equal(off.modules.finance.enabled, false);
  assert.equal(off.modules.finance.access, 'free');
  assert.equal(off.modules.reading.access, 'paid');

  // Switching from Free Mode (OFF) to Paid Mode (ON) defaults enforcePaywall to true
  const on = sanitizePlatformConfigPatch(off, { paymentsEnabled: true });
  assert.equal(on.paymentsEnabled, true);
  assert.equal(on.enforcePaywall, true);

  // Public teacher signup defaults OFF and can be toggled ON/OFF live
  assert.equal(defaults.teacherSignupEnabled, false);
  const teacherOn = sanitizePlatformConfigPatch(defaults, { teacherSignupEnabled: true });
  assert.equal(teacherOn.teacherSignupEnabled, true);
  const teacherOff = sanitizePlatformConfigPatch(teacherOn, { teacherSignupEnabled: false });
  assert.equal(teacherOff.teacherSignupEnabled, false);
});

test('featureGate enforces disabled modules, paid paywall, and staff bypass', () => {
  const cfg = sanitizePlatformConfigPatch(getDefaultPlatformConfig(), {
    paymentsEnabled: true,
    enforcePaywall: true,
    modules: {
      quests: { enabled: false, access: 'free' },
      finance: { enabled: true, access: 'paid' },
      math: { enabled: true, access: 'free' },
    },
  });

  // Disabled module blocked for parent, bypassed for owner
  const blockedDisabled = evaluateFeatureAccess({ config: cfg, moduleKey: 'quests', role: 'parent', isEntitled: true });
  assert.equal(blockedDisabled.allowed, false);
  assert.equal(blockedDisabled.statusCode, 403);
  assert.equal(blockedDisabled.code, 'MODULE_DISABLED');

  const staffBypass = evaluateFeatureAccess({ config: cfg, moduleKey: 'quests', role: 'owner', isEntitled: false });
  assert.equal(staffBypass.allowed, true);

  // Unsubscribed parents are blocked across modules when payments are enabled (anti-spam checkout gate)
  const blockedPaid = evaluateFeatureAccess({ config: cfg, moduleKey: 'finance', role: 'parent', isEntitled: false });
  assert.equal(blockedPaid.allowed, false);
  assert.equal(blockedPaid.statusCode, 402);
  assert.equal(blockedPaid.code, 'SUBSCRIPTION_REQUIRED');

  const blockedMathUnsub = evaluateFeatureAccess({ config: cfg, moduleKey: 'math', role: 'parent', isEntitled: false });
  assert.equal(blockedMathUnsub.allowed, false);
  assert.equal(blockedMathUnsub.statusCode, 402);
  assert.equal(blockedMathUnsub.code, 'SUBSCRIPTION_REQUIRED');

  const allowedPro = evaluateFeatureAccess({ config: cfg, moduleKey: 'finance', role: 'parent', isEntitled: true });
  assert.equal(allowedPro.allowed, true);

  const freeModeCfg = sanitizePlatformConfigPatch(cfg, { paymentsEnabled: false });
  const allowedWhenPaymentsOff = evaluateFeatureAccess({
    config: freeModeCfg,
    moduleKey: 'finance',
    role: 'parent',
    isEntitled: false,
  });
  assert.equal(allowedWhenPaymentsOff.allowed, true);
});

test('errorLogger redacts secrets and classifies error sources', () => {
  const scrubbed = redactSensitiveText(
    'Auth failed Bearer eyJhbGci.secret.sig with key sk_live_abc123456 and {"password":"MySecret123"}'
  );
  assert.equal(scrubbed.includes('eyJhbGci'), false);
  assert.equal(scrubbed.includes('sk_live_abc123456'), false);
  assert.equal(scrubbed.includes('MySecret123'), false);
  assert.ok(scrubbed.includes('[REDACTED]'));

  assert.equal(inferErrorSource('/api/billing/checkout', 'Stripe error'), 'billing');
  assert.equal(inferErrorSource('/api/homework/analyze', 'Gemini timeout'), 'ai');
  assert.equal(inferErrorSource('/api/dashboard/students', 'ECONNREFUSED MySQL'), 'db');
  assert.equal(inferErrorSource('/api/quests/generate', 'Unexpected'), 'api');
});

test('ElevenLabs TTS concurrency limiter & retry classifier protect voice playback', async () => {
  assert.equal(shouldRetryElevenLabsStatus(429, '{"detail":{"status":"too_many_concurrent_requests"}}'), true);
  assert.equal(shouldRetryElevenLabsStatus(503, 'Service unavailable'), true);
  assert.equal(shouldRetryElevenLabsStatus(429, '{"detail":{"status":"quota_exceeded"}}'), false);
  assert.equal(shouldRetryElevenLabsStatus(401, 'Unauthorized'), false);

  const runLimited = createConcurrencyLimiter(2);
  let active = 0;
  let maxObserved = 0;

  const results = await Promise.all(
    [1, 2, 3, 4, 5].map((n) =>
      runLimited(async () => {
        active += 1;
        maxObserved = Math.max(maxObserved, active);
        await new Promise((r) => setTimeout(r, 15));
        active -= 1;
        return n * 10;
      })
    )
  );

  assert.equal(maxObserved, 2);
  assert.deepEqual(results, [10, 20, 30, 40, 50]);
});

test('requireApprovalWhenFree defaults ON and engagement classifier segments families accurately', () => {
  const defaults = getDefaultPlatformConfig();
  assert.equal(defaults.requireApprovalWhenFree, true);

  const turnedOff = sanitizePlatformConfigPatch(defaults, { requireApprovalWhenFree: false });
  assert.equal(turnedOff.requireApprovalWhenFree, false);

  const now = Date.parse('2026-12-12T18:00:00Z');
  const twoDaysAgo = new Date(now - 2 * 86_400_000).toISOString();
  const fifteenDaysAgo = new Date(now - 15 * 86_400_000).toISOString();
  const fortyDaysAgo = new Date(now - 40 * 86_400_000).toISOString();

  assert.equal(
    classifyFamilyEngagement({ approvalStatus: 'pending', role: 'parent', nowMs: now }),
    'pending'
  );
  assert.equal(
    classifyFamilyEngagement({ approvalStatus: 'rejected', role: 'parent', nowMs: now }),
    'rejected'
  );
  // Owner always bypasses pending/rejected
  assert.equal(
    classifyFamilyEngagement({
      approvalStatus: 'pending',
      role: 'owner',
      sessions7d: 2,
      totalSessions: 2,
      lastActivityAt: twoDaysAgo,
      nowMs: now,
    }),
    'active'
  );
  // Active within 7 days
  assert.equal(
    classifyFamilyEngagement({
      approvalStatus: 'approved',
      sessions7d: 3,
      sessions30d: 3,
      totalSessions: 3,
      lastActivityAt: twoDaysAgo,
      nowMs: now,
    }),
    'active'
  );
  // Signed up and logged in once, but 0 lessons ever -> not_using
  assert.equal(
    classifyFamilyEngagement({
      approvalStatus: 'approved',
      sessions7d: 0,
      sessions30d: 0,
      totalSessions: 0,
      lastActivityAt: twoDaysAgo,
      nowMs: now,
    }),
    'not_using'
  );
  // Used 15 days ago -> cooling
  assert.equal(
    classifyFamilyEngagement({
      approvalStatus: 'approved',
      sessions7d: 0,
      sessions30d: 2,
      totalSessions: 5,
      lastActivityAt: fifteenDaysAgo,
      nowMs: now,
    }),
    'cooling'
  );
  // Dormant >30 days -> not_using
  assert.equal(
    classifyFamilyEngagement({
      approvalStatus: 'approved',
      sessions7d: 0,
      sessions30d: 0,
      totalSessions: 5,
      lastActivityAt: fortyDaysAgo,
      nowMs: now,
    }),
    'not_using'
  );
});

test('getEmailProviderStatus exposes replyTo and preview fallback cleanly', () => {
  const prevReply = process.env.EMAIL_REPLY_TO;
  const prevProv = process.env.EMAIL_PROVIDER;
  process.env.EMAIL_REPLY_TO = 'tutor@balalpoulo.com';
  process.env.EMAIL_PROVIDER = 'preview';
  try {
    const status = getEmailProviderStatus();
    assert.equal(status.provider, 'preview');
    assert.equal(status.configured, false);
    assert.equal(status.replyTo, 'tutor@balalpoulo.com');
  } finally {
    if (prevReply === undefined) delete process.env.EMAIL_REPLY_TO;
    else process.env.EMAIL_REPLY_TO = prevReply;
    if (prevProv === undefined) delete process.env.EMAIL_PROVIDER;
    else process.env.EMAIL_PROVIDER = prevProv;
  }
});

test('branded transactional email templates render HTML5 shell, escape XSS, and provide plain text', () => {
  const templates = [
    renderVerifyEmail({ parentName: '<script>x</script> Sarah', verifyUrl: 'https://tutor-api.balalpoulo.com/api/auth/verify-email?token=abc' }),
    renderPasswordResetEmail({ parentName: 'Sarah', resetUrl: 'https://tutor.balalpoulo.com/auth?resetToken=xyz' }),
    renderPendingSignupOwnerAlertEmail({ parentName: 'Sarah', parentEmail: 'sarah@example.com', childCount: 2, adminUrl: 'https://tutor.balalpoulo.com/admin' }),
    renderAccountApprovedEmail({ parentName: 'Sarah', loginUrl: 'https://tutor.balalpoulo.com/auth' }),
    renderAdminTestEmail({ provider: 'resend', fromAddress: 'Tutor Balal <tutor@balalpoulo.com>', replyTo: 'tutor@balalpoulo.com', sentAt: '2026-12-13T00:00:00Z' }),
  ];

  for (const tpl of templates) {
    assert.ok(tpl.subject.length > 5);
    assert.ok(tpl.html.startsWith('<!doctype html>'));
    assert.ok(tpl.html.includes('icon-192.png'));
    assert.ok(tpl.html.includes('Balal Poulo'));
    assert.equal(tpl.html.includes('<script>'), false);
    assert.ok(tpl.text.length > 20);
  }
});

test('Islamic Studies curriculum: 28 Arabic letters, all 38 Juz Amma + Al-Fatihah Hifz surahs, daily 1-2 ayat mission, and spaced review', () => {
  assert.equal(ARABIC_ALPHABET.length, 28);
  const nonConnectors = ARABIC_ALPHABET.filter((l) => l.nonConnector);
  assert.equal(nonConnectors.length, 6);
  for (const letter of ARABIC_ALPHABET) {
    assert.ok(letter.forms.isolated && letter.forms.initial && letter.forms.medial && letter.forms.final);
    assert.ok(letter.harakat.fatha.text && letter.harakat.kasra.text && letter.harakat.damma.text);
  }

  assert.equal(QURAN_HIFZ_SURAHS.length, 38);
  const surahNumbers = new Set(QURAN_HIFZ_SURAHS.map((s) => s.surahNumber));
  assert.equal(surahNumbers.size, 38);
  assert.ok(surahNumbers.has(1), 'Al-Fatihah (1) should be present');
  for (let n = 78; n <= 114; n++) {
    assert.ok(surahNumbers.has(n), `Juz Amma Surah ${n} should be present`);
  }
  let totalAyat = 0;
  for (const s of QURAN_HIFZ_SURAHS) {
    assert.ok(s.name && s.arabicName && s.slug && s.meaning);
    assert.ok(Array.isArray(s.ayat) && s.ayat.length > 0);
    s.ayat.forEach((a, idx) => {
      assert.equal(a.number, idx + 1, `Sequential ayah number in Surah ${s.surahNumber}`);
      assert.ok(a.arabic && a.transliteration && a.english, `Non-empty fields in ${s.surahNumber}:${a.number}`);
    });
    totalAyat += s.ayat.length;
  }
  assert.equal(totalAyat, 571, 'Al-Fatihah (7) + Juz Amma (564) should total 571 ayat');

  assert.ok(ISLAMIC_LESSONS.length >= 6);
  assert.ok(DAILY_DUAS.length >= 8);
  assert.equal(
    buildAyahAudioUrl(112, 1, 'husary_muallim'),
    'https://everyayah.com/data/Husary_Muallim_128kbps/112001.mp3'
  );
  assert.equal(
    buildAyahAudioUrl(78, 40, 'alafasy'),
    'https://everyayah.com/data/Alafasy_128kbps/078040.mp3'
  );

  // Spaced review schedule grows progressively
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((c) => computeNextReviewIntervalDays(c)),
    [1, 3, 7, 14, 30]
  );

  // Daily 2-ayat mission chains previous memorized ayat and flags due reviews
  const now = Date.parse('2026-12-13T16:00:00Z');
  const yesterday = new Date(now - 24 * 3600 * 1000).toISOString();
  const mission = buildDailyHifzMission({
    activeSurahNumber: 112, // Al-Ikhlas (4 ayat)
    dailyAyatGoal: 2,
    reciterId: 'husary_muallim',
    progressRows: [
      {
        surah_number: 112,
        ayah_number: 1,
        memorized: 1,
        repetitions: 5,
        review_count: 0,
        memorized_at: yesterday,
        next_review_at: yesterday,
      },
    ],
    nowMs: now,
  });

  assert.equal(mission.dailyAyatGoal, 2);
  assert.deepEqual(
    mission.todaysNewAyat.map((a) => a.number),
    [2, 3]
  );
  assert.deepEqual(
    mission.chainAyat.map((a) => a.number),
    [1, 2, 3]
  );
  assert.equal(mission.dueReviews.length, 1);
  assert.equal(mission.dueReviews[0].number, 1);

  // islamic_studies defaults OFF in platformConfig so families don't see it until Admin enables it
  const defaults = getDefaultPlatformConfig();
  assert.equal(defaults.modules.islamic_studies.enabled, false);
});

test('Hifz Arabic word breakdown normalizes Tashkeel and computes deterministic accuracy', () => {
  assert.equal(normalizeArabicToken('أَحَدٌ'), 'احد');
  assert.equal(normalizeArabicToken('الصَّمَدُ'), 'الصمد');

  const perfect = buildArabicWordBreakdown('قُلْ هُوَ اللَّهُ أَحَدٌ', 'قل هو الله احد', []);
  assert.equal(perfect.accuracyPct, 100);
  assert.equal(perfect.passed, true);
  assert.equal(perfect.wordBreakdown.length, 4);

  const partial = buildArabicWordBreakdown(
    'قُلْ هُوَ اللَّهُ أَحَدٌ',
    'قل هو الله',
    [{ expectedWord: 'أحد', status: 'skipped' }]
  );
  assert.equal(partial.accuracyPct, 75);
  assert.equal(partial.passed, true);
  assert.equal(partial.wordBreakdown[3].status, 'skipped');

  const silent = buildArabicWordBreakdown('قُلْ هُوَ اللَّهُ أَحَدٌ', '', []);
  assert.equal(silent.accuracyPct, 0);
  assert.equal(silent.passed, false);

  // Wrong words spoken must NOT pass even if Gemini omits needsPracticeWords
  const wrongAyah = buildArabicWordBreakdown('قُلْ هُوَ اللَّهُ أَحَدٌ', 'سلام عليكم', []);
  assert.equal(wrongAyah.accuracyPct, 0);
  assert.equal(wrongAyah.passed, false);
  assert.equal(wrongAyah.wordBreakdown[0].status, 'needs_practice');

  // Partial recitation without explicit needsPracticeWords still detects skipped words
  const omittedWords = buildArabicWordBreakdown('قُلْ هُوَ اللَّهُ أَحَدٌ', 'قل هو', []);
  assert.equal(omittedWords.accuracyPct, 50);
  assert.equal(omittedWords.passed, false);
  assert.equal(omittedWords.wordBreakdown[2].status, 'skipped');
  assert.equal(omittedWords.wordBreakdown[3].status, 'skipped');

  // Single Qaida word mismatch fails cleanly
  const wrongQaida = buildArabicWordBreakdown('كَتَبَ', 'قرأ', []);
  assert.equal(wrongQaida.accuracyPct, 0);
  assert.equal(wrongQaida.passed, false);
  assert.equal(wrongQaida.wordBreakdown[0].status, 'needs_practice');
});

test('Teacher mini-lesson supports grounded Islamic Hifz, Arabic Letter, Arabic Reading, and Islamic Lesson modes', () => {
  for (const mode of ['islamic_hifz', 'arabic_letter', 'arabic_reading', 'islamic_lesson']) {
    const lesson = buildFallbackLesson({
      mode,
      studentName: 'Aliou',
      topicTitle: 'Surah Al-Ikhlas',
      contextText: 'Sample context',
      simpler: false,
    });
    assert.ok(lesson.lessonTitle.length > 5);
    assert.ok(lesson.teacherVoiceScript.includes('Aliou'));
    assert.equal(lesson.visualSteps.length, 3);
    for (const step of lesson.visualSteps) {
      assert.equal(step.visual.type, 'word_chunks');
      assert.ok(Array.isArray(step.visual.chunks) && step.visual.chunks.length >= 2);
    }
  }
});

test('Parent Islamic assignment summary tracks assigned Surah, Qaida level, lesson completion, note, and lock', () => {
  const summary = buildAssignmentSummary({
    settings: {
      assignedSurahNumber: 112,
      assignedLessonSlug: 'g13-how-to-make-wudu',
      assignedQaidaId: 'qaida-2-fatha',
      assignedNote: 'Practice 3 times before dinner!',
      lockAssignment: true,
    },
    surahProgressSummary: [
      {
        surahNumber: 112,
        name: 'Surah Al-Ikhlas',
        emoji: '🌟',
        totalAyat: 4,
        memorizedCount: 2,
        completed: false,
      },
    ],
    completedLessons: new Set(['g13-how-to-make-wudu']),
    completedQaida: new Set(['qaida-2-fatha']),
  });

  assert.equal(summary.hasAssignment, true);
  assert.equal(summary.assignedSurahNumber, 112);
  assert.equal(summary.assignedSurahName, 'Surah Al-Ikhlas');
  assert.equal(summary.assignedSurahMemorized, 2);
  assert.equal(summary.assignedSurahTotal, 4);
  assert.equal(summary.assignedSurahCompleted, false);
  assert.equal(summary.assignedLessonSlug, 'g13-how-to-make-wudu');
  assert.equal(summary.assignedLessonCompleted, true);
  assert.equal(summary.assignedQaidaId, 'qaida-2-fatha');
  assert.equal(summary.assignedQaidaCompleted, true);
  assert.equal(summary.assignedNote, 'Practice 3 times before dinner!');
  assert.equal(summary.lockAssignment, true);

  const phraseOnlySummary = buildAssignmentSummary({
    settings: {
      assignedPhraseId: 'salah-tashahhud',
      lockAssignment: false,
    },
  });
  assert.equal(phraseOnlySummary.hasAssignment, true);
  assert.equal(phraseOnlySummary.assignedLessonSlug, 'g16-how-to-pray-step-by-step');
  assert.equal(phraseOnlySummary.assignedPhraseId, 'salah-tashahhud');
  assert.match(phraseOnlySummary.assignedPhraseLabel, /Tashahhud/i);
});

test('Arabic Reading (Qaida) curriculum provides 8 progressive letter-joining levels with valid words & quizzes', () => {
  assert.equal(ARABIC_READING_LEVELS.length, 8);
  for (let i = 0; i < ARABIC_READING_LEVELS.length; i++) {
    const level = ARABIC_READING_LEVELS[i];
    assert.equal(level.order, i + 1);
    assert.ok(level.id && level.title && level.ruleSummary);
    assert.ok(level.words.length >= 6);
    for (const word of level.words) {
      assert.ok(word.id && word.arabic && word.transliteration && word.meaning);
      assert.ok(word.pieces.length >= 2);
      for (const piece of word.pieces) {
        assert.ok(piece.arabic && piece.form && piece.sound);
      }
    }
    assert.equal(level.quiz.length, 4);
    for (const q of level.quiz) {
      assert.ok(q.audioArabic && q.choices.length === 4);
      assert.ok(q.choices.includes(q.correctChoice));
    }
  }
});

test('Inspiring Stories lessons include 8 authentic stories with moral takeaways, slides, and 4-question checks', () => {
  const stories = ISLAMIC_LESSONS.filter((l) => l.category === 'Inspiring Story');
  assert.equal(stories.length, 8);
  const slugs = new Set();
  for (const story of stories) {
    assert.ok(!slugs.has(story.slug), `Duplicate story slug: ${story.slug}`);
    slugs.add(story.slug);
    assert.ok(story.title && story.summary && story.moralTakeaway);
    assert.equal(story.slides.length, 4);
    for (const slide of story.slides) {
      assert.ok(slide.title && slide.arabic && slide.transliteration && slide.body);
    }
    assert.equal(story.questions.length, 4);
    for (const q of story.questions) {
      assert.ok(q.question && q.choices.length === 4 && q.choices.includes(q.correctChoice));
      assert.ok(q.hint && q.explanation);
    }
  }

  // Stories are directly assignable via Parent Dashboard assignment summary
  const summary = buildAssignmentSummary({
    settings: { assignedLessonSlug: 'story-bilal-first-adhan' },
    completedLessons: new Set(['story-bilal-first-adhan']),
  });
  assert.equal(summary.hasAssignment, true);
  assert.equal(summary.assignedLessonSlug, 'story-bilal-first-adhan');
  assert.equal(summary.assignedLessonCompleted, true);
});

test('Salah prayer lessons cover 5 daily prayer rakah counts, step-by-step postures/recitations, and quizzes', () => {
  const rakahLesson = ISLAMIC_LESSONS.find((l) => l.slug === 'g25-five-daily-prayers');
  assert.ok(rakahLesson);
  assert.equal(rakahLesson.slides.length, 5);
  assert.equal(rakahLesson.slides[0].quickChart.length, 5);
  assert.deepEqual(
    rakahLesson.slides[0].quickChart.map((x) => `${x.label}:${x.value}`),
    ['Fajr:2 Rak‘ahs', 'Dhuhr:4 Rak‘ahs', 'Asr:4 Rak‘ahs', 'Maghrib:3 Rak‘ahs', 'Isha:4 Rak‘ahs']
  );
  assert.equal(rakahLesson.questions.length, 5);
  for (const q of rakahLesson.questions) {
    assert.ok(q.choices.length === 4 && q.choices.includes(q.correctChoice));
  }

  const howToPray = ISLAMIC_LESSONS.find((l) => l.slug === 'g16-how-to-pray-step-by-step');
  assert.ok(howToPray);
  assert.equal(howToPray.slides.length, 7);
  assert.equal(howToPray.repeatLines.length, 9);
  assert.deepEqual(
    howToPray.repeatLines.map((ln) => ln.id),
    [
      'salah-takbir',
      'salah-qiyam',
      'salah-ruku',
      'salah-itidal',
      'salah-sujud',
      'salah-jalsah',
      'salah-tashahhud',
      'salah-salawat',
      'salah-salam',
    ]
  );
  for (const ln of howToPray.repeatLines) {
    assert.ok(ln.positionLabel && ln.imageUrl && ln.actionCue && ln.arabic && ln.transliteration && ln.meaning);
  }
  for (const slide of howToPray.slides) {
    assert.ok(slide.actionCue && slide.arabic && slide.transliteration && slide.body);
  }
  assert.equal(howToPray.questions.length, 6);
  for (const q of howToPray.questions) {
    assert.ok(q.choices.length === 4 && q.choices.includes(q.correctChoice));
  }
});

test('Worship Azan and Iqamat lessons include complete repeatLines, slides, and valid quizzes', () => {
  const azan = ISLAMIC_LESSONS.find((l) => l.slug === 'g16-azan-call-to-prayer');
  assert.ok(azan);
  assert.equal(azan.category, 'Worship');
  assert.equal(azan.repeatLines.length, 8);
  const fajrLine = azan.repeatLines.find((ln) => ln.arabic.includes('الصَّلَاةُ خَيْرٌ مِنَ النَّوْمِ'));
  assert.ok(fajrLine);
  assert.equal(fajrLine.fajrOnly, true);
  for (const ln of azan.repeatLines) {
    assert.ok(ln.id && ln.step > 0 && ln.arabic && ln.transliteration && ln.meaning && ln.repeatLabel);
  }
  assert.equal(azan.questions.length, 5);
  for (const q of azan.questions) {
    assert.ok(q.choices.length === 4 && q.choices.includes(q.correctChoice));
  }

  const iqamat = ISLAMIC_LESSONS.find((l) => l.slug === 'g16-iqamat-call-to-stand');
  assert.ok(iqamat);
  assert.equal(iqamat.category, 'Worship');
  assert.equal(iqamat.repeatLines.length, 8);
  assert.ok(iqamat.repeatLines.some((ln) => ln.arabic.includes('قَدْ قَامَتِ الصَّلَاةُ')));
  for (const ln of iqamat.repeatLines) {
    assert.ok(ln.id && ln.step > 0 && ln.arabic && ln.transliteration && ln.meaning && ln.repeatLabel);
  }
  assert.equal(iqamat.questions.length, 5);
  for (const q of iqamat.questions) {
    assert.ok(q.choices.length === 4 && q.choices.includes(q.correctChoice));
  }
});

test('Islamic Studies per-family opt-in hides module by default and allows opted-in families & staff', () => {
  assert.equal(canAccessIslamicStudies({ role: 'parent', islamicStudiesEnabled: false }), false);
  assert.equal(canAccessIslamicStudies({ role: 'parent' }), false);
  assert.equal(canAccessIslamicStudies({ role: 'parent', islamicStudiesEnabled: true }), true);
  assert.equal(canAccessIslamicStudies({ role: 'owner', islamicStudiesEnabled: false }), true);
  assert.equal(canAccessIslamicStudies({ role: 'admin', islamicStudiesEnabled: false }), true);

  const defCfg = getDefaultPlatformConfig();
  assert.equal(defCfg.islamicAccessMode, 'self_opt_in');
  assert.equal(defCfg.modules.ai_hifz_recitation_check.enabled, true);
  assert.equal(defCfg.modules.ai_hifz_recitation_check.access, 'free');

  const hiddenRecitationCfg = sanitizePlatformConfigPatch(defCfg, {
    modules: { ai_hifz_recitation_check: { enabled: false } },
  });
  assert.equal(hiddenRecitationCfg.modules.ai_hifz_recitation_check.enabled, false);
  const blockedEval = evaluateFeatureAccess({
    config: hiddenRecitationCfg,
    moduleKey: 'ai_hifz_recitation_check',
    role: 'parent',
    isEntitled: true,
  });
  assert.equal(blockedEval.allowed, false);
  assert.equal(blockedEval.code, 'MODULE_DISABLED');

  const adminOnlyCfg = sanitizePlatformConfigPatch(defCfg, { islamicAccessMode: 'admin_only' });
  assert.equal(adminOnlyCfg.islamicAccessMode, 'admin_only');
  const fallbackCfg = sanitizePlatformConfigPatch(adminOnlyCfg, { islamicAccessMode: 'invalid' });
  assert.equal(fallbackCfg.islamicAccessMode, 'self_opt_in');
});

test('Islamic honorifics expand cleanly for TTS and are never penalized in read-aloud evaluation', () => {
  assert.equal(
    expandIslamicHonorificsForSpeech('Prophet Nuh (AS) trusted Allah.'),
    'Prophet Nuh, alayhis-salaam, trusted Allah.'
  );
  assert.equal(
    expandIslamicHonorificsForSpeech('Bilal (RA) called the Adhan.'),
    'Bilal, radiyallahu anhu, called the Adhan.'
  );
  assert.equal(
    expandIslamicHonorificsForSpeech('Prophet Muhammad ﷺ smiled kindly.'),
    'Prophet Muhammad, sallallahu alayhi wa sallam, smiled kindly.'
  );
  assert.equal(
    expandIslamicHonorificsForSpeech('Prophet Muhammad ﷺ’s teaching about animals.'),
    "Prophet Muhammad's, sallallahu alayhi wa sallam, teaching about animals."
  );
  // Regular English word "as" must never be altered
  assert.equal(
    expandIslamicHonorificsForSpeech('As a young boy, he helped his family.'),
    'As a young boy, he helped his family.'
  );
  // Arabic-language TTS must pass through untouched
  assert.equal(
    expandIslamicHonorificsForSpeech('عَلَيْهِ السَّلَام (AS)', 'ar'),
    'عَلَيْهِ السَّلَام (AS)'
  );

  // Honorific token detection
  assert.equal(isIslamicHonorificToken('(AS)'), true);
  assert.equal(isIslamicHonorificToken('(RA),'), true);
  assert.equal(isIslamicHonorificToken('ﷺ'), true);
  assert.equal(isIslamicHonorificToken('ﷺ’s'), true);
  assert.equal(isIslamicHonorificToken('as'), false);
  assert.equal(isIslamicHonorificToken('As'), false);

  // Read-aloud scoring stays 100% accurate even if Gemini flags (AS), (RA), or ﷺ
  const expected =
    'Prophet Nuh (AS) trusted Allah and Bilal (RA) followed Prophet Muhammad ﷺ with courage.';
  const transcript =
    'Prophet Nuh trusted Allah and Bilal followed Prophet Muhammad with courage';
  const evalResult = buildWordBreakdown(expected, transcript, [
    { expectedWord: '(AS)', spokenWord: '', status: 'skipped' },
    { expectedWord: '(RA)', spokenWord: '', status: 'skipped' },
    { expectedWord: 'ﷺ', spokenWord: '', status: 'skipped' },
  ]);
  assert.equal(evalResult.accuracyPct, 100);
  assert.ok(evalResult.wordBreakdown.every((w) => w.status === 'correct'));
});

test('K-6 Math Curriculum provides 140 skills (20/grade) with storyboards, domains, and verified 4-choice generators', () => {
  assert.equal(CURATED_MATH_CONCEPTS.length, 140);
  assert.equal(SUPPORTED_MATH_GENERATOR_TAGS.length, 140);

  const validDomains = new Set([
    'Numbers & Place Value',
    'Operations',
    'Fractions & Decimals',
    'Geometry & Measurement',
    'Algebra, Ratios & Data',
  ]);
  const countsByGrade = new Map();
  const seenTags = new Set();

  for (const concept of CURATED_MATH_CONCEPTS) {
    assert.ok(!seenTags.has(concept.conceptTag), `Duplicate conceptTag: ${concept.conceptTag}`);
    seenTags.add(concept.conceptTag);
    countsByGrade.set(concept.gradeLevel, (countsByGrade.get(concept.gradeLevel) || 0) + 1);
    assert.ok(validDomains.has(concept.domain), `Invalid domain for ${concept.conceptTag}: ${concept.domain}`);
    assert.ok(
      SUPPORTED_MATH_GENERATOR_TAGS.includes(concept.conceptTag),
      `Missing generator for ${concept.conceptTag}`
    );

    const slides = getStoryboardForConcept(concept);
    assert.equal(slides.length, 3, `Expected 3 slides for ${concept.conceptTag}`);
    assert.equal(concept.socraticHints.length, 3, `Expected 3 hints for ${concept.conceptTag}`);

    // Run every generator 5 times to verify randomized math & unique choices
    for (let run = 0; run < 5; run++) {
      const probs = generateFreshMathProblems(concept.conceptTag, concept.gradeLevel);
      assert.equal(probs.length, 3, `Expected 3 problems for ${concept.conceptTag}`);
      for (const p of probs) {
        assert.ok(p.question && !p.question.includes('NaN') && !p.question.includes('undefined'), `Bad question in ${concept.conceptTag}`);
        assert.equal(p.choices.length, 4, `Expected 4 choices in ${concept.conceptTag}`);
        assert.equal(new Set(p.choices).size, 4, `Duplicate choices in ${concept.conceptTag}: ${JSON.stringify(p.choices)}`);
        assert.ok(p.choices.includes(p.correctChoice), `correctChoice missing from choices in ${concept.conceptTag}`);
      }
    }
  }

  for (let g = 0; g <= 6; g++) {
    assert.equal(countsByGrade.get(g), 20, `Expected 20 skills for Grade ${g}`);
  }
});

test('parseGeminiJson recovers cleanly from MAX_TOKENS truncation, fences, trailing commas, and raw newlines', () => {
  // 1. Markdown fences + trailing commas + raw newline inside string
  const fenced = '```json\n{"transcript":"Hello\nworld","misreadWords":[{"expectedWord":"world","spokenWord":"word","status":"mispronounced",},],}\n```';
  const p1 = parseGeminiJson(fenced);
  assert.equal(p1.transcript, 'Hello\nworld');
  assert.equal(p1.misreadWords.length, 1);
  assert.equal(p1.misreadWords[0].expectedWord, 'world');

  // 2. Truncated right after comma inside object ("Expected property name or '}' in JSON")
  const truncAfterPropComma =
    '{"transcript":"The cat sat on the mat","misreadWords":[{"expectedWord":"sat","spokenWord":"sit","status":"mispronounced"},{"expectedWord":"mat",';
  const p2 = parseGeminiJson(truncAfterPropComma);
  assert.equal(p2.transcript, 'The cat sat on the mat');
  assert.equal(p2.misreadWords.length, 2);
  assert.equal(p2.misreadWords[0].expectedWord, 'sat');
  assert.equal(p2.misreadWords[1].expectedWord, 'mat');

  // 3. Truncated mid-key or after colon on a newly opened array item -> drops incomplete item cleanly
  const truncMidKey =
    '{"transcript":"Once upon a time","misreadWords":[{"expectedWord":"upon","spokenWord":"up","status":"mispronounced"},{"expectedWo';
  const p3 = parseGeminiJson(truncMidKey);
  assert.equal(p3.misreadWords.length, 1);
  assert.equal(p3.misreadWords[0].expectedWord, 'upon');

  const truncAfterColon =
    '{"transcript":"Once upon a time","misreadWords":[{"expectedWord":';
  const p4 = parseGeminiJson(truncAfterColon);
  assert.deepEqual(p4.misreadWords, []);

  // 4. Truncated mid-string value with trailing escape backslash
  const truncMidValue =
    '{"transcript":"She read \\"bright\\" today","focusPhonicsRule":"igh trigraph\\';
  const p5 = parseGeminiJson(truncMidValue);
  assert.equal(p5.focusPhonicsRule, 'igh trigraph');
});

test('buildStripeCouponName always stays within Stripe 40-character coupon name limit', () => {
  assert.equal(
    buildStripeCouponName('VIP50', 50, 'repeating', 3),
    'Tutor Balal VIP50 (50% off 3mo)'
  );
  for (let len = 3; len <= 32; len++) {
    const code = 'A'.repeat(len);
    for (const dur of ['forever', 'once', 'repeating']) {
      const name = buildStripeCouponName(code, 100, dur, 12);
      assert.ok(name.length > 0 && name.length <= 40, `Coupon name exceeded 40 chars (${name.length}): ${name}`);
    }
  }
});

test('audioNormalizer detects Safari MP4/WebM magic bytes, rejects empty clips with 400, and translates Gemini 400 media errors', async () => {
  // 1. Safari MP4 bytes mislabeled as audio/webm are detected as audio/mp4
  const fakeMp4 = Buffer.alloc(32);
  fakeMp4.write('ftypmp42', 4, 'ascii');
  assert.equal(detectAudioMimeType(fakeMp4, 'audio/webm'), 'audio/mp4');

  // 2. WebM EBML header with codec params strips codec params cleanly
  const fakeWebm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(detectAudioMimeType(fakeWebm, 'video/webm;codecs=opus'), 'audio/webm');

  // 3. Empty or tiny header-only upload throws friendly 400 before calling Gemini
  await assert.rejects(
    () => prepareAudioForGemini(Buffer.alloc(80), 'audio/webm'),
    (err) => err.statusCode === 400 && err.message.includes('too short')
  );

  // 4. Valid 0.25s 16kHz mono PCM WAV passes prepareAudioForGemini (with or without local ffmpeg)
  const sampleCount = 4000; // 0.25s @ 16kHz
  const dataBytes = sampleCount * 2;
  const wavBuf = Buffer.alloc(44 + dataBytes);
  wavBuf.write('RIFF', 0, 'ascii');
  wavBuf.writeUInt32LE(36 + dataBytes, 4);
  wavBuf.write('WAVE', 8, 'ascii');
  wavBuf.write('fmt ', 12, 'ascii');
  wavBuf.writeUInt32LE(16, 16);
  wavBuf.writeUInt16LE(1, 20); // PCM
  wavBuf.writeUInt16LE(1, 22); // Mono
  wavBuf.writeUInt32LE(16000, 24);
  wavBuf.writeUInt32LE(32000, 28);
  wavBuf.writeUInt16LE(2, 32);
  wavBuf.writeUInt16LE(16, 34);
  wavBuf.write('data', 36, 'ascii');
  wavBuf.writeUInt32LE(dataBytes, 40);
  const prepared = await prepareAudioForGemini(wavBuf, 'application/octet-stream');
  assert.equal(prepared.mimeType, 'audio/wav');
  assert.ok(prepared.buffer.length >= 44 + 4800);

  // 5. Gemini 400 INVALID_ARGUMENT media error converts to friendly 400 instead of 500
  const rawApiErr = new Error(
    '{"error":{"code":400,"message":"Unable to process input: the file or media data is empty, corrupted, or malformed.","status":"INVALID_ARGUMENT"}}'
  );
  rawApiErr.status = 400;
  const friendly = normalizeGeminiAudioError(rawApiErr);
  assert.equal(friendly.statusCode, 400);
  assert.ok(!friendly.message.includes('INVALID_ARGUMENT'));
});

test('Expanded Star Shop provides 75 unique rewards across 6 multi-slot categories with valid rarities and backward-compatible keys', () => {
  assert.equal(SHOP_CATALOG.length, 75);
  assert.equal(BADGE_CATALOG.length, 14);

  const validCategories = new Set(['vehicle', 'toy', 'pet', 'owl_accessory', 'avatar', 'theme']);
  const validRarities = new Set(['starter', 'cool', 'epic', 'legendary']);
  const seenKeys = new Set();
  const countsByCategory = new Map();

  for (const item of SHOP_CATALOG) {
    assert.ok(!seenKeys.has(item.itemKey), `Duplicate shop itemKey: ${item.itemKey}`);
    seenKeys.add(item.itemKey);
    assert.ok(validCategories.has(item.category), `Invalid category on ${item.itemKey}: ${item.category}`);
    assert.ok(validRarities.has(item.rarity), `Invalid rarity on ${item.itemKey}: ${item.rarity}`);
    assert.ok(item.name && item.emoji && item.description, `Missing text on ${item.itemKey}`);
    assert.ok(Number.isInteger(item.costStars) && item.costStars >= 0, `Invalid costStars on ${item.itemKey}`);
    countsByCategory.set(item.category, (countsByCategory.get(item.category) || 0) + 1);
  }

  // Original 10 keys remain intact for existing family accounts
  for (const legacyKey of [
    'classic_cap',
    'wizard_hat',
    'star_shades',
    'astronaut_helmet',
    'super_cape',
    'golden_crown',
    'avatar_dragon',
    'avatar_butterfly',
    'avatar_dino',
    'avatar_octopus',
  ]) {
    assert.ok(seenKeys.has(legacyKey), `Missing legacy itemKey: ${legacyKey}`);
  }

  assert.equal(countsByCategory.get('vehicle'), 17);
  assert.equal(countsByCategory.get('toy'), 18);
  assert.equal(countsByCategory.get('pet'), 11);
  assert.equal(countsByCategory.get('owl_accessory'), 12);
  assert.equal(countsByCategory.get('avatar'), 10);
  assert.equal(countsByCategory.get('theme'), 7);

  const student = mapStudentRow({
    id: 7,
    parent_id: 1,
    name: 'Amadou',
    grade_level: 3,
    avatar_emoji: '🦁',
    avatar_color: '#2563EB',
    stars_total: 420,
    stars_balance: 180,
    equipped_owl_item: 'rocket_jetpack',
    equipped_vehicle: 'vehicle_rocket',
    equipped_toy: 'toy_robo_trex',
    equipped_pet: 'pet_star_dragon',
    equipped_theme: 'theme_moonbase',
    current_streak_days: 9,
  });

  assert.equal(student.equippedVehicleEmoji, '🚀');
  assert.equal(student.equippedToyEmoji, '🦖');
  assert.equal(student.equippedPetEmoji, '🐲');
  assert.equal(
    isShopItemEquipped(student, SHOP_CATALOG.find((i) => i.itemKey === 'vehicle_rocket')),
    true
  );
  assert.equal(
    isShopItemEquipped(student, SHOP_CATALOG.find((i) => i.itemKey === 'toy_robo_trex')),
    true
  );
  assert.equal(
    isShopItemEquipped(student, SHOP_CATALOG.find((i) => i.itemKey === 'theme_moonbase')),
    true
  );
});

test('CORS policy allows API_PUBLIC_URL, APP_PUBLIC_URL, same-origin requests, and returns 403 on untrusted origins', () => {
  assert.equal(normalizeOrigin('https://tutor-api.balalpoulo.com/api/health'), 'https://tutor-api.balalpoulo.com');
  assert.equal(normalizeOrigin('capacitor://localhost/'), 'capacitor://localhost');

  const allowed = buildAllowedOrigins({
    CORS_ORIGIN: 'https://tutor.balalpoulo.com,capacitor://localhost',
    APP_PUBLIC_URL: 'https://tutor.balalpoulo.com/',
    API_PUBLIC_URL: 'https://tutor-api.balalpoulo.com',
    RAILWAY_PUBLIC_DOMAIN: 'professor-owl-api-production.up.railway.app',
  });

  assert.equal(allowed.has('https://tutor.balalpoulo.com'), true);
  assert.equal(allowed.has('https://tutor-api.balalpoulo.com'), true);
  assert.equal(allowed.has('https://professor-owl-api-production.up.railway.app'), true);
  assert.equal(allowed.has('capacitor://localhost'), true);

  const delegate = createCorsOptionsDelegate(allowed);

  // Configured API_PUBLIC_URL origin is allowed
  delegate(
    { headers: { origin: 'https://tutor-api.balalpoulo.com', host: 'tutor-api.balalpoulo.com' }, protocol: 'https' },
    (err, opts) => {
      assert.equal(err, null);
      assert.equal(opts.origin, true);
      assert.equal(opts.credentials, true);
    }
  );

  // Same-origin via X-Forwarded-Host / X-Forwarded-Proto is allowed even if not in CORS_ORIGIN
  const minimalDelegate = createCorsOptionsDelegate(new Set(['https://tutor.balalpoulo.com']));
  minimalDelegate(
    {
      headers: {
        origin: 'https://tutor-api.balalpoulo.com',
        'x-forwarded-host': 'tutor-api.balalpoulo.com',
        'x-forwarded-proto': 'https',
      },
      protocol: 'http',
    },
    (err, opts) => {
      assert.equal(err, null);
      assert.equal(opts.origin, true);
    }
  );

  // Untrusted cross-origin request is rejected with 403 Forbidden (never a 500 server error)
  delegate(
    { headers: { origin: 'https://evil.example.com', host: 'tutor-api.balalpoulo.com' }, protocol: 'https' },
    (err) => {
      assert.ok(err instanceof Error);
      assert.equal(err.statusCode, 403);
      assert.equal(err.code, 'CORS_NOT_ALLOWED');
    }
  );
});

test('Money Smarts curriculum provides 35 lessons (5/grade), 35 scenario generators, and 28 10-question practice drills (4/grade)', () => {
  assert.equal(FINANCE_LESSONS.length, 35);
  assert.equal(SUPPORTED_FINANCE_GENERATOR_SLUGS.length, 35);
  assert.equal(FINANCE_PRACTICE_DRILLS.length, 28);

  const lessonsByGrade = new Map();
  const seenLessonSlugs = new Set();

  for (const lesson of FINANCE_LESSONS) {
    assert.ok(!seenLessonSlugs.has(lesson.slug), `Duplicate finance lesson slug: ${lesson.slug}`);
    seenLessonSlugs.add(lesson.slug);
    lessonsByGrade.set(lesson.gradeLevel, (lessonsByGrade.get(lesson.gradeLevel) || 0) + 1);
    assert.equal(lesson.storyboard.length, 3, `Expected 3 slides for ${lesson.slug}`);
    assert.equal(lesson.scenarios.length, 4, `Expected 4 scenarios for ${lesson.slug}`);
    assert.ok(
      SUPPORTED_FINANCE_GENERATOR_SLUGS.includes(lesson.slug),
      `Missing scenario generator for ${lesson.slug}`
    );

    for (let run = 0; run < 3; run++) {
      const fresh = generateFreshFinanceScenarios(lesson.slug, lesson.gradeLevel);
      assert.equal(fresh.length, 4, `Expected 4 fresh scenarios for ${lesson.slug}`);
      for (const s of fresh) {
        assert.ok(
          s.question && !s.question.includes('NaN') && !s.question.includes('undefined'),
          `Invalid scenario question in ${lesson.slug}`
        );
        assert.equal(s.choices.length, 4, `Expected 4 choices in ${lesson.slug}`);
        assert.equal(new Set(s.choices).size, 4, `Duplicate choices in ${lesson.slug}`);
        assert.ok(
          s.choices.includes(s.correctChoice),
          `correctChoice missing from choices in ${lesson.slug}`
        );
      }
    }
  }

  for (let g = 0; g <= 6; g++) {
    assert.equal(lessonsByGrade.get(g), 5, `Expected 5 finance lessons for Grade ${g}`);
  }

  const drillsByGrade = new Map();
  const seenDrillSlugs = new Set();

  for (const drill of FINANCE_PRACTICE_DRILLS) {
    assert.ok(!seenDrillSlugs.has(drill.slug), `Duplicate finance drill slug: ${drill.slug}`);
    seenDrillSlugs.add(drill.slug);
    drillsByGrade.set(drill.gradeLevel, (drillsByGrade.get(drill.gradeLevel) || 0) + 1);
    for (const src of drill.sourceSlugs) {
      assert.ok(seenLessonSlugs.has(src), `Drill ${drill.slug} references unknown lesson ${src}`);
    }
    const questions = generateFinancePracticeDrillQuestions(
      drill.slug,
      drill.gradeLevel,
      drill.questionCount
    );
    assert.equal(questions.length, 10, `Expected 10 questions for drill ${drill.slug}`);
    for (const q of questions) {
      assert.equal(q.choices.length, 4, `Expected 4 choices in drill ${drill.slug}`);
      assert.equal(new Set(q.choices).size, 4, `Duplicate choices in drill ${drill.slug}`);
      assert.ok(q.choices.includes(q.correctChoice), `correctChoice missing in drill ${drill.slug}`);
    }
  }

  for (let g = 0; g <= 6; g++) {
    assert.equal(drillsByGrade.get(g), 4, `Expected 4 finance practice drills for Grade ${g}`);
  }
});

test('teacher role resolution, engagement classification, and student classroomGroup mapping', () => {
  assert.equal(resolveEffectiveRole({ email: 'ms.smith@school.edu', role: 'teacher' }), 'teacher');
  assert.equal(resolveEffectiveRole({ email: 'parent@example.com', role: 'parent' }), 'parent');
  assert.equal(resolveEffectiveRole({ email: 'admin@example.com', role: 'admin' }), 'admin');
  assert.equal(resolveEffectiveRole({ email: 'owner@example.com', role: 'owner' }), 'owner');

  // Pending teacher self-signup is classified as pending; approved active teacher is active
  assert.equal(
    classifyFamilyEngagement({ role: 'teacher', approvalStatus: 'pending', sessions7d: 0 }),
    'pending'
  );
  assert.equal(
    classifyFamilyEngagement({ role: 'teacher', approvalStatus: 'approved', sessions7d: 3, totalSessions: 3 }),
    'active'
  );

  // Student row maps optional classroom_group cleanly
  const mapped = mapStudentRow({
    id: 42,
    parent_id: 9,
    name: 'Amina',
    grade_level: 3,
    classroom_group: 'Reading Group A',
    avatar_emoji: '🦊',
    avatar_color: '#2563EB',
    stars_total: 15,
    stars_balance: 15,
    current_streak_days: 2,
  });
  assert.equal(mapped.classroomGroup, 'Reading Group A');
  assert.equal(mapped.name, 'Amina');
});

test('Grades 4, 5, and 6 curated reading passages meet upper-elementary word counts and have 4 valid questions each', () => {
  const minWordsByGrade = { 4: 95, 5: 115, 6: 135 };
  for (const grade of [4, 5, 6]) {
    const stories = CURATED_STORIES.filter((s) => s.gradeLevel === grade);
    assert.equal(stories.length, 4, `Expected 4 curated stories for Grade ${grade}`);
    for (const story of stories) {
      const wordCount = story.text.trim().split(/\s+/).filter(Boolean).length;
      assert.ok(
        wordCount >= minWordsByGrade[grade],
        `Grade ${grade} story "${story.slug}" has ${wordCount} words (expected >= ${minWordsByGrade[grade]})`
      );
      assert.equal(story.questions.length, 4, `Expected 4 questions for "${story.slug}"`);
      for (const q of story.questions) {
        assert.equal(q.choices.length, 4, `Expected 4 choices in "${story.slug}"`);
        assert.ok(q.choices.includes(q.correctChoice), `correctChoice missing in "${story.slug}"`);
      }
    }
  }
});

test('Teach Me First curated Islamic mini-lessons cover every step of Salah, 5 Daily Prayers, Wudu, and 5 Pillars', () => {
  const salah = buildCuratedIslamicMiniLesson({
    topicTitle: 'How to Pray Salah: What to Do & What to Read',
    studentName: 'Maya',
  });
  assert.ok(salah);
  assert.equal(salah.visualSteps.length, 7);
  const salahAllText = salah.visualSteps.map((s) => `${s.heading} ${s.detail}`).join(' ');
  for (const term of ['Takbir', 'Qiyam', 'Ruku', 'I‘tidal', 'Sujud', 'Tashahhud', 'Salam']) {
    assert.ok(salahAllText.includes(term), `Salah mini-lesson should cover ${term}`);
  }

  const daily = buildCuratedIslamicMiniLesson({
    topicTitle: 'The 5 Daily Prayers & How Many Rak‘ahs',
    studentName: 'Maya',
  });
  assert.ok(daily);
  assert.equal(daily.visualSteps.length, 4);
  const dailyText = daily.visualSteps.map((s) => `${s.heading} ${s.detail}`).join(' ');
  for (const prayer of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) {
    assert.ok(dailyText.includes(prayer), `5 Daily Prayers mini-lesson should cover ${prayer}`);
  }

  const wudu = buildCuratedIslamicMiniLesson({
    topicTitle: 'How to Make Wudu (Step-by-Step)',
    studentName: 'Maya',
  });
  assert.ok(wudu);
  assert.equal(wudu.visualSteps.length, 5);
  const wuduText = wudu.visualSteps.map((s) => `${s.heading} ${s.detail}`).join(' ');
  for (const step of ['Bismillah', 'Hands', 'Mouth', 'Nose', 'Face', 'Elbows', 'Head', 'Ears', 'Feet']) {
    assert.ok(wuduText.includes(step), `Wudu mini-lesson should cover ${step}`);
  }

  const pillars = buildCuratedIslamicMiniLesson({
    topicTitle: 'The Five Pillars of Islam',
    studentName: 'Maya',
  });
  assert.ok(pillars);
  assert.equal(pillars.visualSteps.length, 5);
  const pillarsText = pillars.visualSteps.map((s) => `${s.heading} ${s.detail}`).join(' ');
  for (const pillar of ['Shahadah', 'Salah', 'Zakah', 'Sawm', 'Hajj']) {
    assert.ok(pillarsText.includes(pillar), `Five Pillars mini-lesson should cover ${pillar}`);
  }
});

test('Character-building reading stories provide 8 read-aloud Akhlaq/Adab stories with moral takeaways and 4 questions each', () => {
  const charStories = ISLAMIC_LESSONS.filter((l) => l.readingStory === true);
  assert.equal(charStories.length, 8);
  for (const story of charStories) {
    assert.ok(
      story.category.includes('Character') || story.category.includes('Manners'),
      `Expected Character/Manners category on ${story.slug}`
    );
    assert.ok(story.moralTakeaway && story.moralTakeaway.length > 20, `Missing moralTakeaway in ${story.slug}`);
    assert.equal(story.slides.length, 4, `Expected 4 story parts in ${story.slug}`);
    const totalWords = story.slides
      .map((s) => s.body)
      .join(' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    assert.ok(totalWords >= 120, `Story ${story.slug} has ${totalWords} words (expected >= 120)`);
    assert.equal(story.questions.length, 4, `Expected 4 questions in ${story.slug}`);
    for (const q of story.questions) {
      assert.equal(q.choices.length, 4);
      assert.ok(q.choices.includes(q.correctChoice));
    }
  }
});

test('Profile switch Parent PIN lock defaults ON for families, OFF for teachers, and respects explicit overrides', () => {
  assert.equal(resolveProfileSwitchPinRequired({ role: 'parent' }), true);
  assert.equal(resolveProfileSwitchPinRequired({ role: 'parent', profile_switch_pin_required: 1 }), true);
  assert.equal(resolveProfileSwitchPinRequired({ role: 'parent', profile_switch_pin_required: 0 }), false);
  assert.equal(resolveProfileSwitchPinRequired({ role: 'teacher' }), false);
  assert.equal(resolveProfileSwitchPinRequired({ role: 'teacher', profile_switch_pin_required: 1 }), true);
  assert.equal(resolveProfileSwitchPinRequired({ role: 'owner' }), true);
});

test('Code Lab defaults OFF globally, enforces per-family opt-in, and validates all 16 K-6 puzzles', () => {
  const defaults = getDefaultPlatformConfig();
  assert.equal(defaults.modules.coding.enabled, false);
  assert.equal(canAccessCodingLab({ role: 'parent', codingEnabled: false }), false);
  assert.equal(canAccessCodingLab({ role: 'parent', codingEnabled: true }), true);
  assert.equal(canAccessCodingLab({ role: 'owner', codingEnabled: false }), true);
  assert.equal(canAccessCodingLab({ role: 'admin', codingEnabled: false }), true);

  assert.equal(CODING_TRACKS.length, 4);
  assert.equal(CODING_LEVELS.length, 16);
  for (const lvl of CODING_LEVELS) {
    assert.ok(lvl.rows >= 4 && lvl.cols >= 4);
    assert.ok(lvl.start.r >= 0 && lvl.start.r < lvl.rows);
    assert.ok(lvl.start.c >= 0 && lvl.start.c < lvl.cols);
    assert.ok(lvl.stars.length >= 1);
    const wallSet = new Set(lvl.walls.map((w) => `${w.r},${w.c}`));
    assert.ok(!wallSet.has(`${lvl.start.r},${lvl.start.c}`), `Start on wall in ${lvl.id}`);
    for (const s of lvl.stars) {
      assert.ok(s.r >= 0 && s.r < lvl.rows && s.c >= 0 && s.c < lvl.cols);
      assert.ok(!wallSet.has(`${s.r},${s.c}`), `Star on wall in ${lvl.id}`);
    }
    assert.ok(lvl.allowedBlocks.length >= 2 && lvl.parMoves >= 1);
  }
});

test('dailyActivityBuilder handles IANA timezones, DST-safe windows, and cross-subject grouping', () => {
  assert.equal(sanitizeTimeZone('America/New_York'), 'America/New_York');
  assert.equal(sanitizeTimeZone('Invalid/Zone'), 'UTC');
  assert.equal(sanitizeTimeZone(''), 'UTC');

  // 01:30 UTC on Jan 2 is 8:30 PM on Jan 1 in America/New_York (UTC-5)
  assert.equal(formatDateKeyInTimeZone('2027-01-02T01:30:00.000Z', 'America/New_York'), '2027-01-01');
  assert.equal(formatDateKeyInTimeZone('2027-01-02T01:30:00.000Z', 'UTC'), '2027-01-02');

  const now = new Date('2027-01-02T01:45:00.000Z'); // Still Jan 1 at 8:45 PM EST
  const windowKeys = buildDateWindowKeys(7, 'America/New_York', now);
  assert.equal(windowKeys.length, 7);
  assert.equal(windowKeys[0], '2027-01-01');
  assert.equal(windowKeys[1], '2026-12-31');
  assert.equal(windowKeys[6], '2026-12-26');

  const grouped = groupActivitiesByDay({
    studentId: 1,
    days: 7,
    timeZone: 'America/New_York',
    now,
    mathRows: [
      {
        id: 10,
        concept_tag: 'grade3_multiplication_arrays',
        concept_title: 'Multiplication Arrays',
        detected_problem_summary: '3 x 4 arrays',
        hints_used: 1,
        is_completed: 1,
        stars_earned: 5,
        created_at: '2027-01-02T01:10:00.000Z',
        completed_at: '2027-01-02T01:15:00.000Z',
      },
    ],
    readingRows: [
      {
        id: 20,
        passage_title: 'The Lantern in the Maple Tree',
        accuracy_pct: 93.33,
        wpm: 84,
        focus_phonics_rule: 'Silent E',
        word_breakdown_json: JSON.stringify([
          { expectedWord: 'maple', spokenWord: 'map', status: 'mispronounced' },
          { expectedWord: 'branch', spokenWord: '', status: 'skipped' },
          { expectedWord: 'gate', spokenWord: 'gate', status: 'correct' },
        ]),
        stars_earned: 6,
        created_at: '2027-01-02T01:30:00.000Z',
      },
    ],
    questRows: [
      {
        id: 30,
        quest_type: 'spelling_bee',
        score_correct: 4,
        total_questions: 5,
        stars_earned: 5,
        details_json: JSON.stringify([
          { word: 'volcano', correct: false },
          { word: 'island', correct: true },
        ]),
        created_at: '2026-12-31T20:00:00.000Z', // Dec 31 3:00 PM EST (Yesterday)
      },
    ],
    financeRows: [
      {
        id: 40,
        lesson_slug: 'g3-needs-wants',
        lesson_title: 'Needs vs. Wants',
        score_correct: 3,
        total_questions: 3,
        stars_earned: 8,
        created_at: '2026-12-31T21:00:00.000Z',
      },
    ],
    codingRows: [
      {
        id: 50,
        level_id: 'seq-1-straight-hop',
        completed: 1,
        best_moves: 2,
        attempts: 1,
        stars_earned: 20,
        updated_at: '2027-01-02T00:30:00.000Z', // Jan 1 7:30 PM EST
      },
    ],
    islamicRows: [
      {
        id: 60,
        item_type: 'letter',
        item_key: 'alif',
        mastered: 1,
        practice_count: 2,
        updated_at: '2027-01-01T18:00:00.000Z', // Jan 1 1:00 PM EST
      },
    ],
    hifzRows: [
      {
        id: 70,
        surah_number: 108,
        ayah_number: 1,
        memorized: 1,
        repetitions: 3,
        review_count: 0,
        memorized_at: '2027-01-01T17:00:00.000Z',
        last_reviewed_at: '2027-01-01T17:00:00.000Z',
      },
    ],
    badgeRows: [
      {
        badge_key: 'bookworm',
        title: 'Bookworm',
        icon_emoji: '📚',
        earned_at: '2027-01-02T01:31:00.000Z',
      },
    ],
  });

  assert.equal(grouped.todayKey, '2027-01-01');
  assert.equal(grouped.activeDaysCount, 2);
  assert.equal(grouped.totalActivitiesInPeriod, 7);
  assert.equal(grouped.lastActiveDateKey, '2027-01-01');

  const today = grouped.days[0];
  assert.equal(today.isToday, true);
  assert.equal(today.totalActivities, 5);
  assert.equal(today.starsEarned, 31); // 5 math + 6 reading + 20 coding
  assert.equal(today.subjectCounts.math, 1);
  assert.equal(today.subjectCounts.reading, 1);
  assert.equal(today.subjectCounts.coding, 1);
  assert.equal(today.subjectCounts.islamic, 2);
  assert.equal(today.badgesEarned.length, 1);
  assert.equal(today.badgesEarned[0].title, 'Bookworm');

  // Reverse chronological within day: Reading (01:30Z) should come before Math (01:15Z)
  assert.equal(today.items[0].category, 'reading');
  assert.ok(today.items[0].highlightNote.includes('maple'));
  assert.ok(today.items[0].highlightNote.includes('branch'));
  assert.equal(today.items[1].category, 'math');
  assert.equal(today.items[1].highlightNote, 'Used 1 hint');

  const yesterday = grouped.days[1];
  assert.equal(yesterday.isYesterday, true);
  assert.equal(yesterday.totalActivities, 2);
  assert.equal(yesterday.starsEarned, 13); // 5 spelling + 8 finance
  const spellingItem = yesterday.items.find((i) => i.category === 'quests');
  assert.ok(spellingItem);
  assert.ok(spellingItem.highlightNote.includes('volcano'));
});

test('evaluateQuizScore enforces 75% threshold cleanly and all K-6 curricula have >= 4 valid quiz questions', () => {
  assert.equal(QUIZ_PASS_THRESHOLD_PCT, 75);

  // 4-question quizzes: 3/4 (75%) passes, 2/4 (50%) fails
  assert.deepEqual(evaluateQuizScore({ scoreCorrect: 2, totalQuestions: 4 }), {
    passed: false,
    scorePct: 50,
    requiredScorePct: 75,
  });
  assert.deepEqual(evaluateQuizScore({ scoreCorrect: 3, totalQuestions: 4 }), {
    passed: true,
    scorePct: 75,
    requiredScorePct: 75,
  });
  // 5-question quests: 3/5 (60%) fails, 4/5 (80%) passes
  assert.equal(evaluateQuizScore({ scoreCorrect: 3, totalQuestions: 5 }).passed, false);
  assert.equal(evaluateQuizScore({ scoreCorrect: 4, totalQuestions: 5 }).passed, true);
  // 6-question lessons: 4/6 (67%) fails, 5/6 (83%) passes
  assert.equal(evaluateQuizScore({ scoreCorrect: 4, totalQuestions: 6 }).passed, false);
  assert.equal(evaluateQuizScore({ scoreCorrect: 5, totalQuestions: 6 }).passed, true);
  // 10-question drills: 7/10 (70%) fails, 8/10 (80%) passes
  assert.equal(evaluateQuizScore({ scoreCorrect: 7, totalQuestions: 10 }).passed, false);
  assert.equal(evaluateQuizScore({ scoreCorrect: 8, totalQuestions: 10 }).passed, true);
  // Percentage mode
  assert.equal(evaluateQuizScore({ scorePct: 74 }).passed, false);
  assert.equal(evaluateQuizScore({ scorePct: 75 }).passed, true);

  // Verify every curated reading story (all 28 K-6) and every Islamic lesson (all 25) has >= 4 valid questions
  assert.equal(CURATED_STORIES.length, 28);
  for (const s of CURATED_STORIES) {
    assert.equal(s.questions.length, 4, `Expected 4 questions in story ${s.slug}`);
    for (const q of s.questions) {
      assert.equal(q.choices.length, 4);
      assert.ok(q.choices.includes(q.correctChoice), `Missing correctChoice in story ${s.slug}`);
    }
  }
  for (const l of ISLAMIC_LESSONS) {
    assert.ok(l.questions.length >= 4, `Expected >= 4 questions in Islamic lesson ${l.slug}`);
    for (const q of l.questions) {
      assert.equal(q.choices.length, 4);
      assert.ok(q.choices.includes(q.correctChoice), `Missing correctChoice in Islamic lesson ${l.slug}`);
    }
  }

  // Verify dailyActivityBuilder marks < 75% quiz attempts as NOT completed with Needs 75% label
  const grouped = groupActivitiesByDay({
    studentId: 1,
    days: 7,
    timeZone: 'UTC',
    now: new Date('2027-01-01T18:00:00.000Z'),
    questRows: [
      {
        id: 90,
        quest_type: 'math_fluency',
        score_correct: 3,
        total_questions: 5,
        stars_earned: 0,
        created_at: '2027-01-01T15:00:00.000Z',
      },
    ],
    financeRows: [
      {
        id: 91,
        lesson_slug: 'k-coins-and-dollars',
        lesson_title: 'Meet Coins & Dollar Bills',
        score_correct: 2,
        total_questions: 4,
        stars_earned: 0,
        created_at: '2027-01-01T16:00:00.000Z',
      },
    ],
  });
  const today = grouped.days[0];
  assert.equal(today.totalActivities, 2);
  assert.equal(today.completedActivities, 0);
  assert.equal(today.items[0].isCompleted, false);
  assert.ok(today.items[0].outcomeLabel.includes('Needs 75%'));
  assert.equal(today.items[1].isCompleted, false);
  assert.ok(today.items[1].outcomeLabel.includes('Needs 75%'));
});
