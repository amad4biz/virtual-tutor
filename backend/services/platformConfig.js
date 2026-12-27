import pool from '../config/mysql.js';

const CACHE_TTL_MS = 15_000;
const CONFIG_SETTING_KEY = 'platform_feature_config_v1';

export const MODULE_DEFINITIONS = [
  {
    key: 'math',
    label: 'Math Helper & Twin Problems',
    category: 'module',
    route: '/math',
    icon: '🧮',
    description: 'K–6 math concept library, visual audio chalkboards, Socratic hints, and Twin Problems.',
    defaultEnabled: true,
    defaultAccess: 'free',
  },
  {
    key: 'reading',
    label: 'Read-Aloud Coach & Stories',
    category: 'module',
    route: '/reading',
    icon: '📖',
    description: 'Grade-filtered story library, read-aloud coaching, phonics feedback, and story quizzes.',
    defaultEnabled: true,
    defaultAccess: 'free',
  },
  {
    key: 'quests',
    label: 'Daily Quests & Spelling Bee',
    category: 'module',
    route: '/quests',
    icon: '⚡',
    description: 'Daily math fluency sprints, adaptive spelling bee, and custom parent word lists.',
    defaultEnabled: true,
    defaultAccess: 'free',
  },
  {
    key: 'finance',
    label: 'Money Smarts (Kids Finance)',
    category: 'module',
    route: '/finance',
    icon: '💰',
    description: 'Interactive coin counter, savings jar planner, lemonade stand simulator, and money lessons.',
    defaultEnabled: true,
    defaultAccess: 'paid',
  },
  {
    key: 'islamic_studies',
    label: 'Islamic Studies & Daily Hifz',
    category: 'module',
    route: '/islam',
    icon: '🌙',
    description: '28-letter Arabic Alphabet studio with tracing, daily 1–2 ayat Quran memorization with repetition & Muallim audio, K–6 Islamic lessons, and Daily Duas.',
    defaultEnabled: false,
    defaultAccess: 'free',
  },
  {
    key: 'coding',
    label: 'Code Lab (Kids Logic & Coding)',
    category: 'module',
    route: '/coding',
    icon: '💻',
    description: 'K–6 visual block-coding Owl Grid puzzles covering sequencing, loops, smart conditionals, and bug-hunting.',
    defaultEnabled: false,
    defaultAccess: 'free',
  },
  {
    key: 'rewards',
    label: 'Star Shop, Badges & Prizes',
    category: 'module',
    route: '/rewards',
    icon: '🛍️',
    description: 'Mascot outfits, trophy shelf badges, and parent-created Family Prize Challenges.',
    defaultEnabled: true,
    defaultAccess: 'free',
  },
  {
    key: 'ai_homework_scan',
    label: 'AI Homework Photo Scanner',
    category: 'ai',
    route: '/math',
    icon: '📸',
    description: 'Upload or photograph a math worksheet for Gemini Vision analysis and instant Twin Problems.',
    defaultEnabled: true,
    defaultAccess: 'paid',
  },
  {
    key: 'ai_story_maker',
    label: 'Custom AI Story Creator',
    category: 'ai',
    route: '/reading',
    icon: '✨',
    description: 'Generate brand-new K–6 stories tailored to a child’s topic and active phonics gap.',
    defaultEnabled: true,
    defaultAccess: 'paid',
  },
  {
    key: 'ai_mini_lesson',
    label: 'Teach Me First Mini-Lessons',
    category: 'ai',
    route: '/math',
    icon: '🎓',
    description: 'On-demand illustrated voice mini-lessons before attempting a tricky problem or story.',
    defaultEnabled: true,
    defaultAccess: 'paid',
  },
  {
    key: 'ai_hifz_recitation_check',
    label: 'AI Hifz Recitation Check',
    category: 'ai',
    route: '/islam',
    icon: '🎙️',
    description: 'Show or hide the "Check My Recitation (AI)" button in Daily Hifz Quran memorization (local Record & Hear Myself remains available).',
    defaultEnabled: true,
    defaultAccess: 'free',
  },
  {
    key: 'elevenlabs_voice',
    label: 'ElevenLabs Natural Voice',
    category: 'ai',
    route: null,
    icon: '🔊',
    description: 'Natural ElevenLabs TTS narration (gracefully falls back to browser speech when disabled).',
    defaultEnabled: true,
    defaultAccess: 'free',
  },
];

const VALID_MODULE_KEYS = new Set(MODULE_DEFINITIONS.map((m) => m.key));

let settingsTableEnsured = false;
let cachedConfig = null;
let cachedAt = 0;

export function getDefaultPlatformConfig() {
  const modules = {};
  for (const def of MODULE_DEFINITIONS) {
    modules[def.key] = {
      enabled: def.defaultEnabled,
      access: def.defaultAccess,
    };
  }
  const envPaywall = String(process.env.STRIPE_ENFORCE_PAYWALL || 'false').toLowerCase() === 'true';
  const envTrialDays = Math.max(1, Math.min(30, Number(process.env.STRIPE_TRIAL_DAYS || 7)));

  return {
    paymentsEnabled: envPaywall,
    enforcePaywall: envPaywall,
    requireApprovalWhenFree: true,
    teacherSignupEnabled: false,
    islamicAccessMode: 'self_opt_in',
    trialDays: envTrialDays,
    modules,
    updatedAt: null,
  };
}

export function sanitizePlatformConfigPatch(current, patch = {}) {
  const base = current || getDefaultPlatformConfig();
  const nextPaymentsEnabled =
    patch.paymentsEnabled !== undefined ? Boolean(patch.paymentsEnabled) : Boolean(base.paymentsEnabled);

  // If payments are turned OFF globally, paywall enforcement automatically stays off until re-enabled.
  // When switching from Free Mode (OFF) to Paid Mode (ON), turn paywall enforcement ON by default.
  const turningPaymentsOn = !base.paymentsEnabled && nextPaymentsEnabled && patch.enforcePaywall === undefined;
  const rawEnforce = turningPaymentsOn
    ? true
    : patch.enforcePaywall !== undefined
    ? Boolean(patch.enforcePaywall)
    : Boolean(base.enforcePaywall);
  const nextEnforcePaywall = nextPaymentsEnabled ? rawEnforce : false;

  const nextRequireApprovalWhenFree =
    patch.requireApprovalWhenFree !== undefined
      ? Boolean(patch.requireApprovalWhenFree)
      : base.requireApprovalWhenFree !== undefined
      ? Boolean(base.requireApprovalWhenFree)
      : true;

  const nextTeacherSignupEnabled =
    patch.teacherSignupEnabled !== undefined
      ? Boolean(patch.teacherSignupEnabled)
      : Boolean(base.teacherSignupEnabled);

  const rawIslamicMode =
    patch.islamicAccessMode !== undefined
      ? String(patch.islamicAccessMode).trim().toLowerCase()
      : String(base.islamicAccessMode || 'self_opt_in').toLowerCase();
  const nextIslamicAccessMode = rawIslamicMode === 'admin_only' ? 'admin_only' : 'self_opt_in';

  const rawTrialDays =
    patch.trialDays !== undefined ? Number(patch.trialDays) : Number(base.trialDays || 7);
  const nextTrialDays = Number.isFinite(rawTrialDays)
    ? Math.max(1, Math.min(30, Math.round(rawTrialDays)))
    : 7;

  const nextModules = {};
  const incomingModules = patch.modules && typeof patch.modules === 'object' ? patch.modules : {};

  for (const def of MODULE_DEFINITIONS) {
    const prev = base.modules?.[def.key] || {
      enabled: def.defaultEnabled,
      access: def.defaultAccess,
    };
    const inc = incomingModules[def.key];
    const enabled =
      inc && inc.enabled !== undefined ? Boolean(inc.enabled) : Boolean(prev.enabled);
    const rawAccess = inc && inc.access !== undefined ? String(inc.access).toLowerCase() : prev.access;
    const access = rawAccess === 'paid' ? 'paid' : 'free';
    nextModules[def.key] = { enabled, access };
  }

  return {
    paymentsEnabled: nextPaymentsEnabled,
    enforcePaywall: nextEnforcePaywall,
    requireApprovalWhenFree: nextRequireApprovalWhenFree,
    teacherSignupEnabled: nextTeacherSignupEnabled,
    islamicAccessMode: nextIslamicAccessMode,
    trialDays: nextTrialDays,
    modules: nextModules,
    updatedAt: base.updatedAt || null,
  };
}

export function getModuleDefinition(moduleKey) {
  return MODULE_DEFINITIONS.find((m) => m.key === moduleKey) || null;
}

export function isValidModuleKey(moduleKey) {
  return VALID_MODULE_KEYS.has(moduleKey);
}

export function invalidatePlatformConfigCache() {
  cachedConfig = null;
  cachedAt = 0;
}

export async function ensurePlatformConfigTable() {
  if (settingsTableEnsured) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_settings (
      setting_key VARCHAR(64) NOT NULL,
      setting_value TEXT NOT NULL,
      updated_by INT UNSIGNED NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (setting_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // Ensure existing installations with VARCHAR(255) are widened to TEXT for JSON config payloads
  const [cols] = await pool.query(
    `SELECT DATA_TYPE
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'app_settings' AND COLUMN_NAME = 'setting_value'
     LIMIT 1`
  );
  if (cols.length > 0 && String(cols[0].DATA_TYPE || '').toLowerCase() === 'varchar') {
    await pool.query(`ALTER TABLE app_settings MODIFY COLUMN setting_value TEXT NOT NULL`);
  }
  settingsTableEnsured = true;
}

export async function getPlatformConfig({ bypassCache = false } = {}) {
  const now = Date.now();
  if (!bypassCache && cachedConfig && now - cachedAt < CACHE_TTL_MS) {
    return cachedConfig;
  }

  const defaults = getDefaultPlatformConfig();
  try {
    await ensurePlatformConfigTable();
    const [[row]] = await pool.query(
      `SELECT setting_value, updated_at FROM app_settings WHERE setting_key = ? LIMIT 1`,
      [CONFIG_SETTING_KEY]
    );
    if (!row?.setting_value) {
      cachedConfig = defaults;
      cachedAt = now;
      return defaults;
    }

    const parsed = JSON.parse(row.setting_value);
    const merged = sanitizePlatformConfigPatch(defaults, parsed);
    merged.updatedAt = row.updated_at || null;
    cachedConfig = merged;
    cachedAt = now;
    return merged;
  } catch (err) {
    console.warn('[PlatformConfig] Falling back to default config:', err?.message || err);
    return defaults;
  }
}

export async function updatePlatformConfig(patch = {}, updatedBy = null) {
  await ensurePlatformConfigTable();
  const current = await getPlatformConfig({ bypassCache: true });
  const next = sanitizePlatformConfigPatch(current, patch);

  const payloadToStore = {
    paymentsEnabled: next.paymentsEnabled,
    enforcePaywall: next.enforcePaywall,
    requireApprovalWhenFree: next.requireApprovalWhenFree,
    teacherSignupEnabled: next.teacherSignupEnabled,
    islamicAccessMode: next.islamicAccessMode,
    trialDays: next.trialDays,
    modules: next.modules,
  };

  await pool.query(
    `INSERT INTO app_settings (setting_key, setting_value, updated_by)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE
       setting_value = VALUES(setting_value),
       updated_by = VALUES(updated_by)`,
    [CONFIG_SETTING_KEY, JSON.stringify(payloadToStore), updatedBy || null]
  );

  invalidatePlatformConfigCache();
  return getPlatformConfig({ bypassCache: true });
}
