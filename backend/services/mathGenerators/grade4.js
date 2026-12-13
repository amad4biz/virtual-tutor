/**
 * Grade 4 Extra Common Core Math Problem Generators (16 generators)
 */
import {
  KID_NAMES,
  ITEMS,
  randInt,
  pick,
  shuffle,
  gcd,
  simplifyFraction,
  uniqueNumChoices,
  uniqueTextChoices,
  uniqueFractionChoices,
} from './helpers.js';

function fmtComma(n) {
  return Math.round(n).toLocaleString('en-US');
}

function roundTo(n, unit) {
  return Math.round(n / unit) * unit;
}

const PRIMES_UNDER_50 = [7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47];
const COMPOSITES_UNDER_50 = [9, 12, 14, 15, 16, 18, 21, 22, 24, 25, 27, 28, 32, 33, 35, 36, 39, 42, 45, 49];

export const GRADE_4_GENERATORS = {
  grade4_place_value_million() {
    // 1. Visual Warm-Up: Value of highlighted digit in 6-digit number
    const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 6);
    const num1 = Number(digits.join(''));
    const idx = pick([0, 1, 2]); // hundred-thousands, ten-thousands, or thousands
    const placeNames = ['hundred-thousands', 'ten-thousands', 'thousands'];
    const mult = [100000, 10000, 1000][idx];
    const targetDigit = digits[idx];
    const val1 = targetDigit * mult;
    const c1 = uniqueTextChoices(fmtComma(val1), [
      fmtComma(targetDigit * 100),
      fmtComma(targetDigit * 1000),
      fmtComma(targetDigit * 10000),
      fmtComma(targetDigit * 100000),
      fmtComma(targetDigit * 10),
    ]);

    // 2. Skill Practice: 10x Rule (1 or 2 places left)
    const d2 = randInt(2, 9);
    const stepsLeft = pick([1, 2]);
    const mult2 = stepsLeft === 1 ? 10 : 100;
    const num2 = stepsLeft === 1 ? d2 * 10000 + d2 * 1000 + randInt(1, 8) * 100 : d2 * 10000 + randInt(1, 8) * 1000 + d2 * 100;
    const c2 = uniqueTextChoices(`${mult2} times`, ['2 times', '10 times', '100 times', '1,000 times', `${d2} times`]);

    // 3. Word Problem: Expanded form -> Standard form with a 0 placeholder
    const tt = randInt(2, 9);
    const th = randInt(1, 9);
    const hu = randInt(1, 9);
    const on = randInt(1, 9);
    const ans3 = tt * 10000 + th * 1000 + hu * 100 + on;
    const c3 = uniqueTextChoices(fmtComma(ans3), [
      fmtComma(tt * 10000 + th * 1000 + hu * 100 + on * 10),
      fmtComma(tt * 10000 + th * 1000 + hu * 10 + on),
      fmtComma(tt * 100000 + th * 1000 + hu * 100 + on),
      fmtComma(ans3 + 10),
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `In the number ${fmtComma(num1)}, what is the value of the digit ${targetDigit}?`,
        visualModelText: `Find the ${placeNames[idx]} place in ${fmtComma(num1)}!`,
        ...c1,
        celebrationExplanation: `Spot on! The digit ${targetDigit} sits in the ${placeNames[idx]} place, so its value is ${fmtComma(val1)}!`,
      },
      {
        label: 'Skill Practice',
        question: `In ${fmtComma(num2)}, how many times greater is the value of the FIRST ${d2} than the SECOND ${d2}?`,
        visualModelText: `Count how many places to the left the first ${d2} sits (${stepsLeft} ${stepsLeft === 1 ? 'place' : 'places'})!`,
        ...c2,
        celebrationExplanation: `Golden 10× Rule! Moving ${stepsLeft} ${stepsLeft === 1 ? 'place' : 'places'} left multiplies value by ${mult2}!`,
      },
      {
        label: 'Word Problem',
        question: `A nature park recorded ${fmtComma(tt * 10000)} + ${fmtComma(th * 1000)} + ${hu * 100} + ${on} visitors this season. How is this written in standard form?`,
        visualModelText: `${fmtComma(tt * 10000)} + ${fmtComma(th * 1000)} + ${hu * 100} + 00 + ${on}`,
        ...c3,
        celebrationExplanation: `Awesome! Putting a 0 placeholder in the tens place gives ${fmtComma(ans3)}!`,
      },
    ];
  },

  grade4_compare_round_large() {
    // 1. Visual Warm-Up: Compare two 5-digit numbers
    const base = randInt(25, 89) * 1000;
    const h = randInt(1, 8) * 100;
    const tA = randInt(0, 8), oA = randInt(1, 9);
    const tB = tA === 8 ? 7 : tA + 1;
    const swap = randInt(0, 1) === 1;
    const nA = base + h + (swap ? tB : tA) * 10 + oA;
    const nB = base + h + (swap ? tA : tB) * 10 + (10 - oA);
    const sym1 = nA > nB ? '>' : '<';
    const c1 = uniqueTextChoices(sym1, ['>', '<', '=', '+']);

    // 2. Skill Practice: Round 5-digit number to nearest 1,000
    let num2 = randInt(14120, 88890);
    if (num2 % 1000 === 0) num2 += 340;
    const ans2 = roundTo(num2, 1000);
    const low2 = Math.floor(num2 / 1000) * 1000;
    const c2 = uniqueTextChoices(fmtComma(ans2), [
      fmtComma(low2),
      fmtComma(low2 + 1000),
      fmtComma(roundTo(num2, 10000)),
      fmtComma(roundTo(num2, 100)),
      fmtComma(low2 + 2000),
    ]);

    // 3. Word Problem: Round to nearest 10,000
    let num3 = randInt(21400, 88600);
    if (num3 % 10000 === 0) num3 += 4600;
    const ans3 = roundTo(num3, 10000);
    const low3 = Math.floor(num3 / 10000) * 10000;
    const c3 = uniqueTextChoices(fmtComma(ans3), [
      fmtComma(low3),
      fmtComma(low3 + 10000),
      fmtComma(roundTo(num3, 1000)),
      fmtComma(low3 + 20000),
      fmtComma(Math.max(10000, low3 - 10000)),
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Which symbol makes this comparison true: ${fmtComma(nA)} ___ ${fmtComma(nB)}?`,
        visualModelText: `Compare left to right: ${fmtComma(nA)}  vs  ${fmtComma(nB)}`,
        ...c1,
        celebrationExplanation: `Eagle eyes! Scanning from left to right shows ${fmtComma(nA)} ${sym1} ${fmtComma(nB)}!`,
      },
      {
        label: 'Skill Practice',
        question: `Round ${fmtComma(num2)} to the nearest thousand.`,
        visualModelText: `Check the hundreds digit of ${fmtComma(num2)} (${Math.floor((num2 % 1000) / 100)})!`,
        ...c2,
        celebrationExplanation: `Spot on! The hundreds digit is ${Math.floor((num2 % 1000) / 100)}, so ${fmtComma(num2)} rounds to ${fmtComma(ans2)}!`,
      },
      {
        label: 'Word Problem',
        question: `A concert arena welcomed ${fmtComma(num3)} guests over the weekend. About how many guests attended, rounded to the nearest ten-thousand?`,
        visualModelText: `Between ${fmtComma(low3)} and ${fmtComma(low3 + 10000)}`,
        ...c3,
        celebrationExplanation: `Crowd control! ${fmtComma(num3)} rounds to ${fmtComma(ans3)} guests!`,
      },
    ];
  },

  grade4_multi_digit_add_sub() {
    // 1. Visual Warm-Up: 4-digit addition
    const a1 = randInt(1425, 5678);
    const b1 = randInt(1235, 3985);
    const sum1 = a1 + b1;
    const c1 = uniqueTextChoices(fmtComma(sum1), [
      fmtComma(sum1 - 10),
      fmtComma(sum1 + 10),
      fmtComma(sum1 - 100),
      fmtComma(sum1 + 1000),
    ]);

    // 2. Skill Practice: 4-digit subtraction
    const a2 = randInt(5210, 8945);
    const b2 = randInt(1635, a2 - 1250);
    const diff2 = a2 - b2;
    const c2 = uniqueTextChoices(fmtComma(diff2), [
      fmtComma(diff2 + 10),
      fmtComma(diff2 - 10),
      fmtComma(diff2 + 100),
      fmtComma(diff2 + 1000),
    ]);

    // 3. Word Problem: Subtracting across zeros (e.g. 5,000 - b3)
    const a3 = randInt(3, 8) * 1000;
    const b3 = randInt(1145, a3 - 1155);
    const diff3 = a3 - b3;
    const c3 = uniqueTextChoices(`${fmtComma(diff3)} miles`, [
      `${fmtComma(diff3 + 100)} miles`,
      `${fmtComma(diff3 - 10)} miles`,
      `${fmtComma(diff3 + 10)} miles`,
      `${fmtComma(diff3 + 1000)} miles`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Use the standard algorithm to add: ${fmtComma(a1)} + ${fmtComma(b1)} = ?`,
        visualModelText: `  ${fmtComma(a1)}\n+ ${fmtComma(b1)}\n-------`,
        ...c1,
        celebrationExplanation: `Smooth carrying! ${fmtComma(a1)} + ${fmtComma(b1)} = ${fmtComma(sum1)}!`,
      },
      {
        label: 'Skill Practice',
        question: `Subtract using the standard algorithm: ${fmtComma(a2)} − ${fmtComma(b2)} = ?`,
        visualModelText: `  ${fmtComma(a2)}\n− ${fmtComma(b2)}\n-------`,
        ...c2,
        celebrationExplanation: `Awesome regrouping! ${fmtComma(a2)} − ${fmtComma(b2)} = ${fmtComma(diff2)}!`,
      },
      {
        label: 'Word Problem',
        question: `A cargo ship traveled ${fmtComma(a3)} miles in May and ${fmtComma(b3)} miles in June. How many MORE miles did it travel in May?`,
        visualModelText: `${fmtComma(a3)} − ${fmtComma(b3)} = ?`,
        ...c3,
        celebrationExplanation: `Zero-borrowing ace! ${fmtComma(a3)} − ${fmtComma(b3)} = ${fmtComma(diff3)} more miles!`,
      },
    ];
  },

  grade4_multiplicative_comparisons() {
    // 1. Visual Warm-Up: Match statement to equation
    const mult1 = randInt(3, 9);
    const base1 = randInt(4, 9);
    const prod1 = mult1 * base1;
    const c1 = uniqueTextChoices(`${prod1} = ${mult1} × ${base1}`, [
      `${prod1} = ${mult1} + ${base1}`,
      `${mult1} = ${prod1} × ${base1}`,
      `${prod1} = ${base1} − ${mult1}`,
      `${base1} = ${prod1} × ${mult1}`,
    ]);

    // 2. Skill Practice: Find smaller quantity by dividing
    const times2 = randInt(3, 8);
    const small2 = randInt(4, 12);
    const big2 = times2 * small2;
    const c2 = uniqueTextChoices(`${small2} ft`, [
      `${big2 - times2} ft`,
      `${big2 + times2} ft`,
      `${small2 + 2} ft`,
      `${big2 * times2} ft`,
    ]);

    // 3. Word Problem: Find larger quantity by multiplying
    const names = shuffle(KID_NAMES);
    const item = pick(ITEMS);
    const base3 = randInt(5, 12);
    const times3 = randInt(3, 8);
    const ans3 = base3 * times3;
    const c3 = uniqueTextChoices(`${ans3} ${item.plural}`, [
      `${base3 + times3} ${item.plural}`,
      `${ans3 - base3} ${item.plural}`,
      `${ans3 + base3} ${item.plural}`,
      `${ans3 + times3} ${item.plural}`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Which equation matches the statement: "${prod1} is ${mult1} times as many as ${base1}"?`,
        visualModelText: `${prod1}  is (=)  ${mult1} times (×)  ${base1}`,
        ...c1,
        celebrationExplanation: `Spot on! "${prod1} is ${mult1} times as many as ${base1}" translates to ${prod1} = ${mult1} × ${base1}!`,
      },
      {
        label: 'Skill Practice',
        question: `A tall tree is ${big2} feet tall, which is ${times2} times as tall as a garden shed. How tall is the garden shed?`,
        visualModelText: `${big2} = ${times2} × shed  -->  ${big2} ÷ ${times2} = ?`,
        ...c2,
        celebrationExplanation: `Awesome! Since the shed is shorter, divide: ${big2} ÷ ${times2} = ${small2} feet!`,
      },
      {
        label: 'Word Problem',
        question: `${names[0]} collected ${base3} ${item.plural}. ${names[1]} collected ${times3} times as many ${item.plural} as ${names[0]}. How many ${item.plural} did ${names[1]} collect?`,
        visualModelText: `${times3} × ${base3} = ?`,
        ...c3,
        celebrationExplanation: `Times-as-many pro! ${times3} × ${base3} = ${ans3} ${item.plural}!`,
      },
    ];
  },

  grade4_factors_multiples_primes() {
    // 1. Visual Warm-Up: All factors of a small composite number
    const factorBank = [
      { n: 12, ans: '1, 2, 3, 4, 6, 12', d: ['1, 2, 4, 6, 12', '12, 24, 36, 48', '1, 3, 4, 12'] },
      { n: 16, ans: '1, 2, 4, 8, 16', d: ['1, 2, 4, 16', '16, 32, 48, 64', '2, 4, 6, 8, 16'] },
      { n: 18, ans: '1, 2, 3, 6, 9, 18', d: ['1, 2, 6, 9, 18', '18, 36, 54, 72', '1, 3, 6, 18'] },
      { n: 20, ans: '1, 2, 4, 5, 10, 20', d: ['1, 2, 5, 10, 20', '20, 40, 60, 80', '1, 4, 5, 20'] },
      { n: 24, ans: '1, 2, 3, 4, 6, 8, 12, 24', d: ['1, 2, 4, 6, 12, 24', '24, 48, 72, 96', '1, 3, 4, 8, 24'] },
    ];
    const fPick = pick(factorBank);
    const c1 = uniqueTextChoices(fPick.ans, fPick.d);

    // 2. Skill Practice: Identify the ONE prime number
    const primeAns = pick(PRIMES_UNDER_50);
    const comps = shuffle(COMPOSITES_UNDER_50).slice(0, 3);
    const c2 = uniqueTextChoices(String(primeAns), comps.map(String));

    // 3. Word Problem: Identify an exact multiple
    const name = pick(KID_NAMES);
    const item = pick(ITEMS);
    const packSize = pick([6, 7, 8, 9]);
    const multAns = packSize * randInt(4, 8);
    const bads = [multAns - 2, multAns + 2, multAns + 3, multAns - 3].filter((x) => x % packSize !== 0);
    const c3 = uniqueTextChoices(String(multAns), bads.map(String));

    return [
      {
        label: 'Visual Warm-Up',
        question: `Which list shows ALL the factors of ${fPick.n}?`,
        visualModelText: `Find every factor pair that multiplies to ${fPick.n}!`,
        ...c1,
        celebrationExplanation: `Factor master! Every factor pair of ${fPick.n} gives: ${fPick.ans}!`,
      },
      {
        label: 'Skill Practice',
        question: `Which of these numbers is a PRIME number?`,
        visualModelText: `Prime = ONLY 2 factors (1 and itself)!`,
        ...c2,
        celebrationExplanation: `Prime detective! ${primeAns} can only be divided evenly by 1 and ${primeAns}!`,
      },
      {
        label: 'Word Problem',
        question: `${item.plural.charAt(0).toUpperCase() + item.plural.slice(1)} come in sealed packs of ${packSize}. Which number could be the EXACT total number of ${item.plural} ${name} bought?`,
        visualModelText: `Look for an exact MULTIPLE of ${packSize}!`,
        ...c3,
        celebrationExplanation: `Multiple magic! ${packSize} × ${multAns / packSize} = ${multAns}!`,
      },
    ];
  },

  grade4_number_shape_patterns() {
    // 1. Visual Warm-Up: Generate 4 terms from Start + Rule
    const s1 = randInt(3, 12);
    const r1 = randInt(4, 9);
    const seq1 = [0, 1, 2, 3].map((i) => s1 + i * r1);
    const ans1 = seq1.join(', ');
    const c1 = uniqueTextChoices(ans1, [
      [0, 1, 2, 3].map((i) => s1 + i * (r1 + 1)).join(', '),
      [0, 1, 2, 3].map((i) => s1 + i * (r1 - 1)).join(', '),
      [s1, s1 + r1, s1 + 2 * r1 + 1, s1 + 3 * r1 + 1].join(', '),
      [r1, r1 + s1, r1 + 2 * s1, r1 + 3 * s1].join(', '),
    ]);

    // 2. Skill Practice: Multiplicative pattern 4th term
    const start2 = pick([2, 3, 4]);
    const factor2 = pick([2, 3]);
    const ans2 = start2 * factor2 * factor2 * factor2;
    const c2 = uniqueTextChoices(String(ans2), [
      String(start2 * factor2 * factor2),
      String(start2 * factor2 * 4),
      String(ans2 + start2 * factor2),
      String(ans2 - start2),
    ]);

    // 3. Word Problem: Repeating 4-color/shape cycle -> Nth item
    const name = pick(KID_NAMES);
    const cycle = ['Red', 'Blue', 'Green', 'Yellow'];
    const pos = randInt(13, 27);
    const rem = pos % 4;
    const ans3 = cycle[rem === 0 ? 3 : rem - 1];
    const c3 = uniqueTextChoices(ans3, cycle);

    return [
      {
        label: 'Visual Warm-Up',
        question: `A number pattern starts at ${s1} and follows the rule "Add ${r1}." What are the first four numbers?`,
        visualModelText: `${s1} → (+${r1}) → ? → (+${r1}) → ? → (+${r1}) → ?`,
        ...c1,
        celebrationExplanation: `Spot on! Starting at ${s1} and adding ${r1} gives ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `A pattern follows the rule "Start at ${start2}, multiply by ${factor2}." What is the 4th number in the pattern?`,
        visualModelText: `1st: ${start2}  →  2nd: ${start2 * factor2}  →  3rd: ${start2 * factor2 * factor2}  →  4th: ?`,
        ...c2,
        celebrationExplanation: `Awesome! ${start2 * factor2 * factor2} × ${factor2} = ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} strings beads in a repeating 4-bead pattern: Red, Blue, Green, Yellow, Red, Blue, Green, Yellow... What color is bead #${pos}?`,
        visualModelText: `Cycle of 4: (1)Red (2)Blue (3)Green (4)Yellow  |  ${pos} ÷ 4 = ${Math.floor(pos / 4)} R${rem}`,
        ...c3,
        celebrationExplanation: `Cycle pro! ${pos} ÷ 4 has remainder ${rem === 0 ? '0 (4th color)' : rem}, so bead #${pos} is ${ans3}!`,
      },
    ];
  },

  grade4_division_remainders() {
    // 1. Visual Warm-Up: Basic division with remainder
    const d1 = randInt(3, 8);
    const q1 = randInt(4, 9);
    const r1 = randInt(1, d1 - 1);
    const div1 = d1 * q1 + r1;
    const c1 = uniqueTextChoices(`${q1} R${r1}`, [
      `${q1 - 1} R${r1 + d1}`,
      `${q1} R${r1 === 1 ? 2 : r1 - 1}`,
      `${q1 + 1} R${r1}`,
      `${q1 - 1} R${r1}`,
    ]);

    // 2. Skill Practice: Round UP remainder (vans/boats)
    const cap2 = randInt(4, 8);
    const full2 = randInt(4, 8);
    const extra2 = randInt(1, cap2 - 1);
    const kids2 = cap2 * full2 + extra2;
    const ans2 = full2 + 1;
    const c2 = uniqueTextChoices(`${ans2} boats`, [
      `${full2} boats`,
      `${ans2 + 1} boats`,
      `${extra2} boats`,
      `${Math.max(2, full2 - 1)} boats`,
    ]);

    // 3. Word Problem: Drop remainder (buying complete items)
    const name = pick(KID_NAMES);
    const price3 = randInt(4, 9);
    const canBuy3 = randInt(3, 8);
    const leftover3 = randInt(1, price3 - 1);
    const money3 = price3 * canBuy3 + leftover3;
    const c3 = uniqueTextChoices(`${canBuy3} books`, [
      `${canBuy3 + 1} books`,
      `${canBuy3 - 1} books`,
      `${leftover3} books`,
      `${canBuy3 + 2} books`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Divide: ${div1} ÷ ${d1} = ?`,
        visualModelText: `${d1} × ${q1} = ${d1 * q1}  -->  ${div1} − ${d1 * q1} = ${r1} left over`,
        ...c1,
        celebrationExplanation: `Spot on! ${d1} × ${q1} + ${r1} = ${div1}, so ${div1} ÷ ${d1} = ${q1} R${r1}!`,
      },
      {
        label: 'Skill Practice',
        question: `${kids2} students are taking rowboats across a pond. Each boat holds ${cap2} students. What is the MINIMUM number of boats needed so EVERY student rides?`,
        visualModelText: `${kids2} ÷ ${cap2} = ${full2} R${extra2}  -->  ${extra2} extra ${extra2 === 1 ? 'student needs' : 'students need'} a boat!`,
        ...c2,
        celebrationExplanation: `Everyone rides! ${full2} boats hold ${cap2 * full2}, so we round UP to ${ans2} boats!`,
      },
      {
        label: 'Word Problem',
        question: `${name} has $${money3} to buy puzzle books that cost $${price3} each. What is the MOST complete puzzle books ${name} can buy?`,
        visualModelText: `$${money3} ÷ $${price3} = ${canBuy3} R${leftover3}  -->  Drop the leftover $${leftover3}!`,
        ...c3,
        celebrationExplanation: `Smart shopper! ${canBuy3} books cost $${price3 * canBuy3}, and $${leftover3} is not enough for another book—so ${canBuy3} books!`,
      },
    ];
  },

  grade4_multi_step_word_problems() {
    // 1. Visual Warm-Up: (a * b) - c
    const name1 = pick(KID_NAMES);
    const item1 = pick(ITEMS);
    const trays = randInt(3, 6);
    const each = randInt(6, 12);
    const total1 = trays * each;
    const sold = randInt(7, Math.min(20, total1 - 6));
    const ans1 = total1 - sold;
    const c1 = uniqueNumChoices(ans1, { min: 2, step: 2, suffix: ` ${item1.plural}` });

    // 2. Skill Practice: (a + b) ÷ g
    const name2 = pick(KID_NAMES);
    const item2 = pick(ITEMS);
    const g2 = randInt(3, 7);
    const per2 = randInt(4, 10);
    const sum2 = g2 * per2;
    const partA = randInt(10, sum2 - 10);
    const partB = sum2 - partA;
    const c2 = uniqueNumChoices(per2, { min: 2, step: 1, suffix: ` ${item2.plural}` });

    // 3. Word Problem: (k * pK) + (a * pA)
    const kidPrice = randInt(5, 9);
    const adultPrice = randInt(11, 16);
    const nKids = randInt(2, 4);
    const nAdults = randInt(2, 3);
    const total3 = nKids * kidPrice + nAdults * adultPrice;
    const c3 = uniqueTextChoices(`$${total3}`, [
      `$${total3 - kidPrice}`,
      `$${total3 + kidPrice}`,
      `$${kidPrice + adultPrice}`,
      `$${total3 + 10}`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `${name1} packed ${trays} trays with ${each} ${item1.plural} on each tray, then gave away ${sold} ${item1.plural}. How many ${item1.plural} are left?`,
        visualModelText: `Step 1: ${trays} × ${each} = ${total1}  -->  Step 2: ${total1} − ${sold} = ?`,
        ...c1,
        celebrationExplanation: `Two-step star! ${trays} × ${each} = ${total1}, and ${total1} − ${sold} = ${ans1} ${item1.plural}!`,
      },
      {
        label: 'Skill Practice',
        question: `${name2} had ${partA} ${item2.plural} and got ${partB} more. Then ${name2} shared ALL of them equally into ${g2} bags. How many ${item2.plural} went into each bag?`,
        visualModelText: `Step 1: ${partA} + ${partB} = ${sum2}  -->  Step 2: ${sum2} ÷ ${g2} = ?`,
        ...c2,
        celebrationExplanation: `Awesome! ${partA} + ${partB} = ${sum2}, and ${sum2} ÷ ${g2} = ${per2} ${item2.plural} per bag!`,
      },
      {
        label: 'Word Problem',
        question: `Science museum tickets cost $${kidPrice} for kids and $${adultPrice} for adults. A group buys ${nKids} kid tickets and ${nAdults} adult tickets. What is the total cost?`,
        visualModelText: `(${nKids} × $${kidPrice}) + (${nAdults} × $${adultPrice}) = ?`,
        ...c3,
        celebrationExplanation: `Museum math pro! $${nKids * kidPrice} + $${nAdults * adultPrice} = $${total3}!`,
      },
    ];
  },

  grade4_equivalent_simplifying_fractions() {
    // 1. Visual Warm-Up: Find missing numerator in a/b = ?/(b*k)
    const base1 = pick([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5]]);
    const k1 = randInt(2, 5);
    const ans1 = base1[0] * k1;
    const c1 = uniqueNumChoices(ans1, { min: 1, step: 1 });

    // 2. Skill Practice: Simplify a fraction to lowest terms
    const base2 = pick([[1, 2], [1, 3], [2, 3], [3, 4], [2, 5], [3, 5], [4, 5]]);
    const k2 = randInt(2, 4);
    const num2 = base2[0] * k2;
    const den2 = base2[1] * k2;
    const c2 = uniqueFractionChoices(base2[0], base2[1], [`${num2}/${den2}`]);

    // 3. Word Problem: Simplify shaded/completed fraction
    const name = pick(KID_NAMES);
    const base3 = pick([[1, 3], [2, 3], [3, 4], [1, 4], [2, 5], [3, 5]]);
    const k3 = randInt(2, 4);
    const num3 = base3[0] * k3;
    const den3 = base3[1] * k3;
    const simp3 = simplifyFraction(num3, den3);
    const c3 = uniqueFractionChoices(simp3.num, simp3.den);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Find the missing numerator to make an equivalent fraction: ${base1[0]}/${base1[1]} = ?/${base1[1] * k1}`,
        visualModelText: `${base1[1]} × ${k1} = ${base1[1] * k1}  -->  multiply top by ${k1} too!`,
        ...c1,
        celebrationExplanation: `Spot on! (${base1[0]}×${k1})/(${base1[1]}×${k1}) = ${ans1}/${base1[1] * k1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Write ${num2}/${den2} in simplest form (lowest terms).`,
        visualModelText: `Divide top and bottom of ${num2}/${den2} by ${k2}!`,
        ...c2,
        celebrationExplanation: `Clean simplifying! (${num2}÷${k2})/(${den2}÷${k2}) = ${base2[0]}/${base2[1]}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} completed ${num3} out of ${den3} levels in a coding game. What is ${num3}/${den3} written in simplest form?`,
        visualModelText: `${num3}/${den3} ÷ (${gcd(num3, den3)}/${gcd(num3, den3)}) = ?`,
        ...c3,
        celebrationExplanation: `Level up! Dividing top and bottom by ${k3} simplifies ${num3}/${den3} to ${simp3.num}/${simp3.den}!`,
      },
    ];
  },

  grade4_add_sub_like_fractions() {
    // 1. Visual Warm-Up: Add like fractions (proper result)
    const d1 = pick([5, 6, 7, 8, 9, 10]);
    const a1 = randInt(1, d1 - 3);
    const b1 = randInt(1, d1 - a1 - 1);
    const sum1 = a1 + b1;
    const c1 = uniqueTextChoices(`${sum1}/${d1}`, [
      `${sum1}/${d1 * 2}`,
      `${sum1 + 1}/${d1}`,
      `${Math.max(1, sum1 - 1)}/${d1}`,
      `${Math.abs(a1 - b1) || 1}/${d1}`,
    ]);

    // 2. Skill Practice: Subtract like fractions
    const d2 = pick([6, 8, 9, 10, 12]);
    const a2 = randInt(Math.ceil(d2 / 2) + 1, d2 - 1);
    const b2 = randInt(1, a2 - 1);
    const diff2 = a2 - b2;
    const c2 = uniqueTextChoices(`${diff2}/${d2}`, [
      `${diff2}/0`,
      `${a2 + b2}/${d2}`,
      `${diff2 + 1}/${d2}`,
      `${Math.max(1, diff2 - 1)}/${d2}`,
    ]);

    // 3. Word Problem: Add like fractions in story
    const name = pick(KID_NAMES);
    const d3 = pick([6, 8, 10, 12]);
    const a3 = randInt(1, d3 - 4);
    const b3 = randInt(1, d3 - a3 - 1);
    const sum3 = a3 + b3;
    const c3 = uniqueTextChoices(`${sum3}/${d3}`, [
      `${sum3}/${d3 * 2}`,
      `${sum3 + 1}/${d3}`,
      `${Math.max(1, sum3 - 1)}/${d3}`,
      `${Math.abs(a3 - b3) || 1}/${d3}`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Add the like fractions: ${a1}/${d1} + ${b1}/${d1} = ?`,
        visualModelText: `(${a1} + ${b1}) / ${d1} = ?  (Keep the denominator!)`,
        ...c1,
        celebrationExplanation: `Spot on! ${a1}/${d1} + ${b1}/${d1} = ${sum1}/${d1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Subtract the like fractions: ${a2}/${d2} − ${b2}/${d2} = ?`,
        visualModelText: `(${a2} − ${b2}) / ${d2} = ?`,
        ...c2,
        celebrationExplanation: `Awesome! ${a2} − ${b2} = ${diff2}, keeping ${d2} on the bottom gives ${diff2}/${d2}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} walked ${a3}/${d3} mile before lunch and ${b3}/${d3} mile after lunch. What fraction of a mile did ${name} walk in total?`,
        visualModelText: `${a3}/${d3} + ${b3}/${d3} = ?`,
        ...c3,
        celebrationExplanation: `Great stride! ${a3}/${d3} + ${b3}/${d3} = ${sum3}/${d3} mile!`,
      },
    ];
  },

  grade4_mixed_improper_fractions() {
    // 1. Visual Warm-Up: Improper -> Mixed
    const d1 = pick([3, 4, 5, 6]);
    const w1 = randInt(1, 4);
    const r1 = randInt(1, d1 - 1);
    const imp1 = w1 * d1 + r1;
    const c1 = uniqueTextChoices(`${w1} ${r1}/${d1}`, [
      `${w1 + 1} ${r1}/${d1}`,
      `${w1} ${r1 === 1 ? 2 : r1 - 1}/${d1}`,
      `${Math.max(1, w1 - 1)} ${r1}/${d1}`,
      `${r1} ${w1}/${d1}`,
    ]);

    // 2. Skill Practice: Mixed -> Improper
    const d2 = pick([3, 4, 5, 6]);
    const w2 = randInt(2, 5);
    const r2 = randInt(1, d2 - 1);
    const imp2 = w2 * d2 + r2;
    const c2 = uniqueTextChoices(`${imp2}/${d2}`, [
      `${w2 + r2}/${d2}`,
      `${w2 * d2}/${d2}`,
      `${imp2 + 1}/${d2}`,
      `${w2 * 10 + r2}/${d2}`,
    ]);

    // 3. Word Problem: Add two mixed numbers (same denominator, no regroup)
    const name = pick(KID_NAMES);
    const d3 = pick([4, 5, 6, 8]);
    const wA = randInt(1, 3), wB = randInt(1, 3);
    const nA = randInt(1, d3 - 2);
    const nB = randInt(1, d3 - nA - 1);
    const wSum = wA + wB;
    const nSum = nA + nB;
    const c3 = uniqueTextChoices(`${wSum} ${nSum}/${d3} miles`, [
      `${wSum} ${nSum}/${d3 * 2} miles`,
      `${wSum + 1} ${nSum}/${d3} miles`,
      `${wSum} ${Math.max(1, nSum - 1)}/${d3} miles`,
      `${wSum - 1} ${nSum}/${d3} miles`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Convert the improper fraction ${imp1}/${d1} into a mixed number.`,
        visualModelText: `${imp1} ÷ ${d1} = ${w1} with ${r1} left over`,
        ...c1,
        celebrationExplanation: `Spot on! ${imp1} ÷ ${d1} = ${w1} R${r1}, which is ${w1} ${r1}/${d1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Convert the mixed number ${w2} ${r2}/${d2} into an improper fraction.`,
        visualModelText: `(${w2} × ${d2} + ${r2}) / ${d2} = ?`,
        ...c2,
        celebrationExplanation: `Awesome! ${w2} × ${d2} = ${w2 * d2}, plus ${r2} gives ${imp2}/${d2}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} biked ${wA} ${nA}/${d3} miles on Saturday and ${wB} ${nB}/${d3} miles on Sunday. How many miles did ${name} bike altogether?`,
        visualModelText: `(${wA} + ${wB}) wholes + (${nA}/${d3} + ${nB}/${d3}) = ?`,
        ...c3,
        celebrationExplanation: `Great ride! ${wA}+${wB} = ${wSum} and ${nA}/${d3}+${nB}/${d3} = ${nSum}/${d3}, totaling ${wSum} ${nSum}/${d3} miles!`,
      },
    ];
  },

  grade4_multiply_fraction_whole() {
    // 1. Visual Warm-Up: whole × unit fraction
    const d1 = pick([3, 4, 5, 6, 8]);
    const w1 = randInt(2, d1 - 1);
    const c1 = uniqueTextChoices(`${w1}/${d1}`, [
      `${w1}/${d1 * w1}`,
      `${d1}/${w1}`,
      `1/${d1 * w1}`,
      `${w1 + 1}/${d1}`,
    ]);

    // 2. Skill Practice: whole × non-unit fraction
    const d2 = pick([4, 5, 6, 8, 10]);
    const n2 = randInt(2, Math.min(4, d2 - 1));
    const w2 = randInt(2, 6);
    const top2 = w2 * n2;
    const c2 = uniqueTextChoices(`${top2}/${d2}`, [
      `${top2}/${d2 * w2}`,
      `${w2 + n2}/${d2}`,
      `${top2 + n2}/${d2}`,
      `${n2}/${d2 * w2}`,
    ]);

    // 3. Word Problem
    const name = pick(KID_NAMES);
    const d3 = pick([3, 4, 5, 6, 8]);
    const n3 = randInt(2, Math.min(3, d3 - 1));
    const w3 = randInt(3, 7);
    const top3 = w3 * n3;
    const c3 = uniqueTextChoices(`${top3}/${d3} cups`, [
      `${top3}/${d3 * w3} cups`,
      `${w3 + n3}/${d3} cups`,
      `${top3 - n3}/${d3} cups`,
      `${top3 + 1}/${d3} cups`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Multiply: ${w1} × 1/${d1} = ?`,
        visualModelText: `Add 1/${d1} a total of ${w1} times!`,
        ...c1,
        celebrationExplanation: `Spot on! ${w1} copies of 1/${d1} make ${w1}/${d1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Find the product: ${w2} × ${n2}/${d2} = ?`,
        visualModelText: `(${w2} × ${n2}) / ${d2} = ?  (Keep the denominator!)`,
        ...c2,
        celebrationExplanation: `Awesome! ${w2} × ${n2} = ${top2}, keeping ${d2} on bottom gives ${top2}/${d2}!`,
      },
      {
        label: 'Word Problem',
        question: `Each batch of trail mix uses ${n3}/${d3} cup of raisins. ${name} makes ${w3} batches. How many cups of raisins does ${name} need?`,
        visualModelText: `${w3} × ${n3}/${d3} = (${w3} × ${n3}) / ${d3}`,
        ...c3,
        celebrationExplanation: `Chef pro! ${w3} × ${n3}/${d3} = ${top3}/${d3} cups of raisins!`,
      },
    ];
  },

  grade4_tenths_hundredths_decimals() {
    // 1. Visual Warm-Up: Single-digit hundredths -> 0.0x
    const h1 = randInt(2, 9);
    const c1 = uniqueTextChoices(`0.0${h1}`, [`0.${h1}`, `${h1}.00`, `0.${h1}0`, `0.00${h1}`]);

    // 2. Skill Practice: Add a/10 + b/100
    const a2 = randInt(1, 6);
    const b2 = randInt(11, 99 - a2 * 10);
    const sum2 = a2 * 10 + b2;
    const c2 = uniqueTextChoices(`${sum2}/100`, [
      `${a2 + b2}/100`,
      `${a2 + b2}/110`,
      `${sum2}/10`,
      `${sum2 + 10}/100`,
    ]);

    // 3. Word Problem: 2-digit decimal -> fraction /100
    const h3 = randInt(12, 94);
    const dec3 = `0.${h3}`;
    const c3 = uniqueTextChoices(`${h3}/100`, [
      `${h3}/10`,
      `${h3}/1000`,
      `${Math.floor(h3 / 10)}/${h3 % 10 || 1}`,
      `${100 - h3}/100`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Write the fraction ${h1}/100 as a decimal.`,
        visualModelText: `${h1} pennies out of 100 = $0.??`,
        ...c1,
        celebrationExplanation: `Zero-placeholder hero! ${h1} hundredths is 0.0${h1} (not 0.${h1})!`,
      },
      {
        label: 'Skill Practice',
        question: `Add tenths and hundredths: ${a2}/10 + ${b2}/100 = ?`,
        visualModelText: `${a2}/10 = ${a2 * 10}/100  -->  ${a2 * 10}/100 + ${b2}/100 = ?`,
        ...c2,
        celebrationExplanation: `Spot on! ${a2 * 10}/100 + ${b2}/100 = ${sum2}/100!`,
      },
      {
        label: 'Word Problem',
        question: `A weather station measured ${dec3} inch of rain. How is ${dec3} written as a fraction?`,
        visualModelText: `${dec3} = ${h3} hundredths = ?/100`,
        ...c3,
        celebrationExplanation: `Weather pro! Two decimal places means hundredths, so ${dec3} = ${h3}/100!`,
      },
    ];
  },

  grade4_comparing_decimals() {
    // 1. Visual Warm-Up: Compare 0.t vs 0.xy (classic helper-zero check)
    const t1 = randInt(3, 8);
    const isGreater = randInt(0, 1) === 1;
    const h1 = isGreater ? t1 * 10 - randInt(2, 9) : t1 * 10 + randInt(2, 9);
    const left1 = `0.${t1}`;
    const right1 = `0.${String(h1).padStart(2, '0')}`;
    const sym1 = t1 * 10 > h1 ? '>' : '<';
    const c1 = uniqueTextChoices(sym1, ['>', '<', '=', '+']);

    // 2. Skill Practice: Pick largest of 4 decimals
    const baseT = randInt(4, 8);
    const big = `0.${baseT}${randInt(2, 9)}`;
    const dA = `0.${baseT}`;
    const dB = `0.${baseT - 1}${randInt(5, 9)}`;
    const dC = `0.0${randInt(6, 9)}`;
    const c2 = uniqueTextChoices(big, [dA, dB, dC]);

    // 3. Word Problem: Compare two race/jump distances with helper zero
    const names = shuffle(KID_NAMES);
    const whole3 = randInt(2, 5);
    const t3 = randInt(4, 8);
    const otherH = t3 * 10 - randInt(2, 8);
    const aStr = `${whole3}.${t3}`;
    const bStr = `${whole3}.${String(otherH).padStart(2, '0')}`;
    const c3 = uniqueTextChoices(`${names[0]} (${aStr} m)`, [
      `${names[1]} (${bStr} m)`,
      'They tied',
      'Cannot tell',
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Compare ${left1} and ${right1}. Which symbol makes the sentence true: ${left1} ___ ${right1}?`,
        visualModelText: `Add a helper zero: ${left1}0  vs  ${right1}`,
        ...c1,
        celebrationExplanation: `Trap avoided! ${left1} = ${left1}0, and ${t1 * 10} hundredths ${sym1} ${h1} hundredths!`,
      },
      {
        label: 'Skill Practice',
        question: `Which decimal is the LARGEST?`,
        visualModelText: `Write all four as hundredths (cents) to compare!`,
        ...c2,
        celebrationExplanation: `Sharp eyes! ${big} has the greatest number of hundredths!`,
      },
      {
        label: 'Word Problem',
        question: `In a long-jump contest, ${names[0]} jumped ${aStr} meters and ${names[1]} jumped ${bStr} meters. Who jumped farther?`,
        visualModelText: `${names[0]}: ${aStr}0 m   vs   ${names[1]}: ${bStr} m`,
        ...c3,
        celebrationExplanation: `Champion jump! ${aStr}0 m > ${bStr} m, so ${names[0]} jumped farther!`,
      },
    ];
  },

  grade4_lines_rays_symmetry() {
    // 1. Visual Warm-Up: Identify point / line / ray / segment
    const figQ = pick([
      { q: 'Which figure has ONE endpoint and extends forever in ONE direction?', hint: '•————————→', ans: 'Ray' },
      { q: 'Which figure has TWO endpoints and a measurable length?', hint: '•————————•', ans: 'Line segment' },
      { q: 'Which figure has NO endpoints and goes forever in BOTH directions?', hint: '←————————→', ans: 'Line' },
    ]);
    const c1 = uniqueTextChoices(figQ.ans, ['Ray', 'Line segment', 'Line', 'Point']);

    // 2. Skill Practice: Parallel vs Perpendicular
    const relQ = pick([
      {
        q: 'Two straight lines in the same plane NEVER cross and stay the exact same distance apart. What are they called?',
        hint: 'Like railroad tracks: ═══',
        ans: 'Parallel lines',
        exp: 'Parallel lines never intersect!',
      },
      {
        q: 'Two lines intersect to form a perfect 90° square corner. What are they called?',
        hint: 'Like the letter L or T: ⊥',
        ans: 'Perpendicular lines',
        exp: 'Perpendicular lines meet at a 90° right angle!',
      },
    ]);
    const c2 = uniqueTextChoices(relQ.ans, ['Parallel lines', 'Perpendicular lines', 'Curved lines', 'Skew points']);

    // 3. Word Problem: Lines of symmetry of a familiar shape
    const symQ = pick([
      { shape: 'a square', ans: '4', hint: 'Vertical, horizontal, and BOTH diagonals!' },
      { shape: 'a non-square rectangle', ans: '2', hint: 'Fold vertically or horizontally (diagonals do NOT match)!' },
      { shape: 'an equilateral triangle (all 3 sides equal)', ans: '3', hint: 'One fold line from each of the 3 corners!' },
      { shape: 'the capital letter A', ans: '1', hint: 'Only one vertical mirror fold works!' },
    ]);
    const c3 = uniqueTextChoices(symQ.ans, ['0', '1', '2', '3', '4', '6']);

    return [
      {
        label: 'Visual Warm-Up',
        question: figQ.q,
        visualModelText: figQ.hint,
        ...c1,
        celebrationExplanation: `Spot on! That describes a ${figQ.ans.toLowerCase()}!`,
      },
      {
        label: 'Skill Practice',
        question: relQ.q,
        visualModelText: relQ.hint,
        ...c2,
        celebrationExplanation: `Geometry pro! ${relQ.exp}`,
      },
      {
        label: 'Word Problem',
        question: `How many lines of symmetry does ${symQ.shape} have?`,
        visualModelText: symQ.hint,
        ...c3,
        celebrationExplanation: `Symmetry star! ${symQ.shape.charAt(0).toUpperCase() + symQ.shape.slice(1)} has ${symQ.ans} ${symQ.ans === '1' ? 'line' : 'lines'} of symmetry!`,
      },
    ];
  },

  grade4_angles_measurement_conv() {
    // 1. Visual Warm-Up: Classify angle in degrees
    const angleType = pick([
      { deg: randInt(25, 82), ans: 'Acute angle', hint: 'Less than 90°' },
      { deg: 90, ans: 'Right angle', hint: 'Exact square corner = 90°' },
      { deg: randInt(98, 165), ans: 'Obtuse angle', hint: 'Between 90° and 180°' },
      { deg: 180, ans: 'Straight angle', hint: 'Forms a flat straight line = 180°' },
    ]);
    const c1 = uniqueTextChoices(angleType.ans, ['Acute angle', 'Right angle', 'Obtuse angle', 'Straight angle']);

    // 2. Skill Practice: Additive angle (within 90° or 180°)
    const totalDeg = pick([90, 180]);
    const knownDeg = totalDeg === 90 ? randInt(18, 72) : randInt(35, 145);
    const missingDeg = totalDeg - knownDeg;
    const c2 = uniqueTextChoices(`${missingDeg}°`, [
      `${missingDeg + 10}°`,
      `${Math.max(5, missingDeg - 10)}°`,
      `${totalDeg + knownDeg}°`,
      `${missingDeg + 5}°`,
    ]);

    // 3. Word Problem: Larger to smaller unit conversion
    const conv = pick([
      { bigUnit: 'feet', bigSingular: 'foot', smallUnit: 'inches', factor: 12, n: randInt(3, 9) },
      { bigUnit: 'hours', bigSingular: 'hour', smallUnit: 'minutes', factor: 60, n: randInt(2, 6) },
      { bigUnit: 'meters', bigSingular: 'meter', smallUnit: 'centimeters', factor: 100, n: randInt(3, 9) },
      { bigUnit: 'kilograms', bigSingular: 'kilogram', smallUnit: 'grams', factor: 1000, n: randInt(2, 8) },
    ]);
    const ans3 = conv.n * conv.factor;
    const c3 = uniqueTextChoices(`${fmtComma(ans3)} ${conv.smallUnit}`, [
      `${fmtComma(conv.n + conv.factor)} ${conv.smallUnit}`,
      `${fmtComma((conv.n - 1) * conv.factor)} ${conv.smallUnit}`,
      `${fmtComma((conv.n + 1) * conv.factor)} ${conv.smallUnit}`,
      `${fmtComma(ans3 + 10)} ${conv.smallUnit}`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `An angle measures ${angleType.deg}°. What type of angle is it?`,
        visualModelText: `${angleType.deg}°  (${angleType.hint})`,
        ...c1,
        celebrationExplanation: `Angle ace! ${angleType.deg}° is a${angleType.ans.startsWith('A') || angleType.ans.startsWith('O') ? 'n' : ''} ${angleType.ans.toLowerCase()}!`,
      },
      {
        label: 'Skill Practice',
        question: `A ${totalDeg}° ${totalDeg === 90 ? 'right' : 'straight'} angle is split into two smaller angles. One angle measures ${knownDeg}°. What is the measure of the other angle?`,
        visualModelText: `${knownDeg}° + ?° = ${totalDeg}°  -->  ${totalDeg} − ${knownDeg} = ?`,
        ...c2,
        celebrationExplanation: `Exact degrees! ${totalDeg}° − ${knownDeg}° = ${missingDeg}°!`,
      },
      {
        label: 'Word Problem',
        question: `Convert ${conv.n} ${conv.bigUnit} into ${conv.smallUnit}. (Hint: 1 ${conv.bigSingular} = ${fmtComma(conv.factor)} ${conv.smallUnit})`,
        visualModelText: `${conv.n} × ${fmtComma(conv.factor)} = ?`,
        ...c3,
        celebrationExplanation: `Big to small, multiply! ${conv.n} × ${fmtComma(conv.factor)} = ${fmtComma(ans3)} ${conv.smallUnit}!`,
      },
    ];
  },
};
