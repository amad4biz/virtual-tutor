/**
 * Dynamic Mathematically-Verified Grade 5 Math Problem Generators (16 Extra Skills)
 */

import {
  KID_NAMES,
  randInt,
  pick,
  shuffle,
  gcd,
  lcm,
  simplifyFraction,
  uniqueNumChoices,
  uniqueTextChoices,
} from './helpers.js';

function formatFrac(num, den) {
  const s = simplifyFraction(num, den);
  if (s.den === 1) return String(s.num);
  return `${s.num}/${s.den}`;
}

function formatMixed(num, den) {
  const s = simplifyFraction(num, den);
  if (s.den === 1) return String(s.num);
  const whole = Math.floor(s.num / s.den);
  const rem = s.num % s.den;
  if (whole === 0) return `${rem}/${s.den}`;
  if (rem === 0) return String(whole);
  return `${whole} ${rem}/${s.den}`;
}

function trimDec(n, places = 4) {
  return String(Number(Number(n).toFixed(places)));
}

function uniqueFracTextChoices(correctNum, correctDen, extras = [], { mixed = false, suffix = '' } = {}) {
  const fmt = (n, d) => `${mixed ? formatMixed(n, d) : formatFrac(n, d)}${suffix}`;
  const correctVal = correctNum / correctDen;
  const correctStr = fmt(correctNum, correctDen);
  const set = new Set([correctStr]);
  const usedVals = new Set([Number(correctVal.toFixed(6))]);

  const tryAdd = (n, d) => {
    if (n <= 0 || d <= 0) return;
    const val = Number((n / d).toFixed(6));
    if (usedVals.has(val)) return;
    const str = fmt(n, d);
    if (!set.has(str)) {
      set.add(str);
      usedVals.add(val);
    }
  };

  for (const [en, ed] of shuffle(extras)) {
    if (set.size >= 4) break;
    tryAdd(en, ed);
  }
  const fallbacks = [
    [correctNum + 1, correctDen],
    [correctNum - 1, correctDen],
    [correctNum + 2, correctDen],
    [correctNum, correctDen + 1],
    [correctNum, Math.max(2, correctDen - 1)],
    [correctNum + correctDen, correctDen],
    [correctNum + 3, correctDen],
  ];
  for (const [fn, fd] of fallbacks) {
    if (set.size >= 4) break;
    tryAdd(fn, fd);
  }
  let bump = 4;
  while (set.size < 4) {
    tryAdd(correctNum + bump, correctDen);
    bump++;
  }
  return { choices: shuffle([...set]), correctChoice: correctStr };
}

export const GRADE_5_GENERATORS = {
  grade5_powers_of_10_place_value() {
    // 1. Visual Warm-Up: Identify digit in tenths / hundredths / thousandths
    const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 4);
    const [dO, dT, dH, dTh] = digits;
    const numStr = `${dO}.${dT}${dH}${dTh}`;
    const target = pick([
      { name: 'tenths', digit: dT },
      { name: 'hundredths', digit: dH },
      { name: 'thousandths', digit: dTh },
    ]);
    const c1 = uniqueTextChoices(String(target.digit), digits.map(String));

    // 2. Skill Practice: Multiply decimal by 10^p
    const exp = pick([1, 2, 3]);
    const expSup = exp === 1 ? '¹' : exp === 2 ? '²' : '³';
    const pow = 10 ** exp;
    const whole = randInt(1, 9);
    const dec = randInt(11, 89);
    const factorStr = `${whole}.${dec}`;
    const ans2 = Number(((whole * 100 + dec) * pow) / 100);
    const ans2Str = trimDec(ans2, 2);
    const c2 = uniqueTextChoices(ans2Str, [
      trimDec(ans2 * 10, 2),
      trimDec(ans2 / 10, 3),
      trimDec(ans2 / 100, 4),
      trimDec(ans2 * 100, 2),
    ]);

    // 3. Word Problem: Divide by 10^2 or 10^3
    const kid = pick(KID_NAMES);
    const divExp = pick([2, 3]);
    const divSup = divExp === 2 ? '²' : '³';
    const divPow = 10 ** divExp;
    const totalInt = randInt(125, 895);
    const totalStr = trimDec(totalInt / 10, 1);
    const ans3 = totalInt / (10 * divPow);
    const ans3Str = `${trimDec(ans3, 4)} g`;
    const c3 = uniqueTextChoices(ans3Str, [
      `${trimDec(ans3 * 10, 4)} g`,
      `${trimDec(ans3 * 100, 3)} g`,
      `${trimDec(ans3 / 10, 5)} g`,
      `${trimDec((totalInt / 10) * 10, 1)} g`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `In the decimal ${numStr}, which digit is in the ${target.name} place?`,
        visualModelText: `${dO} . ${dT}   ${dH}   ${dTh}\nO . T   H   Th`,
        ...c1,
        celebrationExplanation: `Spot on! In ${numStr}, ${dT} is tenths, ${dH} is hundredths, and ${dTh} is thousandths, so ${target.digit} is in the ${target.name} place!`,
      },
      {
        label: 'Skill Practice',
        question: `Compute: ${factorStr} × 10${expSup} = ?`,
        visualModelText: `10${expSup} = ${pow} -> shift decimal ${exp} place${exp > 1 ? 's' : ''} right`,
        ...c2,
        celebrationExplanation: `Power-of-10 pro! Shifting ${factorStr} right ${exp} place${exp > 1 ? 's' : ''} gives ${ans2Str}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} weighs ${divPow} identical tiny beads and gets ${totalStr} grams total. What is the mass of 1 bead (${totalStr} ÷ 10${divSup})?`,
        visualModelText: `${totalStr} ÷ ${divPow} -> shift decimal ${divExp} places left`,
        ...c3,
        celebrationExplanation: `Super precise! Shifting ${totalStr} left ${divExp} places gives ${ans3Str}!`,
      },
    ];
  },

  grade5_rounding_decimals() {
    // 1. Visual Warm-Up: Round x.ab to nearest tenth
    const w1 = randInt(2, 15);
    const t1 = randInt(1, 8);
    const h1 = pick([1, 2, 3, 4, 6, 7, 8, 9]);
    const val1 = `${w1}.${t1}${h1}`;
    const r1 = (w1 * 10 + t1 + (h1 >= 5 ? 1 : 0)) / 10;
    const r1Str = r1.toFixed(1);
    const c1 = uniqueTextChoices(r1Str, [
      ((w1 * 10 + t1 + (h1 >= 5 ? 0 : 1)) / 10).toFixed(1),
      `${w1}.0`,
      `${w1 + 1}.0`,
      ((w1 * 10 + t1 + 2) / 10).toFixed(1),
    ]);

    // 2. Skill Practice: Round x.abc to nearest hundredth
    const w2 = randInt(3, 18);
    const t2 = randInt(1, 8);
    const h2 = randInt(1, 8);
    const th2 = pick([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const val2 = `${w2}.${t2}${h2}${th2}`;
    const r2 = (w2 * 100 + t2 * 10 + h2 + (th2 >= 5 ? 1 : 0)) / 100;
    const r2Str = r2.toFixed(2);
    const c2 = uniqueTextChoices(r2Str, [
      ((w2 * 100 + t2 * 10 + h2 + (th2 >= 5 ? 0 : 1)) / 100).toFixed(2),
      ((w2 * 100 + t2 * 10 + h2 + 2) / 100).toFixed(2),
      `${w2}.${t2}0`,
      `${w2}.${t2 + 1}0`,
    ]);

    // 3. Word Problem: Sprint timer rounded to nearest hundredth
    const kid = pick(KID_NAMES);
    const w3 = randInt(8, 16);
    const t3 = randInt(1, 8);
    const h3 = randInt(1, 8);
    const th3 = pick([2, 3, 4, 6, 7, 8, 9]);
    const val3 = `${w3}.${t3}${h3}${th3}`;
    const r3 = (w3 * 100 + t3 * 10 + h3 + (th3 >= 5 ? 1 : 0)) / 100;
    const r3Str = `${r3.toFixed(2)} sec`;
    const c3 = uniqueTextChoices(r3Str, [
      `${((w3 * 100 + t3 * 10 + h3 + (th3 >= 5 ? 0 : 1)) / 100).toFixed(2)} sec`,
      `${w3}.${t3}0 sec`,
      `${w3}.${t3 + 1}0 sec`,
      `${(r3 + 0.02).toFixed(2)} sec`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Round ${val1} to the nearest tenth.`,
        visualModelText: `${w1}.[${t1}]${h1}  ->  neighbor is ${h1} (${h1 >= 5 ? '≥ 5, round up' : '≤ 4, keep'})`,
        ...c1,
        celebrationExplanation: `Nailed it! Since the hundredths digit is ${h1}, ${val1} rounds to ${r1Str}!`,
      },
      {
        label: 'Skill Practice',
        question: `Round ${val2} to the nearest hundredth.`,
        visualModelText: `${w2}.${t2}[${h2}]${th2}  ->  neighbor is ${th2} (${th2 >= 5 ? '≥ 5, round up' : '≤ 4, keep'})`,
        ...c2,
        celebrationExplanation: `Spot on! Because the thousandths digit is ${th2}, ${val2} rounds to ${r2Str}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} timed a model rocket launch at ${val3} seconds. What is that time rounded to the nearest hundredth of a second?`,
        visualModelText: `${w3}.${t3}[${h3}]${th3}  ->  peek right at ${th3}`,
        ...c3,
        celebrationExplanation: `Great timing! ${val3} rounded to the nearest hundredth is ${r3Str}!`,
      },
    ];
  },

  grade5_order_of_operations() {
    // 1. Visual Warm-Up: a + b × c
    const a1 = randInt(3, 12);
    const b1 = randInt(2, 7);
    const c1v = randInt(2, 8);
    const ans1 = a1 + b1 * c1v;
    const wrong1 = (a1 + b1) * c1v;
    const ch1 = uniqueTextChoices(String(ans1), [
      String(wrong1),
      String(ans1 + b1),
      String(Math.max(1, ans1 - c1v)),
      String(a1 + b1 + c1v),
    ]);

    // 2. Skill Practice: (a - b) × c + d
    const b2 = randInt(2, 6);
    const diff2 = randInt(3, 8);
    const a2 = b2 + diff2;
    const c2v = randInt(3, 7);
    const d2 = randInt(4, 15);
    const ans2 = diff2 * c2v + d2;
    const ch2 = uniqueTextChoices(String(ans2), [
      String(a2 - b2 * c2v + d2 > 0 ? a2 - b2 * c2v + d2 : ans2 + 6),
      String(diff2 * (c2v + d2)),
      String(ans2 - d2),
      String(ans2 + c2v),
    ]);

    // 3. Word Problem: (packs × perPack) - given
    const kid = pick(KID_NAMES);
    const packs = randInt(3, 6);
    const perPack = randInt(5, 9);
    const given = randInt(3, packs * perPack - 6);
    const ans3 = packs * perPack - given;
    const ch3 = uniqueNumChoices(ans3, { min: 1 });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Evaluate: ${a1} + ${b1} × ${c1v}`,
        visualModelText: `Multiply first: ${b1} × ${c1v} = ${b1 * c1v} -> ${a1} + ${b1 * c1v} = ?`,
        ...ch1,
        celebrationExplanation: `PEMDAS win! Multiply first (${b1} × ${c1v} = ${b1 * c1v}), then add ${a1} to get ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Evaluate: (${a2} − ${b2}) × ${c2v} + ${d2}`,
        visualModelText: `(${a2} − ${b2}) = ${diff2} -> ${diff2} × ${c2v} = ${diff2 * c2v} -> + ${d2}`,
        ...ch2,
        celebrationExplanation: `Spot on! (${a2} − ${b2}) = ${diff2}, times ${c2v} = ${diff2 * c2v}, plus ${d2} = ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} bought ${packs} packs of ${perPack} stickers, then gave ${given} stickers to friends. Evaluate (${packs} × ${perPack}) − ${given}.`,
        visualModelText: `(${packs} × ${perPack}) − ${given} = ${packs * perPack} − ${given} = ?`,
        ...ch3,
        celebrationExplanation: `Awesome! ${packs} × ${perPack} = ${packs * perPack} stickers, minus ${given} leaves ${ans3}!`,
      },
    ];
  },

  grade5_multi_digit_mult() {
    // 1. Visual Warm-Up: 2-digit × 2-digit (small)
    const a1 = randInt(14, 38);
    const b1 = randInt(12, 19);
    const ans1 = a1 * b1;
    const c1 = uniqueTextChoices(String(ans1), [
      String(ans1 + 10),
      String(ans1 - 10),
      String(ans1 + a1),
      String(Math.max(10, ans1 - b1)),
    ]);

    // 2. Skill Practice: 3-digit × 2-digit
    const a2 = randInt(112, 245);
    const b2 = randInt(13, 29);
    const ans2 = a2 * b2;
    const c2 = uniqueTextChoices(String(ans2), [
      String(ans2 + 100),
      String(ans2 - 100),
      String(ans2 + a2),
      String(ans2 + 10),
    ]);

    // 3. Word Problem: rows × seats
    const rows = randInt(18, 36);
    const seats = randInt(24, 45);
    const ans3 = rows * seats;
    const c3 = uniqueTextChoices(`${ans3} seats`, [
      `${ans3 + seats} seats`,
      `${ans3 - rows} seats`,
      `${ans3 + 100} seats`,
      `${ans3 - 20} seats`,
    ]);

    const tens1 = Math.floor(b1 / 10) * 10;
    const ones1 = b1 % 10;
    return [
      {
        label: 'Visual Warm-Up',
        question: `Multiply using partial products: ${a1} × ${b1} = ?`,
        visualModelText: `(${a1} × ${tens1}) + (${a1} × ${ones1}) = ${a1 * tens1} + ${a1 * ones1} = ?`,
        ...c1,
        celebrationExplanation: `Brilliant! ${a1 * tens1} + ${a1 * ones1} = ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Find the product: ${a2} × ${b2} = ?`,
        visualModelText: `  ${a2}\n×  ${b2}\n-----`,
        ...c2,
        celebrationExplanation: `Spot on! ${a2} × ${b2} = ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `A theater has ${rows} rows with ${seats} seats in each row. How many seats are in the theater?`,
        visualModelText: `${rows} rows × ${seats} seats/row = ?`,
        ...c3,
        celebrationExplanation: `Full house! ${rows} × ${seats} = ${ans3} seats!`,
      },
    ];
  },

  grade5_two_digit_division() {
    // 1. Visual Warm-Up: clean 2-digit divisor
    const d1 = pick([12, 14, 15, 16, 18]);
    const q1 = randInt(12, 28);
    const n1 = d1 * q1;
    const c1 = uniqueNumChoices(q1, { min: 2 });

    // 2. Skill Practice: larger 3-digit or 4-digit dividend
    const d2 = pick([15, 18, 21, 24, 25, 32]);
    const q2 = randInt(18, 42);
    const n2 = d2 * q2;
    const c2 = uniqueNumChoices(q2, { min: 5 });

    // 3. Word Problem: Packing books into boxes
    const d3 = pick([12, 16, 18, 24, 25]);
    const q3 = randInt(15, 34);
    const n3 = d3 * q3;
    const c3 = uniqueNumChoices(q3, { min: 2, suffix: ' boxes' });

    const q1Ten = Math.floor(q1 / 10) * 10;
    const rem1 = n1 - d1 * q1Ten;
    return [
      {
        label: 'Visual Warm-Up',
        question: `Divide: ${n1} ÷ ${d1} = ?`,
        visualModelText: `${d1} × ${q1Ten} = ${d1 * q1Ten} -> left: ${rem1} -> ${rem1} ÷ ${d1} = ?`,
        ...c1,
        celebrationExplanation: `Chunking champion! ${n1} ÷ ${d1} = ${q1} (Check: ${q1} × ${d1} = ${n1})!`,
      },
      {
        label: 'Skill Practice',
        question: `Find the quotient: ${n2} ÷ ${d2} = ?`,
        visualModelText: `${n2} ÷ ${d2} = ?`,
        ...c2,
        celebrationExplanation: `Spot on! ${n2} ÷ ${d2} = ${q2}!`,
      },
      {
        label: 'Word Problem',
        question: `A warehouse packs ${n3} science kits equally into boxes holding ${d3} kits each. How many boxes are filled?`,
        visualModelText: `${n3} kits ÷ ${d3} kits per box = ?`,
        ...c3,
        celebrationExplanation: `Packed cleanly! ${n3} ÷ ${d3} = ${q3} boxes!`,
      },
    ];
  },

  grade5_subtracting_decimals() {
    // 1. Visual Warm-Up: Same decimal places (hundredths)
    const a1 = randInt(550, 995);
    const b1 = randInt(115, a1 - 120);
    const diff1 = (a1 - b1) / 100;
    const c1 = uniqueNumChoices(diff1, { min: 0.1, step: 0.1, decimals: 2 });

    // 2. Skill Practice: Tenths minus hundredths (requires helper zero & regrouping)
    const a2Ten = randInt(52, 128);
    const a2Cents = a2Ten * 10;
    const b2Cents = randInt(125, a2Cents - 135);
    // Ensure hundredths digit of b2Cents is non-zero so helper zero matters
    const b2Clean = b2Cents % 10 === 0 ? b2Cents + 5 : b2Cents;
    const diff2 = (a2Cents - b2Clean) / 100;
    const c2 = uniqueNumChoices(diff2, { min: 0.1, step: 0.1, decimals: 2 });

    // 3. Word Problem: Making change from $10 or $20
    const kid = pick(KID_NAMES);
    const bill = pick([10, 20]);
    const costCents = randInt(235, bill * 100 - 165);
    const change = (bill * 100 - costCents) / 100;
    const c3 = uniqueNumChoices(change, { min: 0.25, step: 0.1, prefix: '$', decimals: 2 });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Subtract: ${(a1 / 100).toFixed(2)} − ${(b1 / 100).toFixed(2)} = ?`,
        visualModelText: `  ${(a1 / 100).toFixed(2)}\n− ${(b1 / 100).toFixed(2)}\n------`,
        ...c1,
        celebrationExplanation: `Spot on! ${(a1 / 100).toFixed(2)} − ${(b1 / 100).toFixed(2)} = ${diff1.toFixed(2)}!`,
      },
      {
        label: 'Skill Practice',
        question: `Subtract using a helper zero: ${(a2Ten / 10).toFixed(1)} − ${(b2Clean / 100).toFixed(2)} = ?`,
        visualModelText: `  ${(a2Cents / 100).toFixed(2)}\n− ${(b2Clean / 100).toFixed(2)}\n------`,
        ...c2,
        celebrationExplanation: `Awesome regrouping! ${(a2Cents / 100).toFixed(2)} − ${(b2Clean / 100).toFixed(2)} = ${diff2.toFixed(2)}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} paid with a $${bill}.00 bill for a board game costing $${(costCents / 100).toFixed(2)}. How much change should ${kid} get back?`,
        visualModelText: `  $${bill}.00\n− $${(costCents / 100).toFixed(2)}\n--------`,
        ...c3,
        celebrationExplanation: `Exact change! $${bill}.00 − $${(costCents / 100).toFixed(2)} = $${change.toFixed(2)}!`,
      },
    ];
  },

  grade5_multiplying_decimals() {
    // 1. Visual Warm-Up: 0.a × 0.b
    const a1 = randInt(2, 9);
    const b1 = randInt(2, 9);
    const prod1 = (a1 * b1) / 100;
    const ans1Str = trimDec(prod1, 2);
    const c1 = uniqueTextChoices(ans1Str, [
      trimDec(prod1 * 10, 2),
      trimDec(prod1 / 10, 3),
      trimDec(a1 * b1, 0),
      trimDec(prod1 + 0.1, 2),
    ]);

    // 2. Skill Practice: x.y × z.w
    const a2 = randInt(12, 48);
    const b2 = randInt(12, 35);
    const prod2 = (a2 * b2) / 100;
    const ans2Str = trimDec(prod2, 2);
    const c2 = uniqueTextChoices(ans2Str, [
      trimDec(prod2 * 10, 2),
      trimDec(prod2 / 10, 3),
      trimDec(prod2 + 0.5, 2),
      trimDec(Math.max(0.1, prod2 - 0.5), 2),
    ]);

    // 3. Word Problem: n bottles × liters
    const bottles = randInt(3, 8);
    const litersCents = pick([125, 150, 175, 225, 250, 140, 160]);
    const prod3 = (bottles * litersCents) / 100;
    const ans3Str = `${trimDec(prod3, 2)} L`;
    const c3 = uniqueTextChoices(ans3Str, [
      `${trimDec(prod3 * 10, 1)} L`,
      `${trimDec(prod3 + 0.5, 2)} L`,
      `${trimDec(Math.max(0.5, prod3 - 0.5), 2)} L`,
      `${trimDec(prod3 + 1, 2)} L`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Multiply: 0.${a1} × 0.${b1} = ?`,
        visualModelText: `${a1} × ${b1} = ${a1 * b1}  |  2 total decimal places -> ?`,
        ...c1,
        celebrationExplanation: `Spot on! ${a1} × ${b1} = ${a1 * b1}, and 2 decimal places makes ${ans1Str}!`,
      },
      {
        label: 'Skill Practice',
        question: `Find the product: ${(a2 / 10).toFixed(1)} × ${(b2 / 10).toFixed(1)} = ?`,
        visualModelText: `${a2} × ${b2} = ${a2 * b2}  |  1 + 1 = 2 decimal places`,
        ...c2,
        celebrationExplanation: `Decimal pro! ${a2} × ${b2} = ${a2 * b2}, with 2 decimal places -> ${ans2Str}!`,
      },
      {
        label: 'Word Problem',
        question: `Each jug holds ${(litersCents / 100).toFixed(2)} liters of cider. How many liters are in ${bottles} jugs?`,
        visualModelText: `${(litersCents / 100).toFixed(2)} × ${bottles} = ?`,
        ...c3,
        celebrationExplanation: `Refreshing math! ${(litersCents / 100).toFixed(2)} × ${bottles} = ${ans3Str}!`,
      },
    ];
  },

  grade5_dividing_decimals() {
    // 1. Visual Warm-Up: decimal ÷ whole
    const d1 = pick([2, 3, 4, 5, 6]);
    const q1Tenths = randInt(12, 48);
    const dividend1 = (d1 * q1Tenths) / 10;
    const ans1 = q1Tenths / 10;
    const ans1Str = trimDec(ans1, 1);
    const c1 = uniqueTextChoices(ans1Str, [
      trimDec(ans1 * 10, 0),
      trimDec(ans1 / 10, 2),
      trimDec(ans1 + 0.2, 1),
      trimDec(Math.max(0.2, ans1 - 0.2), 1),
    ]);

    // 2. Skill Practice: decimal ÷ 0.d (exact whole quotient)
    const d2Tenths = pick([2, 3, 4, 5, 6, 7, 8, 9]);
    const q2 = randInt(4, 15);
    const dividend2 = (d2Tenths * q2) / 10;
    const c2 = uniqueTextChoices(String(q2), [
      trimDec(q2 / 10, 1),
      String(q2 * 10),
      String(q2 + 1),
      String(Math.max(1, q2 - 1)),
    ]);

    // 3. Word Problem: Cutting ribbon into 0.d-meter strips
    const d3Tenths = pick([3, 4, 5, 6, 8, 9]);
    const q3 = randInt(6, 14);
    const totalLen = (d3Tenths * q3) / 10;
    const c3 = uniqueTextChoices(`${q3} pieces`, [
      `${q3 + 2} pieces`,
      `${Math.max(2, q3 - 2)} pieces`,
      `${q3 * 10} pieces`,
      `${trimDec(q3 / 10, 1)} pieces`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Divide: ${dividend1.toFixed(1)} ÷ ${d1} = ?`,
        visualModelText: `Float decimal straight up: ${dividend1.toFixed(1)} ÷ ${d1} = ?`,
        ...c1,
        celebrationExplanation: `Clean division! ${dividend1.toFixed(1)} ÷ ${d1} = ${ans1Str}!`,
      },
      {
        label: 'Skill Practice',
        question: `Divide by a decimal: ${dividend2.toFixed(1)} ÷ 0.${d2Tenths} = ?`,
        visualModelText: `Multiply both by 10:  ${Math.round(dividend2 * 10)} ÷ ${d2Tenths} = ?`,
        ...c2,
        celebrationExplanation: `Spot on! Scaling both by ×10 turns it into ${Math.round(dividend2 * 10)} ÷ ${d2Tenths} = ${q2}!`,
      },
      {
        label: 'Word Problem',
        question: `A ${totalLen.toFixed(1)}-meter rope is cut into equal pieces that are 0.${d3Tenths} meters long. How many pieces are cut?`,
        visualModelText: `${totalLen.toFixed(1)} ÷ 0.${d3Tenths}  ->  ${Math.round(totalLen * 10)} ÷ ${d3Tenths} = ?`,
        ...c3,
        celebrationExplanation: `Exact cut! ${Math.round(totalLen * 10)} ÷ ${d3Tenths} = ${q3} equal pieces!`,
      },
    ];
  },

  grade5_subtract_unlike_fractions() {
    const pairs = [
      [5, 6, 1, 3],
      [7, 8, 1, 4],
      [5, 8, 1, 4],
      [3, 4, 1, 6],
      [4, 5, 3, 10],
      [7, 10, 1, 5],
      [5, 6, 1, 4],
      [3, 4, 2, 5],
      [5, 6, 1, 2],
      [7, 8, 1, 2],
      [2, 3, 1, 4],
      [4, 5, 1, 2],
    ];
    const [p1, p2, p3] = shuffle(pairs).slice(0, 3);
    const solve = ([n1, d1, n2, d2]) => {
      const cd = lcm(d1, d2);
      const rn1 = n1 * (cd / d1);
      const rn2 = n2 * (cd / d2);
      const diffN = rn1 - rn2;
      return { cd, rn1, rn2, diffN };
    };

    const s1 = solve(p1);
    const c1 = uniqueFracTextChoices(s1.diffN, s1.cd, [
      [Math.abs(p1[0] - p1[2]) || 1, Math.abs(p1[1] - p1[3]) || 2],
      [s1.rn1 + s1.rn2, s1.cd],
      [s1.diffN + 1, s1.cd],
    ]);

    const s2 = solve(p2);
    const c2 = uniqueFracTextChoices(s2.diffN, s2.cd, [
      [s2.diffN + 2, s2.cd],
      [Math.max(1, s2.diffN - 1), s2.cd],
      [s2.rn1 + s2.rn2, s2.cd],
    ]);

    const kid = pick(KID_NAMES);
    const s3 = solve(p3);
    const c3 = uniqueFracTextChoices(
      s3.diffN,
      s3.cd,
      [
        [s3.diffN + 1, s3.cd],
        [Math.max(1, s3.diffN - 1), s3.cd],
        [s3.diffN + 2, s3.cd],
      ],
      { suffix: ' L' }
    );

    return [
      {
        label: 'Visual Warm-Up',
        question: `Subtract and simplify: ${p1[0]}/${p1[1]} − ${p1[2]}/${p1[3]} = ?`,
        visualModelText: `Common denominator ${s1.cd}:  ${s1.rn1}/${s1.cd} − ${s1.rn2}/${s1.cd} = ?`,
        ...c1,
        celebrationExplanation: `Spot on! ${s1.rn1}/${s1.cd} − ${s1.rn2}/${s1.cd} = ${s1.diffN}/${s1.cd} = ${formatFrac(s1.diffN, s1.cd)}!`,
      },
      {
        label: 'Skill Practice',
        question: `Find the difference in lowest terms: ${p2[0]}/${p2[1]} − ${p2[2]}/${p2[3]} = ?`,
        visualModelText: `${s2.rn1}/${s2.cd} − ${s2.rn2}/${s2.cd} = ?`,
        ...c2,
        celebrationExplanation: `Fraction pro! ${s2.rn1}/${s2.cd} − ${s2.rn2}/${s2.cd} = ${formatFrac(s2.diffN, s2.cd)}!`,
      },
      {
        label: 'Word Problem',
        question: `A pitcher held ${p3[0]}/${p3[1]} liter of lemonade. ${kid} poured ${p3[2]}/${p3[3]} liter into a cup. How much lemonade remains?`,
        visualModelText: `${p3[0]}/${p3[1]} − ${p3[2]}/${p3[3]}  ->  ${s3.rn1}/${s3.cd} − ${s3.rn2}/${s3.cd}`,
        ...c3,
        celebrationExplanation: `Awesome! ${s3.rn1}/${s3.cd} − ${s3.rn2}/${s3.cd} = ${formatFrac(s3.diffN, s3.cd)} L left!`,
      },
    ];
  },

  grade5_mixed_numbers_add_sub() {
    // 1. Visual Warm-Up: Add mixed numbers with regrouping (same denominator)
    const d1 = pick([4, 6, 8]);
    const w1a = randInt(1, 4);
    const w1b = randInt(1, 3);
    const n1a = randInt(Math.floor(d1 / 2) + 1, d1 - 1);
    const n1b = randInt(Math.floor(d1 / 2), d1 - 1);
    const tot1 = (w1a + w1b) * d1 + n1a + n1b;
    const c1 = uniqueFracTextChoices(
      tot1,
      d1,
      [
        [tot1 - d1, d1],
        [tot1 + 1, d1],
        [tot1 - 1, d1],
      ],
      { mixed: true }
    );

    // 2. Skill Practice: Subtract mixed numbers with borrowing
    const d2 = pick([3, 4, 5, 6]);
    const w2a = randInt(4, 8);
    const w2b = randInt(1, w2a - 2);
    const n2a = randInt(1, Math.floor(d2 / 2));
    const n2b = randInt(n2a + 1, d2 - 1);
    const tot2 = (w2a * d2 + n2a) - (w2b * d2 + n2b);
    const c2 = uniqueFracTextChoices(
      tot2,
      d2,
      [
        [tot2 + d2, d2],
        [tot2 - 1, d2],
        [tot2 + 1, d2],
      ],
      { mixed: true }
    );

    // 3. Word Problem: Unlike denominator mixed subtraction with regrouping
    const kid = pick(KID_NAMES);
    const w3a = randInt(4, 7);
    const w3b = randInt(1, w3a - 2);
    // w3a 1/4 - w3b 1/2 -> (w3a*4 + 1) - (w3b*4 + 2)
    const tot3 = (w3a * 4 + 1) - (w3b * 4 + 2);
    const c3 = uniqueFracTextChoices(
      tot3,
      4,
      [
        [tot3 + 4, 4],
        [tot3 - 2, 4],
        [tot3 + 2, 4],
      ],
      { mixed: true, suffix: ' yd' }
    );

    return [
      {
        label: 'Visual Warm-Up',
        question: `Add and regroup: ${w1a} ${n1a}/${d1} + ${w1b} ${n1b}/${d1} = ?`,
        visualModelText: `(${w1a} + ${w1b}) + (${n1a}/${d1} + ${n1b}/${d1}) = ${w1a + w1b} + ${n1a + n1b}/${d1}`,
        ...c1,
        celebrationExplanation: `Super regrouping! Trading ${d1}/${d1} for 1 whole gives ${formatMixed(tot1, d1)}!`,
      },
      {
        label: 'Skill Practice',
        question: `Subtract with regrouping: ${w2a} ${n2a}/${d2} − ${w2b} ${n2b}/${d2} = ?`,
        visualModelText: `Borrow 1 whole: ${w2a - 1} ${n2a + d2}/${d2} − ${w2b} ${n2b}/${d2} = ?`,
        ...c2,
        celebrationExplanation: `Nailed it! ${w2a - 1} ${n2a + d2}/${d2} − ${w2b} ${n2b}/${d2} = ${formatMixed(tot2, d2)}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} had ${w3a} 1/4 yards of ribbon and used ${w3b} 1/2 yards for a craft project. How many yards remain?`,
        visualModelText: `${w3a} 1/4 − ${w3b} 2/4  ->  ${w3a - 1} 5/4 − ${w3b} 2/4 = ?`,
        ...c3,
        celebrationExplanation: `Awesome! ${w3a - 1} 5/4 − ${w3b} 2/4 = ${formatMixed(tot3, 4)} yd!`,
      },
    ];
  },

  grade5_fractions_as_division() {
    // 1. Visual Warm-Up: a < b fair share -> a/b
    const pairs = [
      [3, 4],
      [5, 6],
      [2, 5],
      [3, 8],
      [4, 7],
      [5, 8],
      [3, 5],
    ];
    const [a1, b1] = pick(pairs);
    const c1 = uniqueFracTextChoices(a1, b1, [
      [b1, a1],
      [1, b1],
      [1, a1],
    ]);

    // 2. Skill Practice: Express improper a ÷ b as mixed number
    const b2 = pick([3, 4, 5, 6]);
    const whole2 = randInt(2, 4);
    const rem2 = pick(
      Array.from({ length: b2 - 1 }, (_, i) => i + 1).filter((r) => gcd(r, b2) === 1)
    );
    const a2 = whole2 * b2 + rem2;
    const c2 = uniqueFracTextChoices(
      a2,
      b2,
      [
        [(whole2 - 1) * b2 + rem2, b2],
        [(whole2 + 1) * b2 + rem2, b2],
        [whole2 * b2 + (b2 - rem2), b2],
      ],
      { mixed: true }
    );

    // 3. Word Problem: Batter / clay shared equally
    const kid = pick(KID_NAMES);
    const b3 = pick([4, 5, 6, 8]);
    const whole3 = randInt(1, 3);
    const rem3 = pick(
      Array.from({ length: b3 - 1 }, (_, i) => i + 1).filter((r) => gcd(r, b3) === 1)
    );
    const a3 = whole3 * b3 + rem3;
    const c3 = uniqueFracTextChoices(
      a3,
      b3,
      [
        [b3, a3],
        [(whole3 + 1) * b3 + rem3, b3],
        [whole3 * b3 + (b3 - rem3), b3],
      ],
      { mixed: true, suffix: ' cups' }
    );

    return [
      {
        label: 'Visual Warm-Up',
        question: `${a1} sandwiches are shared equally among ${b1} friends. What fraction of a sandwich does each friend receive?`,
        visualModelText: `${a1} sandwiches ÷ ${b1} friends = ?`,
        ...c1,
        celebrationExplanation: `Fair share pro! ${a1} ÷ ${b1} = ${a1}/${b1} of a sandwich each!`,
      },
      {
        label: 'Skill Practice',
        question: `Write ${a2} ÷ ${b2} as a mixed number in simplest form.`,
        visualModelText: `${a2} ÷ ${b2} = ${a2}/${b2} -> how many wholes and remainder?`,
        ...c2,
        celebrationExplanation: `Spot on! ${a2}/${b2} = ${whole2} ${rem2}/${b2}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} pours ${a3} cups of soup equally into ${b3} bowls. How many cups of soup go into each bowl?`,
        visualModelText: `${a3} cups ÷ ${b3} bowls = ${a3}/${b3} = ?`,
        ...c3,
        celebrationExplanation: `Soup-er math! ${a3} ÷ ${b3} = ${formatMixed(a3, b3)} cups per bowl!`,
      },
    ];
  },

  grade5_multiplying_mixed_numbers() {
    // 1. Visual Warm-Up: Fraction scaling conceptual check
    const base1 = randInt(5, 14);
    const isGreater = pick([true, false]);
    const fracStr = isGreater ? pick(['5/4', '4/3', '7/5', '3/2']) : pick(['3/4', '2/3', '3/5', '5/6']);
    const ans1 = isGreater ? `Greater than ${base1}` : `Less than ${base1}`;
    const c1 = uniqueTextChoices(ans1, [
      `Greater than ${base1}`,
      `Less than ${base1}`,
      `Equal to ${base1}`,
      'Equal to 1',
    ]);

    // 2. Skill Practice: mixed × mixed
    const opts = [
      [1, 1, 2, 2, 1, 2],
      [1, 1, 2, 1, 1, 3],
      [2, 1, 2, 1, 1, 4],
      [1, 2, 3, 1, 1, 2],
      [2, 1, 3, 1, 1, 2],
      [1, 3, 4, 1, 1, 3],
    ];
    const [w1, n1, d1, w2, n2, d2] = pick(opts);
    const imp1 = w1 * d1 + n1;
    const imp2 = w2 * d2 + n2;
    const prodN = imp1 * imp2;
    const prodD = d1 * d2;
    const c2 = uniqueFracTextChoices(
      prodN,
      prodD,
      [
        [w1 * w2 * prodD + n1 * n2, prodD],
        [prodN + prodD, prodD],
        [Math.max(1, prodN - prodD), prodD],
      ],
      { mixed: true }
    );

    // 3. Word Problem: Garden area with mixed dimensions
    const gardens = [
      [2, 1, 2, 1, 1, 3],
      [2, 1, 2, 1, 1, 2],
      [3, 1, 2, 1, 1, 4],
      [2, 1, 4, 1, 1, 3],
      [1, 1, 2, 2, 1, 3],
    ];
    const [gw1, gn1, gd1, gw2, gn2, gd2] = pick(gardens);
    const gImp1 = gw1 * gd1 + gn1;
    const gImp2 = gw2 * gd2 + gn2;
    const gN = gImp1 * gImp2;
    const gD = gd1 * gd2;
    const c3 = uniqueFracTextChoices(
      gN,
      gD,
      [
        [gw1 * gw2 * gD + gn1 * gn2, gD],
        [gN + gD, gD],
        [Math.max(1, gN - gD), gD],
      ],
      { mixed: true, suffix: ' sq m' }
    );

    return [
      {
        label: 'Visual Warm-Up',
        question: `Without multiplying, is ${base1} × (${fracStr}) greater than ${base1}, less than ${base1}, or equal to ${base1}?`,
        visualModelText: `Compare factor ${fracStr} to 1: ${fracStr} ${isGreater ? '> 1' : '< 1'}`,
        ...c1,
        celebrationExplanation: `Scaling pro! Since ${fracStr} is ${isGreater ? 'greater' : 'less'} than 1, the product is ${ans1.toLowerCase()}!`,
      },
      {
        label: 'Skill Practice',
        question: `Multiply: ${w1} ${n1}/${d1} × ${w2} ${n2}/${d2} = ?`,
        visualModelText: `${imp1}/${d1} × ${imp2}/${d2} = ${prodN}/${prodD} = ?`,
        ...c2,
        celebrationExplanation: `Spot on! ${imp1}/${d1} × ${imp2}/${d2} = ${prodN}/${prodD} = ${formatMixed(prodN, prodD)}!`,
      },
      {
        label: 'Word Problem',
        question: `A rectangular flower bed is ${gw1} ${gn1}/${gd1} meters long and ${gw2} ${gn2}/${gd2} meters wide. What is its area?`,
        visualModelText: `${gImp1}/${gd1} × ${gImp2}/${gd2} = ${gN}/${gD} = ?`,
        ...c3,
        celebrationExplanation: `Garden genius! ${gImp1}/${gd1} × ${gImp2}/${gd2} = ${formatMixed(gN, gD)} sq m!`,
      },
    ];
  },

  grade5_dividing_unit_fractions() {
    // 1. Visual Warm-Up: Whole ÷ (1/d)
    const w1 = randInt(2, 7);
    const d1 = pick([3, 4, 5, 6, 8]);
    const ans1 = w1 * d1;
    const c1 = uniqueTextChoices(String(ans1), [
      `1/${ans1}`,
      `${w1}/${d1}`,
      String(w1 + d1),
      String(ans1 + d1),
    ]);

    // 2. Skill Practice: (1/d) ÷ Whole
    const d2 = pick([2, 3, 4, 5, 6]);
    const w2 = randInt(2, 6);
    const den2 = d2 * w2;
    const c2 = uniqueTextChoices(`1/${den2}`, [
      String(den2),
      `${w2}/${d2}`,
      `1/${d2 + w2}`,
      `1/${den2 + d2}`,
    ]);

    // 3. Word Problem: Sharing 1/d pan among w friends
    const kid = pick(KID_NAMES);
    const d3 = pick([2, 3, 4, 5]);
    const w3 = randInt(3, 6);
    const den3 = d3 * w3;
    const c3 = uniqueTextChoices(`1/${den3}`, [
      String(den3),
      `1/${d3 + w3}`,
      `${w3}/${d3}`,
      `1/${den3 + w3}`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `How many 1/${d1}-sized pieces fit inside ${w1} whole bars? (${w1} ÷ 1/${d1})`,
        visualModelText: `${w1} bars × ${d1} pieces per bar = ?`,
        ...c1,
        celebrationExplanation: `Spot on! Each bar holds ${d1} pieces, so ${w1} ÷ 1/${d1} = ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Compute: 1/${d2} ÷ ${w2} = ?`,
        visualModelText: `Split 1/${d2} into ${w2} equal shares -> 1/(${d2} × ${w2})`,
        ...c2,
        celebrationExplanation: `Awesome! Splitting 1/${d2} equally ${w2} ways gives 1/${den2}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} has 1/${d3} of a pizza left and shares it equally among ${w3} friends. What fraction of the whole pizza does each friend get?`,
        visualModelText: `1/${d3} ÷ ${w3} = ?`,
        ...c3,
        celebrationExplanation: `Fair share! 1/${d3} ÷ ${w3} = 1/${den3} of the whole pizza!`,
      },
    ];
  },

  grade5_coordinate_plane_q1() {
    // 1. Visual Warm-Up: Origin -> right x, up y
    const x1 = randInt(1, 9);
    let y1 = randInt(1, 9);
    if (y1 === x1) y1 = (y1 % 9) + 1;
    const c1 = uniqueTextChoices(`(${x1}, ${y1})`, [
      `(${y1}, ${x1})`,
      `(0, ${x1 + y1})`,
      `(${x1}, 0)`,
      `(${x1 + 1}, ${y1})`,
    ]);

    // 2. Skill Practice: Distance along vertical or horizontal segment
    const horiz = pick([true, false]);
    const fixed = randInt(1, 8);
    const a2 = randInt(1, 4);
    const dist2 = randInt(3, 8);
    const b2 = a2 + dist2;
    const ptA = horiz ? `(${a2}, ${fixed})` : `(${fixed}, ${a2})`;
    const ptB = horiz ? `(${b2}, ${fixed})` : `(${fixed}, ${b2})`;
    const c2 = uniqueNumChoices(dist2, { min: 1, suffix: ' units' });

    // 3. Word Problem: Moving east (+x) and north (+y)
    const kid = pick(KID_NAMES);
    const sx = randInt(1, 5);
    const sy = randInt(1, 5);
    const dx = randInt(2, 6);
    const dy = randInt(2, 6);
    const ex = sx + dx;
    const ey = sy + dy;
    const c3 = uniqueTextChoices(`(${ex}, ${ey})`, [
      `(${ey}, ${ex})`,
      `(${sx + dy}, ${sy + dx})`,
      `(${dx}, ${dy})`,
      `(${ex + 1}, ${ey - 1})`,
      `(${ex - 1}, ${ey + 1})`,
      `(${ex + 2}, ${ey})`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Starting at the origin (0, 0), you move ${x1} units right and ${y1} units up. What ordered pair is your point?`,
        visualModelText: `x = ${x1} (across)  |  y = ${y1} (up)  ->  (x, y)`,
        ...c1,
        celebrationExplanation: `Map master! Always write x first, then y: (${x1}, ${y1})!`,
      },
      {
        label: 'Skill Practice',
        question: `How many units apart are Point A at ${ptA} and Point B at ${ptB}?`,
        visualModelText: `Subtract changing coordinates: ${b2} − ${a2} = ?`,
        ...c2,
        celebrationExplanation: `Spot on! ${b2} − ${a2} = ${dist2} units apart!`,
      },
      {
        label: 'Word Problem',
        question: `On a park grid, ${kid} starts at (${sx}, ${sy}), walks ${dx} units east (+x), and then ${dy} units north (+y). Where does ${kid} end up?`,
        visualModelText: `(${sx} + ${dx}, ${sy} + ${dy}) = (?, ?)`,
        ...c3,
        celebrationExplanation: `Great navigation! (${sx} + ${dx}, ${sy} + ${dy}) = (${ex}, ${ey})!`,
      },
    ];
  },

  grade5_classifying_2d_shapes() {
    // 1. Visual Warm-Up: Triangle by sides
    const triCases = [
      { sides: [6, 6, 6], ans: 'Equilateral', desc: 'all 3 sides are equal' },
      { sides: [5, 5, 8], ans: 'Isosceles', desc: '2 sides are equal' },
      { sides: [4, 7, 9], ans: 'Scalene', desc: 'all 3 sides have different lengths' },
      { sides: [7, 7, 7], ans: 'Equilateral', desc: 'all 3 sides are equal' },
      { sides: [6, 9, 6], ans: 'Isosceles', desc: '2 sides are equal' },
      { sides: [5, 8, 10], ans: 'Scalene', desc: 'no two sides are equal' },
    ];
    const t = pick(triCases);
    const c1 = uniqueTextChoices(t.ans, ['Equilateral', 'Isosceles', 'Scalene', 'Right']);

    // 2. Skill Practice: Quadrilateral hierarchy true statement
    const hierCases = [
      {
        correct: 'Every square is also a rectangle',
        distractors: [
          'Every rectangle is also a square',
          'Every parallelogram has 4 right angles',
          'Every trapezoid has 4 equal sides',
        ],
        explain: 'A square has 4 right angles and opposite parallel sides, so every square is a rectangle!',
      },
      {
        correct: 'Every square is also a rhombus',
        distractors: [
          'Every rhombus is also a square',
          'Every quadrilateral has 4 right angles',
          'Every rectangle has 4 equal sides',
        ],
        explain: 'A rhombus needs 4 equal sides, and every square has 4 equal sides!',
      },
      {
        correct: 'Every rectangle is also a parallelogram',
        distractors: [
          'Every parallelogram is also a rectangle',
          'Every trapezoid is a square',
          'Every rhombus has 4 right angles',
        ],
        explain: 'Opposite sides of every rectangle are parallel, so every rectangle is a parallelogram!',
      },
    ];
    const h = pick(hierCases);
    const c2 = uniqueTextChoices(h.correct, h.distractors);

    // 3. Word Problem: Most specific quadrilateral name
    const kid = pick(KID_NAMES);
    const quadCases = [
      {
        clue: 'two pairs of parallel sides, 4 equal sides, and NO right angles',
        ans: 'Rhombus',
        explain: '4 equal sides with no right angles specifically defines a rhombus!',
      },
      {
        clue: '4 right angles, opposite sides equal, and two sides longer than the other two',
        ans: 'Rectangle',
        explain: '4 right angles with unequal adjacent sides defines a rectangle!',
      },
      {
        clue: '4 equal sides AND 4 right angles',
        ans: 'Square',
        explain: '4 equal sides AND 4 right angles defines a square!',
      },
      {
        clue: 'exactly one pair of parallel sides',
        ans: 'Trapezoid',
        explain: 'A quadrilateral with exactly one pair of parallel sides is a trapezoid!',
      },
    ];
    const q = pick(quadCases);
    const c3 = uniqueTextChoices(q.ans, ['Square', 'Rectangle', 'Rhombus', 'Trapezoid']);

    return [
      {
        label: 'Visual Warm-Up',
        question: `A triangle has side lengths ${t.sides[0]} cm, ${t.sides[1]} cm, and ${t.sides[2]} cm. How is it classified by its sides?`,
        visualModelText: `Sides: ${t.sides.join(' cm, ')} cm`,
        ...c1,
        celebrationExplanation: `Spot on! Because ${t.desc}, it is an ${t.ans} triangle!`,
      },
      {
        label: 'Skill Practice',
        question: 'Which statement about quadrilaterals is ALWAYS true?',
        visualModelText: 'Check the quadrilateral family tree!',
        ...c2,
        celebrationExplanation: `Geometry ace! ${h.explain}`,
      },
      {
        label: 'Word Problem',
        question: `${kid} designs a tile with ${q.clue}. What is the most specific name for this 4-sided shape?`,
        visualModelText: `Properties: ${q.clue}`,
        ...c3,
        celebrationExplanation: `Sharp eye! ${q.explain}`,
      },
    ];
  },

  grade5_unit_conversions_line_plots() {
    // 1. Visual Warm-Up: Metric conversion (m -> cm or km -> m)
    const metricChoice = pick([
      { from: 'meters', to: 'cm', factor: 100, val: randInt(15, 65) / 10 },
      { from: 'kilometers', to: 'm', factor: 1000, val: randInt(12, 48) / 10 },
      { from: 'kilograms', to: 'g', factor: 1000, val: randInt(15, 55) / 10 },
    ]);
    const ans1 = Math.round(metricChoice.val * metricChoice.factor);
    const c1 = uniqueTextChoices(`${ans1} ${metricChoice.to}`, [
      `${ans1 / 10} ${metricChoice.to}`,
      `${ans1 * 10} ${metricChoice.to}`,
      `${ans1 / 100} ${metricChoice.to}`,
      `${ans1 + metricChoice.factor} ${metricChoice.to}`,
    ]);

    // 2. Skill Practice: Customary Small -> Big (inches -> feet or quarts -> gallons)
    const custChoice = pick([
      { small: 'inches', big: 'ft', factor: 12, q: randInt(3, 9) },
      { small: 'feet', big: 'yd', factor: 3, q: randInt(4, 12) },
      { small: 'quarts', big: 'gal', factor: 4, q: randInt(3, 10) },
    ]);
    const totalSmall = custChoice.q * custChoice.factor;
    const c2 = uniqueNumChoices(custChoice.q, { min: 1, suffix: ` ${custChoice.big}` });

    // 3. Word Problem: Line plot sum with quarters & halves
    const qMarks = pick([2, 4, 6]); // quarters -> qMarks/4
    const hMarks = pick([3, 5, 7]); // halves -> hMarks/2
    const totalQuarters = qMarks + hMarks * 2;
    const c3 = uniqueFracTextChoices(
      totalQuarters,
      4,
      [
        [totalQuarters + 2, 4],
        [Math.max(1, totalQuarters - 2), 4],
        [totalQuarters + 4, 4],
      ],
      { mixed: true, suffix: ' inches' }
    );

    return [
      {
        label: 'Visual Warm-Up',
        question: `Convert ${metricChoice.val} ${metricChoice.from} into ${metricChoice.to}. (1 = ${metricChoice.factor} ${metricChoice.to})`,
        visualModelText: `Big -> Small (×): ${metricChoice.val} × ${metricChoice.factor} = ?`,
        ...c1,
        celebrationExplanation: `Metric pro! ${metricChoice.val} × ${metricChoice.factor} = ${ans1} ${metricChoice.to}!`,
      },
      {
        label: 'Skill Practice',
        question: `Convert ${totalSmall} ${custChoice.small} into ${custChoice.big}. (${custChoice.factor} ${custChoice.small} = 1 ${custChoice.big})`,
        visualModelText: `Small -> Big (÷): ${totalSmall} ÷ ${custChoice.factor} = ?`,
        ...c2,
        celebrationExplanation: `Spot on! ${totalSmall} ÷ ${custChoice.factor} = ${custChoice.q} ${custChoice.big}!`,
      },
      {
        label: 'Word Problem',
        question: `A science line plot shows leaf widths: ${qMarks} leaves measured 1/4 inch and ${hMarks} leaves measured 1/2 inch. What is the TOTAL width of all ${qMarks + hMarks} leaves?`,
        visualModelText: `(${qMarks} × 1/4) + (${hMarks} × 1/2) = ${qMarks}/4 + ${hMarks * 2}/4 = ?`,
        ...c3,
        celebrationExplanation: `Line-plot legend! ${qMarks}/4 + ${hMarks * 2}/4 = ${totalQuarters}/4 = ${formatMixed(totalQuarters, 4)} inches!`,
      },
    ];
  },
};
