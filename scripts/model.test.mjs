import test from 'node:test';
import assert from 'node:assert/strict';
import {
  seedState, ensurePeriod, parseMoney, roundMoney, periodIncome,
  accountBalanceAfterSpending, addAccountTransaction, deleteAccountTransaction,
  accountTransactionPeriodKey, migrateMonthlyBalances, plannedFreeBalance, liveFreeBalance,
  remainingPlannedOutflows, periodSpentTotal, distributeFoodPlan, rebalanceFoodPlan, foodBudget,
  savingsBalanceByn, savingsBalanceUsd, petBalanceByn, monthlySavingsRows,
  periodSavingsDepositedByn, reconcileFreeBalance, debtRemaining,
  periodKeyForDate, periodStart, periodEnd, makeFoodWeeks, toISODate, daysToNextSalary
} from '../model.js';

const fresh = () => seedState(new Date(2026, 8, 15));
const balance = (state, key) => accountBalanceAfterSpending(state, ensurePeriod(state, key));

test('money accepts whole amounts and one or two decimals with either separator', () => {
  for (const [input, expected] of [['37',37],['37,5',37.5],['37,56',37.56],['37.56',37.56],['1250,99',1250.99],['0,01',0.01],['-37,56',-37.56],[' 37,56 ',37.56],['',0]]) {
    assert.equal(parseMoney(input), expected, input);
  }
  for (const input of ['37,567','37.567','1,2.3','1e3','Infinity','abc','37 BYN','--1','9007199254740991']) {
    assert.ok(Number.isNaN(parseMoney(input)), input);
  }
  assert.equal(roundMoney(0.1 + 0.2), 0.3);
  assert.equal(roundMoney(10.075), 10.08);
  assert.equal(roundMoney(-10.075), -10.08);
  assert.equal(roundMoney(-0.0001), 0);
});

test('every month uses its own income and spending, regardless of the shared account', () => {
  const state = fresh(), september = ensurePeriod(state,'2026-09'), october = ensurePeriod(state,'2026-10');
  state.account.balanceByn = 9876.54;
  september.salary = 2200;
  september.categoryBudgets.everyday.spent = 1000;
  october.salary = 3000;
  october.categoryBudgets.everyday.spent = 1200;
  assert.equal(balance(state,'2026-09'), 1200);
  assert.equal(balance(state,'2026-10'), 1800);
  assert.equal(balance(state,'2026-11'), 0);
  assert.equal(balance(state,'2025-12'), 0);
  october.extraIncome = 1250.99;
  october.categoryBudgets.everyday.spent = 1237.56;
  assert.equal(periodIncome(october), 4250.99);
  assert.equal(balance(state,'2026-10'), 3013.43);
  assert.equal(balance(state,'2026-09'), 1200);
  assert.equal(balance(JSON.parse(JSON.stringify(state)),'2026-10'), 3013.43);
});

test('future plans immediately affect the balance and spending is counted only once', t=>{
  t.mock.timers.enable({apis:['Date'],now:new Date(2026,9,10,12)});
  const state = fresh(), period = ensurePeriod(state,'2026-10');
  period.salary = 3000;
  period.categoryBudgets.everyday.plan = 1200;
  addAccountTransaction(state,{deltaByn:3000,type:'income',periodKey:period.key,linkedId:`income:${period.key}`});
  assert.equal(plannedFreeBalance(state,period),1800);
  period.categoryBudgets.everyday.spent = 37.56;
  const expense = addAccountTransaction(state,{deltaByn:-37.56,type:'expense',periodKey:period.key,categoryId:'everyday'});
  assert.equal(balance(state,period.key),2962.44);
  assert.equal(remainingPlannedOutflows(state,period),1162.44);
  assert.equal(liveFreeBalance(state,period),1800);
  period.categoryBudgets.everyday.spent = 1200.01;
  assert.equal(liveFreeBalance(state,period),1799.99);
  // Deletion restores the budget as well as the corresponding ledger entry.
  period.categoryBudgets.everyday.spent = 0;
  deleteAccountTransaction(state,expense.id);
  assert.equal(liveFreeBalance(state,period),1800);
});

test('all scheduled payments and mandatory plans belong to the selected month', t=>{
  t.mock.timers.enable({apis:['Date'],now:new Date(2026,9,10,12)});
  const state = fresh(), period = ensurePeriod(state,'2027-01');
  period.mandatory.sections=['payment','reserve'];
  period.salary = 3000.99;
  period.carryoverConfirmed=true; // Isolate this month's payment arithmetic from earlier fixtures.
  period.mandatory.housingPlan = 1200.50;
  period.mandatory.housingSpent = 200.25;
  period.mandatory.reservePlan = 10.01;
  period.mandatory.reserveAllocated = 0.01;
  state.payments.push({id:'one',periodKey:period.key,planned:100.10,paid:37.56},{id:'two',periodKey:period.key,planned:200.20,paid:200.21},{id:'elsewhere',periodKey:'2026-12',planned:9999,paid:8888});
  assert.equal(periodSpentTotal(state,period),438.02);
  // The outstanding 62.54 rounds to 63. Already booked expenses retain cents.
  assert.equal(remainingPlannedOutflows(state,period),1063.25);
  assert.equal(liveFreeBalance(state,period),1499.72);
  assert.equal(balance(state,'2026-09'),0);
});

test('envelope transfers, returns and corrections affect only their own month', () => {
  const state = fresh(), period = ensurePeriod(state,'2026-10');
  period.salary = 1000;
  state.savings.push({id:'deposit',type:'deposit',currency:'usd',amountUsd:10.25,accountAmountByn:30.75,date:'2026-10-06'});
  addAccountTransaction(state,{deltaByn:-30.75,type:'transfer_out',periodKey:period.key,linkedId:'savings:deposit'});
  period.categoryBudgets.pet.spent = 37.56;
  addAccountTransaction(state,{deltaByn:-37.56,type:'transfer_out',periodKey:period.key,categoryId:'pet'});
  addAccountTransaction(state,{deltaByn:-20.50,type:'transfer_out',periodKey:period.key,linkedId:'safety:one'});
  addAccountTransaction(state,{deltaByn:5.25,type:'transfer_in',periodKey:period.key,linkedId:'savings:return'});
  const correction = addAccountTransaction(state,{deltaByn:-0.01,type:'adjustment',periodKey:period.key});
  assert.equal(balance(state,period.key),916.43);
  assert.equal(balance(state,'2026-09'),0);
  deleteAccountTransaction(state,correction.id);
  assert.equal(balance(state,period.key),916.44);
});

test('explicit month takes precedence over entry date, with salary day fallback', () => {
  const state = fresh();
  assert.equal(accountTransactionPeriodKey(state,{date:'2026-09-02',periodKey:'2026-10'}),'2026-10');
  assert.equal(accountTransactionPeriodKey(state,{date:'2026-10-04'}),'2026-09');
  assert.equal(accountTransactionPeriodKey(state,{date:'2026-10-05'}),'2026-10');
  addAccountTransaction(state,{deltaByn:37.56,date:'2026-10-04'});
  addAccountTransaction(state,{deltaByn:0.01,date:'2026-10-05'});
  assert.equal(balance(state,'2026-09'),37.56);
  assert.equal(balance(state,'2026-10'),0.01);
});

test('food allocation preserves every kopeck, including very small plans', () => {
  for (const key of ['2026-02','2026-05','2026-10']) {
    for (const amount of [0.01,0.02,0.03,0.04,0.05,37.56,1250.99]) {
      const period = ensurePeriod(fresh(),key);
      distributeFoodPlan(period,amount);
      assert.equal(foodBudget(period).plan,amount);
      assert.ok(period.foodWeeks.every(week=>week.plan>=0));
    }
  }
});

test('legacy opening balances stay in their original period and migrate only once', () => {
  const state = fresh(), september = ensurePeriod(state,'2026-09'), october = ensurePeriod(state,'2026-10');
  delete state.account.monthlyBalancesVersion;
  // An old account started at 800.25 without any ledger entries.
  state.account.balanceByn = 800.25;
  september.salary = 1000;
  september.categoryBudgets.everyday.spent = 100;
  october.salary = 3000;
  october.categoryBudgets.everyday.spent = 1200;
  addAccountTransaction(state,{deltaByn:3000,type:'income',periodKey:october.key,linkedId:`income:${october.key}`});
  addAccountTransaction(state,{deltaByn:-1200,type:'expense',periodKey:october.key,categoryId:'everyday'});
  assert.equal(migrateMonthlyBalances(state),true);
  assert.equal(balance(state,september.key),800.25);
  assert.equal(balance(state,october.key),1800);
  assert.equal(balance(state,'2026-11'),0);
  assert.equal(migrateMonthlyBalances(state),false);
  assert.equal(balance(JSON.parse(JSON.stringify(state)),september.key),800.25);
});

test('fractional savings, pets and monthly totals retain cents', () => {
  const state = fresh();
  state.savings.push(
    {type:'deposit',currency:'byn',amountByn:0.1,date:'2026-10-05'},
    {type:'deposit',currency:'byn',amountByn:0.2,date:'2026-10-06'},
    {type:'withdraw',currency:'byn',amountByn:0.01,date:'2026-10-07'},
    {type:'deposit',currency:'usd',amountUsd:37.56,date:'2026-10-05'},
    {type:'withdraw',currency:'usd',amountUsd:0.01,date:'2026-10-07'}
  );
  assert.equal(savingsBalanceByn(state),0.29);
  assert.equal(savingsBalanceUsd(state),37.55);
  assert.equal(monthlySavingsRows(state)[0].depositedByn,0.3);
  delete state.pet.balanceByn;
  state.pet.transactions.push({type:'topup',amountByn:37.56},{type:'spend',amountByn:0.01});
  assert.equal(petBalanceByn(state),37.55);
});

test('reconciliation targets the free balance and subsequent spending obeys remaining plans',t=>{
  t.mock.timers.enable({apis:['Date'],now:new Date(2026,9,10,12)});
  const state=fresh(),period=ensurePeriod(state,'2026-10');
  period.salary=1000;period.categoryBudgets.everyday.plan=700;
  const correction=reconcileFreeBalance(state,period,'125,56');
  assert.equal(liveFreeBalance(state,period),125.56);
  assert.equal(accountBalanceAfterSpending(state,period),825.56);
  assert.equal(reconcileFreeBalance(state,period,125.56),null);
  period.categoryBudgets.everyday.spent=100;
  assert.equal(liveFreeBalance(state,period),125.56);
  period.categoryBudgets.everyday.spent=700.01;
  assert.equal(liveFreeBalance(state,period),125.55);
  period.categoryBudgets.everyday.spent=0;
  deleteAccountTransaction(state,correction.id);
  assert.equal(liveFreeBalance(state,period),300);
  assert.throws(()=>reconcileFreeBalance(state,period,'not money'));
  reconcileFreeBalance(state,period,-0.01);
  assert.equal(liveFreeBalance(state,period),-0.01);
  assert.equal(liveFreeBalance(state,ensurePeriod(state,'2026-09')),0);
});

test('USD savings goals never reserve a nominally equal amount of BYN',t=>{
  t.mock.timers.enable({apis:['Date'],now:new Date(2026,9,10,12)});
  const state=fresh(),period=ensurePeriod(state,'2026-10');
  period.salary=1000;period.mandatory.savingsPlanUsd=100;
  delete period.mandatory.savingsPlanByn;
  assert.equal(remainingPlannedOutflows(state,period),0);
  period.mandatory.savingsPlanByn=300;
  assert.equal(liveFreeBalance(state,period),700);
  state.savings.push({id:'one',type:'deposit',currency:'usd',amountUsd:50,accountAmountByn:150,date:'2026-10-10',periodKey:period.key});
  addAccountTransaction(state,{deltaByn:-150,type:'transfer_out',periodKey:period.key,linkedId:'savings:one'});
  assert.equal(accountBalanceAfterSpending(state,period),850);
  assert.equal(remainingPlannedOutflows(state,period),150);
  assert.equal(liveFreeBalance(state,period),700);
});

test('savings and linked account operations stay in the same month when salary day changes',()=>{
  const state=fresh();
  const transaction=addAccountTransaction(state,{deltaByn:-100,periodKey:'2026-09',date:'2026-10-04',linkedId:'savings:one'});
  state.savings.push({id:'one',type:'deposit',currency:'byn',amountByn:100,date:'2026-10-04',accountTransactionId:transaction.id});
  state.settings.salaryDay=1;
  assert.equal(periodSavingsDepositedByn(state,'2026-09'),100);
  assert.equal(periodSavingsDepositedByn(state,'2026-10'),0);
  assert.equal(balance(state,'2026-09'),-100);
  assert.equal(balance(state,'2026-10'),0);
});

test('hiding a category preserves its reserved funds and its spending',t=>{
  t.mock.timers.enable({apis:['Date'],now:new Date(2026,9,10,12)});
  const state=fresh(),period=ensurePeriod(state,'2026-10');
  period.salary=1000;period.categoryBudgets.everyday.plan=300;period.categoryBudgets.everyday.spent=100;
  state.categories.find(c=>c.id==='everyday').visible=false;
  assert.equal(accountBalanceAfterSpending(state,period),900);
  assert.equal(remainingPlannedOutflows(state,period),200);
  assert.equal(liveFreeBalance(state,period),700);
});

test('debt formula uses the same planned-total fallback as the dashboard',()=>{
  const state=fresh();state.payments.push({periodKey:'2026-10',planned:300,paid:100});
  assert.equal(debtRemaining(state),200);
  state.settings.debtInitial=500;
  assert.equal(debtRemaining(state),400);
});

test('salary periods and clipped Monday weeks cover leap February and year boundaries exactly',()=>{
  for(const key of ['2024-02','2026-02','2026-07','2026-12']){
    for(const salaryDay of [1,5,28]){
      const start=periodStart(key,salaryDay),end=periodEnd(key,salaryDay),weeks=makeFoodWeeks(key,[],salaryDay);
      assert.equal(periodKeyForDate(start,salaryDay),key);
      assert.equal(periodKeyForDate(end,salaryDay),key);
      assert.equal(weeks[0].start,toISODate(start));
      assert.equal(weeks.at(-1).end,toISODate(end));
      for(let i=1;i<weeks.length;i++){
        const next=new Date(`${weeks[i-1].end}T12:00:00`);next.setDate(next.getDate()+1);
        assert.equal(weeks[i].start,toISODate(next));
      }
    }
  }
});

test('reading monthly totals does not create phantom payment records',()=>{
  const state=fresh(),period=ensurePeriod(state,'2026-10');
  assert.equal(state.payments.length,0);
  periodSpentTotal(state,period);remainingPlannedOutflows(state,period);liveFreeBalance(state,period);
  assert.equal(state.payments.length,0);
});


test('food redistributes only remaining funds by remaining days and retains manual future plans',()=>{
 const state=fresh(),p=ensurePeriod(state,'2026-11'),date=new Date(2026,10,18,12);
 p.foodAllocated=800;p.foodAllocationEntered=true;p.foodWeeks[0].spent=128.35;p.foodWeeks[1].spent=158;
 rebalanceFoodPlan(p,date);
 assert.equal(foodBudget(p).plan,800);
 assert.equal(foodBudget(p).spent,286.35);
 assert.equal(p.foodWeeks[0].plan,128.35);
 assert.equal(p.foodWeeks[1].plan,158);
 assert.equal(p.foodWeeks[2].plan,160.52);
 assert.equal(p.foodWeeks[3].plan,224.72);
 assert.equal(p.foodWeeks[4].plan,128.41);
 p.foodWeeks[3].plan=200;p.foodWeeks[3].planPinned=true;
 rebalanceFoodPlan(p,date);
 p.foodWeeks[0].spent=100;
 rebalanceFoodPlan(p,date);
 assert.equal(p.foodWeeks[3].plan,200);
 assert.equal(p.foodWeeks[2].plan,190);
 assert.equal(p.foodWeeks[4].plan,152);
 assert.equal(foodBudget(p).plan,800);
 assert.equal(foodBudget(p).spent,258);
 const before=structuredClone(p.foodWeeks);rebalanceFoodPlan(p,date);
 assert.deepEqual(p.foodWeeks,before);
 assert.ok(p.foodWeeks.every(w=>!w.closed));
});
test('food redistribution handles completed periods, tiny remainders and overspending without increasing funding',()=>{
 const state=fresh(),p=ensurePeriod(state,'2026-11');p.foodAllocated=0.03;p.foodAllocationEntered=true;
 rebalanceFoodPlan(p,new Date(2026,10,18));assert.equal(foodBudget(p).plan,0.03);
 p.foodWeeks[0].spent=10;
 rebalanceFoodPlan(p,new Date(2026,10,18));assert.equal(p.foodAllocated,0.03);
 assert.equal(foodBudget(p).plan,10);assert.equal(foodBudget(p).spent,10);
 rebalanceFoodPlan(p,new Date(2027,0,1));assert.equal(foodBudget(p).plan,10);
});

test('weekend salary starts the new period on Friday and updates the countdown',()=>{
 for(const [key,start,end] of [['2026-12','2026-12-04','2027-01-04'],['2026-07','2026-07-03','2026-08-04'],['2027-06','2027-06-04','2027-07-04']]){
  assert.equal(toISODate(periodStart(key,5)),start);
  assert.equal(toISODate(periodEnd(key,5)),end);
  assert.equal(periodKeyForDate(new Date(start+'T12:00:00'),5),key);
  const yesterday=new Date(start+'T12:00:00');yesterday.setDate(yesterday.getDate()-1);
  assert.notEqual(periodKeyForDate(yesterday,5),key);
  assert.equal(daysToNextSalary(yesterday,5),1);
  assert.equal(daysToNextSalary(new Date(start+'T12:00:00'),5),0);
 }
 assert.equal(periodKeyForDate(new Date(2026,11,4,0),5),'2026-12');
 assert.equal(periodKeyForDate(new Date(2026,11,5,12),5),'2026-12');
 assert.equal(daysToNextSalary(new Date(2026,11,5,12),5),31);
 assert.equal(toISODate(periodStart('2026-11',1)),'2026-10-30');
 assert.equal(periodKeyForDate(new Date(2026,9,30,12),1),'2026-11');
});
test('adjusted salary periods and weeks have no gaps or overlap at month and year boundaries',()=>{
 for(let year=2024;year<=2032;year++)for(let month=1;month<=12;month++)for(const salaryDay of [1,5,28]){
  const key=`${year}-${String(month).padStart(2,'0')}`;
  const start=periodStart(key,salaryDay),end=periodEnd(key,salaryDay),after=new Date(end);after.setDate(after.getDate()+1);
  assert.ok(start<=end);
  assert.equal(periodKeyForDate(start,salaryDay),key);
  assert.equal(periodKeyForDate(end,salaryDay),key);
  assert.notEqual(periodKeyForDate(after,salaryDay),key);
  assert.ok(![0,6].includes(start.getDay()));
  const weeks=makeFoodWeeks(key,[],salaryDay);
  assert.equal(weeks[0].start,toISODate(start));assert.equal(weeks.at(-1).end,toISODate(end));
  for(let i=1;i<weeks.length;i++){const next=new Date(weeks[i-1].end+'T12:00:00');next.setDate(next.getDate()+1);assert.equal(weeks[i].start,toISODate(next));}
 }
});
test('aligning old salary weeks preserves actuals and manual flags',()=>{
 const state=fresh(),p=ensurePeriod(state,'2026-12');
 p.foodWeeks[0].start='2026-12-05';p.foodWeeks[0].plan=123.45;p.foodWeeks[0].spent=23.45;
 p.foodWeeks[0].closed=true;p.foodWeeks[0].manualClosed=true;p.foodWeeks[0].planPinned=true;
 const before=foodBudget(p);ensurePeriod(state,p.key);
 assert.deepEqual(foodBudget(p),before);assert.equal(p.foodWeeks[0].start,'2026-12-04');
 assert.ok(p.foodWeeks[0].closed&&p.foodWeeks[0].manualClosed&&p.foodWeeks[0].planPinned);
});
