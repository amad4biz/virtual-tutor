/**
 * Grade 1 — 16 Mathematically-Verified Deterministic Problem Generators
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

export const GRADE_1_GENERATORS = {
  grade1_counting_to_120() {
    const mid1 = pick([99, 100, 105, 110, 115]);
    const seq1 = [mid1 - 2, mid1 - 1, mid1, mid1 + 1, mid1 + 2];
    const c1 = uniqueNumChoices(mid1, { min: 90 });

    const before2 = pick([99, 109, 119, 89, 104, 114]);
    const after2 = before2 + 1;
    const c2 = uniqueTextChoices(String(after2), [
      String(after2 + 1),
      String(before2 - 1),
      String(after2 + 10),
      String(before2 - 10),
    ]);

    const k3 = pick(KID_NAMES);
    const start3 = randInt(96, 115);
    const add3 = randInt(2, 4);
    const end3 = start3 + add3;
    const c3 = uniqueNumChoices(end3, { min: start3 });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Which number is missing in this sequence?  ${seq1.map((n) => (n === mid1 ? '___' : n)).join(', ')}`,
        visualModelText: seq1.map((n) => (n === mid1 ? '[ ? ]' : n)).join(' → '),
        ...c1,
        celebrationExplanation: `Hoo-hoo! ${mid1} fits right between ${mid1 - 1} and ${mid1 + 1}!`,
      },
      {
        label: 'Skill Practice',
        question: `What number comes right after ${before2} when counting forward by ones?`,
        visualModelText: `${before2 - 2} → ${before2 - 1} → ${before2} → [ ? ]`,
        ...c2,
        celebrationExplanation: `Spot on! One more than ${before2} is ${after2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} is numbering raffle tickets. ${k3} just wrote ticket ${start3} and writes ${add3} more in order. What is the last ticket number ${k3} writes?`,
        visualModelText: `${start3}  →  count forward ${add3} numbers  →  ?`,
        ...c3,
        celebrationExplanation: `Ticket master! Counting ${add3} forward from ${start3} lands right on ${end3}!`,
      },
    ];
  },

  grade1_place_value_tens_ones() {
    const t1 = randInt(2, 8);
    const o1 = randInt(1, 9);
    const num1 = t1 * 10 + o1;
    const c1 = uniqueTextChoices(String(num1), [
      String(o1 * 10 + t1),
      String(t1 + o1),
      String(num1 + 10),
      String(num1 - 10),
    ]);

    const t2 = randInt(2, 9);
    let o2 = randInt(1, 9);
    while (o2 === t2) o2 = randInt(1, 9);
    const num2 = t2 * 10 + o2;
    const askTens = pick([true, false]);
    const digit = askTens ? t2 : o2;
    const val = askTens ? t2 * 10 : o2;
    const c2 = uniqueTextChoices(String(val), [
      String(askTens ? t2 : o2 * 10),
      String(askTens ? o2 * 10 : t2),
      String(t2 + o2),
      String(num2),
    ]);

    const k3 = pick(KID_NAMES);
    const it3 = pick(ITEMS);
    const t3 = randInt(3, 8);
    const o3 = randInt(1, 9);
    const num3 = t3 * 10 + o3;
    const c3 = uniqueTextChoices(String(num3), [
      String(o3 * 10 + t3),
      String(t3 + o3),
      String(num3 + 10),
      String(t3 * 10),
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `What two-digit number is shown by ${t1} ten-rods and ${o1} single ones blocks?`,
        visualModelText: `Tens: ${'[10]'.repeat(t1)}  |  Ones: ${'▪️'.repeat(o1)}`,
        ...c1,
        celebrationExplanation: `Awesome! ${t1} tens (${t1 * 10}) + ${o1} ones (${o1}) = ${num1}!`,
      },
      {
        label: 'Skill Practice',
        question: `In the number ${num2}, what is the VALUE of the digit ${digit}?`,
        visualModelText: `[ ${t2} ]   [ ${o2} ]\nTens    Ones`,
        ...c2,
        celebrationExplanation: askTens
          ? `Spot on! ${t2} is in the tens place, so its value is ${t2 * 10}!`
          : `Spot on! ${o2} is in the ones place, so its value is ${o2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} packed ${t3} bundles of 10 ${it3.plural} and has ${o3} extra ${o3 === 1 ? it3.singular : it3.plural} left over. How many ${it3.plural} does ${k3} have in all?`,
        visualModelText: `${t3} tens (${t3 * 10})  +  ${o3} ones (${o3})  =  ?`,
        ...c3,
        celebrationExplanation: `Super place value! ${t3} tens and ${o3} ones make ${num3} ${it3.plural}!`,
      },
    ];
  },

  grade1_comparing_two_digit() {
    const t1 = randInt(2, 8);
    let t2 = randInt(2, 8);
    while (t2 === t1) t2 = randInt(2, 8);
    const a1 = t1 * 10 + randInt(1, 9);
    const b1 = t2 * 10 + randInt(1, 9);
    const sym1 = a1 > b1 ? '>' : '<';
    const c1 = uniqueTextChoices(sym1, ['>', '<', '=', '+']);

    const sameT = randInt(3, 8);
    const [oA, oB] = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 2);
    const a2 = sameT * 10 + oA;
    const b2 = sameT * 10 + oB;
    const sym2 = a2 > b2 ? '>' : '<';
    const c2 = uniqueTextChoices(sym2, ['>', '<', '=', '−']);

    const [k1, k2] = shuffle(KID_NAMES).slice(0, 2);
    const sA = randInt(21, 89);
    let sB = randInt(21, 89);
    while (sB === sA) sB = randInt(21, 89);
    const winner = sA > sB ? `${k1} (${sA})` : `${k2} (${sB})`;
    const loser = sA > sB ? `${k2} (${sB})` : `${k1} (${sA})`;
    const c3 = uniqueTextChoices(winner, [loser, 'They tied', `Both scored ${Math.min(sA, sB)}`]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Which symbol makes this comparison true?  ${a1} ___ ${b1}`,
        visualModelText: `${a1} (${Math.floor(a1 / 10)} tens, ${a1 % 10} ones)   [ ? ]   ${b1} (${Math.floor(b1 / 10)} tens, ${b1 % 10} ones)`,
        ...c1,
        celebrationExplanation: `Chomp! ${a1} ${sym1} ${b1} because ${Math.floor(a1 / 10)} tens ${sym1} ${Math.floor(b1 / 10)} tens!`,
      },
      {
        label: 'Skill Practice',
        question: `Compare these two numbers with the same tens digit:  ${a2} ___ ${b2}`,
        visualModelText: `Tens tied (${sameT} = ${sameT}) → Compare ones: ${oA} vs. ${oB}`,
        ...c2,
        celebrationExplanation: `Spot on! ${oA} ${sym2} ${oB}, so ${a2} ${sym2} ${b2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k1} earned ${sA} game tokens and ${k2} earned ${sB} game tokens. Who earned MORE tokens?`,
        visualModelText: `${k1}: ${sA}   vs.   ${k2}: ${sB}`,
        ...c3,
        celebrationExplanation: `Awesome! ${Math.max(sA, sB)} > ${Math.min(sA, sB)}, so ${winner} earned more!`,
      },
    ];
  },

  grade1_ten_more_ten_less() {
    const n1 = randInt(12, 85);
    const ans1 = n1 + 10;
    const c1 = uniqueTextChoices(String(ans1), [String(n1 - 10), String(n1 + 1), String(n1 + 20)]);

    const n2 = randInt(22, 95);
    const ans2 = n2 - 10;
    const c2 = uniqueTextChoices(String(ans2), [String(n2 + 10), String(n2 - 1), String(n2 - 20)]);

    const k3 = pick(KID_NAMES);
    const it3 = pick(ITEMS);
    const isMore = pick([true, false]);
    const n3 = randInt(24, 84);
    const ans3 = isMore ? n3 + 10 : n3 - 10;
    const c3 = uniqueTextChoices(String(ans3), [
      String(isMore ? n3 - 10 : n3 + 10),
      String(isMore ? n3 + 1 : n3 - 1),
      String(isMore ? n3 + 20 : n3 - 20),
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Use mental math: What number is 10 MORE than ${n1}?`,
        visualModelText: `${n1}  +  10  =  ?   (Tens + 1, ones stays ${n1 % 10})`,
        ...c1,
        celebrationExplanation: `Zap! Increase the tens digit by 1 and keep the ${n1 % 10} ones → ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Use mental math: What number is 10 LESS than ${n2}?`,
        visualModelText: `${n2}  −  10  =  ?   (Tens − 1, ones stays ${n2 % 10})`,
        ...c2,
        celebrationExplanation: `Spot on! 1 ten less than ${n2} is ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: isMore
          ? `${k3} had ${n3} ${it3.plural} in a jar and added 10 more ${it3.plural}. How many ${it3.plural} are in the jar now?`
          : `${k3} had ${n3} ${it3.plural} in a jar and gave 10 ${it3.plural} to friends. How many ${it3.plural} are left?`,
        visualModelText: `${n3}  ${isMore ? '+' : '−'}  10  =  ?`,
        ...c3,
        celebrationExplanation: `Lightning mental math! ${n3} ${isMore ? '+' : '−'} 10 = ${ans3} ${it3.plural}!`,
      },
    ];
  },

  grade1_doubles_near_doubles() {
    const [d1, d2, d3] = shuffle([4, 5, 6, 7, 8, 9]).slice(0, 3);
    const it1 = pick(ITEMS);
    const k3 = pick(KID_NAMES);
    const it3 = pick(ITEMS);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Use the twin rows to solve the double:  ${d1} + ${d1} = ?`,
        visualModelText: `${Array(d1).fill(it1.emoji).join(' ')}  (${d1})\n${Array(d1).fill(it1.emoji).join(' ')}  (${d1})`,
        ...uniqueNumChoices(d1 * 2, { min: 4 }),
        celebrationExplanation: `Twin power! ${d1} + ${d1} = ${d1 * 2}!`,
      },
      {
        label: 'Skill Practice',
        question: `Use the near-double trick! Since ${d2} + ${d2} = ${d2 * 2}, what is ${d2} + ${d2 + 1}?`,
        visualModelText: `${d2} + ${d2 + 1}  =  (${d2} + ${d2}) + 1  =  ${d2 * 2} + 1  =  ?`,
        ...uniqueNumChoices(d2 * 2 + 1, { min: 5 }),
        celebrationExplanation: `Awesome! Double ${d2} is ${d2 * 2}, plus 1 more makes ${d2 * 2 + 1}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} collected ${d3} red ${it3.plural} and ${d3 + 1} yellow ${it3.plural}. How many ${it3.plural} did ${k3} collect altogether?`,
        visualModelText: `${d3} + ${d3 + 1}  =  (${d3} + ${d3}) + 1  =  ?`,
        ...uniqueNumChoices(d3 * 2 + 1, { min: 5 }),
        celebrationExplanation: `Super near-double! ${d3} + ${d3} = ${d3 * 2}, plus 1 = ${d3 * 2 + 1} ${it3.plural}!`,
      },
    ];
  },

  grade1_add_three_numbers() {
    const p1 = randInt(2, 8);
    const c1Rest = randInt(2, 9);
    const sum1 = 10 + c1Rest;

    const p2 = randInt(1, 9);
    const c2Rest = randInt(2, 9);
    const sum2 = 10 + c2Rest;

    const k3 = pick(KID_NAMES);
    const it3 = pick(ITEMS);
    const p3 = randInt(2, 8);
    const c3Rest = randInt(3, 9);
    const sum3 = 10 + c3Rest;

    return [
      {
        label: 'Visual Warm-Up',
        question: `Spot the friendly 10 first to solve:  ${p1} + ${c1Rest} + ${10 - p1} = ?`,
        visualModelText: `(${p1} + ${10 - p1}) + ${c1Rest}  =  10 + ${c1Rest}  =  ?`,
        ...uniqueNumChoices(sum1, { min: 10 }),
        celebrationExplanation: `Smart grouping! ${p1} + ${10 - p1} = 10, and 10 + ${c1Rest} = ${sum1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Add all three numbers:  ${c2Rest} + ${p2} + ${10 - p2} = ?`,
        visualModelText: `Pair (${p2} + ${10 - p2} = 10), then add ${c2Rest}!`,
        ...uniqueNumChoices(sum2, { min: 10 }),
        celebrationExplanation: `Spot on! ${p2} + ${10 - p2} = 10, plus ${c2Rest} = ${sum2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} gathered ${p3} red ${it3.plural}, ${c3Rest} blue ${it3.plural}, and ${10 - p3} green ${it3.plural}. How many ${it3.plural} did ${k3} gather in all?`,
        visualModelText: `${p3} + ${c3Rest} + ${10 - p3}  =  (${p3} + ${10 - p3}) + ${c3Rest}  =  ?`,
        ...uniqueNumChoices(sum3, { min: 10 }),
        celebrationExplanation: `Awesome! ${p3} + ${10 - p3} = 10, and 10 + ${c3Rest} = ${sum3} ${it3.plural}!`,
      },
    ];
  },

  grade1_fact_families() {
    const a1 = randInt(4, 9);
    let b1 = randInt(3, 9);
    while (b1 === a1) b1 = randInt(3, 9);
    const s1 = a1 + b1;
    const ans1 = `${s1} − ${b1} = ${a1}`;
    const c1 = uniqueTextChoices(ans1, [
      `${a1} − ${b1} = ${s1}`,
      `${s1} − ${a1 - 1} = ${b1}`,
      `${s1} + ${a1} = ${b1}`,
    ]);

    const a2 = randInt(5, 9);
    let b2 = randInt(3, 9);
    while (b2 === a2) b2 = randInt(3, 9);
    const s2 = a2 + b2;
    const c2 = uniqueNumChoices(b2, { min: 1 });

    const k3 = pick(KID_NAMES);
    const a3 = randInt(4, 9);
    let b3 = randInt(3, 8);
    while (b3 === a3) b3 = randInt(3, 8);
    const s3 = a3 + b3;
    const ans3 = `${s3} − ${b3} = ${a3}`;
    const c3 = uniqueTextChoices(ans3, [
      `${b3} − ${a3} = ${s3}`,
      `${s3} + ${b3} = ${s3 + b3}`,
      `${s3} − ${a3} = ${a3}`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `If ${a1} + ${b1} = ${s1}, which subtraction fact belongs in the SAME fact family?`,
        visualModelText: `Fact Family:  ( ${a1},  ${b1},  ${s1} )`,
        ...c1,
        celebrationExplanation: `Awesome! Start with the whole (${s1}) and take away ${b1} to get ${a1}!`,
      },
      {
        label: 'Skill Practice',
        question: `You know ${a2} + ${b2} = ${s2}. Use this related fact to solve:  ${s2} − ${a2} = ?`,
        visualModelText: `${a2} + ${b2} = ${s2}   ↔   ${s2} − ${a2} = ?`,
        ...c2,
        celebrationExplanation: `Spot on! Since ${a2} + ${b2} = ${s2}, taking away ${a2} leaves ${b2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} wrote three facts for the family (${a3}, ${b3}, ${s3}): ${a3} + ${b3} = ${s3}, ${b3} + ${a3} = ${s3}, and ${s3} − ${a3} = ${b3}. What is the FOURTH fact?`,
        visualModelText: `Missing subtraction fact for (${a3}, ${b3}, ${s3})`,
        ...c3,
        celebrationExplanation: `Family complete! The fourth related fact is ${ans3}!`,
      },
    ];
  },

  grade1_missing_addends() {
    const a1 = randInt(4, 9);
    const m1 = randInt(3, 9);
    const t1 = a1 + m1;
    const c1 = uniqueNumChoices(m1, { min: 1 });

    const r2 = randInt(5, 11);
    const m2 = randInt(3, 8);
    const t2 = r2 + m2;
    const c2 = uniqueNumChoices(m2, { min: 1 });

    const k3 = pick(KID_NAMES);
    const it3 = pick(ITEMS);
    const start3 = randInt(4, 10);
    const added3 = randInt(4, 9);
    const total3 = start3 + added3;
    const c3 = uniqueNumChoices(start3, { min: 1 });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Find the mystery number:  ${a1} + ___ = ${t1}`,
        visualModelText: `${a1}  ---(+ ? )--->  ${t1}`,
        ...c1,
        celebrationExplanation: `Detective genius! ${a1} + ${m1} = ${t1}!`,
      },
      {
        label: 'Skill Practice',
        question: `What number belongs in the blank?  ${t2} − ___ = ${r2}`,
        visualModelText: `${t2}  ---(− ? )--->  ${r2}`,
        ...c2,
        celebrationExplanation: `Spot on! ${t2} − ${m2} = ${r2} (and ${r2} + ${m2} = ${t2})!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} had some ${it3.plural}. A friend gave ${k3} ${added3} more, and now ${k3} has ${total3} ${it3.plural}. How many ${it3.plural} did ${k3} start with?`,
        visualModelText: `[ ? ]  +  ${added3}  =  ${total3}`,
        ...c3,
        celebrationExplanation: `Mystery solved! ${start3} + ${added3} = ${total3}, so ${k3} started with ${start3}!`,
      },
    ];
  },

  grade1_equal_sign_true_false() {
    const total1 = randInt(8, 15);
    const lA = randInt(2, Math.floor(total1 / 2));
    const lB = total1 - lA;
    const rA = lA + 1;
    const rB = total1 - rA;
    const isTrue1 = pick([true, false]);
    const rBShown = isTrue1 ? rB : rB + 1;
    const ans1 = isTrue1 ? `True (both equal ${total1})` : `False (${total1} does not equal ${total1 + 1})`;
    const c1 = uniqueTextChoices(ans1, [
      `True (both equal ${total1})`,
      `False (${total1} does not equal ${total1 + 1})`,
      `True (both equal ${total1 + 1})`,
      `False (${total1} does not equal ${total1 - 1})`,
    ]);

    const s2 = randInt(9, 16);
    const p2A = randInt(3, 8);
    const p2B = s2 - p2A;
    const trueEq = `${s2} = ${p2A} + ${p2B}`;
    const c2 = uniqueTextChoices(trueEq, [
      `${p2A} + ${p2B} = ${s2 + 1}`,
      `${s2 - 1} = ${p2A} + ${p2B}`,
      `${s2 + 2} − 1 = ${s2}`,
    ]);

    const k3 = pick(KID_NAMES);
    const leftA = randInt(6, 9);
    const leftB = randInt(5, 8);
    const leftSum = leftA + leftB;
    const miss3 = leftSum - 10;
    const c3 = uniqueNumChoices(miss3, { min: 1 });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Is this equation TRUE or FALSE?   ${lA} + ${lB} = ${rA} + ${rBShown}`,
        visualModelText: `Left: ${lA} + ${lB} = ?   |   Right: ${rA} + ${rBShown} = ?`,
        ...c1,
        celebrationExplanation: isTrue1
          ? `Balanced! Both sides equal ${total1}, so the equation is TRUE!`
          : `Good eye! ${lA} + ${lB} = ${total1}, while ${rA} + ${rBShown} = ${total1 + 1}, so it is FALSE!`,
      },
      {
        label: 'Skill Practice',
        question: 'Which equation below is TRUE?',
        visualModelText: 'Solve BOTH sides of the = sign to check balance!',
        ...c2,
        celebrationExplanation: `Spot on! ${p2A} + ${p2B} = ${s2}, so ${trueEq} is perfectly balanced!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} wrote ${leftA} + ${leftB} = 10 + ___ so both sides of the balance scale match. What number goes in the blank?`,
        visualModelText: `Left: ${leftA} + ${leftB} = ${leftSum}   |   Right: 10 + ? = ${leftSum}`,
        ...c3,
        celebrationExplanation: `Perfect balance! ${leftA} + ${leftB} = ${leftSum} and 10 + ${miss3} = ${leftSum}!`,
      },
    ];
  },

  grade1_add_two_digit_one_digit() {
    const t1 = randInt(2, 7);
    const o1 = randInt(1, 5);
    const add1 = randInt(1, 9 - o1);
    const a1 = t1 * 10 + o1;
    const ans1 = a1 + add1;

    const t2 = randInt(2, 7);
    const o2 = randInt(6, 9);
    const add2 = randInt(11 - o2, 9);
    const a2 = t2 * 10 + o2;
    const ans2 = a2 + add2;

    const k3 = pick(KID_NAMES);
    const it3 = pick(ITEMS);
    const t3 = randInt(2, 6);
    const o3 = randInt(5, 9);
    const add3 = randInt(11 - o3, 8);
    const a3 = t3 * 10 + o3;
    const ans3 = a3 + add3;

    return [
      {
        label: 'Visual Warm-Up',
        question: `Add the ones to solve:  ${a1} + ${add1} = ?`,
        visualModelText: `${t1} tens + (${o1} ones + ${add1} ones) = ?`,
        ...uniqueNumChoices(ans1, { min: a1 }),
        celebrationExplanation: `Awesome! ${o1} + ${add1} = ${o1 + add1} ones, with ${t1} tens makes ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Solve (watch for making a new ten!):  ${a2} + ${add2} = ?`,
        visualModelText: `${a2} --(+${10 - o2})--> ${(t2 + 1) * 10} --(+${add2 - (10 - o2)})--> ?`,
        ...uniqueNumChoices(ans2, { min: a2 }),
        celebrationExplanation: `Super regrouping! ${a2} + ${10 - o2} = ${(t2 + 1) * 10}, plus ${add2 - (10 - o2)} = ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} collected ${a3} ${it3.plural} yesterday and ${add3} more ${it3.plural} today. How many ${it3.plural} does ${k3} have altogether?`,
        visualModelText: `${a3} ${it3.plural}  +  ${add3} ${it3.plural}  =  ?`,
        ...uniqueNumChoices(ans3, { min: a3 }),
        celebrationExplanation: `Hoo-hoo! ${a3} + ${add3} = ${ans3} ${it3.plural}!`,
      },
    ];
  },

  grade1_add_sub_tens() {
    const t1A = randInt(2, 5);
    const t1B = randInt(2, 9 - t1A);
    const sum1 = (t1A + t1B) * 10;

    const t2A = randInt(6, 9);
    const t2B = randInt(2, t2A - 1);
    const diff2 = (t2A - t2B) * 10;

    const k3 = pick(KID_NAMES);
    const it3 = pick(ITEMS);
    const t3A = randInt(5, 9);
    const t3B = randInt(2, t3A - 1);
    const diff3 = (t3A - t3B) * 10;

    return [
      {
        label: 'Visual Warm-Up',
        question: `Add the ten-rods:  ${t1A * 10} + ${t1B * 10} = ?`,
        visualModelText: `${'[10]'.repeat(t1A)}  +  ${'[10]'.repeat(t1B)}`,
        ...uniqueNumChoices(sum1, { min: 10, step: 10 }),
        celebrationExplanation: `Awesome! ${t1A} tens + ${t1B} tens = ${t1A + t1B} tens = ${sum1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Subtract the tens:  ${t2A * 10} − ${t2B * 10} = ?`,
        visualModelText: `${t2A} tens  −  ${t2B} tens  =  ? tens`,
        ...uniqueNumChoices(diff2, { min: 10, step: 10 }),
        celebrationExplanation: `Spot on! ${t2A} tens − ${t2B} tens = ${t2A - t2B} tens = ${diff2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} had ${t3A * 10} ${it3.plural} and shared ${t3B * 10} of them with the class. How many ${it3.plural} does ${k3} have left?`,
        visualModelText: `${t3A * 10} ${it3.plural}  −  ${t3B * 10} shared  =  ?`,
        ...uniqueNumChoices(diff3, { min: 10, step: 10 }),
        celebrationExplanation: `Great thinking in tens! ${t3A * 10} − ${t3B * 10} = ${diff3} ${it3.plural} left!`,
      },
    ];
  },

  grade1_two_digit_no_regroup() {
    const makePair = () => {
      const tA = randInt(1, 5);
      const tB = randInt(1, 9 - tA);
      const oA = randInt(1, 5);
      const oB = randInt(1, 9 - oA);
      return [tA * 10 + oA, tB * 10 + oB];
    };
    const [a1, b1] = makePair();
    const [a2, b2] = makePair();
    const [a3, b3] = makePair();
    const k3 = pick(KID_NAMES);
    const it3 = pick(ITEMS);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Add the tens and ones:  ${a1} + ${b1} = ?`,
        visualModelText: `  ${a1}  (${Math.floor(a1 / 10)} tens, ${a1 % 10} ones)\n+ ${b1}  (${Math.floor(b1 / 10)} tens, ${b1 % 10} ones)`,
        ...uniqueNumChoices(a1 + b1, { min: 20 }),
        celebrationExplanation: `Awesome! ${(a1 % 10) + (b1 % 10)} ones and ${Math.floor(a1 / 10) + Math.floor(b1 / 10)} tens make ${a1 + b1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Solve:  ${a2} + ${b2} = ?`,
        visualModelText: `  ${a2}\n+ ${b2}\n----`,
        ...uniqueNumChoices(a2 + b2, { min: 20 }),
        celebrationExplanation: `Spot on! ${a2} + ${b2} = ${a2 + b2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} found ${a3} ${it3.plural} in the morning and ${b3} ${it3.plural} in the afternoon. How many ${it3.plural} did ${k3} find in all?`,
        visualModelText: `${a3} ${it3.plural}  +  ${b3} ${it3.plural}  =  ?`,
        ...uniqueNumChoices(a3 + b3, { min: 20 }),
        celebrationExplanation: `Super addition! ${a3} + ${b3} = ${a3 + b3} ${it3.plural}!`,
      },
    ];
  },

  grade1_measuring_nonstandard() {
    const len1 = randInt(4, 9);
    const unit1 = pick(['cubes', 'paperclips', 'blocks']);
    const obj1 = pick(['paintbrush', 'pencil', 'crayon', 'spoon']);
    const c1 = uniqueNumChoices(len1, { min: 2, suffix: ` ${unit1}` });

    const k2 = pick(KID_NAMES);
    const ruleBank = shuffle([
      {
        question: `${k2} measured a book with paperclips, leaving big empty GAPS between them. Is that measurement accurate?`,
        visualModelText: '📎   (gap)   📎   (gap)   📎',
        ...uniqueTextChoices('No, units must touch with no gaps', [
          'Yes, gaps make measuring faster',
          'Yes, as long as you count the gaps',
          'No, units should overlap on top of each other',
        ]),
        celebrationExplanation: 'Spot on! Always line units end-to-end with NO gaps and NO overlaps!',
      },
      {
        question: `${k2} measured a toy train by stacking some blocks ON TOP of each other (overlapping). Is that measurement accurate?`,
        visualModelText: '[==[==]==]  (overlapping blocks!)',
        ...uniqueTextChoices('No, units must not overlap', [
          'Yes, overlapping makes it stronger',
          'Yes, only gaps are a problem',
          'No, you must use different-sized blocks',
        ]),
        celebrationExplanation: 'Great eye! Accurate measurement needs NO gaps and NO overlaps!',
      },
    ]);

    const short3 = randInt(3, 6);
    const diff3 = randInt(2, 5);
    const long3 = short3 + diff3;
    const c3 = uniqueNumChoices(diff3, { min: 1, suffix: ' cubes' });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Count the equal ${unit1} lined up end-to-end under the ${obj1}. How long is the ${obj1}?`,
        visualModelText: `${obj1}: ${'='.repeat(len1 * 3)}\n${Array.from({ length: len1 }, (_, i) => `[${i + 1}]`).join('')}`,
        ...c1,
        celebrationExplanation: `Awesome measuring! Exactly ${len1} ${unit1} fit end-to-end!`,
      },
      {
        label: 'Skill Practice',
        ...ruleBank[0],
      },
      {
        label: 'Word Problem',
        question: `A pencil is ${long3} cubes long and an eraser is ${short3} cubes long. How many cubes LONGER is the pencil than the eraser?`,
        visualModelText: `Pencil: ${long3} cubes  |  Eraser: ${short3} cubes  |  Difference = ?`,
        ...c3,
        celebrationExplanation: `Super comparing! ${long3} − ${short3} = ${diff3} cubes longer!`,
      },
    ];
  },

  grade1_picture_graphs() {
    const a = randInt(4, 8);
    const b = randInt(2, 6);
    const c = randInt(1, 5);
    const big = Math.max(a, b);
    const small = Math.min(a, b);
    const diff = big - small;
    const bigName = a >= b ? 'Dogs' : 'Cats';
    const smallName = a >= b ? 'Cats' : 'Dogs';

    // Ensure a !== b for clean "how many more"
    const dogs = a === b ? a + 1 : a;
    const cats = b;
    const fish = c;
    const hiName = dogs > cats ? 'Dogs' : 'Cats';
    const loName = dogs > cats ? 'Cats' : 'Dogs';
    const hiVal = Math.max(dogs, cats);
    const loVal = Math.min(dogs, cats);
    const diff2 = hiVal - loVal;

    const g1 = randInt(3, 7);
    const g2 = randInt(2, 6);
    const g3 = randInt(2, 5);
    const total3 = g1 + g2 + g3;

    return [
      {
        label: 'Visual Warm-Up',
        question: 'Look at the Favorite Pet picture graph (each icon = 1 vote). How many students chose Cats?',
        visualModelText: `Dogs: ${'🐶'.repeat(dogs)} (${dogs})\nCats: ${'🐱'.repeat(cats)} (${cats})\nFish: ${'🐟'.repeat(fish)} (${fish})`,
        ...uniqueNumChoices(cats, { min: 1 }),
        celebrationExplanation: `Purr-fect! Counting the cat icons shows ${cats} votes for Cats!`,
      },
      {
        label: 'Skill Practice',
        question: `In a class vote, ${hiVal} kids chose ${hiName} and ${loVal} kids chose ${loName}. How many MORE kids chose ${hiName} than ${loName}?`,
        visualModelText: `${hiName}: ${hiVal}   −   ${loName}: ${loVal}   =   ?`,
        ...uniqueNumChoices(diff2, { min: 1 }),
        celebrationExplanation: `Spot on! ${hiVal} − ${loVal} = ${diff2} more votes!`,
      },
      {
        label: 'Word Problem',
        question: `On the Favorite Snack graph, ${g1} kids picked Apples, ${g2} picked Cookies, and ${g3} picked Cupcakes. How many kids voted IN ALL?`,
        visualModelText: `Apples: ${g1}  |  Cookies: ${g2}  |  Cupcakes: ${g3}`,
        ...uniqueNumChoices(total3, { min: 5 }),
        celebrationExplanation: `Great graph reading! ${g1} + ${g2} + ${g3} = ${total3} total votes!`,
      },
    ];
  },

  grade1_2d_3d_attributes() {
    const k = pick(KID_NAMES);
    const bank = shuffle([
      {
        question: 'Which clue is a DEFINING attribute that is ALWAYS true for every triangle?',
        visualModelText: '🔺  Big, small, red, green, or tilted!',
        ...uniqueTextChoices('Closed with 3 straight sides and 3 corners', [
          'Always painted red',
          'Always points straight up',
          'Always bigger than a square',
        ]),
        celebrationExplanation: 'Awesome! Being closed with 3 straight sides and 3 corners defines every triangle!',
      },
      {
        question: 'Which clue is a DEFINING attribute of EVERY rectangle?',
        visualModelText: '+---------+\n|         |\n+---------+',
        ...uniqueTextChoices('4 straight sides and 4 square corners', [
          'Always colored blue',
          'Always lies flat sideways',
          'Always has 3 pointy corners',
        ]),
        celebrationExplanation: 'Spot on! 4 straight sides and 4 square corners define all rectangles!',
      },
      {
        question: `${k} rotated a square tile sideways so a corner pointed straight up. Is the tile still a square?`,
        visualModelText: '⬜  turned sideways →  ◇',
        ...uniqueTextChoices('Yes, turning never changes its 4 equal sides or square corners', [
          'No, turning it makes it a triangle',
          'No, squares cannot be tilted',
          'Only if it is painted yellow',
        ]),
        celebrationExplanation: 'Smart geometry! Rotating a shape never changes its defining attributes!',
      },
      {
        question: 'Which attribute is a NON-DEFINING clue (it does NOT decide what shape something is)?',
        visualModelText: 'Sides • Corners • Flat Faces • Color',
        ...uniqueTextChoices('Color', ['Number of straight sides', 'Number of corners', 'Being a closed shape']),
        celebrationExplanation: 'Yes! Any shape can be any color—color is non-defining!',
      },
      {
        question: `${k} holds a wooden cube block. How many flat square faces define EVERY cube?`,
        visualModelText: '🎲  Count the flat square faces on a cube!',
        ...uniqueNumChoices(6, { min: 2 }),
        celebrationExplanation: 'Spot on! Every cube has exactly 6 flat square faces!',
      },
    ]);
    return bank.slice(0, 3).map((p, idx) => ({
      label: idx === 0 ? 'Visual Warm-Up' : idx === 1 ? 'Skill Practice' : 'Word Problem',
      ...p,
    }));
  },

  grade1_halves_quarters() {
    const [k1, k2] = shuffle(KID_NAMES).slice(0, 2);
    const askHalf1 = pick([true, false]);
    const ans1 = askHalf1 ? 'One half' : 'One fourth (quarter)';
    const c1 = uniqueTextChoices(ans1, [
      'One half',
      'One fourth (quarter)',
      'One third',
      'Two wholes',
    ]);

    const snack2 = pick(['pizza', 'brownie', 'waffle', 'sandwich']);
    const askCount2 = pick([2, 4]);
    const ans2 = askCount2 === 2 ? '2 halves' : '4 quarters';
    const c2 = uniqueTextChoices(ans2, ['2 halves', '4 quarters', '3 halves', '1 quarter']);

    const snack3 = pick(['waffle', 'pancake', 'cookie', 'pie']);
    const askBigger = pick([true, false]);
    const ans3 = askBigger ? `${k1}'s piece (1/2)` : `${k2}'s piece (1/4)`;
    const c3 = uniqueTextChoices(ans3, [
      `${k1}'s piece (1/2)`,
      `${k2}'s piece (1/4)`,
      'Both pieces are equal',
      'Cannot compare them',
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: askHalf1
          ? 'A rectangle is cut into 2 EQUAL shares. What is one of those equal shares called?'
          : 'A square is cut into 4 EQUAL shares. What is one of those equal shares called?',
        visualModelText: askHalf1 ? '[  1/2  |  1/2  ]' : '[ 1/4 | 1/4 | 1/4 | 1/4 ]',
        ...c1,
        celebrationExplanation: askHalf1
          ? 'Fair sharing! 2 equal pieces are called HALVES!'
          : 'Fair sharing! 4 equal pieces are called FOURTHS or QUARTERS!',
      },
      {
        label: 'Skill Practice',
        question: `How many equal ${askCount2 === 2 ? 'halves' : 'quarters'} put back together make 1 whole ${snack2}?`,
        visualModelText: askCount2 === 2 ? '1/2 + 1/2 = 1 whole' : '1/4 + 1/4 + 1/4 + 1/4 = 1 whole',
        ...c2,
        celebrationExplanation: `Spot on! It takes ${ans2} to make 1 whole ${snack2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k1} cut a ${snack3} into 2 equal halves, and ${k2} cut an identical ${snack3} into 4 equal quarters. Whose single piece is ${askBigger ? 'BIGGER' : 'SMALLER'}?`,
        visualModelText: `${k1}: 1/2 of ${snack3}   vs.   ${k2}: 1/4 of ${snack3}`,
        ...c3,
        celebrationExplanation: `Smart slicing! More equal cuts make smaller slices, so 1/2 is BIGGER and 1/4 is SMALLER!`,
      },
    ];
  },
};
