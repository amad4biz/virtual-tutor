/**
 * Complete Juz 'Amma (Surahs 78–114) & Al-Fatihah (Surah 1) for Daily 1–2 Ayat Kids Hifz Studio.
 * All 38 Surahs (571 Ayat) use verified Arabic script with full Tashkeel, kid-friendly transliteration,
 * English meaning, and authentic verse-by-verse Qari recitation audio URLs.
 */
import fs from 'node:fs';

export const HIFZ_RECITERS = [
  {
    id: 'husary_muallim',
    name: 'Sheikh Al-Husary (Muallim — Slow Teacher)',
    shortName: 'Al-Husary (Slow Teacher)',
    folder: 'Husary_Muallim_128kbps',
    description: 'Slow, crystal-clear Tajweed recitation made specifically for children and learners.',
  },
  {
    id: 'alafasy',
    name: 'Sheikh Mishary Rashid Alafasy',
    shortName: 'Mishary Alafasy',
    folder: 'Alafasy_128kbps',
    description: 'Melodic, clear recitation loved by kids and families worldwide.',
  },
];

export function buildAyahAudioUrl(surahNumber, ayahNumber, reciterId = 'husary_muallim') {
  const reciter = HIFZ_RECITERS.find((r) => r.id === reciterId) || HIFZ_RECITERS[0];
  const s = String(surahNumber).padStart(3, '0');
  const a = String(ayahNumber).padStart(3, '0');
  return `https://everyayah.com/data/${reciter.folder}/${s}${a}.mp3`;
}

export const QURAN_HIFZ_SURAHS = JSON.parse(
  fs.readFileSync(new URL('./juzAmmaSurahs.json', import.meta.url), 'utf8')
);

export const HIFZ_SURAH_MAP = new Map(QURAN_HIFZ_SURAHS.map((s) => [s.surahNumber, s]));

/**
 * Computes the next spaced-review (Muraja'ah) interval in days based on successful review count.
 * Day 1 -> Day 3 -> Day 7 -> Day 14 -> Day 30
 */
export function computeNextReviewIntervalDays(reviewCount = 0) {
  const schedule = [1, 3, 7, 14, 30];
  const idx = Math.max(0, Math.min(schedule.length - 1, Number(reviewCount || 0)));
  return schedule[idx];
}

/**
 * Pure helper: builds today's kid-friendly 1–2 ayat mission (Sabaq + Muraja'ah + Chaining).
 */
export function buildDailyHifzMission({
  activeSurahNumber = 108,
  dailyAyatGoal = 1,
  reciterId = 'husary_muallim',
  progressRows = [],
  nowMs = Date.now(),
}) {
  const safeGoal = Number(dailyAyatGoal) === 2 ? 2 : 1;
  const surah = HIFZ_SURAH_MAP.get(Number(activeSurahNumber)) || QURAN_HIFZ_SURAHS[0];

  const byKey = new Map();
  for (const r of progressRows) {
    byKey.set(`${r.surah_number}:${r.ayah_number}`, r);
  }

  // Enrich active surah ayat with audio & mastery state
  const enrichedAyat = surah.ayat.map((a) => {
    const row = byKey.get(`${surah.surahNumber}:${a.number}`);
    const memorized = Boolean(row?.memorized);
    const nextReviewMs = row?.next_review_at ? new Date(row.next_review_at).getTime() : null;
    const dueForReview = memorized && Boolean(nextReviewMs && nextReviewMs <= nowMs);
    return {
      ...a,
      surahNumber: surah.surahNumber,
      surahName: surah.name,
      audioUrl: buildAyahAudioUrl(surah.surahNumber, a.number, reciterId),
      memorized,
      repetitions: Number(row?.repetitions || 0),
      reviewCount: Number(row?.review_count || 0),
      dueForReview,
      nextReviewAt: row?.next_review_at || null,
    };
  });

  // Today's new ayat (Sabaq): next 1 or 2 unmemorized ayat in the active surah
  const unmemorized = enrichedAyat.filter((a) => !a.memorized);
  const todaysNewAyat = unmemorized.slice(0, safeGoal);

  // Chaining preview: all already-memorized ayat in this surah + today's first new ayat
  const chainUpToNumber =
    todaysNewAyat.length > 0
      ? todaysNewAyat[todaysNewAyat.length - 1].number
      : enrichedAyat.length;
  const chainAyat = enrichedAyat.filter((a) => a.number <= chainUpToNumber);

  // Due spaced reviews (Muraja'ah) across ALL surahs (up to 4 quick cards)
  const dueReviews = [];
  for (const s of QURAN_HIFZ_SURAHS) {
    for (const a of s.ayat) {
      const row = byKey.get(`${s.surahNumber}:${a.number}`);
      if (!row?.memorized || !row?.next_review_at) continue;
      if (new Date(row.next_review_at).getTime() <= nowMs) {
        dueReviews.push({
          ...a,
          surahNumber: s.surahNumber,
          surahName: s.name,
          arabicSurahName: s.arabicName,
          audioUrl: buildAyahAudioUrl(s.surahNumber, a.number, reciterId),
          reviewCount: Number(row.review_count || 0),
        });
      }
    }
  }

  // Count ayat memorized today (UTC date match)
  const todayStr = new Date(nowMs).toISOString().slice(0, 10);
  const memorizedTodayCount = progressRows.filter(
    (r) =>
      r.memorized &&
      r.memorized_at &&
      new Date(r.memorized_at).toISOString().slice(0, 10) === todayStr
  ).length;

  return {
    activeSurah: {
      ...surah,
      ayat: enrichedAyat,
      memorizedCount: enrichedAyat.filter((a) => a.memorized).length,
      totalAyat: enrichedAyat.length,
      completed: unmemorized.length === 0,
    },
    dailyAyatGoal: safeGoal,
    memorizedTodayCount,
    dailyGoalReached: memorizedTodayCount >= safeGoal || unmemorized.length === 0,
    todaysNewAyat,
    chainAyat,
    dueReviews: dueReviews.slice(0, 4),
  };
}
