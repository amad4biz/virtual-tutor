/**
 * Dynamic Scenario Generators for Extra K & Grade 1 Money Smarts Lessons
 */
import { KIDS, pick, randInt, shuffle, uniqueMoneyChoices } from './helpers.js';

export const FINANCE_GENERATORS_GRADE_0_1 = {
  'k-where-money-comes-from'() {
    const kid = pick(KIDS);
    const earnA = randInt(1, 3);
    const earnB = randInt(1, 3);
    const helper = pick([
      { role: 'baker', work: 'bakes warm bread', item: 'bread', emoji: '🍞' },
      { role: 'farmer', work: 'grows crisp apples', item: 'apples', emoji: '🍎' },
      { role: 'barber', work: 'gives neat haircuts', item: 'a haircut', emoji: '✂️' },
      { role: 'mechanic', work: 'fixes family cars', item: 'car repairs', emoji: '🔧' },
    ]);

    return [
      {
        label: 'Job Check',
        question: 'How do people earn money to pay for food, homes, and clothes?',
        visualModelText: 'Helpful Job  -->  💵',
        choices: shuffle([
          'By doing helpful work or a job',
          'By picking dollar bills off trees',
          'By wishing at the clouds',
          'By coloring paper green',
        ]),
        correctChoice: 'By doing helpful work or a job',
        hint: 'Think about what teachers, bakers, and builders do every day!',
        celebrationExplanation: 'Hoo-hoo! People earn money by doing helpful work!',
      },
      {
        label: 'Helper Coins',
        question: `${kid} earned $${earnA} helping water flowers and $${earnB} helping put away toys. How many dollars did ${kid} earn altogether?`,
        visualModelText: `$${earnA}  +  $${earnB}  =  ?`,
        ...uniqueMoneyChoices(earnA + earnB, { min: 1 }),
        hint: `Start at ${earnA} and count up ${earnB} more!`,
        celebrationExplanation: `Awesome helper! $${earnA} + $${earnB} = $${earnA + earnB} earned!`,
      },
      {
        label: 'Community Helper',
        question: `A ${helper.role} ${helper.work} for neighbors. What does the ${helper.role} earn when customers pay for ${helper.item}?`,
        visualModelText: `${helper.emoji} Helpful Work  <-->  💵 ?`,
        choices: shuffle([
          'Money for their hard work',
          'Piles of rocks from the park',
          'Magic invisible beans',
          'Nothing at all',
        ]),
        correctChoice: 'Money for their hard work',
        hint: `Customers pay money for the ${helper.role}’s helpful work!`,
        celebrationExplanation: `Spot on! The ${helper.role} earns money for helping the community!`,
      },
    ];
  },

  'k-spend-or-save'() {
    const kid = pick(KIDS);
    const startSaved = randInt(2, 5);
    const addSaved = randInt(1, 3);
    const hasNow = randInt(3, 6);
    const moreNeeded = randInt(2, 3);
    const goalPrice = hasNow + moreNeeded;
    const toy = pick(['puzzle', 'storybook', 'soccer ball', 'paint set']);

    return [
      {
        label: 'Save Meaning',
        question: `${kid} puts $${startSaved} into a piggy bank to keep safe for next week. What is ${kid} doing with the money?`,
        visualModelText: `$${startSaved}  -->  🐷 Piggy Bank`,
        choices: shuffle([
          'Saving it for later',
          'Spending it right now',
          'Losing it',
          'Throwing it away',
        ]),
        correctChoice: 'Saving it for later',
        hint: 'Keeping money safe for later is called s-a-v-i-n-g!',
        celebrationExplanation: 'Yay! Putting money in a piggy bank for later is saving!',
      },
      {
        label: 'Piggy Bank Add',
        question: `${kid} has $${startSaved} in a piggy bank and saves $${addSaved} more today. How much money is in the piggy bank now?`,
        visualModelText: `$${startSaved}  +  $${addSaved}  =  ?`,
        ...uniqueMoneyChoices(startSaved + addSaved, { min: 2 }),
        hint: `Count up ${addSaved} from ${startSaved}!`,
        celebrationExplanation: `Super saver! $${startSaved} + $${addSaved} = $${startSaved + addSaved}!`,
      },
      {
        label: 'Big Goal Choice',
        question: `${kid} has $${hasNow} and wants a $${goalPrice} ${toy}. What should ${kid} do to get the ${toy}?`,
        visualModelText: `Has: $${hasNow}   |   Cost: $${goalPrice}`,
        choices: shuffle([
          `Save $${moreNeeded} more until reaching $${goalPrice}`,
          `Spend all $${hasNow} on candy right now`,
          'Throw the money in the mud',
          'Forget how to count coins',
        ]),
        correctChoice: `Save $${moreNeeded} more until reaching $${goalPrice}`,
        hint: `$${hasNow} + $${moreNeeded} = $${goalPrice}!`,
        celebrationExplanation: `Smart patience! Saving $${moreNeeded} more reaches $${goalPrice} for the ${toy}!`,
      },
    ];
  },

  'k-sharing-and-giving'() {
    const kid = pick(KIDS);
    const mon = randInt(1, 3);
    const fri = randInt(1, 3);
    const start = randInt(4, 7);
    const give = randInt(1, 2);

    return [
      {
        label: 'Share Jar Job',
        question: 'Which jar is made especially for helping others or giving a kind gift?',
        visualModelText: '🏦 Save   |   🛍️ Spend   |   ❤️ ?',
        choices: shuffle(['The Share jar', 'The Cookie jar', 'The Trash bin', 'The Shoe box']),
        correctChoice: 'The Share jar',
        hint: 'Look for the jar with a kind heart ❤️!',
        celebrationExplanation: 'Heart of gold! The Share jar is for helping others and giving!',
      },
      {
        label: 'Kind Donation',
        question: `${kid} puts $${mon} in the Share jar on Monday and $${fri} more on Friday. How many dollars can ${kid} donate?`,
        visualModelText: `$${mon}  +  $${fri}  =  ?`,
        ...uniqueMoneyChoices(mon + fri, { min: 1 }),
        hint: `Add $${mon} + $${fri}!`,
        celebrationExplanation: `So generous! $${mon} + $${fri} = $${mon + fri} ready to share!`,
      },
      {
        label: 'Left After Sharing',
        question: `${kid} has $${start} and donates $${give} to a local food pantry. How many dollars does ${kid} still have left?`,
        visualModelText: `$${start}  −  $${give}  =  ?`,
        ...uniqueMoneyChoices(start - give, { min: 1 }),
        hint: `Start at ${start} and count back ${give}!`,
        celebrationExplanation: `Wonderful kindness! $${start} − $${give} = $${start - give} left!`,
      },
    ];
  },

  'g1-coin-trades'() {
    const kid = pick(KIDS);
    const pennyTrade = pick([
      { coin: '1 nickel (5¢)', count: 5, ans: '5 pennies', choices: ['2 pennies', '5 pennies', '10 pennies', '25 pennies'] },
      { coin: '1 dime (10¢)', count: 10, ans: '10 pennies', choices: ['5 pennies', '10 pennies', '15 pennies', '25 pennies'] },
      { coin: '1 quarter (25¢)', count: 25, ans: '25 pennies', choices: ['5 pennies', '10 pennies', '20 pennies', '25 pennies'] },
    ]);
    const singleMatch = pick([
      { prompt: '2 nickels (5¢ each)', vis: '[5¢] + [5¢] = 10¢', ans: '1 Dime (10¢)', hint: '5¢ + 5¢ = 10¢!' },
      { prompt: '5 nickels (5¢ each)', vis: '[5¢] + [5¢] + [5¢] + [5¢] + [5¢] = 25¢', ans: '1 Quarter (25¢)', hint: 'Count by 5s five times: 5, 10, 15, 20, 25!' },
      { prompt: '5 pennies (1¢ each)', vis: '[1¢][1¢][1¢][1¢][1¢] = 5¢', ans: '1 Nickel (5¢)', hint: 'Five 1¢ pennies equal 5¢!' },
    ]);
    const dimes = randInt(1, 3);
    const nickelsOut = dimes * 2;

    return [
      {
        label: 'Penny Trade',
        question: `How many pennies (1¢ each) make a fair trade for ${pennyTrade.coin}?`,
        visualModelText: `[? pennies]  =  [${pennyTrade.coin}]`,
        choices: shuffle(pennyTrade.choices),
        correctChoice: pennyTrade.ans,
        hint: `Each penny is worth 1¢, and you want ${pennyTrade.count}¢!`,
        celebrationExplanation: `Fair trade! ${pennyTrade.ans} equal ${pennyTrade.coin}!`,
      },
      {
        label: 'Same Value Coin',
        question: `${kid} has ${singleMatch.prompt}. Which single coin has the EXACT same value?`,
        visualModelText: singleMatch.vis,
        choices: shuffle(['1 Penny (1¢)', '1 Nickel (5¢)', '1 Dime (10¢)', '1 Quarter (25¢)']),
        correctChoice: singleMatch.ans,
        hint: singleMatch.hint,
        celebrationExplanation: `Spot on! ${singleMatch.prompt} trades evenly for ${singleMatch.ans}!`,
      },
      {
        label: 'Dime Swap',
        question: `${kid} trades ${dimes} ${dimes === 1 ? 'dime (10¢)' : 'dimes (10¢ each)'} for nickels (5¢ each). How many nickels should ${kid} get?`,
        visualModelText: `${dimes * 10}¢  ÷  5¢ each  =  ? nickels`,
        ...uniqueMoneyChoices(nickelsOut, { min: 1, prefix: '', suffix: ' nickels' }),
        hint: `Each 10¢ dime trades for 2 nickels (${dimes * 10}¢ total)!`,
        celebrationExplanation: `Awesome trade! ${nickelsOut} nickels × 5¢ = ${dimes * 10}¢!`,
      },
    ];
  },

  'g1-price-tags'() {
    const kid = pick(KIDS);
    const lowCents = pick([10, 15, 20, 25]);
    const highCents = lowCents + pick([10, 15, 20]);
    const wallet = randInt(8, 14);
    const tagPrice = randInt(3, wallet - 2);
    const itemA = randInt(3, 7);
    const itemB = randInt(3, 7);

    return [
      {
        label: 'Cheaper Tag',
        question: `At the school shop, a pencil tag says ${lowCents}¢ and a ruler tag says ${highCents}¢. Which item costs LESS?`,
        visualModelText: `Pencil: ${lowCents}¢   vs   Ruler: ${highCents}¢`,
        choices: shuffle([
          `The pencil (${lowCents}¢)`,
          `The ruler (${highCents}¢)`,
          'Both cost the exact same',
          'Neither has a price tag',
        ]),
        correctChoice: `The pencil (${lowCents}¢)`,
        hint: `Compare ${lowCents} and ${highCents} — which number is smaller?`,
        celebrationExplanation: `Sharp shopper! ${lowCents}¢ is less than ${highCents}¢!`,
      },
      {
        label: 'Change Left',
        question: `${kid} has $${wallet} in a wallet and buys a jump rope with a $${tagPrice} price tag. How many dollars are left?`,
        visualModelText: `Wallet: $${wallet}  −  Price Tag: $${tagPrice}  =  ?`,
        ...uniqueMoneyChoices(wallet - tagPrice, { min: 1 }),
        hint: `Subtract $${wallet} − $${tagPrice}!`,
        celebrationExplanation: `Ka-ching! $${wallet} − $${tagPrice} = $${wallet - tagPrice} left!`,
      },
      {
        label: 'Two Price Tags',
        question: `A crayon box tag says $${itemA} and a sketch pad tag says $${itemB}. How much do BOTH items cost together?`,
        visualModelText: `$${itemA}  +  $${itemB}  =  ?`,
        ...uniqueMoneyChoices(itemA + itemB, { min: 4 }),
        hint: `Add $${itemA} + $${itemB}!`,
        celebrationExplanation: `Great adding! $${itemA} + $${itemB} = $${itemA + itemB} total!`,
      },
    ];
  },

  'g1-earning-with-chores'() {
    const kid = pick(KIDS);
    const sat = randInt(2, 5);
    const sun = randInt(2, 5);
    const perDay = randInt(2, 3);
    const days = randInt(3, 4);
    const goal = randInt(10, 15);
    const earned = randInt(4, goal - 2);

    return [
      {
        label: 'Weekend Chores',
        question: `${kid} earned $${sat} sweeping the porch on Saturday and $${sun} sorting laundry on Sunday. How much did ${kid} earn in all?`,
        visualModelText: `$${sat}  +  $${sun}  =  ?`,
        ...uniqueMoneyChoices(sat + sun, { min: 3 }),
        hint: `Add $${sat} + $${sun}!`,
        celebrationExplanation: `Hard worker! $${sat} + $${sun} = $${sat + sun} earned!`,
      },
      {
        label: 'Daily Helper',
        question: `${kid} earns $${perDay} each day for feeding the neighbor’s pet and helps for ${days} days. How much money does ${kid} earn?`,
        visualModelText: Array(days).fill(`$${perDay}`).join(' + ') + ' = ?',
        ...uniqueMoneyChoices(perDay * days, { min: 4 }),
        hint: `Skip-count by ${perDay}s ${days} times!`,
        celebrationExplanation: `Awesome consistency! ${days} days × $${perDay} = $${perDay * days}!`,
      },
      {
        label: 'Chore Goal',
        question: `${kid} needs $${goal} for a board game and has earned $${earned} on the chore chart so far. How many MORE dollars does ${kid} need?`,
        visualModelText: `Goal: $${goal}   |   Earned: $${earned}   |   Still needs: ?`,
        ...uniqueMoneyChoices(goal - earned, { min: 1 }),
        hint: `Count up from $${earned} to $${goal}!`,
        celebrationExplanation: `Almost there! $${earned} + $${goal - earned} = $${goal}!`,
      },
    ];
  },
};
