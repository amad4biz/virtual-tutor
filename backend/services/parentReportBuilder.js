import jwt from 'jsonwebtoken';
import pool from '../config/mysql.js';
import { getJwtSecret } from '../middleware/auth.js';
import { evaluateQuizScore } from '../utils/quizScoring.js';

function safeJsonParse(value, fallback = []) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatGradeLabel(gradeLevel) {
  const n = Number(gradeLevel);
  if (n === 0) return 'Kindergarten';
  if (Number.isFinite(n) && n >= 1 && n <= 6) return `Grade ${n}`;
  return 'Elementary';
}

export function signUnsubscribeToken(parentId) {
  return jwt.sign(
    {
      sub: String(parentId),
      scope: 'email_unsubscribe',
    },
    getJwtSecret(),
    { expiresIn: '90d' }
  );
}

export function verifyUnsubscribeToken(token) {
  try {
    const payload = jwt.verify(String(token || ''), getJwtSecret());
    if (payload.scope !== 'email_unsubscribe') return null;
    const parentId = Number(payload.sub);
    return Number.isInteger(parentId) && parentId > 0 ? parentId : null;
  } catch {
    return null;
  }
}

/**
 * Extracts exact mispronounced & skipped words from reading_sessions.word_breakdown_json
 * so parents see concrete examples without any LLM guessing.
 */
export function extractMissedReadingWords(readingRows = []) {
  const map = new Map();
  for (const row of readingRows) {
    const breakdown = safeJsonParse(row.word_breakdown_json, []);
    if (!Array.isArray(breakdown)) continue;
    for (const item of breakdown) {
      if (!item || (item.status !== 'mispronounced' && item.status !== 'skipped')) continue;
      const expected = String(item.expectedWord || '').trim();
      if (!expected) continue;
      const key = expected.toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '') || expected.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (!existing.spokenWord && item.spokenWord) {
          existing.spokenWord = String(item.spokenWord).trim();
        }
      } else {
        map.set(key, {
          expectedWord: expected,
          spokenWord: String(item.spokenWord || '').trim(),
          status: item.status,
          count: 1,
          passageTitle: row.passage_title || '',
        });
      }
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count).slice(0, 10);
}

async function buildChildSection(student, periodDays) {
  const sid = student.id;
  const days = Math.max(1, Math.min(30, Number(periodDays || 7)));

  const [
    [mathRows],
    [readingRows],
    [prevReadingRows],
    [questRows],
    [financeRows],
    [badgeRows],
    [masteryRows],
    [phonicsRows],
    [spellingRetryRows],
    [spellingMasteredRows],
    [customSpellingRows],
    [challengeRows],
  ] = await Promise.all([
    pool.query(
      `SELECT hs.id, hs.concept_tag, cl.title AS concept_title, hs.detected_problem_summary,
              hs.hints_used, hs.is_completed, hs.stars_earned, hs.created_at
       FROM homework_sessions hs
       LEFT JOIN concept_library cl ON cl.concept_tag = hs.concept_tag
       WHERE hs.student_id = ? AND hs.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY hs.created_at DESC`,
      [sid, days]
    ),
    pool.query(
      `SELECT id, passage_title, accuracy_pct, wpm, word_breakdown_json,
              focus_phonics_rule, stars_earned, created_at
       FROM reading_sessions
       WHERE student_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY created_at DESC`,
      [sid, days]
    ),
    pool.query(
      `SELECT ROUND(AVG(accuracy_pct), 1) AS avg_acc, ROUND(AVG(wpm), 0) AS avg_wpm
       FROM reading_sessions
       WHERE student_id = ?
         AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
         AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY)`,
      [sid, days * 2, days]
    ),
    pool.query(
      `SELECT id, quest_type, score_correct, total_questions, stars_earned, created_at
       FROM skill_quest_runs
       WHERE student_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY created_at DESC`,
      [sid, days]
    ),
    pool.query(
      `SELECT id, lesson_title, score_correct, total_questions, stars_earned, created_at
       FROM finance_sessions
       WHERE student_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY created_at DESC`,
      [sid, days]
    ),
    pool.query(
      `SELECT badge_key, title, icon_emoji, earned_at
       FROM student_badges
       WHERE student_id = ? AND earned_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY earned_at DESC`,
      [sid, days]
    ),
    pool.query(
      `SELECT concept_tag, concept_title, mastery_score, attempts_count, completed_count, last_practiced_at
       FROM student_concept_mastery
       WHERE student_id = ?
       ORDER BY mastery_score ASC, last_practiced_at DESC`,
      [sid]
    ),
    pool.query(
      `SELECT phonics_rule, explanation, example_words_json, occurrence_count, status, last_seen_at
       FROM student_phonics_gaps
       WHERE student_id = ? AND status IN ('active', 'improving')
       ORDER BY FIELD(status, 'active', 'improving'), occurrence_count DESC, last_seen_at DESC
       LIMIT 3`,
      [sid]
    ),
    pool.query(
      `SELECT word, wrong_count, hint
       FROM student_spelling_mastery
       WHERE student_id = ? AND status = 'learning' AND wrong_count > 0
       ORDER BY wrong_count DESC, last_practiced_at DESC
       LIMIT 8`,
      [sid]
    ),
    pool.query(
      `SELECT word
       FROM student_spelling_mastery
       WHERE student_id = ? AND status = 'mastered'
         AND last_practiced_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       ORDER BY last_practiced_at DESC
       LIMIT 10`,
      [sid, days]
    ),
    pool.query(
      `SELECT b.word,
              CASE WHEN m.status = 'mastered' THEN 1 ELSE 0 END AS mastered
       FROM spelling_word_bank b
       LEFT JOIN student_spelling_mastery m
         ON m.student_id = ? AND m.word = b.word
       WHERE b.scope_key = ? AND b.source = 'parent_custom'`,
      [sid, `student_${sid}`]
    ),
    pool.query(
      `SELECT id, title, goal_type, target_count, min_accuracy_pct, status,
              selected_prize_label, selected_prize_emoji
       FROM family_challenges
       WHERE student_id = ? AND status IN ('active', 'ready_to_claim', 'claimed')
       ORDER BY FIELD(status, 'ready_to_claim', 'claimed', 'active'), created_at DESC
       LIMIT 3`,
      [sid]
    ),
  ]);

  const mathCompleted = mathRows.filter((r) => Boolean(r.is_completed));
  const mathIncomplete = mathRows.filter((r) => !r.is_completed);
  const mathHighHint = mathRows.filter((r) => Number(r.hints_used || 0) >= 2);

  const avgReadingAccuracy =
    readingRows.length > 0
      ? Math.round(
          readingRows.reduce((sum, r) => sum + Number(r.accuracy_pct || 0), 0) / readingRows.length
        )
      : null;
  const avgReadingWpm =
    readingRows.length > 0
      ? Math.round(readingRows.reduce((sum, r) => sum + Number(r.wpm || 0), 0) / readingRows.length)
      : null;

  const prevAcc = prevReadingRows[0]?.avg_acc != null ? Math.round(Number(prevReadingRows[0].avg_acc)) : null;
  const readingAccuracyDelta =
    avgReadingAccuracy !== null && prevAcc !== null ? avgReadingAccuracy - prevAcc : null;

  const avgMathMastery =
    masteryRows.length > 0
      ? Math.round(
          masteryRows.reduce((sum, r) => sum + Number(r.mastery_score || 0), 0) / masteryRows.length
        )
      : null;

  const starsEarnedInPeriod =
    mathRows.reduce((s, r) => s + Number(r.stars_earned || 0), 0) +
    readingRows.reduce((s, r) => s + Number(r.stars_earned || 0), 0) +
    questRows.reduce((s, r) => s + Number(r.stars_earned || 0), 0) +
    financeRows.reduce((s, r) => s + Number(r.stars_earned || 0), 0);

  const totalActivities =
    mathRows.length + readingRows.length + questRows.length + financeRows.length;

  const missedReadingWords = extractMissedReadingWords(readingRows);
  const lowMasteryMath = masteryRows
    .filter((r) => Number(r.mastery_score || 0) < 75)
    .slice(0, 3)
    .map((r) => ({
      conceptTitle: r.concept_title,
      masteryScore: Number(r.mastery_score || 0),
      completedCount: Number(r.completed_count || 0),
    }));

  const phonicsNeeds = phonicsRows.map((r) => ({
    rule: r.phonics_rule,
    explanation: r.explanation || '',
    exampleWords: safeJsonParse(r.example_words_json, []).slice(0, 4),
    status: r.status,
    occurrences: Number(r.occurrence_count || 1),
  }));

  const spellingRetry = spellingRetryRows.map((r) => ({
    word: r.word,
    wrongCount: Number(r.wrong_count || 0),
    hint: r.hint || '',
  }));

  // Days since last active
  let daysSinceActive = null;
  if (student.last_active_date) {
    const lastTs = new Date(student.last_active_date).getTime();
    if (Number.isFinite(lastTs)) {
      daysSinceActive = Math.max(0, Math.floor((Date.now() - lastTs) / (24 * 3600 * 1000)));
    }
  }

  // Deterministic 5-minute parent coaching tips
  const parentActionTips = [];
  if (phonicsNeeds.length > 0) {
    const top = phonicsNeeds[0];
    const wordsText =
      top.exampleWords.length > 0 ? ` Try practicing: ${top.exampleWords.join(', ')}.` : '';
    parentActionTips.push(
      `Reading focus (${top.rule}): ${top.explanation || 'Sound out tricky parts slowly together.'}${wordsText}`
    );
  }
  if (lowMasteryMath.length > 0) {
    const topMath = lowMasteryMath[0];
    parentActionTips.push(
      `Math boost (${topMath.conceptTitle}, ${topMath.masteryScore}% mastery): Do one 3-problem Practice Library warm-up together using the visual slides.`
    );
  }
  if (spellingRetry.length > 0) {
    const topWords = spellingRetry.slice(0, 3).map((w) => w.word).join(', ');
    parentActionTips.push(
      `Spelling check-in: Ask ${student.name} to say and spell "${topWords}" aloud before their next Spelling Bee.`
    );
  }
  if (parentActionTips.length === 0 && totalActivities > 0) {
    parentActionTips.push(
      `${student.name} is cruising nicely! Celebrate their effort and try a brand-new AI Story or Money Smarts lesson together.`
    );
  }
  if (totalActivities === 0) {
    parentActionTips.push(
      `No sessions logged in the last ${days} ${days === 1 ? 'day' : 'days'} — a quick 5-minute Daily Quest is an easy way to spark a new streak!`
    );
  }

  const customTotal = customSpellingRows.length;
  const customMastered = customSpellingRows.filter((r) => Number(r.mastered) === 1).length;

  const passedQuests = questRows.filter(
    (r) => evaluateQuizScore({ scoreCorrect: r.score_correct, totalQuestions: r.total_questions }).passed
  );
  const passedFinance = financeRows.filter(
    (r) => evaluateQuizScore({ scoreCorrect: r.score_correct, totalQuestions: r.total_questions }).passed
  );

  return {
    student: {
      id: student.id,
      name: student.name,
      gradeLevel: Number(student.grade_level),
      gradeLabel: formatGradeLabel(student.grade_level),
      avatarEmoji: student.avatar_emoji || '🦉',
      starsTotal: Number(student.stars_total || 0),
      currentStreakDays: Number(student.current_streak_days || 0),
      daysSinceActive,
    },
    hasActivity: totalActivities > 0,
    overview: {
      totalActivities,
      starsEarnedInPeriod,
      mathCompletedCount: mathCompleted.length,
      mathTotalCount: mathRows.length,
      readingCount: readingRows.length,
      avgReadingAccuracy,
      readingAccuracyDelta,
      avgReadingWpm,
      avgMathMastery,
      questsCount: passedQuests.length,
      financeCount: passedFinance.length,
      newBadges: badgeRows.map((b) => ({ title: b.title, emoji: b.icon_emoji })),
    },
    completedWork: {
      math: mathCompleted.slice(0, 5).map((r) => ({
        title: r.concept_title || r.concept_tag,
        stars: Number(r.stars_earned || 0),
      })),
      reading: readingRows.slice(0, 5).map((r) => ({
        title: r.passage_title,
        accuracyPct: Math.round(Number(r.accuracy_pct || 0)),
        wpm: Number(r.wpm || 0),
      })),
      quests: passedQuests.slice(0, 5).map((r) => ({
        type: r.quest_type === 'math_fluency' ? 'Math Fluency Sprint' : 'Audio Spelling Bee',
        score: `${r.score_correct}/${r.total_questions}`,
      })),
      finance: passedFinance.slice(0, 5).map((r) => ({
        title: r.lesson_title,
        score: `${r.score_correct}/${r.total_questions}`,
      })),
      newlyMasteredSpellingWords: spellingMasteredRows.map((r) => r.word),
    },
    missed: {
      readingWords: missedReadingWords,
      spellingWords: spellingRetry,
      incompleteMath: mathIncomplete.slice(0, 4).map((r) => ({
        title: r.concept_title || r.concept_tag,
        summary: r.detected_problem_summary || '',
      })),
      highHintMath: mathHighHint.slice(0, 4).map((r) => ({
        title: r.concept_title || r.concept_tag,
        hintsUsed: Number(r.hints_used || 0),
      })),
    },
    needsHelpWith: {
      phonicsGaps: phonicsNeeds,
      lowMasteryMath,
      parentActionTips,
    },
    relevant: {
      challenges: challengeRows.map((c) => ({
        title: c.title,
        status: c.status,
        prize: c.selected_prize_label
          ? `${c.selected_prize_emoji || '🏆'} ${c.selected_prize_label}`
          : null,
      })),
      weeklySpellingList: customTotal > 0 ? { mastered: customMastered, total: customTotal } : null,
      inactivityAlert:
        totalActivities === 0 || (daysSinceActive !== null && daysSinceActive >= 3),
    },
  };
}

/**
 * Queries MySQL for a parent's child(ren) and builds a structured progress report
 * covering the past `periodDays` days (0 LLM tokens, 100% factual).
 */
export async function buildParentProgressReport({
  parentId,
  studentId = null,
  periodDays = 7,
}) {
  const days = Math.max(1, Math.min(30, Number(periodDays || 7)));

  const [[parentRow]] = await pool.query(
    'SELECT id, name, email FROM parents WHERE id = ? LIMIT 1',
    [parentId]
  );
  if (!parentRow) {
    const err = new Error('Parent account not found.');
    err.statusCode = 404;
    throw err;
  }

  let studentRows;
  if (studentId) {
    [studentRows] = await pool.query(
      'SELECT * FROM students WHERE id = ? AND parent_id = ? LIMIT 1',
      [Number(studentId), parentId]
    );
    if (studentRows.length === 0) {
      const err = new Error('Student profile not found in your family account.');
      err.statusCode = 404;
      throw err;
    }
  } else {
    [studentRows] = await pool.query(
      'SELECT * FROM students WHERE parent_id = ? ORDER BY id ASC',
      [parentId]
    );
  }

  const children = [];
  for (const s of studentRows) {
    children.push(await buildChildSection(s, days));
  }

  const anyActivity = children.some((c) => c.hasActivity);
  const periodLabel = days === 1 ? 'Daily' : days === 7 ? 'Weekly' : `${days}-Day`;

  return {
    generatedAt: new Date().toISOString(),
    periodDays: days,
    periodLabel,
    anyActivity,
    parent: {
      id: parentRow.id,
      name: parentRow.name,
      email: parentRow.email,
    },
    children,
  };
}

/**
 * Renders a responsive HTML email and plain-text fallback from a built report.
 */
export function renderParentProgressEmail(
  report,
  { unsubscribeUrl = null, dashboardUrl = null } = {}
) {
  const childNames = report.children.map((c) => c.student.name);
  const namesSummary =
    childNames.length === 0
      ? 'Your Family'
      : childNames.length === 1
        ? childNames[0]
        : childNames.length === 2
          ? `${childNames[0]} & ${childNames[1]}`
          : `${childNames[0]} + ${childNames.length - 1} more`;

  const subject = `🦉 Tutor Balal ${report.periodLabel} Update: ${namesSummary}`;

  const childBlocksHtml = report.children
    .map((child) => {
      const s = child.student;
      const ov = child.overview;
      const accTrend =
        ov.readingAccuracyDelta !== null && ov.readingAccuracyDelta !== 0
          ? ` (${ov.readingAccuracyDelta > 0 ? '+' : ''}${ov.readingAccuracyDelta}%)`
          : '';

      // What they did
      const didItems = [];
      for (const r of child.completedWork.reading) {
        didItems.push(`📖 Read <strong>${escapeHtml(r.title)}</strong> — ${r.accuracyPct}% accuracy (${r.wpm} WPM)`);
      }
      for (const m of child.completedWork.math) {
        didItems.push(`🧮 Completed math skill <strong>${escapeHtml(m.title)}</strong> (+${m.stars} ⭐)`);
      }
      for (const q of child.completedWork.quests) {
        didItems.push(`⚡ ${escapeHtml(q.type)} — scored <strong>${escapeHtml(q.score)}</strong>`);
      }
      for (const f of child.completedWork.finance) {
        didItems.push(`💰 Money Smarts: <strong>${escapeHtml(f.title)}</strong> (${escapeHtml(f.score)})`);
      }
      if (child.completedWork.newlyMasteredSpellingWords.length > 0) {
        didItems.push(
          `🏆 Mastered spelling words: <strong>${escapeHtml(child.completedWork.newlyMasteredSpellingWords.join(', '))}</strong>`
        );
      }

      // What they missed
      const missedItems = [];
      if (child.missed.readingWords.length > 0) {
        const formatted = child.missed.readingWords
          .slice(0, 6)
          .map((w) =>
            w.status === 'skipped'
              ? `<strong>${escapeHtml(w.expectedWord)}</strong> (skipped)`
              : w.spokenWord
                ? `<strong>${escapeHtml(w.expectedWord)}</strong> (said “${escapeHtml(w.spokenWord)}”)`
                : `<strong>${escapeHtml(w.expectedWord)}</strong>`
          )
          .join(', ');
        missedItems.push(`📖 Tricky reading words: ${formatted}`);
      }
      if (child.missed.spellingWords.length > 0) {
        const words = child.missed.spellingWords
          .slice(0, 6)
          .map((w) => `<strong>${escapeHtml(w.word)}</strong> (${w.wrongCount}×)`)
          .join(', ');
        missedItems.push(`🐝 Spelling words to retry: ${words}`);
      }
      for (const inc of child.missed.incompleteMath) {
        missedItems.push(`🧮 Started but didn’t finish: <strong>${escapeHtml(inc.title)}</strong>`);
      }
      for (const hh of child.missed.highHintMath) {
        missedItems.push(
          `💡 Needed extra hints (${hh.hintsUsed}) on <strong>${escapeHtml(hh.title)}</strong>`
        );
      }

      // What they need help with
      const helpItems = [];
      for (const g of child.needsHelpWith.phonicsGaps) {
        const ex =
          g.exampleWords.length > 0 ? ` — practice: <em>${escapeHtml(g.exampleWords.join(', '))}</em>` : '';
        helpItems.push(`🎯 Phonics: <strong>${escapeHtml(g.rule)}</strong>${ex}`);
      }
      for (const lm of child.needsHelpWith.lowMasteryMath) {
        helpItems.push(
          `📐 Math skill building: <strong>${escapeHtml(lm.conceptTitle)}</strong> (${lm.masteryScore}% mastery)`
        );
      }

      // Relevant reminders
      const relevantItems = [];
      for (const ch of child.relevant.challenges) {
        const statusTag =
          ch.status === 'ready_to_claim'
            ? '🏆 Ready to claim!'
            : ch.status === 'claimed'
              ? '🎉 Prize claimed!'
              : 'In progress';
        const prizePart = ch.prize ? ` (${escapeHtml(ch.prize)})` : '';
        relevantItems.push(`🎁 Family Challenge “${escapeHtml(ch.title)}”${prizePart} — <strong>${statusTag}</strong>`);
      }
      if (child.relevant.weeklySpellingList) {
        const wl = child.relevant.weeklySpellingList;
        relevantItems.push(
          `📝 Weekly School Spelling List: <strong>${wl.mastered}/${wl.total}</strong> words mastered`
        );
      }
      if (ov.newBadges.length > 0) {
        const badgeList = ov.newBadges.map((b) => `${escapeHtml(b.emoji)} ${escapeHtml(b.title)}`).join(', ');
        relevantItems.push(`🏅 New Badges Unlocked: <strong>${badgeList}</strong>`);
      }
      if (child.relevant.inactivityAlert) {
        relevantItems.push(
          `⏰ Gentle nudge: ${escapeHtml(s.name)} hasn’t logged a session recently — a 5-minute Quest is a quick win!`
        );
      }

      return `
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:20px;margin-bottom:20px;">
        <div style="border-bottom:1px solid #f1f5f9;padding-bottom:12px;margin-bottom:14px;">
          <h2 style="margin:0;font-size:20px;color:#0f172a;">
            ${escapeHtml(s.avatarEmoji)} ${escapeHtml(s.name)}
            <span style="font-size:13px;font-weight:700;color:#1d4ed8;background:#dbeafe;padding:3px 10px;border-radius:999px;margin-left:8px;">
              ${escapeHtml(s.gradeLabel)}
            </span>
          </h2>
        </div>

        <!-- KPI Summary Strip -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:16px;">
          <tr>
            <td style="width:25%;padding:8px;background:#fefce8;border-radius:10px;text-align:center;">
              <div style="font-size:11px;font-weight:700;color:#854d0e;text-transform:uppercase;">Stars</div>
              <div style="font-size:18px;font-weight:800;color:#0f172a;">+${ov.starsEarnedInPeriod} ⭐</div>
            </td>
            <td style="width:6px;"></td>
            <td style="width:25%;padding:8px;background:#fff1f2;border-radius:10px;text-align:center;">
              <div style="font-size:11px;font-weight:700;color:#9f1239;text-transform:uppercase;">Streak</div>
              <div style="font-size:18px;font-weight:800;color:#0f172a;">${s.currentStreakDays}d 🔥</div>
            </td>
            <td style="width:6px;"></td>
            <td style="width:25%;padding:8px;background:#f0fdfa;border-radius:10px;text-align:center;">
              <div style="font-size:11px;font-weight:700;color:#115e59;text-transform:uppercase;">Reading</div>
              <div style="font-size:18px;font-weight:800;color:#0f172a;">${ov.avgReadingAccuracy !== null ? `${ov.avgReadingAccuracy}%${escapeHtml(accTrend)}` : '—'}</div>
            </td>
            <td style="width:6px;"></td>
            <td style="width:25%;padding:8px;background:#eff6ff;border-radius:10px;text-align:center;">
              <div style="font-size:11px;font-weight:700;color:#1e40af;text-transform:uppercase;">Math</div>
              <div style="font-size:18px;font-weight:800;color:#0f172a;">${ov.avgMathMastery !== null ? `${ov.avgMathMastery}%` : '—'}</div>
            </td>
          </tr>
        </table>

        <!-- What They Did -->
        <h3 style="margin:14px 0 6px;font-size:14px;color:#0f766e;text-transform:uppercase;letter-spacing:.03em;">
          ✅ What ${escapeHtml(s.name)} Did (${report.periodLabel})
        </h3>
        ${
          didItems.length > 0
            ? `<ul style="margin:0 0 12px;padding-left:18px;color:#334155;font-size:14px;line-height:1.6;">
                ${didItems.map((line) => `<li>${line}</li>`).join('')}
               </ul>`
            : `<p style="margin:0 0 12px;color:#64748b;font-size:14px;">No completed sessions logged in the past ${report.periodDays} ${report.periodDays === 1 ? 'day' : 'days'}.</p>`
        }

        <!-- What They Missed -->
        <h3 style="margin:14px 0 6px;font-size:14px;color:#b45309;text-transform:uppercase;letter-spacing:.03em;">
          🔍 What They Missed
        </h3>
        ${
          missedItems.length > 0
            ? `<ul style="margin:0 0 12px;padding-left:18px;color:#334155;font-size:14px;line-height:1.6;">
                ${missedItems.map((line) => `<li>${line}</li>`).join('')}
               </ul>`
            : `<p style="margin:0 0 12px;color:#15803d;font-size:14px;">No missed words or incomplete sessions flagged this period — awesome focus!</p>`
        }

        <!-- What They Need Help With -->
        <h3 style="margin:14px 0 6px;font-size:14px;color:#1d4ed8;text-transform:uppercase;letter-spacing:.03em;">
          🤝 What They Need Help With (5-Min Parent Plan)
        </h3>
        ${
          helpItems.length > 0
            ? `<ul style="margin:0 0 10px;padding-left:18px;color:#334155;font-size:14px;line-height:1.6;">
                ${helpItems.map((line) => `<li>${line}</li>`).join('')}
               </ul>`
            : ''
        }
        <div style="background:#f8fafc;border-left:4px solid #2563eb;border-radius:8px;padding:10px 12px;margin-bottom:12px;">
          <div style="font-size:12px;font-weight:800;color:#1e3a8a;margin-bottom:4px;">💡 Try Tonight:</div>
          ${child.needsHelpWith.parentActionTips
            .map((tip) => `<div style="font-size:13px;color:#334155;line-height:1.5;margin-bottom:4px;">• ${escapeHtml(tip)}</div>`)
            .join('')}
        </div>

        ${
          relevantItems.length > 0
            ? `<h3 style="margin:14px 0 6px;font-size:14px;color:#7c3aed;text-transform:uppercase;letter-spacing:.03em;">
                 🌟 Milestones &amp; Reminders
               </h3>
               <ul style="margin:0;padding-left:18px;color:#334155;font-size:14px;line-height:1.6;">
                 ${relevantItems.map((line) => `<li>${line}</li>`).join('')}
               </ul>`
            : ''
        }
      </div>`;
    })
    .join('');

  const ctaHtml = dashboardUrl
    ? `<div style="text-align:center;margin:22px 0;">
         <a href="${escapeHtml(dashboardUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:12px 24px;border-radius:12px;">
           Open Parent Dashboard →
         </a>
       </div>`
    : '';

  const unsubHtml = unsubscribeUrl
    ? `<p style="margin:8px 0 0;font-size:12px;color:#94a3b8;">
         Don’t want automatic updates? <a href="${escapeHtml(unsubscribeUrl)}" target="_blank" rel="noopener noreferrer" style="color:#64748b;">Unsubscribe in 1 click</a>.
       </p>`
    : '';

  const appBase = String(process.env.APP_PUBLIC_URL || 'https://tutor.balalpoulo.com').replace(/\/+$/, '');
  const logoUrl = `${appBase}/icon-192.png`;
  const preheaderText = `${report.periodLabel} update for ${namesSummary} — wins, tricky spots, and a 5-minute parent plan.`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="display:none;font-size:1px;color:#f1f5f9;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${escapeHtml(preheaderText)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>
  <div style="max-width:640px;margin:0 auto;padding:24px 14px;">
    <div style="background-color:#1d4ed8;background-image:linear-gradient(135deg,#1d4ed8,#0f766e);border-radius:18px;padding:22px 24px;color:#ffffff;margin-bottom:18px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
        <tr>
          <td width="56" valign="top" style="padding-right:14px;">
            <img src="${escapeHtml(logoUrl)}" alt="Tutor Balal" width="46" height="46" style="display:block;width:46px;height:46px;border-radius:12px;border:2px solid rgba(255,255,255,0.35);background:#ffffff;" />
          </td>
          <td valign="middle">
            <div style="font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#dbeafe;">
              Tutor Balal • ${escapeHtml(report.periodLabel)} Family Progress Digest
            </div>
            <h1 style="margin:6px 0 4px;font-size:21px;line-height:1.25;color:#ffffff;">
              Hi ${escapeHtml(report.parent.name)}! Here’s how ${escapeHtml(namesSummary)} did.
            </h1>
            <p style="margin:0;font-size:14px;color:#e0f2fe;">
              Summary of the last ${report.periodDays} ${report.periodDays === 1 ? 'day' : 'days'} — wins, tricky spots, and a quick 5-minute parent game plan.
            </p>
          </td>
        </tr>
      </table>
    </div>

    ${childBlocksHtml || '<p style="color:#475569;">No child profiles found yet.</p>'}
    ${ctaHtml}

    <div style="text-align:center;padding:12px 8px;color:#64748b;font-size:12px;line-height:1.6;">
      <p style="margin:0;">Sent by <strong style="color:#334155;">Tutor Balal</strong> (Balal Poulo) • 100% factual summary from your family’s practice log.</p>
      ${unsubHtml}
    </div>
  </div>
</body>
</html>`;

  // Plain-text fallback
  const textLines = [
    `Tutor Balal ${report.periodLabel} Progress Update`,
    `Hi ${report.parent.name},`,
    `Here is a summary of the last ${report.periodDays} ${report.periodDays === 1 ? 'day' : 'days'}:`,
    '',
  ];
  for (const child of report.children) {
    const s = child.student;
    const ov = child.overview;
    textLines.push(`=== ${s.name} (${s.gradeLabel}) ===`);
    textLines.push(
      `Stars earned: +${ov.starsEarnedInPeriod} | Streak: ${s.currentStreakDays}d | Reading: ${
        ov.avgReadingAccuracy !== null ? `${ov.avgReadingAccuracy}% (${ov.avgReadingWpm} WPM)` : '—'
      } | Math Mastery: ${ov.avgMathMastery !== null ? `${ov.avgMathMastery}%` : '—'}`
    );
    textLines.push(
      `Completed: ${ov.readingCount} reading(s), ${ov.mathCompletedCount} math skill(s), ${ov.questsCount} quest(s), ${ov.financeCount} money lesson(s)`
    );
    if (child.missed.readingWords.length > 0) {
      textLines.push(
        `Missed reading words: ${child.missed.readingWords.map((w) => w.expectedWord).join(', ')}`
      );
    }
    if (child.missed.spellingWords.length > 0) {
      textLines.push(
        `Spelling retry words: ${child.missed.spellingWords.map((w) => w.word).join(', ')}`
      );
    }
    if (child.needsHelpWith.parentActionTips.length > 0) {
      textLines.push('Try tonight:');
      for (const tip of child.needsHelpWith.parentActionTips) {
        textLines.push(`  - ${tip}`);
      }
    }
    textLines.push('');
  }
  if (dashboardUrl) textLines.push(`Parent Dashboard: ${dashboardUrl}`);
  if (unsubscribeUrl) textLines.push(`Unsubscribe: ${unsubscribeUrl}`);

  return {
    subject,
    html,
    text: textLines.join('\n'),
  };
}
