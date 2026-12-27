import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {rescueMoney,rescueEntry} from '../budget-rescue.js';

// Fictional scenarios only. Exercise the exact compiled app, preserving modal
// callbacks, model, persistence queue, validation and calculations.
const bundle=fs.readFileSync(new URL('../app.bundle.js',import.meta.url),'utf8');
function app(now=[2026,11,27,12]){
 class TestDate extends Date {constructor(...args){super(...(args.length?args:now));}}
 const context=vm.createContext({Date:TestDate,crypto:webcrypto,structuredClone,console,setTimeout,clearTimeout,URL,URLSearchParams,location:{search:''},AbortSignal,AbortController,TextEncoder});
 vm.runInContext(bundle.replace(/\ninit\(\)[\s\S]*$/,''),context);
 vm.runInContext(`
 state=seedState(new Date());selectedPeriodKey=currentPeriod().key;foodPeriodKey=selectedPeriodKey;
 normalizeState();committedState=cloneState(state);globalThis.messages=[];globalThis.saved=[];
 saveState=async value=>{saved.push(cloneState(value));};renderAll=()=>{};closeModal=()=>{};toast=message=>messages.push(message);
 openModal=(title,fields,submit,options={})=>{globalThis.modal={title,fields,submit,options};};
 `,context);
 return {setNow(value){now=value;},run(code){return vm.runInContext(code,context)},value(code){return JSON.parse(vm.runInContext(`JSON.stringify(${code})`,context))}};
}
const payment="modal.submit({title:'Example bill',period:currentPeriod().key,planned:200,paid:0,note:''})";
test('scheduled payments are reserved even when the row is hidden, without changing history or display settings',async()=>{
 const a=app();a.run("currentPeriod().salary=1000;paymentModal()");
 await a.run(payment);
 assert.equal(a.value("paymentPageSummary().scheduled"),200);
 assert.equal(a.value("currentPeriod().mandatory.sections.includes('payment')"),false);
 assert.equal(a.value("liveFreeBalance(state,currentPeriod())"),800);
 assert.equal(a.value("diaryDashboardSummary().free"),'800 BYN');
 a.run("currentPeriod().mandatory.sections=['payment'];");
 assert.equal(a.value("liveFreeBalance(state,currentPeriod())"),800);
 a.run("currentPeriod().mandatory.sections=[];state=migrateBackupState(cloneState(state));normalizeState()");
 assert.equal(a.value("liveFreeBalance(state,currentPeriod())"),800);
 assert.equal(a.value("state.account.transactions.length"),0);
});
test('new payment after resetting an empty month is funded by its schedule; existing explicit manual reserve is retained',async()=>{
 const a=app();a.run("globalThis.confirm=()=>true;");
 await a.run("resetSelectedMonth()");
 a.run("currentPeriod().salary=1000;paymentModal()");await a.run(payment);
 assert.equal(a.value("liveFreeBalance(state,currentPeriod())"),800);
 a.run("currentPeriod().envelopeAllocations.payment=70;");
 const before=a.value("state");
 assert.equal(a.value("liveFreeBalance(state,currentPeriod())"),930);
 assert.equal(a.value("financialMonthForecast(state,currentPeriod().key).debtPayment"),70);
 assert.equal(a.value("financialMonthForecast(state,currentPeriod().key).paymentShortfall"),130);
 assert.match(a.value("diaryDashboardSummary().shortfall"),/Не выделено на платежи 130/);
 assert.deepEqual(a.value("state"),before);
});
test('rescue reserve reflects reducing a previously recorded payment amount, including after reload',async()=>{
 const a=app();a.run("applyBudgetRescue(state,currentPeriod().key,{cash:200,due:60});paymentModal()");
 await a.run("modal.submit({title:'Example bill',period:currentPeriod().key,planned:60,paid:40,note:''})");
 assert.deepEqual(a.value("[rescueActualCash(state,currentPeriod()),rescueRemainingDue(state,currentPeriod()),liveFreeBalance(state,currentPeriod())]"),[160,20,140]);
 a.run("paymentModal(state.payments[0])");
 await a.run("modal.submit({title:'Example bill',period:currentPeriod().key,planned:60,paid:10,note:''})");
 assert.deepEqual(a.value("[rescueActualCash(state,currentPeriod()),rescueRemainingDue(state,currentPeriod()),liveFreeBalance(state,currentPeriod())]"),[190,50,140]);
 a.run("state=migrateBackupState(cloneState(saved.at(-1)));normalizeState()");
 assert.equal(a.value("liveFreeBalance(state,currentPeriod())"),140);
});
test('a new rescue baseline excludes signed payment corrections previously made on the same day',async()=>{
 const a=app();a.run("currentPeriod().salary=200;paymentModal()");
 await a.run("modal.submit({title:'Example bill',period:currentPeriod().key,planned:60,paid:40,note:''})");
 a.run("paymentModal(state.payments[0])");
 await a.run("modal.submit({title:'Example bill',period:currentPeriod().key,planned:60,paid:10,note:''})");
 a.run("applyBudgetRescue(state,currentPeriod().key,{cash:190,due:50})");
 assert.deepEqual(a.value("[rescueRemainingDue(state,currentPeriod()),liveFreeBalance(state,currentPeriod()),currentPeriod().rescuePlan.priorMandatoryIds.length]"),[50,140,2]);
});
test('legacy rescue plans with ambiguous same-day corrections keep their old calculation until explicitly confirmed',()=>{
 const a=app();a.run("applyBudgetRescue(state,currentPeriod().key,{cash:200,due:60});delete currentPeriod().rescuePlan.signedMandatoryV1;const p=currentPeriod();p.mandatory.housingSpent=10;recordAccountDelta(-40,{type:'expense',periodKey:p.key,categoryId:'mandatory:housing'});recordAccountDelta(30,{type:'expense',periodKey:p.key,categoryId:'mandatory:housing'});");
 assert.equal(a.value("rescueRemainingDue(state,p)"),20);
 a.run("state=migrateBackupState(cloneState(state));normalizeState();");
 assert.equal(a.value("rescueRemainingDue(state,currentPeriod())"),20);
 a.run("applyBudgetRescue(state,currentPeriod().key,{cash:190,due:50})");
 assert.equal(a.value("rescueRemainingDue(state,currentPeriod())"),50);assert.equal(a.value("liveFreeBalance(state,currentPeriod())"),140);
});
test('withdrawal is rejected in its own currency before adding ledger entries; valid remainder still transfers',async()=>{
 const a=app();a.run("currentPeriod().salary=300;savingsModal('deposit')");
 await a.run("modal.submit({currency:'byn',amount:100,accountByn:0,period:currentPeriod().key,date:'2026-12-27',note:''})");
 a.run("savingsModal('withdraw')");const before=a.value("state"),saves=a.value("saved.length");
 for(const v of ["{currency:'byn',amount:101,accountByn:0}","{currency:'usd',amount:10,accountByn:30}"]){
   await a.run("modal.submit({..."+v+",period:currentPeriod().key,date:'2026-12-27',note:''})");
   assert.deepEqual(a.value("state"),before);assert.equal(a.value("saved.length"),saves);
 }
 await a.run("modal.submit({currency:'byn',amount:100,accountByn:0,period:currentPeriod().key,date:'2026-12-27',note:''})");
 assert.equal(a.value("savingsBalanceByn(state)"),0);assert.equal(a.value("liveFreeBalance(state,currentPeriod())"),300);
});
test('empty rescue amount is unanswered, 0 is explicit, decimal forms and invalid input are distinguished',()=>{
 for(const value of ['',null,undefined,' ','abc','100,','100000000','-1'])assert.equal(rescueMoney(value),null);
 assert.equal(rescueMoney('0'),0);assert.equal(rescueMoney('100'),100);assert.equal(rescueMoney('12,34'),12.34);
 assert.equal(rescueEntry('abc'),null);assert.equal(rescueEntry('1,234'),null);assert.equal(rescueEntry(''),'' );assert.equal(rescueEntry('100.'),'100,');
});
test('month reset blocks deleting savings already withdrawn in a different month, without mutating state',async()=>{
 const a=app();a.run("selectedPeriodKey='2026-11';savingsModal('deposit')");
 await a.run("modal.submit({currency:'byn',amount:100,accountByn:0,period:'2026-11',date:'2026-11-27',note:''})");
 a.run("selectedPeriodKey='2026-12';savingsModal('withdraw')");
 await a.run("modal.submit({currency:'byn',amount:100,accountByn:0,period:'2026-12',date:'2026-12-27',note:''})");
 a.run("selectedPeriodKey='2026-11';globalThis.confirm=()=>true;");
 const before=a.value("state"),saves=a.value("saved.length");await a.run("resetSelectedMonth()");
 assert.deepEqual(a.value("state"),before);assert.equal(a.value("saved.length"),saves);assert.equal(a.value("savingsBalanceByn(state)"),0);
});
test('reset does not debit non-cash confirmed carryover from ordinary account and can be undone',async()=>{
 const a=app();a.run("currentPeriod().salary=1000;recordAccountDelta(1000,{type:'income',linkedId:'income:'+currentPeriod().key});saveCarryover(currentPeriod(),100);globalThis.confirm=()=>true;committedState=cloneState(state)");
 assert.equal(a.value("state.account.balanceByn"),1000);
 await a.run("resetSelectedMonth()");
 assert.equal(a.value("state.account.balanceByn"),0);assert.equal(a.value("liveFreeBalance(state,currentPeriod())"),0);
 await a.run("undoLastAction()");assert.equal(a.value("state.account.balanceByn"),1000);assert.equal(a.value("liveFreeBalance(state,currentPeriod())"),1100);
});
test('first-run savings are balance, not monthly contributions',()=>{
 const a=app();a.run("applyFirstPlan({name:'',cash:300,due:0,saved:150,expected:0,date:'2027-01-05'});setSavingsMonthPlan(state,currentPeriod().key,{currency:'byn',amount:100})");
 assert.equal(a.value("savingsBalanceByn(state)"),150);assert.equal(a.value("savingsMonthPlan(state,currentPeriod().key).actual"),0);
 assert.equal(a.value("liveFreeBalance(state,currentPeriod())"),200);
 assert.equal(a.value("monthlySavingsRows(state).length"),0);
});
test('both home and finance show current negative value while positive future income remains a forecast',()=>{
 const a=app();a.run("const p=currentPeriod();p.salary=100;p.categoryBudgets.everyday.plan=300;p.extraIncome=500;const t=recordAccountDelta(500,{type:'income',date:'2026-12-30',periodKey:p.key,linkedId:'income:'+p.key});t.extraIncomeDelta=500;t.extraIncomeDate=t.date;");
 const before=a.value("state"),row=a.value("financialMonthForecast(state,p.key)");
 assert.equal(row.spendable,-200);assert.equal(row.currentDeficit,200);assert.equal(row.forecastDeficit,0);assert.equal(row.closing,300);
 assert.equal(a.value("monthFreePath(state,p.key,p.key).opening"),-200);
 assert.equal(a.value("diaryDashboardSummary().free"),'-200 BYN');
 assert.match(a.value("freeTimelineHtml(p,p.key)"),/class="deficit">-200/);
 assert.deepEqual(a.value("state"),before);
});
test('annual debt forecast is linked to funded payments and never claims the actual balance has changed',async()=>{
 const a=app();a.run("currentPeriod().salary=1000;paymentModal()");await a.run(payment);
 a.run("currentPeriod().envelopeAllocations.payment=70;");
 const before=a.value("state"),year=a.value("financialYearOverview(state,2026,{now:new Date()}).at(-1)");
 assert.equal(year.free,930);assert.equal(year.debt,130);assert.equal(a.value("paymentPageSummary().remaining"),200);assert.deepEqual(a.value("state"),before);
});
test('savings monthly history groups by chosen budget month; currency exchanges remain separate from new deposits',async()=>{
 const a=app();a.run("currentPeriod().salary=300;savingsModal('deposit')");
 await a.run("modal.submit({currency:'byn',amount:100,accountByn:0,period:'2026-11',date:'2026-12-27',note:''})");
 assert.equal(a.value("monthlySavingsRows(state)[0].period"),'2026-11');
 assert.equal(a.value("savingsMonthPlan(state,'2026-11').actual"),100);
 a.run("exchangeSavingsBynModal()");await a.run("modal.submit({usd:30,date:'2026-12-27',note:''})");
 const rows=a.value("monthlySavingsRows(state)");
 assert.equal(rows[0].period,'2026-12');assert.deepEqual([rows[0].deposited,rows[0].withdrawnByn,rows[0].exchangedByn,rows[0].exchangedUsd],[0,0,100,30]);
 assert.equal(rows[1].depositedByn,100);
 assert.equal(a.value("savingsBalanceUsd(state)"),30);assert.equal(a.value("savingsBalanceByn(state)"),0);
});

test('Plan B releases the explicit first-run bill, even if renamed; another ordinary expense remains separate',()=>{
 const a=app();a.run("applyFirstPlan({name:'',cash:200,due:60,saved:0,expected:0,date:'2027-01-05'});const p=currentPeriod();categoryById(p.firstPlan.paymentCategoryId).name='Renamed bill';applyBudgetRescue(state,p.key,{cash:200,due:60});setCategorySpent(p,categoryById(p.firstPlan.paymentCategoryId),60)");
 assert.deepEqual(a.value("[rescueRemainingDue(state,p),liveFreeBalance(state,p)]"),[0,140]);
 a.run("setCategorySpent(p,categoryById('everyday'),20)");
 assert.deepEqual(a.value("[rescueRemainingDue(state,p),liveFreeBalance(state,p)]"),[0,120]);
});
test('legacy first-run categories with no explicit ID are not guessed or changed by their name',()=>{
 const a=app();a.run("applyFirstPlan({name:'',cash:200,due:60,saved:0,expected:0,date:'2027-01-05'});const p=currentPeriod(),c=state.categories.at(-1);delete p.firstPlan.paymentCategoryId;applyBudgetRescue(state,p.key,{cash:200,due:60});setCategorySpent(p,c,60)");
 assert.deepEqual(a.value("[rescueRemainingDue(state,p),liveFreeBalance(state,p)]"),[60,80]);
});
// The remaining product-decision regression is intentionally pending. A
// previously expected salary must not be credited without explicit confirmation.
test('TODO: confirmed real paycheck amount after manual rollover is received exactly once',{todo:'Choose amount confirmation and date editing in Получил ЗП, never auto-credit expected income'},async()=>{
 const a=app();a.run("applyFirstPlan({name:'',cash:200,due:0,saved:0,expected:500,date:'2027-01-05'})");
 a.setNow([2027,0,5,12]);a.run("activeScreen='dashboard';confirmSalaryMonth()");
 assert.equal(a.value("modal.fields.some(f=>f.type==='money'&&f.value===500)"),true);
});
