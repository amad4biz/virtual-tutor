/**
 * Dynamic Scenario Generators for Extra Grade 4 & Grade 5 Money Smarts Lessons
 */
import { KIDS, pick, randInt, shuffle, uniqueMoneyChoices } from './helpers.js';

export const FINANCE_GENERATORS_GRADE_4_5 = {
  'g4-tax-and-tips-basics'() {
    const kid = pick(KIDS);
    const tens1 = randInt(2, 5);
    const shelf1 = tens1 * 10;
    const tax1 = tens1; // $1 per $10

    const tens2 = randInt(2, 5);
    const meal2 = tens2 * 10;
    const tipPerTen = pick([1, 2]);
    const tip2 = tens2 * tipPerTen;

    const item3 = randInt(12, 18);
    const tax3 = randInt(1, 2);
    const cash3 = item3 + tax3;

    return [
      {
        label: 'Checkout Total',
        question: `A board game has a $${shelf1} shelf tag. Sales tax adds $1 for every $10 spent. What is the total price at the register?`,
        visualModelText: `$${shelf1} is ${tens1} tens  -->  Tax = $${tax1}  -->  $${shelf1} + $${tax1}`,
        ...uniqueMoneyChoices(shelf1 + tax1, { min: 10 }),
        hint: `Tax is $${tax1} (${tens1} × $1). Add $${shelf1} + $${tax1}!`,
        celebrationExplanation: `No register surprise! $${shelf1} + $${tax1} tax = $${shelf1 + tax1} total!`,
      },
      {
        label: 'Diner Tip',
        question: `Lunch at Sunny Diner costs $${meal2}. Your family leaves a $${tipPerTen} tip for every $10 on the bill. How much is the TIP?`,
        visualModelText: `$${meal2} is ${tens2} tens  -->  ${tens2} × $${tipPerTen} = ? tip`,
        ...uniqueMoneyChoices(tip2, { min: 2 }),
        hint: `Multiply ${tens2} tens × $${tipPerTen}!`,
        celebrationExplanation: `Friendly mental math! ${tens2} × $${tipPerTen} = $${tip2} tip!`,
      },
      {
        label: 'Wallet Cushion',
        question: `${kid} has $${cash3} cash and picks a $${item3} sports cap, plus $${tax3} sales tax. Does ${kid} have enough money?`,
        visualModelText: `$${item3} Cap  +  $${tax3} Tax  =  $${cash3} Total`,
        choices: shuffle([
          `Yes — $${item3} + $${tax3} tax equals $${cash3} exactly!`,
          `No — ${kid} needs $${cash3 + 5}`,
          'Yes — with $6 left over',
          `No — tax adds $${tax3 + 4}`,
        ]),
        correctChoice: `Yes — $${item3} + $${tax3} tax equals $${cash3} exactly!`,
        hint: `Add $${item3} + $${tax3} tax and compare to $${cash3}!`,
        celebrationExplanation: `Spot on! Planning for the $${tax3} tax made $${cash3} cover it cleanly!`,
      },
    ];
  },

  'g4-spending-plan-tracker'() {
    const kid = pick(KIDS);
    const snackCost = randInt(2, 4);
    const days = randInt(4, 5);

    const start2 = randInt(18, 28);
    const earned2 = randInt(6, 12);
    const outA = randInt(5, 8);
    const outB = randInt(3, 6);
    const end2 = start2 + earned2 - outA - outB;

    const wkLeak3 = randInt(6, 12);
    const wks3 = randInt(4, 7);

    return [
      {
        label: 'Spot the Leak',
        question: `${kid} buys a $${snackCost} treat after school ${days} days every week. How much money leaks onto treats in 1 week?`,
        visualModelText: `${days} days  ×  $${snackCost}  =  ?`,
        ...uniqueMoneyChoices(snackCost * days, { min: 4 }),
        hint: `Multiply ${days} × $${snackCost}!`,
        celebrationExplanation: `Leak spotted! ${days} × $${snackCost} = $${snackCost * days} per week!`,
      },
      {
        label: 'Notebook Balance',
        question: `${kid} starts Monday with $${start2}. The tracker shows: +$${earned2} earned, −$${outA} book, −$${outB} snack. What is Friday’s balance?`,
        visualModelText: `$${start2} + $${earned2} − $${outA} − $${outB} = ?`,
        ...uniqueMoneyChoices(end2, { min: 5 }),
        hint: `Add $${start2} + $${earned2} ($${start2 + earned2}), then subtract $${outA + outB}!`,
        celebrationExplanation: `Clean tracking! $${start2 + earned2} − $${outA + outB} = $${end2} left!`,
      },
      {
        label: 'Plug the Leak',
        question: `${kid} spends $${wkLeak3}/week on vending drinks. By bringing a water bottle from home instead, how much will ${kid} save in ${wks3} weeks?`,
        visualModelText: `${wks3} weeks  ×  $${wkLeak3} saved  =  ?`,
        ...uniqueMoneyChoices(wkLeak3 * wks3, { min: 15, step: 3 }),
        hint: `Multiply ${wks3} × $${wkLeak3}!`,
        celebrationExplanation: `Huge win! Plugging that leak saves $${wkLeak3 * wks3} in ${wks3} weeks!`,
      },
    ];
  },

  'g4-banking-basics'() {
    const kid = pick(KIDS);
    const start1 = randInt(25, 55);
    const dep1 = randInt(12, 24);

    const start2 = randInt(45, 75);
    const with2 = randInt(12, 25);
    const dep2 = randInt(8, 18);
    const bal2 = start2 - with2 + dep2;

    return [
      {
        label: 'Deposit Boost',
        question: `${kid}’s youth bank account has a $${start1} balance. ${kid} makes a $${dep1} DEPOSIT. What is the new balance?`,
        visualModelText: `$${start1} Balance  +  $${dep1} Deposit  =  ?`,
        ...uniqueMoneyChoices(start1 + dep1, { min: 20, step: 2 }),
        hint: `A deposit adds money IN: $${start1} + $${dep1}!`,
        celebrationExplanation: `Balance boosted! $${start1} + $${dep1} = $${start1 + dep1}!`,
      },
      {
        label: 'Withdrawal & Deposit',
        question: `${kid} has $${start2} in checking, makes a $${with2} debit WITHDRAWAL for a book, and deposits $${dep2} from chores. What is the new balance?`,
        visualModelText: `$${start2}  −  $${with2}  +  $${dep2}  =  ?`,
        ...uniqueMoneyChoices(bal2, { min: 15, step: 2 }),
        hint: `Subtract $${start2} − $${with2} ($${start2 - with2}), then add $${dep2}!`,
        celebrationExplanation: `Bank pro! $${start2} − $${with2} + $${dep2} = $${bal2} balance!`,
      },
      {
        label: 'Debit Card Rule',
        question: 'Where does the money come from when someone pays at a store using a DEBIT card?',
        visualModelText: 'Debit Card Swipe  -->  🏛️ ?',
        choices: shuffle([
          'Directly out of their own bank account balance',
          'Free bonus money from the store register',
          'Printed inside the plastic card',
          'Nobody ever pays for debit purchases',
        ]),
        correctChoice: 'Directly out of their own bank account balance',
        hint: 'A debit card pulls straight from your own checking account!',
        celebrationExplanation: 'Crucial rule! Debit cards spend your own bank balance right away!',
      },
    ];
  },

  'g5-percent-tips-and-tax'() {
    const kid = pick(KIDS);
    const meal1 = pick([20, 40, 60, 80]);
    const tenPct1 = meal1 / 10;
    const tip15 = tenPct1 + tenPct1 / 2;

    const item2 = pick([40, 60, 80, 100]);
    const taxPct2 = pick([5, 10]);
    const tax2 = (item2 * taxPct2) / 100;

    const meal3 = pick([30, 40, 50, 70]);
    const tip20 = (meal3 * 20) / 100;

    return [
      {
        label: '15% Tip Trick',
        question: `A family dinner costs $${meal1} before tip. Using the 10% + 5% benchmark trick, how much is a 15% tip?`,
        visualModelText: `10% of $${meal1} = $${tenPct1}   |   5% = $${tenPct1 / 2}   |   15% = ?`,
        ...uniqueMoneyChoices(tip15, { min: 2 }),
        hint: `Add 10% ($${tenPct1}) + 5% ($${tenPct1 / 2})!`,
        celebrationExplanation: `Mental-math wizard! $${tenPct1} + $${tenPct1 / 2} = $${tip15} tip!`,
      },
      {
        label: 'Total with Sales Tax',
        question: `${kid} buys a $${item2} skateboard in a town with ${taxPct2}% sales tax. What is the TOTAL cost including tax?`,
        visualModelText: `${taxPct2}% of $${item2} = $${tax2}   -->   $${item2} + $${tax2}`,
        ...uniqueMoneyChoices(item2 + tax2, { min: 20, step: 2 }),
        hint: `${taxPct2}% tax on $${item2} is $${tax2}. Add $${item2} + $${tax2}!`,
        celebrationExplanation: `Exact checkout math! $${item2} + $${tax2} = $${item2 + tax2}!`,
      },
      {
        label: '20% Restaurant Total',
        question: `A restaurant bill is $${meal3}, and your family leaves a 20% tip. What is the TOTAL paid (bill + tip)?`,
        visualModelText: `20% of $${meal3} = $${tip20}   -->   $${meal3} + $${tip20}`,
        ...uniqueMoneyChoices(meal3 + tip20, { min: 25, step: 2 }),
        hint: `10% is $${meal3 / 10}, so 20% is $${tip20}. Add $${meal3} + $${tip20}!`,
        celebrationExplanation: `Awesome! $${meal3} meal + $${tip20} tip = $${meal3 + tip20} total!`,
      },
    ];
  },

  'g5-wishlist-budget'() {
    const kid = pick(KIDS);
    const income1 = pick([50, 60, 80, 100]);
    const wants1 = (income1 * 30) / 100;

    const income2 = pick([40, 60, 80, 120]);
    const save2 = (income2 * 20) / 100;

    const budget3 = pick([25, 30, 35]);
    const p1 = budget3 - 7;
    const p2 = 6;
    const p3 = budget3 - 2;

    return [
      {
        label: '30% Wants Slice',
        question: `${kid} earns $${income1} this month and uses the 50/30/20 rule. How many dollars are in ${kid}’s 30% Wants budget?`,
        visualModelText: `10% of $${income1} = $${income1 / 10}   -->   30% = 3 × $${income1 / 10}`,
        ...uniqueMoneyChoices(wants1, { min: 6, step: 3 }),
        hint: `Find 10% ($${income1 / 10}) and multiply by 3!`,
        celebrationExplanation: `Spot on! 30% of $${income1} is $${wants1} for Wants!`,
      },
      {
        label: '20% Savings Slice',
        question: `${kid} receives $${income2} this month and saves 20% first. How many dollars go straight into Savings?`,
        visualModelText: `10% of $${income2} = $${income2 / 10}   -->   20% = 2 × $${income2 / 10}`,
        ...uniqueMoneyChoices(save2, { min: 4, step: 2 }),
        hint: `Find 10% ($${income2 / 10}) and double it for 20%!`,
        celebrationExplanation: `Pay yourself first! 20% of $${income2} = $${save2} saved!`,
      },
      {
        label: 'Rank the Wishlist',
        question: `Your Wants budget is $${budget3}. Ranked wishlist: #1 Art Set ($${p1}), #2 Keychain ($${p2}), #3 Game ($${p3}). Which plan fits $${budget3} AND gets your #1 pick?`,
        visualModelText: `Budget: $${budget3}   |   #1 ($${p1}) + #2 ($${p2}) = $${p1 + p2}`,
        choices: shuffle([
          `Buy #1 + #2 ($${p1 + p2} total) and save #3 for next month`,
          `Buy #1 + #3 ($${p1 + p3} total)`,
          `Raid your Save jar to buy all three ($${p1 + p2 + p3})`,
          'Borrow money with a fee to buy everything today',
        ]),
        correctChoice: `Buy #1 + #2 ($${p1 + p2} total) and save #3 for next month`,
        hint: `Check #1 + #2 ($${p1 + p2}) against your $${budget3} budget!`,
        celebrationExplanation: `Master planner! $${p1} + $${p2} = $${p1 + p2} fits inside $${budget3}!`,
      },
    ];
  },

  'g5-cost-of-borrowing'() {
    const loan1 = pick([50, 100, 150, 200]);
    const rate1 = pick([10, 20]);
    const fee1 = (loan1 * rate1) / 100;

    const cashPrice2 = pick([80, 100, 120]);
    const months2 = 4;
    const extraPerMo = randInt(3, 6);
    const moPay2 = cashPrice2 / months2 + extraPerMo;
    const extraTotal2 = extraPerMo * months2;

    return [
      {
        label: 'Repayment Total',
        question: `Someone borrows $${loan1} with a ${rate1}% interest fee. How much money must they pay back in total?`,
        visualModelText: `$${loan1} Principal  +  ${rate1}% ($${fee1})  =  ?`,
        ...uniqueMoneyChoices(loan1 + fee1, { min: 40, step: 5 }),
        hint: `${rate1}% of $${loan1} is $${fee1}. Add $${loan1} + $${fee1}!`,
        celebrationExplanation: `Exact math! $${loan1} + $${fee1} interest = $${loan1 + fee1} repaid!`,
      },
      {
        label: 'Installment Math',
        question: `A scooter costs $${cashPrice2} cash, OR "${months2} payments of $${moPay2}." How much EXTRA do the payments cost compared to paying $${cashPrice2} cash?`,
        visualModelText: `${months2} × $${moPay2} = $${moPay2 * months2}   vs   Cash: $${cashPrice2}`,
        ...uniqueMoneyChoices(extraTotal2, { min: 4, step: 4, suffix: ' extra' }),
        hint: `Multiply ${months2} × $${moPay2} ($${moPay2 * months2}), then subtract $${cashPrice2}!`,
        celebrationExplanation: `Sharp eye! ${months2} × $${moPay2} = $${moPay2 * months2}, costing $${extraTotal2} extra!`,
      },
      {
        label: 'Smart Rule for Wants',
        question: 'Why is saving up first usually smarter than borrowing with interest for a fun Want?',
        visualModelText: 'Save First ($0 fees)   vs   Borrow (+Interest fees)',
        choices: shuffle([
          'Saving first avoids interest fees so you pay less overall',
          'Borrowing cuts the store price in half',
          'Loan fees add free money to your Save jar',
          'Borrowed money never needs to be repaid',
        ]),
        correctChoice: 'Saving first avoids interest fees so you pay less overall',
        hint: 'Compare paying $0 in fees vs. paying extra interest!',
        celebrationExplanation: 'Golden financial habit! Saving first keeps 100% of your money working for you!',
      },
    ];
  },
};
