import pool from '../config/mysql.js';
import { ARABIC_LETTER_MAP } from '../data/arabicAlphabet.js';
import { ARABIC_READING_LEVEL_MAP } from '../data/arabicReadingLessons.js';
import { CODING_LEVEL_MAP, CODING_TRACKS } from '../data/codingCurriculum.js';
import { DAILY_DUAS, ISLAMIC_LESSONS } from '../data/islamicCurriculum.js';
import { HIFZ_SURAH_MAP } from '../data/quranHifzSurahs.js';
import { QUIZ_PASS_THRESHOLD_PCT, evaluateQuizScore } from '../utils/quizScoring.js';

const CODING_TRACK_MAP = new Map(CODING_TRACKS.map((t) => [t.id, t]));
const ISLAMIC_LESSON_MAP = new Map(ISLAMIC_LESSONS.map((l) => [l.slug, l]));
const DAILY_DUA_MAP = new Map(DAILY_DUAS.map((d) => [d.id, d]));

function safeJsonParse(value, fallback = []) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

async function safeOptionalQuery(sql, params) {
  try {
    const [rows] = await pool.query(sql, params);
    return rows;
  } catch (err) {
    if (err?.code === 'ER_NO_SUCH_TABLE') {
      return [];
    }
    throw err;
  }
}

/**
 * Validates an IANA timezone string safely (falling back to 'UTC').
 */
export function sanitizeTimeZone(rawTz) {
  const candidate = String(rawTz || '').trim();
  if (!candidate || candidate.length > 64) {
    return 'UTC';
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return 'UTC';
  }
}

/**
 * Formats any timestamp into a local calendar key 'YYYY-MM-DD' in the given IANA timezone.
 */
export function formatDateKeyInTimeZone(dateInput, timeZone = 'UTC') {
  if (!dateInput) return null;
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return null;

  const tz = sanitizeTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  if (!year || !month || !day) return null;
  return `${year}-${month}-${day}`;
}

/**
 * Builds an array of `days` consecutive 'YYYY-MM-DD' keys ending on local Today (newest first).
 * Uses UTC calendar arithmetic on the local today key so DST transitions never skip or duplicate a day.
 */
export function buildDateWindowKeys(days = 14, timeZone = 'UTC', now = new Date()) {
  const safeDays = Math.max(1, Math.min(30, Math.round(Number(days) || 14)));
  const tz = sanitizeTimeZone(timeZone);
  const todayKey = formatDateKeyInTimeZone(now, tz);
  if (!todayKey) return [];

  const [y, m, d] = todayKey.split('-').map(Number);
  const keys = [];
  for (let i = 0; i < safeDays; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d - i));
    const yy = String(dt.getUTCFullYear()).padStart(4, '0');
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    keys.push(`${yy}-${mm}-${dd}`);
  }
  return keys;
}

function toIsoString(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function extractReadingTrickyWords(wordBreakdownJson) {
  const items = safeJsonParse(wordBreakdownJson, []);
  if (!Array.isArray(items)) return [];
  const seen = new Set();
  const missed = [];
  for (const w of items) {
    if (!w || (w.status !== 'mispronounced' && w.status !== 'skipped')) continue;
    const expected = String(w.expectedWord || '').trim();
    if (!expected) continue;
    const norm = expected.toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '') || expected.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    missed.push(expected.replace(/^[^a-zA-Z0-9']+|[^a-zA-Z0-9']+$/g, '') || expected);
  }
  return missed;
}

function extractSpellingMissedWords(detailsJson) {
  const items = safeJsonParse(detailsJson, []);
  if (!Array.isArray(items)) return [];
  const seen = new Set();
  const missed = [];
  for (const item of items) {
    if (!item || item.correct) continue;
    const word = String(item.word || '').trim();
    if (!word) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    missed.push(word);
  }
  return missed;
}

function formatWordListNote(prefix, words, limit = 4) {
  if (!words.length) return null;
  const shown = words.slice(0, limit).join(', ');
  const extra = words.length > limit ? ` +${words.length - limit} more` : '';
  return `${prefix}: ${shown}${extra}`;
}

function emptySubjectCounts() {
  return {
    math: 0,
    reading: 0,
    quests: 0,
    finance: 0,
    coding: 0,
    islamic: 0,
  };
}

/**
 * Pure normalization & day-bucketing function (100% unit-testable without MySQL).
 */
export function groupActivitiesByDay({
  studentId = 0,
  days = 14,
  timeZone = 'UTC',
  now = new Date(),
  mathRows = [],
  readingRows = [],
  questRows = [],
  financeRows = [],
  codingRows = [],
  islamicRows = [],
  hifzRows = [],
  badgeRows = [],
}) {
  const tz = sanitizeTimeZone(timeZone);
  const safeDays = Math.max(1, Math.min(30, Math.round(Number(days) || 14)));
  const dateKeys = buildDateWindowKeys(safeDays, tz, now);
  const todayKey = dateKeys[0] || formatDateKeyInTimeZone(now, tz);
  const yesterdayKey = dateKeys[1] || null;

  const bucketMap = new Map();
  for (const key of dateKeys) {
    bucketMap.set(key, {
      dateKey: key,
      isToday: key === todayKey,
      isYesterday: key === yesterdayKey,
      totalActivities: 0,
      completedActivities: 0,
      starsEarned: 0,
      subjectCounts: emptySubjectCounts(),
      badgesEarned: [],
      items: [],
    });
  }

  const pushActivity = (timestampValue, item) => {
    const iso = toIsoString(timestampValue);
    if (!iso) return;
    const dateKey = formatDateKeyInTimeZone(iso, tz);
    const bucket = dateKey ? bucketMap.get(dateKey) : null;
    if (!bucket) return;

    bucket.items.push({ ...item, timestamp: iso });
    bucket.totalActivities += 1;
    if (item.isCompleted) {
      bucket.completedActivities += 1;
    }
    if (typeof item.starsEarned === 'number' && item.starsEarned > 0) {
      bucket.starsEarned += item.starsEarned;
    }
    if (bucket.subjectCounts[item.category] !== undefined) {
      bucket.subjectCounts[item.category] += 1;
    }
  };

  // 1. Math Practice & Homework Sessions
  for (const row of mathRows) {
    const isCompleted = Boolean(row.is_completed);
    const hintsUsed = Number(row.hints_used || 0);
    const stars = Number(row.stars_earned || 0);
    const ts = row.completed_at || row.created_at;
    pushActivity(ts, {
      id: `math-${row.id}`,
      category: 'math',
      categoryLabel: 'Math',
      emoji: '🧮',
      title: row.concept_title || row.concept_tag || 'Math Practice',
      subtitle: row.detected_problem_summary || null,
      highlightNote:
        hintsUsed > 0
          ? `Used ${hintsUsed} ${hintsUsed === 1 ? 'hint' : 'hints'}`
          : !isCompleted
            ? 'Started — not finished yet'
            : null,
      outcomeLabel: isCompleted ? 'Completed' : 'In Progress',
      outcomeTone: isCompleted ? 'green' : 'gold',
      isCompleted,
      starsEarned: stars,
    });
  }

  // 2. Read-Aloud Coach Sessions
  for (const row of readingRows) {
    const accuracy = Math.round(Number(row.accuracy_pct || 0));
    const wpm = Math.round(Number(row.wpm || 0));
    const trickyWords = extractReadingTrickyWords(row.word_breakdown_json);
    const stars = Number(row.stars_earned || 0);
    pushActivity(row.created_at, {
      id: `reading-${row.id}`,
      category: 'reading',
      categoryLabel: 'Read-Aloud',
      emoji: '📖',
      title: row.passage_title || 'Read-Aloud Story',
      subtitle: row.focus_phonics_rule ? `Focus: ${row.focus_phonics_rule}` : null,
      highlightNote: formatWordListNote('Tricky words', trickyWords, 4),
      outcomeLabel: `${accuracy}% • ${wpm} WPM`,
      outcomeTone: accuracy >= 90 ? 'green' : accuracy >= 75 ? 'teal' : 'gold',
      isCompleted: true,
      starsEarned: stars,
    });
  }

  // 3. Daily Skill Quests (Math Fluency Sprint & Audio Spelling Bee)
  for (const row of questRows) {
    const isSpelling = row.quest_type === 'spelling_bee';
    const score = Number(row.score_correct || 0);
    const total = Math.max(1, Number(row.total_questions || 5));
    const { passed, scorePct: pct } = evaluateQuizScore({ scoreCorrect: score, totalQuestions: total });
    const missedWords = isSpelling ? extractSpellingMissedWords(row.details_json) : [];
    const stars = Number(row.stars_earned || 0);
    pushActivity(row.created_at, {
      id: `quest-${row.id}`,
      category: 'quests',
      categoryLabel: isSpelling ? 'Spelling Bee' : 'Math Sprint',
      emoji: isSpelling ? '🐝' : '⚡',
      title: isSpelling ? 'Audio Spelling Bee' : '5-Minute Math Fluency Sprint',
      subtitle: isSpelling && missedWords.length === 0 && score === total
        ? 'Spelled every word right!'
        : null,
      highlightNote: isSpelling
        ? formatWordListNote('Retry words', missedWords, 4)
        : !passed
          ? `Needs ${QUIZ_PASS_THRESHOLD_PCT}%+ to complete`
          : null,
      outcomeLabel: passed ? `${score}/${total} (${pct}%)` : `${score}/${total} (${pct}% • Needs ${QUIZ_PASS_THRESHOLD_PCT}%)`,
      outcomeTone: passed ? (pct >= 90 ? 'green' : 'blue') : 'coral',
      isCompleted: passed,
      starsEarned: stars,
    });
  }

  // 4. Money Smarts (Personal Finance)
  for (const row of financeRows) {
    const score = Number(row.score_correct || 0);
    const total = Math.max(1, Number(row.total_questions || 4));
    const { passed, scorePct: pct } = evaluateQuizScore({ scoreCorrect: score, totalQuestions: total });
    const stars = Number(row.stars_earned || 0);
    pushActivity(row.created_at, {
      id: `finance-${row.id}`,
      category: 'finance',
      categoryLabel: 'Money Smarts',
      emoji: '💰',
      title: row.lesson_title || row.lesson_slug || 'Money Smarts Lesson',
      subtitle: total >= 8 ? 'Practice Drill' : 'Interactive Lesson',
      highlightNote: !passed ? `Needs ${QUIZ_PASS_THRESHOLD_PCT}%+ to complete` : null,
      outcomeLabel: passed ? `${score}/${total} (${pct}%)` : `${score}/${total} (${pct}% • Needs ${QUIZ_PASS_THRESHOLD_PCT}%)`,
      outcomeTone: passed ? 'green' : 'coral',
      isCompleted: passed,
      starsEarned: stars,
    });
  }

  // 5. Code Lab (Kids Logic & Coding)
  for (const row of codingRows) {
    const level = CODING_LEVEL_MAP.get(row.level_id);
    const track = level ? CODING_TRACK_MAP.get(level.trackId) : null;
    const bestMoves = row.best_moves != null ? Number(row.best_moves) : null;
    const hitPar = Boolean(level && bestMoves !== null && bestMoves <= level.parMoves);
    const attempts = Number(row.attempts || 1);
    const stars = attempts <= 1 ? Number(row.stars_earned || 0) : 5;
    const ts = row.updated_at || row.created_at;
    pushActivity(ts, {
      id: `coding-${row.id || row.level_id}`,
      category: 'coding',
      categoryLabel: 'Code Lab',
      emoji: '💻',
      title: level ? level.title : row.level_id,
      subtitle: track ? `${track.title}${level?.concept ? ` • ${level.concept}` : ''}` : 'Logic Puzzle',
      highlightNote: bestMoves !== null ? `Solved in ${bestMoves} ${bestMoves === 1 ? 'move' : 'moves'}` : null,
      outcomeLabel: hitPar ? 'Par Mastered' : 'Completed',
      outcomeTone: hitPar ? 'green' : 'blue',
      isCompleted: Boolean(row.completed),
      starsEarned: stars,
    });
  }

  // 6. Islamic Studies (Arabic Alphabet, Qaida Reading, Lessons & Stories, Daily Duas)
  for (const row of islamicRows) {
    const ts = row.updated_at || row.created_at;
    const mastered = Boolean(row.mastered);
    let title = row.item_key;
    let subtitle = 'Islamic Studies';
    let emoji = '🕌';

    if (row.item_type === 'letter') {
      const letter = ARABIC_LETTER_MAP.get(row.item_key);
      emoji = '🔤';
      title = letter ? `Arabic Letter: ${letter.name} (${letter.letter})` : `Arabic Letter: ${row.item_key}`;
      subtitle = 'Arabic Alphabet Practice';
    } else if (row.item_type === 'qaida') {
      const qaida = ARABIC_READING_LEVEL_MAP.get(row.item_key);
      emoji = '🧩';
      title = qaida ? `Qaida ${qaida.badge}: ${qaida.title}` : `Arabic Reading: ${row.item_key}`;
      subtitle = 'Arabic Reading (Qaida)';
    } else if (row.item_type === 'lesson') {
      const lesson = ISLAMIC_LESSON_MAP.get(row.item_key);
      emoji = lesson?.emoji || '🕌';
      title = lesson ? lesson.title : row.item_key;
      subtitle = lesson?.category || 'Islamic Lesson';
    } else if (row.item_type === 'dua') {
      const dua = DAILY_DUA_MAP.get(row.item_key);
      emoji = dua?.emoji || '🤲';
      title = dua ? `Daily Dua: ${dua.title}` : `Daily Dua: ${row.item_key}`;
      subtitle = dua?.occasion || 'Everyday Dua';
    }

    const scorePart = row.best_score != null ? ` • ${Number(row.best_score)}%` : '';
    const isQuizType = row.item_type === 'lesson' || row.item_type === 'qaida';
    const needsRetryNote = !mastered && isQuizType && row.best_score != null;
    pushActivity(ts, {
      id: `islamic-${row.id || `${row.item_type}-${row.item_key}`}`,
      category: 'islamic',
      categoryLabel: 'Islamic Studies',
      emoji,
      title,
      subtitle,
      highlightNote: needsRetryNote
        ? `Best score ${row.best_score}% — needs ${QUIZ_PASS_THRESHOLD_PCT}%+ to complete`
        : Number(row.practice_count || 0) > 1
          ? `Practiced ${row.practice_count}×`
          : null,
      outcomeLabel: mastered
        ? `Mastered${scorePart}`
        : needsRetryNote
          ? `Needs ${QUIZ_PASS_THRESHOLD_PCT}%${scorePart}`
          : 'Practiced',
      outcomeTone: mastered ? 'teal' : needsRetryNote ? 'coral' : 'blue',
      isCompleted: mastered,
      starsEarned: null,
    });
  }

  // 7. Quran Hifz (Memorized & Reviewed Ayat)
  for (const row of hifzRows) {
    const surah = HIFZ_SURAH_MAP.get(Number(row.surah_number));
    const ts = row.last_reviewed_at || row.memorized_at || row.updated_at || row.created_at;
    const isReview = Number(row.review_count || 0) > 0;
    pushActivity(ts, {
      id: `hifz-${row.id || `${row.surah_number}-${row.ayah_number}`}`,
      category: 'islamic',
      categoryLabel: 'Quran Hifz',
      emoji: '🌙',
      title: surah
        ? `${surah.name} — Ayat ${row.ayah_number}`
        : `Surah ${row.surah_number} — Ayat ${row.ayah_number}`,
      subtitle: isReview ? 'Spaced Review (Muraja’ah)' : 'New Ayat Memorization',
      highlightNote: Number(row.repetitions || 0) > 0 ? `${row.repetitions} repetitions logged` : null,
      outcomeLabel: isReview ? 'Reviewed' : 'Memorized',
      outcomeTone: isReview ? 'teal' : 'green',
      isCompleted: Boolean(row.memorized),
      starsEarned: null,
    });
  }

  // 8. Badges Unlocked (grouped onto the day earned as celebratory milestones)
  for (const row of badgeRows) {
    const iso = toIsoString(row.earned_at);
    if (!iso) continue;
    const dateKey = formatDateKeyInTimeZone(iso, tz);
    const bucket = dateKey ? bucketMap.get(dateKey) : null;
    if (!bucket) continue;
    bucket.badgesEarned.push({
      badgeKey: row.badge_key,
      title: row.title,
      iconEmoji: row.icon_emoji || '🏆',
      earnedAt: iso,
    });
  }

  // Sort items newest-first inside each day and compute rollups
  const dayBuckets = dateKeys.map((key) => {
    const bucket = bucketMap.get(key);
    bucket.items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return bucket;
  });

  const activeDays = dayBuckets.filter((d) => d.totalActivities > 0);
  const totalActivitiesInPeriod = activeDays.reduce((sum, d) => sum + d.totalActivities, 0);
  const totalStarsInPeriod = activeDays.reduce((sum, d) => sum + d.starsEarned, 0);

  return {
    studentId: Number(studentId),
    timeZone: tz,
    periodDays: safeDays,
    todayKey,
    activeDaysCount: activeDays.length,
    totalActivitiesInPeriod,
    totalStarsInPeriod,
    lastActiveDateKey: activeDays[0]?.dateKey || null,
    days: dayBuckets,
  };
}

/**
 * Fetches all activity records for one student over the past `days` days (with a +1 day UTC safety buffer)
 * and groups them cleanly by calendar day in the parent's local timezone.
 */
export async function buildStudentDailyActivity({
  studentId,
  days = 14,
  timeZone = 'UTC',
}) {
  const sid = Number(studentId);
  const safeDays = Math.max(1, Math.min(30, Math.round(Number(days) || 14)));
  const queryDays = safeDays + 1;

  const [
    [mathRows],
    [readingRows],
    [questRows],
    [financeRows],
    [badgeRows],
    codingRows,
    islamicRows,
    hifzRows,
  ] = await Promise.all([
    pool.query(
      `SELECT hs.id, hs.concept_tag, cl.title AS concept_title, hs.detected_problem_summary,
              hs.hints_used, hs.is_completed, hs.stars_earned, hs.created_at, hs.completed_at
       FROM homework_sessions hs
       LEFT JOIN concept_library cl ON cl.concept_tag = hs.concept_tag
       WHERE hs.student_id = ?
         AND COALESCE(hs.completed_at, hs.created_at) >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY COALESCE(hs.completed_at, hs.created_at) DESC`,
      [sid, queryDays]
    ),
    pool.query(
      `SELECT id, passage_title, accuracy_pct, wpm, word_breakdown_json,
              focus_phonics_rule, stars_earned, created_at
       FROM reading_sessions
       WHERE student_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY created_at DESC`,
      [sid, queryDays]
    ),
    pool.query(
      `SELECT id, quest_type, grade_level, score_correct, total_questions,
              stars_earned, details_json, created_at
       FROM skill_quest_runs
       WHERE student_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY created_at DESC`,
      [sid, queryDays]
    ),
    pool.query(
      `SELECT id, lesson_slug, lesson_title, grade_level, score_correct,
              total_questions, stars_earned, created_at
       FROM finance_sessions
       WHERE student_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY created_at DESC`,
      [sid, queryDays]
    ),
    pool.query(
      `SELECT badge_key, title, icon_emoji, earned_at
       FROM student_badges
       WHERE student_id = ? AND earned_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY earned_at DESC`,
      [sid, queryDays]
    ),
    safeOptionalQuery(
      `SELECT id, level_id, completed, best_moves, attempts, stars_earned, updated_at, created_at
       FROM coding_progress
       WHERE student_id = ? AND updated_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY updated_at DESC`,
      [sid, queryDays]
    ),
    safeOptionalQuery(
      `SELECT id, item_type, item_key, mastered, practice_count, best_score, updated_at, created_at
       FROM islamic_progress
       WHERE student_id = ? AND updated_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY updated_at DESC`,
      [sid, queryDays]
    ),
    safeOptionalQuery(
      `SELECT id, surah_number, ayah_number, memorized, repetitions, review_count,
              memorized_at, last_reviewed_at, updated_at, created_at
       FROM quran_hifz_progress
       WHERE student_id = ?
         AND COALESCE(last_reviewed_at, memorized_at, updated_at) >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY COALESCE(last_reviewed_at, memorized_at, updated_at) DESC`,
      [sid, queryDays]
    ),
  ]);

  return groupActivitiesByDay({
    studentId: sid,
    days: safeDays,
    timeZone,
    mathRows,
    readingRows,
    questRows,
    financeRows,
    codingRows,
    islamicRows,
    hifzRows,
    badgeRows,
  });
}

/**
 * Lightweight family-wide "Today" pulse for Parent Dashboard child switcher chips.
 */
export async function buildFamilyTodaySummary({ parentId, timeZone = 'UTC', now = new Date() }) {
  const tz = sanitizeTimeZone(timeZone);
  const todayKey = formatDateKeyInTimeZone(now, tz);

  const [studentRows] = await pool.query(
    'SELECT id FROM students WHERE parent_id = ? ORDER BY id ASC',
    [Number(parentId)]
  );
  const studentIds = studentRows.map((r) => Number(r.id));
  const byStudentId = {};
  for (const id of studentIds) {
    byStudentId[id] = { activitiesToday: 0, starsToday: 0 };
  }

  if (studentIds.length === 0) {
    return { todayKey, timeZone: tz, byStudentId };
  }

  const placeholders = studentIds.map(() => '?').join(',');
  const [
    [mathRows],
    [readingRows],
    [questRows],
    [financeRows],
    codingRows,
    islamicRows,
    hifzRows,
  ] = await Promise.all([
    pool.query(
      `SELECT student_id, stars_earned, COALESCE(completed_at, created_at) AS ts
       FROM homework_sessions
       WHERE student_id IN (${placeholders})
         AND COALESCE(completed_at, created_at) >= DATE_SUB(NOW(), INTERVAL 2 DAY)`,
      studentIds
    ),
    pool.query(
      `SELECT student_id, stars_earned, created_at AS ts
       FROM reading_sessions
       WHERE student_id IN (${placeholders}) AND created_at >= DATE_SUB(NOW(), INTERVAL 2 DAY)`,
      studentIds
    ),
    pool.query(
      `SELECT student_id, stars_earned, created_at AS ts
       FROM skill_quest_runs
       WHERE student_id IN (${placeholders}) AND created_at >= DATE_SUB(NOW(), INTERVAL 2 DAY)`,
      studentIds
    ),
    pool.query(
      `SELECT student_id, stars_earned, created_at AS ts
       FROM finance_sessions
       WHERE student_id IN (${placeholders}) AND created_at >= DATE_SUB(NOW(), INTERVAL 2 DAY)`,
      studentIds
    ),
    safeOptionalQuery(
      `SELECT student_id, attempts, stars_earned, updated_at AS ts
       FROM coding_progress
       WHERE student_id IN (${placeholders}) AND updated_at >= DATE_SUB(NOW(), INTERVAL 2 DAY)`,
      studentIds
    ),
    safeOptionalQuery(
      `SELECT student_id, updated_at AS ts
       FROM islamic_progress
       WHERE student_id IN (${placeholders}) AND updated_at >= DATE_SUB(NOW(), INTERVAL 2 DAY)`,
      studentIds
    ),
    safeOptionalQuery(
      `SELECT student_id, COALESCE(last_reviewed_at, memorized_at, updated_at) AS ts
       FROM quran_hifz_progress
       WHERE student_id IN (${placeholders})
         AND COALESCE(last_reviewed_at, memorized_at, updated_at) >= DATE_SUB(NOW(), INTERVAL 2 DAY)`,
      studentIds
    ),
  ]);

  const countRows = (rows, starsFn) => {
    for (const r of rows) {
      const key = formatDateKeyInTimeZone(r.ts, tz);
      if (key !== todayKey) continue;
      const entry = byStudentId[Number(r.student_id)];
      if (!entry) continue;
      entry.activitiesToday += 1;
      const stars = starsFn ? Number(starsFn(r) || 0) : 0;
      if (stars > 0) entry.starsToday += stars;
    }
  };

  countRows(mathRows, (r) => r.stars_earned);
  countRows(readingRows, (r) => r.stars_earned);
  countRows(questRows, (r) => r.stars_earned);
  countRows(financeRows, (r) => r.stars_earned);
  countRows(codingRows, (r) => (Number(r.attempts || 1) <= 1 ? r.stars_earned : 5));
  countRows(islamicRows, null);
  countRows(hifzRows, null);

  return {
    todayKey,
    timeZone: tz,
    byStudentId,
  };
}
