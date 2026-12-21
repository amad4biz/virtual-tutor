/**
 * Shared helpers for Money Smarts scenario generators.
 */

export const KIDS = ['Maya', 'Leo', 'Aliou', 'Kadiatou', 'Sam', 'Nia', 'Elena', 'Diego', 'Sofia', 'Marcus', 'Zara', 'Omar', 'Priya', 'Noah'];

export function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function uniqueMoneyChoices(correct, { min = 1, step = 1, prefix = '$', suffix = '', decimals = 0 } = {}) {
  const fmt = (n) => `${prefix}${decimals > 0 ? n.toFixed(decimals) : Math.round(n)}${suffix}`;
  const correctStr = fmt(correct);
  const set = new Set([correctStr]);
  const offsets = shuffle([-3, -2, -1, 1, 2, 3, 4, -4, 5, -5]);

  for (const off of offsets) {
    if (set.size >= 4) break;
    const cand = Number((correct + off * step).toFixed(decimals));
    if (cand >= min) set.add(fmt(cand));
  }
  let bump = 1;
  while (set.size < 4) {
    set.add(fmt(Number((correct + bump * step).toFixed(decimals))));
    bump++;
  }
  return { choices: shuffle([...set]), correctChoice: correctStr };
}
