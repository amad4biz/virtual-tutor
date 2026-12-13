/**
 * Shared deterministic helpers for all 140 K-6 Math problem generators.
 */

export const KID_NAMES = [
  'Maya',
  'Leo',
  'Aliou',
  'Kadiatou',
  'Sam',
  'Nia',
  'Elena',
  'Diego',
  'Sofia',
  'Marcus',
  'Zara',
  'Omar',
  'Priya',
  'Noah',
  'Amina',
  'Samba',
];

export const ITEMS = [
  { singular: 'acorn', plural: 'acorns', emoji: '🌰' },
  { singular: 'star', plural: 'stars', emoji: '⭐' },
  { singular: 'apple', plural: 'apples', emoji: '🍎' },
  { singular: 'cupcake', plural: 'cupcakes', emoji: '🧁' },
  { singular: 'cookie', plural: 'cookies', emoji: '🍪' },
  { singular: 'sticker', plural: 'stickers', emoji: '🌟' },
  { singular: 'crayon', plural: 'crayons', emoji: '🖍️' },
  { singular: 'marble', plural: 'marbles', emoji: '🔵' },
];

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

export function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b);
}

export function simplifyFraction(num, den) {
  const g = gcd(num, den);
  return { num: num / g, den: den / g };
}

export function formatNum(n, decimals = 0) {
  if (decimals > 0) {
    return Number(n).toFixed(decimals);
  }
  return String(Math.round(n));
}

export function uniqueNumChoices(
  correct,
  { min = 0, step = 1, prefix = '', suffix = '', decimals = 0, allowNegative = false } = {}
) {
  const effectiveMin = allowNegative ? -1e9 : min;
  const fmt = (n) => `${prefix}${formatNum(n, decimals)}${suffix}`;
  const correctStr = fmt(correct);
  const set = new Set([correctStr]);
  const offsets = shuffle([-3, -2, -1, 1, 2, 3, 4, -4, 5, 10, -5, 6, -6]);

  for (const off of offsets) {
    if (set.size >= 4) break;
    const cand = Number((correct + off * step).toFixed(decimals));
    if (cand >= effectiveMin) {
      set.add(fmt(cand));
    }
  }
  let bump = 1;
  while (set.size < 4) {
    const cand = Number((correct + bump * step).toFixed(decimals));
    if (cand >= effectiveMin) {
      set.add(fmt(cand));
    }
    bump++;
  }
  return { choices: shuffle([...set]), correctChoice: correctStr };
}

export function uniqueTextChoices(correct, distractors = []) {
  const correctStr = String(correct).trim();
  const set = new Set([correctStr]);
  for (const d of shuffle(distractors)) {
    if (set.size >= 4) break;
    const s = String(d || '').trim();
    if (s && s !== correctStr) set.add(s);
  }
  let idx = 1;
  while (set.size < 4) {
    set.add(`${correctStr} (${idx++})`);
  }
  return { choices: shuffle([...set]), correctChoice: correctStr };
}

export function uniqueFractionChoices(num, den, extras = []) {
  const correctStr = `${num}/${den}`;
  const candidates = [
    ...extras,
    `${Math.max(1, num + 1)}/${den}`,
    `${Math.max(1, num - 1)}/${den}`,
    `${num}/${den + 1}`,
    `${num}/${Math.max(2, den - 1)}`,
    `${num + 2}/${den}`,
    `${num + 1}/${den + 2}`,
  ];
  return uniqueTextChoices(correctStr, candidates);
}

export function tenFrameAscii(filled, emoji = '🍎') {
  const safe = Math.max(0, Math.min(10, filled));
  const cells = Array.from({ length: 10 }, (_, i) => (i < safe ? `[${emoji}]` : '[  ]'));
  return `${cells.slice(0, 5).join('')}\n${cells.slice(5, 10).join('')}`;
}
