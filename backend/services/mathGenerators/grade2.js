/**
 * Grade 2 — 16 Mathematically-Verified Deterministic Problem Generators
 */

import {
  KID_NAMES,
  ITEMS,
  randInt,
  pick,
  shuffle,
  uniqueNumChoices,
  uniqueTextChoices,
} from './helpers.js';

const ONES_WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const TEENS_WORDS = [
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const TENS_WORDS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function numberToWords3(n) {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  const parts = [];
  if (h > 0) parts.push(`${ONES_WORDS[h]} hundred`);
  if (rem >= 10 && rem <= 19) {
    parts.push(TEENS_WORDS[rem - 10]);
  } else {
    const t = Math.floor(rem / 10);
    const o = rem % 10;
    if (t > 0 && o > 0) parts.push(`${TENS_WORDS[t]}-${ONES_WORDS[o]}`);
    else if (t > 0) parts.push(TENS_WORDS[t]);
    else if (o > 0) parts.push(ONES_WORDS[o]);
  }
  return parts.join(' ');
}

export const GRADE_2_GENERATORS = {
  grade2_three_digit_place_value() {
    const h1 = randInt(1, 8);
    const t1 = randInt(1, 9);
    const o1 = randInt(1, 9);
    const num1 = h1 * 100 + t1 * 10 + o1;
    const c1 = uniqueTextChoices(String(num1), [
      String(h1 * 100 + o1 * 10 + t1),
      String(t1 * 100 + h1 * 10 + o1),
      String(num1 + 10),
      String(h1 * 10 + t1 + o1),
    ]);

    const digits2 = shuffle([2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3);
    const [h2, t2, o2] = digits2;
    const num2 = h2 * 100 + t2 * 10 + o2;
    const placeIdx = pick([0, 1]);
    const targetDigit = placeIdx === 0 ? h2 : t2;
    const targetVal = placeIdx === 0 ? h2 * 100 : t2 * 10;
    const c2 = uniqueTextChoices(String(targetVal), [
      String(targetDigit),
      String(placeIdx === 0 ? h2 * 10 : t2 * 100),
      String(o2 * 10),
      String(num2),
    ]);

    const k3 = pick(KID_NAMES);
    const it3 = pick(ITEMS);
    const h3 = randInt(2, 9);
    const o3 = randInt(1, 9);
    const num3 = h3 * 100 + o3;
    const c3 = uniqueTextChoices(String(num3), [
      String(h3 * 10 + o3),
      String(h3 * 100 + o3 * 10),
      String(o3 * 100 + h3),
      String(num3 + 10),
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `What three-digit number is made of ${h1} hundreds, ${t1} tens, and ${o1} ones?`,
        visualModelText: `Hundreds: ${'[100]'.repeat(h1)}  |  Tens: ${t1}  |  Ones: ${o1}`,
        ...c1,
        celebrationExplanation: `Awesome! ${h1 * 100} + ${t1 * 10} + ${o1} = ${num1}!`,
      },
      {
        label: 'Skill Practice',
        question: `In the number ${num2}, what is the VALUE of the digit ${targetDigit}?`,
        visualModelText: `[ ${h2} ]   [ ${t2} ]   [ ${o2} ]\nHund.   Tens    Ones`,
        ...c2,
        celebrationExplanation:
          placeIdx === 0
            ? `Spot on! ${h2} is in the hundreds place, so its value is ${h2 * 100}!`
            : `Spot on! ${t2} is in the tens place, so its value is ${t2 * 10}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} packed ${h3} big boxes of 100 ${it3.plural}, 0 strips of 10, and ${o3} single ${o3 === 1 ? it3.singular : it3.plural}. How many ${it3.plural} does ${k3} have in all?`,
        visualModelText: `${h3} hundreds + 0 tens + ${o3} ones = ?`,
        ...c3,
        celebrationExplanation: `Super place value! ${h3 * 100} + 0 + ${o3} = ${num3} ${it3.plural}!`,
      },
    ];
  },

  grade2_expanded_form_1000() {
    const h1 = randInt(2, 9);
    const t1 = randInt(1, 9);
    const o1 = randInt(1, 9);
    const num1 = h1 * 100 + t1 * 10 + o1;
    const ans1 = `${h1 * 100} + ${t1 * 10} + ${o1}`;
    const c1 = uniqueTextChoices(ans1, [
      `${h1 * 10} + ${t1 * 10} + ${o1}`,
      `${h1 * 100} + ${t1} + ${o1}`,
      `${h1} + ${t1} + ${o1}`,
      `${h1 * 100} + ${o1 * 10} + ${t1}`,
    ]);

    const h2 = randInt(2, 9);
    const o2 = randInt(1, 9);
    const num2 = h2 * 100 + o2;
    const c2 = uniqueTextChoices(String(num2), [
      String(h2 * 10 + o2),
      String(h2 * 100 + o2 * 10),
      String(o2 * 100 + h2),
      String(num2 + 10),
    ]);

    const k3 = pick(KID_NAMES);
    const h3 = randInt(1, 9);
    const t3 = randInt(2, 9);
    let o3 = randInt(1, 9);
    while (o3 === t3) o3 = randInt(1, 9);
    const num3 = h3 * 100 + t3 * 10 + o3;
    const words3 = numberToWords3(num3);
    const c3 = uniqueTextChoices(String(num3), [
      String(h3 * 100 + o3 * 10 + t3),
      String(t3 * 100 + h3 * 10 + o3),
      String(num3 + 10),
      String(h3 * 100 + t3),
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Write ${num1} in EXPANDED FORM.`,
        visualModelText: `${h1} hundreds  +  ${t1} tens  +  ${o1} ones`,
        ...c1,
        celebrationExplanation: `Stretch-tastic! ${num1} expands to ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `What is the STANDARD FORM of  ${h2 * 100} + ${o2}?`,
        visualModelText: `${h2} hundreds  +  0 tens  +  ${o2} ones`,
        ...c2,
        celebrationExplanation: `Spot on! With 0 in the tens place, ${h2 * 100} + ${o2} = ${num2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} wrote "${words3}" on a banner. Which standard number matches those words?`,
        visualModelText: `"${words3}"  →  ?`,
        ...c3,
        celebrationExplanation: `Awesome! "${words3}" is written as ${num3}!`,
      },
    ];
  },

  grade2_comparing_three_digit() {
    const h1 = randInt(2, 8);
    let h2 = randInt(2, 8);
    while (h2 === h1) h2 = randInt(2, 8);
    const a1 = h1 * 100 + randInt(10, 95);
    const b1 = h2 * 100 + randInt(10, 95);
    const sym1 = a1 > b1 ? '>' : '<';
    const c1 = uniqueTextChoices(sym1, ['>', '<', '=', '+']);

    const sameH = randInt(2, 8);
    const [tA, tB] = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 2);
    const a2 = sameH * 100 + tA * 10 + randInt(1, 9);
    const b2 = sameH * 100 + tB * 10 + randInt(1, 9);
    const sym2 = a2 > b2 ? '>' : '<';
    const c2 = uniqueTextChoices(sym2, ['>', '<', '=', '−']);

    const [k1, k2] = shuffle(KID_NAMES).slice(0, 2);
    const baseH = randInt(2, 7);
    const sA = baseH * 100 + randInt(12, 89);
    let sB = baseH * 100 + randInt(12, 89);
    while (sB === sA) sB = baseH * 100 + randInt(12, 89);
    const winner = sA > sB ? `${k1} (${sA})` : `${k2} (${sB})`;
    const loser = sA > sB ? `${k2} (${sB})` : `${k1} (${sA})`;
    const c3 = uniqueTextChoices(winner, [loser, 'They tied', `Both have ${baseH * 100}`]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Which symbol makes this comparison true?  ${a1} ___ ${b1}`,
        visualModelText: `${a1} (${h1} hundreds)   [ ? ]   ${b1} (${h2} hundreds)`,
        ...c1,
        celebrationExplanation: `Awesome! ${h1} hundreds ${sym1} ${h2} hundreds, so ${a1} ${sym1} ${b1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Compare these two three-digit numbers:  ${a2} ___ ${b2}`,
        visualModelText: `Hundreds tied (${sameH} = ${sameH}) → Compare tens: ${tA} tens vs. ${tB} tens`,
        ...c2,
        celebrationExplanation: `Spot on! ${tA} tens ${sym2} ${tB} tens, so ${a2} ${sym2} ${b2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k1}'s school collected ${sA} library books and ${k2}'s school collected ${sB} library books. Whose school collected MORE books?`,
        visualModelText: `${k1}: ${sA}   vs.   ${k2}: ${sB}`,
        ...c3,
        celebrationExplanation: `Hoo-hoo! ${Math.max(sA, sB)} > ${Math.min(sA, sB)}, so ${winner} collected more!`,
      },
    ];
  },

  grade2_skip_counting_5_10_100() {
    const start5 = randInt(20, 90) * 5; // 100..450
    const seq5 = [start5, start5 + 5, start5 + 10, start5 + 15, start5 + 20];
    const miss5 = seq5[3];
    const c1 = uniqueNumChoices(miss5, { min: 100, step: 5 });

    const crossH = randInt(2, 7) * 100; // 200..700
    const seq10 = [crossH - 20, crossH - 10, crossH, crossH + 10];
    const c2 = uniqueTextChoices(String(crossH), [
      String(crossH - 5),
      String(crossH + 5),
      String(crossH + 100),
      String(crossH - 100),
    ]);

    const k3 = pick(KID_NAMES);
    const start100 = randInt(120, 495);
    const jumps = randInt(2, 4);
    const end100 = start100 + jumps * 100;
    const c3 = uniqueTextChoices(String(end100), [
      String(end100 - 100),
      String(end100 + 100),
      String(start100 + jumps * 10),
      String(end100 - 10),
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Skip count by 5s to find the missing number:  ${seq5.map((n) => (n === miss5 ? '___' : n)).join(', ')}`,
        visualModelText: seq5.map((n) => (n === miss5 ? '[ ? ]' : n)).join(' --(+5)--> '),
        ...c1,
        celebrationExplanation: `Awesome! ${miss5 - 5} + 5 = ${miss5}!`,
      },
      {
        label: 'Skill Practice',
        question: `Skip count by 10s across the hundred:  ${seq10.map((n) => (n === crossH ? '___' : n)).join(', ')}`,
        visualModelText: `${crossH - 20} → ${crossH - 10} → [ ? ] → ${crossH + 10}`,
        ...c2,
        celebrationExplanation: `Spot on! 10 more than ${crossH - 10} rolls right into ${crossH}!`,
      },
      {
        label: 'Word Problem',
        question: `In a math game, each gold star awards 100 points. ${k3} starts at ${start100} points and grabs ${jumps} gold stars. What is ${k3}'s new score?`,
        visualModelText: `${start100}  +  ${jumps} jumps of 100  =  ?`,
        ...c3,
        celebrationExplanation: `Level up! Skip counting ${jumps} hundreds from ${start100} lands on ${end100}!`,
      },
    ];
  },

  grade2_mental_10_100_more_less() {
    const n1 = randInt(125, 785);
    const more1 = pick([true, false]);
    const ans1 = more1 ? n1 + 100 : n1 - 100;
    const c1 = uniqueTextChoices(String(ans1), [
      String(more1 ? n1 + 10 : n1 - 10),
      String(more1 ? n1 - 100 : n1 + 100),
      String(ans1 + 10),
    ]);

    const crossTenBase = randInt(2, 8) * 100 + randInt(1, 9); // e.g. 405
    const ans2 = crossTenBase - 10; // e.g. 395
    const c2 = uniqueTextChoices(String(ans2), [
      String(crossTenBase - 100),
      String(crossTenBase + 10),
      String(ans2 - 10),
    ]);

    const k3 = pick(KID_NAMES);
    const n3 = randInt(215, 789);
    const delta3 = pick([10, -10, 100, -100]);
    const ans3 = n3 + delta3;
    const absD = Math.abs(delta3);
    const c3 = uniqueTextChoices(String(ans3), [
      String(n3 - delta3),
      String(n3 + (absD === 100 ? 10 : 100)),
      String(ans3 + 10),
      String(ans3 - 10),
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Use mental math: What is 100 ${more1 ? 'MORE' : 'LESS'} than ${n1}?`,
        visualModelText: `${n1}  ${more1 ? '+' : '−'}  100  =  ?`,
        ...c1,
        celebrationExplanation: `Flash speed! Change ONLY the hundreds digit: ${n1} ${more1 ? '+' : '−'} 100 = ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Use mental math: What is 10 LESS than ${crossTenBase}?`,
        visualModelText: `${crossTenBase}  −  10  =  ?   (${Math.floor(crossTenBase / 10)} tens − 1 ten)`,
        ...c2,
        celebrationExplanation: `Awesome! ${Math.floor(crossTenBase / 10)} tens − 1 ten = ${Math.floor(ans2 / 10)} tens, keeping the ${crossTenBase % 10} ones → ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question:
          delta3 > 0
            ? `${k3}'s school had ${n3} library books and received a box of ${absD} new books. How many books does the library have now?`
            : `${k3}'s school had ${n3} balloons for field day and handed out ${absD} balloons. How many balloons are left?`,
        visualModelText: `${n3}  ${delta3 > 0 ? '+' : '−'}  ${absD}  =  ?`,
        ...c3,
        celebrationExplanation: `Mental math ace! ${n3} ${delta3 > 0 ? '+' : '−'} ${absD} = ${ans3}!`,
      },
    ];
  },

  grade2_even_odd_numbers() {
    const half1 = randInt(3, 8);
    const total1 = half1 * 2;
    const isEven1 = pick([true, false]);
    const shown1 = isEven1 ? total1 : total1 + 1;
    const it1 = pick(ITEMS);
    const ans1 = isEven1 ? `Even (${half1} + ${half1} = ${shown1})` : `Odd (1 leftover!)`;
    const c1 = uniqueTextChoices(ans1, [
      `Even (${half1} + ${half1} = ${total1})`,
      `Odd (1 leftover!)`,
      'Neither even nor odd',
      `Even (${half1} + ${half1 + 1} = ${total1 + 1})`,
    ]);

    const askOdd = pick([true, false]);
    const evens = shuffle([12, 14, 18, 20, 24, 26, 32, 48, 50]);
    const odds = shuffle([11, 13, 17, 21, 25, 29, 37, 43, 59]);
    const correct2 = askOdd ? String(odds[0]) : String(evens[0]);
    const distractors2 = askOdd ? evens.slice(0, 3).map(String) : odds.slice(0, 3).map(String);
    const c2 = uniqueTextChoices(correct2, distractors2);

    const k3 = pick(KID_NAMES);
    const half3 = randInt(5, 10);
    const even3 = half3 * 2;
    const ans3 = `${half3} + ${half3} = ${even3}`;
    const c3 = uniqueTextChoices(ans3, [
      `${half3 - 1} + ${half3 + 1} = ${even3}`,
      `${half3} + ${half3 - 1} = ${even3 - 1}`,
      `${half3 + 1} + ${half3 + 1} = ${even3 + 2}`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Look at the ${shown1} ${it1.plural} arranged in 2 rows below. Is ${shown1} EVEN or ODD?`,
        visualModelText: `Row 1: ${Array(half1).fill(it1.emoji).join(' ')}\nRow 2: ${Array(isEven1 ? half1 : half1 + 1).fill(it1.emoji).join(' ')}`,
        ...c1,
        celebrationExplanation: isEven1
          ? `Buddy perfection! ${shown1} splits cleanly into ${half1} + ${half1}, so it is EVEN!`
          : `Good eye! ${shown1} leaves 1 extra with no buddy, so it is ODD!`,
      },
      {
        label: 'Skill Practice',
        question: `Which number below is an ${askOdd ? 'ODD' : 'EVEN'} number?`,
        visualModelText: 'Shortcut: Even ends in 0, 2, 4, 6, 8  |  Odd ends in 1, 3, 5, 7, 9',
        ...c2,
        celebrationExplanation: `Spot on! ${correct2} ends in ${Number(correct2) % 10}, so it is ${askOdd ? 'ODD' : 'EVEN'}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} has ${even3} muffins to place equally on 2 baking trays. Which doubles equation proves ${even3} is EVEN?`,
        visualModelText: `${even3} muffins  =  [ ? ] + [ ? ]`,
        ...c3,
        celebrationExplanation: `Sweet symmetry! ${ans3} shows two exact equal groups!`,
      },
    ];
  },

  grade2_equal_groups_arrays() {
    const r1 = randInt(2, 4);
    let c1Cols = randInt(3, 5);
    if (c1Cols === r1) c1Cols = r1 === 5 ? 4 : r1 + 1;
    const it1 = pick(ITEMS);
    const total1 = r1 * c1Cols;
    const eq1 = `${Array(r1).fill(c1Cols).join(' + ')} = ${total1}`;
    const c1 = uniqueTextChoices(eq1, [
      `${r1} + ${c1Cols} = ${r1 + c1Cols}`,
      `${Array(r1).fill(c1Cols).join(' + ')} = ${total1 + c1Cols}`,
      `${Array(r1 - 1 || 1).fill(c1Cols).join(' + ')} = ${(r1 - 1 || 1) * c1Cols}`,
      `${Array(r1).fill(r1).join(' + ')} = ${r1 * r1}`,
    ]);

    const r2 = randInt(3, 5);
    const c2Cols = randInt(2, 5);
    const it2 = pick(ITEMS);
    const total2 = r2 * c2Cols;

    const k3 = pick(KID_NAMES);
    const r3 = randInt(3, 5);
    const c3Cols = randInt(3, 5);
    const total3 = r3 * c3Cols;

    return [
      {
        label: 'Visual Warm-Up',
        question: `Look at the array of ${it1.plural} (${r1} rows of ${c1Cols}). Which repeated addition equation matches the ROWS?`,
        visualModelText: Array(r1).fill(Array(c1Cols).fill(it1.emoji).join(' ')).join('\n'),
        ...c1,
        celebrationExplanation: `Awesome! ${r1} rows with ${c1Cols} in each row is ${eq1}!`,
      },
      {
        label: 'Skill Practice',
        question: `An array has ${r2} equal rows with ${c2Cols} ${it2.plural} in each row. How many ${it2.plural} are there altogether?`,
        visualModelText: Array(r2).fill(Array(c2Cols).fill(it2.emoji).join(' ')).join('\n'),
        ...uniqueNumChoices(total2, { min: 4 }),
        celebrationExplanation: `Spot on! ${Array(r2).fill(c2Cols).join(' + ')} = ${total2} ${it2.plural}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} planted flowers in ${r3} neat rows with ${c3Cols} flowers in each row. How many flowers did ${k3} plant in all?`,
        visualModelText: `${r3} rows of ${c3Cols} → ${Array(r3).fill(c3Cols).join(' + ')} = ?`,
        ...uniqueNumChoices(total3, { min: 6 }),
        celebrationExplanation: `Blooming brilliant! ${r3} rows of ${c3Cols} makes ${total3} flowers!`,
      },
    ];
  },

  grade2_add_four_two_digit() {
    // Problem 1: 3 numbers with a friendly pair
    const o1 = randInt(2, 8);
    const a1 = randInt(1, 3) * 10 + o1;
    const b1 = randInt(1, 3) * 10 + (10 - o1);
    const d1 = randInt(12, 29);
    const sum1 = a1 + b1 + d1;

    // Problem 2: 4 numbers with 2 friendly pairs
    const o2A = randInt(1, 8);
    const o2B = randInt(1, 8);
    const n2a = randInt(1, 2) * 10 + o2A;
    const n2b = randInt(1, 2) * 10 + (10 - o2A);
    const n2c = randInt(1, 2) * 10 + o2B;
    const n2d = randInt(1, 2) * 10 + (10 - o2B);
    const sum2 = n2a + n2b + n2c + n2d;

    // Problem 3: Word problem with 4 two-digit numbers
    const n3a = randInt(11, 24);
    const n3b = randInt(11, 24);
    const n3c = randInt(11, 24);
    const n3d = randInt(11, 24);
    const sum3 = n3a + n3b + n3c + n3d;
    const it3 = pick(ITEMS);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Pair the friendly tens to solve:  ${a1} + ${d1} + ${b1} = ?`,
        visualModelText: `(${a1} + ${b1}) + ${d1}  =  ${a1 + b1} + ${d1}  =  ?`,
        ...uniqueNumChoices(sum1, { min: 30 }),
        celebrationExplanation: `Smart pairing! ${a1} + ${b1} = ${a1 + b1}, and ${a1 + b1} + ${d1} = ${sum1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Add all four two-digit numbers:  ${n2a} + ${n2c} + ${n2b} + ${n2d} = ?`,
        visualModelText: `(${n2a} + ${n2b}) + (${n2c} + ${n2d})  =  ${n2a + n2b} + ${n2c + n2d}  =  ?`,
        ...uniqueNumChoices(sum2, { min: 40, step: 5 }),
        celebrationExplanation: `Spot on! ${n2a + n2b} + ${n2c + n2d} = ${sum2}!`,
      },
      {
        label: 'Word Problem',
        question: `Four classrooms collected ${n3a}, ${n3b}, ${n3c}, and ${n3d} ${it3.plural} for a school festival. How many ${it3.plural} did all four classrooms collect altogether?`,
        visualModelText: `${n3a} + ${n3b} + ${n3c} + ${n3d} = ?`,
        ...uniqueNumChoices(sum3, { min: 40 }),
        celebrationExplanation: `Teamwork math! (${n3a} + ${n3b} = ${n3a + n3b}) + (${n3c} + ${n3d} = ${n3c + n3d}) = ${sum3} ${it3.plural}!`,
      },
    ];
  },

  grade2_three_digit_addition() {
    // No regrouping warm-up
    const h1A = randInt(1, 5);
    const h1B = randInt(1, 8 - h1A);
    const t1A = randInt(1, 4);
    const t1B = randInt(1, 9 - t1A);
    const o1A = randInt(1, 4);
    const o1B = randInt(1, 9 - o1A);
    const a1 = h1A * 100 + t1A * 10 + o1A;
    const b1 = h1B * 100 + t1B * 10 + o1B;
    const sum1 = a1 + b1;

    // With regrouping skill practice
    const a2 = randInt(156, 489);
    const b2 = randInt(145, 458);
    const sum2 = a2 + b2;

    // Word problem within 1,000
    const a3 = randInt(235, 548);
    const b3 = randInt(165, 999 - a3);
    const sum3 = a3 + b3;
    const k3 = pick(KID_NAMES);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Add column by column:  ${a1} + ${b1} = ?`,
        visualModelText: `  ${a1}\n+ ${b1}\n-----`,
        ...uniqueNumChoices(sum1, { min: 200, step: 10 }),
        celebrationExplanation: `Awesome! ${a1} + ${b1} = ${sum1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Solve with regrouping:  ${a2} + ${b2} = ?`,
        visualModelText: `  ${a2}\n+ ${b2}\n-----`,
        ...uniqueTextChoices(String(sum2), [
          String(sum2 - 10),
          String(sum2 + 10),
          String(sum2 - 100),
          String(sum2 + 100),
        ]),
        celebrationExplanation: `Super regrouping! ${a2} + ${b2} = ${sum2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3}'s school sold ${a3} tickets on Friday and ${b3} tickets on Saturday for the science fair. How many tickets were sold in all?`,
        visualModelText: `${a3} tickets  +  ${b3} tickets  =  ?`,
        ...uniqueTextChoices(String(sum3), [
          String(sum3 - 10),
          String(sum3 + 10),
          String(sum3 - 100),
          String(sum3 + 1),
        ]),
        celebrationExplanation: `Sold out! ${a3} + ${b3} = ${sum3} tickets altogether!`,
      },
    ];
  },

  grade2_three_digit_subtraction() {
    // No borrowing warm-up
    const h1A = randInt(4, 9);
    const h1B = randInt(1, h1A - 1);
    const t1A = randInt(5, 9);
    const t1B = randInt(1, t1A - 1);
    const o1A = randInt(5, 9);
    const o1B = randInt(1, o1A - 1);
    const a1 = h1A * 100 + t1A * 10 + o1A;
    const b1 = h1B * 100 + t1B * 10 + o1B;
    const diff1 = a1 - b1;

    // With borrowing skill practice
    const h2A = randInt(4, 8);
    const t2A = randInt(1, 4);
    const o2A = randInt(1, 5);
    const h2B = randInt(1, h2A - 2);
    const t2B = randInt(t2A + 2, 8);
    const o2B = randInt(o2A + 2, 9);
    const a2 = h2A * 100 + t2A * 10 + o2A;
    const b2 = h2B * 100 + t2B * 10 + o2B;
    const diff2 = a2 - b2;

    // Word problem (subtracting across hundred)
    const a3 = randInt(4, 8) * 100; // 400..800
    const b3 = randInt(125, a3 - 135);
    const diff3 = a3 - b3;
    const k3 = pick(KID_NAMES);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Subtract column by column:  ${a1} − ${b1} = ?`,
        visualModelText: `  ${a1}\n− ${b1}\n-----`,
        ...uniqueNumChoices(diff1, { min: 100, step: 10 }),
        celebrationExplanation: `Awesome! ${a1} − ${b1} = ${diff1} (Check: ${diff1} + ${b1} = ${a1})!`,
      },
      {
        label: 'Skill Practice',
        question: `Solve with borrowing:  ${a2} − ${b2} = ?`,
        visualModelText: `  ${a2}\n− ${b2}\n-----`,
        ...uniqueTextChoices(String(diff2), [
          String(diff2 + 10),
          String(diff2 - 10),
          String(diff2 + 100),
          String(diff2 - 100),
        ]),
        celebrationExplanation: `Spot on! ${a2} − ${b2} = ${diff2} (Check: ${diff2} + ${b2} = ${a2})!`,
      },
      {
        label: 'Word Problem',
        question: `${k3}'s community center prepared ${a3} snack bags for a parade and handed out ${b3} bags. How many snack bags are still left?`,
        visualModelText: `${a3} bags  −  ${b3} handed out  =  ?`,
        ...uniqueTextChoices(String(diff3), [
          String(diff3 + 10),
          String(diff3 - 10),
          String(diff3 + 100),
          String(diff3 - 100),
        ]),
        celebrationExplanation: `Verified! ${a3} − ${b3} = ${diff3} bags left (${diff3} + ${b3} = ${a3})!`,
      },
    ];
  },

  grade2_dollars_coins_change() {
    const k1 = pick(KID_NAMES);
    const dollars1 = randInt(1, 3);
    const q1 = randInt(1, 3);
    const d1 = randInt(1, 2);
    const cents1 = q1 * 25 + d1 * 10;
    const totalCents1 = dollars1 * 100 + cents1;
    const fmtMoney = (c) => `$${(c / 100).toFixed(2)}`;
    const c1 = uniqueTextChoices(fmtMoney(totalCents1), [
      fmtMoney(totalCents1 + 10),
      fmtMoney(totalCents1 - 10),
      fmtMoney(totalCents1 + 25),
      fmtMoney(Math.max(100, totalCents1 - 25)),
    ]);

    const price2 = pick([35, 45, 55, 60, 65, 70, 75, 80, 85]);
    const change2 = 100 - price2;
    const c2 = uniqueNumChoices(change2, { min: 5, step: 5, suffix: '¢' });

    const k3 = pick(KID_NAMES);
    const ones3 = randInt(2, 4);
    const totalBills3 = 5 + ones3;
    const spent3 = randInt(3, totalBills3 - 1);
    const left3 = totalBills3 - spent3;
    const c3 = uniqueNumChoices(left3, { min: 1, prefix: '$' });

    return [
      {
        label: 'Visual Warm-Up',
        question: `${k1} has ${dollars1} $1 ${dollars1 === 1 ? 'bill' : 'bills'}, ${q1} ${q1 === 1 ? 'quarter' : 'quarters'} (25¢), and ${d1} ${d1 === 1 ? 'dime' : 'dimes'} (10¢). How much money is that in all?`,
        visualModelText: `${'[$1]'.repeat(dollars1)}  +  ${'[25¢]'.repeat(q1)}  +  ${'[10¢]'.repeat(d1)}`,
        ...c1,
        celebrationExplanation: `Ka-ching! $${dollars1}.00 + ${cents1}¢ = ${fmtMoney(totalCents1)}!`,
      },
      {
        label: 'Skill Practice',
        question: `A cool sticker pack costs ${price2}¢. You pay with $1.00 (100¢). How much CHANGE should you get back?`,
        visualModelText: `100¢  −  ${price2}¢  =  ?`,
        ...c2,
        celebrationExplanation: `Spot on! 100¢ − ${price2}¢ = ${change2}¢ in change!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} has one $5 bill and ${ones3} $1 bills. ${k3} buys a puzzle for $${spent3}. How much money does ${k3} have left?`,
        visualModelText: `Total: $5 + $${ones3} = $${totalBills3}  |  Spent: $${spent3}`,
        ...c3,
        celebrationExplanation: `Smart shopping! $${totalBills3} − $${spent3} = $${left3} left!`,
      },
    ];
  },

  grade2_telling_time_5_min() {
    const h1 = randInt(1, 11);
    const minPos1 = pick([2, 3, 4, 5, 7, 8]);
    const mins1 = minPos1 * 5;
    const fmtTime = (h, m) => `${h}:${String(m).padStart(2, '0')}`;
    const ans1 = fmtTime(h1, mins1);
    const c1 = uniqueTextChoices(ans1, [
      fmtTime(h1, minPos1),
      fmtTime(h1, (mins1 + 10) % 60),
      fmtTime(minPos1, h1 * 5 % 60),
      fmtTime(h1 + 1, mins1),
    ]);

    const h2 = randInt(1, 11);
    const minPos2 = pick([3, 6, 9, 10, 11]);
    const mins2 = minPos2 * 5;
    const ans2 = fmtTime(h2, mins2);
    const c2 = uniqueTextChoices(ans2, [
      fmtTime(h2 + 1, mins2),
      fmtTime(h2, minPos2),
      fmtTime(h2, mins2 - 5),
      fmtTime(h2, (mins2 + 5) % 60),
    ]);

    const k3 = pick(KID_NAMES);
    const scenarios3 = [
      { text: 'eats breakfast before school', h: 7, m: 25, period: 'a.m.' },
      { text: 'eats dinner with family in the evening', h: 6, m: 15, period: 'p.m.' },
      { text: 'arrives at school in the morning', h: 8, m: 10, period: 'a.m.' },
      { text: 'puts on pajamas for bedtime at night', h: 8, m: 35, period: 'p.m.' },
    ];
    const sc = pick(scenarios3);
    const timeStr3 = fmtTime(sc.h, sc.m);
    const ans3 = `${timeStr3} ${sc.period}`;
    const otherPeriod = sc.period === 'a.m.' ? 'p.m.' : 'a.m.';
    const c3 = uniqueTextChoices(ans3, [
      `${timeStr3} ${otherPeriod}`,
      `${fmtTime(sc.h + 1, sc.m)} ${otherPeriod}`,
      `${fmtTime(sc.h, (sc.m + 15) % 60)} ${otherPeriod}`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `The short hour hand is past ${h1}, and the long minute hand points right at ${minPos1}. What time is it?`,
        visualModelText: `Hour: ${h1}  |  Long hand on ${minPos1} → skip count by 5s (${minPos1} × 5 = ?)!`,
        ...c1,
        celebrationExplanation: `Tick-tock! ${minPos1} × 5 = ${mins1} minutes, so the time is ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `The short hour hand is between ${h2} and ${h2 + 1}, and the long minute hand points directly at ${minPos2}. What time is shown?`,
        visualModelText: `Hour: ${h2}  |  Long hand on ${minPos2} → ${minPos2} × 5 = ${mins2} minutes`,
        ...c2,
        celebrationExplanation: `Spot on! Between ${h2} and ${h2 + 1} means hour ${h2}, and ${minPos2} means :${String(mins2).padStart(2, '0')} → ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} ${sc.text} at ${timeStr3}. Should ${k3} write a.m. or p.m.?`,
        visualModelText: `${sc.period === 'a.m.' ? '☀️ Morning' : '🌙 Afternoon / Evening'} → ${timeStr3} ___`,
        ...c3,
        celebrationExplanation: `Timekeeper pro! ${sc.period === 'a.m.' ? 'Morning times before noon use a.m.' : 'Afternoon and evening times use p.m.'} → ${ans3}!`,
      },
    ];
  },

  grade2_measuring_inches_cm() {
    const len1 = randInt(5, 11);
    const unit1 = pick(['cm', 'inches']);
    const obj1 = pick(['toy car', 'crayon', 'paintbrush', 'marker']);
    const c1 = uniqueNumChoices(len1, { min: 2, suffix: ` ${unit1}` });

    const start2 = randInt(2, 5);
    const len2 = randInt(4, 8);
    const end2 = start2 + len2;
    const c2 = uniqueTextChoices(`${len2} inches`, [
      `${end2} inches`,
      `${start2 + end2} inches`,
      `${len2 - 1} inches`,
      `${len2 + 1} inches`,
    ]);

    const k3 = pick(KID_NAMES);
    const askMore = pick([true, false]);
    const ans3 = askMore ? 'Centimeters (smaller unit = larger count)' : 'Inches (larger unit = smaller count)';
    const c3 = uniqueTextChoices(ans3, [
      'Centimeters (smaller unit = larger count)',
      'Inches (larger unit = smaller count)',
      'Both counts will be identical',
      'Feet will have the biggest count',
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `A ${obj1} starts at the 0 mark on a ruler and ends at ${len1} ${unit1}. How long is the ${obj1}?`,
        visualModelText: `0 -----------> ${len1} ${unit1}`,
        ...c1,
        celebrationExplanation: `Exact measuring! From 0 to ${len1} is ${len1} ${unit1}!`,
      },
      {
        label: 'Skill Practice',
        question: `A broken ruler starts at ${start2} inches. A pencil lines up from the ${start2}-inch mark to the ${end2}-inch mark. How many inches long is the pencil?`,
        visualModelText: `Start: ${start2} in  ----------->  End: ${end2} in`,
        ...c2,
        celebrationExplanation: `Sharp measuring! ${end2} − ${start2} = ${len2} inches long!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} measured a table in both inches and centimeters. Remember: 1 centimeter is SMALLER than 1 inch. Which measurement will have the ${askMore ? 'LARGER' : 'SMALLER'} number?`,
        visualModelText: '1 cm (smaller unit)   vs.   1 inch (larger unit)',
        ...c3,
        celebrationExplanation: `Brilliant! Smaller units take MORE of them to span the same length, and larger units take FEWER!`,
      },
    ];
  },

  grade2_estimating_comparing_lengths() {
    const estBank = shuffle([
      {
        question: 'Which is the BEST estimate for the height of a classroom doorway?',
        visualModelText: '🚪 Classroom door height',
        ...uniqueTextChoices('2 meters', ['2 centimeters', '2 inches', '200 meters']),
        celebrationExplanation: 'Spot on! A classroom doorway is about 2 meters tall!',
      },
      {
        question: 'Which is the BEST estimate for the length of a brand-new crayon?',
        visualModelText: '🖍️ Standard crayon length',
        ...uniqueTextChoices('9 centimeters', ['9 meters', '9 feet', '90 inches']),
        celebrationExplanation: 'Great benchmark! A crayon is about 9 centimeters (3–4 inches) long!',
      },
      {
        question: 'Which unit is BEST for measuring the length of a long school bus?',
        visualModelText: '🚌 School bus length',
        ...uniqueTextChoices('Meters or feet', ['Centimeters', 'Millimeters', 'Paperclips']),
        celebrationExplanation: 'Smart choice! Big objects like buses are best measured in meters or feet!',
      },
    ]);

    const short2 = randInt(24, 58);
    const diff2 = randInt(11, 29);
    const long2 = short2 + diff2;
    const c2 = uniqueNumChoices(diff2, { min: 5, suffix: ' inches' });

    const k3 = pick(KID_NAMES);
    const pA = randInt(16, 44);
    const pB = randInt(15, 42);
    const total3 = pA + pB;
    const c3 = uniqueNumChoices(total3, { min: 20, suffix: ' cm' });

    return [
      {
        label: 'Visual Warm-Up',
        ...estBank[0],
      },
      {
        label: 'Skill Practice',
        question: `A red jump rope is ${long2} inches long and a blue jump rope is ${short2} inches long. How many inches LONGER is the red jump rope?`,
        visualModelText: `${long2} inches  −  ${short2} inches  =  ?`,
        ...c2,
        celebrationExplanation: `Great comparing! ${long2} − ${short2} = ${diff2} inches longer!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} taped a ${pA} cm ribbon end-to-end with a ${pB} cm ribbon to decorate a poster. How long is the combined ribbon?`,
        visualModelText: `${pA} cm  +  ${pB} cm  =  ?`,
        ...c3,
        celebrationExplanation: `Awesome decorating! ${pA} + ${pB} = ${total3} cm in total!`,
      },
    ];
  },

  grade2_bar_graphs_line_plots() {
    const r = randInt(7, 11);
    const art = randInt(4, 8);
    const chess = randInt(2, r - 2);
    const diff1 = r - chess;

    const c4 = randInt(1, 3);
    const c5 = randInt(2, 4);
    const c6 = randInt(1, 3);
    const c7 = randInt(1, 3);
    const sixOrMore = c6 + c7;

    const [kA, kB, kC] = shuffle(KID_NAMES).slice(0, 3);
    const bA = randInt(5, 11);
    const bB = randInt(5, 11);
    const bC = randInt(4, 10);
    const total3 = bA + bB + bC;

    return [
      {
        label: 'Visual Warm-Up',
        question: 'Look at the Class Club Bar Graph below. How many MORE students joined Robotics than Chess?',
        visualModelText: `Robotics: ${'█'.repeat(r)} (${r})\nArt:      ${'█'.repeat(art)} (${art})\nChess:    ${'█'.repeat(chess)} (${chess})`,
        ...uniqueNumChoices(diff1, { min: 1 }),
        celebrationExplanation: `Awesome graph reading! ${r} − ${chess} = ${diff1} more students in Robotics!`,
      },
      {
        label: 'Skill Practice',
        question: 'On a Leaf Length Line Plot, there are X marks showing leaf lengths: 4 in = ' +
          `${c4}, 5 in = ${c5}, 6 in = ${c6}, and 7 in = ${c7}. How many leaves are 6 inches OR LONGER?`,
        visualModelText: `4 in: ${'X'.repeat(c4)} (${c4}) | 5 in: ${'X'.repeat(c5)} (${c5}) | 6 in: ${'X'.repeat(c6)} (${c6}) | 7 in: ${'X'.repeat(c7)} (${c7})`,
        ...uniqueNumChoices(sixOrMore, { min: 1, suffix: ' leaves' }),
        celebrationExplanation: `Spot on! 6 in (${c6}) + 7 in (${c7}) = ${sixOrMore} leaves that are 6 inches or longer!`,
      },
      {
        label: 'Word Problem',
        question: `On a reading bar graph, ${kA} read ${bA} books, ${kB} read ${bB} books, and ${kC} read ${bC} books. How many books did they read IN ALL?`,
        visualModelText: `${kA} (${bA})  +  ${kB} (${bB})  +  ${kC} (${bC})  =  ?`,
        ...uniqueNumChoices(total3, { min: 10 }),
        celebrationExplanation: `Bookworms unite! ${bA} + ${bB} + ${bC} = ${total3} books in all!`,
      },
    ];
  },

  grade2_polygons_equal_shares() {
    const polyBank = shuffle([
      { sides: 3, name: 'Triangle', clue: 'a slice of pizza' },
      { sides: 4, name: 'Quadrilateral', clue: 'a window pane' },
      { sides: 5, name: 'Pentagon', clue: 'a little house outline' },
      { sides: 6, name: 'Hexagon', clue: 'a honeycomb cell' },
    ]);
    const p1 = polyBank[0];
    const p3 = polyBank[1];

    const shareChoice = pick([
      { parts: 2, single: 'One half', whole: '2 halves', bar: '[ 1/2 | 1/2 ]' },
      { parts: 3, single: 'One third', whole: '3 thirds', bar: '[ 1/3 | 1/3 | 1/3 ]' },
      { parts: 4, single: 'One fourth', whole: '4 fourths', bar: '[ 1/4 | 1/4 | 1/4 | 1/4 ]' },
    ]);

    const c1 = uniqueTextChoices(p1.name, ['Triangle', 'Quadrilateral', 'Pentagon', 'Hexagon']);
    const c2 = uniqueTextChoices(shareChoice.single, ['One half', 'One third', 'One fourth', 'One fifth']);
    const c3 = uniqueTextChoices(p3.name, ['Triangle', 'Quadrilateral', 'Pentagon', 'Hexagon']);

    const k3 = pick(KID_NAMES);

    return [
      {
        label: 'Visual Warm-Up',
        question: `A closed polygon has exactly ${p1.sides} straight sides and ${p1.sides} angles (like ${p1.clue}). What is its name?`,
        visualModelText: `${p1.sides} straight sides & ${p1.sides} angles`,
        ...c1,
        celebrationExplanation: `Awesome geometry! A ${p1.sides}-sided polygon is a ${p1.name.toUpperCase()}!`,
      },
      {
        label: 'Skill Practice',
        question: `A rectangular brownie pan is cut into ${shareChoice.parts} EQUAL shares. What is ONE of those equal shares called?`,
        visualModelText: shareChoice.bar,
        ...c2,
        celebrationExplanation: `Spot on! ${shareChoice.parts} equal shares make ${shareChoice.whole}, so each piece is ${shareChoice.single.toLowerCase()}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} traced a closed flat shape that looks like ${p3.clue} with ${p3.sides} straight sides and ${p3.sides} angles. Which polygon did ${k3} trace?`,
        visualModelText: `Closed flat shape: ${p3.sides} straight sides`,
        ...c3,
        celebrationExplanation: `Polygon pro! Every closed ${p3.sides}-sided shape is a ${p3.name.toUpperCase()}!`,
      },
    ];
  },
};
