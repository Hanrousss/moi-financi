import test from 'node:test';
import assert from 'node:assert/strict';
import {seedState,ensurePeriod,financialMonthForecast,financialYearOverview,financialForecast,confirmPeriodCarryover,setSavingsMonthPlan,savingsMonthPlan,addAccountTransaction,periodSpentTotal,validateState} from '../model.js';

// All scenarios use invented data, unrelated to a real profile or bank statement.
function fixture(){const s=seedState(new Date(2032,0,10));s.periods={};return s;}
function plan(s,key,income,expense,reserve){const p=ensurePeriod(s,key);p.salary=income;p.categoryBudgets.everyday.plan=expense;if(reserve!=null)p.reserveTargetByn=reserve;return p;}

test('forecast carries physical closing cash, including reserve, and confirmation replaces it once',()=>{
 const s=fixture();plan(s,'2032-01',618,0,618);const p=plan(s,'2032-02',2700,2684.25,633.75);
 const before=financialMonthForecast(s,p.key);
 assert.equal(before.carry,618);assert.equal(before.free,633.75);assert.equal(before.reserve,undefined);assert.equal(before.closing,633.75);assert.equal(before.deficit,0);
 const history=JSON.stringify(s.savings);assert.equal(confirmPeriodCarryover(s,p,618),true);
 const after=financialMonthForecast(s,p.key);for(const field of ['carry','free','closing','deficit'])assert.equal(after[field],before[field]);
 assert.equal(after.carryStatus,'confirmed');assert.equal(confirmPeriodCarryover(s,p,618),false);assert.equal(s.account.transactions.length,1);assert.equal(JSON.stringify(s.savings),history);
 const restored=JSON.parse(JSON.stringify(s));assert.deepEqual(financialMonthForecast(restored,p.key),after);assert.equal(validateState(restored),true);
});
test('budget edits recalculate every successor, including empty months and the next year',()=>{
 const s=fixture();const p=plan(s,'2032-11',1000,620,300);plan(s,'2033-02',800,700);
 assert.equal(financialMonthForecast(s,'2033-02').carry,380);
 assert.equal(financialMonthForecast(s,'2033-02').free,480);
 p.categoryBudgets.everyday.plan=700;
 assert.equal(financialMonthForecast(s,'2033-02').carry,300);assert.equal(financialMonthForecast(s,'2033-02').free,400);
});
test('confirmed carryover is an anchor; zero is meaningful and upstream edits cannot override it',()=>{
 const s=fixture(),p=plan(s,'2032-01',1000,300),q=plan(s,'2032-02',600,400);
 assert.equal(financialMonthForecast(s,q.key).free,900);confirmPeriodCarryover(s,q,0);assert.equal(financialMonthForecast(s,q.key).free,200);
 p.salary=3000;assert.equal(financialMonthForecast(s,q.key).free,200);assert.equal(s.account.transactions.length,0);
});
test('legacy carryover operation anchors even without a confirmation flag and is not booked twice',()=>{
 const s=fixture();plan(s,'2032-01',900,0);const p=plan(s,'2032-02',500,400);
 addAccountTransaction(s,{deltaByn:210,type:'carryover',date:'2032-02-05',periodKey:p.key});
 assert.equal(financialMonthForecast(s,p.key).free,310);confirmPeriodCarryover(s,p,210);assert.equal(s.account.transactions.length,1);assert.equal(financialMonthForecast(s,p.key).free,310);
});
test('all old reserve formats are inert even when each month contains the same amount',()=>{
 const s=fixture(),p=plan(s,'2032-01',900,400,300);p.mandatory.reserveAllocated=300;
 p.envelopeAllocations={reserve:300};p.mandatory.reservePlan=300;p.carryoverReserveByn=300;
 plan(s,'2032-02',600,500);plan(s,'2032-03',600,500,300);
 const before=JSON.stringify(s);
 assert.equal(periodSpentTotal(s,p),0);
 assert.equal(financialMonthForecast(s,'2032-03').closing,700);
 assert.equal(financialMonthForecast(s,'2032-03').free,700);
 assert.equal(JSON.stringify(s),before);
});
test('a major purchase uses accumulated cash exactly once, with a year of linked forecasts',()=>{
 const s=fixture(),first=plan(s,'2032-01',700,0,700);
 const purchase=plan(s,'2032-09',600,900);
 const end=()=>financialMonthForecast(s,'2033-01');
 assert.equal(end().free,400);assert.equal(end().deficit,0);
 purchase.categoryBudgets.everyday.spent=900;
 assert.equal(end().free,400);
 first.salary=450;assert.equal(end().free,150);
 first.salary=180;assert.equal(end().deficit,120);
 assert.equal(s.account.transactions.length,0);
});
test('partial payment consumes the plan once; overspending reduces all later forecasts',()=>{
 const s=fixture(),p=plan(s,'2032-01',1000,600,200);plan(s,'2032-02',1000,900);
 const before=financialMonthForecast(s,'2032-02').free;p.categoryBudgets.everyday.spent=250;
 addAccountTransaction(s,{deltaByn:-250,type:'expense',date:'2032-01-08',periodKey:p.key,categoryId:'everyday'});
 assert.equal(financialMonthForecast(s,'2032-02').free,before);p.categoryBudgets.everyday.spent=650;assert.equal(financialMonthForecast(s,'2032-02').free,before-50);
});
test('negative physical closing is propagated, so a later month cannot hide a genuine shortfall',()=>{
 const s=fixture();plan(s,'2032-01',100,250,0);plan(s,'2032-02',300,200);
 const r=financialMonthForecast(s,'2032-02');assert.equal(r.carry,-150);assert.equal(r.free,-50);assert.equal(r.deficit,50);
});
test('old safety transfers stay separate from a retired reserve',()=>{
 const s=fixture(),p=plan(s,'2032-01',1000,0,200);p.mandatory.reserveAllocated=290;
 addAccountTransaction(s,{deltaByn:-90,type:'transfer_out',date:'2032-01-08',periodKey:p.key,categoryId:'mandatory:reserve',linkedId:'safety:fictional'});
 assert.equal(periodSpentTotal(s,p),90);assert.equal(financialMonthForecast(s,p.key).free,910);assert.equal(financialMonthForecast(s,p.key).reserve,undefined);
 const old=JSON.stringify(s);financialYearOverview(s,2032);assert.equal(JSON.stringify(s),old);
});
test('monthly savings budgets vary, reserve only remaining contributions and persist as optional fields',()=>{
 const s=fixture(),p=plan(s,'2032-01',1200,400,100);plan(s,'2032-02',1200,400);
 setSavingsMonthPlan(s,p.key,{amount:180,currency:'byn'});setSavingsMonthPlan(s,'2032-02',{amount:240,currency:'byn'});
 const free=financialMonthForecast(s,p.key).free;s.savings.push({id:'fictional',type:'deposit',currency:'byn',amountByn:70,accountAmountByn:70,date:'2032-01-08',periodKey:p.key});
 assert.equal(financialMonthForecast(s,p.key).free,free);assert.equal(savingsMonthPlan(s,p.key).remaining,110);assert.equal(financialMonthForecast(s,p.key).savingsPlan.remainingByn,110);
 assert.equal(savingsMonthPlan(s,'2032-02').plan,240);assert.equal(validateState(JSON.parse(JSON.stringify(s))),true);
});
test('USD planning uses explicit BYN exchange allowance and exchange-only entries are not contributions',()=>{
 const s=fixture(),p=plan(s,'2032-01',1200,400);setSavingsMonthPlan(s,p.key,{amount:80,currency:'usd',budgetByn:280});
 s.savings.push({id:'usd-fund',type:'deposit',currency:'usd',amountUsd:20,accountAmountByn:70,date:'2032-01-08',periodKey:p.key});
 const r=savingsMonthPlan(s,p.key);assert.equal(r.actual,20);assert.equal(r.remainingByn,210);assert.equal(financialMonthForecast(s,p.key).free,520);
 s.savings.push({id:'exchange',type:'deposit',currency:'usd',amountUsd:60,accountAmountByn:0,exchangeId:'pair',date:'2032-01-09',periodKey:p.key});
 assert.equal(savingsMonthPlan(s,p.key).actual,20);assert.equal(savingsMonthPlan(s,p.key).remainingByn,210);
});
test('a contribution in a different currency cannot fulfill an explicit monthly plan',()=>{
 const s=fixture();plan(s,'2032-01',1200,0);setSavingsMonthPlan(s,'2032-01',{amount:100,currency:'byn'});
 s.savings.push({id:'other',type:'deposit',currency:'usd',amountUsd:10,accountAmountByn:35,date:'2032-01-08'});
 assert.equal(savingsMonthPlan(s,'2032-01').actual,0);assert.equal(savingsMonthPlan(s,'2032-01').remainingByn,100);
});
test('year overview has twelve months, debt remaining and separate currency balances',()=>{
 const s=fixture();plan(s,'2032-01',1000,100);setSavingsMonthPlan(s,'2032-01',{amount:100,currency:'byn'});
 s.payments=[{id:'p',periodKey:'2032-01',planned:200,paid:50}];s.periods['2032-01'].mandatory.sections=['payment'];s.settings.paymentPageTotalByn=600;
 const rows=financialYearOverview(s,2032);assert.equal(rows.length,12);assert.equal(rows[0].debt,400);assert.equal(rows[0].savingsByn,100);assert.equal(rows[0].expenses,300);assert.equal(rows[0].closing,600);
 assert.equal(financialYearOverview(s,2030).length,12);
});
test('new schema rejects malformed planning data; a clean legacy JSON remains valid',()=>{
 const s=fixture();plan(s,'2032-01',0,0);assert.equal(validateState(s),true);
 for(const row of [{amount:-1,currency:'byn'},{amount:1,currency:'cad'},{amount:1,currency:'usd',budgetByn:NaN}]){const bad=structuredClone(s);bad.savingsPlanning={currency:'byn',targetAmount:0,targetDate:'',monthly:{'2032-01':row}};assert.equal(validateState(bad),false);}
 assert.throws(()=>setSavingsMonthPlan(s,'not-month',{amount:1}));s.periods['2032-01'].piggyGoalByn=-10;assert.equal(validateState(s),false);
});
test('reading forecasts never mutates periods, history, nutrition or other personal sections',()=>{
 const s=fixture();plan(s,'2032-01',600,300,120);s.life={nutrition:{fictionalMarker:true}};const before=JSON.stringify(s);
 financialForecast(s,'2034-03');financialYearOverview(s,2033);assert.equal(JSON.stringify(s),before);
 const clean=seedState(new Date(2032,0,10));assert.equal(clean.savings.length,0);assert.equal(clean.payments.length,0);assert.equal(clean.pet.transactions.length,0);assert.equal(clean.safety.amountUsd,0);assert.equal(clean.purchases.length,0);assert.equal(Object.values(clean.periods).every(p=>p.salary===0&&p.extraIncome===0),true);
});

test('year overview includes actual savings before the first stored budget and never invents missed historical deposits',()=>{
 const s=fixture();plan(s,'2032-01',1000,0);setSavingsMonthPlan(s,'2032-01',{amount:200,currency:'byn'});
 s.savings.push({id:'earlier',type:'deposit',currency:'byn',amountByn:375,accountAmountByn:0,date:'2031-05-10'});
 const historical=financialYearOverview(s,2032,{now:new Date(2032,2,10)});
 assert.equal(historical[0].savingsByn,375);assert.equal(historical[1].savingsByn,375);
});
test('an unfunded legacy USD goal is shown as missing a budget and cannot generate imaginary savings',()=>{
 const s=fixture(),p=plan(s,'2032-01',600,0);p.mandatory.savingsPlanUsd=90;
 assert.equal(savingsMonthPlan(s,p.key).missingRate,true);assert.equal(financialYearOverview(s,2032)[0].savingsUsd,0);
 assert.throws(()=>setSavingsMonthPlan(s,p.key,{amount:90,currency:'usd',budgetByn:0}));assert.equal(s.savingsPlanning,undefined);
});

test('confirming a period carryover never creates or removes physical account money',async()=>{
 const {deleteAccountTransaction}=await import('../model.js');
 const s=fixture();s.account.balanceByn=430;plan(s,'2032-01',430,0);const p=plan(s,'2032-02',600,400);
 confirmPeriodCarryover(s,p,430);assert.equal(s.account.balanceByn,430);assert.equal(financialMonthForecast(s,p.key).free,630);
 const entry=s.account.transactions[0];assert.equal(entry.affectsAccountBalance,false);deleteAccountTransaction(s,entry.id);assert.equal(s.account.balanceByn,430);
});
