/**
 * Dynamic Scenario Generators for Extra Grade 6 Money Smarts Lessons
 */
import { KIDS, pick, randInt, shuffle, uniqueMoneyChoices } from './helpers.js';

export const FINANCE_GENERATORS_GRADE_6 = {
  'g6-credit-and-debt-basics'() {
    const charged1 = pick([100, 200, 300, 400]);
    const rate1 = pick([10, 15, 20]);
    const extra1 = (charged1 * rate1) / 100;

    const stmt3 = pick([120, 150, 180, 240]);
    const minPay3 = pick([25, 30, 40]);

    return [
      {
        label: 'Interest Cost',
        question: `A shopper charges $${charged1} on a credit card. Option A pays all $${charged1} on time ($0 fee). Option B leaves it unpaid and gets charged ${rate1}% interest. How much MORE does Option B cost?`,
        visualModelText: `${rate1}% of $${charged1} = ? extra`,
        ...uniqueMoneyChoices(extra1, { min: 5, step: 5, suffix: ' more' }),
        hint: `Calculate ${rate1}% of $${charged1}!`,
        celebrationExplanation: `Spot on! Carrying that balance costs $${extra1} extra in interest!`,
      },
      {
        label: 'Debit vs. Credit',
        question: 'What is the key difference between a debit card and a credit card?',
        visualModelText: 'Debit = Your Bank Balance  |  Credit = Borrowed Bill',
        choices: shuffle([
          'Debit spends your existing bank cash; credit borrows money you must repay',
          'Credit cards give unlimited free money with no bill',
          'Debit cards always charge 25% interest',
          'There is zero difference between them',
        ]),
        correctChoice: 'Debit spends your existing bank cash; credit borrows money you must repay',
        hint: 'Which card pulls from your checking balance vs. creating a loan statement?',
        celebrationExplanation: 'Crystal clear! Paying credit bills in full on time avoids debt traps!',
      },
      {
        label: 'Minimum Payment Math',
        question: `A credit card statement shows $${stmt3} spent. If someone only pays the $${minPay3} minimum payment, how much unpaid debt remains to get hit with interest?`,
        visualModelText: `$${stmt3} Statement  −  $${minPay3} Paid  =  ? Unpaid`,
        ...uniqueMoneyChoices(stmt3 - minPay3, { min: 40, step: 10 }),
        hint: `Subtract $${minPay3} from $${stmt3}!`,
        celebrationExplanation: `Sharp catch! $${stmt3 - minPay3} remains unpaid and accrues interest!`,
      },
    ];
  },

  'g6-investing-basics'() {
    const kid = pick(KIDS);
    const inv1 = pick([100, 200, 300, 500]);
    const gainPct1 = pick([10, 20]);
    const gain1 = (inv1 * gainPct1) / 100;
    const campCost = pick([120, 150, 200]);

    return [
      {
        label: 'Investment Growth',
        question: `${kid} invests $${inv1} in a diversified index fund. Over the year, the investment grows by ${gainPct1}%. What is the account worth now?`,
        visualModelText: `$${inv1}  +  ${gainPct1}% of $${inv1} ($${gain1})  =  ?`,
        ...uniqueMoneyChoices(inv1 + gain1, { min: 80, step: 10 }),
        hint: `${gainPct1}% of $${inv1} is $${gain1}. Add $${inv1} + $${gain1}!`,
        celebrationExplanation: `Growth in action! $${inv1} + $${gain1} = $${inv1 + gain1}!`,
      },
      {
        label: 'Why Diversify?',
        question: 'What does DIVERSIFICATION mean when investing money?',
        visualModelText: '1 Company Basket  vs  Many Companies Basket 🧺',
        choices: shuffle([
          'Spreading investments across many different companies to reduce risk',
          'Putting 100% of your savings into a single trendy company',
          'Spending all your cash on raffle tickets',
          'Keeping coins in three pockets of the same coat',
        ]),
        correctChoice: 'Spreading investments across many different companies to reduce risk',
        hint: 'Remember: "Don’t put all your eggs in one basket!"',
        celebrationExplanation: 'Investor wisdom! Diversification cushions you if one company stumbles!',
      },
      {
        label: 'Time Horizon',
        question: `${kid} needs $${campCost} next month to pay for summer sports camp. Where is the smartest place to keep that $${campCost}?`,
        visualModelText: 'Needed in 30 days: Safety > Short-Term Swings',
        choices: shuffle([
          `In a safe savings account so the $${campCost} cannot drop right before camp`,
          'In a volatile single stock that could drop 40% next week',
          'Send it to an online stranger promising double returns',
          'Spend it now and hope to earn it all the night before camp',
        ]),
        correctChoice: `In a safe savings account so the $${campCost} cannot drop right before camp`,
        hint: 'Money needed very soon belongs somewhere safe and steady!',
        celebrationExplanation: 'Smart match! Short-term goals belong in safe savings; investing is for multi-year goals!',
      },
    ];
  },

  'g6-scams-and-smart-online-spending'() {
    const monthly1 = randInt(6, 12);
    const annual1 = monthly1 * 12;

    const itemA = randInt(16, 24);
    const shipA = randInt(7, 10);
    const totA = itemA + shipA;
    const saveB = randInt(2, 5);
    const totB = totA - saveB;

    return [
      {
        label: 'Annual Subscription Cost',
        question: `An app subscription costs $${monthly1} per month. If you keep it for a full year (12 months), how much does it cost altogether?`,
        visualModelText: `12 months  ×  $${monthly1}/month  =  ?`,
        ...uniqueMoneyChoices(annual1, { min: 24, step: 6 }),
        hint: `Multiply 12 × $${monthly1} (10 × $${monthly1} + 2 × $${monthly1})!`,
        celebrationExplanation: `Eye-opening math! $${monthly1}/month adds up to $${annual1} a year!`,
      },
      {
        label: 'True Checkout Total',
        question: `Shop A lists headphones for $${itemA} plus $${shipA} shipping. Shop B lists the same headphones for $${totB} with FREE shipping. Which shop costs LESS overall?`,
        visualModelText: `Shop A: $${itemA} + $${shipA} = $${totA}   |   Shop B: $${totB} + $0 = $${totB}`,
        choices: shuffle([
          `Shop B at $${totB} total (saves $${saveB})`,
          `Shop A at $${itemA} total`,
          `Both cost $${totB} total`,
          `Shop A saves $${shipA}`,
        ]),
        correctChoice: `Shop B at $${totB} total (saves $${saveB})`,
        hint: `Add $${itemA} + $${shipA} shipping for Shop A ($${totA}) and compare to $${totB}!`,
        celebrationExplanation: `No hidden-fee tricks! $${totB} total beats $${totA} total by $${saveB}!`,
      },
      {
        label: 'Spot the Scam',
        question: 'A message pops up: "URGENT! Send $15 and your password in 5 minutes to unlock a $1,000 gift card!" What is the smartest action?',
        visualModelText: 'Urgent Timer + Upfront Fee + Password = 🚩 SCAM!',
        choices: shuffle([
          'Close it immediately and tell a trusted adult — it is a scam',
          'Pay the $15 fast before the timer hits zero',
          'Share your password to see if the prize arrives',
          'Send it to classmates so they send $15 too',
        ]),
        correctChoice: 'Close it immediately and tell a trusted adult — it is a scam',
        hint: 'Real prizes never demand upfront money or account passwords!',
        celebrationExplanation: 'Cyber-safe superstar! Never share passwords or pay upfront fees for "prizes"!',
      },
    ];
  },
};
