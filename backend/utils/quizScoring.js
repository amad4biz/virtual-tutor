/**
 * Single source of truth for quiz completion passing threshold across Tutor Balal.
 * A quiz-based task is marked completed only when the student scores at least 75%:
 *  - 4-question quizzes: 3/4 (75%) passes, 2/4 (50%) retries
 *  - 5-question quests/lessons: 4/5 (80%) passes, 3/5 (60%) retries
 *  - 6-question lessons: 5/6 (83%) passes, 4/6 (67%) retries
 *  - 10-question drills: 8/10 (80%) passes, 7/10 (70%) retries
 */
export const QUIZ_PASS_THRESHOLD_PCT = 75;

/**
 * Reusable MySQL WHERE predicate for tables storing score_correct & total_questions
 * (skill_quest_runs, finance_sessions). Uses exact integer math to avoid float rounding edge cases.
 */
export const PASSED_SCORE_SQL = `total_questions > 0 AND score_correct * 100 >= total_questions * ${QUIZ_PASS_THRESHOLD_PCT}`;

/**
 * Evaluates whether a quiz score meets the passing threshold (default 75%).
 * Accepts either (scoreCorrect, totalQuestions) for exact integer comparison,
 * or scorePct (0..100).
 */
export function evaluateQuizScore({
  scoreCorrect = null,
  totalQuestions = null,
  scorePct = null,
  thresholdPct = QUIZ_PASS_THRESHOLD_PCT,
} = {}) {
  const requiredScorePct = Math.max(0, Math.min(100, Math.round(Number(thresholdPct || QUIZ_PASS_THRESHOLD_PCT))));

  if (scoreCorrect !== null && scoreCorrect !== undefined && totalQuestions !== null && totalQuestions !== undefined) {
    const total = Math.max(0, Math.round(Number(totalQuestions)));
    const correct = Math.max(0, Math.min(total, Math.round(Number(scoreCorrect))));
    if (total === 0) {
      return { passed: false, scorePct: 0, requiredScorePct };
    }
    const passed = correct * 100 >= total * requiredScorePct;
    const pct = Math.round((correct / total) * 100);
    return { passed, scorePct: pct, requiredScorePct };
  }

  const clamped = Math.max(0, Math.min(100, Math.round(Number(scorePct ?? 0))));
  return {
    passed: clamped >= requiredScorePct,
    scorePct: clamped,
    requiredScorePct,
  };
}
