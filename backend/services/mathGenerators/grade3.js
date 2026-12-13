/**
 * Grade 3 Extra Common Core Math Problem Generators (16 generators)
 */
import {
  KID_NAMES,
  ITEMS,
  randInt,
  pick,
  shuffle,
  uniqueNumChoices,
  uniqueTextChoices,
  uniqueFractionChoices,
} from './helpers.js';

function roundTo(n, unit) {
  return Math.round(n / unit) * unit;
}

function fmtTime(totalMin) {
  const normalized = ((totalMin % (12 * 60)) + 12 * 60) % (12 * 60);
  const h = Math.floor(normalized / 60) || 12;
  const m = normalized % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

export const GRADE_3_GENERATORS = {
  grade3_rounding_10_100() {
    // 1. Visual Warm-Up: Round 2-digit number to nearest 10
    const n1 = randInt(12, 88);
    const num1 = n1 % 10 === 0 ? n1 + randInt(1, 9) : n1;
    const low10 = Math.floor(num1 / 10) * 10;
    const ans1 = roundTo(num1, 10);
    const c1 = uniqueTextChoices(String(ans1), [
      String(low10),
      String(low10 + 10),
      String(low10 + 5),
      String(low10 + 20),
      String(Math.max(10, low10 - 10)),
    ]);

    // 2. Skill Practice: Round 3-digit number to nearest 100
    let num2 = randInt(115, 885);
    if (num2 % 100 === 0) num2 += randInt(12, 88);
    const low100 = Math.floor(num2 / 100) * 100;
    const ans2 = roundTo(num2, 100);
    const c2 = uniqueTextChoices(String(ans2), [
      String(low100),
      String(low100 + 100),
      String(roundTo(num2, 10)),
      String(low100 + 50),
      String(Math.max(100, low100 - 100)),
    ]);

    // 3. Word Problem: Round 3-digit count to nearest 10 or 100
    const name = pick(KID_NAMES);
    const item = pick(ITEMS);
    const toHundred = randInt(0, 1) === 1;
    let num3 = randInt(124, 876);
    if (num3 % 10 === 0) num3 += randInt(1, 9);
    const unit3 = toHundred ? 100 : 10;
    const ans3 = roundTo(num3, unit3);
    const low3 = Math.floor(num3 / unit3) * unit3;
    const c3 = uniqueTextChoices(String(ans3), [
      String(low3),
      String(low3 + unit3),
      String(toHundred ? roundTo(num3, 10) : roundTo(num3, 100)),
      String(low3 + 2 * unit3),
      String(Math.max(unit3, low3 - unit3)),
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Round ${num1} to the nearest 10.`,
        visualModelText: `${low10} ---- ${low10 + 5} ---- ${low10 + 10}  (Where is ${num1}?)`,
        ...c1,
        celebrationExplanation: `Spot on! The ones digit of ${num1} is ${num1 % 10}, so ${num1} rounds to ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Round ${num2} to the nearest 100.`,
        visualModelText: `${low100} ---- ${low100 + 50} ---- ${low100 + 100}  (Where is ${num2}?)`,
        ...c2,
        celebrationExplanation: `Awesome! ${num2} is ${num2 >= low100 + 50 ? 'at or past' : 'below'} ${low100 + 50}, so it rounds to ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} collected ${num3} ${item.plural} for a class display. About how many ${item.plural} did ${name} collect, rounded to the nearest ${unit3}?`,
        visualModelText: `Round ${num3} to the nearest ${unit3} (${low3} or ${low3 + unit3})`,
        ...c3,
        celebrationExplanation: `Great rounding! ${num3} rounds to ${ans3} ${item.plural}!`,
      },
    ];
  },

  grade3_add_within_1000() {
    // 1. Visual Warm-Up: 3-digit addition without regrouping
    const h1 = randInt(1, 4), h2 = randInt(1, 9 - h1);
    const t1 = randInt(1, 4), t2 = randInt(1, 9 - t1);
    const o1 = randInt(1, 4), o2 = randInt(1, 9 - o1);
    const a1 = h1 * 100 + t1 * 10 + o1;
    const b1 = h2 * 100 + t2 * 10 + o2;
    const sum1 = a1 + b1;
    const c1 = uniqueTextChoices(String(sum1), [
      String(sum1 + 10),
      String(sum1 - 10),
      String(sum1 + 100),
      String(sum1 + 1),
    ]);

    // 2. Skill Practice: 3-digit addition WITH regrouping in ones (sum < 1000)
    const a2 = randInt(146, 569);
    const onesA = a2 % 10;
    const minOnesB = Math.max(1, 10 - onesA);
    const b2Base = randInt(12, Math.floor((980 - a2) / 10));
    const b2 = b2Base * 10 + randInt(minOnesB, 9);
    const sum2 = a2 + b2;
    const c2 = uniqueTextChoices(String(sum2), [
      String(sum2 - 10),
      String(sum2 + 10),
      String(sum2 - 100),
      String(sum2 + 100),
    ]);

    // 3. Word Problem: 3-digit sum within 1,000
    const name = pick(KID_NAMES);
    const item = pick(ITEMS);
    const a3 = randInt(155, 485);
    const b3 = randInt(145, 995 - a3);
    const sum3 = a3 + b3;
    const c3 = uniqueTextChoices(String(sum3), [
      String(sum3 - 10),
      String(sum3 + 10),
      String(sum3 - 100),
      String(sum3 + 100),
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Add the numbers: ${a1} + ${b1} = ?`,
        visualModelText: `  ${a1}\n+ ${b1}\n-----`,
        ...c1,
        celebrationExplanation: `Spot on! ${a1} + ${b1} = ${sum1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Solve with regrouping: ${a2} + ${b2} = ?`,
        visualModelText: `  ${a2}\n+ ${b2}\n-----  (Regroup carefully!)`,
        ...c2,
        celebrationExplanation: `Brilliant carrying! ${a2} + ${b2} = ${sum2}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} counted ${a3} ${item.plural} in the morning and ${b3} ${item.plural} in the afternoon. How many ${item.plural} did ${name} count altogether?`,
        visualModelText: `${a3} + ${b3} = ?`,
        ...c3,
        celebrationExplanation: `Super sum! ${a3} + ${b3} = ${sum3} ${item.plural}!`,
      },
    ];
  },

  grade3_sub_within_1000() {
    // 1. Visual Warm-Up: 3-digit subtraction without borrowing
    const h1 = randInt(4, 9), h2 = randInt(1, h1 - 1);
    const t1 = randInt(4, 9), t2 = randInt(1, t1 - 1);
    const o1 = randInt(4, 9), o2 = randInt(1, o1 - 1);
    const a1 = h1 * 100 + t1 * 10 + o1;
    const b1 = h2 * 100 + t2 * 10 + o2;
    const d1 = a1 - b1;
    const c1 = uniqueTextChoices(String(d1), [
      String(d1 + 10),
      String(d1 - 10),
      String(d1 + 100),
      String(d1 + 2),
    ]);

    // 2. Skill Practice: 3-digit subtraction WITH borrowing
    const hA = randInt(5, 9), tA = randInt(1, 5), oA = randInt(1, 4);
    const hB = randInt(1, hA - 2), tB = randInt(tA + 1, 8), oB = randInt(oA + 2, 9);
    const a2 = hA * 100 + tA * 10 + oA;
    const b2 = hB * 100 + tB * 10 + oB;
    const d2 = a2 - b2;
    const c2 = uniqueTextChoices(String(d2), [
      String(d2 + 10),
      String(d2 - 10),
      String(d2 + 100),
      String(d2 + 20),
    ]);

    // 3. Word Problem: Subtracting from a multiple of 100 (across zeros)
    const name = pick(KID_NAMES);
    const item = pick(ITEMS);
    const a3 = randInt(4, 9) * 100;
    const b3 = randInt(125, a3 - 135);
    const d3 = a3 - b3;
    const c3 = uniqueTextChoices(String(d3), [
      String(d3 + 10),
      String(d3 - 10),
      String(d3 + 100),
      String(d3 - 100 > 0 ? d3 - 100 : d3 + 20),
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Subtract: ${a1} − ${b1} = ?`,
        visualModelText: `  ${a1}\n− ${b1}\n-----`,
        ...c1,
        celebrationExplanation: `Smooth subtraction! ${a1} − ${b1} = ${d1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Solve with regrouping: ${a2} − ${b2} = ?`,
        visualModelText: `  ${a2}\n− ${b2}\n-----  (Borrow from next door!)`,
        ...c2,
        celebrationExplanation: `Awesome regrouping! ${a2} − ${b2} = ${d2} (check: ${d2} + ${b2} = ${a2})!`,
      },
      {
        label: 'Word Problem',
        question: `${name} had a jar of ${a3} ${item.plural} and gave away ${b3} ${item.plural} at the fair. How many ${item.plural} are left?`,
        visualModelText: `${a3} − ${b3} = ?`,
        ...c3,
        celebrationExplanation: `Great work! ${a3} − ${b3} = ${d3} ${item.plural} left!`,
      },
    ];
  },

  grade3_mult_facts_easy() {
    // 1. Visual Warm-Up: 5s fact
    const f1 = randInt(3, 9);
    const ans1 = f1 * 5;
    const c1 = uniqueNumChoices(ans1, { min: 5, step: 5 });

    // 2. Skill Practice: 0s, 1s, or 10s fact
    const factor2 = pick([0, 1, 10]);
    const other2 = randInt(4, 9);
    const ans2 = other2 * factor2;
    const c2 = uniqueTextChoices(String(ans2), [
      String(other2),
      String(other2 + factor2),
      String(other2 * 10),
      String(0),
      String(other2 + 1),
      String(other2 * 10 + 10),
    ]);

    // 3. Word Problem: 2s or 5s or 10s
    const name = pick(KID_NAMES);
    const item = pick(ITEMS);
    const mult3 = pick([2, 5, 10]);
    const groups3 = randInt(4, 9);
    const ans3 = groups3 * mult3;
    const c3 = uniqueNumChoices(ans3, { min: 2, step: mult3 === 10 ? 10 : mult3 });

    return [
      {
        label: 'Visual Warm-Up',
        question: `An array has ${f1} rows with 5 stars in each row. What is ${f1} × 5?`,
        visualModelText: `Skip-count by 5 (${f1} times): 5, 10, 15...`,
        ...c1,
        celebrationExplanation: `Super skip-counting! ${f1} × 5 = ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Use your fast multiplication rules to solve: ${other2} × ${factor2} = ?`,
        visualModelText: `${other2} groups of ${factor2} = ?`,
        ...c2,
        celebrationExplanation: `Lightning fast! ${other2} × ${factor2} = ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} lined up ${groups3} trays with ${mult3} ${item.plural} on every tray. How many ${item.plural} are there in total?`,
        visualModelText: `${groups3} trays × ${mult3} ${item.plural} = ?`,
        ...c3,
        celebrationExplanation: `Awesome! ${groups3} × ${mult3} = ${ans3} ${item.plural}!`,
      },
    ];
  },

  grade3_mult_facts_hard() {
    const hardSet = [3, 4, 6, 7, 8, 9];
    // 1. Visual Warm-Up: helper fact with 6 or 7
    const a1 = pick([6, 7]);
    const b1 = pick([4, 6, 7, 8]);
    const ans1 = a1 * b1;
    const c1 = uniqueTextChoices(String(ans1), [
      String(ans1 - b1),
      String(ans1 + b1),
      String(ans1 - a1),
      String(ans1 + a1),
      String(ans1 + 2),
    ]);

    // 2. Skill Practice: 8s or 9s fact
    const a2 = pick([8, 9]);
    const b2 = pick([3, 4, 6, 7, 8, 9]);
    const ans2 = a2 * b2;
    const c2 = uniqueTextChoices(String(ans2), [
      String(ans2 - b2),
      String(ans2 + b2),
      String(ans2 - 1),
      String(ans2 + 9),
      String(ans2 - 8),
    ]);

    // 3. Word Problem
    const name = pick(KID_NAMES);
    const item = pick(ITEMS);
    const a3 = pick(hardSet);
    const b3 = pick([4, 6, 7, 8, 9]);
    const ans3 = a3 * b3;
    const c3 = uniqueTextChoices(String(ans3), [
      String(ans3 - b3),
      String(ans3 + b3),
      String(a3 + b3),
      String(ans3 + a3),
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Use helper facts to solve: ${a1} × ${b1} = ?`,
        visualModelText: `(5 × ${b1}) + (${a1 - 5} × ${b1}) = ${5 * b1} + ${(a1 - 5) * b1} = ?`,
        ...c1,
        celebrationExplanation: `Helper-fact hero! ${5 * b1} + ${(a1 - 5) * b1} = ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `What is ${a2} × ${b2}?`,
        visualModelText: a2 === 9 ? `Nines trick: (10 × ${b2}) − ${b2} = ${10 * b2} − ${b2}` : `Double-double-double or (5×${b2}) + (3×${b2})`,
        ...c2,
        celebrationExplanation: `Spot on! ${a2} × ${b2} = ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} organized ${a3} gift boxes with ${b3} ${item.plural} inside each box. How many ${item.plural} did ${name} pack in all?`,
        visualModelText: `${a3} boxes × ${b3} ${item.plural} = ?`,
        ...c3,
        celebrationExplanation: `Multiplication master! ${a3} × ${b3} = ${ans3} ${item.plural}!`,
      },
    ];
  },

  grade3_mult_properties() {
    // 1. Visual Warm-Up: Commutative
    const a1 = randInt(3, 9);
    let b1Safe = randInt(3, 9);
    if (b1Safe === a1) b1Safe = a1 < 9 ? a1 + 1 : a1 - 1;
    const c1 = uniqueTextChoices(`${b1Safe} × ${a1}`, [
      `${a1} + ${b1Safe}`,
      `${a1} × ${a1}`,
      `${b1Safe} × ${b1Safe}`,
      `${a1 + 1} × ${b1Safe}`,
    ]);

    // 2. Skill Practice: Distributive missing addend
    const factor = randInt(3, 9);
    const partA = pick([4, 5]);
    const partB = randInt(2, 4);
    const whole = partA + partB;
    const c2 = uniqueNumChoices(partB, { min: 1, step: 1 });

    // 3. Word Problem: Associative (make a 10 with 2 x 5)
    const name = pick(KID_NAMES);
    const item = pick(ITEMS);
    const third = randInt(3, 9);
    const ans3 = 2 * 5 * third;
    const c3 = uniqueNumChoices(ans3, { min: 10, step: 10, suffix: ` ${item.plural}` });

    return [
      {
        label: 'Visual Warm-Up',
        question: `By the Commutative Property of Multiplication, ${a1} × ${b1Safe} equals which expression?`,
        visualModelText: `Flip the factors: ${a1} × ${b1Safe} = ?`,
        ...c1,
        celebrationExplanation: `Flip-tastic! ${a1} × ${b1Safe} = ${b1Safe} × ${a1} = ${a1 * b1Safe}!`,
      },
      {
        label: 'Skill Practice',
        question: `Use the Distributive Property to find the missing number: ${factor} × ${whole} = (${factor} × ${partA}) + (${factor} × ?)`,
        visualModelText: `Break ${whole} into ${partA} + ?`,
        ...c2,
        celebrationExplanation: `Spot on! Since ${partA} + ${partB} = ${whole}, ${factor} × ${whole} = (${factor} × ${partA}) + (${factor} × ${partB}) = ${factor * whole}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} carried 2 crates. Each crate held 5 trays, and each tray held ${third} ${item.plural}. Use (2 × 5) × ${third} to find the total number of ${item.plural}.`,
        visualModelText: `(2 × 5) × ${third} = 10 × ${third} = ?`,
        ...c3,
        celebrationExplanation: `Associative shortcut! (2 × 5) = 10, and 10 × ${third} = ${ans3} ${item.plural}!`,
      },
    ];
  },

  grade3_fact_families_mult_div() {
    // 1. Visual Warm-Up: Identify matching division equation
    const a1 = randInt(3, 9);
    let b1 = randInt(3, 9);
    if (b1 === a1) b1 = a1 < 9 ? a1 + 1 : a1 - 1;
    const p1 = a1 * b1;
    const correct1 = `${p1} ÷ ${a1} = ${b1}`;
    const c1 = uniqueTextChoices(correct1, [
      `${p1} ÷ ${a1} = ${b1 + 1}`,
      `${a1} ÷ ${b1} = ${p1}`,
      `${p1} ÷ ${b1} = ${a1 + 2}`,
      `${p1} − ${a1} = ${b1}`,
    ]);

    // 2. Skill Practice: Use multiplication twin to solve division
    const a2 = randInt(3, 9);
    const b2 = randInt(4, 9);
    const p2 = a2 * b2;
    const c2 = uniqueNumChoices(b2, { min: 2, step: 1 });

    // 3. Word Problem
    const name = pick(KID_NAMES);
    const item = pick(ITEMS);
    const groups3 = randInt(3, 8);
    const each3 = randInt(4, 9);
    const total3 = groups3 * each3;
    const c3 = uniqueNumChoices(each3, { min: 2, step: 1, suffix: ` ${item.plural}` });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Which division equation belongs in the same fact family as ${a1} × ${b1} = ${p1}?`,
        visualModelText: `Fact family numbers: { ${a1}, ${b1}, ${p1} }`,
        ...c1,
        celebrationExplanation: `Family match! ${p1} ÷ ${a1} = ${b1} uses the exact same three numbers!`,
      },
      {
        label: 'Skill Practice',
        question: `Use the related multiplication fact to solve: ${p2} ÷ ${a2} = ?`,
        visualModelText: `Think: ${a2} × ? = ${p2}`,
        ...c2,
        celebrationExplanation: `Awesome! Because ${a2} × ${b2} = ${p2}, we know ${p2} ÷ ${a2} = ${b2}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} knows that ${groups3} × ${each3} = ${total3}. If ${name} shares ${total3} ${item.plural} equally among ${groups3} friends, how many ${item.plural} does each friend receive?`,
        visualModelText: `${groups3} × ${each3} = ${total3}  ↔  ${total3} ÷ ${groups3} = ?`,
        ...c3,
        celebrationExplanation: `Fact-family pro! ${total3} ÷ ${groups3} = ${each3} ${item.plural} each!`,
      },
    ];
  },

  grade3_unknown_mult_div() {
    // 1. Visual Warm-Up: a * □ = p
    const a1 = randInt(3, 9);
    const x1 = randInt(3, 9);
    const p1 = a1 * x1;
    const c1 = uniqueNumChoices(x1, { min: 2, step: 1 });

    // 2. Skill Practice: □ ÷ d = q
    const d2 = randInt(3, 9);
    const q2 = randInt(4, 9);
    const ans2 = d2 * q2;
    const c2 = uniqueTextChoices(String(ans2), [
      String(d2 + q2),
      String(ans2 - d2),
      String(ans2 + d2),
      String(Math.max(2, q2 - d2)),
    ]);

    // 3. Word Problem: total ÷ n = groups
    const name = pick(KID_NAMES);
    const item = pick(ITEMS);
    const groups3 = randInt(3, 8);
    const n3 = randInt(4, 9);
    const total3 = groups3 * n3;
    const c3 = uniqueNumChoices(n3, { min: 2, step: 1 });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Find the unknown number: ${a1} × □ = ${p1}`,
        visualModelText: `${a1} × □ = ${p1}  (Think: ${p1} ÷ ${a1} = ?)`,
        ...c1,
        celebrationExplanation: `Mystery solved! ${a1} × ${x1} = ${p1}, so □ = ${x1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Find the unknown number: □ ÷ ${d2} = ${q2}`,
        visualModelText: `□ is the total!  ${d2} × ${q2} = □`,
        ...c2,
        celebrationExplanation: `Super detective! ${ans2} ÷ ${d2} = ${q2} because ${d2} × ${q2} = ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} packed ${total3} ${item.plural} into equal bags and ended up with ${groups3} full bags. Solve ${total3} ÷ n = ${groups3} to find how many ${item.plural} went in each bag.`,
        visualModelText: `${total3} ÷ n = ${groups3}  -->  ${groups3} × n = ${total3}`,
        ...c3,
        celebrationExplanation: `Brilliant! ${total3} ÷ ${n3} = ${groups3}, so n = ${n3}!`,
      },
    ];
  },

  grade3_multiply_by_tens() {
    // 1. Visual Warm-Up
    const a1 = randInt(2, 9);
    const t1 = randInt(2, 9);
    const ans1 = a1 * t1 * 10;
    const c1 = uniqueTextChoices(String(ans1), [
      String(a1 * t1),
      String(ans1 + 10),
      String(ans1 - 10),
      String((a1 + t1) * 10),
      String(ans1 + 100),
    ]);

    // 2. Skill Practice (includes possible trailing zero basic fact like 5 x 40 or 4 x 50)
    const pair2 = pick([[5, 4], [5, 6], [5, 8], [4, 5], [6, 5], [8, 5], [7, 6], [8, 7], [9, 6]]);
    const a2 = pair2[0];
    const t2 = pair2[1];
    const ans2 = a2 * t2 * 10;
    const c2 = uniqueTextChoices(String(ans2), [
      String(a2 * t2),
      String(ans2 + 10),
      String(ans2 + 100),
      String(Math.max(10, ans2 - 100)),
      String(ans2 + 50),
    ]);

    // 3. Word Problem
    const name = pick(KID_NAMES);
    const item = pick(ITEMS);
    const a3 = randInt(3, 9);
    const t3 = randInt(3, 9);
    const ans3 = a3 * t3 * 10;
    const c3 = uniqueTextChoices(`${ans3} ${item.plural}`, [
      `${a3 * t3} ${item.plural}`,
      `${ans3 + 10} ${item.plural}`,
      `${ans3 - 10} ${item.plural}`,
      `${ans3 + 100} ${item.plural}`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Use basic facts to solve: ${a1} × ${t1 * 10} = ?`,
        visualModelText: `${a1} × ${t1} = ${a1 * t1}  -->  ${a1 * t1} tens = ?`,
        ...c1,
        celebrationExplanation: `Spot on! ${a1} × ${t1} = ${a1 * t1}, so ${a1} × ${t1 * 10} = ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `What is ${a2} × ${t2 * 10}?`,
        visualModelText: `(${a2} × ${t2}) × 10 = ${a2 * t2} × 10 = ?`,
        ...c2,
        celebrationExplanation: `Zero-tracking pro! ${a2} × ${t2} = ${a2 * t2}, and ${a2 * t2} × 10 = ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} bought ${a3} big boxes of ${item.plural}. Each box holds ${t3 * 10} ${item.plural}. How many ${item.plural} did ${name} buy in total?`,
        visualModelText: `${a3} × ${t3 * 10} = (${a3} × ${t3}) × 10`,
        ...c3,
        celebrationExplanation: `Awesome! ${a3} × ${t3} = ${a3 * t3}, so ${a3} × ${t3 * 10} = ${ans3} ${item.plural}!`,
      },
    ];
  },

  grade3_number_patterns() {
    // 1. Visual Warm-Up: Arithmetic sequence +d
    const start1 = randInt(5, 25);
    const step1 = randInt(4, 9);
    const seq1 = [0, 1, 2, 3].map((i) => start1 + i * step1);
    const ans1 = start1 + 4 * step1;
    const c1 = uniqueNumChoices(ans1, { min: 1, step: 1 });

    // 2. Skill Practice: Input-output table (×k)
    const mult2 = randInt(3, 8);
    const ins = [2, 4, 6];
    const targetIn = randInt(7, 10);
    const ans2 = targetIn * mult2;
    const c2 = uniqueNumChoices(ans2, { min: 5, step: 2 });

    // 3. Word Problem: Growing savings pattern
    const name = pick(KID_NAMES);
    const start3 = randInt(8, 20);
    const add3 = randInt(5, 12);
    const terms3 = [0, 1, 2, 3].map((i) => start3 + i * add3);
    const ans3 = start3 + 4 * add3;
    const c3 = uniqueNumChoices(ans3, { min: 10, step: 2, prefix: '$' });

    return [
      {
        label: 'Visual Warm-Up',
        question: `What number comes next in the pattern: ${seq1.join(', ')}, ___?`,
        visualModelText: `${seq1[0]} (+${step1})→ ${seq1[1]} (+${step1})→ ${seq1[2]} (+${step1})→ ${seq1[3]} (+${step1})→ ?`,
        ...c1,
        celebrationExplanation: `Spot on! The rule is +${step1}, so ${seq1[3]} + ${step1} = ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Look at this Input-Output table: (${ins[0]} → ${ins[0] * mult2}), (${ins[1]} → ${ins[1] * mult2}), (${ins[2]} → ${ins[2] * mult2}). What is the Output when the Input is ${targetIn}?`,
        visualModelText: `Find the rule first! (${ins[0]} → ${ins[0] * mult2}, ${ins[1]} → ${ins[1] * mult2})`,
        ...c2,
        celebrationExplanation: `Rule master! The rule is ×${mult2}, so ${targetIn} × ${mult2} = ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} adds $${add3} to a savings jar each week. The total follows the pattern: $${terms3[0]}, $${terms3[1]}, $${terms3[2]}, $${terms3[3]}... How much will be in the jar next week?`,
        visualModelText: `$${terms3.join(' → $')} → ?`,
        ...c3,
        celebrationExplanation: `Smart saver! $${terms3[3]} + $${add3} = $${ans3}!`,
      },
    ];
  },

  grade3_unit_fractions_number_line() {
    // 1. Visual Warm-Up: Number line hops from 0 to 1
    const den1 = pick([3, 4, 5, 6, 8]);
    const num1 = randInt(1, den1 - 1);
    const c1 = uniqueFractionChoices(num1, den1, [`${den1}/${num1}`, `${num1}/${den1 - 1}`]);

    // 2. Skill Practice: How many unit fractions make num/den
    const den2 = pick([4, 5, 6, 8, 10]);
    const num2 = randInt(2, den2 - 1);
    const c2 = uniqueNumChoices(num2, { min: 1, step: 1 });

    // 3. Word Problem: Unit fraction of an item
    const name = pick(KID_NAMES);
    const den3 = pick([3, 4, 5, 6, 8]);
    const c3 = uniqueFractionChoices(1, den3, [`${den3}/1`, `${den3 - 1}/${den3}`]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `A number line from 0 to 1 is split into ${den1} equal spaces. What fraction is ${num1} ${num1 === 1 ? 'hop' : 'hops'} to the right of 0?`,
        visualModelText: `0 to 1 has ${den1} equal spaces; count ${num1} ${num1 === 1 ? 'hop' : 'hops'} from 0!`,
        ...c1,
        celebrationExplanation: `Bullseye! ${den1} equal spaces gives denominator ${den1}, and ${num1} hops gives ${num1}/${den1}!`,
      },
      {
        label: 'Skill Practice',
        question: `How many unit fractions of 1/${den2} do you need to make ${num2}/${den2}?`,
        visualModelText: `1/${den2} + 1/${den2} + ... = ${num2}/${den2}`,
        ...c2,
        celebrationExplanation: `Spot on! ${num2} copies of 1/${den2} build ${num2}/${den2}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} cut a fruit bar into ${den3} equal pieces and ate 1 piece for a snack. What unit fraction of the bar did ${name} eat?`,
        visualModelText: `1 piece out of ${den3} equal pieces = ?`,
        ...c3,
        celebrationExplanation: `Awesome! One out of ${den3} equal pieces is the unit fraction 1/${den3}!`,
      },
    ];
  },

  grade3_comparing_fractions_same() {
    // 1. Visual Warm-Up: Same denominator, pick symbol
    const den1 = pick([4, 5, 6, 8]);
    const nA1 = randInt(1, den1 - 1);
    let nB1 = randInt(1, den1 - 1);
    if (nB1 === nA1) nB1 = nA1 === 1 ? 2 : nA1 - 1;
    const sym1 = nA1 > nB1 ? '>' : '<';
    const c1 = uniqueTextChoices(sym1, ['>', '<', '=', '+']);

    // 2. Skill Practice: Same numerator, which is GREATER
    const num2 = randInt(1, 3);
    const dens2 = shuffle([3, 4, 6, 8].filter((d) => d > num2));
    const dA2 = dens2[0];
    const dB2 = dens2[1];
    const greater2 = dA2 < dB2 ? `${num2}/${dA2}` : `${num2}/${dB2}`;
    const c2 = uniqueTextChoices(greater2, [
      `${num2}/${dA2}`,
      `${num2}/${dB2}`,
      'They are equal',
      'Cannot tell',
    ]);

    // 3. Word Problem: Two kids, same numerator
    const names = shuffle(KID_NAMES);
    const n1 = names[0], n2 = names[1];
    const top3 = pick([1, 2]);
    const pair3 = pick([[3, 6], [4, 8], [3, 4], [4, 6], [5, 8]]);
    const [d1, d2] = shuffle(pair3);
    const winner3 = d1 < d2 ? `${n1} (${top3}/${d1})` : `${n2} (${top3}/${d2})`;
    const c3 = uniqueTextChoices(winner3, [
      `${n1} (${top3}/${d1})`,
      `${n2} (${top3}/${d2})`,
      'They ate the same amount',
      'Neither ate any',
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Compare ${nA1}/${den1} and ${nB1}/${den1}. Which symbol makes the sentence true: ${nA1}/${den1} ___ ${nB1}/${den1}?`,
        visualModelText: `Same denominator (${den1}): compare ${nA1} pieces vs ${nB1} pieces!`,
        ...c1,
        celebrationExplanation: `Spot on! With the same denominator ${den1}, ${nA1} ${sym1} ${nB1}, so ${nA1}/${den1} ${sym1} ${nB1}/${den1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Which fraction is GREATER: ${num2}/${dA2} or ${num2}/${dB2}?`,
        visualModelText: `Same numerator (${num2})! Smaller denominator = bigger slices!`,
        ...c2,
        celebrationExplanation: `Slice smarts! ${greater2} has larger pieces because the whole is cut into fewer parts!`,
      },
      {
        label: 'Word Problem',
        question: `${n1} ate ${top3}/${d1} of a sandwich and ${n2} ate ${top3}/${d2} of an identical sandwich. Who ate MORE?`,
        visualModelText: `${n1}: ${top3}/${d1}   vs   ${n2}: ${top3}/${d2}`,
        ...c3,
        celebrationExplanation: `Great comparison! ${winner3} has larger slices because its denominator is smaller!`,
      },
    ];
  },

  grade3_whole_numbers_as_fractions() {
    // 1. Visual Warm-Up: Which fraction equals 1 whole
    const d1 = pick([3, 4, 5, 6, 8]);
    const c1 = uniqueTextChoices(`${d1}/${d1}`, [`1/${d1}`, `${d1}/1`, `${d1 - 1}/${d1}`]);

    // 2. Skill Practice: What whole number equals (w*d)/d
    const d2 = pick([2, 3, 4, 5, 6]);
    const w2 = randInt(2, 6);
    const num2 = w2 * d2;
    const c2 = uniqueNumChoices(w2, { min: 1, step: 1 });

    // 3. Word Problem: Express whole number w3 as w3/1
    const name = pick(KID_NAMES);
    const w3 = randInt(2, 8);
    const c3 = uniqueTextChoices(`${w3}/1`, [`1/${w3}`, `${w3}/${w3}`, `${w3 + 1}/1`, `${w3 * 2}/${w3}`]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Which fraction is equal to 1 whole?`,
        visualModelText: `All equal pieces shaded -> numerator = denominator!`,
        ...c1,
        celebrationExplanation: `Spot on! ${d1} out of ${d1} pieces (${d1}/${d1}) makes 1 whole!`,
      },
      {
        label: 'Skill Practice',
        question: `What whole number is equal to ${num2}/${d2}?`,
        visualModelText: `Think: ${num2} ÷ ${d2} = ?`,
        ...c2,
        celebrationExplanation: `Awesome! ${num2} ÷ ${d2} = ${w2} wholes!`,
      },
      {
        label: 'Word Problem',
        question: `${name} has ${w3} whole pancakes and does not slice them. How is ${w3} wholes written as a fraction?`,
        visualModelText: `${w3} wholes = ?/1`,
        ...c3,
        celebrationExplanation: `Pancake pro! Any whole number ${w3} can be written as ${w3}/1!`,
      },
    ];
  },

  grade3_elapsed_time() {
    // 1. Visual Warm-Up: Same hour elapsed time
    const h1 = randInt(1, 10);
    const m1 = randInt(5, 25);
    const dur1 = pick([15, 20, 25, 30]);
    const start1 = h1 * 60 + m1;
    const end1 = start1 + dur1;
    const c1 = uniqueTextChoices(fmtTime(end1), [
      fmtTime(end1 - 5),
      fmtTime(end1 + 5),
      fmtTime(end1 + 10),
      fmtTime(end1 + 60),
    ]);

    // 2. Skill Practice: Crosses the hour boundary
    const h2 = randInt(1, 10);
    const m2 = randInt(35, 50);
    const dur2 = randInt(20, 40);
    const start2 = h2 * 60 + m2;
    const end2 = start2 + dur2;
    const toHour = 60 - m2;
    const rem = dur2 - toHour;
    const c2 = uniqueTextChoices(fmtTime(end2), [
      fmtTime(end2 - 10),
      fmtTime(end2 + 10),
      fmtTime(end2 - 5),
      fmtTime(end2 + 15),
    ]);

    // 3. Word Problem: Find elapsed minutes between start and end
    const name = pick(KID_NAMES);
    const h3 = randInt(2, 8);
    const m3 = randInt(5, 22);
    const dur3 = randInt(18, 37);
    const start3 = h3 * 60 + m3;
    const end3 = start3 + dur3;
    const c3 = uniqueNumChoices(dur3, { min: 10, step: 5, suffix: ' minutes' });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Art class starts at ${fmtTime(start1)} and lasts ${dur1} minutes. What time does art class end?`,
        visualModelText: `${fmtTime(start1)}  +  ${dur1} minutes  =  ?`,
        ...c1,
        celebrationExplanation: `Right on time! ${m1} + ${dur1} = ${m1 + dur1} minutes, so it ends at ${fmtTime(end1)}!`,
      },
      {
        label: 'Skill Practice',
        question: `Soccer practice starts at ${fmtTime(start2)} and lasts ${dur2} minutes. What time does practice end?`,
        visualModelText: `${fmtTime(start2)} (+${toHour} min)→ ${fmtTime(start2 + toHour)} (+${rem} min)→ ?`,
        ...c2,
        celebrationExplanation: `Great clock hopping! ${toHour} min gets to ${fmtTime(start2 + toHour)}, plus ${rem} more min is ${fmtTime(end2)}!`,
      },
      {
        label: 'Word Problem',
        question: `${name} began reading at ${fmtTime(start3)} and finished at ${fmtTime(end3)}. How many minutes did ${name} read?`,
        visualModelText: `${fmtTime(start3)}  --->  ${fmtTime(end3)}  (${m3 + dur3} − ${m3} = ?)`,
        ...c3,
        celebrationExplanation: `Super reader! From ${fmtTime(start3)} to ${fmtTime(end3)} is ${dur3} minutes!`,
      },
    ];
  },

  grade3_mass_liquid_volume() {
    // 1. Visual Warm-Up: Choose best metric unit
    const bench = pick([
      { item: 'a big bowling ball', unit: 'kilograms (kg)' },
      { item: 'a single paperclip', unit: 'grams (g)' },
      { item: 'water inside a large pitcher', unit: 'liters (L)' },
      { item: 'a heavy backpack full of books', unit: 'kilograms (kg)' },
      { item: 'a single grape', unit: 'grams (g)' },
      { item: 'juice inside a big jug', unit: 'liters (L)' },
    ]);
    const c1 = uniqueTextChoices(bench.unit, ['grams (g)', 'kilograms (kg)', 'liters (L)', 'minutes (min)']);

    // 2. Skill Practice: Add or subtract grams
    const g1 = randInt(140, 480);
    const g2 = randInt(115, 390);
    const sumG = g1 + g2;
    const c2 = uniqueTextChoices(`${sumG} g`, [
      `${sumG - 10} g`,
      `${sumG + 10} g`,
      `${sumG + 100} g`,
      `${Math.abs(g1 - g2)} g`,
    ]);

    // 3. Word Problem: Divide or multiply liters
    const name = pick(KID_NAMES);
    const containers = randInt(3, 8);
    const perL = randInt(3, 9);
    const totalL = containers * perL;
    const c3 = uniqueNumChoices(perL, { min: 2, step: 1, suffix: ' L' });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Which metric unit is BEST for measuring ${bench.item}?`,
        visualModelText: `1 g ≈ paperclip  |  1 kg ≈ heavy book  |  1 L ≈ big water bottle`,
        ...c1,
        celebrationExplanation: `Great scientific estimate! ${bench.unit} is the best unit for ${bench.item}!`,
      },
      {
        label: 'Skill Practice',
        question: `A science bowl holds ${g1} grams of sand, and a student adds ${g2} more grams. What is the total mass of the sand?`,
        visualModelText: `${g1} g + ${g2} g = ?`,
        ...c2,
        celebrationExplanation: `Spot on! ${g1} g + ${g2} g = ${sumG} g!`,
      },
      {
        label: 'Word Problem',
        question: `${name} poured ${totalL} liters of lemonade equally into ${containers} big coolers. How many liters of lemonade are in each cooler?`,
        visualModelText: `${totalL} L ÷ ${containers} coolers = ?`,
        ...c3,
        celebrationExplanation: `Refreshing math! ${totalL} L ÷ ${containers} = ${perL} L per cooler!`,
      },
    ];
  },

  grade3_area_perimeter_quads() {
    // 1. Visual Warm-Up: Area of rectangle in unit squares
    const w1 = randInt(3, 9);
    const h1 = randInt(3, 8);
    const area1 = w1 * h1;
    const perim1 = 2 * (w1 + h1);
    const c1 = uniqueTextChoices(`${area1} sq units`, [
      `${perim1} sq units`,
      `${w1 + h1} sq units`,
      `${area1 + w1} sq units`,
      `${Math.max(4, area1 - h1)} sq units`,
    ]);

    // 2. Skill Practice: Perimeter of rectangle or square
    const l2 = randInt(4, 11);
    const w2 = randInt(3, 8);
    const perim2 = 2 * (l2 + w2);
    const area2 = l2 * w2;
    const c2 = uniqueTextChoices(`${perim2} in`, [
      `${l2 + w2} in`,
      `${area2} in`,
      `${perim2 + 4} in`,
      `${perim2 - 2} in`,
    ]);

    // 3. Word Problem: Quadrilateral attribute
    const quadQ = pick([
      {
        q: 'Which quadrilateral ALWAYS has 4 equal sides AND 4 right (square) angles?',
        hint: '4 equal sides + 4 square corners = ?',
        ans: 'Square',
        distractors: ['Trapezoid', 'Triangle', 'Pentagon'],
        exp: 'A square always has 4 equal-length sides and 4 right angles!',
      },
      {
        q: 'Every closed flat shape with 4 straight sides belongs to which shape family?',
        hint: 'Prefix "Quad" means 4!',
        ans: 'Quadrilateral',
        distractors: ['Triangle', 'Pentagon', 'Hexagon'],
        exp: 'Any 4-sided polygon is called a quadrilateral!',
      },
      {
        q: 'A shape has 4 equal sides, opposite sides parallel, and tilted corners (not necessarily 90°). What is it called?',
        hint: 'Diamond-like 4-equal-sided shape!',
        ans: 'Rhombus',
        distractors: ['Triangle', 'Circle', 'Hexagon'],
        exp: 'A rhombus always has 4 equal sides!',
      },
    ]);
    const c3 = uniqueTextChoices(quadQ.ans, quadQ.distractors);

    return [
      {
        label: 'Visual Warm-Up',
        question: `A rectangular tiled mat has ${h1} rows with ${w1} unit squares in each row. What is the AREA of the mat?`,
        visualModelText: `Area = ${h1} rows × ${w1} squares = ?`,
        ...c1,
        celebrationExplanation: `Spot on! ${h1} × ${w1} = ${area1} square units!`,
      },
      {
        label: 'Skill Practice',
        question: `A rectangular bulletin board is ${l2} inches long and ${w2} inches wide. What is its PERIMETER?`,
        visualModelText: `Perimeter = ${l2} + ${w2} + ${l2} + ${w2} = ?`,
        ...c2,
        celebrationExplanation: `Rim master! ${l2} + ${w2} + ${l2} + ${w2} = ${perim2} inches!`,
      },
      {
        label: 'Word Problem',
        question: quadQ.q,
        visualModelText: quadQ.hint,
        ...c3,
        celebrationExplanation: `Geometry ace! ${quadQ.exp}`,
      },
    ];
  },
};
