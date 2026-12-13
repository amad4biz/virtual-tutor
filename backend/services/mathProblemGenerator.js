/**
 * Dynamic Mathematically-Verified Math Problem Generator (All 140 K-6 Skills: 20 per grade)
 * Generates 3 fresh progressive problems per call:
 *   1. Visual Warm-Up
 *   2. Skill Practice
 *   3. Real-World Word Problem
 * Guarantees 4 unique answer choices with exact verified arithmetic.
 */

import { GRADE_0_GENERATORS } from './mathGenerators/grade0.js';
import { GRADE_1_GENERATORS } from './mathGenerators/grade1.js';
import { GRADE_2_GENERATORS } from './mathGenerators/grade2.js';
import { GRADE_3_GENERATORS } from './mathGenerators/grade3.js';
import { GRADE_4_GENERATORS } from './mathGenerators/grade4.js';
import { GRADE_5_GENERATORS } from './mathGenerators/grade5.js';
import { GRADE_6_GENERATORS } from './mathGenerators/grade6.js';

const KID_NAMES = ['Maya', 'Leo', 'Aliou', 'Kadiatou', 'Sam', 'Nia', 'Elena', 'Diego', 'Sofia', 'Marcus', 'Zara', 'Omar', 'Priya', 'Noah'];
const ITEMS = [
  { singular: 'acorn', plural: 'acorns', emoji: '🌰' },
  { singular: 'star', plural: 'stars', emoji: '⭐' },
  { singular: 'apple', plural: 'apples', emoji: '🍎' },
  { singular: 'cupcake', plural: 'cupcakes', emoji: '🧁' },
  { singular: 'cookie', plural: 'cookies', emoji: '🍪' },
  { singular: 'sticker', plural: 'stickers', emoji: '🌟' },
  { singular: 'crayon', plural: 'crayons', emoji: '🖍️' },
  { singular: 'marble', plural: 'marbles', emoji: '🔵' },
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function uniqueNumChoices(correct, { min = 0, step = 1, prefix = '', suffix = '', decimals = 0 } = {}) {
  const fmt = (n) => `${prefix}${decimals > 0 ? n.toFixed(decimals) : Math.round(n)}${suffix}`;
  const correctStr = fmt(correct);
  const set = new Set([correctStr]);
  const offsets = shuffle([-3, -2, -1, 1, 2, 3, 4, -4, 5, 10, -5]);

  for (const off of offsets) {
    if (set.size >= 4) break;
    const cand = Number((correct + off * step).toFixed(decimals));
    if (cand >= min) {
      set.add(fmt(cand));
    }
  }
  let bump = 1;
  while (set.size < 4) {
    const cand = Number((correct + bump * step).toFixed(decimals));
    set.add(fmt(cand));
    bump++;
  }
  return { choices: shuffle([...set]), correctChoice: correctStr };
}

function tenFrameAscii(filled, emoji) {
  const cells = Array.from({ length: 10 }, (_, i) => (i < filled ? `[${emoji}]` : '[  ]'));
  return `${cells.slice(0, 5).join('')}\n${cells.slice(5, 10).join('')}`;
}

function gcd(a, b) {
  return b === 0 ? a : gcd(b, a % b);
}

const GENERATORS = {
  // ==================== GRADE 0 (KINDERGARTEN) ====================
  grade0_counting_ten_frames() {
    const [a1, a2, a3] = shuffle([2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3);
    const it1 = pick(ITEMS);
    const it2 = pick(ITEMS);
    const k1 = pick(KID_NAMES);
    const k2 = pick(KID_NAMES);
    const c1 = uniqueNumChoices(10 - a1, { min: 1 });
    const c2 = uniqueNumChoices(10 - a2, { min: 1 });
    const c3 = uniqueNumChoices(10 - a3, { min: 1 });
    return [
      {
        label: 'Visual Warm-Up',
        question: `${k1} placed ${a1} ${it1.plural} inside a 10-frame. How many MORE are needed to fill all 10 boxes?`,
        visualModelText: tenFrameAscii(a1, it1.emoji),
        ...c1,
        celebrationExplanation: `Hoo-hoo! ${a1} + ${10 - a1} fills all 10 boxes!`,
      },
      {
        label: 'Skill Practice',
        question: `Count the empty boxes: ${a2} + ? = 10`,
        visualModelText: tenFrameAscii(a2, it2.emoji),
        ...c2,
        celebrationExplanation: `Spot on! ${a2} and ${10 - a2} are partners to 10!`,
      },
      {
        label: 'Word Problem',
        question: `${k2} has ${a3} toy cars inside a 10-car tray. How many more toy cars fit in the empty spots to make 10?`,
        visualModelText: tenFrameAscii(a3, '🚗'),
        ...c3,
        celebrationExplanation: `Awesome! ${a3} + ${10 - a3} = 10 toy cars!`,
      },
    ];
  },

  grade0_shapes_sides() {
    const bank = shuffle([
      {
        label: 'Visual Warm-Up',
        question: 'Which flat shape has exactly 3 straight sides and 3 pointy corners?',
        visualModelText: '    /\\\n   /  \\\n  /____\\',
        choices: ['Circle', 'Triangle', 'Square', 'Rectangle'],
        correctChoice: 'Triangle',
        celebrationExplanation: 'Awesome! A triangle always has 3 straight sides and 3 corners!',
      },
      {
        label: 'Skill Practice',
        question: 'Which shape has 4 EQUAL straight sides and 4 square corners?',
        visualModelText: '+-----+\n|     |\n+-----+',
        choices: ['Triangle', 'Circle', 'Square', 'Oval'],
        correctChoice: 'Square',
        celebrationExplanation: 'Spot on! A square has 4 equal straight sides!',
      },
      {
        label: 'Word Problem',
        question: `${pick(KID_NAMES)} traced around a round dinner plate with ZERO straight sides. Which shape is the plate?`,
        visualModelText: '⭕  Smooth & round all the way around!',
        choices: ['Circle', 'Square', 'Triangle', 'Rectangle'],
        correctChoice: 'Circle',
        celebrationExplanation: 'Great spotting! A circle is completely round with 0 straight sides!',
      },
      {
        label: 'Word Problem',
        question: `${pick(KID_NAMES)} wants to put 1 shiny sticker on every corner of a rectangular greeting card. How many corners does a rectangle have?`,
        visualModelText: '+---------+\n|   💌    |\n+---------+',
        choices: ['2', '3', '4', '6'],
        correctChoice: '4',
        celebrationExplanation: 'Yes! A rectangle has 4 straight sides and 4 corners!',
      },
      {
        label: 'Skill Practice',
        question: 'A stop sign shaped like a hexagon has 6 straight sides. How many sides does a triangle have?',
        visualModelText: 'Triangle = "Tri" (like tricycle!)',
        choices: ['2', '3', '4', '5'],
        correctChoice: '3',
        celebrationExplanation: 'You got it! "Tri" means 3 straight sides!',
      },
    ]);
    return bank.slice(0, 3).map((p, idx) => ({
      ...p,
      label: idx === 0 ? 'Visual Warm-Up' : idx === 1 ? 'Skill Practice' : 'Word Problem',
    }));
  },

  grade0_counting_on_addition() {
    const pairs = [
      [randInt(3, 6), randInt(1, 4)],
      [randInt(4, 7), randInt(1, 3)],
      [randInt(2, 5), randInt(2, 5)],
    ];
    const it = pick(ITEMS);
    const kid = pick(KID_NAMES);
    return pairs.map(([a, b], idx) => {
      const sum = a + b;
      const c = uniqueNumChoices(sum, { min: 2 });
      if (idx === 0) {
        return {
          label: 'Visual Warm-Up',
          question: `Start at ${a} and count on ${b} more. What is ${a} + ${b}?`,
          visualModelText: `${it.emoji.repeat(a)}  +  ${it.emoji.repeat(b)}`,
          ...c,
          celebrationExplanation: `Awesome hopping! ${a} + ${b} = ${sum}!`,
        };
      }
      if (idx === 1) {
        return {
          label: 'Skill Practice',
          question: `Count on to find the sum: ${a} + ${b} = ?`,
          visualModelText: `Start at ${a}, hop forward ${b} steps!`,
          ...c,
          celebrationExplanation: `Spot on! Starting at ${a} and hopping ${b} lands on ${sum}!`,
        };
      }
      return {
        label: 'Word Problem',
        question: `${kid} found ${a} shiny ${it.plural} in the morning and ${b} more after lunch. How many ${it.plural} does ${kid} have altogether?`,
        visualModelText: `${a} ${it.plural}  +  ${b} more  =  ?`,
        ...c,
        celebrationExplanation: `Super counting! ${a} + ${b} = ${sum} ${it.plural}!`,
      };
    });
  },

  grade0_take_away_subtraction() {
    const it = pick(ITEMS);
    const kid = pick(KID_NAMES);
    const sets = [
      [randInt(6, 9), randInt(2, 4)],
      [randInt(7, 10), randInt(2, 5)],
      [randInt(6, 10), randInt(1, 4)],
    ];
    return sets.map(([a, b], idx) => {
      const diff = a - b;
      const c = uniqueNumChoices(diff, { min: 0 });
      if (idx === 0) {
        return {
          label: 'Visual Warm-Up',
          question: `There are ${a} ${it.plural}. We take away ${b}. How many are left?`,
          visualModelText: `${it.emoji.repeat(a)}  (take away ${b})`,
          ...c,
          celebrationExplanation: `Great job! ${a} − ${b} = ${diff} left!`,
        };
      }
      if (idx === 1) {
        return {
          label: 'Skill Practice',
          question: `Hop backward to solve: ${a} − ${b} = ?`,
          visualModelText: `Start at ${a} and hop back ${b} steps!`,
          ...c,
          celebrationExplanation: `Spot on! ${a} minus ${b} equals ${diff}!`,
        };
      }
      return {
        label: 'Word Problem',
        question: `${kid} had ${a} ${it.plural} in a bowl and shared ${b} with a friend. How many ${it.plural} are left?`,
        visualModelText: `${a} − ${b} = ?`,
        ...c,
        celebrationExplanation: `Awesome! ${a} take away ${b} leaves ${diff} ${it.plural}!`,
      };
    });
  },

  // ==================== GRADE 1 ====================
  grade1_addition_within_20() {
    const pairs = shuffle([
      [8, 5], [9, 4], [7, 6], [8, 7], [9, 6], [7, 5], [8, 6], [9, 7], [6, 5], [9, 8],
    ]).slice(0, 3);
    const kid = pick(KID_NAMES);
    const it = pick(ITEMS);
    return pairs.map(([a, b], idx) => {
      const toTen = 10 - a;
      const left = b - toTen;
      const sum = a + b;
      const c = uniqueNumChoices(sum, { min: 10 });
      if (idx === 0) {
        return {
          label: 'Visual Warm-Up',
          question: `Use the Make-a-Ten trick to solve: ${a} + ${b} = ?`,
          visualModelText: `${a} + ${toTen} = 10  -->  10 + ${left} = ?`,
          ...c,
          celebrationExplanation: `Brilliant! ${a} + ${toTen} makes 10, and 10 + ${left} = ${sum}!`,
        };
      }
      if (idx === 1) {
        return {
          label: 'Skill Practice',
          question: `Solve within 20: ${a} + ${b} = ?`,
          visualModelText: `Make 10 first: ${a} + ${toTen} + ${left}`,
          ...c,
          celebrationExplanation: `Awesome! ${a} + ${b} = ${sum}!`,
        };
      }
      return {
        label: 'Word Problem',
        question: `${kid} collected ${a} red ${it.plural} and ${b} yellow ${it.plural}. How many ${it.plural} did ${kid} collect in all?`,
        visualModelText: `${a} + ${b}  -->  10 + ${left} = ?`,
        ...c,
        celebrationExplanation: `Super! ${a} + ${b} = ${sum} ${it.plural}!`,
      };
    });
  },

  grade1_telling_time_half_hour() {
    const h1 = randInt(1, 11);
    const h2 = ((h1 + 2) % 12) || 12;
    const h3 = randInt(2, 7);
    const nextH1 = h1 === 12 ? 1 : h1 + 1;
    const c1 = shuffle([`${h1}:30`, `${h1}:00`, `${nextH1}:30`, `6:30`].filter((v, i, a) => a.indexOf(v) === i));
    while (c1.length < 4) c1.push(`${((h1 + c1.length) % 12) || 12}:00`);
    const c2 = shuffle([`${h2}:00`, `${h2}:30`, `12:00`, `${((h2 + 1) % 12) || 12}:00`].filter((v, i, a) => a.indexOf(v) === i));
    while (c2.length < 4) c2.push(`${((h2 + c2.length) % 12) || 12}:30`);
    const c3 = shuffle([`${h3}:30`, `${h3 + 1}:00`, `${h3}:00`, `${h3 + 1}:30`]);
    return [
      {
        label: 'Visual Warm-Up',
        question: `The short hour hand is halfway between ${h1} and ${nextH1}, and the long minute hand points straight down at 6. What time is it?`,
        visualModelText: `Short hand: past ${h1}  |  Long hand: on 6 (30 minutes)`,
        choices: c1.slice(0, 4),
        correctChoice: `${h1}:30`,
        celebrationExplanation: `Tick-tock! Pointing to 6 means 30 minutes past ${h1}, so it is ${h1}:30!`,
      },
      {
        label: 'Skill Practice',
        question: `The short hour hand points right at ${h2}, and the long minute hand points straight up at 12. What time is it?`,
        visualModelText: `Short hand: on ${h2}  |  Long hand: on 12 (:00)`,
        choices: c2.slice(0, 4),
        correctChoice: `${h2}:00`,
        celebrationExplanation: `Spot on! Long hand on 12 means exactly ${h2}:00!`,
      },
      {
        label: 'Word Problem',
        question: `Reading club starts at ${h3}:00 and lasts for one half-hour (30 minutes). What time does reading club end?`,
        visualModelText: `${h3}:00  +  30 minutes  =  ?`,
        choices: c3,
        correctChoice: `${h3}:30`,
        celebrationExplanation: `Right on time! 30 minutes after ${h3}:00 is ${h3}:30!`,
      },
    ];
  },

  grade1_number_line_subtraction() {
    const pairs = shuffle([
      [13, 5], [14, 6], [15, 7], [16, 8], [12, 5], [14, 8], [17, 9], [15, 6], [13, 6],
    ]).slice(0, 3);
    const kid = pick(KID_NAMES);
    const it = pick(ITEMS);
    return pairs.map(([a, b], idx) => {
      const toTen = a - 10;
      const rem = b - toTen;
      const ans = a - b;
      const c = uniqueNumChoices(ans, { min: 1 });
      if (idx === 0) {
        return {
          label: 'Visual Warm-Up',
          question: `Hop back to 10 first to solve: ${a} − ${b} = ?`,
          visualModelText: `${a} --(-${toTen})--> 10 --(-${rem})--> ?`,
          ...c,
          celebrationExplanation: `Awesome! ${a} − ${toTen} = 10, and 10 − ${rem} = ${ans}!`,
        };
      }
      if (idx === 1) {
        return {
          label: 'Skill Practice',
          question: `What is ${a} − ${b}?`,
          visualModelText: `Hop back ${toTen} to 10, then ${rem} more!`,
          ...c,
          celebrationExplanation: `Spot on! ${a} − ${b} = ${ans}!`,
        };
      }
      return {
        label: 'Word Problem',
        question: `${kid} had ${a} ${it.plural} for class and gave away ${b}. How many ${it.plural} are left?`,
        visualModelText: `${a} − ${b} = ?`,
        ...c,
        celebrationExplanation: `Great subtraction! ${a} − ${b} = ${ans} ${it.plural} left!`,
      };
    });
  },

  grade1_word_problems_compare() {
    const k1 = pick(KID_NAMES);
    const k2 = pick(KID_NAMES.filter((n) => n !== k1));
    const it = pick(ITEMS);
    const a1 = randInt(5, 9);
    const b1 = randInt(4, 8);
    const big2 = randInt(11, 18);
    const small2 = randInt(4, 9);
    const start3 = randInt(12, 18);
    const left3 = randInt(4, 8);
    return [
      {
        label: 'Visual Warm-Up',
        question: `There are ${a1} blue birds in a tree and ${b1} yellow birds fly over to join them. How many birds are in the tree altogether?`,
        visualModelText: `${a1} blue birds  +  ${b1} yellow birds  =  ?`,
        ...uniqueNumChoices(a1 + b1, { min: 5 }),
        celebrationExplanation: `Tweet-tweet! ${a1} + ${b1} = ${a1 + b1} birds altogether!`,
      },
      {
        label: 'Skill Practice',
        question: `${k1} has ${big2} ${it.plural} and ${k2} has ${small2} ${it.plural}. How many MORE ${it.plural} does ${k1} have?`,
        visualModelText: `${big2} − ${small2} = ?`,
        ...uniqueNumChoices(big2 - small2, { min: 1 }),
        celebrationExplanation: `Super comparing! ${big2} − ${small2} = ${big2 - small2} more!`,
      },
      {
        label: 'Word Problem',
        question: `A sunny pond had ${start3} frogs on a log. Then ${left3} frogs splashed into the water. How many frogs are still on the log?`,
        visualModelText: `${start3} frogs − ${left3} splashed in = ?`,
        ...uniqueNumChoices(start3 - left3, { min: 1 }),
        celebrationExplanation: `Ribbit! ${start3} − ${left3} = ${start3 - left3} frogs still on the log!`,
      },
    ];
  },

  // ==================== GRADE 2 ====================
  grade2_two_digit_regrouping() {
    const makePair = () => {
      const onesA = randInt(5, 9);
      const onesB = randInt(11 - onesA, 9);
      const tensA = randInt(1, 5);
      const tensB = randInt(1, 3);
      return [tensA * 10 + onesA, tensB * 10 + onesB];
    };
    const [a1, b1] = makePair();
    const [a2, b2] = makePair();
    const [a3, b3] = makePair();
    const kid = pick(KID_NAMES);
    const it = pick(ITEMS);
    return [
      {
        label: 'Visual Warm-Up',
        question: `${kid} collected ${a1} shiny ${it.plural} and received ${b1} more. How many ${it.plural} now?`,
        visualModelText: `  ${a1}\n+ ${b1}\n----`,
        ...uniqueNumChoices(a1 + b1, { min: 20 }),
        celebrationExplanation: `Super regrouping! ${a1} + ${b1} = ${a1 + b1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Solve with regrouping: ${a2} + ${b2} = ?`,
        visualModelText: `  ${a2}\n+ ${b2}\n----`,
        ...uniqueNumChoices(a2 + b2, { min: 20 }),
        celebrationExplanation: `Spot on! ${a2} + ${b2} = ${a2 + b2}!`,
      },
      {
        label: 'Word Problem',
        question: `A school library placed ${a3} picture books on the top shelf and ${b3} chapter books on the bottom shelf. How many books are on both shelves together?`,
        visualModelText: `${a3} books + ${b3} books = ?`,
        ...uniqueNumChoices(a3 + b3, { min: 20 }),
        celebrationExplanation: `Awesome! ${a3} + ${b3} = ${a3 + b3} books!`,
      },
    ];
  },

  grade2_counting_coins() {
    const q1 = randInt(1, 2);
    const d1 = randInt(1, 3);
    const n1 = randInt(1, 2);
    const tot1 = q1 * 25 + d1 * 10 + n1 * 5;

    const q2 = randInt(1, 3);
    const d2 = randInt(1, 3);
    const tot2 = q2 * 25 + d2 * 10;

    const q3 = randInt(1, 2);
    const d3 = randInt(1, 2);
    const has3 = q3 * 25 + d3 * 10;
    const need3 = pick([10, 15, 20, 25]);
    const goal3 = has3 + need3;
    const kid = pick(KID_NAMES);

    return [
      {
        label: 'Visual Warm-Up',
        question: `${kid} has ${q1} ${q1 === 1 ? 'quarter (25¢)' : 'quarters (25¢ each)'}, ${d1} ${d1 === 1 ? 'dime (10¢)' : 'dimes (10¢ each)'}, and ${n1} ${n1 === 1 ? 'nickel (5¢)' : 'nickels (5¢ each)'}. How many cents in all?`,
        visualModelText: `${'[25¢]'.repeat(q1)} + ${'[10¢]'.repeat(d1)} + ${'[5¢]'.repeat(n1)}`,
        ...uniqueNumChoices(tot1, { min: 15, step: 5, suffix: '¢' }),
        celebrationExplanation: `Ka-ching! ${q1 * 25}¢ + ${d1 * 10}¢ + ${n1 * 5}¢ = ${tot1}¢!`,
      },
      {
        label: 'Skill Practice',
        question: `Count these coins: ${q2} ${q2 === 1 ? 'quarter (25¢)' : 'quarters (25¢ each)'} and ${d2} ${d2 === 1 ? 'dime (10¢)' : 'dimes (10¢ each)'}. What is the total?`,
        visualModelText: `${'[25¢]'.repeat(q2)} + ${'[10¢]'.repeat(d2)}`,
        ...uniqueNumChoices(tot2, { min: 25, step: 5, suffix: '¢' }),
        celebrationExplanation: `Awesome! ${q2 * 25}¢ + ${d2 * 10}¢ = ${tot2}¢!`,
      },
      {
        label: 'Word Problem',
        question: `A glowing pencil costs ${goal3}¢. ${kid} has ${q3} ${q3 === 1 ? 'quarter (25¢)' : 'quarters (25¢ each)'} and ${d3} ${d3 === 1 ? 'dime (10¢)' : 'dimes (10¢ each)'}. How much MORE money does ${kid} need?`,
        visualModelText: `${'[25¢]'.repeat(q3)} + ${'[10¢]'.repeat(d3)} = ?  |  Goal: ${goal3}¢`,
        ...uniqueNumChoices(need3, { min: 5, step: 5, suffix: '¢' }),
        celebrationExplanation: `Smart shopping! ${kid} has ${has3}¢, and ${goal3}¢ − ${has3}¢ = ${need3}¢ more needed!`,
      },
    ];
  },

  grade2_two_digit_subtraction() {
    const makePair = () => {
      const onesA = randInt(1, 6);
      const onesB = randInt(onesA + 1, 9);
      const tensA = randInt(3, 8);
      const tensB = randInt(1, tensA - 2);
      return [tensA * 10 + onesA, tensB * 10 + onesB];
    };
    const [a1, b1] = makePair();
    const [a2, b2] = makePair();
    const [a3, b3] = makePair();
    const kid = pick(KID_NAMES);
    return [
      {
        label: 'Visual Warm-Up',
        question: `Borrow 1 ten to solve: ${a1} − ${b1} = ?`,
        visualModelText: `  ${a1}\n- ${b1}\n----`,
        ...uniqueNumChoices(a1 - b1, { min: 5 }),
        celebrationExplanation: `Awesome borrowing! ${a1} − ${b1} = ${a1 - b1}!`,
      },
      {
        label: 'Skill Practice',
        question: `What is ${a2} − ${b2}?`,
        visualModelText: `  ${a2}\n- ${b2}\n----`,
        ...uniqueNumChoices(a2 - b2, { min: 5 }),
        celebrationExplanation: `Spot on! ${a2} − ${b2} = ${a2 - b2}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} had ${a3} building blocks in a bin and used ${b3} blocks to build a rocket tower. How many blocks are still in the bin?`,
        visualModelText: `${a3} blocks − ${b3} used = ?`,
        ...uniqueNumChoices(a3 - b3, { min: 5 }),
        celebrationExplanation: `Blast off! ${a3} − ${b3} = ${a3 - b3} blocks left!`,
      },
    ];
  },

  grade2_two_step_word_problems() {
    const s1 = randInt(14, 24);
    const g1 = randInt(5, 11);
    const l1 = randInt(4, 9);
    const a2 = randInt(10, 18);
    const b2 = randInt(8, 15);
    const u2 = randInt(6, 12);
    const e3 = randInt(12, 20);
    const f3 = randInt(10, 18);
    const sp3 = randInt(8, 14);
    const kid = pick(KID_NAMES);
    return [
      {
        label: 'Visual Warm-Up',
        question: `A school bus had ${s1} kids on board. At stop one, ${g1} kids got on. At stop two, ${l1} kids got off. How many kids are on the bus now?`,
        visualModelText: `Step 1: ${s1} + ${g1} = ?  -->  Step 2: ? − ${l1} = ?`,
        ...uniqueNumChoices(s1 + g1 - l1, { min: 5 }),
        celebrationExplanation: `Awesome! ${s1} + ${g1} = ${s1 + g1}, then ${s1 + g1} − ${l1} = ${s1 + g1 - l1} kids!`,
      },
      {
        label: 'Skill Practice',
        question: `${kid} picked ${a2} red apples and ${b2} green apples. Then ${kid}’s family used ${u2} apples to bake a pie. How many apples are left?`,
        visualModelText: `Step 1: ${a2} + ${b2}  -->  Step 2: subtract ${u2}`,
        ...uniqueNumChoices(a2 + b2 - u2, { min: 4 }),
        celebrationExplanation: `Yum! ${a2} + ${b2} = ${a2 + b2}, and ${a2 + b2} − ${u2} = ${a2 + b2 - u2} apples left!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} earned ${e3} game tickets in the morning and ${f3} more after lunch, then spent ${sp3} tickets on a bouncy ball. How many tickets are left?`,
        visualModelText: `Step 1: ${e3} + ${f3}  -->  Step 2: − ${sp3}`,
        ...uniqueNumChoices(e3 + f3 - sp3, { min: 4 }),
        celebrationExplanation: `Winner! ${e3} + ${f3} = ${e3 + f3}, and ${e3 + f3} − ${sp3} = ${e3 + f3 - sp3} tickets left!`,
      },
    ];
  },

  // ==================== GRADE 3 ====================
  grade3_multiplication_arrays() {
    const r1 = randInt(3, 5);
    const c1 = randInt(3, 6);
    const r2 = randInt(4, 8);
    const c2 = randInt(3, 9);
    const r3 = randInt(3, 8);
    const c3 = randInt(4, 9);
    const it = pick(ITEMS);
    const kid = pick(KID_NAMES);
    const gridAscii = Array.from({ length: r1 }, () => Array(c1).fill(it.emoji).join(' ')).join('\n');
    return [
      {
        label: 'Visual Warm-Up',
        question: `Tutor Balal arranged ${it.plural} in ${r1} equal rows with ${c1} in each row. How many ${it.plural} in total?`,
        visualModelText: gridAscii,
        ...uniqueNumChoices(r1 * c1, { min: 4, step: c1 <= 4 ? 2 : 3 }),
        celebrationExplanation: `Spot on! ${r1} rows × ${c1} = ${r1 * c1} ${it.plural}!`,
      },
      {
        label: 'Skill Practice',
        question: `An array has ${r2} equal rows with ${c2} stars in each row. What is ${r2} × ${c2}?`,
        visualModelText: `${r2} equal groups of ${c2} = ?`,
        ...uniqueNumChoices(r2 * c2, { min: 6, step: 3 }),
        celebrationExplanation: `Super skip-counting! ${r2} × ${c2} = ${r2 * c2}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} planted a sunny garden with ${r3} neat rows and ${c3} flower plants in every row. How many flower plants are there altogether?`,
        visualModelText: `${r3} rows × ${c3} plants per row = ?`,
        ...uniqueNumChoices(r3 * c3, { min: 8, step: 3 }),
        celebrationExplanation: `Garden master! ${r3} × ${c3} = ${r3 * c3} flower plants!`,
      },
    ];
  },

  grade3_division_equal_sharing() {
    const g1 = randInt(3, 5);
    const q1 = randInt(3, 7);
    const g2 = randInt(3, 8);
    const q2 = randInt(3, 9);
    const g3 = randInt(3, 7);
    const q3 = randInt(4, 9);
    const it = pick(ITEMS);
    const kid = pick(KID_NAMES);
    return [
      {
        label: 'Visual Warm-Up',
        question: `Share ${g1 * q1} ${it.plural} equally into ${g1} baskets. How many ${it.plural} go inside each basket?`,
        visualModelText: `${g1 * q1} ${it.plural} ÷ ${g1} baskets = ?`,
        ...uniqueNumChoices(q1, { min: 1 }),
        celebrationExplanation: `Fair sharing! ${g1 * q1} ÷ ${g1} = ${q1} because ${g1} × ${q1} = ${g1 * q1}!`,
      },
      {
        label: 'Skill Practice',
        question: `What is ${g2 * q2} ÷ ${g2}?`,
        visualModelText: `Think: ${g2} × ? = ${g2 * q2}`,
        ...uniqueNumChoices(q2, { min: 1 }),
        celebrationExplanation: `Spot on! ${g2 * q2} ÷ ${g2} = ${q2}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} baked ${g3 * q3} cupcakes and packed them equally into ${g3} party boxes. How many cupcakes are in each box?`,
        visualModelText: `${g3 * q3} cupcakes ÷ ${g3} boxes = ?`,
        ...uniqueNumChoices(q3, { min: 2 }),
        celebrationExplanation: `Sweet division! ${g3 * q3} ÷ ${g3} = ${q3} cupcakes per box!`,
      },
    ];
  },

  grade3_equivalent_fractions() {
    const basePairs = shuffle([
      { num: 1, den: 2, mult: 3 },
      { num: 1, den: 2, mult: 4 },
      { num: 1, den: 3, mult: 2 },
      { num: 2, den: 3, mult: 2 },
      { num: 1, den: 4, mult: 2 },
      { num: 3, den: 4, mult: 2 },
      { num: 2, den: 5, mult: 2 },
    ]).slice(0, 3);
    const kid = pick(KID_NAMES);
    return basePairs.map(({ num, den, mult }, idx) => {
      const targetNum = num * mult;
      const targetDen = den * mult;
      const correct = `${targetNum}/${targetDen}`;
      const set = new Set([correct]);
      for (let cand = 1; cand < targetDen && set.size < 4; cand++) {
        if (cand !== targetNum) set.add(`${cand}/${targetDen}`);
      }
      while (set.size < 4) set.add(`${targetNum + set.size}/${targetDen + 2}`);
      const choices = shuffle([...set]);
      if (idx === 0) {
        return {
          label: 'Visual Warm-Up',
          question: `Which fraction covers the EXACT same amount as ${num}/${den} when split into ${targetDen} equal pieces?`,
          visualModelText: `${num}/${den}  =  ?/${targetDen}`,
          choices,
          correctChoice: correct,
          celebrationExplanation: `Awesome! Multiply top & bottom by ${mult}: ${num}/${den} = ${correct}!`,
        };
      }
      if (idx === 1) {
        return {
          label: 'Skill Practice',
          question: `Find the equivalent fraction: ${num}/${den} = ?/${targetDen}`,
          visualModelText: `(${num} × ${mult}) / (${den} × ${mult}) = ?`,
          choices,
          correctChoice: correct,
          celebrationExplanation: `Spot on! ${num}/${den} and ${correct} name the exact same size!`,
        };
      }
      return {
        label: 'Word Problem',
        question: `${kid} ate ${num}/${den} of a fruit bar. A friend cut an identical bar into ${targetDen} equal pieces. Which fraction equals ${kid}’s share?`,
        visualModelText: `${num}/${den} bar  =  ?/${targetDen} bar`,
        choices,
        correctChoice: correct,
        celebrationExplanation: `Fraction detective! ${correct} covers the exact same length as ${num}/${den}!`,
      };
    });
  },

  grade3_mult_div_word_problems() {
    const bags1 = randInt(3, 6);
    const per1 = randInt(4, 8);
    const groups2 = randInt(3, 7);
    const per2 = randInt(4, 9);
    const packs3 = randInt(4, 8);
    const per3 = randInt(5, 9);
    const kid = pick(KID_NAMES);
    return [
      {
        label: 'Visual Warm-Up',
        question: `A soccer coach puts ${per1} balls into each of ${bags1} mesh bags. How many soccer balls does the coach have in total?`,
        visualModelText: `${bags1} bags × ${per1} soccer balls = ?`,
        ...uniqueNumChoices(bags1 * per1, { min: 6, step: 3 }),
        celebrationExplanation: `Goal! We needed the total, so ${bags1} × ${per1} = ${bags1 * per1} balls!`,
      },
      {
        label: 'Skill Practice',
        question: `${groups2 * per2} students split equally into ${groups2} reading circles. How many students are in each circle?`,
        visualModelText: `${groups2 * per2} students ÷ ${groups2} circles = ?`,
        ...uniqueNumChoices(per2, { min: 2 }),
        celebrationExplanation: `Awesome! We shared the known total equally: ${groups2 * per2} ÷ ${groups2} = ${per2}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} bought ${packs3} packs of glowing stickers with ${per3} stickers inside each pack. How many stickers did ${kid} buy altogether?`,
        visualModelText: `${packs3} packs × ${per3} stickers = ?`,
        ...uniqueNumChoices(packs3 * per3, { min: 10, step: 4 }),
        celebrationExplanation: `Stick-tastic! ${packs3} × ${per3} = ${packs3 * per3} stickers!`,
      },
    ];
  },

  // ==================== GRADE 4 ====================
  grade4_area_and_perimeter() {
    const l1 = randInt(5, 10);
    const w1 = randInt(3, 7);
    const l2 = randInt(6, 11);
    const w2 = randInt(3, 7);
    const l3 = randInt(6, 12);
    const w3 = randInt(4, 8);
    const kid = pick(KID_NAMES);
    return [
      {
        label: 'Visual Warm-Up',
        question: `A rectangular garden is ${l1} meters long and ${w1} meters wide. What is the AREA of the garden?`,
        visualModelText: `Area = Length × Width  =  ${l1} × ${w1}`,
        ...uniqueNumChoices(l1 * w1, { min: 10, step: 3, suffix: ' sq m' }),
        celebrationExplanation: `Awesome! Area = ${l1} × ${w1} = ${l1 * w1} sq m!`,
      },
      {
        label: 'Skill Practice',
        question: `What is the PERIMETER (all 4 sides added together) of a poster that is ${l2} inches long and ${w2} inches wide?`,
        visualModelText: `Perimeter = ${l2} + ${w2} + ${l2} + ${w2}`,
        ...uniqueNumChoices(2 * (l2 + w2), { min: 12, step: 2, suffix: ' in' }),
        celebrationExplanation: `Spot on! ${l2} + ${w2} + ${l2} + ${w2} = ${2 * (l2 + w2)} inches!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} wants to build a wooden fence around a rectangular puppy yard that is ${l3} feet long and ${w3} feet wide. How many feet of fencing are needed?`,
        visualModelText: `Fence around the rim -> Perimeter = ${l3} + ${w3} + ${l3} + ${w3}`,
        ...uniqueNumChoices(2 * (l3 + w3), { min: 12, step: 2, suffix: ' ft' }),
        celebrationExplanation: `Puppy-approved! ${l3} + ${w3} + ${l3} + ${w3} = ${2 * (l3 + w3)} feet of fencing!`,
      },
    ];
  },

  grade4_multi_digit_multiplication() {
    const makePair = () => [randInt(1, 4) * 10 + randInt(2, 8), randInt(3, 6)];
    const [a1, m1] = makePair();
    const [a2, m2] = makePair();
    const [a3, m3] = makePair();
    const kid = pick(KID_NAMES);
    const split = (n) => [Math.floor(n / 10) * 10, n % 10];
    const [t1, o1] = split(a1);
    const [t2, o2] = split(a2);
    const [t3, o3] = split(a3);
    return [
      {
        label: 'Visual Warm-Up',
        question: `Use partial products to solve: ${a1} × ${m1} = ?`,
        visualModelText: `(${t1} × ${m1}) + (${o1} × ${m1}) = ?`,
        ...uniqueNumChoices(a1 * m1, { min: 20, step: 4 }),
        celebrationExplanation: `Spot on! ${t1 * m1} + ${o1 * m1} = ${a1 * m1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Use the Box Method to solve: ${a2} × ${m2} = ?`,
        visualModelText: `(${t2} × ${m2}) + (${o2} × ${m2}) = ?`,
        ...uniqueNumChoices(a2 * m2, { min: 20, step: 6 }),
        celebrationExplanation: `Awesome! ${t2 * m2} + ${o2 * m2} = ${a2 * m2}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid}’s science club ordered ${m3} trays of solar batteries with ${a3} batteries in each tray. How many batteries did they order in total?`,
        visualModelText: `(${t3} × ${m3}) + (${o3} × ${m3}) = ?`,
        ...uniqueNumChoices(a3 * m3, { min: 30, step: 5 }),
        celebrationExplanation: `Electric math! ${t3 * m3} + ${o3 * m3} = ${a3 * m3} batteries!`,
      },
    ];
  },

  grade4_division_fact_families() {
    const makeDiv = () => {
      const d = randInt(3, 6);
      const q = randInt(11, 23);
      return [d * q, d, q];
    };
    const [n1, d1, q1] = makeDiv();
    const [n2, d2, q2] = makeDiv();
    const [n3, d3, q3] = makeDiv();
    const kid = pick(KID_NAMES);
    const chunk = (n, d) => {
      const tenChunk = Math.floor(n / (d * 10)) * d * 10;
      return `(${tenChunk} ÷ ${d}) + (${n - tenChunk} ÷ ${d}) = ?`;
    };
    return [
      {
        label: 'Visual Warm-Up',
        question: `Use friendly chunks to solve: ${n1} ÷ ${d1} = ?`,
        visualModelText: chunk(n1, d1),
        ...uniqueNumChoices(q1, { min: 5 }),
        celebrationExplanation: `Awesome! ${n1} ÷ ${d1} = ${q1}!`,
      },
      {
        label: 'Skill Practice',
        question: `What is ${n2} ÷ ${d2}?`,
        visualModelText: chunk(n2, d2),
        ...uniqueNumChoices(q2, { min: 5 }),
        celebrationExplanation: `Spot on! ${d2} × ${q2} = ${n2}, so ${n2} ÷ ${d2} = ${q2}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} packed ${n3} colorful beads equally into ${d3} bracelet kits. How many beads went into each kit?`,
        visualModelText: `${n3} beads ÷ ${d3} kits = ?`,
        ...uniqueNumChoices(q3, { min: 5 }),
        celebrationExplanation: `Creative math! ${n3} ÷ ${d3} = ${q3} beads per kit!`,
      },
    ];
  },

  grade4_comparing_fractions() {
    const pool = shuffle([
      { a: '3/4', b: '3/8', win: '3/4', vis: '3/4 = 6/8  vs  3/8', exp: '3/4 = 6/8, which is larger than 3/8!' },
      { a: '2/3', b: '7/12', win: '2/3', vis: '2/3 = 8/12  vs  7/12', exp: '2/3 = 8/12, which beats 7/12!' },
      { a: '5/6', b: '2/3', win: '5/6', vis: '5/6  vs  2/3 = 4/6', exp: '5/6 is one-sixth larger than 4/6!' },
      { a: '4/5', b: '7/10', win: '4/5', vis: '4/5 = 8/10  vs  7/10', exp: '4/5 = 8/10, which is bigger than 7/10!' },
      { a: '3/5', b: '1/2', win: '3/5', vis: '3/5 = 6/10  vs  1/2 = 5/10', exp: '6/10 is bigger than 5/10!' },
      { a: '7/8', b: '3/4', win: '7/8', vis: '7/8  vs  3/4 = 6/8', exp: '7/8 is larger than 6/8!' },
    ]).slice(0, 3);
    const k1 = pick(KID_NAMES);
    const k2 = pick(KID_NAMES.filter((n) => n !== k1));
    return pool.map((p, idx) => {
      if (idx === 2) {
        return {
          label: 'Word Problem',
          question: `During track practice, ${k1} ran ${p.a} of a mile and ${k2} ran ${p.b} of a mile. Who ran farther?`,
          visualModelText: `${k1}: ${p.a}   |   ${k2}: ${p.b}`,
          choices: shuffle([`${k1} (${p.a})`, `${k2} (${p.b})`, 'Exact same distance', 'Both ran less than 1/4 mile']),
          correctChoice: p.win === p.a ? `${k1} (${p.a})` : `${k2} (${p.b})`,
          celebrationExplanation: `Fast thinking! ${p.exp}`,
        };
      }
      return {
        label: idx === 0 ? 'Visual Warm-Up' : 'Skill Practice',
        question: `Which fraction is GREATER: ${p.a} or ${p.b}?`,
        visualModelText: p.vis,
        choices: shuffle([p.a, p.b, 'They are equal', 'Both equal 1/4']),
        correctChoice: p.win,
        celebrationExplanation: `Spot on! ${p.exp}`,
      };
    });
  },

  // ==================== GRADE 5 ====================
  grade5_adding_unlike_fractions() {
    const pool = shuffle([
      { eq: '1/2 + 1/4', conv: '2/4 + 1/4', ans: '3/4', wrong: ['2/6', '2/4', '3/6'] },
      { eq: '1/3 + 1/6', conv: '2/6 + 1/6', ans: '3/6 (or 1/2)', wrong: ['2/9', '4/6', '1/6'] },
      { eq: '2/5 + 3/10', conv: '4/10 + 3/10', ans: '7/10', wrong: ['5/15', '6/10', '9/10'] },
      { eq: '1/4 + 3/8', conv: '2/8 + 3/8', ans: '5/8', wrong: ['4/12', '4/8', '7/8'] },
      { eq: '1/2 + 1/6', conv: '3/6 + 1/6', ans: '4/6 (or 2/3)', wrong: ['2/8', '3/6', '5/6'] },
      { eq: '1/3 + 5/12', conv: '4/12 + 5/12', ans: '9/12 (or 3/4)', wrong: ['6/15', '7/12', '10/12'] },
    ]).slice(0, 3);
    const kid = pick(KID_NAMES);
    return pool.map((p, idx) => ({
      label: idx === 0 ? 'Visual Warm-Up' : idx === 1 ? 'Skill Practice' : 'Word Problem',
      question:
        idx === 2
          ? `${kid} used ${p.eq.split(' + ')[0]} yard of blue ribbon and ${p.eq.split(' + ')[1]} yard of silver ribbon for a banner. How much ribbon in total?`
          : `Find the sum: ${p.eq} = ?`,
      visualModelText: `${p.eq}  -->  ${p.conv} = ?`,
      choices: shuffle([p.ans, ...p.wrong]),
      correctChoice: p.ans,
      celebrationExplanation: `Brilliant! ${p.conv} = ${p.ans}!`,
    }));
  },

  grade5_decimals_place_value() {
    const makeMoney = () => {
      const a = randInt(125, 485);
      const b = randInt(110, 395);
      return [a / 100, b / 100, (a + b) / 100];
    };
    const [a1, b1, s1] = makeMoney();
    const [a2, b2, s2] = makeMoney();
    const [a3, b3, s3] = makeMoney();
    const kid = pick(KID_NAMES);
    return [
      {
        label: 'Visual Warm-Up',
        question: `A toy rocket costs $${a1.toFixed(2)} and a sticker pack costs $${b1.toFixed(2)}. What is the total cost?`,
        visualModelText: `  $${a1.toFixed(2)}\n+ $${b1.toFixed(2)}\n-------`,
        ...uniqueNumChoices(s1, { min: 1, step: 0.1, prefix: '$', decimals: 2 }),
        celebrationExplanation: `Exact change! $${a1.toFixed(2)} + $${b1.toFixed(2)} = $${s1.toFixed(2)}!`,
      },
      {
        label: 'Skill Practice',
        question: `Add the decimals: ${a2.toFixed(2)} + ${b2.toFixed(2)} = ?`,
        visualModelText: `  ${a2.toFixed(2)}\n+ ${b2.toFixed(2)}\n------`,
        ...uniqueNumChoices(s2, { min: 1, step: 0.1, decimals: 2 }),
        celebrationExplanation: `Spot on! ${a2.toFixed(2)} + ${b2.toFixed(2)} = ${s2.toFixed(2)}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} biked ${a3.toFixed(2)} miles to the lake and ${b3.toFixed(2)} miles along the forest trail. How many miles did ${kid} bike in all?`,
        visualModelText: `  ${a3.toFixed(2)} mi\n+ ${b3.toFixed(2)} mi`,
        ...uniqueNumChoices(s3, { min: 1, step: 0.1, suffix: ' mi', decimals: 2 }),
        celebrationExplanation: `Awesome ride! ${a3.toFixed(2)} + ${b3.toFixed(2)} = ${s3.toFixed(2)} miles!`,
      },
    ];
  },

  grade5_multiplying_fractions() {
    const pool = shuffle([
      { n1: 1, d1: 2, n2: 3, d2: 5 },
      { n1: 2, d1: 3, n2: 4, d2: 5 },
      { n1: 1, d1: 2, n2: 3, d2: 4 },
      { n1: 2, d1: 3, n2: 2, d2: 5 },
      { n1: 3, d1: 4, n2: 1, d2: 2 },
      { n1: 3, d1: 5, n2: 2, d2: 7 },
    ]).slice(0, 3);
    const kid = pick(KID_NAMES);
    return pool.map((p, idx) => {
      const rn = p.n1 * p.n2;
      const rd = p.d1 * p.d2;
      const g = gcd(rn, rd);
      const ans = `${rn / g}/${rd / g}`;
      const set = new Set([ans]);
      set.add(`${p.n1 + p.n2}/${p.d1 + p.d2}`);
      set.add(`${rn}/${rd + 2}`);
      set.add(`${rn + 1}/${rd}`);
      while (set.size < 4) set.add(`${rn + set.size}/${rd + 3}`);
      return {
        label: idx === 0 ? 'Visual Warm-Up' : idx === 1 ? 'Skill Practice' : 'Word Problem',
        question:
          idx === 2
            ? `A smoothie recipe calls for ${p.n2}/${p.d2} cup of berries. ${kid} makes ${p.n1}/${p.d1} of the recipe. How many cups of berries are needed?`
            : `Multiply straight across: What is ${p.n1}/${p.d1} × ${p.n2}/${p.d2}?`,
        visualModelText: `(${p.n1} × ${p.n2}) / (${p.d1} × ${p.d2}) = ?`,
        choices: shuffle([...set]),
        correctChoice: ans,
        celebrationExplanation: `Awesome! ${p.n1}/${p.d1} × ${p.n2}/${p.d2} = ${ans}!`,
      };
    });
  },

  grade5_volume_prisms() {
    const dims = [
      [randInt(3, 6), randInt(2, 4), randInt(2, 4)],
      [randInt(4, 7), randInt(3, 5), randInt(2, 4)],
      [randInt(5, 10), randInt(3, 6), randInt(3, 6)],
    ];
    return dims.map(([l, w, h], idx) => {
      const vol = l * w * h;
      const unit = idx === 0 ? 'cu cm' : 'cu in';
      return {
        label: idx === 0 ? 'Visual Warm-Up' : idx === 1 ? 'Skill Practice' : 'Word Problem',
        question:
          idx === 2
            ? `A fish tank is ${l} inches long, ${w} inches wide, and ${h} inches tall. How many cubic inches of water fill the tank?`
            : `Find the volume of a rectangular box: Length = ${l}, Width = ${w}, Height = ${h}.`,
        visualModelText: `V = ${l} × ${w} × ${h}`,
        ...uniqueNumChoices(vol, { min: 6, step: l, suffix: ` ${unit}` }),
        celebrationExplanation: `Volume pro! ${l} × ${w} × ${h} = ${vol} ${unit}!`,
      };
    });
  },

  // ==================== GRADE 6 ====================
  grade6_ratios_and_unit_rates() {
    const rate1 = randInt(4, 8);
    const boxes1 = randInt(3, 4);
    const target1 = boxes1 + randInt(2, 3);
    const rate2 = randInt(5, 11);
    const secs2 = randInt(3, 6);
    const priceEach3 = pick([1.5, 2, 2.5, 3]);
    const qty3 = 4;
    const target3 = pick([6, 8, 10]);
    return [
      {
        label: 'Visual Warm-Up',
        question: `A bakery packs ${rate1 * boxes1} muffins equally into ${boxes1} boxes. At this rate, how many muffins fit in ${target1} boxes?`,
        visualModelText: `${rate1 * boxes1} ÷ ${boxes1} = ? per box  -->  × ${target1}`,
        ...uniqueNumChoices(rate1 * target1, { min: 10, step: 2 }),
        celebrationExplanation: `Super ratio reasoning! ${rate1} muffins per box × ${target1} boxes = ${rate1 * target1}!`,
      },
      {
        label: 'Skill Practice',
        question: `A robot travels ${rate2 * secs2} meters in ${secs2} seconds at a steady speed. What is its unit rate in meters per 1 second?`,
        visualModelText: `${rate2 * secs2} meters ÷ ${secs2} seconds = ?`,
        ...uniqueNumChoices(rate2, { min: 2, suffix: ' m/sec' }),
        celebrationExplanation: `Speedy math! ${rate2 * secs2} ÷ ${secs2} = ${rate2} m/sec!`,
      },
      {
        label: 'Word Problem',
        question: `A market sells ${qty3} granola bars for $${(priceEach3 * qty3).toFixed(2).replace(/\.00$/, '')}. At that exact rate, how much do ${target3} granola bars cost?`,
        visualModelText: `Find price for 1 bar first, then multiply by ${target3}!`,
        ...uniqueNumChoices(priceEach3 * target3, { min: 4, step: 2, prefix: '$' }),
        celebrationExplanation: `Smart shopper! $${priceEach3} per bar × ${target3} = $${priceEach3 * target3}!`,
      },
    ];
  },

  grade6_one_step_equations() {
    const x1 = randInt(7, 22);
    const add1 = randInt(5, 14);
    const k2 = randInt(3, 8);
    const n2 = randInt(4, 12);
    const left3 = randInt(15, 35);
    const spent3 = randInt(8, 19);
    const kid = pick(KID_NAMES);
    return [
      {
        label: 'Visual Warm-Up',
        question: `Solve for x:   x + ${add1} = ${x1 + add1}`,
        visualModelText: `x + ${add1} = ${x1 + add1}   (subtract ${add1} from both sides)`,
        ...uniqueNumChoices(x1, { min: 2 }),
        celebrationExplanation: `Algebra pro! ${x1 + add1} − ${add1} = ${x1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Solve for n:   ${k2}n = ${k2 * n2}   (${k2} times n equals ${k2 * n2})`,
        visualModelText: `${k2}n ÷ ${k2}  =  ${k2 * n2} ÷ ${k2}`,
        ...uniqueNumChoices(n2, { min: 2 }),
        celebrationExplanation: `Spot on! Dividing both sides by ${k2} gives n = ${n2}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} had x savings dollars. After spending $${spent3} on a book, $${left3} remained. Solve x − ${spent3} = ${left3}.`,
        visualModelText: `x − ${spent3} = ${left3}  -->  add ${spent3} to both sides!`,
        ...uniqueNumChoices(left3 + spent3, { min: 10, prefix: '$' }),
        celebrationExplanation: `Balanced perfection! ${left3} + ${spent3} = $${left3 + spent3}!`,
      },
    ];
  },

  grade6_percentages_discounts() {
    const w1 = randInt(2, 6) * 20;
    const p2 = pick([20, 30, 40]);
    const w2 = randInt(3, 9) * 10;
    const orig3 = randInt(3, 8) * 10;
    const pct3 = pick([10, 20, 25, 50]);
    const disc3 = (orig3 * pct3) / 100;
    const sale3 = orig3 - disc3;
    return [
      {
        label: 'Visual Warm-Up',
        question: `What is 25% of ${w1}?`,
        visualModelText: `25% = 1/4  -->  ${w1} ÷ 4 = ?`,
        ...uniqueNumChoices(w1 / 4, { min: 5, step: 5 }),
        celebrationExplanation: `Spot on! 25% of ${w1} is ${w1 / 4}!`,
      },
      {
        label: 'Skill Practice',
        question: `Use the 10% trick to find ${p2}% of ${w2}.`,
        visualModelText: `10% of ${w2} = ${w2 / 10}  -->  multiply by ${p2 / 10}`,
        ...uniqueNumChoices((w2 * p2) / 100, { min: 2, step: 2 }),
        celebrationExplanation: `Awesome! ${p2}% of ${w2} = ${(w2 * p2) / 100}!`,
      },
      {
        label: 'Word Problem',
        question: `A cool skateboard normally costs $${orig3}, and today it is ${pct3}% off! What is the new SALE PRICE?`,
        visualModelText: `Find ${pct3}% of $${orig3} first, then subtract from $${orig3}!`,
        ...uniqueNumChoices(sale3, { min: 5, step: 5, prefix: '$' }),
        celebrationExplanation: `Sweet deal! ${pct3}% off $${orig3} is $${disc3} off, leaving $${sale3}!`,
      },
    ];
  },

  grade6_multi_step_word_problems() {
    const tables1 = pick([4, 6]);
    const each1 = randInt(6, 12);
    const total1 = tables1 * each1;
    const pizzas1 = pick([3, 4]);
    const speed2 = randInt(11, 16);
    const hrs2 = randInt(2, 4);
    const extra2 = randInt(5, 14);
    const friends3 = 3;
    const each3 = randInt(16, 28);
    const save3 = randInt(12, 24);
    const gross3 = friends3 * each3 + save3;
    return [
      {
        label: 'Visual Warm-Up',
        question: `A class spends $${total1} total on ${pizzas1} party platters and splits the bill equally among ${tables1} club tables. How much does each table pay?`,
        visualModelText: `$${total1} ÷ ${tables1} tables = ?`,
        ...uniqueNumChoices(each1, { min: 3, prefix: '$' }),
        celebrationExplanation: `Awesome teamwork! $${total1} ÷ ${tables1} = $${each1} per table!`,
      },
      {
        label: 'Skill Practice',
        question: `A cyclist rides ${speed2} miles per hour for ${hrs2} hours, then rides ${extra2} more miles after a water break. How many total miles did she ride?`,
        visualModelText: `Step 1: ${speed2} × ${hrs2}  -->  Step 2: + ${extra2}`,
        ...uniqueNumChoices(speed2 * hrs2 + extra2, { min: 15, step: 3, suffix: ' mi' }),
        celebrationExplanation: `Strong finish! ${speed2} × ${hrs2} = ${speed2 * hrs2}, plus ${extra2} = ${speed2 * hrs2 + extra2} miles!`,
      },
      {
        label: 'Word Problem',
        question: `${friends3} friends earned $${gross3} mowing lawns. They put $${save3} aside for fuel and split the remaining profit equally. How much does each friend get?`,
        visualModelText: `Step 1: $${gross3} − $${save3}  -->  Step 2: ÷ ${friends3}`,
        ...uniqueNumChoices(each3, { min: 8, step: 2, prefix: '$' }),
        celebrationExplanation: `Smart business math! $${gross3} − $${save3} = $${gross3 - save3}, and ÷ ${friends3} = $${each3} each!`,
      },
    ];
  },

  ...GRADE_0_GENERATORS,
  ...GRADE_1_GENERATORS,
  ...GRADE_2_GENERATORS,
  ...GRADE_3_GENERATORS,
  ...GRADE_4_GENERATORS,
  ...GRADE_5_GENERATORS,
  ...GRADE_6_GENERATORS,
};

/**
 * Generates 3 fresh, mathematically verified practice problems for any curated K-6 math conceptTag.
 * Falls back cleanly to grade-level arithmetic if given a custom/unmapped conceptTag.
 */
export function generateFreshMathProblems(conceptTag, gradeLevel = 3) {
  const fn = GENERATORS[conceptTag];
  if (fn) {
    return fn();
  }

  // Fallback for custom photo-snapped concepts not in the 28-skill registry
  const g = Math.max(0, Math.min(6, Number(gradeLevel ?? 3)));
  if (g <= 1) return GENERATORS.grade1_addition_within_20();
  if (g === 2) return GENERATORS.grade2_two_digit_regrouping();
  if (g === 3) return GENERATORS.grade3_multiplication_arrays();
  if (g === 4) return GENERATORS.grade4_multi_digit_multiplication();
  if (g === 5) return GENERATORS.grade5_decimals_place_value();
  return GENERATORS.grade6_multi_step_word_problems();
}

export const SUPPORTED_MATH_GENERATOR_TAGS = Object.keys(GENERATORS);
