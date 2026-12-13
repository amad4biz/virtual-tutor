/**
 * Grade 0 (Kindergarten) — 16 Mathematically-Verified Deterministic Problem Generators
 */

import {
  KID_NAMES,
  ITEMS,
  randInt,
  pick,
  shuffle,
  uniqueNumChoices,
  uniqueTextChoices,
  tenFrameAscii,
} from './helpers.js';

export const GRADE_0_GENERATORS = {
  grade0_counting_to_10() {
    const count1 = randInt(3, 9);
    const it1 = pick(ITEMS);
    const c1 = uniqueNumChoices(count1, { min: 1 });

    const missing = randInt(2, 9);
    const seqStart = Math.max(1, missing - 2);
    const seq = [seqStart, seqStart + 1, seqStart + 2, seqStart + 3, seqStart + 4].filter((n) => n <= 10);
    const seqDisplay = seq.map((n) => (n === missing ? '___' : String(n))).join(', ');
    const c2 = uniqueNumChoices(missing, { min: 1 });

    const k3 = pick(KID_NAMES);
    const start3 = randInt(3, 9);
    const next3 = start3 + 1;
    const it3 = pick(ITEMS);
    const c3 = uniqueNumChoices(next3, { min: 1 });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Count the ${it1.plural} inside the 10-frame. How many ${it1.plural} are there?`,
        visualModelText: tenFrameAscii(count1, it1.emoji),
        ...c1,
        celebrationExplanation: `Hoo-hoo! Counting each one carefully gives ${count1} ${it1.plural}!`,
      },
      {
        label: 'Skill Practice',
        question: `Which number is missing in this counting order?  ${seqDisplay}`,
        visualModelText: seq.map((n) => (n === missing ? '[ ? ]' : String(n))).join(' → '),
        ...c2,
        celebrationExplanation: `Spot on! ${missing} comes right after ${missing - 1} and right before ${missing + 1}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} lined up ${start3} ${it3.plural} in a neat row and added 1 more right after them. How many ${it3.plural} are in the row now?`,
        visualModelText: `${Array.from({ length: start3 }, (_, i) => i + 1).join(', ')}, ___`,
        ...c3,
        celebrationExplanation: `Awesome counting! One more than ${start3} is ${next3} ${it3.plural}!`,
      },
    ];
  },

  grade0_counting_to_20() {
    const extra1 = randInt(1, 9);
    const total1 = 10 + extra1;
    const it1 = pick(ITEMS);
    const c1 = uniqueNumChoices(total1, { min: 11 });

    const start2 = randInt(11, 18);
    const after2 = start2 + 1;
    const c2 = uniqueNumChoices(after2, { min: 11 });

    const k3 = pick(KID_NAMES);
    const extra3 = randInt(2, 9);
    const total3 = 10 + extra3;
    const it3 = pick(ITEMS);
    const c3 = uniqueNumChoices(total3, { min: 11 });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Count the full 10-frame plus the extra ${it1.plural}. How many ${it1.plural} are there in all?`,
        visualModelText: `Full 10-frame: [10 ${it1.emoji}]\nExtra: ${Array(extra1).fill(it1.emoji).join(' ')}`,
        ...c1,
        celebrationExplanation: `Awesome! 10 in the full frame plus ${extra1} extra makes ${total1}!`,
      },
      {
        label: 'Skill Practice',
        question: `What number comes right after ${start2} when counting in order?`,
        visualModelText: `${start2 - 1} → ${start2} → [ ? ] → ${start2 + 2}`,
        ...c2,
        celebrationExplanation: `Spot on! Counting forward from ${start2} brings us straight to ${after2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} put 10 ${it3.plural} in a red cup and ${extra3} more ${it3.plural} on a plate. How many ${it3.plural} does ${k3} have altogether?`,
        visualModelText: `10 ${it3.plural}  +  ${extra3} more ${it3.plural}  =  ?`,
        ...c3,
        celebrationExplanation: `Super counting! 10 and ${extra3} more equals ${total3} ${it3.plural}!`,
      },
    ];
  },

  grade0_matching_numbers_objects() {
    const n1 = randInt(4, 10);
    const it1 = pick(ITEMS);
    const rowTop = Array(Math.min(5, n1)).fill(it1.emoji).join(' ');
    const rowBot = n1 > 5 ? `\n${Array(n1 - 5).fill(it1.emoji).join(' ')}` : '';
    const c1 = uniqueNumChoices(n1, { min: 1 });

    const zeroOrSmall = pick([0, randInt(1, 5)]);
    const it2 = pick(ITEMS);
    const q2 =
      zeroOrSmall === 0
        ? `An empty basket has NO ${it2.plural} inside. Which number matches how many ${it2.plural} are in the basket?`
        : `Count the ${it2.plural} shown below. Which written number matches them?`;
    const vis2 = zeroOrSmall === 0 ? '[   empty basket   ]' : Array(zeroOrSmall).fill(it2.emoji).join(' ');
    const c2 = uniqueNumChoices(zeroOrSmall, { min: 0 });

    const k3 = pick(KID_NAMES);
    const extra3 = randInt(1, 9);
    const total3 = 10 + extra3;
    const it3 = pick(ITEMS);
    const c3 = uniqueNumChoices(total3, { min: 10 });

    return [
      {
        label: 'Visual Warm-Up',
        question: `How many ${it1.plural} are pictured below? Choose the matching numeral.`,
        visualModelText: `${rowTop}${rowBot}`,
        ...c1,
        celebrationExplanation: `Great matching! There are exactly ${n1} ${it1.plural}!`,
      },
      {
        label: 'Skill Practice',
        question: q2,
        visualModelText: vis2,
        ...c2,
        celebrationExplanation:
          zeroOrSmall === 0
            ? 'Spot on! Zero (0) means none at all!'
            : `Awesome! You counted ${zeroOrSmall} ${zeroOrSmall === 1 ? it2.singular : it2.plural}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} has 1 full tray of 10 ${it3.plural} and ${extra3} extra ${extra3 === 1 ? it3.singular : it3.plural} beside it. Which number matches all of ${k3}'s ${it3.plural}?`,
        visualModelText: `Tray: [10 ${it3.emoji}]  +  Extra: ${Array(extra3).fill(it3.emoji).join(' ')}`,
        ...c3,
        celebrationExplanation: `Hoo-hoo! 10 plus ${extra3} matches the numeral ${total3}!`,
      },
    ];
  },

  grade0_comparing_groups() {
    const [itA, itB] = shuffle(ITEMS).slice(0, 2);
    const a1 = randInt(3, 9);
    let b1 = randInt(2, 9);
    while (b1 === a1) b1 = randInt(2, 9);
    const moreAns = a1 > b1 ? `${itA.plural} (${a1})` : `${itB.plural} (${b1})`;
    const c1 = uniqueTextChoices(moreAns, [
      `${itA.plural} (${a1})`,
      `${itB.plural} (${b1})`,
      'They are equal',
      'Neither group',
    ]);

    const [kA, kB] = shuffle(KID_NAMES).slice(0, 2);
    const eqCount = randInt(3, 8);
    const it2 = pick(ITEMS);
    const c2 = uniqueTextChoices('They are equal', [
      `${kA} has more`,
      `${kB} has more`,
      `${kA} has fewer`,
    ]);

    const [itC, itD] = shuffle(ITEMS).slice(0, 2);
    const a3 = randInt(2, 8);
    let b3 = randInt(2, 8);
    while (b3 === a3) b3 = randInt(2, 8);
    const fewerAns = a3 < b3 ? `${itC.plural} (${a3})` : `${itD.plural} (${b3})`;
    const c3 = uniqueTextChoices(fewerAns, [
      `${itC.plural} (${a3})`,
      `${itD.plural} (${b3})`,
      'They are equal',
      `Both have ${a3 + b3}`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: 'Look at the two groups below. Which group has MORE?',
        visualModelText: `${itA.plural}: ${Array(a1).fill(itA.emoji).join(' ')} (${a1})\n${itB.plural}: ${Array(b1).fill(itB.emoji).join(' ')} (${b1})`,
        ...c1,
        celebrationExplanation: `Awesome comparing! ${Math.max(a1, b1)} is MORE than ${Math.min(a1, b1)}!`,
      },
      {
        label: 'Skill Practice',
        question: `${kA} has ${eqCount} ${it2.plural} and ${kB} has ${eqCount} ${it2.plural}. How do their two groups compare?`,
        visualModelText: `${kA}: ${Array(eqCount).fill(it2.emoji).join(' ')}\n${kB}: ${Array(eqCount).fill(it2.emoji).join(' ')}`,
        ...c2,
        celebrationExplanation: `Spot on! Both have ${eqCount} ${it2.plural}, so the groups are EQUAL!`,
      },
      {
        label: 'Word Problem',
        question: `A picnic basket holds ${a3} ${itC.plural} and ${b3} ${itD.plural}. Which snack has FEWER pieces?`,
        visualModelText: `${itC.plural}: ${a3} ${itC.emoji}  |  ${itD.plural}: ${b3} ${itD.emoji}`,
        ...c3,
        celebrationExplanation: `Great job! ${Math.min(a3, b3)} is less than ${Math.max(a3, b3)}, so ${fewerAns} has FEWER!`,
      },
    ];
  },

  grade0_comparing_written_numbers() {
    const [x1, y1] = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, 2);
    const big1 = Math.max(x1, y1);
    const c1 = uniqueTextChoices(String(big1), [String(Math.min(x1, y1)), 'They are equal', '0']);

    const [x2, y2] = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, 2);
    const small2 = Math.min(x2, y2);
    const c2 = uniqueTextChoices(String(small2), [String(Math.max(x2, y2)), 'They are equal', '10']);

    const [k1, k2] = shuffle(KID_NAMES).slice(0, 2);
    const [x3, y3] = shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, 2);
    const winner = x3 > y3 ? `${k1} (${x3})` : `${k2} (${y3})`;
    const loser = x3 > y3 ? `${k2} (${y3})` : `${k1} (${x3})`;
    const c3 = uniqueTextChoices(winner, [loser, 'They tied', `Both drew ${x3 + y3}`]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Compare the two written numbers: ${x1} and ${y1}. Which number is GREATER?`,
        visualModelText: `Number line: 1  2  3  4  5  6  7  8  9  10   (Compare ${x1} & ${y1})`,
        ...c1,
        celebrationExplanation: `Awesome! ${big1} comes farther right on the number line, so ${big1} is greater!`,
      },
      {
        label: 'Skill Practice',
        question: `Which written number is LESS: ${x2} or ${y2}?`,
        visualModelText: `Compare:  [ ${x2} ]   vs.   [ ${y2} ]`,
        ...c2,
        celebrationExplanation: `Spot on! ${small2} comes earlier when counting, so ${small2} is LESS!`,
      },
      {
        label: 'Word Problem',
        question: `${k1} picked number card ${x3} and ${k2} picked number card ${y3}. Who picked the GREATER number?`,
        visualModelText: `${k1}: [ ${x3} ]   vs.   ${k2}: [ ${y3} ]`,
        ...c3,
        celebrationExplanation: `Hoo-hoo! ${Math.max(x3, y3)} is greater than ${Math.min(x3, y3)}, so ${winner} wins!`,
      },
    ];
  },

  grade0_number_bonds_5() {
    const [a1, a2, a3] = shuffle([1, 2, 3, 4]).slice(0, 3);
    const it1 = pick(ITEMS);
    const k3 = pick(KID_NAMES);
    const c1 = uniqueNumChoices(5 - a1, { min: 0 });
    const c2 = uniqueNumChoices(5 - a2, { min: 0 });
    const c3 = uniqueNumChoices(5 - a3, { min: 0 });

    const frame5 = (filled, emoji) =>
      Array.from({ length: 5 }, (_, i) => (i < filled ? `[${emoji}]` : '[  ]')).join('');

    return [
      {
        label: 'Visual Warm-Up',
        question: `Look at the 5-frame: ${a1} ${a1 === 1 ? it1.singular : it1.plural} are inside. How many MORE make 5?`,
        visualModelText: frame5(a1, it1.emoji),
        ...c1,
        celebrationExplanation: `High-five! ${a1} + ${5 - a1} = 5!`,
      },
      {
        label: 'Skill Practice',
        question: `Complete the number bond to make 5:  ${a2} + ___ = 5`,
        visualModelText: `   ( 5 )\n   /   \\\n (${a2})   ( ? )`,
        ...c2,
        celebrationExplanation: `Spot on! ${a2} and ${5 - a2} are partners that make 5!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} has 5 crayons altogether. ${a3} ${a3 === 1 ? 'crayon is' : 'crayons are'} red and the rest are blue. How many crayons are blue?`,
        visualModelText: `Red: ${a3}  +  Blue: ?  =  5 crayons`,
        ...c3,
        celebrationExplanation: `Colorful math! ${a3} red + ${5 - a3} blue = 5 crayons!`,
      },
    ];
  },

  grade0_adding_within_5() {
    const validPairs = [
      [1, 1],
      [1, 2],
      [2, 1],
      [2, 2],
      [1, 3],
      [3, 1],
      [2, 3],
      [3, 2],
      [1, 4],
      [4, 1],
    ];
    const [p1, p2, p3] = shuffle(validPairs).slice(0, 3);
    const it1 = pick(ITEMS);
    const it2 = pick(ITEMS);
    const k3 = pick(KID_NAMES);
    const it3 = pick(ITEMS);

    const c1 = uniqueNumChoices(p1[0] + p1[1], { min: 1 });
    const c2 = uniqueNumChoices(p2[0] + p2[1], { min: 1 });
    const c3 = uniqueNumChoices(p3[0] + p3[1], { min: 1 });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Put the two groups of ${it1.plural} together. What is ${p1[0]} + ${p1[1]}?`,
        visualModelText: `${Array(p1[0]).fill(it1.emoji).join(' ')}   +   ${Array(p1[1]).fill(it1.emoji).join(' ')}`,
        ...c1,
        celebrationExplanation: `Awesome! ${p1[0]} + ${p1[1]} = ${p1[0] + p1[1]} ${it1.plural}!`,
      },
      {
        label: 'Skill Practice',
        question: `Solve:  ${p2[0]} + ${p2[1]} = ?`,
        visualModelText: `${Array(p2[0]).fill(it2.emoji).join(' ')}  +  ${Array(p2[1]).fill(it2.emoji).join(' ')}`,
        ...c2,
        celebrationExplanation: `Spot on! ${p2[0]} plus ${p2[1]} equals ${p2[0] + p2[1]}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} had ${p3[0]} ${p3[0] === 1 ? it3.singular : it3.plural} and found ${p3[1]} more ${p3[1] === 1 ? it3.singular : it3.plural}. How many does ${k3} have altogether?`,
        visualModelText: `${p3[0]} ${it3.emoji}  +  ${p3[1]} ${it3.emoji}  =  ?`,
        ...c3,
        celebrationExplanation: `Hoo-hoo! ${p3[0]} + ${p3[1]} = ${p3[0] + p3[1]} ${it3.plural} in all!`,
      },
    ];
  },

  grade0_subtracting_within_5() {
    const validSubs = [
      [5, 1],
      [5, 2],
      [5, 3],
      [5, 4],
      [4, 1],
      [4, 2],
      [4, 3],
      [3, 1],
      [3, 2],
      [2, 1],
    ];
    const [s1, s2, s3] = shuffle(validSubs).slice(0, 3);
    const it1 = pick(ITEMS);
    const it2 = pick(ITEMS);
    const k3 = pick(KID_NAMES);
    const it3 = pick(ITEMS);

    const ans1 = s1[0] - s1[1];
    const ans2 = s2[0] - s2[1];
    const ans3 = s3[0] - s3[1];

    return [
      {
        label: 'Visual Warm-Up',
        question: `There were ${s1[0]} ${it1.plural} and ${s1[1]} ${s1[1] === 1 ? 'was' : 'were'} taken away. How many are left?`,
        visualModelText: `${Array(ans1).fill(it1.emoji).join(' ')}   (${Array(s1[1]).fill('❌').join(' ')} taken away)`,
        ...uniqueNumChoices(ans1, { min: 0 }),
        celebrationExplanation: `Great job! ${s1[0]} − ${s1[1]} = ${ans1} left!`,
      },
      {
        label: 'Skill Practice',
        question: `Solve:  ${s2[0]} − ${s2[1]} = ?`,
        visualModelText: `Start with ${s2[0]} ${it2.emoji}, cross out ${s2[1]}`,
        ...uniqueNumChoices(ans2, { min: 0 }),
        celebrationExplanation: `Spot on! ${s2[0]} take away ${s2[1]} leaves ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} had ${s3[0]} ${it3.plural} on a plate and gave ${s3[1]} to a friend. How many ${it3.plural} does ${k3} have left?`,
        visualModelText: `${s3[0]} ${it3.plural}  −  ${s3[1]} given away  =  ?`,
        ...uniqueNumChoices(ans3, { min: 0 }),
        celebrationExplanation: `Kind sharing! ${s3[0]} − ${s3[1]} = ${ans3} left!`,
      },
    ];
  },

  grade0_teen_numbers() {
    const [e1, e2, e3] = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3);
    const it1 = pick(ITEMS);
    const k3 = pick(KID_NAMES);
    const it3 = pick(ITEMS);

    return [
      {
        label: 'Visual Warm-Up',
        question: `What teen number is made from 1 full group of 10 and ${e1} extra ${e1 === 1 ? 'one' : 'ones'}?`,
        visualModelText: `[10 ${it1.emoji}]  +  ${Array(e1).fill(it1.emoji).join(' ')}`,
        ...uniqueNumChoices(10 + e1, { min: 11 }),
        celebrationExplanation: `Hoo-hoo! 10 + ${e1} = ${10 + e1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Break ${10 + e2} into 10 and some more:  ${10 + e2} = 10 + ___`,
        visualModelText: `${10 + e2}  =  10  +  ?`,
        ...uniqueNumChoices(e2, { min: 1 }),
        celebrationExplanation: `Spot on! ${10 + e2} is 1 full ten plus ${e2} extra ones!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} filled a box with 10 ${it3.plural} and placed ${e3} more ${e3 === 1 ? it3.singular : it3.plural} next to the box. How many ${it3.plural} does ${k3} have in all?`,
        visualModelText: `10 ${it3.plural}  +  ${e3} extra  =  ?`,
        ...uniqueNumChoices(10 + e3, { min: 11 }),
        celebrationExplanation: `Super! 10 and ${e3} more equals ${10 + e3} ${it3.plural}!`,
      },
    ];
  },

  grade0_skip_counting_tens() {
    const groups1 = randInt(3, 8);
    const total1 = groups1 * 10;
    const it1 = pick(ITEMS);

    const missIdx = randInt(2, 8); // 20..80
    const missVal = missIdx * 10;
    const seqStart = Math.max(10, (missIdx - 2) * 10);
    const seq = [seqStart, seqStart + 10, seqStart + 20, seqStart + 30, seqStart + 40].filter((n) => n <= 100);

    const k3 = pick(KID_NAMES);
    const bags3 = randInt(4, 10);
    const total3 = bags3 * 10;
    const it3 = pick(ITEMS);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Skip count by 10s to count all ${groups1} bundles of ${it1.plural}. How many are there in all?`,
        visualModelText: Array(groups1).fill(`[10 ${it1.emoji}]`).join(' '),
        ...uniqueNumChoices(total1, { min: 10, step: 10 }),
        celebrationExplanation: `Awesome! ${groups1} tens = ${total1} ${it1.plural}!`,
      },
      {
        label: 'Skill Practice',
        question: `Which number is missing when skip counting by 10s?  ${seq.map((n) => (n === missVal ? '___' : n)).join(', ')}`,
        visualModelText: seq.map((n) => (n === missVal ? '[ ? ]' : n)).join(' → '),
        ...uniqueNumChoices(missVal, { min: 10, step: 10 }),
        celebrationExplanation: `Spot on! After ${missVal - 10} comes ${missVal} when counting by 10s!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} has ${bags3} bags with 10 ${it3.plural} inside each bag. How many ${it3.plural} does ${k3} have altogether?`,
        visualModelText: `${bags3} bags × 10 ${it3.plural} = ?`,
        ...uniqueNumChoices(total3, { min: 10, step: 10 }),
        celebrationExplanation: `Zooming by tens! ${bags3} tens make ${total3} ${it3.plural}!`,
      },
    ];
  },

  grade0_counting_forward_any() {
    const s1 = randInt(4, 14);
    const ans1 = `${s1 + 1}, ${s1 + 2}, ${s1 + 3}`;
    const c1 = uniqueTextChoices(ans1, [
      `${s1}, ${s1 + 1}, ${s1 + 2}`,
      `${s1 - 1}, ${s1 - 2}, ${s1 - 3}`,
      `${s1 + 2}, ${s1 + 3}, ${s1 + 4}`,
    ]);

    const s2 = randInt(12, 28);
    const ans2 = `${s2 + 1}, ${s2 + 2}`;
    const c2 = uniqueTextChoices(ans2, [
      `${s2 - 1}, ${s2 - 2}`,
      `${s2}, ${s2 + 1}`,
      `${s2 + 2}, ${s2 + 3}`,
    ]);

    const k3 = pick(KID_NAMES);
    const s3 = randInt(15, 45);
    const steps3 = randInt(2, 4);
    const end3 = s3 + steps3;
    const c3 = uniqueNumChoices(end3, { min: s3 });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Start at ${s1} and count forward 3 numbers. Which numbers come next?`,
        visualModelText: `${s1}  →  ___, ___, ___`,
        ...c1,
        celebrationExplanation: `Awesome! Starting at ${s1} and counting forward gives ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Start counting forward from ${s2}. What are the next two numbers?`,
        visualModelText: `${s2}  →  [ ? ],  [ ? ]`,
        ...c2,
        celebrationExplanation: `Spot on! The two numbers right after ${s2} are ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} is on page ${s3} of a storybook and reads ${steps3} more pages in order. What page number does ${k3} finish on?`,
        visualModelText: `${s3}  →  count forward ${steps3} pages  →  ?`,
        ...c3,
        celebrationExplanation: `Great reading! Counting forward ${steps3} from ${s3} lands right on page ${end3}!`,
      },
    ];
  },

  grade0_3d_shapes() {
    const k = pick(KID_NAMES);
    const bank = shuffle([
      {
        question: 'A basketball is round in every direction and has 0 flat faces. Which 3D shape is a basketball?',
        visualModelText: '🏀  Smooth and round all around!',
        ...uniqueTextChoices('Sphere', ['Cube', 'Cone', 'Cylinder']),
        celebrationExplanation: 'Swish! A completely round ball is a SPHERE!',
      },
      {
        question: 'Which 3D shape has 6 flat square faces just like a number die or wooden block?',
        visualModelText: '🎲  6 equal flat square faces!',
        ...uniqueTextChoices('Cube', ['Sphere', 'Cone', 'Cylinder']),
        celebrationExplanation: 'Spot on! A box with 6 square faces is a CUBE!',
      },
      {
        question: `${k} is eating ice cream out of a pointy waffle holder with a round circle at the open top. Which 3D shape is it?`,
        visualModelText: '🍦  1 flat circle end + 1 pointy tip!',
        ...uniqueTextChoices('Cone', ['Cube', 'Sphere', 'Cylinder']),
        celebrationExplanation: 'Yum! A shape with 1 circle face and 1 pointy tip is a CONE!',
      },
      {
        question: `${k} stacked two soup cans on the shelf. Each can has 2 flat circular ends and a smooth curved middle. Which 3D shape is a soup can?`,
        visualModelText: '🥫  2 flat circles + curved side that rolls!',
        ...uniqueTextChoices('Cylinder', ['Cube', 'Sphere', 'Cone']),
        celebrationExplanation: 'Awesome spotting! A soup can is a CYLINDER!',
      },
      {
        question: 'Which 3D shape rolls smoothly in ANY direction without stopping on a flat face?',
        visualModelText: 'Rolls any way you push it!',
        ...uniqueTextChoices('Sphere', ['Cube', 'Cone', 'Cylinder']),
        celebrationExplanation: 'Yes! A sphere has no flat faces, so it rolls smoothly everywhere!',
      },
    ]);
    return bank.slice(0, 3).map((p, idx) => ({
      label: idx === 0 ? 'Visual Warm-Up' : idx === 1 ? 'Skill Practice' : 'Word Problem',
      ...p,
    }));
  },

  grade0_positional_words() {
    const k = pick(KID_NAMES);
    const bank = shuffle([
      {
        question: 'Look at the picture stack below. Where is the sun compared to the tree?',
        visualModelText: '   ☀️  (top)\n   🌳  (bottom)',
        ...uniqueTextChoices('Above the tree', ['Below the tree', 'Inside the tree', 'Behind the tree']),
        celebrationExplanation: 'Sunny work! The sun is higher up—ABOVE the tree!',
      },
      {
        question: 'Look at the two pictures side by side. Where is the apple compared to the book?',
        visualModelText: '🍎   📚',
        ...uniqueTextChoices('Beside the book', ['Above the book', 'Below the book', 'Inside the book']),
        celebrationExplanation: 'Spot on! Right next to means BESIDE the book!',
      },
      {
        question: `A butterfly hovers high in the air while a frog sits on the ground straight underneath it. Where is the frog compared to the butterfly?`,
        visualModelText: '🦋 (up high)\n🐸 (down low)',
        ...uniqueTextChoices('Below the butterfly', ['Above the butterfly', 'Beside the butterfly', 'On top of the butterfly']),
        celebrationExplanation: 'Ribbit! Down underneath means BELOW the butterfly!',
      },
      {
        question: `${k} is standing first in line, and a dog is standing right at ${k}'s back. Where is the dog compared to ${k}?`,
        visualModelText: `Line:  ${k} (front)  ←  🐶 (back)`,
        ...uniqueTextChoices(`Behind ${k}`, [`In front of ${k}`, `Above ${k}`, `Below ${k}`]),
        celebrationExplanation: `Woof! Standing at ${k}'s back means BEHIND ${k}!`,
      },
      {
        question: 'A cat is sitting right on the floor directly UNDER a wooden table. Which word tells where the cat is?',
        visualModelText: '🪑 Table (top)\n🐱 Cat (underneath)',
        ...uniqueTextChoices('Below the table', ['Above the table', 'Beside the table', 'On top of the table']),
        celebrationExplanation: 'Purr-fect! Directly under means BELOW the table!',
      },
    ]);
    return bank.slice(0, 3).map((p, idx) => ({
      label: idx === 0 ? 'Visual Warm-Up' : idx === 1 ? 'Skill Practice' : 'Word Problem',
      ...p,
    }));
  },

  grade0_combining_shapes() {
    const k = pick(KID_NAMES);
    const bank = shuffle([
      {
        question: 'Place 2 matching squares right next to each other touching along one full side. What new shape do they make?',
        visualModelText: '[   ][   ]  →  One long 4-sided shape!',
        ...uniqueTextChoices('Rectangle', ['Circle', 'Triangle', 'Sphere']),
        celebrationExplanation: 'Awesome building! Two squares side by side form a RECTANGLE!',
      },
      {
        question: 'How many small identical squares fit together in a 2-by-2 grid to build one larger square?',
        visualModelText: '[ ][ ]\n[ ][ ]',
        ...uniqueNumChoices(4, { min: 2 }),
        celebrationExplanation: 'Spot on! 2 on top and 2 on the bottom makes 4 small squares!',
      },
      {
        question: `${k} put 2 identical right triangles together along their slanted edges to make a shape with 4 equal sides and 4 square corners. What shape did ${k} build?`,
        visualModelText: '+---+\n| / |\n+---+',
        ...uniqueTextChoices('Square', ['Circle', 'Oval', 'Hexagon']),
        celebrationExplanation: 'Super puzzle! Two matching right triangles team up to build a SQUARE!',
      },
      {
        question: `${k} glued 3 matching squares in one straight row to make a long hallway tile. What shape is the long hallway tile?`,
        visualModelText: '[  ][  ][  ]',
        ...uniqueTextChoices('Rectangle', ['Triangle', 'Circle', 'Pentagon']),
        celebrationExplanation: 'Great job! Three squares lined up in a row build a long RECTANGLE!',
      },
      {
        question: 'If you place 2 matching triangles together to build a 4-sided diamond (rhombus), how many triangles did you use?',
        visualModelText: '🔺 + 🔻 = ♦️',
        ...uniqueNumChoices(2, { min: 1 }),
        celebrationExplanation: 'Sparkling! Two triangles join together to make a rhombus!',
      },
    ]);
    return bank.slice(0, 3).map((p, idx) => ({
      label: idx === 0 ? 'Visual Warm-Up' : idx === 1 ? 'Skill Practice' : 'Word Problem',
      ...p,
    }));
  },

  grade0_measurement_compare() {
    const [k1, k2] = shuffle(KID_NAMES).slice(0, 2);
    const lenA = randInt(5, 9);
    const lenB = randInt(2, lenA - 1);
    const c1 = uniqueTextChoices('Blue ribbon', ['Red ribbon', 'Both are equal', 'Cannot tell']);

    const heavyPairs = [
      { heavy: 'Watermelon', light: 'Feather', hEmoji: '🍉', lEmoji: '🪶' },
      { heavy: 'Bowling ball', light: 'Balloon', hEmoji: '🎳', lEmoji: '🎈' },
      { heavy: 'Brick', light: 'Pencil', hEmoji: '🧱', lEmoji: '✏️' },
      { heavy: 'Elephant', light: 'Butterfly', hEmoji: '🐘', lEmoji: '🦋' },
    ];
    const hp = pick(heavyPairs);
    const askHeavy = pick([true, false]);
    const c2 = uniqueTextChoices(askHeavy ? hp.heavy : hp.light, [
      askHeavy ? hp.light : hp.heavy,
      'They weigh the same',
      'Neither has weight',
    ]);

    const hA = randInt(6, 10);
    const hB = randInt(2, hA - 1);
    const askTaller = pick([true, false]);
    const ans3 = askTaller ? `${k1}'s tower (${hA})` : `${k2}'s tower (${hB})`;
    const c3 = uniqueTextChoices(ans3, [
      askTaller ? `${k2}'s tower (${hB})` : `${k1}'s tower (${hA})`,
      'Both are the same height',
      'Neither tower',
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: 'Look at the two ribbons lined up at the left edge. Which ribbon is LONGER?',
        visualModelText: `Blue: ${'🟦'.repeat(lenA)} (${lenA} blocks)\nRed:  ${'🟥'.repeat(lenB)} (${lenB} blocks)`,
        ...c1,
        celebrationExplanation: `Awesome! The blue ribbon is ${lenA} blocks long, which is longer than ${lenB} blocks!`,
      },
      {
        label: 'Skill Practice',
        question: `Which object is ${askHeavy ? 'HEAVIER' : 'LIGHTER'}: a ${hp.heavy.toLowerCase()} or a ${hp.light.toLowerCase()}?`,
        visualModelText: `${hp.hEmoji} ${hp.heavy}   vs.   ${hp.lEmoji} ${hp.light}`,
        ...c2,
        celebrationExplanation: `Spot on! A ${hp.heavy.toLowerCase()} is heavier and a ${hp.light.toLowerCase()} is lighter!`,
      },
      {
        label: 'Word Problem',
        question: `${k1} built a block tower ${hA} blocks tall, and ${k2} built a tower ${hB} blocks tall. Whose tower is ${askTaller ? 'TALLER' : 'SHORTER'}?`,
        visualModelText: `${k1}: ${hA} blocks  |  ${k2}: ${hB} blocks`,
        ...c3,
        celebrationExplanation: `Great comparing! ${hA} > ${hB}, so ${ans3} is ${askTaller ? 'TALLER' : 'SHORTER'}!`,
      },
    ];
  },

  grade0_sorting_counting() {
    const [itA, itB, itC] = shuffle(ITEMS).slice(0, 3);
    const cntA = randInt(3, 6);
    const cntB = randInt(1, 4);
    const pile1 = shuffle([...Array(cntA).fill(itA.emoji), ...Array(cntB).fill(itB.emoji)]).join(' ');
    const c1 = uniqueNumChoices(cntA, { min: 1 });

    const m1 = randInt(4, 7);
    const m2 = randInt(1, m1 - 1);
    const pile2 = shuffle([...Array(m1).fill(itA.emoji), ...Array(m2).fill(itC.emoji)]).join(' ');
    const c2 = uniqueTextChoices(`${itA.plural} (${m1})`, [
      `${itC.plural} (${m2})`,
      'They are equal',
      `${itB.plural} (0)`,
    ]);

    const k3 = pick(KID_NAMES);
    const [v1, v2, v3] = shuffle([2, 4, 6]);
    const minVal = Math.min(v1, v2, v3);
    const labels3 = [
      { name: 'Cars', val: v1, emoji: '🚗' },
      { name: 'Blocks', val: v2, emoji: '🧱' },
      { name: 'Balls', val: v3, emoji: '⚽' },
    ];
    const fewest = labels3.find((x) => x.val === minVal);
    const c3 = uniqueTextChoices(`${fewest.name} (${fewest.val})`, [
      ...labels3.filter((x) => x !== fewest).map((x) => `${x.name} (${x.val})`),
      'All groups are equal',
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Sort the mixed pile below in your head. How many ${itA.plural.toUpperCase()} are there?`,
        visualModelText: pile1,
        ...c1,
        celebrationExplanation: `Super sorting! There are ${cntA} ${itA.plural} in the pile!`,
      },
      {
        label: 'Skill Practice',
        question: 'Look at the mixed group below. Which kind appears the MOST times?',
        visualModelText: pile2,
        ...c2,
        celebrationExplanation: `Spot on! ${m1} ${itA.plural} is more than ${m2} ${itC.plural}!`,
      },
      {
        label: 'Word Problem',
        question: `${k3} sorted a toy bin into ${v1} cars, ${v2} blocks, and ${v3} balls. Which group has the FEWEST toys?`,
        visualModelText: labels3.map((x) => `${x.name}: ${x.emoji.repeat(x.val)} (${x.val})`).join('\n'),
        ...c3,
        celebrationExplanation: `Great organizing! ${fewest.name} (${fewest.val}) is the smallest group!`,
      },
    ];
  },
};
