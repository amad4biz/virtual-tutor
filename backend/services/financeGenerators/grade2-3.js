/**
 * Dynamic Scenario Generators for Extra Grade 2 & Grade 3 Money Smarts Lessons
 */
import { KIDS, pick, randInt, shuffle, uniqueMoneyChoices } from './helpers.js';

export const FINANCE_GENERATORS_GRADE_2_3 = {
  'g2-bills-and-coins-together'() {
    const kid = pick(KIDS);
    const fiveCount = 1;
    const ones1 = randInt(1, 4);
    const q1 = randInt(1, 3);
    const tot1 = 5 + ones1 + q1 * 0.25;

    const bill2 = pick([5, 10]);
    const tot2 = bill2 + 1; // 4 quarters = $1.00

    const tenBill = 10;
    const d3 = randInt(1, 3);
    const n3 = randInt(1, 2);
    const cents3 = d3 * 10 + n3 * 5;
    const tot3 = tenBill + cents3 / 100;

    return [
      {
        label: 'Wallet Count',
        question: `${kid} has ${fiveCount} $5 bill, ${ones1} $1 ${ones1 === 1 ? 'bill' : 'bills'}, and ${q1} ${q1 === 1 ? 'quarter (25¢)' : 'quarters (25¢ each)'}. How much money does ${kid} have?`,
        visualModelText: `$5 + ${'$1 + '.repeat(ones1)}${q1 * 25}¢ = ?`,
        ...uniqueMoneyChoices(tot1, { min: 2, step: 0.25, decimals: 2 }),
        hint: `Add the bills first ($${5 + ones1}), then add ${q1 * 25}¢!`,
        celebrationExplanation: `Spot on! $${5 + ones1} in bills + ${q1 * 25}¢ = $${tot1.toFixed(2)}!`,
      },
      {
        label: 'Coin Level-Up',
        question: `${kid} has one $${bill2} bill and 4 quarters (25¢ each). How much money does ${kid} have altogether?`,
        visualModelText: `$${bill2}  +  [25¢][25¢][25¢][25¢]`,
        ...uniqueMoneyChoices(tot2, { min: 2, step: 0.5, decimals: 2 }),
        hint: '4 quarters equal 100¢ = $1.00!',
        celebrationExplanation: `Level up! 4 quarters make $1.00, and $${bill2} + $1.00 = $${tot2.toFixed(2)}!`,
      },
      {
        label: 'Exact Total',
        question: `${kid} has a $10 bill, ${d3} ${d3 === 1 ? 'dime (10¢)' : 'dimes (10¢ each)'}, and ${n3} ${n3 === 1 ? 'nickel (5¢)' : 'nickels (5¢ each)'}. What is the exact total?`,
        visualModelText: `$10  +  ${d3 * 10}¢ + ${n3 * 5}¢`,
        ...uniqueMoneyChoices(tot3, { min: 5, step: 0.05, decimals: 2 }),
        hint: `Coins add up to ${cents3}¢, plus the $10 bill!`,
        celebrationExplanation: `Awesome wallet math! $10 + ${cents3}¢ = $${tot3.toFixed(2)}!`,
      },
    ];
  },

  'g2-needs-wants-budget'() {
    const kid = pick(KIDS);
    const budget1 = randInt(14, 20);
    const needs1 = randInt(7, 11);

    const budget2 = randInt(11, 15);
    const lunch2 = budget2 - randInt(4, 6);
    const left2 = budget2 - lunch2;
    const fitWantPrice = left2 - 1;

    const budget3 = randInt(16, 22);
    const needA = randInt(5, 7);
    const needB = randInt(5, 7);

    return [
      {
        label: 'Left for Fun',
        question: `${kid} brings $${budget1} to the school store. Required notebooks and pencils (Needs) cost $${needs1}. How much is left for a fun Want?`,
        visualModelText: `$${budget1} Budget  −  $${needs1} Needs  =  ?`,
        ...uniqueMoneyChoices(budget1 - needs1, { min: 1 }),
        hint: `Subtract $${needs1} from $${budget1}!`,
        celebrationExplanation: `Smart order! $${budget1} − $${needs1} = $${budget1 - needs1} left for a Want!`,
      },
      {
        label: 'Pick What Fits',
        question: `After buying lunch (a Need) for $${lunch2} out of $${budget2}, ${kid} has $${left2} left. Which fun Want fits inside ${kid}’s remaining money?`,
        visualModelText: `Remaining money: $${budget2} − $${lunch2} = $${left2}`,
        choices: shuffle([
          `A $${fitWantPrice} sticker book`,
          `A $${left2 + 3} board game`,
          `A $${left2 + 5} plush bear`,
          `A $${left2 + 2} Lego pack`,
        ]),
        correctChoice: `A $${fitWantPrice} sticker book`,
        hint: `Pick the item that costs $${left2} or LESS!`,
        celebrationExplanation: `Great choice! $${fitWantPrice} fits inside $${left2} with $1 left to save!`,
      },
      {
        label: 'Two Needs First',
        question: `${kid} has $${budget3} and needs warm socks ($${needA}) and a water bottle ($${needB}). After buying BOTH Needs, how much is left?`,
        visualModelText: `$${budget3}  −  ($${needA} + $${needB})  =  ?`,
        ...uniqueMoneyChoices(budget3 - needA - needB, { min: 1 }),
        hint: `First add $${needA} + $${needB} = $${needA + needB}, then subtract from $${budget3}!`,
        celebrationExplanation: `Super planner! $${budget3} − $${needA + needB} = $${budget3 - needA - needB} remaining!`,
      },
    ];
  },

  'g2-saving-for-a-goal'() {
    const kid = pick(KIDS);
    const start1 = randInt(3, 7);
    const perWk1 = randInt(3, 5);
    const wks1 = randInt(2, 4);
    const tot1 = start1 + perWk1 * wks1;

    const goal2 = randInt(22, 30);
    const saved2 = randInt(13, goal2 - 4);

    const perWk3 = randInt(3, 5);
    const savedTwoWks = perWk3 * 2;
    const gift3 = randInt(3, 5);
    const needMore3 = randInt(3, 6);
    const goal3 = savedTwoWks + gift3 + needMore3;

    return [
      {
        label: 'Chart Total',
        question: `${kid} starts with $${start1} in a Save jar and adds $${perWk1} each week for ${wks1} weeks. How much is on the savings chart now?`,
        visualModelText: `$${start1}  +  (${wks1} × $${perWk1})  =  ?`,
        ...uniqueMoneyChoices(tot1, { min: 8 }),
        hint: `${wks1} weeks of $${perWk1} is $${perWk1 * wks1}. Add the starting $${start1}!`,
        celebrationExplanation: `Awesome tracking! $${start1} + $${perWk1 * wks1} = $${tot1} saved!`,
      },
      {
        label: 'Dollars to Go',
        question: `${kid}’s goal chart is a $${goal2} scooter. So far the chart shows $${saved2} saved. How many MORE dollars are needed to reach $${goal2}?`,
        visualModelText: `$${goal2} Goal  −  $${saved2} Saved  =  ?`,
        ...uniqueMoneyChoices(goal2 - saved2, { min: 2 }),
        hint: `Count up from $${saved2} to $${goal2}!`,
        celebrationExplanation: `Right on track! $${saved2} + $${goal2 - saved2} = $${goal2}!`,
      },
      {
        label: 'Bonus Boost',
        question: `${kid} wants a $${goal3} art set. After saving $${savedTwoWks}, Grandma gifts $${gift3} more! How many MORE dollars does ${kid} still need?`,
        visualModelText: `Saved: $${savedTwoWks} + $${gift3} = $${savedTwoWks + gift3}   |   Goal: $${goal3}`,
        ...uniqueMoneyChoices(needMore3, { min: 1 }),
        hint: `Add $${savedTwoWks} + $${gift3} = $${savedTwoWks + gift3}, then subtract from $${goal3}!`,
        celebrationExplanation: `Sweet boost! $${savedTwoWks + gift3} saved leaves just $${needMore3} to reach $${goal3}!`,
      },
    ];
  },

  'g3-making-change'() {
    const kid = pick(KIDS);
    const price1 = randInt(11, 17);
    const change1 = 20 - price1;

    const bill2 = pick([5, 10]);
    const whole2 = randInt(2, bill2 - 1);
    const cents2 = pick([25, 50, 75]);
    const price2 = whole2 + cents2 / 100;
    const change2 = Number((bill2 - price2).toFixed(2));

    const itemA = randInt(4, 8);
    const itemB = randInt(3, 7);
    const change3 = 20 - (itemA + itemB);

    return [
      {
        label: '$20 Bill Change',
        question: `${kid} buys a $${price1} science kit and pays with a $20 bill. How much change should ${kid} receive?`,
        visualModelText: `$20  −  $${price1}  =  ?`,
        ...uniqueMoneyChoices(change1, { min: 1 }),
        hint: `Count up from $${price1} to $20!`,
        celebrationExplanation: `Exact change! $20 − $${price1} = $${change1} back!`,
      },
      {
        label: 'Dollars & Cents Change',
        question: `${kid} buys a snack for $${price2.toFixed(2)} and hands the cashier a $${bill2}.00 bill. How much change comes back?`,
        visualModelText: `$${bill2}.00  −  $${price2.toFixed(2)}  =  ?`,
        ...uniqueMoneyChoices(change2, { min: 0.25, step: 0.25, decimals: 2 }),
        hint: `Add ${100 - cents2}¢ to reach $${whole2 + 1}.00, then count up to $${bill2}.00!`,
        celebrationExplanation: `Awesome counting up! $${price2.toFixed(2)} + $${change2.toFixed(2)} = $${bill2}.00!`,
      },
      {
        label: 'Two-Item Receipt',
        question: `${kid} buys a $${itemA} sandwich and a $${itemB} fruit cup, paying with a $20 bill. How much change should be on the receipt?`,
        visualModelText: `Step 1: $${itemA} + $${itemB} = $${itemA + itemB}   |   Step 2: $20 − $${itemA + itemB}`,
        ...uniqueMoneyChoices(change3, { min: 2 }),
        hint: `First add $${itemA} + $${itemB} ($${itemA + itemB}), then subtract from $20!`,
        celebrationExplanation: `Receipt verified! $20 − $${itemA + itemB} = $${change3} change!`,
      },
    ];
  },

  'g3-comparing-deals'() {
    const count1 = pick([3, 4, 5, 6]);
    const unit1 = randInt(2, 5);
    const packPrice1 = count1 * unit1;

    const basePrice2 = randInt(16, 24);
    const coupon2 = randInt(3, 6);
    const storeA2 = basePrice2 - coupon2;
    const storeB2 = storeA2 + randInt(1, 3);

    const single3 = randInt(3, 6);
    const qty3 = pick([3, 4]);
    const save3 = randInt(2, 4);
    const pack3 = single3 * qty3 - save3;

    return [
      {
        label: 'Cost Per Item',
        question: `A ${count1}-pack of sports balls costs $${packPrice1}. How much does EACH ball cost inside the ${count1}-pack?`,
        visualModelText: `$${packPrice1}  ÷  ${count1}  =  ? each`,
        ...uniqueMoneyChoices(unit1, { min: 1 }),
        hint: `Divide $${packPrice1} equally by ${count1}!`,
        celebrationExplanation: `Sharp division! $${packPrice1} ÷ ${count1} = $${unit1} each!`,
      },
      {
        label: 'Coupon Duel',
        question: `FunZone sells a board game for $${basePrice2} with a "$${coupon2} off" coupon. Corner Toy sells it for $${storeB2} with no coupon. Which is cheaper?`,
        visualModelText: `FunZone: $${basePrice2} − $${coupon2} = ?   vs   Corner Toy: $${storeB2}`,
        choices: shuffle([
          `FunZone at $${storeA2} (saves $${storeB2 - storeA2})`,
          `Corner Toy at $${storeB2}`,
          `Both cost $${storeB2}`,
          `FunZone at $${basePrice2 + coupon2}`,
        ]),
        correctChoice: `FunZone at $${storeA2} (saves $${storeB2 - storeA2})`,
        hint: `Subtract the $${coupon2} coupon from $${basePrice2} first!`,
        celebrationExplanation: `Savvy shopper! $${basePrice2} − $${coupon2} = $${storeA2}, beating $${storeB2}!`,
      },
      {
        label: 'Pack vs. Singles',
        question: `Single notebooks cost $${single3} each. A ${qty3}-pack of identical notebooks costs $${pack3}. How much do you SAVE buying the ${qty3}-pack instead of ${qty3} singles?`,
        visualModelText: `${qty3} singles: ${qty3} × $${single3} = $${single3 * qty3}   |   ${qty3}-pack: $${pack3}`,
        ...uniqueMoneyChoices(save3, { min: 1 }),
        hint: `Multiply ${qty3} × $${single3} ($${single3 * qty3}), then subtract $${pack3}!`,
        celebrationExplanation: `Awesome deal spotting! $${single3 * qty3} − $${pack3} = $${save3} saved!`,
      },
    ];
  },

  'g3-giving-and-donating'() {
    const kid = pick(KIDS);
    const donate1 = randInt(6, 14);

    const bagCost2 = pick([3, 4, 5, 6]);
    const bags2 = randInt(4, 9);
    const raised2 = bagCost2 * bags2;

    const goal3 = pick([40, 50, 60]);
    const wkA = randInt(12, 19);
    const wkB = randInt(11, 18);

    return [
      {
        label: 'Matching Gift',
        question: `${kid} donates $${donate1} from the Share jar to an animal shelter, and a local sponsor matches every dollar 1-for-1! How much does the shelter receive in total?`,
        visualModelText: `$${donate1} donation  +  $${donate1} match  =  ?`,
        ...uniqueMoneyChoices(donate1 * 2, { min: 6, step: 2 }),
        hint: `Double $${donate1} ($${donate1} + $${donate1})!`,
        celebrationExplanation: `Double the kindness! $${donate1} + $${donate1} = $${donate1 * 2} for the shelter!`,
      },
      {
        label: 'Meal Bags',
        question: `Each meal bag for the community pantry costs $${bagCost2} to pack. How many meal bags can a class pack with $${raised2} in donations?`,
        visualModelText: `$${raised2}  ÷  $${bagCost2} per bag  =  ? bags`,
        ...uniqueMoneyChoices(bags2, { min: 2, prefix: '', suffix: ' bags' }),
        hint: `Think: ${bagCost2} × ? = ${raised2}!`,
        celebrationExplanation: `Amazing impact! $${raised2} ÷ $${bagCost2} = ${bags2} meal bags!`,
      },
      {
        label: 'Fundraiser Goal',
        question: `Grade 3 wants to raise $${goal3} for playground trees. Week 1 raised $${wkA} and Week 2 raised $${wkB}. How much MORE is needed to reach $${goal3}?`,
        visualModelText: `$${goal3}  −  ($${wkA} + $${wkB})  =  ?`,
        ...uniqueMoneyChoices(goal3 - wkA - wkB, { min: 2 }),
        hint: `Add $${wkA} + $${wkB} = $${wkA + wkB} first, then subtract from $${goal3}!`,
        celebrationExplanation: `Teamwork! $${wkA + wkB} raised leaves $${goal3 - wkA - wkB} to hit $${goal3}!`,
      },
    ];
  },
};
