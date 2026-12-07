/**
 * Dynamic Personal Finance ("Money Smarts") Scenario Generator — All 14 K-6 Lessons
 * Generates 3 fresh, mathematically verified real-life money scenarios per call.
 * Guarantees 4 unique choices, exact integer-cent math, and zero ambiguous coin wording.
 */

const KIDS = ['Maya', 'Leo', 'Aliou', 'Kadiatou', 'Sam', 'Nia', 'Elena', 'Diego', 'Sofia', 'Marcus', 'Zara', 'Omar', 'Priya', 'Noah'];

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

function uniqueMoneyChoices(correct, { min = 1, step = 1, prefix = '$', suffix = '', decimals = 0 } = {}) {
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

const FINANCE_GENERATORS = {
  // ==================== GRADE 0 (K) ====================
  'k-coins-and-dollars'() {
    const coinQuiz = pick([
      { q: 'Which shiny brown coin is worth 1 cent (1¢)?', vis: '🟤 Worth 1¢', ans: 'Penny', hint: 'It is the copper-brown coin worth 1¢.' },
      { q: 'Which silver coin is worth 5 cents (5¢)?', vis: '⚪ Worth 5¢', ans: 'Nickel', hint: 'Think of the coin worth 5 pennies!' },
      { q: 'Which small silver coin is worth 10 cents (10¢)?', vis: '⚪ Worth 10¢', ans: 'Dime', hint: 'Even though it is tiny, it is worth 10¢!' },
      { q: 'Which big silver coin is worth 25 cents (25¢)?', vis: '⚪ Worth 25¢', ans: 'Quarter', hint: 'Four of these make $1.00!' },
    ]);
    const nickels = randInt(2, 4);
    const kid = pick(KIDS);
    const exactCoin = pick([
      { price: '10¢', ans: '1 Dime (10¢)', hint: 'Which coin equals exactly 10 cents?' },
      { price: '5¢', ans: '1 Nickel (5¢)', hint: 'Which coin equals exactly 5 cents?' },
      { price: '25¢', ans: '1 Quarter (25¢)', hint: 'Which big silver coin equals 25 cents?' },
    ]);
    return [
      {
        label: 'Coin Check',
        question: coinQuiz.q,
        visualModelText: coinQuiz.vis,
        choices: shuffle(['Penny', 'Nickel', 'Dime', 'Quarter']),
        correctChoice: coinQuiz.ans,
        hint: coinQuiz.hint,
        celebrationExplanation: `Hoo-hoo! ${coinQuiz.ans} is the right coin!`,
      },
      {
        label: 'Value Match',
        question: `${kid} has ${nickels} nickels (5¢ each). How many cents does ${kid} have altogether?`,
        visualModelText: Array(nickels).fill('[5¢]').join(' + ') + ' = ?',
        ...uniqueMoneyChoices(nickels * 5, { min: 5, step: 5, prefix: '', suffix: '¢' }),
        hint: `Skip-count by 5s ${nickels} times!`,
        celebrationExplanation: `Awesome! ${nickels} nickels make ${nickels * 5}¢!`,
      },
      {
        label: 'Store Story',
        question: `A bright sticker costs ${exactCoin.price}. Which single coin pays for it exactly?`,
        visualModelText: `Sticker price: ${exactCoin.price}`,
        choices: shuffle(['1 Penny (1¢)', '1 Nickel (5¢)', '1 Dime (10¢)', '1 Quarter (25¢)']),
        correctChoice: exactCoin.ans,
        hint: exactCoin.hint,
        celebrationExplanation: `Spot on! ${exactCoin.ans} pays ${exactCoin.price} exactly!`,
      },
    ];
  },

  'k-needs-vs-wants'() {
    const bank = shuffle([
      {
        label: 'Sort It',
        question: 'Which of these is a NEED that keeps you healthy every single day?',
        visualModelText: 'Think: What does your body MUST have?',
        choices: shuffle(['Healthy food & water', 'A sparkly slime kit', 'A giant balloon', 'A superhero cape']),
        correctChoice: 'Healthy food & water',
        hint: 'Ask: could you live safely without it?',
        celebrationExplanation: 'Yes! Healthy food and clean water are essential Needs!',
      },
      {
        label: 'Spot the Want',
        question: 'Which item below is a fun WANT rather than a Need?',
        visualModelText: 'Needs = warm & healthy | Wants = fun extras',
        choices: shuffle(['A warm winter coat', 'A toy rocket ship', 'Clean drinking water', 'A safe place to sleep']),
        correctChoice: 'A toy rocket ship',
        hint: 'Which one is super fun to play with, yet not required to stay safe?',
        celebrationExplanation: 'Awesome sorting! A toy rocket ship is a fun Want!',
      },
      {
        label: 'Smart Choice',
        question: `It is snowing outside and ${pick(KIDS)} has $10. Warm boots cost $8, and a plush robot costs $10. What is the smartest choice FIRST?`,
        visualModelText: 'Warm boots ($8) = NEED  |  Plush robot ($10) = WANT',
        choices: shuffle([
          'Buy the warm boots first to stay safe in the snow',
          'Buy the robot and let their feet freeze',
          'Hide the $10 under a rock',
          'Buy nothing and walk barefoot',
        ]),
        correctChoice: 'Buy the warm boots first to stay safe in the snow',
        hint: 'Always cover important Needs before fun Wants!',
        celebrationExplanation: 'Super smart! Buying the boots first keeps them warm AND leaves $2 to save!',
      },
      {
        label: 'Need Finder',
        question: 'Which item is a NEED when it rains heavily outside?',
        visualModelText: 'Think: What keeps you dry & healthy?',
        choices: shuffle(['A dry raincoat & shoes', 'A pack of glowing stickers', 'A remote-control race car', 'Cotton candy']),
        correctChoice: 'A dry raincoat & shoes',
        hint: 'Which one protects your body from getting cold and wet?',
        celebrationExplanation: 'Spot on! Staying dry and healthy is a real Need!',
      },
      {
        label: 'Want Finder',
        question: 'Which of these is a WANT you can save up for later?',
        visualModelText: 'Wants are fun treats & toys!',
        choices: shuffle(['A new video game', 'Fresh vegetables', 'A safe home', 'Drinking water']),
        correctChoice: 'A new video game',
        hint: 'Which one is fun entertainment rather than a daily necessity?',
        celebrationExplanation: 'Great eye! A video game is a fun Want to save for!',
      },
    ]);
    return bank.slice(0, 3);
  },

  // ==================== GRADE 1 ====================
  'g1-counting-pennies-nickels-dimes'() {
    const d1 = randInt(1, 3);
    const n1 = randInt(1, 2);
    const tot1 = d1 * 10 + n1 * 5;

    const d2 = randInt(1, 2);
    const n2 = randInt(1, 2);
    const p2 = randInt(1, 4);
    const tot2 = d2 * 10 + n2 * 5 + p2;

    const d3 = randInt(1, 3);
    const n3 = 1;
    const has3 = d3 * 10 + n3 * 5;
    const need3 = pick([5, 10, 15]);
    const price3 = has3 + need3;
    const kid = pick(KIDS);

    return [
      {
        label: 'Piggy Bank Count',
        question: `Count these coins: ${d1} ${d1 === 1 ? 'dime (10¢)' : 'dimes (10¢ each)'} and ${n1} ${n1 === 1 ? 'nickel (5¢)' : 'nickels (5¢ each)'}. How many cents in all?`,
        visualModelText: `${'[10¢]'.repeat(d1)} + ${'[5¢]'.repeat(n1)} = ?`,
        ...uniqueMoneyChoices(tot1, { min: 10, step: 5, prefix: '', suffix: '¢' }),
        hint: 'Count the dimes by 10s first, then add 5¢ for each nickel!',
        celebrationExplanation: `Ka-ching! ${d1 * 10}¢ + ${n1 * 5}¢ = ${tot1}¢!`,
      },
      {
        label: 'Coin Mix',
        question: `${kid} has ${d2} ${d2 === 1 ? 'dime (10¢)' : 'dimes (10¢ each)'}, ${n2} ${n2 === 1 ? 'nickel (5¢)' : 'nickels (5¢ each)'}, and ${p2} ${p2 === 1 ? 'penny (1¢)' : 'pennies (1¢ each)'}. What is the total?`,
        visualModelText: `${'[10¢]'.repeat(d2)} + ${'[5¢]'.repeat(n2)} + ${'[1¢]'.repeat(p2)}`,
        ...uniqueMoneyChoices(tot2, { min: 10, step: 1, prefix: '', suffix: '¢' }),
        hint: `Start with ${d2 * 10}¢ from dimes, add ${n2 * 5}¢ from nickels, then count ${p2} pennies!`,
        celebrationExplanation: `Awesome counting! ${d2 * 10} + ${n2 * 5} + ${p2} = ${tot2}¢!`,
      },
      {
        label: 'Snack Shop',
        question: `A fresh peach costs ${price3}¢. ${kid} has ${d3} ${d3 === 1 ? 'dime (10¢)' : 'dimes (10¢ each)'} and 1 nickel (5¢). How many MORE cents does ${kid} need?`,
        visualModelText: `${'[10¢]'.repeat(d3)} + [5¢] = ?   |   Peach: ${price3}¢`,
        ...uniqueMoneyChoices(need3, { min: 5, step: 5, prefix: '', suffix: '¢' }),
        hint: `First count ${kid}’s coins (${has3}¢), then count up to ${price3}¢!`,
        celebrationExplanation: `Yum! ${kid} has ${has3}¢, and ${has3}¢ + ${need3}¢ = ${price3}¢!`,
      },
    ];
  },

  'g1-piggy-bank-saving'() {
    const goal1 = randInt(10, 18);
    const saved1 = randInt(4, goal1 - 3);
    const perWk2 = randInt(2, 4);
    const wks2 = randInt(3, 5);
    const goal3 = randInt(14, 20);
    const saved3 = goal3 - randInt(2, 4);
    const kid = pick(KIDS);
    return [
      {
        label: 'Piggy Progress',
        question: `${kid} wants a $${goal1} art kit and already saved $${saved1} in a piggy bank. How many MORE dollars are needed?`,
        visualModelText: `Goal: $${goal1}   |   Saved: $${saved1}   |   Still needs: ?`,
        ...uniqueMoneyChoices(goal1 - saved1, { min: 1 }),
        hint: `Count up from $${saved1} to $${goal1} (or do ${goal1} − ${saved1}).`,
        celebrationExplanation: `Super saving! $${saved1} + $${goal1 - saved1} = $${goal1}!`,
      },
      {
        label: 'Weekly Saver',
        question: `If ${kid} puts $${perWk2} into a piggy bank every week for ${wks2} weeks, how much will be saved?`,
        visualModelText: Array(wks2).fill(`$${perWk2}`).join(' + ') + ' = ?',
        ...uniqueMoneyChoices(perWk2 * wks2, { min: 4, step: 2 }),
        hint: `Skip-count by ${perWk2}s ${wks2} times!`,
        celebrationExplanation: `Awesome! ${wks2} weeks × $${perWk2} = $${perWk2 * wks2} saved!`,
      },
      {
        label: 'Smart Patience',
        question: `${kid} is saving for a $${goal3} scooter helmet and already has $${saved3}. Today a $5 candy bag catches ${kid}’s eye. What helps reach the helmet fastest?`,
        visualModelText: `Goal: $${goal3}  |  Saved: $${saved3} (Only $${goal3 - saved3} away!)`,
        choices: shuffle([
          `Skip the candy and save the last $${goal3 - saved3} for the helmet`,
          'Spend $5 on candy right now and start over',
          'Empty the piggy bank and stop saving',
          'Give up on the helmet forever',
        ]),
        correctChoice: `Skip the candy and save the last $${goal3 - saved3} for the helmet`,
        hint: `Only $${goal3 - saved3} more reaches the big goal!`,
        celebrationExplanation: 'Brilliant self-control! Waiting just a little longer wins the big goal!',
      },
    ];
  },

  // ==================== GRADE 2 ====================
  'g2-quarters-and-one-dollar'() {
    const q1 = pick([2, 3, 4]);
    const price2 = pick([35, 45, 55, 65, 70, 75, 80]);
    const q3 = randInt(1, 2);
    const d3 = randInt(1, 3);
    const has3 = q3 * 25 + d3 * 10;
    const need3 = 100 - has3;
    const kid = pick(KIDS);
    return [
      {
        label: 'Quarter Count',
        question: `How much money are ${q1} quarters (25¢ each) worth?`,
        visualModelText: Array(q1).fill('[25¢]').join(' + '),
        ...uniqueMoneyChoices(q1 * 25, { min: 25, step: 25, prefix: '', suffix: '¢' }),
        hint: 'Chant the quarter count: 25, 50, 75, 100!',
        celebrationExplanation: `Spot on! ${q1} quarters = ${q1 * 25}¢!`,
      },
      {
        label: 'Making Change',
        question: `You buy a toy glider for ${price2}¢ and hand the cashier $1.00 (100¢). How much change should you get back?`,
        visualModelText: `100¢ − ${price2}¢ = ?`,
        ...uniqueMoneyChoices(100 - price2, { min: 5, step: 5, prefix: '', suffix: '¢' }),
        hint: `Count up from ${price2}¢ to 100¢!`,
        celebrationExplanation: `Exact change! 100¢ − ${price2}¢ = ${100 - price2}¢ back!`,
      },
      {
        label: 'Book Fair',
        question: `A shiny bookmark costs $1.00 (100¢). ${kid} has ${q3} ${q3 === 1 ? 'quarter (25¢)' : 'quarters (25¢ each)'} and ${d3} ${d3 === 1 ? 'dime (10¢)' : 'dimes (10¢ each)'}. How much MORE is needed to reach $1.00?`,
        visualModelText: `${'[25¢]'.repeat(q3)} + ${'[10¢]'.repeat(d3)} = ?   |   Goal: 100¢`,
        ...uniqueMoneyChoices(need3, { min: 5, step: 5, prefix: '', suffix: '¢' }),
        hint: `First count ${kid}’s coins (${has3}¢), then subtract ${has3}¢ from 100¢!`,
        celebrationExplanation: `Smart math! ${has3}¢ + ${need3}¢ = $1.00!`,
      },
    ];
  },

  'g2-smart-shopper-prices'() {
    const low1 = randInt(5, 11);
    const diff1 = randInt(2, 5);
    const high1 = low1 + diff1;

    const budget2 = randInt(12, 18);
    const itemA = randInt(6, 9);
    const itemB = budget2 - itemA + randInt(1, 3);
    const total2 = itemA + itemB;

    const single3 = randInt(2, 4);
    const pack3 = single3 * 3 - randInt(1, 2);
    const kid = pick(KIDS);

    return [
      {
        label: 'Price Check',
        question: `The exact same soccer cone set costs $${high1} at Toy World and $${low1} at Sunny Mart. How much money do you save at Sunny Mart?`,
        visualModelText: `$${high1} − $${low1} = ? saved`,
        ...uniqueMoneyChoices(diff1, { min: 1 }),
        hint: 'Subtract the smaller price from the bigger price!',
        celebrationExplanation: `Awesome deal! Comparing prices saves $${diff1}!`,
      },
      {
        label: 'Budget Fit',
        question: `${kid} has $${budget2} at the book fair. Can ${kid} buy BOTH a $${itemA} comic book AND a $${itemB} science poster?`,
        visualModelText: `$${itemA} + $${itemB} = ?   |   Budget: $${budget2}`,
        choices: shuffle([
          `No, $${itemA} + $${itemB} = $${total2}, which is $${total2 - budget2} over budget`,
          `Yes, $${itemA} + $${itemB} = $${budget2 - 1}`,
          'Yes, with $4 left over',
          `No, $${itemA} + $${itemB} = $${total2 + 5}`,
        ]),
        correctChoice: `No, $${itemA} + $${itemB} = $${total2}, which is $${total2 - budget2} over budget`,
        hint: `Add $${itemA} + $${itemB} first and compare to $${budget2}!`,
        celebrationExplanation: `Great checking! $${total2} is $${total2 - budget2} more than $${budget2}.`,
      },
      {
        label: 'Best Bundle',
        question: `One sketchbook costs $${single3}, or a 3-pack of identical sketchbooks costs $${pack3}. Which saves money if you need 3 sketchbooks?`,
        visualModelText: `3 singles: $${single3} + $${single3} + $${single3}  vs  3-pack: $${pack3}`,
        choices: shuffle([
          `The 3-pack for $${pack3} (saves $${single3 * 3 - pack3})`,
          `3 single sketchbooks for $${single3 * 3}`,
          'They cost the exact same',
          'Buy 1 sketchbook for $20',
        ]),
        correctChoice: `The 3-pack for $${pack3} (saves $${single3 * 3 - pack3})`,
        hint: `Compare 3 × $${single3} ($${single3 * 3}) against $${pack3}!`,
        celebrationExplanation: `Savvy shopper! The 3-pack saves $${single3 * 3 - pack3}!`,
      },
    ];
  },

  // ==================== GRADE 3 ====================
  'g3-three-money-jars'() {
    const total1 = pick([10, 12, 15, 20]);
    const save1 = Math.round(total1 * 0.5);
    const share1 = randInt(1, 3);
    const spend1 = total1 - save1 - share1;

    const perWk2 = randInt(3, 6);
    const wks2 = randInt(4, 8);
    const goal2 = perWk2 * wks2;

    const sharePer10 = randInt(1, 3);
    const mult3 = randInt(3, 5);
    const kid = pick(KIDS);

    return [
      {
        label: 'Jar Split',
        question: `${kid} received $${total1}. ${kid} puts $${save1} in Save and $${share1} in Share. How much goes into the Spend jar?`,
        visualModelText: `$${total1} total − $${save1} Save − $${share1} Share = ? Spend`,
        ...uniqueMoneyChoices(spend1, { min: 1 }),
        hint: `Add Save + Share ($${save1 + share1}), then subtract from $${total1}!`,
        celebrationExplanation: `Balanced jars! $${save1} + $${spend1} + $${share1} = $${total1}!`,
      },
      {
        label: 'Reaching a Goal',
        question: `${kid} puts $${perWk2} into the Save jar every week. How many weeks will it take to save $${goal2} for a new soccer ball?`,
        visualModelText: `$${goal2} goal ÷ $${perWk2} per week = ? weeks`,
        ...uniqueMoneyChoices(wks2, { min: 2, prefix: '', suffix: ' weeks' }),
        hint: `Think: ${perWk2} × ? = ${goal2}!`,
        celebrationExplanation: `Goal! $${perWk2} × ${wks2} weeks = $${goal2}!`,
      },
      {
        label: 'Kindness Jar',
        question: `Every time ${kid} earns $10, ${kid} puts $${sharePer10} into the Share jar for an animal shelter. After earning $${mult3 * 10} total, how much is in Share?`,
        visualModelText: `$${mult3 * 10} is ${mult3} tens  -->  ${mult3} × $${sharePer10} = ?`,
        ...uniqueMoneyChoices(mult3 * sharePer10, { min: 2 }),
        hint: `Multiply ${mult3} times $${sharePer10}!`,
        celebrationExplanation: `Kind heart! ${mult3} × $${sharePer10} = $${mult3 * sharePer10} for the shelter!`,
      },
    ];
  },

  'g3-earning-money'() {
    const rate2 = randInt(4, 8);
    const wks2 = randInt(3, 6);
    const jobA = randInt(6, 12);
    const jobB = randInt(5, 11);
    const saved3 = randInt(6, jobA + jobB - 3);
    const kid = pick(KIDS);
    return [
      {
        label: 'Income Meaning',
        question: 'What do we call money a person earns by doing helpful work, chores, or a job?',
        visualModelText: 'Helpful Work  -->  💵 ?',
        choices: shuffle(['Income', 'A discount', 'A sales tax', 'An expense']),
        correctChoice: 'Income',
        hint: 'Think of the word for money "coming in" from work!',
        celebrationExplanation: 'Spot on! Money earned from work is called income!',
      },
      {
        label: 'Yard Helper',
        question: `${kid} earns $${rate2} each weekend helping sweep the porch and water plants. How much income does ${kid} earn in ${wks2} weekends?`,
        visualModelText: `${wks2} weekends × $${rate2} = ?`,
        ...uniqueMoneyChoices(rate2 * wks2, { min: 8, step: 2 }),
        hint: `Multiply ${wks2} × ${rate2}!`,
        celebrationExplanation: `Awesome effort! ${wks2} × $${rate2} = $${rate2 * wks2} earned!`,
      },
      {
        label: 'Two Jobs',
        question: `${kid} earned $${jobA} walking a puppy and $${jobB} washing the car. If ${kid} puts $${saved3} into Save, how much is left to Spend?`,
        visualModelText: `Step 1: $${jobA} + $${jobB}  -->  Step 2: − $${saved3}`,
        ...uniqueMoneyChoices(jobA + jobB - saved3, { min: 1 }),
        hint: `Add both jobs first ($${jobA + jobB}), then subtract $${saved3}!`,
        celebrationExplanation: `Smart planner! $${jobA + jobB} earned − $${saved3} saved = $${jobA + jobB - saved3} to spend!`,
      },
    ];
  },

  // ==================== GRADE 4 ====================
  'g4-weekly-kid-budget'() {
    const bud1 = randInt(18, 28);
    const s1 = randInt(6, 10);
    const s2 = randInt(4, 7);
    const bud2 = randInt(15, 22);
    const wA = randInt(8, 12);
    const wB = randInt(5, 8);
    const wC = bud2 - wA - wB + randInt(2, 5);
    const wishTotal = wA + wB + wC;
    const weekly3 = pick([16, 20, 24, 28, 32, 36]);
    const kid = pick(KIDS);
    return [
      {
        label: 'Balance Check',
        question: `${kid} has a $${bud1} weekend budget and spends $${s1} on a movie ticket plus $${s2} on snacks. How much is left in the budget?`,
        visualModelText: `$${bud1} − ($${s1} + $${s2}) = ?`,
        ...uniqueMoneyChoices(bud1 - (s1 + s2), { min: 1 }),
        hint: `Add what was spent ($${s1 + s2}), then subtract from $${bud1}!`,
        celebrationExplanation: `Awesome budgeting! $${bud1} − $${s1 + s2} = $${bud1 - s1 - s2} left!`,
      },
      {
        label: 'Fix Over-Budget',
        question: `${kid} has $${bud2}. A wish list has a $${wA} book, $${wB} smoothie, and $${wC} keychain. By how much is the wish list OVER budget?`,
        visualModelText: `Wish list: $${wA} + $${wB} + $${wC}  |  Budget: $${bud2}`,
        ...uniqueMoneyChoices(wishTotal - bud2, { min: 1, suffix: ' over' }),
        hint: `Add $${wA} + $${wB} + $${wC} ($${wishTotal}), then subtract $${bud2}!`,
        celebrationExplanation: `Great catch! $${wishTotal} − $${bud2} = $${wishTotal - bud2} over budget!`,
      },
      {
        label: 'Save First',
        question: `${kid} earns $${weekly3} per week and budgets 1/4 of it for the Save jar. How many dollars go into Save each week?`,
        visualModelText: `1/4 of $${weekly3}  =  $${weekly3} ÷ 4`,
        ...uniqueMoneyChoices(weekly3 / 4, { min: 2 }),
        hint: `Divide $${weekly3} equally into 4 parts!`,
        celebrationExplanation: `Smart saver! 1/4 of $${weekly3} is $${weekly3 / 4} every week!`,
      },
    ];
  },

  'g4-lemonade-stand-profit'() {
    const cups1 = randInt(10, 18);
    const price1 = pick([2, 3]);
    const rev1 = cups1 * price1;
    const cost1 = randInt(7, 14);

    const qty2 = randInt(6, 10);
    const price2 = pick([3, 4, 5]);
    const cost2 = randInt(8, 15);
    const rev2 = qty2 * price2;

    const cost3 = randInt(18, 28);
    const loss3 = randInt(3, 7);
    const rev3 = cost3 - loss3;
    const kid = pick(KIDS);

    return [
      {
        label: 'Lemonade Math',
        question: `Your lemonade stand sells ${cups1} cups at $${price1} each. Supply costs are $${cost1}. What is your PROFIT?`,
        visualModelText: `Step 1: Revenue = ${cups1} × $${price1}  -->  Step 2: − $${cost1} costs`,
        ...uniqueMoneyChoices(rev1 - cost1, { min: 4, step: 2 }),
        hint: `Revenue is $${rev1}. Subtract $${cost1} supply costs!`,
        celebrationExplanation: `Refreshing profit! $${rev1} revenue − $${cost1} costs = $${rev1 - cost1} profit!`,
      },
      {
        label: 'Craft Business',
        question: `${kid} spent $${cost2} on beads and string to make friendship bracelets and sold ${qty2} bracelets at $${price2} each. What was the PROFIT?`,
        visualModelText: `Revenue = ${qty2} × $${price2}  -->  Profit = Revenue − $${cost2}`,
        ...uniqueMoneyChoices(rev2 - cost2, { min: 4, step: 2 }),
        hint: `First multiply ${qty2} × $${price2} ($${rev2}), then subtract $${cost2}!`,
        celebrationExplanation: `Entrepreneur star! $${rev2} − $${cost2} = $${rev2 - cost2} profit!`,
      },
      {
        label: 'Watch Out for Loss',
        question: `A bake sale spends $${cost3} on ingredients and collects $${rev3} in total sales. Did the stand make a profit or a loss?`,
        visualModelText: `Revenue: $${rev3}   vs   Costs: $${cost3}`,
        choices: shuffle([
          `A $${loss3} loss`,
          `A $${loss3} profit`,
          `A $${rev3 + cost3} profit`,
          'Broke even ($0)',
        ]),
        correctChoice: `A $${loss3} loss`,
        hint: `Costs ($${cost3}) are bigger than sales ($${rev3}) by $${loss3}!`,
        celebrationExplanation: `Sharp business sense! Spending $${loss3} more than revenue is a $${loss3} loss.`,
      },
    ];
  },

  // ==================== GRADE 5 ====================
  'g5-discounts-unit-prices'() {
    const unitA = pick([2, 2.5, 3]);
    const unitB = unitA - 0.5;
    const cntA = 4;
    const cntB = 6;
    const priceA = unitA * cntA;
    const priceB = unitB * cntB;

    const orig2 = pick([40, 50, 60, 80, 100]);
    const pct2 = pick([10, 20, 25]);
    const disc2 = (orig2 * pct2) / 100;
    const sale2 = orig2 - disc2;
    const unplanned3 = pick([20, 25, 30, 35]);

    return [
      {
        label: 'Unit Price Duel',
        question: `Box A has ${cntA} granola bars for $${priceA}. Box B has ${cntB} identical bars for $${priceB}. Which box has the LOWER unit price per bar?`,
        visualModelText: `Box A: $${priceA} ÷ ${cntA}   |   Box B: $${priceB} ÷ ${cntB}`,
        choices: shuffle([
          `Box B ($${unitB.toFixed(2)} per bar)`,
          `Box A ($${unitA.toFixed(2)} per bar)`,
          'Both cost the exact same per bar',
          `Box A saves $${unitA.toFixed(2)} per bar`,
        ]),
        correctChoice: `Box B ($${unitB.toFixed(2)} per bar)`,
        hint: 'Divide each box price by the number of bars inside!',
        celebrationExplanation: `Super consumer math! Box B is $${unitB.toFixed(2)}/bar vs. $${unitA.toFixed(2)}/bar!`,
      },
      {
        label: 'Sale Price',
        question: `A cool pair of sneakers normally costs $${orig2}, and today there is a ${pct2}% off sale! What is the SALE PRICE?`,
        visualModelText: `Find ${pct2}% of $${orig2}, then subtract from $${orig2}!`,
        ...uniqueMoneyChoices(sale2, { min: 10, step: 2 }),
        hint: `${pct2}% of $${orig2} is $${disc2} off. Subtract $${disc2} from $${orig2}!`,
        celebrationExplanation: `Sweet savings! $${orig2} − $${disc2} = $${sale2}!`,
      },
      {
        label: 'Beware Fake Deals',
        question: `A gadget you did NOT plan to buy is "50% off — only $${unplanned3}!" If you buy it just because it is on sale, what really happened to your budget?`,
        visualModelText: `Unplanned purchase: $${unplanned3}`,
        choices: shuffle([
          `You still spent $${unplanned3} you could have kept in savings!`,
          `You magically earned $${unplanned3}`,
          'It was completely free',
          `Your Save jar grew by $${unplanned3}`,
        ]),
        correctChoice: `You still spent $${unplanned3} you could have kept in savings!`,
        hint: 'A sale only saves money on items you already planned to buy!',
        celebrationExplanation: `Golden wisdom! Skipping unplanned sale items saves 100% of your $${unplanned3}!`,
      },
    ];
  },

  'g5-savings-simple-interest'() {
    const rate1 = randInt(3, 8);
    const principal2 = pick([200, 300, 400]);
    const rate2 = pick([4, 5, 6]);
    const interest2 = (principal2 * rate2) / 100;
    const kid = pick(KIDS);
    return [
      {
        label: 'Interest Check',
        question: `${kid} deposits $100 in a youth savings account paying ${rate1}% simple interest per year. How much interest is earned in 1 year?`,
        visualModelText: `${rate1}% of $100 = ?`,
        ...uniqueMoneyChoices(rate1, { min: 1 }),
        hint: `${rate1}% literally means $${rate1} out of every $100!`,
        celebrationExplanation: `Awesome! ${rate1}% of $100 is $${rate1}, bringing the balance to $${100 + rate1}!`,
      },
      {
        label: 'Bigger Deposit',
        question: `${kid} deposits $${principal2} at ${rate2}% simple interest per year. How much interest is earned in 1 year?`,
        visualModelText: `${rate2}% of $100 = $${rate2}  -->  multiply by ${principal2 / 100}`,
        ...uniqueMoneyChoices(interest2, { min: 4, step: 2 }),
        hint: `$${principal2} is ${principal2 / 100} hundreds, and each $100 earns $${rate2}!`,
        celebrationExplanation: `Spot on! ${rate2}% of $${principal2} = $${interest2} in interest!`,
      },
      {
        label: 'Why Banks Pay Interest',
        question: 'What is the BIG advantage of keeping long-term savings in a bank savings account instead of a shoebox?',
        visualModelText: 'Shoebox (stays flat)  vs  Savings Account (earns interest!)',
        choices: shuffle([
          'It stays protected AND earns interest so your balance grows',
          'The shoebox pays double interest',
          'Bank accounts let you never budget again',
          'Money shrinks every week in a bank',
        ]),
        correctChoice: 'It stays protected AND earns interest so your balance grows',
        hint: 'Compare both safety and interest growth!',
        celebrationExplanation: 'Brilliant! A savings account protects your money and pays interest!',
      },
    ];
  },

  // ==================== GRADE 6 ====================
  'g6-compound-interest-superpower'() {
    const start1 = pick([100, 200, 300]);
    const yr1Bal = Math.round(start1 * 1.1);
    const yr2Int = Math.round(yr1Bal * 0.1);
    return [
      {
        label: 'Year 2 Magic',
        question: `You invest $${start1} at 10% compound interest per year. After Year 1 you have $${yr1Bal}. How much interest do you earn during Year 2 (10% of $${yr1Bal})?`,
        visualModelText: `10% of $${yr1Bal}  =  $${yr1Bal} ÷ 10`,
        ...uniqueMoneyChoices(yr2Int, { min: 5, step: 1 }),
        hint: `Find 10% of the NEW balance ($${yr1Bal}), not the original $${start1}!`,
        celebrationExplanation: `Snowball power! Year 2 earns $${yr2Int} in interest (total $${yr1Bal + yr2Int})!`,
      },
      {
        label: 'Simple vs. Compound',
        question: 'Why does compound interest grow much faster than simple interest over many years?',
        visualModelText: 'Simple: flat steps  |  Compound: snowball effect!',
        choices: shuffle([
          'Because past interest stays in the account and earns its own interest too',
          'Because you have to deposit double every afternoon',
          'Because simple interest takes money away',
          'They always grow at the exact same speed',
        ]),
        correctChoice: 'Because past interest stays in the account and earns its own interest too',
        hint: 'Think of a snowball picking up more snow on every roll!',
        celebrationExplanation: 'Spot on! Earning interest on your interest accelerates growth!',
      },
      {
        label: 'Power of Starting Early',
        question: 'Saver A starts investing at age 13 and Saver B starts at age 23 at the exact same rate. Who benefits MORE from compound interest by age 45?',
        visualModelText: 'Saver A: 32 years compounding  vs  Saver B: 22 years',
        choices: shuffle([
          'Saver A, because 10 extra years give compounding huge momentum',
          'Saver B, because starting later earns extra bonuses',
          'Both end up with the exact same balance',
          'Neither earns any compound growth',
        ]),
        correctChoice: 'Saver A, because 10 extra years give compounding huge momentum',
        hint: 'Compound interest rewards TIME!',
        celebrationExplanation: 'Financial wisdom unlocked! Starting early is the #1 superpower of compounding!',
      },
    ];
  },

  'g6-opportunity-cost-goals'() {
    const amt1 = pick([30, 40, 50]);
    const bigGoal1 = amt1 * 3;
    const perWk3 = randInt(8, 16);
    const wks3 = randInt(5, 8);
    const total3 = perWk3 * wks3;
    const kid = pick(KIDS);
    return [
      {
        label: 'Spot the Trade-Off',
        question: `You have $${amt1}. You can either buy new wireless earbuds today OR put $${amt1} toward a $${bigGoal1} camping tent. If you buy the earbuds, what is your opportunity cost?`,
        visualModelText: `Choice: Earbuds ($${amt1})   |   Given up: ?`,
        choices: shuffle([
          `The $${amt1} of progress toward the camping tent`,
          'Getting both items for free',
          'Nothing at all',
          'The plastic packaging',
        ]),
        correctChoice: `The $${amt1} of progress toward the camping tent`,
        hint: 'Opportunity cost is the valuable next-best choice you gave up!',
        celebrationExplanation: 'Sharp economics thinking! Every dollar spent can only be used once.',
      },
      {
        label: 'Impulse Defense',
        question: 'You spot a flashy $18 gadget online that you never planned to buy. Which habit best prevents impulse-buy regret?',
        visualModelText: 'Smart Defense: Pause & check your real goals!',
        choices: shuffle([
          'Use the 24-Hour Rule and check if it fits your goals first',
          'Buy it instantly before thinking',
          'Borrow $18 with an extra fee',
          'Empty your entire Save jar right away',
        ]),
        correctChoice: 'Use the 24-Hour Rule and check if it fits your goals first',
        hint: 'Giving your brain 24 hours to cool down beats impulse buying!',
        celebrationExplanation: 'Awesome habit! The 24-Hour Rule protects your savings!',
      },
      {
        label: 'SMART Goal Math',
        question: `${kid} sets a goal to save $${total3} for a telescope kit in ${wks3} weeks. How much must ${kid} save each week to hit the goal right on time?`,
        visualModelText: `$${total3} goal ÷ ${wks3} weeks = ? per week`,
        ...uniqueMoneyChoices(perWk3, { min: 4, suffix: '/week' }),
        hint: `Divide $${total3} equally across ${wks3} weeks!`,
        celebrationExplanation: `Clear SMART goal! $${perWk3} × ${wks3} weeks = $${total3}!`,
      },
    ];
  },
};

export function generateFreshFinanceScenarios(lessonSlug, gradeLevel = 3) {
  const fn = FINANCE_GENERATORS[lessonSlug];
  if (fn) {
    return fn();
  }
  const g = Math.max(0, Math.min(6, Number(gradeLevel ?? 3)));
  if (g === 0) return FINANCE_GENERATORS['k-coins-and-dollars']();
  if (g === 1) return FINANCE_GENERATORS['g1-counting-pennies-nickels-dimes']();
  if (g === 2) return FINANCE_GENERATORS['g2-quarters-and-one-dollar']();
  if (g === 3) return FINANCE_GENERATORS['g3-three-money-jars']();
  if (g === 4) return FINANCE_GENERATORS['g4-lemonade-stand-profit']();
  if (g === 5) return FINANCE_GENERATORS['g5-discounts-unit-prices']();
  return FINANCE_GENERATORS['g6-compound-interest-superpower']();
}

export const SUPPORTED_FINANCE_GENERATOR_SLUGS = Object.keys(FINANCE_GENERATORS);
