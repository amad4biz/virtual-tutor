/**
 * Dynamic Mathematically-Verified Grade 6 Math Problem Generators (16 Extra Skills)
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

function trimDec(n, places = 3) {
  return String(Number(Number(n).toFixed(places)));
}

function fmtSigned(n) {
  return n < 0 ? `−${Math.abs(n)}` : String(n);
}

function uniqueFracTextChoices(correctNum, correctDen, extras = [], { suffix = '' } = {}) {
  const fmt = (n, d) => `${formatFrac(n, d)}${suffix}`;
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
    [correctNum + correctDen, correctDen],
  ];
  for (const [fn, fd] of fallbacks) {
    if (set.size >= 4) break;
    tryAdd(fn, fd);
  }
  let bump = 3;
  while (set.size < 4) {
    tryAdd(correctNum + bump, correctDen);
    bump++;
  }
  return { choices: shuffle([...set]), correctChoice: correctStr };
}

export const GRADE_6_GENERATORS = {
  grade6_ratio_tables_tape() {
    // 1. Visual Warm-Up: Equivalent ratio to a : b
    const pairs = [
      [2, 3],
      [3, 4],
      [2, 5],
      [3, 5],
      [4, 5],
      [3, 7],
    ];
    const [a1, b1] = pick(pairs);
    const k1 = randInt(2, 5);
    const correctRatio = `${a1 * k1} : ${b1 * k1}`;
    const c1 = uniqueTextChoices(correctRatio, [
      `${a1 * k1} : ${b1 * k1 + 1}`,
      `${a1 + k1} : ${b1 + k1}`,
      `${a1 * (k1 + 1)} : ${b1 * k1}`,
      `${a1 * k1 + 2} : ${b1 * k1 + 1}`,
    ]);

    // 2. Skill Practice: Ratio table missing value
    const [a2, b2] = pick(pairs);
    const k2 = randInt(3, 7);
    const targetA = a2 * k2;
    const ans2 = b2 * k2;
    const c2 = uniqueNumChoices(ans2, { min: 2, step: b2, suffix: ' cups' });

    // 3. Word Problem: Tape diagram given total
    const [pA, pB] = pick([
      [3, 2],
      [4, 3],
      [5, 2],
      [3, 4],
      [2, 5],
    ]);
    const unitVal = randInt(3, 8);
    const total = (pA + pB) * unitVal;
    const ans3 = pA * unitVal;
    const c3 = uniqueNumChoices(ans3, { min: 2, step: unitVal, suffix: ' students' });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Which ratio is equivalent to ${a1} : ${b1}?`,
        visualModelText: `${a1} : ${b1}  ->  multiply BOTH terms by the same number!`,
        ...c1,
        celebrationExplanation: `Spot on! Multiplying both terms by ${k1} gives ${correctRatio}!`,
      },
      {
        label: 'Skill Practice',
        question: `In a paint ratio table of ${a2} cups blue to ${b2} cups yellow, how many cups of yellow paint pair with ${targetA} cups of blue paint?`,
        visualModelText: `Blue: ${a2} -> ${targetA} (×${k2})  |  Yellow: ${b2} -> ? (×${k2})`,
        ...c2,
        celebrationExplanation: `Ratio table pro! ${b2} × ${k2} = ${ans2} cups of yellow paint!`,
      },
      {
        label: 'Word Problem',
        question: `A coding club has girls and boys in a ${pA} : ${pB} ratio. If there are ${total} students total, how many girls are in the club?`,
        visualModelText: `Total parts = ${pA} + ${pB} = ${pA + pB}  ->  1 part = ${total} ÷ ${pA + pB} = ${unitVal}`,
        ...c3,
        celebrationExplanation: `Tape diagram star! Each part is ${unitVal}, so ${pA} parts = ${pA} × ${unitVal} = ${ans3} students!`,
      },
    ];
  },

  grade6_ratio_unit_conversions() {
    // 1. Visual Warm-Up: Pounds -> Ounces or Gallons -> Quarts
    const conv1 = pick([
      { big: 'pounds', small: 'oz', rate: 16, qty: randInt(2, 6), label: '1 lb = 16 oz' },
      { big: 'gallons', small: 'qt', rate: 4, qty: randInt(4, 12), label: '1 gal = 4 qt' },
      { big: 'feet', small: 'in', rate: 12, qty: randInt(3, 9), label: '1 ft = 12 in' },
    ]);
    const ans1 = conv1.qty * conv1.rate;
    const c1 = uniqueNumChoices(ans1, { min: 4, step: conv1.rate, suffix: ` ${conv1.small}` });

    // 2. Skill Practice: Meters -> Kilometers (decimal) or Grams -> Kilograms
    const conv2 = pick([
      { small: 'meters', big: 'km', rate: 1000, tenths: randInt(15, 75), label: '1 km = 1,000 m' },
      { small: 'grams', big: 'kg', rate: 1000, tenths: randInt(12, 68), label: '1 kg = 1,000 g' },
      { small: 'centimeters', big: 'm', rate: 100, tenths: randInt(15, 85), label: '1 m = 100 cm' },
    ]);
    const smallVal2 = (conv2.tenths * conv2.rate) / 10;
    const ans2 = conv2.tenths / 10;
    const ans2Str = `${trimDec(ans2, 1)} ${conv2.big}`;
    const c2 = uniqueTextChoices(ans2Str, [
      `${trimDec(ans2 / 10, 2)} ${conv2.big}`,
      `${trimDec(ans2 * 10, 0)} ${conv2.big}`,
      `${trimDec(ans2 + 1, 1)} ${conv2.big}`,
      `${trimDec(Math.max(0.5, ans2 - 0.5), 1)} ${conv2.big}`,
    ]);

    // 3. Word Problem: Yards -> Feet or Minutes -> Seconds
    const kid = pick(KID_NAMES);
    const conv3 = pick([
      { from: 'gallons', to: 'quarts', rate: 4, qty: randInt(5, 11), item: '1-quart pitchers' },
      { from: 'yards', to: 'feet', rate: 3, qty: randInt(6, 14), item: '1-foot strips' },
      { from: 'pounds', to: 'ounces', rate: 16, qty: randInt(2, 5), item: '1-ounce packs' },
    ]);
    const ans3 = conv3.qty * conv3.rate;
    const c3 = uniqueNumChoices(ans3, { min: 4, step: conv3.rate });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Using ${conv1.label}, how many ${conv1.small} are in ${conv1.qty} ${conv1.big}?`,
        visualModelText: `1 : ${conv1.rate}  =  ${conv1.qty} : ?`,
        ...c1,
        celebrationExplanation: `Spot on! ${conv1.qty} × ${conv1.rate} = ${ans1} ${conv1.small}!`,
      },
      {
        label: 'Skill Practice',
        question: `Using ${conv2.label}, convert ${smallVal2} ${conv2.small} into ${conv2.big}.`,
        visualModelText: `${smallVal2} ÷ ${conv2.rate} = ?`,
        ...c2,
        celebrationExplanation: `Ratio conversion pro! ${smallVal2} ÷ ${conv2.rate} = ${ans2Str}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} has ${conv3.qty} ${conv3.from} of material (1 = ${conv3.rate} ${conv3.to}). How many ${conv3.item} can ${kid} make?`,
        visualModelText: `${conv3.qty} × ${conv3.rate} = ?`,
        ...c3,
        celebrationExplanation: `Awesome scaling! ${conv3.qty} × ${conv3.rate} = ${ans3} ${conv3.item}!`,
      },
    ];
  },

  grade6_dividing_fractions_by_fractions() {
    // 1. Visual Warm-Up: Clean whole-number quotient (a/b ÷ 1/c)
    const p1Opts = [
      [3, 4, 1, 8],
      [2, 3, 1, 6],
      [3, 5, 1, 10],
      [5, 6, 1, 12],
      [3, 4, 1, 12],
      [2, 3, 1, 9],
    ];
    const [a1, b1, c1n, d1] = pick(p1Opts);
    const q1 = (a1 * d1) / (b1 * c1n);
    const ch1 = uniqueNumChoices(q1, { min: 1 });

    // 2. Skill Practice: General fraction ÷ fraction -> simplified fraction or whole
    const p2Opts = [
      [3, 5, 3, 10],
      [4, 5, 2, 5],
      [3, 4, 2, 3],
      [5, 6, 5, 8],
      [2, 3, 4, 9],
      [7, 8, 7, 12],
      [4, 9, 2, 3],
    ];
    const [a2, b2, c2n, d2] = pick(p2Opts);
    const resN2 = a2 * d2;
    const resD2 = b2 * c2n;
    const ch2 = uniqueFracTextChoices(resN2, resD2, [
      [a2 * c2n, b2 * d2], // forgot to flip!
      [b2 * c2n, a2 * d2], // flipped first instead
      [resN2 + resD2, resD2],
    ]);

    // 3. Word Problem: Cutting a board of length a/b into c/d strips (exact whole number)
    const p3Opts = [
      [3, 4, 3, 8],
      [4, 5, 2, 15],
      [5, 6, 5, 12],
      [2, 3, 2, 9],
      [7, 8, 7, 16],
      [3, 5, 3, 20],
    ];
    const [a3, b3, c3n, d3] = pick(p3Opts);
    const q3 = (a3 * d3) / (b3 * c3n);
    const ch3 = uniqueNumChoices(q3, { min: 1, suffix: ' strips' });

    return [
      {
        label: 'Visual Warm-Up',
        question: `How many ${c1n}/${d1}-cup scoops fit inside ${a1}/${b1} cup? (${a1}/${b1} ÷ ${c1n}/${d1})`,
        visualModelText: `Keep-Change-Flip: ${a1}/${b1} × ${d1}/${c1n} = ${a1 * d1}/${b1 * c1n} = ?`,
        ...ch1,
        celebrationExplanation: `Spot on! ${a1}/${b1} × ${d1}/${c1n} = ${a1 * d1}/${b1 * c1n} = ${q1} full scoops!`,
      },
      {
        label: 'Skill Practice',
        question: `Divide and simplify: (${a2}/${b2}) ÷ (${c2n}/${d2}) = ?`,
        visualModelText: `Keep-Change-Flip: ${a2}/${b2} × ${d2}/${c2n} = ${resN2}/${resD2}`,
        ...ch2,
        celebrationExplanation: `Reciprocal pro! ${a2}/${b2} × ${d2}/${c2n} = ${resN2}/${resD2} = ${formatFrac(resN2, resD2)}!`,
      },
      {
        label: 'Word Problem',
        question: `A woodworker cuts a ${a3}/${b3}-meter board into equal strips measuring ${c3n}/${d3} meter each. How many strips can be cut?`,
        visualModelText: `${a3}/${b3} ÷ ${c3n}/${d3} = ${a3}/${b3} × ${d3}/${c3n} = ?`,
        ...ch3,
        celebrationExplanation: `Clean cut! ${a3}/${b3} × ${d3}/${c3n} = ${q3} strips!`,
      },
    ];
  },

  grade6_multi_digit_decimals() {
    // 1. Visual Warm-Up: Multi-digit decimal subtraction
    const a1 = randInt(1245, 2895);
    const b1 = randInt(415, a1 - 320);
    const ans1 = (a1 - b1) / 100;
    const c1 = uniqueNumChoices(ans1, { min: 0.5, step: 0.1, decimals: 2 });

    // 2. Skill Practice: x.yz × w.v (3 decimal places, trimmed)
    const a2 = pick([125, 145, 215, 235, 325, 165, 245]);
    const b2 = pick([12, 14, 16, 18, 22, 24]);
    const ans2 = (a2 * b2) / 1000;
    const ans2Str = trimDec(ans2, 3);
    const c2 = uniqueTextChoices(ans2Str, [
      trimDec(ans2 * 10, 2),
      trimDec(ans2 / 10, 4),
      trimDec(ans2 + 0.1, 3),
      trimDec(Math.max(0.1, ans2 - 0.1), 3),
    ]);

    // 3. Word Problem: Decimal division (distance ÷ time)
    const timeTenths = pick([12, 15, 16, 18, 25]);
    const speedTenths = randInt(24, 64);
    const distHundredths = timeTenths * speedTenths;
    const ans3 = speedTenths / 10;
    const ans3Str = `${trimDec(ans3, 1)} km/h`;
    const c3 = uniqueTextChoices(ans3Str, [
      `${trimDec(ans3 + 0.4, 1)} km/h`,
      `${trimDec(Math.max(0.5, ans3 - 0.4), 1)} km/h`,
      `${trimDec(ans3 * 10, 0)} km/h`,
      `${trimDec(ans3 / 10, 2)} km/h`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Subtract: ${(a1 / 100).toFixed(2)} − ${(b1 / 100).toFixed(2)} = ?`,
        visualModelText: `  ${(a1 / 100).toFixed(2)}\n− ${(b1 / 100).toFixed(2)}\n-------`,
        ...c1,
        celebrationExplanation: `Spot on! ${(a1 / 100).toFixed(2)} − ${(b1 / 100).toFixed(2)} = ${ans1.toFixed(2)}!`,
      },
      {
        label: 'Skill Practice',
        question: `Multiply: ${(a2 / 100).toFixed(2)} × ${(b2 / 10).toFixed(1)} = ?`,
        visualModelText: `${a2} × ${b2} = ${a2 * b2}  |  2 + 1 = 3 decimal places`,
        ...c2,
        celebrationExplanation: `Decimal fluency! ${a2} × ${b2} = ${a2 * b2}, with 3 decimal places -> ${ans2Str}!`,
      },
      {
        label: 'Word Problem',
        question: `A cyclist covers ${(distHundredths / 100).toFixed(2)} km in ${(timeTenths / 10).toFixed(1)} hours at a steady pace. What is her speed in km/h?`,
        visualModelText: `${(distHundredths / 100).toFixed(2)} ÷ ${(timeTenths / 10).toFixed(1)}  ->  ${(distHundredths / 10).toFixed(1)} ÷ ${timeTenths} = ?`,
        ...c3,
        celebrationExplanation: `Great speed! ${(distHundredths / 10).toFixed(1)} ÷ ${timeTenths} = ${ans3Str}!`,
      },
    ];
  },

  grade6_gcf_lcm() {
    // 1. Visual Warm-Up: GCF of two numbers
    const gcfPairs = [
      [18, 24],
      [24, 36],
      [16, 28],
      [20, 35],
      [27, 45],
      [30, 42],
      [32, 48],
    ];
    const [a1, b1] = pick(gcfPairs);
    const g1 = gcd(a1, b1);
    const l1 = lcm(a1, b1);
    const c1 = uniqueTextChoices(String(g1), [
      String(l1),
      String(Math.max(2, g1 / 2)),
      String(g1 + 2),
      String(Math.min(a1, b1)),
    ]);

    // 2. Skill Practice: LCM of two numbers
    const lcmPairs = [
      [6, 8],
      [6, 9],
      [8, 12],
      [9, 12],
      [4, 10],
      [6, 15],
      [10, 12],
    ];
    const [a2, b2] = pick(lcmPairs);
    const l2 = lcm(a2, b2);
    const g2 = gcd(a2, b2);
    const c2 = uniqueTextChoices(String(l2), [
      String(g2),
      String(a2 * b2),
      String(l2 + a2),
      String(Math.max(2, l2 - b2)),
    ]);

    // 3. Word Problem: Repeating bus/bell cycle (LCM)
    const [rA, rB] = pick([
      [6, 10],
      [8, 12],
      [9, 12],
      [6, 14],
      [10, 15],
      [8, 20],
    ]);
    const ans3 = lcm(rA, rB);
    const c3 = uniqueTextChoices(`${ans3} minutes`, [
      `${gcd(rA, rB)} minutes`,
      `${rA * rB} minutes`,
      `${ans3 + rA} minutes`,
      `${rA + rB} minutes`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `What is the Greatest Common Factor (GCF) of ${a1} and ${b1}?`,
        visualModelText: `Largest number dividing BOTH ${a1} and ${b1} evenly`,
        ...c1,
        celebrationExplanation: `Factor pro! ${g1} is the greatest number that divides both ${a1} and ${b1} evenly!`,
      },
      {
        label: 'Skill Practice',
        question: `What is the Least Common Multiple (LCM) of ${a2} and ${b2}?`,
        visualModelText: `Skip-count by ${a2}s and ${b2}s until they first match!`,
        ...c2,
        celebrationExplanation: `Spot on! Multiples of ${a2} and ${b2} first meet at ${l2}!`,
      },
      {
        label: 'Word Problem',
        question: `Train A leaves every ${rA} minutes and Train B leaves every ${rB} minutes. If both leave together right now, in how many minutes will they leave together again?`,
        visualModelText: `Find LCM(${rA}, ${rB})`,
        ...c3,
        celebrationExplanation: `Right on time! LCM(${rA}, ${rB}) = ${ans3} minutes!`,
      },
    ];
  },

  grade6_negative_numbers_opposites() {
    // 1. Visual Warm-Up: Opposite of a negative integer
    const n1 = randInt(3, 18);
    const c1 = uniqueTextChoices(String(n1), [
      `−${n1}`,
      '0',
      String(n1 + 1),
      `−${n1 + 1}`,
    ]);

    // 2. Skill Practice: Real-world integer representation
    const scenarios = [
      { text: 'a submarine diving', unit: 'feet BELOW sea level', sign: -1 },
      { text: 'a temperature drop of', unit: 'degrees below zero', sign: -1 },
      { text: 'withdrawing', unit: 'dollars from a bank account', sign: -1 },
      { text: 'a mountain peak rising', unit: 'feet ABOVE sea level', sign: 1 },
    ];
    const sc = pick(scenarios);
    const v2 = randInt(15, 85);
    const ans2 = sc.sign * v2;
    const ans2Str = fmtSigned(ans2);
    const c2 = uniqueTextChoices(ans2Str, [
      fmtSigned(-ans2),
      '0',
      fmtSigned(ans2 - 10),
      fmtSigned(ans2 + 10),
    ]);

    // 3. Word Problem: Temperature starts negative and rises across 0
    const startTemp = -randInt(3, 9);
    const rise = Math.abs(startTemp) + randInt(3, 11);
    const endTemp = startTemp + rise;
    const c3 = uniqueTextChoices(`${fmtSigned(endTemp)}°F`, [
      `${fmtSigned(startTemp - rise)}°F`,
      `${fmtSigned(-endTemp)}°F`,
      `${fmtSigned(endTemp + 2)}°F`,
      `${fmtSigned(rise - Math.abs(startTemp) - 2)}°F`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `What is the opposite of −${n1}?`,
        visualModelText: `← (−${n1}) --- ${n1} units --- (0) --- ${n1} units --- (?) →`,
        ...c1,
        celebrationExplanation: `Mirror pro! −${n1} and ${n1} are both ${n1} units from 0, so the opposite is ${n1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Which integer represents ${sc.text} ${v2} ${sc.unit}?`,
        visualModelText: `Zero baseline -> ${sc.sign < 0 ? 'below/drop (−)' : 'above/gain (+)'}`,
        ...c2,
        celebrationExplanation: `Spot on! ${v2} ${sc.unit} is represented by ${ans2Str}!`,
      },
      {
        label: 'Word Problem',
        question: `At sunrise, the temperature was ${fmtSigned(startTemp)}°F. By afternoon it rose by ${rise}°F. What was the afternoon temperature?`,
        visualModelText: `Start at ${fmtSigned(startTemp)} -> +${Math.abs(startTemp)} to 0 -> +${endTemp} more -> ?`,
        ...c3,
        celebrationExplanation: `Warming right up! ${fmtSigned(startTemp)} + ${rise} = ${fmtSigned(endTemp)}°F!`,
      },
    ];
  },

  grade6_rational_absolute_value() {
    // 1. Visual Warm-Up: |−a| + |b|
    const a1 = randInt(4, 15);
    const b1 = randInt(2, 10);
    const ans1 = a1 + b1;
    const c1 = uniqueTextChoices(String(ans1), [
      fmtSigned(-a1 + b1),
      fmtSigned(-ans1),
      String(Math.abs(a1 - b1)),
      String(ans1 + 2),
    ]);

    // 2. Skill Practice: Order 4 rational numbers least to greatest
    const negBig = -(randInt(31, 69) / 10);
    const negSmall = -(randInt(5, 25) / 10);
    const posSmall = randInt(4, 19) / 10;
    const posBig = randInt(24, 59) / 10;
    const fmtD = (x) => (x < 0 ? `−${Math.abs(x).toFixed(1)}` : x.toFixed(1));
    const ordered = `${fmtD(negBig)}, ${fmtD(negSmall)}, ${fmtD(posSmall)}, ${fmtD(posBig)}`;
    const c2 = uniqueTextChoices(ordered, [
      `${fmtD(negSmall)}, ${fmtD(negBig)}, ${fmtD(posSmall)}, ${fmtD(posBig)}`,
      `${fmtD(posSmall)}, ${fmtD(negSmall)}, ${fmtD(posBig)}, ${fmtD(negBig)}`,
      `${fmtD(posBig)}, ${fmtD(posSmall)}, ${fmtD(negSmall)}, ${fmtD(negBig)}`,
    ]);

    // 3. Word Problem: Comparing depth via absolute value
    const depthA = randInt(14, 32);
    let depthB = randInt(10, 30);
    if (depthB === depthA) depthB += 4;
    const deeper = depthA > depthB ? `Diver A (|−${depthA}| = ${depthA} m)` : `Diver B (|−${depthB}| = ${depthB} m)`;
    const shallower = depthA > depthB ? `Diver B (|−${depthB}| = ${depthB} m)` : `Diver A (|−${depthA}| = ${depthA} m)`;
    const c3 = uniqueTextChoices(deeper, [
      shallower,
      'Both are at the exact same depth',
      'Neither diver is below sea level',
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Evaluate: |−${a1}| + |${b1}| = ?`,
        visualModelText: `|−${a1}| = ${a1} (distance from 0)  |  |${b1}| = ${b1}`,
        ...c1,
        celebrationExplanation: `Spot on! Distance is never negative: ${a1} + ${b1} = ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: 'Which list orders the rational numbers from LEAST to GREATEST?',
        visualModelText: 'Left to right on a number line: most negative -> most positive',
        ...c2,
        celebrationExplanation: `Number-line ace! From farthest left to farthest right: ${ordered}!`,
      },
      {
        label: 'Word Problem',
        question: `Diver A is at −${depthA} meters and Diver B is at −${depthB} meters. Which diver is DEEPER (farther from sea level 0)?`,
        visualModelText: `|−${depthA}| = ${depthA} m  vs  |−${depthB}| = ${depthB} m`,
        ...c3,
        celebrationExplanation: `Deep math! Comparing distances from 0 shows ${deeper} is deeper!`,
      },
    ];
  },

  grade6_four_quadrant_coords() {
    // 1. Visual Warm-Up: Identify quadrant from signs
    const quads = [
      { sx: 1, sy: 1, q: 'Quadrant I', desc: 'right (+), up (+)' },
      { sx: -1, sy: 1, q: 'Quadrant II', desc: 'left (−), up (+)' },
      { sx: -1, sy: -1, q: 'Quadrant III', desc: 'left (−), down (−)' },
      { sx: 1, sy: -1, q: 'Quadrant IV', desc: 'right (+), down (−)' },
    ];
    const q1 = pick(quads);
    const x1 = q1.sx * randInt(2, 8);
    const y1 = q1.sy * randInt(2, 8);
    const c1 = uniqueTextChoices(q1.q, ['Quadrant I', 'Quadrant II', 'Quadrant III', 'Quadrant IV']);

    // 2. Skill Practice: Distance across an axis (opposite signs)
    const horiz = pick([true, false]);
    const fixed = pick([-5, -3, -2, 2, 3, 5]);
    const negPart = randInt(2, 7);
    const posPart = randInt(2, 7);
    const dist2 = negPart + posPart;
    const ptA = horiz ? `(${fmtSigned(-negPart)}, ${fmtSigned(fixed)})` : `(${fmtSigned(fixed)}, ${fmtSigned(-negPart)})`;
    const ptB = horiz ? `(${posPart}, ${fmtSigned(fixed)})` : `(${fmtSigned(fixed)}, ${posPart})`;
    const c2 = uniqueTextChoices(`${dist2} units`, [
      `${Math.abs(posPart - negPart) || 1} units`,
      `${dist2 + 2} units`,
      `${Math.max(1, dist2 - 2)} units`,
      `${dist2 + 4} units`,
    ]);

    // 3. Word Problem: Reflect across x-axis or y-axis
    const axis = pick(['x-axis', 'y-axis']);
    const rx = pick([-1, 1]) * randInt(2, 7);
    const ry = pick([-1, 1]) * randInt(2, 7);
    const nx = axis === 'y-axis' ? -rx : rx;
    const ny = axis === 'x-axis' ? -ry : ry;
    const ans3 = `(${fmtSigned(nx)}, ${fmtSigned(ny)})`;
    const c3 = uniqueTextChoices(ans3, [
      `(${fmtSigned(-nx)}, ${fmtSigned(-ny)})`,
      `(${fmtSigned(-rx)}, ${fmtSigned(-ry)})`,
      `(${fmtSigned(ny)}, ${fmtSigned(nx)})`,
      `(${fmtSigned(rx)}, ${fmtSigned(ry)})`,
      `(${fmtSigned(nx + 1)}, ${fmtSigned(ny)})`,
      `(${fmtSigned(nx)}, ${fmtSigned(ny + 1)})`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Which quadrant contains the point (${fmtSigned(x1)}, ${fmtSigned(y1)})?`,
        visualModelText: `x = ${fmtSigned(x1)}, y = ${fmtSigned(y1)} -> ${q1.desc}`,
        ...c1,
        celebrationExplanation: `Compass pro! (${fmtSigned(x1)}, ${fmtSigned(y1)}) goes ${q1.desc}, landing in ${q1.q}!`,
      },
      {
        label: 'Skill Practice',
        question: `What is the distance between ${ptA} and ${ptB} on the coordinate plane?`,
        visualModelText: `Crosses 0: |−${negPart}| + |${posPart}| = ${negPart} + ${posPart} = ?`,
        ...c2,
        celebrationExplanation: `Spot on! Crossing 0 adds both distances: ${negPart} + ${posPart} = ${dist2} units!`,
      },
      {
        label: 'Word Problem',
        question: `A game piece at (${fmtSigned(rx)}, ${fmtSigned(ry)}) reflects across the ${axis}. What are its new coordinates?`,
        visualModelText: `Across ${axis} -> flip the ${axis === 'x-axis' ? 'y' : 'x'}-coordinate sign!`,
        ...c3,
        celebrationExplanation: `Mirror teleport! Reflecting (${fmtSigned(rx)}, ${fmtSigned(ry)}) across the ${axis} gives ${ans3}!`,
      },
    ];
  },

  grade6_exponents_pemdas() {
    // 1. Visual Warm-Up: Evaluate a^b
    const powOpts = [
      { base: 2, exp: 4, sup: '⁴', val: 16 },
      { base: 2, exp: 5, sup: '⁵', val: 32 },
      { base: 3, exp: 3, sup: '³', val: 27 },
      { base: 3, exp: 4, sup: '⁴', val: 81 },
      { base: 4, exp: 3, sup: '³', val: 64 },
      { base: 5, exp: 3, sup: '³', val: 125 },
    ];
    const p1 = pick(powOpts);
    const c1 = uniqueTextChoices(String(p1.val), [
      String(p1.base * p1.exp),
      String(Math.round(p1.val / p1.base)),
      String(p1.val + p1.base),
      String(p1.exp ** p1.base),
      String(p1.val * p1.base),
      String(Math.max(2, p1.val - p1.base * 2)),
    ]);

    // 2. Skill Practice: a + b × c^2
    const a2 = randInt(3, 12);
    const b2 = randInt(2, 5);
    const base2 = randInt(2, 5);
    const sq2 = base2 * base2;
    const ans2 = a2 + b2 * sq2;
    const c2 = uniqueTextChoices(String(ans2), [
      String(a2 + b2 * base2 * 2),
      String((a2 + b2) * sq2),
      String(a2 + (b2 * base2) ** 2),
      String(ans2 + base2),
      String(ans2 - b2),
    ]);

    // 3. Word Problem: n square tiles of side s plus border b -> n × s^2 + b
    const kid = pick(KID_NAMES);
    const tiles = randInt(2, 4);
    const side = randInt(4, 8);
    const border = randInt(6, 18);
    const ans3 = tiles * side * side + border;
    const c3 = uniqueTextChoices(`${ans3} sq cm`, [
      `${tiles * side * 2 + border} sq cm`,
      `${(tiles * side) ** 2 + border} sq cm`,
      `${ans3 - border} sq cm`,
      `${ans3 + side} sq cm`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Evaluate: ${p1.base}${p1.sup} = ?`,
        visualModelText: `${Array(p1.exp).fill(p1.base).join(' × ')} = ?`,
        ...c1,
        celebrationExplanation: `Power pro! ${p1.base}${p1.sup} = ${Array(p1.exp).fill(p1.base).join(' × ')} = ${p1.val}!`,
      },
      {
        label: 'Skill Practice',
        question: `Evaluate using PEMDAS: ${a2} + ${b2} × ${base2}²`,
        visualModelText: `${base2}² = ${sq2} -> ${b2} × ${sq2} = ${b2 * sq2} -> ${a2} + ${b2 * sq2}`,
        ...c2,
        celebrationExplanation: `Spot on! Exponent first (${base2}² = ${sq2}), then multiply (${b2 * sq2}), then add ${a2} = ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} arranges ${tiles} square tiles of side ${side} cm next to a ${border} sq cm accent strip. Evaluate ${tiles} × ${side}² + ${border} for the total area.`,
        visualModelText: `${side}² = ${side * side} -> ${tiles} × ${side * side} = ${tiles * side * side} -> + ${border}`,
        ...c3,
        celebrationExplanation: `Awesome design! ${tiles} × ${side * side} + ${border} = ${ans3} sq cm!`,
      },
    ];
  },

  grade6_algebraic_expressions() {
    // 1. Visual Warm-Up: Translate phrase ("k less than m times a number n")
    const k1 = randInt(3, 9);
    const m1 = randInt(2, 5);
    const wordM = m1 === 2 ? 'twice' : `${m1} times`;
    const correct1 = `${m1}n − ${k1}`;
    const c1 = uniqueTextChoices(correct1, [
      `${k1} − ${m1}n`,
      `${m1}(n − ${k1})`,
      `${k1}n − ${m1}`,
      `${m1}n + ${k1}`,
    ]);

    // 2. Skill Practice: Evaluate a*m - b when m = v
    const a2 = randInt(3, 7);
    const mVal = randInt(4, 9);
    const b2 = randInt(3, a2 * mVal - 4);
    const ans2 = a2 * mVal - b2;
    const c2 = uniqueTextChoices(String(ans2), [
      String(a2 * mVal + b2),
      String(a2 + mVal - b2),
      String(ans2 + a2),
      String(Math.max(1, ans2 - 2)),
    ]);

    // 3. Word Problem: Flat fee + hourly rate -> r*h + f
    const rate = randInt(3, 8);
    const fee = randInt(4, 12);
    const hrs = randInt(3, 7);
    const total = rate * hrs + fee;
    const c3 = uniqueNumChoices(total, { min: 5, prefix: '$' });

    return [
      {
        label: 'Visual Warm-Up',
        question: `Which algebraic expression represents "${k1} less than ${wordM} a number n"?`,
        visualModelText: `${wordM} n = ${m1}n  |  "${k1} less than" puts − ${k1} at the end!`,
        ...c1,
        celebrationExplanation: `Spot on! "${k1} less than ${m1}n" translates cleanly to ${correct1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Evaluate ${a2}m − ${b2} when m = ${mVal}.`,
        visualModelText: `${a2}(${mVal}) − ${b2} = ${a2 * mVal} − ${b2} = ?`,
        ...c2,
        celebrationExplanation: `Algebra pro! ${a2} × ${mVal} = ${a2 * mVal}, minus ${b2} gives ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `A kayak rental costs $${fee} plus $${rate} per hour, modeled by ${rate}h + ${fee}. What is the total cost for h = ${hrs} hours?`,
        visualModelText: `${rate}(${hrs}) + ${fee} = ${rate * hrs} + ${fee} = ?`,
        ...c3,
        celebrationExplanation: `Happy paddling! ${rate}(${hrs}) + ${fee} = $${total}!`,
      },
    ];
  },

  grade6_like_terms_distributive() {
    // 1. Visual Warm-Up: Distribute a(x + b)
    const a1 = randInt(2, 7);
    const b1 = randInt(2, 9);
    const ans1 = `${a1}x + ${a1 * b1}`;
    const c1 = uniqueTextChoices(ans1, [
      `${a1}x + ${b1}`,
      `${a1}x + ${a1 + b1}`,
      `${a1 + b1}x`,
      `${a1 * b1}x + ${a1}`,
    ]);

    // 2. Skill Practice: Combine like terms p*y + c1 + q*y - c2
    const p2 = randInt(2, 7);
    const q2 = randInt(2, 6);
    const k2b = randInt(1, 5);
    const k2a = k2b + randInt(2, 8);
    const ans2 = `${p2 + q2}y + ${k2a - k2b}`;
    const c2 = uniqueTextChoices(ans2, [
      `${p2 + q2}y + ${k2a + k2b}`,
      `${p2 + q2 + k2a - k2b}y`,
      `${Math.abs(p2 - q2) + 1}y + ${k2a - k2b}`,
      `${p2 + q2}y − ${k2a - k2b}`,
    ]);

    // 3. Word Problem: Distribute then combine: a(x + b) + c*x
    const kid = pick(KID_NAMES);
    const a3 = randInt(2, 6);
    const b3 = randInt(2, 5);
    const c3v = randInt(2, 5);
    const ans3 = `${a3 + c3v}x + ${a3 * b3}`;
    const c3 = uniqueTextChoices(ans3, [
      `${a3 + c3v}x + ${b3}`,
      `${a3 + b3 + c3v}x`,
      `${a3}x + ${a3 * b3 + c3v}`,
      `${a3 * c3v}x + ${a3 * b3}`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Use the distributive property to expand: ${a1}(x + ${b1})`,
        visualModelText: `${a1}·x + ${a1}·${b1} = ?`,
        ...c1,
        celebrationExplanation: `Spot on! Distributing ${a1} to both x and ${b1} gives ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Combine like terms: ${p2}y + ${k2a} + ${q2}y − ${k2b}`,
        visualModelText: `(${p2}y + ${q2}y) + (${k2a} − ${k2b}) = ?`,
        ...c2,
        celebrationExplanation: `Super clean! ${p2}y + ${q2}y = ${p2 + q2}y and ${k2a} − ${k2b} = ${k2a - k2b} -> ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `Each craft box holds x crayons and ${b3} erasers. ${kid} buys ${a3} boxes plus ${c3v} extra crayons. Simplify ${a3}(x + ${b3}) + ${c3v}x.`,
        visualModelText: `${a3}x + ${a3 * b3} + ${c3v}x = ?`,
        ...c3,
        celebrationExplanation: `Distributive master! ${a3}x + ${a3 * b3} + ${c3v}x = ${ans3}!`,
      },
    ];
  },

  grade6_one_step_inequalities() {
    // 1. Visual Warm-Up: Translate real-world phrase to inequality
    const limit1 = randInt(36, 60);
    const phr = pick([
      { words: 'AT LEAST', sym: '≥', explain: 'includes the boundary or more' },
      { words: 'AT MOST', sym: '≤', explain: 'includes the boundary or less' },
      { words: 'MORE THAN', sym: '>', explain: 'strictly greater (not equal)' },
      { words: 'FEWER THAN', sym: '<', explain: 'strictly less (not equal)' },
    ]);
    const ans1 = `h ${phr.sym} ${limit1}`;
    const c1 = uniqueTextChoices(ans1, [
      `h > ${limit1}`,
      `h ≥ ${limit1}`,
      `h < ${limit1}`,
      `h ≤ ${limit1}`,
    ]);

    // 2. Skill Practice: Solve x - a < b or x + a > b
    const isSub = pick([true, false]);
    const a2 = randInt(4, 12);
    const rhs2 = isSub ? randInt(8, 20) : randInt(a2 + 5, a2 + 18);
    const sol2 = isSub ? rhs2 + a2 : rhs2 - a2;
    const sym2 = pick(['<', '>', '≤', '≥']);
    const wrongSym = sym2 === '<' ? '≤' : sym2 === '>' ? '≥' : sym2 === '≤' ? '<' : '>';
    const ans2 = `x ${sym2} ${sol2}`;
    const c2 = uniqueTextChoices(ans2, [
      `x ${wrongSym} ${sol2}`,
      `x ${sym2} ${isSub ? Math.max(1, rhs2 - a2) : rhs2 + a2}`,
      `x ${sym2 === '<' || sym2 === '≤' ? '>' : '<'} ${sol2}`,
      `x ${sym2} ${sol2 + 2}`,
    ]);

    // 3. Word Problem: Solve k*b <= total
    const kid = pick(KID_NAMES);
    const price = randInt(3, 8);
    const maxBoxes = randInt(5, 11);
    const budget = price * maxBoxes;
    const ans3 = `b ≤ ${maxBoxes}`;
    const c3 = uniqueTextChoices(ans3, [
      `b ≥ ${maxBoxes}`,
      `b < ${maxBoxes}`,
      `b ≤ ${budget - price}`,
      `b ≤ ${maxBoxes + 1}`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `A carnival ride requires riders to have a height h of ${phr.words} ${limit1} inches. Which inequality matches?`,
        visualModelText: `"${phr.words} ${limit1}" -> symbol ${phr.sym}`,
        ...c1,
        celebrationExplanation: `Spot on! "${phr.words}" ${phr.explain}, giving ${ans1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Solve the inequality: x ${isSub ? '−' : '+'} ${a2} ${sym2} ${rhs2}`,
        visualModelText: `${isSub ? 'Add' : 'Subtract'} ${a2} on both sides!`,
        ...c2,
        celebrationExplanation: `Inequality pro! Isolating x gives ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `Each pack of markers costs $${price}, and ${kid} can spend AT MOST $${budget}. Solve ${price}b ≤ ${budget} for the number of packs b.`,
        visualModelText: `${price}b ÷ ${price} ≤ ${budget} ÷ ${price}`,
        ...c3,
        celebrationExplanation: `Smart shopper! Dividing by ${price} gives ${ans3}!`,
      },
    ];
  },

  grade6_independent_dependent_vars() {
    // 1. Visual Warm-Up: Identify dependent variable
    const kid = pick(KID_NAMES);
    const rate1 = randInt(10, 25);
    const sc1 = pick([
      {
        story: `${kid} reads ${rate1} pages each day. Let d = days and p = total pages read.`,
        dep: 'p (total pages)',
        indep: 'd (days)',
        extra: `${rate1} (pages per day)`,
      },
      {
        story: `${kid} earns $${rate1} for each lawn mowed. Let m = lawns mowed and e = total dollars earned.`,
        dep: 'e (total dollars earned)',
        indep: 'm (lawns mowed)',
        extra: `$${rate1} (dollars per lawn)`,
      },
      {
        story: `A train travels ${rate1} miles each hour. Let h = hours and d = total miles traveled.`,
        dep: 'd (total miles traveled)',
        indep: 'h (hours)',
        extra: `${rate1} (miles per hour)`,
      },
    ]);
    const c1 = uniqueTextChoices(sc1.dep, [sc1.indep, sc1.extra, 'Neither variable']);

    // 2. Skill Practice: Equation from table (multiplicative or additive)
    const isMult = pick([true, false]);
    const k2 = randInt(4, 11);
    const y1 = isMult ? 1 * k2 : 1 + k2;
    const y2 = isMult ? 2 * k2 : 2 + k2;
    const y3 = isMult ? 3 * k2 : 3 + k2;
    const ans2 = isMult ? `y = ${k2}x` : `y = x + ${k2}`;
    const c2 = uniqueTextChoices(ans2, [
      isMult ? `y = x + ${k2 - 1}` : `y = ${k2 + 1}x`,
      isMult ? `x = ${k2}y` : `x = y + ${k2}`,
      isMult ? `y = x + ${k2}` : `y = ${k2}x`,
      `y = x − ${k2}`,
    ]);

    // 3. Word Problem: Evaluate c = r * h
    const r3 = randInt(4, 9);
    const h3 = randInt(3, 8);
    const ans3 = r3 * h3;
    const c3 = uniqueNumChoices(ans3, { min: 4, prefix: '$' });

    return [
      {
        label: 'Visual Warm-Up',
        question: `${sc1.story} Which variable is the DEPENDENT variable?`,
        visualModelText: 'Output (depends on input) = Dependent Variable',
        ...c1,
        celebrationExplanation: `Spot on! ${sc1.dep} changes depending on ${sc1.indep}!`,
      },
      {
        label: 'Skill Practice',
        question: `Look at the table: (x=1, y=${y1}), (x=2, y=${y2}), (x=3, y=${y3}). Which equation fits every row?`,
        visualModelText: `1 -> ${y1}  |  2 -> ${y2}  |  3 -> ${y3}`,
        ...c2,
        celebrationExplanation: `Table detective! Testing on all three rows confirms ${ans2}!`,
      },
      {
        label: 'Word Problem',
        question: `A scooter rental costs $${r3} per hour, modeled by c = ${r3}h. What is the total cost c for h = ${h3} hours?`,
        visualModelText: `c = ${r3} × ${h3} = ?`,
        ...c3,
        celebrationExplanation: `Smooth ride! c = ${r3} × ${h3} = $${ans3}!`,
      },
    ];
  },

  grade6_area_triangles_trapezoids() {
    // 1. Visual Warm-Up: Parallelogram A = b × h
    const b1 = randInt(6, 14);
    const h1 = randInt(4, 9);
    const a1 = b1 * h1;
    const c1 = uniqueTextChoices(`${a1} sq cm`, [
      `${a1 / 2} sq cm`,
      `${2 * (b1 + h1)} sq cm`,
      `${b1 + h1} sq cm`,
      `${a1 + b1} sq cm`,
    ]);

    // 2. Skill Practice: Triangle A = 1/2 × b × h (ensure even product)
    const b2 = pick([6, 8, 10, 12, 14]);
    const h2 = randInt(4, 11);
    const a2 = (b2 * h2) / 2;
    const c2 = uniqueTextChoices(`${a2} sq m`, [
      `${b2 * h2} sq m`,
      `${b2 + h2} sq m`,
      `${a2 + b2} sq m`,
      `${Math.max(4, a2 - h2)} sq m`,
    ]);

    // 3. Word Problem: Trapezoid A = 1/2 × (b1 + b2) × h
    const tb1 = pick([4, 6, 8, 10]);
    const tb2 = tb1 + pick([4, 6, 8]); // b1 + b2 is always even
    const th = randInt(3, 8);
    const a3 = ((tb1 + tb2) / 2) * th;
    const c3 = uniqueTextChoices(`${a3} sq ft`, [
      `${(tb1 + tb2) * th} sq ft`,
      `${tb1 * th} sq ft`,
      `${tb2 * th} sq ft`,
      `${a3 + th} sq ft`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Find the area of a parallelogram with base ${b1} cm and perpendicular height ${h1} cm.`,
        visualModelText: `A = b × h = ${b1} × ${h1} = ?`,
        ...c1,
        celebrationExplanation: `Spot on! Parallelogram area = ${b1} × ${h1} = ${a1} sq cm!`,
      },
      {
        label: 'Skill Practice',
        question: `Find the area of a triangle with base ${b2} m and height ${h2} m.`,
        visualModelText: `A = 1/2 × b × h = 1/2 × ${b2} × ${h2} = ?`,
        ...c2,
        celebrationExplanation: `Half-rectangle hero! 1/2 × ${b2} × ${h2} = ${a2} sq m!`,
      },
      {
        label: 'Word Problem',
        question: `A garden bed is shaped like a trapezoid with parallel bases of ${tb1} ft and ${tb2} ft, and height ${th} ft. What is its area?`,
        visualModelText: `A = 1/2 × (${tb1} + ${tb2}) × ${th} = ${(tb1 + tb2) / 2} × ${th} = ?`,
        ...c3,
        celebrationExplanation: `Geometry pro! Average base (${(tb1 + tb2) / 2} ft) × height (${th} ft) = ${a3} sq ft!`,
      },
    ];
  },

  grade6_nets_surface_area_volume() {
    // 1. Visual Warm-Up: Surface Area of a cube = 6s^2
    const s1 = randInt(3, 7);
    const sa1 = 6 * s1 * s1;
    const c1 = uniqueTextChoices(`${sa1} sq cm`, [
      `${s1 * s1 * s1} sq cm`,
      `${s1 * s1} sq cm`,
      `${4 * s1 * s1} sq cm`,
      `${sa1 + s1 * s1} sq cm`,
      `${sa1 - s1 * s1} sq cm`,
    ]);

    // 2. Skill Practice: Volume of prism with fractional edge (e.g., h = 1 1/2 or 2 1/2)
    const l2 = pick([4, 6, 8]); // even so × half is clean integer
    const w2 = randInt(2, 5);
    const hWhole = pick([1, 2, 3]);
    const hNum = hWhole * 2 + 1; // hWhole + 1/2
    const vol2 = (l2 * w2 * hNum) / 2;
    const c2 = uniqueTextChoices(`${vol2} cu in`, [
      `${l2 * w2 * hWhole} cu in`,
      `${l2 * w2 * (hWhole + 1)} cu in`,
      `${l2 * w2} cu in`,
      `${vol2 + w2} cu in`,
    ]);

    // 3. Word Problem: Surface Area of rectangular prism = 2(lw + lh + wh)
    const kid = pick(KID_NAMES);
    const l3 = randInt(4, 7);
    const w3 = randInt(3, 5);
    const h3 = randInt(2, 4);
    const sa3 = 2 * (l3 * w3 + l3 * h3 + w3 * h3);
    const c3 = uniqueTextChoices(`${sa3} sq in`, [
      `${l3 * w3 * h3} sq in`,
      `${l3 * w3 + l3 * h3 + w3 * h3} sq in`,
      `${sa3 + 2 * l3} sq in`,
      `${Math.max(10, sa3 - 2 * w3)} sq in`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `A cube has edge length ${s1} cm. What is its total surface area?`,
        visualModelText: `6 square faces: 6 × (${s1} × ${s1}) = 6 × ${s1 * s1} = ?`,
        ...c1,
        celebrationExplanation: `Net ninja! Each face is ${s1 * s1} sq cm, so 6 faces = ${sa1} sq cm!`,
      },
      {
        label: 'Skill Practice',
        question: `Find the volume of a rectangular prism with Length = ${l2} in, Width = ${w2} in, and Height = ${hWhole} 1/2 in.`,
        visualModelText: `V = ${l2} × ${w2} × ${hNum}/2 = ${l2 * w2} × ${hNum}/2 = ?`,
        ...c2,
        celebrationExplanation: `Spot on! ${l2} × ${w2} × ${hNum}/2 = ${vol2} cubic inches!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} wraps a rectangular box that is ${l3} in long, ${w3} in wide, and ${h3} in tall. What is its total surface area?`,
        visualModelText: `2(${l3}×${w3}) + 2(${l3}×${h3}) + 2(${w3}×${h3}) = ${2 * l3 * w3} + ${2 * l3 * h3} + ${2 * w3 * h3}`,
        ...c3,
        celebrationExplanation: `Perfect wrap! ${2 * l3 * w3} + ${2 * l3 * h3} + ${2 * w3 * h3} = ${sa3} sq in!`,
      },
    ];
  },

  grade6_mean_median_mode_range() {
    // 1. Visual Warm-Up: Mean of 4 numbers with guaranteed integer average
    const mean1 = randInt(7, 15);
    const d1 = randInt(2, 4);
    const d2 = randInt(1, 3);
    const list1 = shuffle([mean1 - d1, mean1 - d2, mean1 + d2, mean1 + d1]);
    const sum1 = list1.reduce((a, b) => a + b, 0);
    const c1 = uniqueNumChoices(mean1, { min: 1 });

    // 2. Skill Practice: Median of 5 unsorted distinct numbers
    const med2 = randInt(8, 16);
    const sorted2 = [med2 - randInt(4, 6), med2 - randInt(1, 3), med2, med2 + randInt(1, 3), med2 + randInt(4, 7)];
    const unsorted2 = shuffle(sorted2);
    const c2 = uniqueTextChoices(String(med2), [
      String(sorted2[1]),
      String(sorted2[3]),
      String(unsorted2[2] !== med2 ? unsorted2[2] : sorted2[0]),
      String(sorted2[4]),
    ]);

    // 3. Word Problem: Range of 5 daily temperatures
    const kid = pick(KID_NAMES);
    const minT = randInt(58, 72);
    const range3 = randInt(11, 22);
    const maxT = minT + range3;
    const mid = minT + Math.floor(range3 / 2);
    const temps = shuffle([minT, mid, mid, minT + 4, maxT]);
    const c3 = uniqueTextChoices(`${range3}°F`, [
      `${mid}°F`,
      `${maxT}°F`,
      `${range3 + 3}°F`,
      `${Math.max(2, range3 - 3)}°F`,
    ]);

    return [
      {
        label: 'Visual Warm-Up',
        question: `Find the MEAN (average) of these 4 scores: ${list1.join(', ')}.`,
        visualModelText: `(${list1.join(' + ')}) ÷ 4 = ${sum1} ÷ 4 = ?`,
        ...c1,
        celebrationExplanation: `Fair-share pro! Sum = ${sum1}, and ${sum1} ÷ 4 = ${mean1}!`,
      },
      {
        label: 'Skill Practice',
        question: `Find the MEDIAN of this data set: ${unsorted2.join(', ')}.`,
        visualModelText: `Sort first: ${sorted2[0]}, ${sorted2[1]}, [?], ${sorted2[3]}, ${sorted2[4]}`,
        ...c2,
        celebrationExplanation: `Sorted to perfection! In order (${sorted2.join(', ')}), the exact middle is ${med2}!`,
      },
      {
        label: 'Word Problem',
        question: `${kid} logged daily highs (°F): ${temps.join(', ')}. What is the RANGE of the temperatures?`,
        visualModelText: `Range = Max − Min = ${maxT} − ${minT} = ?`,
        ...c3,
        celebrationExplanation: `Data detective! Maximum ${maxT}°F − Minimum ${minT}°F = ${range3}°F!`,
      },
    ];
  },
};
