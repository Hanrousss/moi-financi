import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

// Exercise the same bundle loaded by index.html, with only the browser UI and
// persistence replaced. Modal callbacks and calculation code remain real.
const bundle = fs.readFileSync(new URL('../app.bundle.js', import.meta.url), 'utf8');
function app(now=[2026, 9, 15, 12]) {
  class TestDate extends Date {
    constructor(...args) { super(...(args.length ? args : now)); }
  }
  const context = vm.createContext({ Date: TestDate, crypto: webcrypto, structuredClone, console, setTimeout, clearTimeout, URL, AbortSignal, AbortController, TextEncoder });
  vm.runInContext(bundle.replace(/\ninit\(\)[\s\S]*$/, ''), context);
  vm.runInContext(`
    state=seedState(new Date()); selectedPeriodKey=currentPeriod().key; foodPeriodKey=selectedPeriodKey;
    committedState=cloneState(state);
    globalThis.messages=[]; globalThis.saved=[];
    saveState=async value=>{saved.push(cloneState(value));};
    renderAll=()=>{}; closeModal=()=>{}; toast=message=>messages.push(message);
    openModal=(title,fields,submit,options={})=>{globalThis.modal={title,fields,submit,options};};
  `, context);
  return {
    setNow: value => { now=value; },
    run: code => vm.runInContext(code, context),
    value: code => JSON.parse(vm.runInContext(`JSON.stringify(${code})`, context)),
    context
  };
}

test('free balance editor saves the entered amount, preserves plans, and survives reload', async () => {
  const a=app();
  a.run(`const p=currentPeriod(); p.salary=1000; p.categoryBudgets.everyday.plan=700; openBalanceEditor();`);
  assert.equal(a.value(`modal.fields.find(f=>f.name==='balance').value`),300);
  await a.run(`modal.submit({balance:125.56,cash:0,note:''})`);
  assert.equal(a.value('freeAfterPlans(currentPeriod())'),125.56);
  assert.equal(a.value('currentPeriod().categoryBudgets.everyday.plan'),700);
  a.run('state=cloneState(saved.at(-1));');
  assert.equal(a.value('freeAfterPlans(currentPeriod())'),125.56);
});

test('deleting one of multiple payments rolls back that payment only', async () => {
  const a=app();
  a.run(`state.payments.push({id:'first',periodKey:'2026-10',planned:100,paid:50},{id:'second',periodKey:'2026-10',planned:200,paid:0}); paymentModal(state.payments[1]);`);
  await a.run(`modal.submit({title:'Second',period:'2026-10',planned:200,paid:75,note:''})`);
  a.run('deleteAccountOperation(state.account.transactions.at(-1).id)');
  assert.equal(a.value('state.payments[0].paid'),50);
  assert.equal(a.value('state.payments[1].paid'),0);
});

test('moving a paid payment moves all its linked operations to the new month', async () => {
  const a=app();
  a.run('paymentModal()');
  await a.run(`modal.submit({title:'Payment',period:'2026-09',planned:100,paid:75,note:''})`);
  a.run('paymentModal(state.payments.find(p=>p.title===\'Payment\'))');
  await a.run(`modal.submit({title:'Payment',period:'2026-10',planned:100,paid:75,note:''})`);
  assert.equal(a.value('state.account.transactions[0].periodKey'),'2026-10');
  a.run('deleteAccountOperation(state.account.transactions[0].id)');
  assert.equal(a.value(`state.payments.find(p=>p.title==='Payment').paid`),0);
});

test('food corrections spanning weeks are reversed in those same weeks', () => {
  const a=app();
  a.run(`const p=currentPeriod(); p.foodWeeks[0].spent=40; p.foodWeeks[1].spent=60; setCategorySpent(p,categoryById('food'),10); deleteAccountOperation(state.account.transactions.at(-1).id);`);
  assert.deepEqual(a.value('currentPeriod().foodWeeks.slice(0,2).map(w=>w.spent)'),[40,60]);
});

test('deleting an older income change preserves later income changes', async () => {
  const a=app();
  const fields={salary:1000,extra:0,cash:0,housingPlan:0,housingSpent:0,reservePlan:0,reserveAllocated:0,savingsUsd:0,savingsByn:0,utilities:0,utilitiesPaid:false,note:''};
  a.run('openPeriodEditor()');
  await a.context.modal.submit(fields);
  a.run('openPeriodEditor()');
  await a.context.modal.submit({...fields,salary:1200,extra:50});
  a.run('deleteAccountOperation(state.account.transactions[0].id)');
  assert.equal(a.value('currentPeriod().salary'),200);
  assert.equal(a.value('currentPeriod().extraIncome'),50);
});

test('exchange deletion reverses both currencies without changing the ordinary account', async () => {
  const a=app();
  a.run(`state.savings.push({id:'base',type:'deposit',currency:'byn',amountByn:100,accountAmountByn:0,date:'2026-10-10'}); exchangeSavingsBynModal();`);
  await a.run(`modal.submit({usd:30,date:'2026-10-15',note:''})`);
  a.run('deleteSavingsOperation(state.savings.at(-1).id)');
  assert.equal(a.value('savingsBalanceByn(state)'),100);
  assert.equal(a.value('savingsBalanceUsd(state)'),0);
  assert.equal(a.value('accountBalanceAfterSpending(state,currentPeriod())'),0);
});

test('deleting a category preserves historical spending and deleting its operation still reverses it', async () => {
  const a=app();
  a.run(`currentPeriod().salary=1000; setCategorySpent(currentPeriod(),categoryById('everyday'),100); openCategoryEditor('everyday'); globalThis.confirm=()=>true;`);
  await a.run('modal.options.extraAction.handler()');
  assert.equal(a.value('periodSpentTotal(state,currentPeriod())'),100);
  assert.equal(a.value('accountBalanceAfterSpending(state,currentPeriod())'),900);
  a.run('deleteAccountOperation(state.account.transactions[0].id)');
  assert.equal(a.value('accountBalanceAfterSpending(state,currentPeriod())'),1000);
});

test('rapid commits persist each snapshot and the newest change', async () => {
  const a=app();
  a.run(`saveState=async value=>{await new Promise(resolve=>setTimeout(resolve,10)); saved.push(cloneState(value));}; currentPeriod().salary=100; globalThis.first=commit(); currentPeriod().salary=200; globalThis.second=commit();`);
  await a.run('Promise.all([first,second])');
  assert.deepEqual(a.value('saved.map(s=>s.periods[\'2026-10\'].salary)'),[100,200]);
  assert.equal(a.value('committedState.periods[\'2026-10\'].salary'),200);
});

test('money fields reject negative plans and spending but allow signed free balances', () => {
  const a=app();
  assert.match(a.run('fieldHtml({name:\'plan\',label:\'Plan\',type:\'money\'})'),/data-money-min="0"/);
  a.run('openBalanceEditor()');
  assert.doesNotMatch(a.run('fieldHtml(modal.fields.find(f=>f.name===\'balance\'))'),/data-money-min/);
});

test('legacy income snapshots can be removed in either order without restoring deleted income',()=>{
  const a=app();
  a.run(`currentPeriod().salary=1200; currentPeriod().extraIncome=50; const first=recordAccountDelta(1000,{periodKey:'2026-10',linkedId:'income:2026-10'}); first.previousSalary=0; first.previousExtraIncome=0; const next=recordAccountDelta(250,{periodKey:'2026-10',linkedId:'income:2026-10'}); next.previousSalary=1000; next.previousExtraIncome=0; deleteAccountOperation(first.id); deleteAccountOperation(next.id);`);
  assert.equal(a.value('currentPeriod().salary'),0);
  assert.equal(a.value('currentPeriod().extraIncome'),0);
});

test('an expense with a dependent later correction cannot silently corrupt totals on deletion',()=>{
  const a=app();
  a.run(`setCategorySpent(currentPeriod(),categoryById('everyday'),100); setCategorySpent(currentPeriod(),categoryById('everyday'),20); globalThis.original=state.account.transactions[0].id;`);
  assert.equal(a.run('deleteAccountOperation(original)'),false);
  assert.equal(a.value('currentPeriod().categoryBudgets.everyday.spent'),20);
  assert.equal(a.value('state.account.transactions.length'),2);
  a.run('deleteAccountOperation(state.account.transactions.at(-1).id); deleteAccountOperation(original)');
  assert.equal(a.value('currentPeriod().categoryBudgets.everyday.spent'),0);
  assert.equal(a.value('state.account.transactions.length'),0);
});

test('undo waits for pending writes and saves through the same queue',async()=>{
  const a=app();
  a.run(`saveState=async value=>{await new Promise(resolve=>setTimeout(resolve,10));saved.push(cloneState(value));}; currentPeriod().salary=100;globalThis.pending=commit();globalThis.undo=undoLastAction();`);
  await a.run('Promise.all([pending,undo])');
  assert.equal(a.value('currentPeriod().salary'),0);
  assert.equal(a.value('saved.at(-1).periods[\'2026-10\'].salary'),0);
  assert.equal(a.value('undoState'),null);
});

test('failed persistence leaves the committed snapshot intact and does not poison later saves',async()=>{
  const a=app();
  a.run(`saveState=async()=>{throw new Error('storage');}; currentPeriod().salary=100;`);
  await assert.rejects(a.run('commit()'),/storage/);
  assert.equal(a.value('committedState.periods[\'2026-10\'].salary'),0);
  a.run(`saveState=async value=>saved.push(cloneState(value));currentPeriod().salary=200;`);
  await a.run('commit()');
  assert.equal(a.value('saved.at(-1).periods[\'2026-10\'].salary'),200);
});

test('current and older backups migrate without modifying the supplied input',()=>{
  const a=app();
  a.run(`globalThis.old=cloneState(state);old.version=4;delete old.settings.salaryDay;delete old.periods['2026-09'].categoryBudgets;delete old.periods['2026-09'].mandatory;globalThis.restored=migrateBackupState(old);`);
  assert.equal(a.value('restored.settings.salaryDay'),5);
  assert.equal(a.run('validateState(restored)'),true);
  assert.equal(a.value('old.version'),4);
  assert.equal(a.run('old.periods[\'2026-09\'].mandatory===undefined'),true);
  assert.equal(a.run('validateState(migrateBackupState(state))'),true);
});

test('malformed, nonfinite and newer backups are rejected before replacing current state',()=>{
  for(const code of ['migrateBackupState({})',`state.periods['2026-10'].salary='Infinity';migrateBackupState(state)`,'state.version=999;migrateBackupState(state)',`state.savings.push({amountUsd:1,date:'2026-02-30'});migrateBackupState(state)`,`state.categories.push({id:'duplicate-food',kind:'food'});migrateBackupState(state)`]){
    const a=app();
    assert.throws(()=>a.run(code));
  }
});

test('deleting a completed pet need refunds its internal envelope without touching the ordinary account',async()=>{
  const a=app();
  a.run(`state.pet.balanceByn=70;state.pet.needs.push({id:'need',name:'Food',costByn:30,completed:true});state.pet.transactions.push({id:'spend',type:'spend',amountByn:30,needId:'need'});needModal(state.pet.needs[0]);`);
  await a.run('modal.options.extraAction.handler()');
  assert.equal(a.value('petBalanceByn(state)'),100);
  assert.equal(a.value('state.pet.transactions.length'),0);
  assert.equal(a.value('state.account.transactions.length'),0);
});

test('deleting a completed gift refunds the gift envelope without charging the account again',async()=>{
  const a=app();
  a.run(`state.gifts.balanceByn=100;state.gifts.plans.push({id:'gift',name:'Gift',costByn:30,completed:true});state.gifts.transactions.push({id:'spend',type:'spend',amountByn:30,giftPlanId:'gift'});giftModal(state.gifts.plans[0]);`);
  await a.run('modal.options.extraAction.handler()');
  assert.equal(a.value('giftBalanceByn()'),100);
  assert.equal(a.value('state.gifts.transactions.length'),0);
  assert.equal(a.value('state.account.transactions.length'),0);
});

test('purchase completion and reversal debit and refund exactly the selected source',async()=>{
  for(const source of ['account','savings','safety']){
    const a=app();
    a.run(`currentPeriod().salary=1000;state.safety.amountUsd=100;state.savings.push({id:'base',type:'deposit',currency:'usd',amountUsd:100,accountAmountByn:0,date:'2026-10-10'});state.purchases.push({id:'purchase',name:'Item',costUsd:10,completed:false});completePurchaseModal(state.purchases[0]);`);
    await a.context.modal.submit({source,accountByn:30,category:'everyday',date:'2026-10-15'});
    assert.equal(a.value('state.purchases[0].completed'),true,source);
    assert.equal(a.value('accountBalanceAfterSpending(state,currentPeriod())'),source==='account'?970:1000,source);
    assert.equal(a.value('savingsBalanceUsd(state)'),source==='savings'?90:100,source);
    assert.equal(a.value('state.safety.amountUsd'),source==='safety'?90:100,source);
    a.run('rollbackCompletedPurchase(state.purchases[0])');
    assert.equal(a.value('state.purchases[0].completed'),false,source);
    assert.equal(a.value('accountBalanceAfterSpending(state,currentPeriod())'),1000,source);
    assert.equal(a.value('savingsBalanceUsd(state)'),100,source);
    assert.equal(a.value('state.safety.amountUsd'),100,source);
    assert.equal(a.value('currentPeriod().categoryBudgets.everyday.spent'),0,source);
  }
});

test('quick gift expenses spend only the already funded gift envelope',async()=>{
  const a=app();
  a.run(`state.gifts.balanceByn=100;quickExpenseModal();`);
  await a.run(`modal.submit({amount:30,category:'gifts'})`);
  assert.equal(a.value('giftBalanceByn()'),70);
  assert.equal(a.value('state.account.transactions.length'),0);
  assert.equal(a.value('periodSpentTotal(state,currentPeriod())'),0);
});

test('safety funding is separate from the physical budget reserve and reverses once',async()=>{
  const a=app();
  a.run(`currentPeriod().salary=1000;currentPeriod().mandatory.sections=['reserve'];currentPeriod().mandatory.reservePlan=100;safetyModal();`);
  await a.run(`modal.submit({amount:30,accountByn:90,goal:2000,icon:'shield'})`);
  assert.equal(a.value('state.safety.amountUsd'),30);
  assert.equal(a.value('currentPeriod().mandatory.reserveAllocated'),0);
  assert.equal(a.value('accountBalanceAfterSpending(state,currentPeriod())'),910);
  assert.equal(a.value('remainingPlannedOutflows(state,currentPeriod())'),0);
  assert.equal(a.value('liveFreeBalance(state,currentPeriod())'),810);
  a.run('deleteAccountOperation(state.account.transactions.at(-1).id)');
  assert.equal(a.value('state.safety.amountUsd'),0);
  assert.equal(a.value('currentPeriod().mandatory.reserveAllocated'),0);
  assert.equal(a.value('liveFreeBalance(state,currentPeriod())'),900);
});

test('deleting safety funding after dependent spending preserves all balances until spending is reversed',async()=>{
  const a=app();
  a.run(`currentPeriod().salary=1000;safetyModal();`);
  await a.run(`modal.submit({amount:30,accountByn:90,goal:2000,icon:'shield'})`);
  a.run('state.safety.amountUsd=5');
  assert.equal(a.run('deleteAccountOperation(state.account.transactions[0].id)'),false);
  assert.equal(a.value('state.safety.amountUsd'),5);
  assert.equal(a.value('currentPeriod().mandatory.reserveAllocated'),0);
  assert.equal(a.value('state.account.transactions.length'),1);
});

test('a repeated form submit while the first one is saving executes the mutation once',async()=>{
  const a=app();
  a.run(`
    globalThis.nodes=new Map();
    document={querySelector:selector=>{if(!nodes.has(selector))nodes.set(selector,{disabled:false,addEventListener:(type,callback)=>{nodes.get(selector)[type]=callback;}});return nodes.get(selector);},querySelectorAll:()=>[]};
    bindStaticEvents();globalThis.calls=0;
    modalSubmitHandler=async()=>{calls++;await new Promise(resolve=>setTimeout(resolve,10));};
    globalThis.event={preventDefault(){},currentTarget:{querySelectorAll:()=>[]}};
    globalThis.firstSubmit=nodes.get('#modalForm').submit(event);globalThis.secondSubmit=nodes.get('#modalForm').submit(event);
  `);
  await a.run('Promise.all([firstSubmit,secondSubmit])');
  assert.equal(a.value('calls'),1);
  assert.equal(a.value('modalSubmitting'),false);
});

test('carryover adds once to the new budget, preserves history and envelopes, and can be reversed',async()=>{
  const a=app();
  a.run(`state.periods['2026-09'].salary=400; currentPeriod().salary=1000; currentPeriod().categoryBudgets.everyday.plan=700; state.pet.balanceByn=90; saveCarryover(currentPeriod(),125.56); saveCarryover(currentPeriod(),125.56);`);
  assert.equal(a.value('accountBalanceAfterSpending(state,currentPeriod())'),1125.56);
  assert.equal(a.value('liveFreeBalance(state,currentPeriod())'),425.56);
  assert.equal(a.value("accountBalanceAfterSpending(state,state.periods['2026-09'])"),400);
  assert.equal(a.value('petBalanceByn(state)'),90);
  assert.equal(a.value('state.account.transactions.length'),1);
  await a.run('commit(false);');
  a.run('state=cloneState(saved.at(-1)); saveCarryover(currentPeriod(),125.56);');
  assert.equal(a.value('state.account.transactions.length'),1);
  a.run('deleteAccountOperation(state.account.transactions[0].id);');
  assert.equal(a.value('liveFreeBalance(state,currentPeriod())'),300);
});

test('carryover zero completes the prompt without an operation and invalid amounts are rejected',()=>{
  const a=app();
  for(const value of ['-1','NaN','Infinity'])assert.throws(()=>a.run(`saveCarryover(currentPeriod(),${value});`));
  assert.equal(a.value('state.account.transactions.length'),0);
  a.run('saveCarryover(currentPeriod(),0);');
  assert.equal(a.value('currentPeriod().carryoverConfirmed'),true);
  assert.equal(a.value('state.account.transactions.length'),0);
});

test('carryover starts next period, waits for other dialogs and remembers confirmation after reload',async()=>{
  const a=app();
  a.run(`document={querySelector:()=>({hidden:true})};`);
  await a.run('maybeAskCarryover()');
  assert.equal(a.value('state.settings.carryoverStartPeriod'),'2026-10');
  assert.equal(a.run('typeof modal'),'undefined');
  a.run(`state.settings.carryoverStartPeriod='2026-09'; document.querySelector=()=>({hidden:false});`);
  await a.run('maybeAskCarryover()');
  assert.equal(a.run('typeof modal'),'undefined');
  a.run('document.querySelector=()=>({hidden:true});');
  await a.run('maybeAskCarryover()');
  assert.equal(a.value('modal.title'),'Сколько перенести с прошлого месяца?');
  await a.run('modal.submit({amount:50});');
  a.run('state=cloneState(saved.at(-1)); delete globalThis.modal;');
  await a.run('maybeAskCarryover()');
  assert.equal(a.run('typeof modal'),'undefined');
});

test('home displays remaining food and category budgets and month highlights spendable money with a budget breakdown',()=>{
  const a=app();
  a.run(`globalThis.nodes=new Map();document={querySelectorAll:()=>[],querySelector:selector=>{if(!nodes.has(selector))nodes.set(selector,{textContent:'',innerHTML:'',style:{},classList:{toggle(){},remove(){}},querySelector(){return {dataset:{}};}});return nodes.get(selector);}};
    const p=currentPeriod();p.salary=1000;p.categoryBudgets.everyday={plan:100,spent:40};
    const w=p.foodWeeks[currentWeekIndex(p.key,new Date(),state.settings.salaryDay)];w.plan=100;w.spent=30;
    state.settings.dashboardCards=[dashboardCategoryKey('everyday')];renderHome();renderMonth();`);
  assert.equal(a.value("nodes.get('#weekPlan').textContent"),a.run('formatByn(70)'));
  assert.match(a.value("nodes.get('#categoryList').innerHTML"),/60/);
  assert.equal(a.value("nodes.get('#freeValue').textContent"),a.run('formatByn(800)'));
  assert.equal(a.value("nodes.get('#freeMeta').textContent"),a.run('`С учётом переноса: ${formatByn(930)} · Осталось по плану: ${formatByn(130)} · Резерв на конец: ${formatByn(0)}`'));
  assert.match(a.run("renderCategoryCard(categoryById('pet'),currentPeriod())"),/>Потратить в этом месяце</);
});

test('approved palette is identical for fresh and existing settings without erasing preferences',()=>{
 const a=app();a.run("currentPeriod().salary=1234.56;state.settings.appearance={preset:'lilac',backgroundImage:'data:image/png;base64,old'};");
 assert.equal(a.value('selectedTheme().bg'),'#fffaf4');
 assert.equal(a.value('selectedTheme().ink'),'#54404a');
 assert.equal(a.value('appearanceSettings().preset'),'lilac');
 a.run("state.settings.appearance.preset='checkerRed';");
 assert.equal(a.value('selectedTheme().bg'),'#fffaf4');
 assert.equal(a.value('currentPeriod().salary'),1234.56);
 assert.equal(a.value('appearanceSettings().backgroundImage'),'data:image/png;base64,old');
});

test('legacy category colors remain selected and dark icon presets keep light foregrounds',()=>{
  const a=app();
  const html=a.run(`fieldHtml({name:'color',type:'palette',label:'Цвет',value:'#123456',options:colorOptions})`);
  assert.match(html,/value="#123456" checked/);
  assert.match(a.run(`categoryColorStyle('#202820')`),/var\(--on-dark\)/);
  assert.match(a.run(`categoryColorStyle('#c5ec63')`),/var\(--text\)/);
});

test('universal icon pack replaces saved phone icons once and preserves finances and later choices',()=>{
 const a=app();
 a.run(`currentPeriod().salary=1234.56;state.settings.navIcons={home:{image:'old'}};state.categories[0].iconImage='old';state.pet.avatarImage='old';state.safety.iconImage='old';normalizeState();`);
 assert.equal(a.value('state.settings.navIcons.home.image'),'./icons/universal/01-navigation/home.png');
 assert.equal(a.value('state.categories[0].iconImage'),'./icons/universal/02-categories/01-food.png');
 assert.equal(a.value('state.pet.avatarImage'),'old');
 assert.equal(a.value('state.safety.iconImage'),'./icons/universal/03-safety/safety.png');
 assert.equal(a.value('currentPeriod().salary'),1234.56);
 a.run(`state.settings.navIcons.home.image='later-choice';normalizeState();`);
 assert.equal(a.value('state.settings.navIcons.home.image'),'later-choice');
});

test('payment page target is isolated from monthly budgets and dashboard debt',async()=>{
 const a=app();
 a.run(`currentPeriod().salary=2000;state.payments=[{id:'p',periodKey:currentPeriod().key,planned:500,paid:100}];globalThis.before={free:liveFreeBalance(state,currentPeriod()),debt:debtRemaining(state),account:state.account.balanceByn};paymentRemainingModal();`);
 await a.run('modal.submit({remaining:3000});');
 assert.equal(a.value('paymentPageSummary().remaining'),3000);
 assert.equal(a.value('paymentPageSummary().unallocated'),2600);
 assert.equal(a.value('liveFreeBalance(state,currentPeriod())'),a.value('before.free'));
 assert.equal(a.value('debtRemaining(state)'),a.value('before.debt'));
 assert.equal(a.value('state.account.balanceByn'),a.value('before.account'));
 a.run('state=cloneState(saved.at(-1));paymentModal();');
 assert.equal(a.value("modal.fields.find(f=>f.name==='planned').value"),'');
 assert.equal(a.value("modal.fields.find(f=>f.name==='planned').placeholder"),'2600');
});

test('payment recommendations follow unpaid plans and payments without double subtraction',()=>{
 const a=app();
 a.run(`state.settings.paymentPageTotalByn=3100;state.payments=[{id:'p',periodKey:'2026-10',planned:500,paid:100}];`);
 assert.equal(a.value('paymentPageSummary().unallocated'),2600);
 a.run('state.payments[0].paid=200;');
 assert.equal(a.value('paymentPageSummary().remaining'),2900);
 assert.equal(a.value('paymentPageSummary().unallocated'),2600);
 a.run(`state.payments.push({id:'q',periodKey:'2026-11',planned:1000,paid:0});`);
 assert.equal(a.value('paymentPageSummary().unallocated'),1600);
 a.run('state.payments.pop();');
 assert.equal(a.value('paymentPageSummary().unallocated'),2600);
 a.run('state.settings.paymentPageTotalByn=0;');
 assert.equal(a.value('paymentPageSummary().remaining'),0);
 assert.equal(a.value('paymentPageSummary().unallocated'),0);
 assert.equal(a.value('paymentPageSummary().overallocated'),300);
});

test('month category selection preserves funded history and isolates months',async()=>{
 const a=app();
 a.run(`currentPeriod().categoryBudgets.everyday={plan:100,spent:20};currentPeriod().categoryBudgets.pet={plan:0,spent:30};`);
 assert.deepEqual(a.value('monthCategoryIds(currentPeriod())'),['food','everyday','pet']);
 a.run('monthCategoryPicker();');
 await a.run('modal.submit({sport:true});');
 assert.deepEqual(a.value('monthCategoryIds(currentPeriod())'),['food','everyday','pet','sport']);
 assert.deepEqual(a.value("monthCategoryIds(ensurePeriod(state,'2026-11'))"),['food']);
 a.run('state=cloneState(saved.at(-1));');
 assert.deepEqual(a.value('monthCategoryIds(currentPeriod())'),['food','everyday','pet','sport']);
 assert.equal(a.value('currentPeriod().categoryBudgets.everyday.spent'),20);
});

test('pinned categories stay first and manual order survives payments and reload',()=>{
 const a=app();
 a.run(`currentPeriod().selectedCategoryIds=['everyday','sport','pet'];currentPeriod().pinnedCategoryIds=['sport'];currentPeriod().categoryBudgets.everyday={plan:100,spent:100};`);
 assert.deepEqual(a.value('orderedMonthCategories(currentPeriod()).map(c=>c.id)'),['sport','everyday','pet']);
 assert.equal(a.run("moveMonthCategory(currentPeriod(),'pet','everyday')"),true);
 assert.deepEqual(a.value('orderedMonthCategories(currentPeriod()).map(c=>c.id)'),['sport','pet','everyday']);
 assert.equal(a.run("moveMonthCategory(currentPeriod(),'pet','sport')"),false);
 a.run('state=cloneState(state);');
 assert.deepEqual(a.value('orderedMonthCategories(currentPeriod()).map(c=>c.id)'),['sport','pet','everyday']);
});

test('deleted September payment stays deleted after rendering and reloading',async()=>{
  const a=app();
  a.run(`selectedPeriodKey='2026-09';ensurePeriod(state,selectedPeriodKey);
    state.payments=[{id:'september',periodKey:'2026-09',planned:600,paid:0,note:''}];
    globalThis.nodes=new Map();document={querySelectorAll:()=>[],querySelector:selector=>{if(!nodes.has(selector))nodes.set(selector,{textContent:'',innerHTML:'',style:{},classList:{toggle(){},remove(){}},querySelector(){return {dataset:{}};}});return nodes.get(selector);}};
    renderAll=()=>{renderHome();renderMonth();renderPayments();};
    paymentModal(state.payments[0]);`);
  await a.run('modal.options.extraAction.handler()');
  assert.equal(a.value('state.payments.length'),0);
  a.run('state=cloneState(saved.at(-1));renderAll();');
  assert.equal(a.value('state.payments.length'),0);
  a.run("openMandatoryEditor('housing');");
  assert.equal(a.value('state.payments.length'),0);
  a.run("openMandatoryEditor('payment');");
  assert.equal(a.value('state.payments.length'),0);
  await a.run("modal.submit({name:'Платежи',plan:200,spent:0})");
  assert.equal(a.value('state.payments.length'),1);
  assert.equal(a.value('state.payments[0].planned'),200);
});

test('month reset clears only selected period and can be undone',async()=>{
 const a=app();
 a.run(`globalThis.confirm=()=>true;const p=currentPeriod();p.salary=1000;p.selectedCategoryIds=['sport'];p.categoryBudgets.sport={plan:200,spent:50};
 state.payments=[{id:'a',periodKey:'2026-10',planned:100,paid:0},{id:'b',periodKey:'2026-11',planned:300,paid:0}];
 recordAccountDelta(-50,{periodKey:p.key,date:'2026-10-15',categoryId:'sport'});
 ensurePeriod(state,'2026-11').salary=2222;
 committedState=cloneState(state);globalThis.original=cloneState(state);`);
 await a.run('resetSelectedMonth()');
 assert.equal(a.value('currentPeriod().salary'),0);
 assert.deepEqual(a.value('currentPeriod().selectedCategoryIds'),[]);
 assert.equal(a.value('state.account.transactions.length'),0);
 assert.equal(a.value('state.payments.length'),1);
 assert.equal(a.value("state.periods['2026-11'].salary"),2222);
 assert.equal(a.value('liveFreeBalance(state,currentPeriod())'),0);
 assert.equal(a.value('validateState(state)'),true);
 assert.deepEqual(a.value('undoState'),a.value('original'));
 a.run('state=cloneState(saved.at(-1));');
 assert.equal(a.value('currentPeriod().salary'),0);
});

test('cancelling month reset leaves data unchanged',async()=>{
 const a=app();a.run('globalThis.confirm=()=>false;globalThis.original=cloneState(state);');
 await a.run('resetSelectedMonth()');
 assert.deepEqual(a.value('state'),a.value('original'));
 assert.equal(a.value('saved.length'),0);
});

test('month reset reverses envelope transfers and preserves other months',async()=>{
 const a=app();
 a.run(`globalThis.confirm=()=>true;
 state.pet.balanceByn=150;state.pet.transactions=[{id:'p',type:'topup',amountByn:100,date:'2026-10-15',budgetPeriodKey:'2026-10'},{id:'q',type:'topup',amountByn:50,date:'2026-11-15'}];
 state.safety.amountUsd=30;state.safety.transactions=[{id:'s',type:'topup',amountUsd:20,date:'2026-10-15'}];
 state.savings=[{id:'d',type:'deposit',amountUsd:10,periodKey:'2026-10',date:'2026-10-15'}];
 recordAccountDelta(-100,{date:'2026-10-15',periodKey:'2026-10',linkedId:'pet:p'});`);
 await a.run('resetSelectedMonth()');
 assert.equal(a.value('state.pet.balanceByn'),50);
 assert.equal(a.value('state.pet.transactions.length'),1);
 assert.equal(a.value('state.safety.amountUsd'),10);
 assert.equal(a.value('state.savings.length'),0);
});

test('reset is atomic when later envelope spending prevents reversal',async()=>{
 const a=app();
 a.run(`globalThis.confirm=()=>true;state.pet.balanceByn=0;state.pet.transactions=[{id:'p',type:'topup',amountByn:100,date:'2026-10-15'},{id:'q',type:'spend',amountByn:100,date:'2026-11-15'}];globalThis.original=cloneState(state);`);
 await a.run('resetSelectedMonth()');
 assert.deepEqual(a.value('state'),a.value('original'));
 assert.equal(a.value('saved.length'),0);
});

test('home quick actions are configurable and persist',async()=>{
 const a=app();
 a.run('quickActionsModal()');
 await a.run("modal.submit({slot0:'payments',slot1:'month',slot2:'food',slot3:'pet'})");
 a.run('state=cloneState(saved.at(-1))');
 assert.deepEqual(a.value('quickActionIds()'),['payments','month','food','pet']);
 a.run('quickActionsModal()');
 await a.run("modal.submit({slot0:'month',slot1:'month',slot2:'food',slot3:'pet'})");
 assert.equal(a.value('saved.length'),1);
});

test('month can stay hidden in bottom navigation after normalization',()=>{
 const a=app();a.run("state.settings.navItems=['home','savings'];normalizeState();");
 assert.deepEqual(a.value('navItems()'),['home','savings']);
 a.run('state=cloneState(state);normalizeState();');
 assert.equal(a.value("navItems().includes('month')"),false);
});

test('personal section records survive full backup migration without changing finance',async()=>{
 const a=app();a.context.URL=URL;
 a.run("lifeSection='ideas';globalThis.financial=cloneState(state);lifeEditor();");
 await a.run("modal.submit({title:'Полка',text:'Описание',links:''})");
 a.run("lifeDetail=state.life.ideas[0].id;lifeEditor(null,{note:true});");
 await a.run("modal.submit({title:'Размеры',text:'120 см',links:'https://example.com'})");
 a.run('globalThis.restored=migrateBackupState(state);');
 assert.deepEqual(a.value('restored.life'),a.value('state.life'));
 assert.deepEqual(a.value('state.periods'),a.value('financial.periods'));
 assert.deepEqual(a.value('state.account'),a.value('financial.account'));
 assert.equal(a.value('backupSummaryForState(state).lifeRecords'),2);
 assert.equal(a.value("lifeUrl('javascript:alert(1)')"),'');
 assert.equal(a.value("lifeUrl('data:text/html,test')"),'');
});

test('activity allows multiple types per day and prevents duplicate marks',async()=>{
 const a=app();
 for(const kind of ['gym','steps']){
  a.run("lifeActivityEditor('2026-10-05')");
  await a.run(`modal.submit({date:'2026-10-05',kind:'${kind}',title:''})`);
 }
 a.run("lifeActivityEditor('2026-10-05')");
 await a.run("modal.submit({date:'2026-10-05',kind:'gym',title:''})");
 assert.equal(a.value('lifeData().activities.length'),2);
 a.run('lifeWeightEditor()');
 await a.run("modal.submit({date:'2026-10-05',value:65.4})");
 a.run('lifeWeightEditor()');
 await a.run("modal.submit({date:'2026-10-05',value:65.2})");
 assert.equal(a.value('state.life.weights.length'),1);
 assert.equal(a.value('state.life.weights[0].value'),65.2);
 assert.equal(a.value('validLifeData(state.life)'),true);
 assert.equal(a.value("validLifeData({weights:[{id:'bad',date:'2026-10-05',value:-1}]})"),false);
});

test('old backups remain compatible and malformed personal data is rejected',()=>{
 const a=app();
 assert.equal(a.value('validLifeData(undefined)'),true);
 assert.equal(a.value("validLifeData({ideas:'bad'})"),false);
 assert.throws(()=>a.run("migrateBackupState({...state,life:{ideas:'bad'}})"),/format/);
});

test('diary rich text survives backup migration and does not change finance',()=>{
 const a=app();
 a.run(`globalThis.before=cloneState(state);lifeData().diary.push({id:'note',title:'Мой день',date:'2026-10-03',html:'<h2>Мысли</h2><p><b>Текст</b></p><p><input type="checkbox" checked>Готово</p>',updatedAt:'2026-10-03T12:00:00Z'});globalThis.restored=migrateBackupState(state);`);
 assert.deepEqual(a.value('restored.life.diary'),a.value('state.life.diary'));
 assert.deepEqual(a.value('restored.payments'),a.value('before.payments'));
 assert.deepEqual(a.value('state.account'),a.value('before.account'));
 assert.equal(a.value('backupSummaryForState(state).lifeRecords'),1);
 assert.equal(a.value("validLifeData({diary:[{id:'bad',title:'Bad',date:'not-a-date',html:5}]})"),false);
});

test('custom section builder preserves records when blocks are disabled and restored',async()=>{
 const a=app();a.run("sectionBuilder(null,'recipes')");
 await a.run("modal.submit({title:'Моя кухня',use_recipes:true,use_checklist:true,name_checklist:'Купить'})");
 assert.equal(a.value('customSections()[0].blocks.length'),2);
 a.run("customSections()[0].blocks.find(b=>b.type==='recipes').items.push({id:'recipe',title:'Суп',ingredients:'Вода',steps:'Варить'});sectionBuilder(customSections()[0]);");
 await a.run("modal.submit({title:'Кухня',use_checklist:true})");
 assert.equal(a.value("customSections()[0].blocks.find(b=>b.type==='recipes').hidden"),true);
 a.run('sectionBuilder(customSections()[0])');
 await a.run("modal.submit({title:'Кухня',use_checklist:true,use_recipes:true})");
 assert.equal(a.value("customSections()[0].blocks.find(b=>b.type==='recipes').items[0].title"),'Суп');
 assert.equal(a.value('validLifeData(state.life)'),true);
 assert.deepEqual(a.value('migrateBackupState(state).life'),a.value('state.life'));
});

test('section order and names persist independently from finance and hidden records',()=>{
 const a=app();a.run("globalThis.before=cloneState(state);lifeData().ideas.push({id:'idea',title:'Полка'});state.settings.appSectionNames={ideas:'Мой уют'};state.settings.appSectionOrder=['diary','home','ideas'];state.settings.hiddenAppSections=['ideas','home'];");
 assert.equal(a.value('visibleSections()[0].id'),'diary');
 assert.equal(a.value("visibleSections().some(s=>s.id==='home')"),true);
 assert.equal(a.value("visibleSections().some(s=>s.id==='ideas')"),false);
 assert.equal(a.value("sectionName('ideas')"),'Мой уют');
 assert.equal(a.value('state.life.ideas.length'),1);
 assert.deepEqual(a.value('state.periods'),a.value('before.periods'));
 assert.deepEqual(a.value('state.account'),a.value('before.account'));
});

test('checkpoints preserve manual allocation through add, pay, edit, unpay and delete',()=>{
 const a=app();
 a.run("const p=currentPeriod(),c=categoryById('sport'),b=p.categoryBudgets.sport;b.plan=100;b.spent=12;const change=(r,n)=>changeCheckpoint(p,c,r,n);change(null,{id:'t',title:'Йога',amount:25,paid:false});");
 const amounts=()=>a.value('[b.plan,b.spent]');
 assert.deepEqual(amounts(),[100,12]);
 a.run('const r=b.checkpoints[0];change(r,{...r,paid:true});change(r,{...r,paid:true})');assert.deepEqual(amounts(),[100,37]);
 a.run('change(r,{...r,amount:30.5})');assert.deepEqual(amounts(),[100,42.5]);
 a.run('change(r,{...r,paid:false})');assert.deepEqual(amounts(),[100,12]);
 a.run('change(r,{...r,paid:true});change(r,null)');assert.deepEqual(amounts(),[100,12]);assert.equal(a.value('b.checkpoints.length'),0);
});


test('envelope deficit is visible without automatically funding the envelope',()=>{
 const a=app();
 a.run("const p=currentPeriod(),c=categoryById('sport');p.salary=1000;p.categoryBudgets.sport={plan:100,spent:0};changeCheckpoint(p,c,null,{id:'one',title:'Абонемент',amount:80,paid:false});changeCheckpoint(p,c,null,{id:'two',title:'Тренировка',amount:90,paid:false});");
 assert.deepEqual(a.value('envelopeSummary(p,c)'),{allocated:100,planned:170,spent:0,remaining:100});
 assert.equal(a.value('liveFreeBalance(state,p)'),900);
 a.run('const row=p.categoryBudgets.sport.checkpoints[0];changeCheckpoint(p,c,row,{...row,paid:true});');
 assert.deepEqual(a.value('envelopeSummary(p,c)'),{allocated:100,planned:170,spent:80,remaining:20});
 assert.equal(a.value('liveFreeBalance(state,p)'),900);
 a.run('changeCheckpoint(p,c,p.categoryBudgets.sport.checkpoints[1],null);');
 assert.deepEqual(a.value('envelopeSummary(p,c)'),{allocated:100,planned:80,spent:80,remaining:20});
 a.run('const before=cloneState(state);reconcileCheckpointBudgets();state=cloneState(state);reconcileCheckpointBudgets();');
 assert.equal(a.value('p.categoryBudgets.sport.plan'),100);
 assert.deepEqual(a.value('state.account'),a.value('before.account'));
});
test('food keeps weeks without checkpoints and weekly plans never fund its envelope',()=>{
 const a=app();
 a.run("const p=currentPeriod(),c=categoryById('food');p.salary=1000;p.foodAllocated=200;p.foodWeeks[0].plan=250;p.foodWeeks[0].closed=false;");
 assert.equal(a.run('checkpointList(p,c)'),'');
 assert.deepEqual(a.value('envelopeSummary(p,c)'),{allocated:200,planned:250,spent:0,remaining:200});
 assert.equal(a.value('liveFreeBalance(state,p)'),800);
 a.run('p.foodWeeks[0].spent=80;');
 assert.equal(a.value('envelopeSummary(p,c).remaining'),120);
 a.run('setEnvelopeAllocation(p,c,300);');
 assert.equal(a.value('p.foodWeeks[0].plan'),80);
 assert.equal(a.value('envelopeSummary(p,c).remaining'),220);
});
test('mandatory plans cannot silently increase manually allocated funds',()=>{
 const a=app();a.run("const p=currentPeriod();p.salary=1000;p.mandatory.housingPlan=100;reconcileCheckpointBudgets();p.mandatory.housingPlan=170;");
 assert.equal(a.value("mandatoryEnvelope(p,'housing',170,0).remaining"),100);
 assert.equal(a.value('liveFreeBalance(state,p)'),900);
});

test('pet migration preserves legacy balance, history, needs, avatar and monthly budgets',()=>{
 const a=app();
 a.run("normalizeState();delete state.settings.petEnvelopeStandardized;state.pet.avatarImage='data:image/png;base64,avatar';state.pet.balanceByn=-50;state.pet.needs=[{id:'old',name:'Старый план',costByn:50,completed:false}];state.pet.transactions=[{id:'old',type:'spend',amountByn:50,date:'2026-10-10'}];currentPeriod().categoryBudgets.pet={plan:100,spent:50};currentPeriod().categoryBudgets.sport={plan:300,spent:20};const before=cloneState(state);normalizeState();");
 for(const key of ['pet','account','purchases'])assert.deepEqual(a.value('state.'+key),a.value('before.'+key),key);
 assert.deepEqual(a.value('currentPeriod().categoryBudgets'),a.value("before.periods['2026-10'].categoryBudgets"));
 assert.equal(a.value('state.settings.petEnvelopeStandardized'),true);
 a.run("const p=currentPeriod(),c=categoryById('pet');changeCheckpoint(p,c,null,{id:'new',title:'Корм',amount:25,paid:true});normalizeState();");
 assert.equal(a.value('p.categoryBudgets.pet.plan'),100);
 assert.equal(a.value('p.categoryBudgets.pet.spent'),75);
 assert.equal(a.value('state.pet.transactions.length'),1);
});

test('envelope allocations and pins survive backup restore without altering checkpoint records',()=>{
 const a=app();
 a.run("const p=currentPeriod();p.foodAllocated=250;p.envelopeAllocations={housing:300,payment:200,reserve:50};p.pinnedCategoryIds=['sport'];p.categoryBudgets.sport={plan:100,spent:80,checkpoints:[{id:'a',title:'Зал',amount:80,paid:true}]};const original=cloneState(state);state=migrateBackupState(cloneState(state));");
 assert.deepEqual(a.value('state.periods'),a.value('original.periods'));
 assert.deepEqual(a.value('state.account'),a.value('original.account'));
});

test('only housing and food have default pins',()=>{
 const a=app();a.run('monthCategoryIds(currentPeriod());');
 assert.deepEqual(a.value('currentPeriod().pinnedCategoryIds'),['food']);
 assert.match(a.run("renderMandatoryCard('Квартира',0,0,'housing')"),/aria-label="Закреплено"/);
 for(const kind of ['payment','reserve'])assert.doesNotMatch(a.run(`renderMandatoryCard('Категория',0,0,'${kind}')`),/aria-label="Закреплено"/);
 assert.match(a.run("renderCategorySummary(categoryById('food'),currentPeriod())"),/aria-label="Закреплено"/);
});

test('new users start without optional envelopes and can add payments from categories',async()=>{
 const a=app();
 assert.deepEqual(a.value('currentPeriod().mandatory.sections'),[]);
 a.run('monthCategoryPicker();');
 assert.equal(a.value("modal.fields.find(f=>f.name==='pinned-payment').value"),false);
 await a.run("modal.submit({'pinned-payment':true});");
 assert.deepEqual(a.value('currentPeriod().mandatory.sections'),['payment']);
});

test('expense picker category prefills expense and mandatory payment is recorded once',async()=>{
 const a=app();a.run("quickExpenseModal('sport');");
 assert.equal(a.value("modal.fields.find(f=>f.name==='category').value"),'sport');
 a.run("currentPeriod().salary=1000;mandatoryExpenseModal('housing');");
 await a.run('modal.submit({amount:25.50});');
 assert.equal(a.value('currentPeriod().mandatory.housingSpent'),25.50);
 assert.equal(a.value('accountBalanceAfterSpending(state,currentPeriod())'),974.50);
 a.run('deleteAccountOperation(state.account.transactions.at(-1).id);');
 assert.equal(a.value('currentPeriod().mandatory.housingSpent'),0);
 a.run("mandatoryExpenseModal('payment');");await a.run('modal.submit({amount:10});');
 assert.equal(a.value('periodPaymentsPaid(state,currentPeriod().key)'),10);
 a.run('deleteAccountOperation(state.account.transactions.at(-1).id);');
 assert.equal(a.value('periodPaymentsPaid(state,currentPeriod().key)'),0);
});

test('main balance reserves manual allocations and subtracts spending above them',()=>{
 const a=app();a.run("const p=currentPeriod(),c=categoryById('sport');p.salary=1000;p.categoryBudgets.sport={plan:0,spent:0};");
 assert.equal(a.value('freeAfterPlans(p)'),1000);
 a.run("changeCheckpoint(p,c,null,{id:'a',title:'Зал',amount:600,paid:false});");
 assert.equal(a.value('freeAfterPlans(p)'),1000);
 assert.equal(a.value('moneyActionTone(p)'),'positive');
 a.run('const row=p.categoryBudgets.sport.checkpoints[0];changeCheckpoint(p,c,row,{...row,paid:true});');
 assert.equal(a.value('freeAfterPlans(p)'),400);
 a.run('setEnvelopeAllocation(p,c,700);');
 assert.equal(a.value('freeAfterPlans(p)'),300);
 a.run('changeCheckpoint(p,c,row,{...row,amount:1200});');
 assert.equal(a.value('freeAfterPlans(p)'),-200);
 assert.equal(a.value('envelopeSummary(p,c).remaining'),-500);
 a.run('changeCheckpoint(p,c,row,null);');
 assert.equal(a.value('p.categoryBudgets.sport.plan'),700);
 assert.equal(a.value('freeAfterPlans(p)'),300);
 a.run('setEnvelopeAllocation(p,c,1000);');
 assert.equal(a.value('moneyActionTone(p)'),'zero');
 a.run('setEnvelopeAllocation(p,c,1100);');
 assert.equal(a.value('moneyActionTone(p)'),'negative');
 a.run('setEnvelopeAllocation(p,c,500);');
 assert.equal(a.value('freeAfterPlans(p)'),500);
});

test('closed food weeks release unused plans while preserving actual spending',()=>{
 const a=app();a.run("const p=currentPeriod(),c=categoryById('food');p.salary=1000;p.foodAllocated=400;p.foodWeeks=[{plan:100,spent:120,closed:true},{plan:100,spent:50,closed:true},{plan:200,spent:0,closed:false}];");
 assert.equal(a.value('envelopeSummary(p,c).remaining'),230);
 assert.equal(a.value('envelopeSummary(p,c).spent'),170);
 assert.equal(a.value('p.foodWeeks[1].plan'),100);
 a.run('p.foodWeeks[2].spent=40;');
 assert.equal(a.value('envelopeSummary(p,c).remaining'),190);
 a.run('p.foodWeeks[2].spent=210;');
 assert.equal(a.value('envelopeSummary(p,c).remaining'),20);
 a.run('p.foodAllocated=350;');
 assert.equal(a.value('envelopeSummary(p,c).remaining'),-30);
});

test('deleting a checkpoint payment clears the checkbox and related edits exactly once',()=>{
 const a=app();a.run("const p=currentPeriod(),c=categoryById('sport');p.categoryBudgets.sport={plan:200,spent:15};changeCheckpoint(p,c,null,{id:'x',title:'Зал',amount:80,paid:false});const row=p.categoryBudgets.sport.checkpoints[0];changeCheckpoint(p,c,row,{...row,paid:true});changeCheckpoint(p,c,row,{...row,amount:90});const tx=state.account.transactions.at(-1).id;");
 assert.equal(a.value('p.categoryBudgets.sport.spent'),105);
 assert.equal(a.run('deleteAccountOperation(tx)'),true);
 assert.equal(a.value('row.paid'),false);
 assert.equal(a.value('p.categoryBudgets.sport.spent'),15);
 assert.equal(a.value('state.account.transactions.length'),0);
 assert.equal(a.run('deleteAccountOperation(tx)'),false);
 a.run('changeCheckpoint(p,c,row,{...row,paid:true});');
 assert.equal(a.value('p.categoryBudgets.sport.spent'),105);
});
test('legacy spending remains visible and unrelated expenses are not erased',()=>{
 const a=app();a.run("const p=currentPeriod(),c=categoryById('health');p.categoryBudgets.health={plan:400,spent:70};changeCheckpoint(p,c,null,{id:'x',title:'Аптека',amount:400,paid:true});");
 assert.equal(a.value('p.categoryBudgets.health.spent'),470);
 assert.equal(a.value('envelopeSummary(p,c).remaining'),-70);
 assert.doesNotMatch(a.run('renderCategoryCard(c,p)'),/Расходы вне списка/);
 a.run('changeCheckpoint(p,c,p.categoryBudgets.health.checkpoints[0],{...p.categoryBudgets.health.checkpoints[0],paid:false});');
 assert.equal(a.value('p.categoryBudgets.health.spent'),70);
});
test('deleting an old unlinked payment cannot leave paid checklist totals above spending',()=>{
 const a=app();a.run("const p=currentPeriod();p.categoryBudgets.health={plan:100,spent:100,checkpoints:[{id:'x',title:'Аптека',amount:100,paid:true}]};const tx=recordAccountDelta(-100,{categoryId:'health',periodKey:p.key,type:'expense'});const before=cloneState(state);");
 assert.equal(a.run('deleteAccountOperation(tx.id)'),false);
 assert.deepEqual(a.value('state'),a.value('before'));
});
test('spent savings and pet topups cannot be deleted into a negative balance',async()=>{
 const a=app();a.run("currentPeriod().salary=1000;savingsModal('deposit');");
 await a.run("modal.submit({currency:'usd',amount:100,accountByn:300,date:'2026-10-10',note:''});");
 a.run("const deposit=state.savings[0];state.savings.push({id:'spent',type:'withdraw',currency:'usd',amountUsd:80,amountByn:0,date:'2026-10-11',periodKey:'2026-10'});const before=cloneState(state);");
 assert.equal(a.run('deleteSavingsOperation(deposit.id)'),false);
 assert.deepEqual(a.value('state'),a.value('before'));
 assert.equal(a.run('deleteAccountOperation(deposit.accountTransactionId)'),false);
 assert.deepEqual(a.value('state'),a.value('before'));
 a.run("petTransactionModal('topup');");await a.run("modal.submit({amount:50,date:'2026-10-10',note:''});");
 a.run("state.pet.balanceByn=10;const petTx=state.pet.transactions[0];const petBefore=cloneState(state);");
 assert.equal(a.run('deleteAccountOperation(petTx.accountTransactionId)'),false);
 assert.deepEqual(a.value('state'),a.value('petBefore'));
});
test('malformed checkpoint amounts and duplicate ids are rejected on restore',()=>{
 for(const rows of ["[{id:'x',title:'Трата',amount:'NaN',paid:false}]","[{id:'x',title:'Трата',amount:5,paid:true},{id:'x',title:'Дубль',amount:5,paid:true}]"]){
  const a=app();a.run(`currentPeriod().categoryBudgets.sport.checkpoints=${rows};`);
  assert.throws(()=>a.run('migrateBackupState(state)'));
 }
});

test('the money button and balance editor use the same spendable total as the receipt',async()=>{
 const a=app();a.run("const p=currentPeriod();p.salary=1000;p.selectedCategoryIds=['sport'];p.categoryBudgets.sport={plan:100,spent:0,checkpoints:[{id:'x',title:'Зал',amount:200,paid:false}]};openBalanceEditor();");
 assert.equal(a.value("modal.fields.find(f=>f.name==='balance').value"),900);
 assert.equal(a.value('moneyActionTone(p)'),'positive');
 await a.run("modal.submit({balance:0,cash:0,note:''});");
 assert.equal(a.value('freeAfterPlans(p)'),0);
 assert.equal(a.value('moneyActionTone(p)'),'zero');
 assert.equal(a.value('p.categoryBudgets.sport.plan'),100);
 assert.equal(a.value('p.categoryBudgets.sport.checkpoints[0].amount'),200);
});

test('deleting an old expense from history preserves later paid checklist rows',()=>{
 const a=app();a.run("const p=currentPeriod(),c=categoryById('health');p.categoryBudgets.health={plan:1000,spent:150};const old=recordAccountDelta(-150,{categoryId:'health',periodKey:p.key,type:'expense'});changeCheckpoint(p,c,null,{id:'one',title:'Оплата',amount:300,paid:true});");
 assert.equal(a.run('deleteAccountOperation(old.id)'),true);
 assert.equal(a.value('p.categoryBudgets.health.spent'),300);
 assert.equal(a.value('p.categoryBudgets.health.checkpoints[0].paid'),true);
 assert.equal(a.value('p.categoryBudgets.health.plan'),1000);
});

test('food allocations remain manual while actual overspending reduces the main balance',()=>{
 const a=app();a.run("const p=currentPeriod(),c=categoryById('food');p.salary=1000;p.foodAllocated=0;p.foodWeeks[0].plan=300;p.foodWeeks[0].spent=100;");
 assert.equal(a.value('freeAfterPlans(p)'),900);
 a.run('setEnvelopeAllocation(p,c,200);');
 assert.equal(a.value('freeAfterPlans(p)'),800);
 a.run('p.foodWeeks[0].spent=450;p.foodWeeks[0].plan=500;');
 assert.equal(a.value('freeAfterPlans(p)'),550);
});

test('reset clears standard pet budget and checklist and permits new plans',async()=>{
 const a=app();a.run("globalThis.confirm=()=>true;globalThis.document={querySelector:()=>null};normalizeState();const p=currentPeriod(),c=categoryById('pet');setEnvelopeAllocation(p,c,100);changeCheckpoint(p,c,null,{id:'old',title:'Корм',amount:50,paid:true});state.pet.avatarImage='data:image/png;base64,avatar';");
 await a.run('resetSelectedMonth();');
 assert.deepEqual(a.value('envelopeSummary(currentPeriod(),c)'),{allocated:0,planned:0,spent:0,remaining:0});
 assert.equal(a.value('state.pet.avatarImage'),'data:image/png;base64,avatar');
 a.run("changeCheckpoint(currentPeriod(),c,null,{id:'new',title:'Новая трата',amount:25,paid:false});");
 assert.equal(a.value('envelopeSummary(currentPeriod(),c).planned'),25);
 assert.equal(a.value('currentPeriod().categoryBudgets.pet.plan'),0);
});

test('envelope remainder is allocation minus actual spending, independent of unpaid plans',()=>{
 const a=app();a.run("const p=currentPeriod(),c=categoryById('sport');p.salary=1000;p.categoryBudgets.sport={plan:268,spent:90,checkpoints:[{id:'a',title:'Занятия',amount:90,paid:true},{id:'b',title:'Занятия',amount:90,paid:false},{id:'c',title:'Абонемент',amount:88,paid:false}]};");
 assert.equal(a.value('envelopeSummary(p,c).remaining'),178);
 assert.equal(a.value('freeAfterPlans(p)'),732);
 a.run('changeCheckpoint(p,c,p.categoryBudgets.sport.checkpoints[2],null);');
 assert.equal(a.value('envelopeSummary(p,c).remaining'),178);
 a.run('const row=p.categoryBudgets.sport.checkpoints[1];changeCheckpoint(p,c,row,{...row,paid:true});');
 assert.equal(a.value('envelopeSummary(p,c).remaining'),88);
 assert.equal(a.value('freeAfterPlans(p)'),732);
 a.run('changeCheckpoint(p,c,row,{...row,paid:false});');
 assert.equal(a.value('envelopeSummary(p,c).remaining'),178);
 assert.doesNotMatch(a.run('renderCategoryCard(c,p)'),/<span>План<\/span>/);
});

test('payment envelope shows manual funding separately from the schedule',()=>{
 const a=app();a.run("const p=currentPeriod();p.salary=2000;p.mandatory.sections=['payment'];p.envelopeAllocations={payment:700,housing:0,reserve:0};state.payments=[{id:'pay',periodKey:p.key,planned:1500,paid:50}];");
 assert.match(a.run('renderPaymentEnvelopeCard(p)'),/value="700"/);
 assert.match(a.run('renderPaymentEnvelopeCard(p)'),/650 BYN/);
 assert.equal(a.value('freeAfterPlans(p)'),1300);
 a.run('p.envelopeAllocations.payment=800;');
 assert.match(a.run('renderPaymentEnvelopeCard(p)'),/value="800"/);
 assert.equal(a.value('freeAfterPlans(p)'),1200);
 assert.equal(a.value('state.payments[0].planned'),1500);
});


test('food historical actuals stay in their own week and do not affect manual month funding',()=>{
 const a=app();a.run("const p=currentPeriod();p.salary=1000;p.foodAllocated=800;p.foodAllocationEntered=true;const before=cloneState(p.foodWeeks.map(w=>w.spent));setFoodWeekSpent(p,0,100);setFoodWeekSpent(p,1,50);");
 assert.equal(a.value('p.foodAllocated'),800);
 assert.equal(a.value('freeAfterPlans(p)'),200);
 assert.equal(a.value('p.foodWeeks[0].spent'),100);
 assert.equal(a.value('p.foodWeeks[1].spent'),50);
 assert.equal(a.value('foodBudget(p).plan'),800);
 a.run('const tx=state.account.transactions.at(-1);deleteAccountOperation(tx.id);');
 assert.equal(a.value('p.foodWeeks[1].spent'),0);
 assert.equal(a.value('p.foodWeeks[0].spent'),100);
 assert.equal(a.value('foodBudget(p).plan'),800);
 assert.equal(a.value('freeAfterPlans(p)'),200);
});
test('mandatory editors read the same allocation as receipt and save it back',async()=>{
 const a=app();a.run("const p=currentPeriod();p.envelopeAllocations={housing:700,reserve:120,payment:0};p.mandatory.housingPlan=1000;openMandatoryEditor('housing');");
 assert.equal(a.value("modal.fields.find(f=>f.name==='plan').value"),700);
 await a.run("modal.submit({name:'Квартира',plan:800,spent:50});");
 assert.equal(a.value('p.envelopeAllocations.housing'),800);
 assert.equal(a.value("mandatoryEnvelope(p,'housing',1000,50).remaining"),750);
});

test('all envelope names cross out when actual spending exhausts funding and recover on corrections',()=>{
 const a=app();a.run("const p=currentPeriod(),c=categoryById('sport');p.categoryBudgets.sport={plan:268,spent:90};");
 const crossed=()=>/class="paid-in-ink"/.test(a.run('renderCategorySummary(c,p)'));
 assert.equal(crossed(),false);
 a.run('p.categoryBudgets.sport.spent=268;');assert.equal(crossed(),true);
 a.run('setEnvelopeAllocation(p,c,300);');assert.equal(crossed(),false);
 a.run('p.categoryBudgets.sport.spent=310;');assert.equal(crossed(),true);
 a.run('p.categoryBudgets.sport.plan=0;');assert.equal(crossed(),false);
 a.run("p.foodAllocated=100;p.foodWeeks[0].spent=100;");
 assert.match(a.run("renderCategorySummary(categoryById('food'),p)"),/class="paid-in-ink"/);
 a.run("p.categoryBudgets.pet={plan:100,spent:100};");
 assert.match(a.run("renderCategorySummary(categoryById('pet'),p)"),/class="paid-in-ink"/);
});

test('whole-envelope checkbox is reversible and never spends funds twice or changes the main allocation',()=>{
 const a=app();a.run("const p=currentPeriod(),c=categoryById('sport');p.salary=1000;p.categoryBudgets.sport={plan:200,spent:50,checkpoints:[{id:'a',title:'Оплачено',amount:50,paid:true},{id:'b',title:'План',amount:60,paid:false}]};const budgetBefore=cloneState(p.categoryBudgets.sport),ledgerBefore=cloneState(state.account);setEnvelopeFullySpent(p,c.id,true);");
 assert.equal(a.value('envelopeSummary(p,c).remaining'),0);
 assert.equal(a.value('envelopeSummary(p,c).spent'),200);
 assert.equal(a.value('freeAfterPlans(p)'),800);
 assert.match(a.run('renderCategorySummary(c,p)'),/paid-in-ink/);
 assert.deepEqual(a.value('p.categoryBudgets.sport'),a.value('budgetBefore'));
 assert.deepEqual(a.value('state.account'),a.value('ledgerBefore'));
 a.run('setEnvelopeFullySpent(p,c.id,true);setEnvelopeAllocation(p,c,250);');
 assert.equal(a.value('envelopeSummary(p,c).spent'),250);
 assert.equal(a.value('envelopeSummary(p,c).remaining'),0);
 a.run('setEnvelopeFullySpent(p,c.id,false);');
 assert.equal(a.value('envelopeSummary(p,c).spent'),50);
 assert.equal(a.value('envelopeSummary(p,c).remaining'),200);
 assert.equal(a.value('p.categoryBudgets.sport.checkpoints.length'),2);
});
test('food uses actual spending even with a legacy whole-envelope flag; payments keep the flag',()=>{
 const a=app();a.run("const p=currentPeriod();p.foodAllocated=300;p.foodWeeks[0].spent=80;p.envelopeAllocations={housing:0,reserve:0,payment:700};state.payments=[{id:'p',periodKey:p.key,planned:1500,paid:40}];setEnvelopeFullySpent(p,'food',true);setEnvelopeFullySpent(p,'mandatory:payment',true);");
 assert.equal(a.value("envelopeSummary(p,categoryById('food')).spent"),80);
 assert.equal(a.value("mandatoryEnvelope(p,'payment',1500,40).spent"),700);
 assert.equal(a.value('p.foodWeeks[0].spent'),80);
 assert.equal(a.value('state.payments[0].paid'),40);
 a.run('state=migrateBackupState(cloneState(state));');
 assert.equal(a.value("isEnvelopeFullySpent(currentPeriod(),'food')"),true);
 a.run("setEnvelopeFullySpent(currentPeriod(),'food',false);");
 assert.equal(a.value("envelopeSummary(currentPeriod(),categoryById('food')).spent"),80);
});
test('marking an empty envelope spent never applies the recommended amount',()=>{
 const a=app();a.run("const p=currentPeriod(),c=categoryById('sport');p.salary=1000;p.categoryBudgets.sport={plan:0,spent:0,checkpoints:[{id:'a',title:'План',amount:100,paid:false}]};setEnvelopeFullySpent(p,c.id,true);");
 assert.equal(a.value('envelopeSummary(p,c).spent'),0);
 assert.equal(a.value('freeAfterPlans(p)'),1000);
 assert.equal(a.value('p.categoryBudgets.sport.plan'),0);
});

test('nutrition is introduced immediately after Finansi while preserving the existing section order',()=>{
 const a=app();a.run("state.settings.appSectionOrder=['portfolio','home','plans','activity'];normalizeState();");
 assert.deepEqual(a.value('state.settings.appSectionOrder'),['portfolio','home','nutrition','plans','activity']);
 a.run("state.settings.appSectionOrder=['home','plans','nutrition','portfolio'];normalizeState();");
 assert.deepEqual(a.value('state.settings.appSectionOrder'),['home','plans','nutrition','portfolio']);
});
test('nutrition edits and full backup restoration preserve all financial data',async()=>{
 const a=app();a.run("normalizeState();globalThis.financeBefore=JSON.stringify({periods:state.periods,categories:state.categories,payments:state.payments,account:state.account,pet:state.pet,savings:state.savings});nutritionData().profile.budget=100;selectedNutritionWeek();");
 await a.run('commit()');
 assert.equal(a.value('JSON.stringify({periods:state.periods,categories:state.categories,payments:state.payments,account:state.account,pet:state.pet,savings:state.savings})'),a.value('financeBefore'));
 assert.equal(a.value('migrateBackupState(cloneState(saved.at(-1))).life.nutrition.profile.budget'),100);
 a.run('state.life.nutrition.recipes=[{id:"bad"}]');assert.equal(a.value('validLifeData(state.life)'),false);
});

test('audit: main reconciliation handles positive, zero and negative targets after spending and reload',async()=>{
 for(const target of [125.56,0,-37.56]){
  const a=app();
  a.run("const p=currentPeriod();p.salary=1000;p.extraIncome=25.50;setEnvelopeAllocation(p,categoryById('sport'),300);setCategorySpent(p,categoryById('sport'),400);const original=cloneState(p.categoryBudgets);openBalanceEditor();");
  await a.run(`modal.submit({balance:${target},cash:17.25,note:'Audit reconciliation'});`);
  assert.equal(a.value('freeAfterPlans(currentPeriod())'),target);
  assert.deepEqual(a.value('currentPeriod().categoryBudgets'),a.value('original'));
  a.run('state=migrateBackupState(saved.at(-1));normalizeState();');
  assert.equal(a.value('freeAfterPlans(currentPeriod())'),target);
  assert.equal(a.value('currentPeriod().cashNow'),17.25);
  a.run('deleteAccountOperation(state.account.transactions.at(-1).id);');
  assert.equal(a.value('freeAfterPlans(currentPeriod())'),625.50);
 }
});
test('audit: hiding through the category editor preserves allocations, spending and both balances',async()=>{
 const a=app();
 a.run("const p=currentPeriod(),c=categoryById('sport');p.salary=1000;setEnvelopeAllocation(p,c,300);setCategorySpent(p,c,100);const before=cloneState(state);openCategoryEditor(c.id);");
 await a.run("modal.submit({name:'Спорт',plan:300,icon:'dumbbell',color:'#c5ec63',visible:false});");
 assert.equal(a.value("categoryById('sport').visible"),false);
 assert.equal(a.value('freeAfterPlans(p)'),700);
 assert.equal(a.value('accountBalanceAfterSpending(state,p)'),900);
 assert.deepEqual(a.value('state.account'),a.value('before.account'));
 assert.deepEqual(a.value('p.categoryBudgets'),a.value("before.periods['2026-10'].categoryBudgets"));
 a.run('state=migrateBackupState(saved.at(-1));normalizeState();');
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),700);
});
test('audit: removing a category preserves multiple months and historical reversals after normalization',async()=>{
 const a=app();
 a.run("const c=categoryById('sport'),p=currentPeriod(),other=ensurePeriod(state,'2026-11');p.salary=1000;other.salary=1200;setEnvelopeAllocation(p,c,300);setEnvelopeAllocation(other,c,500);setCategorySpent(p,c,100);setCategorySpent(other,c,200);const before=cloneState(state);const totals=[accountBalanceAfterSpending(state,p),accountBalanceAfterSpending(state,other)];openCategoryEditor(c.id);globalThis.confirm=()=>true;");
 await a.run('modal.options.extraAction.handler();');
 assert.deepEqual(a.value('[accountBalanceAfterSpending(state,p),accountBalanceAfterSpending(state,other)]'),a.value('totals'));
 assert.equal(a.value('p.categoryBudgets.sport.spent'),100);
 assert.equal(a.value('other.categoryBudgets.sport.spent'),200);
 assert.equal(a.value('state.account.transactions.length'),2);
 a.run('state=migrateBackupState(saved.at(-1));normalizeState();deleteAccountOperation(state.account.transactions[0].id);');
 assert.equal(a.value('accountBalanceAfterSpending(state,currentPeriod())'),1000);
 assert.equal(a.value("accountBalanceAfterSpending(state,state.periods['2026-11'])"),1000);
 assert.equal(a.value("state.periods['2026-11'].categoryBudgets.sport.spent"),200);
});
test('audit: normalized financial state survives repeated backup round trips without changing money',()=>{
 const a=app();
 a.run("normalizeState();const p=currentPeriod();p.salary=1234.56;p.extraIncome=12.34;setEnvelopeAllocation(p,categoryById('sport'),300);setCategorySpent(p,categoryById('sport'),80.01);const original=cloneState(state);for(let i=0;i<3;i++){state=migrateBackupState(state);normalizeState();}");
 for(const key of ['periods','account','savings','pet','gifts','safety'])assert.deepEqual(a.value('state.'+key),a.value('original.'+key),key);
});

test('audit: inline main-balance change handler persists comma amounts and rejects invalid values',async()=>{
 const a=app();
 a.run(`
  const input={value:'125,56',style:{setProperty(){}},addEventListener(type,handler){this[type]=handler;}};
  globalThis.document={addEventListener(){},querySelector(){return input;}};
  bindDelegatedEvents();
  selectedPeriod().salary=1000;
  setEnvelopeAllocation(selectedPeriod(),categoryById('sport'),700);
 `);
 await a.run('input.change({currentTarget:input});');
 assert.equal(a.value('freeAfterPlans(selectedPeriod())'),125.56);
 assert.equal(a.value("saved.at(-1).periods['2026-10'].categoryBudgets.sport.plan"),700);
 a.run("state=migrateBackupState(saved.at(-1));normalizeState();input.value='invalid';");
 await a.run('input.change({currentTarget:input});');
 assert.equal(a.value('freeAfterPlans(selectedPeriod())'),125.56);
 assert.equal(a.value('input.value'),'125.56');
});

test('overspending and category deletion never release already spent money',async()=>{
 for(const spent of [100,300,400]){
  const a=app();
  a.run(`normalizeState();const p=currentPeriod(),c=categoryById('sport');p.salary=1000;setEnvelopeAllocation(p,c,300);setCategorySpent(p,c,${spent});`);
  assert.equal(a.value('freeAfterPlans(p)'),1000-Math.max(300,spent));
  a.run("openCategoryEditor('sport');globalThis.confirm=()=>true;");
  await a.run('modal.options.extraAction.handler();');
  assert.equal(a.value('freeAfterPlans(p)'),1000-spent);
  assert.equal(a.value('accountBalanceAfterSpending(state,p)'),1000-spent);
  a.run('state=migrateBackupState(saved.at(-1));normalizeState();');
  assert.equal(a.value('freeAfterPlans(currentPeriod())'),1000-spent);
  a.run('deleteAccountOperation(state.account.transactions[0].id);');
  assert.equal(a.value('freeAfterPlans(currentPeriod())'),1000);
 }
});
test('old pet backup restores linked transfers and completed purchases without changing balances',async()=>{
 const a=app();
 a.run(`
  normalizeState();currentPeriod().salary=1000;
  petTransactionModal('topup');
 `);
 await a.run("modal.submit({amount:100,date:'2026-10-10',note:'Legacy funding'});");
 a.run(`
  state.pet.balanceByn=70;
  state.pet.needs=[{id:'old-need',name:'Корм',costByn:30,completed:true}];
  state.pet.transactions.push({id:'old-spend',type:'spend',amountByn:30,needId:'old-need',date:'2026-10-11'});
  state.purchases.push({id:'old-purchase',name:'Миска',costUsd:0,costByn:20,currency:'byn',completed:true,paidFrom:'accountByn',categoryId:'pet'});
  const purchaseTx=recordAccountDelta(-20,{date:'2026-10-11',periodKey:'2026-10',categoryId:'pet',linkedId:'purchase:old-purchase',type:'expense'});
  currentPeriod().categoryBudgets.pet.spent+=20;
  delete state.settings.petEnvelopeStandardized;
  const original=cloneState(state),amount=freeAfterPlans(currentPeriod()),account=accountBalanceAfterSpending(state,currentPeriod());
  for(let i=0;i<3;i++){state=migrateBackupState(state);normalizeState();}
 `);
 for(const key of ['pet','account','purchases'])assert.deepEqual(a.value('state.'+key),a.value('original.'+key));
 assert.equal(a.value('petBalanceByn(state)'),70);
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),a.value('amount'));
 assert.equal(a.value('accountBalanceAfterSpending(state,currentPeriod())'),a.value('account'));
 assert.equal(a.value('state.purchases[0].completed'),true);
});
test('main balance cannot exceed the period balance across mixed allocations and spending',()=>{
 for(const allocated of [0,0.01,100,700])for(const spent of [0,0.01,100,800]){
  const a=app();
  a.run(`const p=currentPeriod();p.salary=1000;p.categoryBudgets.sport={plan:${allocated},spent:${spent}};p.foodAllocated=100;p.foodWeeks[0].spent=150;p.envelopeAllocations={housing:200,payment:50,reserve:0};p.mandatory.housingSpent=100;p.mandatory.sections=['payment'];state.payments=[{id:'p',periodKey:p.key,planned:999,paid:75}];`);
  const expected=1000-Math.max(allocated,spent)-150-200-75;
  assert.equal(a.value('freeAfterPlans(currentPeriod())'),expected);
  assert.ok(a.value('freeAfterPlans(currentPeriod())')<=a.value('accountBalanceAfterSpending(state,currentPeriod())'));
 }
});

test('December budget opens on the Friday salary date and savings debit that same month',async()=>{
 const a=app([2026,11,4,12]);
 assert.equal(a.value('selectedPeriodKey'),'2026-12');
 assert.equal(a.value('currentPeriod().key'),'2026-12');
 a.run("currentPeriod().salary=2000;ensurePeriod(state,'2026-11').salary=3000;savingsModal('deposit');");
 assert.equal(a.value("modal.fields.find(f=>f.name==='period').value"),'2026-12');
 await a.run("modal.submit({currency:'byn',amount:1000,accountByn:0,period:'2026-12',date:'2026-12-04',note:''});");
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),4000);
 assert.equal(a.value("freeAfterPlans(state.periods['2026-11'])"),3000);
 assert.equal(a.value('state.savings[0].periodKey'),'2026-12');
 assert.equal(a.value('state.account.transactions[0].periodKey'),'2026-12');
 assert.equal(a.value('state.account.transactions[0].deltaByn'),-1000);
 assert.equal(a.value('savingsBalanceByn(state)'),1000);
 a.run('state=migrateBackupState(saved.at(-1));normalizeState();');
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),4000);
 a.run('deleteSavingsOperation(state.savings[0].id);');
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),5000);
});
test('a savings form keeps its explicitly selected budget when the date belongs to another period',async()=>{
 const a=app([2026,11,4,12]);
 a.run("selectedPeriodKey='2026-11';state.periods['2026-11'].salary=1500;currentPeriod().salary=2000;savingsModal('deposit');");
 assert.equal(a.value("modal.fields.find(f=>f.name==='period').value"),'2026-11');
 await a.run("modal.submit({currency:'usd',amount:100,accountByn:300,period:'2026-11',date:'2026-12-04',note:''});");
 assert.equal(a.value("freeAfterPlans(state.periods['2026-11'])"),1200);
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),3200);
});
test('moving a fictional transfer between adjacent budgets preserves the combined forecast',async()=>{
 const a=app([2026,11,4,12]);
 a.run("currentPeriod().salary=1700;state.periods['2026-11'].salary=1300;savingsModal('deposit');");
 await a.run("modal.submit({currency:'byn',amount:240,accountByn:0,period:'2026-11',date:'2026-12-04',note:'Fictional transfer'});");
 a.run('const original=cloneState(state.savings[0]);savingsPeriodModal(original.id);');
 await a.run("modal.submit({period:'2026-12'});");
 assert.equal(a.value("freeAfterPlans(state.periods['2026-11'])"),1300);
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),2760);
 assert.equal(a.value('savingsBalanceByn(state)'),240);
 assert.equal(a.value('state.account.transactions.length'),1);
 assert.equal(a.value('state.savings.length'),1);
 assert.equal(a.value('state.savings[0].id'),a.value('original.id'));
 assert.equal(a.value('state.savings[0].date'),'2026-12-04');
 a.run('state=migrateBackupState(saved.at(-1));normalizeState();savingsPeriodModal(state.savings[0].id);');
 await a.run("modal.submit({period:'2026-12'});");
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),2760);
 a.run('deleteSavingsOperation(state.savings[0].id);');
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),3000);
 assert.equal(a.value("freeAfterPlans(state.periods['2026-11'])"),1300);
});
test('resuming across Friday payday switches the current month while preserving a historical selection',()=>{
 const a=app([2026,11,3,23,59]);
 a.run("observedCurrentPeriodKey='2026-11';document={querySelector:()=>({hidden:true})};");
 a.setNow([2026,11,4,0,1]);
 assert.equal(a.run('refreshCurrentPeriodSelection()'),true);
 assert.equal(a.value('selectedPeriodKey'),'2026-12');assert.equal(a.value('foodPeriodKey'),'2026-12');
 assert.equal(a.run('refreshCurrentPeriodSelection()'),false);
 const b=app([2026,11,3,23,59]);
 b.run("observedCurrentPeriodKey='2026-11';selectedPeriodKey='2026-10';foodPeriodKey='2026-10';document={querySelector:()=>({hidden:true})};");
 b.setNow([2026,11,4,0,1]);b.run('refreshCurrentPeriodSelection();');
 assert.equal(b.value('selectedPeriodKey'),'2026-10');assert.equal(b.value('foodPeriodKey'),'2026-10');
});
test('payday refresh waits for an open form before changing the displayed period',()=>{
 const a=app([2026,11,3,12]);
 a.run("observedCurrentPeriodKey='2026-11';document={querySelector:()=>({hidden:false})};");
 a.setNow([2026,11,4,12]);assert.equal(a.run('refreshCurrentPeriodSelection()'),false);
 assert.equal(a.value('selectedPeriodKey'),'2026-11');
 a.run('document.querySelector=()=>({hidden:true});');assert.equal(a.run('refreshCurrentPeriodSelection()'),true);
 assert.equal(a.value('selectedPeriodKey'),'2026-12');
});

test('December transfer appears in the receipt history and savings history with its budget label',async()=>{
 const a=app([2026,11,4,12]);a.run("currentPeriod().salary=2000;savingsModal('deposit');");
 await a.run("modal.submit({currency:'byn',amount:1000,accountByn:0,period:'2026-12',date:'2026-12-04',note:''});");
 a.run("globalThis.nodes=new Map();document={querySelectorAll:()=>[],querySelector:selector=>{if(!nodes.has(selector))nodes.set(selector,{textContent:'',innerHTML:'',style:{},classList:{toggle(){},remove(){}},querySelector(){return {dataset:{}};}});return nodes.get(selector);}};renderMonth();renderSavings();");
 assert.match(a.value("nodes.get('#accountHistory').innerHTML"),/В накопления BYN/);
 assert.match(a.value("nodes.get('#savingsHistory').innerHTML"),/бюджет Декабрь 2026/);
 assert.match(a.value("nodes.get('#savingsHistory').innerHTML"),/Изменить месяц перевода/);
 a.run("selectedPeriodKey='2026-11';renderMonth();");
 assert.doesNotMatch(a.value("nodes.get('#accountHistory').innerHTML"),/В накопления BYN/);
});
test('invalid transfer periods leave both histories intact and moving a withdrawal preserves totals',async()=>{
 const a=app([2026,11,4,12]);a.run("currentPeriod().salary=2000;savingsModal('deposit');const before=cloneState(state);");
 await a.run("modal.submit({currency:'byn',amount:1000,accountByn:0,period:'2026-13',date:'2026-12-04',note:''});");
 assert.deepEqual(a.value('state'),a.value('before'));
 await a.run("modal.submit({currency:'byn',amount:1000,accountByn:0,period:'2026-12',date:'2026-12-04',note:''});");
 a.run("savingsModal('withdraw');");await a.run("modal.submit({currency:'byn',amount:200,accountByn:0,period:'2026-11',date:'2026-12-04',note:''});");
 assert.equal(a.value('savingsBalanceByn(state)'),800);
 a.run('savingsPeriodModal(state.savings.at(-1).id);const withdrawalBefore=cloneState(state);');
 await a.run("modal.submit({period:'invalid'});");assert.deepEqual(a.value('state'),a.value('withdrawalBefore'));
 await a.run("modal.submit({period:'2026-12'});");
 assert.equal(a.value('savingsBalanceByn(state)'),800);
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),1200);
 assert.equal(a.value("freeAfterPlans(state.periods['2026-11'])"),0);
 assert.equal(a.value('state.account.transactions.length'),2);
});

test('category plus shows selected categories, removal controls and protected built-in categories',()=>{
 const a=app();a.run("const p=currentPeriod();p.selectedCategoryIds=['food','sport'];monthCategoryPicker();");
 assert.equal(a.value("modal.fields.find(f=>f.name==='sport').value"),true);
 assert.equal(a.value("modal.fields.find(f=>f.name==='sport').deleteCategoryId"),'sport');
 assert.equal(a.value("modal.fields.some(f=>f.name==='food'||f.name==='pinned-housing')"),false);
 assert.equal(a.value("modal.fields.find(f=>f.name==='pet').deleteCategoryId"),'');
 assert.match(a.run("fieldHtml(modal.fields.find(f=>f.name==='sport'))"),/data-picker-delete-category="sport"/);
});
test('unchecking a category in the plus releases only unused funding in the chosen month',async()=>{
 const a=app();a.run("const p=currentPeriod(),c=categoryById('sport'),other=ensurePeriod(state,'2026-11');p.salary=1000;p.selectedCategoryIds=['food','sport'];p.pinnedCategoryIds=['food','sport'];setEnvelopeAllocation(p,c,300);setCategorySpent(p,c,100);setEnvelopeAllocation(other,c,500);const ledger=cloneState(state.account);monthCategoryPicker();");
 await a.run('modal.submit({sport:false});');
 assert.equal(a.value('freeAfterPlans(p)'),900);
 assert.equal(a.value('p.categoryBudgets.sport.spent'),100);
 assert.equal(a.value('other.categoryBudgets.sport.plan'),500);
 assert.equal(a.value('p.selectedCategoryIds.includes("sport")'),false);
 assert.equal(a.value('p.pinnedCategoryIds.includes("sport")'),false);
 assert.deepEqual(a.value('state.account'),a.value('ledger'));
 assert.equal(a.run("!!categoryById('sport')"),true);
 a.run('state=migrateBackupState(saved.at(-1));normalizeState();');
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),900);
 assert.equal(a.value('monthCategoryIds(currentPeriod()).includes("sport")'),false);
});
test('picker category deletion cancels safely and archives spending across months when confirmed',async()=>{
 const a=app();a.run("const p=currentPeriod(),c=categoryById('sport');p.salary=1000;p.selectedCategoryIds=['food','sport'];p.pinnedCategoryIds=['sport'];setEnvelopeAllocation(p,c,300);setCategorySpent(p,c,400);const before=cloneState(state);globalThis.confirm=()=>false;");
 assert.equal(await a.run("deleteBudgetCategory('sport')"),false);
 assert.deepEqual(a.value('state'),a.value('before'));
 a.run('globalThis.confirm=()=>true;');
 assert.equal(await a.run("deleteBudgetCategory('food')"),false);
 assert.equal(await a.run("deleteBudgetCategory('pet')"),false);
 assert.equal(await a.run("deleteBudgetCategory('sport')"),true);
 assert.equal(a.value('freeAfterPlans(p)'),600);
 assert.equal(a.value('p.categoryBudgets.sport.archivedName'),'Спорт');
 assert.equal(a.value('p.categoryBudgets.sport.spent'),400);
 assert.equal(a.value('p.selectedCategoryIds.includes("sport")'),false);
 assert.equal(a.value('state.account.transactions.length'),1);
 a.run('deleteAccountOperation(state.account.transactions[0].id);');
 assert.equal(a.value('freeAfterPlans(p)'),1000);
});
test('recommendations use the most repeated positive allocation in six earlier months with recent tie breaks',()=>{
 const a=app();a.run("const p=currentPeriod();for(const [key,amount] of [['2026-09',100],['2026-08',200],['2026-07',100],['2026-06',200],['2026-05',0],['2026-04',0],['2026-03',999],['2026-11',999]])ensurePeriod(state,key).categoryBudgets.sport.plan=amount;p.categoryBudgets.sport.plan=999;");
 assert.equal(a.value("recommendedAllocation(p,'sport')"),100);
 a.run("state.periods['2026-09'].categoryBudgets.sport.plan=0;");assert.equal(a.value("recommendedAllocation(p,'sport')"),200);
 a.run("state.periods['2026-08'].categoryBudgets.sport.plan=0;");assert.equal(a.value("recommendedAllocation(p,'sport')"),0);
 assert.equal(a.value('p.categoryBudgets.sport.plan'),999);
});
test('food and housing recommendations use allocated amounts and remain optional',()=>{
 const a=app();a.run("const p=currentPeriod();p.foodAllocated=0;for(const key of ['2026-09','2026-08']){const old=ensurePeriod(state,key);old.foodAllocated=300.25;old.foodWeeks[0].plan=999;old.envelopeAllocations={housing:450.50};old.mandatory.housingPlan=900;}monthCategoryPicker();");
 assert.equal(a.value("recommendedAllocation(p,'food')"),300.25);
 assert.equal(a.value("recommendedAllocation(p,'mandatory:housing')"),450.50);
 assert.equal(a.value("modal.fields.some(f=>f.name==='food')"),false);
 assert.match(a.run("allocationRecommendation(p,'food',0)"),/data-recommend-allocation="food"/);
 assert.equal(a.run("allocationRecommendation(p,'food',300.25)"),'');
 assert.equal(a.value('p.foodAllocated'),0);
});
test('clicking the recommendation applies funding once and records no expense',async()=>{
 const a=app();a.run(`
  const p=currentPeriod();p.salary=1000;
  for(const key of ['2026-09','2026-08'])ensurePeriod(state,key).categoryBudgets.sport.plan=150.50;
  const handlers={};globalThis.document={querySelector:()=>({addEventListener(){}}),addEventListener(type,handler){handlers[type]=handler;}};
  bindDelegatedEvents();
  const recommendation={dataset:{recommendPeriod:p.key,recommendAllocation:'sport'}};
  const target={closest:selector=>selector==='[data-recommend-allocation]'?recommendation:null};
 `);
 await a.run('handlers.click({target});');
 assert.equal(a.value('p.categoryBudgets.sport.plan'),150.50);
 assert.equal(a.value('freeAfterPlans(p)'),548.50);
 assert.equal(a.value('state.account.transactions.length'),0);
 assert.equal(a.value('p.categoryBudgets.sport.spent'),0);
 await a.run('handlers.click({target});');
 assert.equal(a.value('freeAfterPlans(p)'),548.50);
 assert.equal(a.value("saved.at(-1).periods['2026-10'].categoryBudgets.sport.plan"),150.50);
});

test('housing and food cannot be removed through the category plus',async()=>{
 const a=app();a.run("const p=currentPeriod();p.salary=1000;p.selectedCategoryIds=['food','sport'];p.envelopeAllocations={housing:300};p.mandatory.housingPlan=300;p.mandatory.housingSpent=100;p.foodAllocated=200;const before=cloneState(p);monthCategoryPicker();");
 assert.equal(a.value("modal.fields.some(f=>f.name==='pinned-housing'||f.name==='food')"),false);
 await a.run("modal.submit({'pinned-housing':false,food:false});");
 assert.equal(a.value('p.mandatory.housingPlan'),300);
 assert.equal(a.value('p.mandatory.housingSpent'),100);
 assert.equal(a.value('p.foodAllocated'),200);
 assert.equal(a.value('p.selectedCategoryIds.includes("food")'),true);
 assert.equal(a.value('freeAfterPlans(p)'),a.value('freeAfterPlans(before)'));
 a.run('state=migrateBackupState(saved.at(-1));normalizeState();');
 assert.equal(a.value('currentPeriod().mandatory.housingPlan'),300);
 assert.equal(a.value('currentPeriod().foodAllocated'),200);
});

test('backups reject an invalid housing visibility flag',()=>{
 const a=app();a.run("const bad=cloneState(state);bad.periods['2026-10'].housingHidden='false';");
 assert.throws(()=>a.run('migrateBackupState(bad)'));
});

test('nutrition planning modal saves meals and shopping without changing financial data',async()=>{
 const a=app();a.run(`normalizeState();const data=nutritionData(),r=data.recipes.find(r=>r.libraryKey==='d9');nutritionSelectedWeek='2026-12-07';const finance=JSON.stringify({periods:state.periods,account:state.account,savings:state.savings});globalThis.document={querySelector:()=>({insertAdjacentHTML(){}})};nutritionPlanEditor(r.id);`);
 await a.run("modal.submit({day:'0',meal:'dinner',servings:2,replace:false})");
 assert.equal(a.value("nutritionData().weeks['2026-12-07'].days[0].dinner.servings"),2);assert.equal(a.value('nutritionView'),'shopping');
 assert.equal(a.value('JSON.stringify({periods:state.periods,account:state.account,savings:state.savings})'),a.value('finance'));
 assert.equal(a.value("migrateBackupState(cloneState(saved.at(-1))).life.nutrition.weeks['2026-12-07'].days[0].dinner.servings"),2);
 const count=a.value('saved.length');await a.run("modal.submit({day:'0',meal:'dinner',servings:3,replace:false})");assert.equal(a.value('saved.length'),count);assert.match(a.value('messages.at(-1)'),/Разреши замену/);
});
test('nutrition preferences modal restores a hidden recipe and persists likes through backups',async()=>{
 const a=app();a.run(`normalizeState();const data=nutritionData(),r=data.recipes[0];nutritionSetPreference(data,r.id,'hidden');nutritionPreferencesEditor();`);
 await a.run("modal.submit({taste0:'liked'})");assert.equal(a.value('nutritionRecipePreference(nutritionData(),r)'),'liked');
 assert.equal(a.value('migrateBackupState(cloneState(saved.at(-1))).life.nutrition.recipePreferences[r.id]'),'liked');
});
test('substitution modal requires a cooking review and saves a separate variant',async()=>{
 const a=app();a.run(`normalizeState();const data=nutritionData(),r=data.recipes.find(r=>r.libraryKey==='d9'),before=cloneState(r),count=data.recipes.length;globalThis.nodes={};globalThis.document={querySelector:s=>nodes[s]??=( {insertAdjacentHTML(){},value:'',innerHTML:'',textContent:''})};formValues=()=>({ingredient:'1',product:'starter-product-cheese',quantity:50});nutritionSubstitutionEditor(r.id);`);
 await a.run("modal.submit({ingredient:'1',product:'starter-product-cheese',quantity:50,minutes:25,activeMinutes:15,instructions:'Сварить макароны и приготовить грибы с сырным соусом.',checked:false})");assert.equal(a.value('data.recipes.length'),a.value('count'));
 await a.run("modal.submit({ingredient:'1',product:'starter-product-cheese',quantity:50,minutes:25,activeMinutes:15,instructions:'Сварить макароны и приготовить грибы с сырным соусом.',checked:true})");
 assert.equal(a.value('data.recipes.length'),a.value('count')+1);assert.deepEqual(a.value('r'),a.value('before'));assert.equal(a.value('data.recipes.at(-1).libraryKey==null'),true);
 assert.equal(a.value('modal.title'),'Запланировать блюдо');assert.equal(a.value('data.recipes.at(-1).ingredients.find(i=>i.productId==="starter-product-cheese").quantity'),70);
});
test('shared prep modal plans three meals and keeps base preparation separate from finished dishes',async()=>{
 const a=app();a.run(`normalizeState();const data=nutritionData();nutritionSelectedWeek='2026-12-07';globalThis.nodes={};globalThis.document={querySelector:s=>nodes[s]??=({insertAdjacentHTML(){},innerHTML:'',textContent:''})};formValues=()=>Object.fromEntries(modal.fields.map(f=>[f.name,f.value]));nutritionPrepPlanEditor('mushrooms');`);
 await a.run("modal.submit({day:'0',servings:2,dish0:true,dish1:true,dish2:true,replace:false})");
 assert.equal(a.value('nutritionView'),'prep');assert.equal(a.value("nutritionSharedPrep(data,data.weeks['2026-12-07'])[0].quantity"),900);
 assert.deepEqual(a.value("data.weeks['2026-12-07'].prepared"),[]);
 assert.equal(a.value('validateNutrition(migrateBackupState(cloneState(saved.at(-1))).life.nutrition)'),true);
});

test('grocery settings and local offers persist without changing financial envelopes',async()=>{
 const a=app();const financial=a.value('state.periods');
 a.run(`groceryRefresh=async()=>{};grocerySettingsEditor();`);
 await a.run(`modal.submit({store:'compare',address:'Тестовый адрес',greenCard:true})`);
 assert.equal(a.value('nutritionData().grocery.store'),'compare');assert.deepEqual(a.value('state.periods'),financial);
 a.run(`state=cloneState(saved.at(-1));`);assert.equal(a.value('nutritionData().grocery.address'),'Тестовый адрес');
});
test('grocery refresh keeps existing offers on network failure and applies valid feed atomically',async()=>{
 const a=app();const prices=fs.readFileSync(new URL('../grocery-prices.json',import.meta.url),'utf8');
 a.run(`globalThis.fetch=async()=>({ok:true,json:async()=>(${prices})});`);
 await a.run('groceryRefresh()');const before=a.value('nutritionData().products');assert.ok(before.some(p=>p.marketOffers));
 a.run(`fetch=async()=>{throw new Error('offline');};`);await a.run('groceryRefresh()');assert.deepEqual(a.value('nutritionData().products'),before);
 a.run(`fetch=async()=>({ok:true,json:async()=>({version:1,offers:[{store:'green',byn:-10}]})});`);await a.run('groceryRefresh()');assert.deepEqual(a.value('nutritionData().products'),before);
});
test('manual grocery offer saves separately from personal price and rejects foreign links',async()=>{const a=app();a.run(`globalThis.document={querySelector:()=>({})};const gp=nutritionData().products.find(p=>p.name==='Шампиньоны');globalThis.gpId=gp.id;groceryOfferEditor(gpId);`);const input={store:'edostavka',url:'https://edostavka.by/product/2089423',title:'Шампиньоны 250 г',byn:4.19,quantity:250,purchaseStep:250,checkedAt:'2026-12-05',cardByn:null};await a.run(`modal.submit(${JSON.stringify(input)})`);assert.equal(a.value('nutritionData().products.find(p=>p.id===gpId).marketOffers.edostavka.origin'),'manual');const before=a.value('nutritionData().products');a.run('groceryOfferEditor(gpId)');await a.run(`modal.submit(${JSON.stringify({...input,url:'https://example.com/product/2089423',byn:1})})`);assert.deepEqual(a.value('nutritionData().products'),before);});
test('meal picker shows every recommended recipe before other dishes and explains stock use',()=>{const a=app();const result=a.run(`const gd=nutritionData(),gw=selectedNutritionWeek();gw.pantry[gd.products.find(p=>p.name==='Шампиньоны').id]=500;const gi=nutritionRecommendations(gd,gw,0,'breakfast');nutritionPickerOptionsHtml(gd,gi,null);`);assert.match(result,/Рекомендовано/);assert.match(result,/Есть дома/);assert.match(result,/Другие блюда/);assert.ok(result.indexOf('Рекомендовано')<result.indexOf('Другие блюда'));assert.equal((result.match(/nutrition-recommendation-badge/g)||[]).length,a.value('gi.filter(r=>r.recommended).length'));});
test('receipt reading opens a draft without saving, and cancellation prevents review from opening',async()=>{const a=app();a.run(`globalThis.nodes={};globalThis.document={querySelector:s=>nodes[s]??=({prepend(){},textContent:'',checked:false})};globalThis.reviews=[];receiptReviewModal=(...args)=>reviews.push(args);receiptReadFile=async()=> 'Шампиньоны 250 г x 2';globalThis.testFile={size:30,name:'receipt.txt',type:'text/plain',arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer};`);await a.run('receiptImportFile(testFile)');assert.equal(a.value('reviews.length'),1);assert.equal(a.value('reviews[0][0][0].quantity'),500);assert.equal(a.value('saved.length'),0);a.run(`reviews=[];receiptReadFile=async()=>{receiptImportController.abort();return 'Шампиньоны 250 г';};`);await a.run('receiptImportFile(testFile)');assert.equal(a.value('reviews.length'),0);assert.equal(a.value('saved.length'),0);});
test('receipt review callback requires approval and saves stock without modifying finances',async()=>{const a=app();const financial=a.value('state.periods');a.run(`globalThis.nodes={};globalThis.document={querySelector:s=>nodes[s]??=({prepend(){},checked:false}),createElement:()=>({})};renderNutrition=()=>{};selectedNutritionWeek();globalThis.receiptRows=receiptParse('Шампиньоны 250 г x 2',nutritionData().products);receiptReviewModal(receiptRows,['a'.repeat(64)],nutritionSelectedWeek,'Шампиньоны 250 г x 2');`);await a.run('modal.submit({receiptApproved:false})');assert.equal(a.value('saved.length'),0);await a.run('modal.submit({receiptApproved:true})');assert.equal(a.value('saved.length'),1);assert.equal(a.value('selectedNutritionWeek().pantry[receiptRows[0].productId]'),500);assert.equal(a.value('nutritionView'),'pantry');assert.deepEqual(a.value('state.periods'),financial);});

test('food expenses from the category and global minus share the ledger and can be edited across months',async()=>{
 const a=app();a.run("const p=currentPeriod();p.foodAllocated=300;p.salary=1000;foodExpenseModal();");
 assert.deepEqual(a.value('modal.fields.map(f=>f.name)'),['amount','date']);
 await a.run("modal.submit({amount:20.55,date:'2026-10-15'})");
 a.run("quickExpenseModal('food');");
 assert.deepEqual(a.value('modal.fields.map(f=>f.name)'),['amount','date']);
 await a.run("modal.submit({amount:10,date:'2026-10-16'})");
 assert.equal(a.value("envelopeSummary(currentPeriod(),categoryById('food')).spent"),30.55);
 assert.equal(a.value('state.account.transactions.length'),2);
 const id=a.value('state.account.transactions[0].id');
 a.run(`foodExpenseModal('${id}');`);
 await a.run("modal.submit({amount:25,date:'2026-09-10'})");
 assert.equal(a.value("foodBudget(currentPeriod()).spent"),10);
 assert.equal(a.value("foodBudget(state.periods['2026-09']).spent"),25);
 assert.equal(a.value('state.account.transactions.length'),2);
 a.run(`deleteAccountOperation('${id}');`);
 assert.equal(a.value("foodBudget(state.periods['2026-09']).spent"),0);
 assert.equal(a.value('state.account.transactions.length'),1);
});
test('food monthly view shows old expenses, no weekly editors, and excludes other categories from history',()=>{
 const a=app();a.run(`globalThis.nodes={};document={querySelector:s=>nodes[s]??=({innerHTML:'',textContent:''})};const p=currentPeriod();p.foodAllocated=100;p.foodWeeks[0].spent=80;addFoodExpense(25,'2026-10-15');recordAccountDelta(-50,{categoryId:'sport',date:'2026-10-15'});renderFood();`);
 const html=a.value("nodes['#foodTotal'].innerHTML+nodes['#foodHistory'].innerHTML");
 assert.match(html,/Перерасход/);assert.match(html,/105/);assert.match(html,/data-food-expense/);
 assert.doesNotMatch(html,/data-week-|checkbox|>Неделя|>50 BYN</);
 assert.match(a.value("nodes['#foodHistory'].innerHTML"),/25/);
});
test('food edit validates dates and rolls back state on failed persistence',async()=>{
 const a=app();a.run("addFoodExpense(12,'2026-10-15');globalThis.beforeFoodEdit=cloneState(state);foodExpenseModal(state.account.transactions[0].id);");
 await a.run("modal.submit({amount:20,date:'2026-02-30'})");
 assert.deepEqual(a.value('state'),a.value('beforeFoodEdit'));
 a.run("saveState=async()=>{throw new Error('disk full');};");
 await a.run("modal.submit({amount:20,date:'2026-10-16'})");
 assert.deepEqual(a.value('state'),a.value('beforeFoodEdit'));
});

test('wishlist order persists without moving other sections or changing financial state',()=>{
 const a=app();a.run(`state.purchases=[{id:'a',priority:'wish',completed:false},{id:'other',priority:'required',completed:false},{id:'done',priority:'wish',completed:true},{id:'b',priority:'wish',completed:false},{id:'c',priority:'wish',completed:false}];globalThis.moneyBefore=cloneState({account:state.account,savings:state.savings,safety:state.safety});`);
 assert.equal(a.run("movePurchase('c',-1)"),true);
 assert.deepEqual(a.value('state.purchases.map(p=>p.id)'),['a','other','done','c','b']);
 a.run('state=cloneState(state);');
 assert.equal(a.run("movePurchase('a',-1)"),false);
 assert.equal(a.run("movePurchase('b',1)"),false);
 assert.equal(a.run("movePurchase('done',-1)"),false);
 assert.equal(a.run("movePurchase('missing',1)"),false);
 assert.equal(a.run("movePurchase('a',2)"),false);
 assert.deepEqual(a.value('{account:state.account,savings:state.savings,safety:state.safety}'),a.value('moneyBefore'));
 assert.equal(a.run("deletePurchase('c')"),true);
 assert.deepEqual(a.value('state.purchases.map(p=>p.id)'),['a','other','done','b']);
 assert.deepEqual(a.value('{account:state.account,savings:state.savings,safety:state.safety}'),a.value('moneyBefore'));
});
test('purchase cards show direct deletion and position controls with disabled boundaries',()=>{
 const a=app();a.run(`state.purchases=[{id:'a',name:'Первое',priority:'wish',costUsd:1},{id:'b',name:'Второе',priority:'wish',costUsd:2}];purchaseTab='wish';globalThis.nodes={};document={querySelector:s=>nodes[s]??=({}),querySelectorAll:()=>[]};renderPurchases();`);
 const html=a.value("nodes['#purchaseList'].innerHTML");
 assert.match(html,/data-delete-purchase="a"/);
 assert.match(html,/data-move-purchase="a" data-direction="-1"[^>]+disabled/);
 assert.match(html,/data-move-purchase="b" data-direction="1"[^>]+disabled/);
});

test('carryover auto-prompt appears once per period across focus and reload; explicit reopening remains available',async()=>{
 const a=app();a.run(`state.settings.carryoverStartPeriod='2026-09';document={querySelector:()=>({hidden:true})};globalThis.beforeMoney=cloneState(state.account);`);
 await a.run('maybeAskCarryover()');
 assert.equal(a.value('currentPeriod().carryoverPrompted'),true);
 assert.equal(a.run('currentPeriod().carryoverConfirmed'),undefined);
 a.run('delete globalThis.modal;');
 await a.run('refreshCurrentPeriod()');
 assert.equal(a.run('typeof modal'),'undefined');
 a.run('state=cloneState(saved.at(-1));');
 await a.run('maybeAskCarryover()');
 assert.equal(a.run('typeof modal'),'undefined');
 assert.deepEqual(a.value('state.account'),a.value('beforeMoney'));
 await a.run('maybeAskCarryover({force:true})');
 assert.equal(a.value('modal.title'),'Сколько перенести с прошлого месяца?');
 await a.run('modal.submit({amount:50})');
 await a.run('modal.submit({amount:50})');
 assert.equal(a.value('state.account.transactions.filter(t=>t.type===\'carryover\').length'),1);
 a.run('delete globalThis.modal;');
 a.setNow([2026,10,10,12]);
 await a.run('maybeAskCarryover()');
 assert.equal(a.value('modal.title'),'Сколько перенести с прошлого месяца?');
});
test('carryover waits for another modal before recording its first display',async()=>{
 const a=app();a.run(`state.settings.carryoverStartPeriod='2026-09';document={querySelector:()=>({hidden:false})};`);
 await a.run('maybeAskCarryover()');
 assert.equal(a.run('currentPeriod().carryoverPrompted'),undefined);
 assert.equal(a.run('typeof modal'),'undefined');
 a.run('document.querySelector=()=>({hidden:true});');
 await a.run('Promise.all([maybeAskCarryover(),maybeAskCarryover()])');
 assert.equal(a.value('saved.length'),1);
 assert.equal(a.value('currentPeriod().carryoverPrompted'),true);
});

test('health separates planned purchases, paid checklist entries and direct expenses without double counting',()=>{
 const a=app();a.run(`const p=currentPeriod(),c=categoryById('health');p.categoryBudgets.health={plan:200,spent:0,checkpoints:[]};changeCheckpoint(p,c,null,{id:'planned',title:'Покупка в планах',amount:30,paid:false});changeCheckpoint(p,c,null,{id:'paid',title:'Оплаченная покупка',amount:20,paid:true});setCategorySpent(p,c,35);globalThis.beforeHealth=cloneState(state);`);
 const html=a.run("checkpointList(currentPeriod(),categoryById('health'))");
 const [planned,paid]=html.split('<h3>Оплаченные расходы');
 assert.match(planned,/Покупка в планах/);assert.doesNotMatch(planned,/Оплаченная покупка/);
 assert.match(paid,/Оплаченная покупка/);assert.doesNotMatch(paid,/Покупка в планах/);
 assert.match(planned,/30 BYN/);assert.match(paid,/35 BYN/);assert.match(paid,/15 BYN/);
 assert.equal((paid.match(/Оплаченная покупка<\/button>/g)||[]).length,1);
 assert.deepEqual(a.value('state'),a.value('beforeHealth'));
 a.run(`const row=currentPeriod().categoryBudgets.health.checkpoints.find(r=>r.id==='planned');changeCheckpoint(currentPeriod(),categoryById('health'),row,{...row,paid:true});`);
 assert.equal(a.value("categoryBudget(currentPeriod(),categoryById('health')).spent"),65);
 assert.doesNotMatch(a.run("checkpointList(currentPeriod(),categoryById('health'))").split('<h3>Оплаченные расходы')[0],/Покупка в планах/);
});

test('nutrition opens a six-menu catalogue with real covers and no calendar or day setup',()=>{
 const a=app();a.run("nutritionData().profile.targets.kcal=2000;selectedNutritionWeek();globalThis.catalogBefore=cloneState(state);");const intro=a.run('nutritionPlanningPanel(nutritionData(),selectedNutritionWeek())');assert.equal((intro.match(/data-week-preset=\"/g)||[]).length,6);assert(intro.includes('menu-catalog-cover'));assert.match(intro,/Готовые меню/);assert.match(intro,/Ветчина, сыр и грибы/);assert.match(intro,/Духовка и вкусные соусы/);assert.doesNotMatch(intro,/data-planning-mode|data-planning-settings|Начать с|Понедельник|Вторник|week-preset-day|data-day=/);assert.deepEqual(a.value('state'),a.value('catalogBefore'));
 a.run("nutritionPresetPreview={...nutritionBuildWeekPreset(nutritionData(),nutritionSelectedWeek,'favorites'),weekKey:nutritionSelectedWeek};");const panel=a.run('nutritionPlanningPanel(nutritionData(),selectedNutritionWeek())');assert.match(panel,/Завтраки/);assert.match(panel,/Обеды/);assert.match(panel,/Ужины/);assert.match(panel,/Порции на весь набор/);assert.match(panel,/Выбрать это меню/);assert.match(panel,/Что докупить/);assert.doesNotMatch(panel,/Понедельник|Вторник|Среда|Четверг|Пятница|Суббота|Воскресенье|week-preset-day|data-day=|<select/);assert.deepEqual(a.value('state'),a.value('catalogBefore'));
});

test('legacy week view routes to catalogue and selected menu remains an aggregate collection',()=>{
 const a=app();a.run("nutritionData().profile.targets.kcal=2000;selectedNutritionWeek();globalThis.nodes=new Map();document={querySelector:s=>{if(!nodes.has(s))nodes.set(s,{innerHTML:'',insertAdjacentHTML(_,html){this.innerHTML+=html;}});return nodes.get(s);}};nutritionView='week';renderNutrition();");assert.equal(a.value('nutritionView'),'catalog');const shell=a.value("nodes.get('#lifeContent').innerHTML");assert.doesNotMatch(shell,/nutrition-week-switch|data-nutrition-shift|data-nutrition-pick|data-nutrition-find|Кулинарная книга/);assert.equal((a.value("nodes.get('#nutritionPanel').innerHTML").match(/data-week-preset=\"/g)||[]).length,6);
 a.run("nutritionData().profile.targets.kcal=2000;nutritionApplyWeekPreset(nutritionData(),nutritionSelectedWeek,'batch');nutritionPresetPreview=nutritionSavedMenuPreview(nutritionData(),selectedNutritionWeek());renderNutrition();");const active=a.value("nodes.get('#nutritionPanel').innerHTML");assert.match(active,/Моё меню/);assert.match(active,/Список покупок/);assert.doesNotMatch(active,/data-week-preset-apply|Понедельник|Вторник|data-day=/);
});

test('one click applies all seven days of a preset and reloads without changing finances or pantry',async()=>{
 const a=app();a.run(`const data=nutritionData(),week=selectedNutritionWeek();data.profile.targets.kcal=2000;week.pantry[data.products[0].id]=123;globalThis.weeklyBefore=cloneState(state);nutritionPresetPreview={...nutritionBuildWeekPreset(data,nutritionSelectedWeek,'simple'),weekKey:nutritionSelectedWeek,stamp:nutritionPresetStamp(data,week)};`);assert.equal(await a.run("nutritionUseWeekPreset('simple')"),true);a.run('state=cloneState(saved.at(-1));');assert.equal(a.value('selectedNutritionWeek().days.filter(d=>d.breakfast&&d.lunch&&d.dinner).length'),7);assert.equal(a.value('selectedNutritionWeek().planning.presetId'),'simple');assert.deepEqual(a.value('state.periods'),a.value('weeklyBefore.periods'));assert.deepEqual(a.value('selectedNutritionWeek().pantry'),a.value('weeklyBefore.life.nutrition.weeks[nutritionSelectedWeek].pantry'));assert.deepEqual(a.value('nutritionData().profile'),a.value('weeklyBefore.life.nutrition.profile'));
});
test('a failed preset save restores the complete previous menu and all other data',async()=>{
 const a=app();a.run(`const data=nutritionData(),week=selectedNutritionWeek();data.profile.targets.kcal=2000;week.days[0].breakfast={recipeId:data.recipes.find(r=>r.meal==='breakfast').id,servings:1};globalThis.presetBeforeFail=cloneState(state);nutritionPresetPreview={...nutritionBuildWeekPreset(data,nutritionSelectedWeek,'favorites'),weekKey:nutritionSelectedWeek,stamp:nutritionPresetStamp(data,week)};saveState=async()=>{throw new Error('disk full');};`);assert.equal(await a.run("nutritionUseWeekPreset('favorites')"),false);assert.deepEqual(a.value('state'),a.value('presetBeforeFail'));
});
test('a chosen menu remains selected after a calendar week boundary and a reload',async()=>{
 const a=app([2026,11,12,12]);a.run(`const data=nutritionData(),week=selectedNutritionWeek();data.profile.targets.kcal=2000;globalThis.menuKey=nutritionSelectedWeek;nutritionPresetPreview={...nutritionBuildWeekPreset(data,nutritionSelectedWeek,'favorites'),weekKey:nutritionSelectedWeek,stamp:nutritionPresetStamp(data,week)};`);assert.equal(await a.run("nutritionUseWeekPreset('favorites')"),true);a.setNow([2026,11,21,12]);a.run('state=cloneState(saved.at(-1));nutritionSelectedWeek=nutritionWeekKey();nutritionMenuDataRef=null;nutritionPresetPreview=null;nutritionData();');assert.equal(a.value('nutritionSelectedWeek'),a.value('menuKey'));assert.equal(a.value('nutritionEntries(selectedNutritionWeek()).length'),21);assert.equal(a.value('nutritionData().activeMenuKey'),a.value('menuKey'));
});
test('changing saved targets after preview refreshes it without silently applying a different menu',async()=>{
 const a=app();a.run(`const data=nutritionData(),week=selectedNutritionWeek();data.profile.targets.kcal=2000;nutritionPresetPreview={...nutritionBuildWeekPreset(data,nutritionSelectedWeek,'simple'),weekKey:nutritionSelectedWeek,stamp:nutritionPresetStamp(data,week)};data.profile.targets.kcal=1800;globalThis.staleBefore=cloneState(state);nutritionOpenWeekPreset=id=>{globalThis.refreshedPreset=id;};`);assert.equal(await a.run("nutritionUseWeekPreset('simple')"),false);assert.equal(a.value('refreshedPreset'),'simple');assert.deepEqual(a.value('state'),a.value('staleBefore'));
});

test('bookmark toggle persists a saved recipe without changing the chosen meals',async()=>{
 const a=app();a.run(`const bd=nutritionData(),br=bd.recipes[0],bw=selectedNutritionWeek();bw.days[0].breakfast={recipeId:br.id,servings:1};globalThis.menuBeforeBookmark=cloneState(bw.days);nutritionFeedbackToggle(bd,br,'liked');`);
 await a.run('commit()');a.run('state=cloneState(saved.at(-1));');
 assert.equal(a.value('nutritionData().recipePreferences[br.id]'),'liked');
 assert.deepEqual(a.value('selectedNutritionWeek().days'),a.value('menuBeforeBookmark'));
 a.run(`nutritionFeedbackToggle(nutritionData(),nutritionData().recipes.find(r=>r.id===br.id),'liked');`);
 assert.equal(a.run('nutritionData().recipePreferences[br.id]'),undefined);
});
test('compact meal keeps full name accessible while detail view includes scaled quantities and preparation',()=>{
 const a=app();a.run(`globalThis.detailData=nutritionData();globalThis.detailRecipe=detailData.recipes.find(r=>r.ingredients.length>0);`);
 const compact=a.run(`nutritionMealRow(detailData,{recipeId:detailRecipe.id,servings:2},0,'breakfast')`);
 assert.match(compact,/title="/);assert.doesNotMatch(compact,/nutrition-card-description|nutrition-card-macros/);
 const detail=a.run('nutritionRecipeDetailsHtml(detailData,detailRecipe,2)');
 assert.ok(detail.includes(a.value('detailRecipe.instructions')));assert.match(detail,/2 порц/);assert.match(detail,/<li>/);assert.match(detail,/ккал/);
});

test('recipe feedback renders bookmark state before and after saving a bookmark',()=>{
 const a=app();a.run('globalThis.feedbackRecipe=nutritionData().recipes[0];');
 assert.match(a.run('nutritionFeedbackButtons(feedbackRecipe)'),/В закладки/);
 a.run("nutritionFeedbackToggle(nutritionData(),feedbackRecipe,'liked');");
 assert.match(a.run('nutritionFeedbackButtons(feedbackRecipe)'),/data-nutrition-feedback="liked"[^>]+aria-pressed="true"/);
});
test('focus refresh in the same period does not replace the controls being clicked',async()=>{
 const a=app();a.run(`observedCurrentPeriodKey=currentPeriod().key;globalThis.focusRenders=0;renderAll=()=>focusRenders++;syncAllAutoClosedWeeks=()=>false;maybeAskCarryover=async()=>{};`);
 await a.run('refreshCurrentPeriod()');assert.equal(a.value('focusRenders'),0);
});

test('garden companion treats fully allocated money as healthy and flags only a shortfall',()=>{
 const a=app();
 assert.equal(a.value('gardenCompanionState(0,true).mood'),'happy');
 assert.equal(a.value('gardenCompanionState(20,true).mood'),'happy');
 assert.equal(a.value('gardenCompanionState(-0.01,true).mood'),'sleepy');
 assert.match(a.value('gardenCompanionState(0,false).tag'),/осваивается/);
});

test('home menu preview keeps current meals, falls forward to a planned week, and never creates weeks',()=>{
 const a=app([2026,11,5,12]);
 a.run(`globalThis.previewData=createNutrition();previewData.recipes=[{id:'pancake'},{id:'pasta'}];previewData.weeks['2026-12-07']=createNutritionWeek();previewData.weeks['2026-12-07'].days[0].breakfast={recipeId:'pancake',servings:1};globalThis.previewBefore=cloneState(previewData);`);
 assert.equal(a.value("gardenNutritionPreview(previewData,'2026-12-05').key"),'2026-12-07');
 assert.equal(a.value("gardenNutritionPreview(previewData,'2026-12-05').count"),1);
 assert.deepEqual(a.value('previewData'),a.value('previewBefore'));
 a.run(`previewData.weeks['2026-11-30']=createNutritionWeek();previewData.weeks['2026-11-30'].days[5].lunch={recipeId:'pasta',servings:1};`);
 assert.equal(a.value("gardenNutritionPreview(previewData,'2026-12-05').key"),'2026-11-30');
 assert.equal(a.value("gardenNutritionPreview(previewData,'2026-12-05').recipes[0].id"),'pasta');
 assert.equal(a.value("gardenNutritionPreview(createNutrition(),'2026-12-05').count"),0);
});

test('garden navigation keeps settings return context and opens existing nutrition even if its old wheel was hidden',()=>{
 const a=app();a.run(`globalThis.visited=[];setScreen=id=>{activeScreen=id;visited.push(id);};activeScreen='dashboard';openOverlay('settings');closeOverlay();`);
 assert.deepEqual(a.value('visited'),['settings','dashboard']);
 a.run(`state.settings.hiddenAppSections=['nutrition'];openGardenSection('nutrition');`);
 assert.equal(a.value('lifeSection'),'nutrition');assert.equal(a.value('activeScreen'),'life');
 a.run(`openOverlay('settings');closeOverlay();`);assert.equal(a.value('activeScreen'),'life');assert.equal(a.value('lifeSection'),'nutrition');
 assert.equal(a.value('gardenMainSection()'),'nutrition');
 a.run(`openGardenSection('dashboard');`);assert.equal(a.value('activeScreen'),'dashboard');
});

test('light diary dashboard uses actual money, keeps other records intact and assigns no daily tasks',()=>{
 const a=app([2026,11,5,12]);a.run(`nutritionData();lifeData();reconcileSpendable(currentPeriod(),700);globalThis.gardenRecipe=nutritionData().recipes[0];nutritionData().weeks['2026-12-07']=createNutritionWeek();nutritionData().weeks['2026-12-07'].days[0].breakfast={recipeId:gardenRecipe.id,servings:1};nutritionData().profile.targets.kcal=1600;lifeData().activities.push({id:'walk',date:'2026-12-05',kind:'steps',title:'Шаги'});globalThis.gardenBefore=cloneState(state);globalThis.nodes=new Map();document={body:{classList:{add(){}}},querySelector:selector=>{if(!nodes.has(selector))nodes.set(selector,{dataset:{},innerHTML:'',hidden:false});return nodes.get(selector);}};activeScreen='dashboard';renderGardenShell();`);
 const html=a.value("nodes.get('#gardenHome').innerHTML");assert.doesNotMatch(html,/data-garden-pig|fg-hero|data-personal|Меню пока не заполнено|Разобрать планы|Отметить активность/);assert.match(html,/700 BYN/);assert.match(html,/Потрачено за период/);assert.match(html,/Осталось в планах/);assert.match(html,/В копилке/);assert.match(html,/data-expense-picker/);assert.match(html,/data-diary-income/);assert.doesNotMatch(html,/1.?240/);
 assert.equal((a.value("nodes.get('#primaryNav').innerHTML").match(/data-garden-open=/g)||[]).length,5);
 assert.match(a.value("nodes.get('#primaryNav').innerHTML"),/data-garden-open="personal".*Моё/);
 assert.deepEqual(a.value('state'),a.value('gardenBefore'));
});

test('diary finance summary matches budget math and keeps savings separate from expenses',()=>{
 const a=app([2026,11,11,12]);a.run(`const p=currentPeriod();p.salary=2000;p.categoryBudgets.everyday={plan:300,spent:50};p.mandatory.housingPlan=500;p.mandatory.housingSpent=100;p.mandatory.sections=['payment'];p.mandatory.savingsPlanByn=300;state.payments=[{id:'p',title:'Рассрочка',periodKey:p.key,planned:200,paid:50}];state.savings=[{id:'s',type:'deposit',currency:'byn',amountByn:100,accountAmountByn:100,date:todayISO(),periodKey:p.key}];globalThis.summaryBefore=cloneState(state);`);
 const summary=a.value('diaryDashboardSummary()');assert.equal(summary.free,'700 BYN');assert.equal(summary.spent,'200 BYN');assert.equal(summary.remaining,'1 000 BYN');assert.equal(summary.savings,'100 BYN');assert.equal(summary.next.amount,'150 BYN');assert.equal(summary.next.title,'Рассрочка');assert.deepEqual(a.value('state'),a.value('summaryBefore'));
});
test('new home income is recorded once, survives reload and can be reversed independently',async()=>{
 const a=app([2026,11,11,12]);a.run(`currentPeriod().salary=1000;currentPeriod().categoryBudgets.everyday.plan=300;diaryIncomeModal();`);
 await a.run(`modal.submit({amount:100.25,date:'2026-12-11',note:'Подработка'})`);assert.equal(a.value('freeAfterPlans(currentPeriod())'),800.25);assert.equal(a.value('state.account.transactions.length'),1);a.run('state=cloneState(saved.at(-1));');assert.equal(a.value('currentPeriod().extraIncome'),100.25);a.run('deleteAccountOperation(state.account.transactions[0].id)');assert.equal(a.value('freeAfterPlans(currentPeriod())'),700);assert.equal(a.value('currentPeriod().salary'),1000);
});
test('failed new home income save restores all user data',async()=>{
 const a=app([2026,11,11,12]);a.run(`currentPeriod().salary=1000;globalThis.incomeBefore=cloneState(state);saveState=async()=>{throw new Error('disk full');};diaryIncomeModal();`);await assert.rejects(a.run(`modal.submit({amount:100,date:'2026-12-11',note:''})`));assert.deepEqual(a.value('state'),a.value('incomeBefore'));
});
test('personal collections and old calendar records roundtrip in the full backup',()=>{
 const a=app([2026,11,11,12]);a.run(`state.life={plans:[{id:'legacy',title:'Прежний план',done:true}],personal:newPersonal()};state.life.personal.plans.push({id:'new',title:'Мой навык',done:false,steps:[{id:'s',title:'Первый шаг',done:false}]});globalThis.personalBefore=cloneState(state);globalThis.personalRestored=migrateBackupState(JSON.parse(JSON.stringify(state)));`);assert.equal(a.value('validLifeData(personalRestored.life)'),true);assert.deepEqual(a.value('personalRestored.life'),a.value('personalBefore.life'));assert.deepEqual(a.value('personalRestored.periods'),a.value('personalBefore.periods'));
});

function repeatWeekFixture(a){
 a.run(`nutritionSelectedWeek='2026-12-07';globalThis.copyData=nutritionData();globalThis.copyProduct=copyData.products[0].id;globalThis.copyRecipe=copyData.recipes[0].id;copyData.weeks['2026-11-30']=createNutritionWeek();copyData.weeks['2026-11-30'].days[0].breakfast={recipeId:copyRecipe,servings:2};copyData.weeks['2026-12-07']=createNutritionWeek();copyData.weeks['2026-12-07'].pantry[copyProduct]=500;copyData.weeks['2026-12-07'].bought=[copyProduct];copyData.weeks['2026-12-07'].prepared=[copyRecipe];copyData.weeks['2026-12-07'].preparedBases=['mushrooms'];copyData.weeks['2026-12-07'].planning={mode:'wishes',wishes:'сыр',startDay:0,days:7,activeMinutes:25,avoidedProducts:[]};copyData.receiptImports=[{fingerprints:['a'.repeat(64)],weekKey:'2026-12-07',date:'2026-12-07',count:1}];globalThis.copyBefore=cloneState(state);globalThis.prompts=[];confirm=text=>{prompts.push(text);return true;};`);
}

test('repeat week button copies only meals and preserves destination stock, marks, planning, receipts and finances',async()=>{
 const a=app();repeatWeekFixture(a);
 a.run(`globalThis.handlers={};document={addEventListener:(type,fn)=>handlers[type]=fn};bindNutrition();globalThis.copyTarget={dataset:{},hasAttribute:name=>name==='data-nutrition-copy'};`);
 await a.run('handlers.click({target:{closest:()=>copyTarget}})');
 assert.deepEqual(a.value("copyData.weeks['2026-12-07'].days"),a.value("copyData.weeks['2026-11-30'].days"));
 for(const field of ['pantry','bought','prepared','preparedBases','planning'])assert.deepEqual(a.value(`copyData.weeks['2026-12-07'].${field}`),a.value(`copyBefore.life.nutrition.weeks['2026-12-07'].${field}`));
 assert.deepEqual(a.value("copyData.weeks['2026-11-30']"),a.value("copyBefore.life.nutrition.weeks['2026-11-30']"));
 assert.equal(a.run("copyData.weeks['2026-12-07'].days===copyData.weeks['2026-11-30'].days"),false);
 assert.equal(a.run("copyData.weeks['2026-12-07'].days[0].breakfast===copyData.weeks['2026-11-30'].days[0].breakfast"),false);
 assert.deepEqual(a.value('copyData.receiptImports'),a.value('copyBefore.life.nutrition.receiptImports'));
 for(const field of ['periods','account','savings'])assert.deepEqual(a.value(`state.${field}`),a.value(`copyBefore.${field}`));
 assert.equal(a.value('prompts.length'),1);assert.match(a.value('prompts[0]'),/сохранятся/);
 assert.equal(a.value('saved.length'),1);assert.deepEqual(a.value("saved[0].life.nutrition.weeks['2026-12-07'].pantry"),a.value("copyBefore.life.nutrition.weeks['2026-12-07'].pantry"));
});

test('repeat week always asks even with an empty destination menu, and cancellation changes nothing',async()=>{
 const a=app();repeatWeekFixture(a);a.run(`confirm=text=>{prompts.push(text);return false;};`);
 assert.equal(await a.run('nutritionRepeatPreviousWeek()'),false);
 assert.equal(a.value('prompts.length'),1);assert.deepEqual(a.value('state'),a.value('copyBefore'));assert.equal(a.value('saved.length'),0);
 a.run(`delete copyData.weeks['2026-12-07'];globalThis.copyBefore=cloneState(state);`);
 assert.equal(await a.run('nutritionRepeatPreviousWeek()'),false);assert.deepEqual(a.value('state'),a.value('copyBefore'));
});

test('an absent or empty previous menu cannot erase the destination week',async()=>{
 const a=app();repeatWeekFixture(a);a.run(`copyData.weeks['2026-12-07'].days[1].lunch={recipeId:copyRecipe,servings:1};copyData.weeks['2026-11-30']=createNutritionWeek();globalThis.copyBefore=cloneState(state);`);
 assert.equal(await a.run('nutritionRepeatPreviousWeek()'),false);assert.deepEqual(a.value('state'),a.value('copyBefore'));
 a.run(`delete copyData.weeks['2026-11-30'];globalThis.copyBefore=cloneState(state);`);
 assert.equal(await a.run('nutritionRepeatPreviousWeek()'),false);assert.deepEqual(a.value('state'),a.value('copyBefore'));assert.equal(a.value('saved.length'),0);assert.equal(a.value('prompts.length'),0);
});

test('repeat week rolls back all changes when saving fails, including a newly created destination',async()=>{
 const a=app();repeatWeekFixture(a);a.run(`saveState=async()=>{throw new Error('disk full');};`);
 assert.equal(await a.run('nutritionRepeatPreviousWeek()'),false);assert.deepEqual(a.value('state'),a.value('copyBefore'));assert.equal(a.value('nutritionCopyingWeek'),false);
 a.run(`delete copyData.weeks['2026-12-07'];globalThis.copyBefore=cloneState(state);`);
 assert.equal(await a.run('nutritionRepeatPreviousWeek()'),false);assert.deepEqual(a.value('state'),a.value('copyBefore'));
});

test('repeat week ignores a second click while the first save is pending',async()=>{
 const a=app();repeatWeekFixture(a);a.run(`saveState=async value=>{await new Promise(resolve=>setTimeout(resolve,10));saved.push(cloneState(value));};globalThis.copyPending=nutritionRepeatPreviousWeek();`);
 assert.equal(await a.run('nutritionRepeatPreviousWeek()'),false);await a.run('copyPending');assert.equal(a.value('saved.length'),1);assert.equal(a.value('prompts.length'),1);assert.equal(a.value('nutritionCopyingWeek'),false);
});

test('Ежедневник opens via the primary navigation, not a financial period',()=>{
 const a=app([2026,11,2,12]);
 a.run(`globalThis.destination='';setScreen=id=>{destination=id;};openGardenSection('monthPlanner');`);
 assert.equal(a.value('destination'),'life');
 assert.equal(a.value('lifeSection'),'monthPlanner');
 assert.equal(a.value('todayISO().slice(0,7)'),'2026-12');
 assert.deepEqual(a.value("plannerCalendar('2028-02').days"),29);
 assert.deepEqual(a.value("plannerCalendar('2026-12').offset"),1);
});

test('planner edits round trip through backup state without changing the existing finance records',async()=>{
 const a=app([2026,11,2,12]);
 a.run(`
   state.payments.push({id:'preserve',periodKey:'2026-12',planned:41,paid:19});
   globalThis.before=cloneState(state);globalThis.handlers={};globalThis.plannerRoot={addEventListener:(type,fn)=>handlers[type]=fn};
   document={querySelector:()=>plannerRoot};lifeSection='monthPlanner';plannerMonth='2026-12';bindMonthPlanner();
   globalThis.plannerClick=dataset=>handlers.click({target:{closest:()=>({dataset,closest:()=>true,isConnected:false})}});
 `);
 await a.run("plannerClick({mpFocus:''})");
 await a.run("modal.submit({focus:'Главное',step:'Первый шаг'})");
 await a.run("plannerClick({mpDay:'1'})");
 await a.run("modal.submit({event:'Встреча'})");
 await a.run("plannerClick({mpList:'0'})");
 await a.run("modal.submit({title:'Дом'})");
 await a.run("plannerClick({mpAdd:'0'})");
 await a.run("modal.submit({title:'Полить растения'})");
 await a.run("plannerClick({mpName:'0'})");
 await a.run("modal.submit({title:'Чтение'})");
 a.run("plannerRoot.querySelector=()=>({textContent:''});");
 await a.run("handlers.click({target:{closest:()=>({dataset:{mpMark:'1',mpHabit:'0'},closest:()=>true,setAttribute(){}})}})");
 a.run("state=migrateBackupState(JSON.parse(JSON.stringify(saved.at(-1))));");
 assert.equal(a.value("plannerPage('2026-12').focus"),'Главное');
 assert.equal(a.value("plannerPage('2026-12').events[1]"),'Встреча');
 assert.equal(a.value("plannerPage('2026-12').lists[0].items[0].title"),'Полить растения');
 assert.deepEqual(a.value("plannerPage('2026-12').habits[0].days"),[1]);
 assert.equal(a.value("plannerPage('2027-01').focus"),'');
 assert.deepEqual(a.value('state.payments'),a.value('before.payments'));
 assert.deepEqual(a.value('state.account'),a.value('before.account'));
});

test('planning UI uses one forecast before and after confirmation and preserves it on reload',async()=>{
 const a=app();a.run(`const prior=ensurePeriod(state,'2026-09');prior.salary=510;setReserveTarget(prior,510);const p=currentPeriod();p.salary=2400;p.categoryBudgets.everyday.plan=2385.50;setReserveTarget(p,524.50);globalThis.beforeHtml=financialMonthSummaryHtml(p);`);
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),0);
 assert.match(a.value('beforeHtml'),/Прогноз/);assert.doesNotMatch(a.value('beforeHtml'),/negative-number/);
 a.run('saveCarryover(currentPeriod(),510);');await a.run('commit(false);');
 a.run('state=migrateBackupState(saved.at(-1));normalizeState();');
 assert.equal(a.value('freeAfterPlans(currentPeriod())'),0);assert.match(a.run('financialMonthSummaryHtml(currentPeriod())'),/Подтверждено/);
 assert.equal(a.value('state.account.transactions.filter(t=>t.type===\'carryover\').length'),1);
});
test('reserve editor changes the ending total without recording a transfer or erasing legacy history',async()=>{
 const a=app();a.run(`const p=currentPeriod();p.salary=1100;p.mandatory.reserveAllocated=80;globalThis.historyBefore=JSON.stringify(state.account);openMandatoryEditor('reserve');`);
 assert.match(a.value('modal.fields[0].label'),/на конец месяца/);
 await a.run('modal.submit({amount:230});');assert.equal(a.value('currentPeriod().reserveTargetByn'),230);assert.equal(a.value('currentPeriod().mandatory.reserveAllocated'),80);
 assert.equal(a.run('JSON.stringify(state.account)'),a.value('historyBefore'));
 a.run('useReserveModal();');await a.run('modal.submit({amount:70});');assert.equal(a.value('financialMonthForecast(state,currentPeriod().key).reserve'),160);
});
test('savings goal and different monthly contributions survive full backup migration and track the real deposit',async()=>{
 const a=app();a.run('savingsGoalModal();');await a.run("modal.submit({target:3600,currency:'byn',date:'2027-10-12'});");
 a.run("savingsPlanModal('2026-10');");await a.run("modal.submit({amount:210,currency:'byn',budget:''});");
 a.run("savingsPlanModal('2026-11');");await a.run("modal.submit({amount:320,currency:'byn',budget:''});");
 a.run("currentPeriod().salary=1500;savingsModal('deposit');");await a.run("modal.submit({currency:'byn',amount:60,accountByn:0,period:'2026-10',date:'2026-10-15',note:'Fictional deposit'});");
 a.run('state=migrateBackupState(saved.at(-1));normalizeState();');
 assert.equal(a.value("savingsMonthPlan(state,'2026-10').remaining"),150);assert.equal(a.value("savingsMonthPlan(state,'2026-11').plan"),320);assert.equal(a.value('state.savingsPlanning.targetDate'),'2027-10-12');assert.equal(a.value('state.savingsPlanning.targetAmount'),3600);
});
test('USD plan UI requires an explicit exchange budget and does not create actual transactions',async()=>{
 const a=app();a.run("savingsPlanModal('2026-10');");await a.run("modal.submit({amount:90,currency:'usd',budget:''});");assert.equal(a.value('messages.length'),1);assert.equal(a.run('state.savingsPlanning'),undefined);
 await a.run("modal.submit({amount:90,currency:'usd',budget:315});");assert.equal(a.value("savingsMonthPlan(state,'2026-10').remainingByn"),315);assert.equal(a.value('state.savings.length'),0);assert.equal(a.value('state.account.transactions.length'),0);
});
test('year and savings planning render twelve compact rows with no pressure labels and all dynamic markup escaped',()=>{
 const a=app();a.run(`globalThis.nodes=new Map();document={querySelector:s=>{if(!nodes.has(s))nodes.set(s,{innerHTML:''});return nodes.get(s);}};renderFinancialYear();renderSavingsPlanning();`);
 const year=a.value("nodes.get('#financialYear').innerHTML");assert.equal((year.match(/scope="row"/g)||[]).length,12);assert.match(year,/Перенос/);assert.match(year,/Резерв/);assert.match(year,/Накопления/);
 const savings=a.value("nodes.get('#savingsPlanning').innerHTML");assert.equal((savings.match(/data-edit-savings-plan=/g)||[]).length,12);assert.doesNotMatch(year+savings,/не успела|не доделала|ещё нужно|просрочено/i);
});

test('clean nutrition catalogue never assigns a calorie goal or personal food exclusions',()=>{
 const a=app();a.run('const data=nutritionData(),week=selectedNutritionWeek();globalThis.cleanNutrition=cloneState(data.profile);');
 const html=a.run('nutritionPlanningPanel(nutritionData(),selectedNutritionWeek())');assert.equal((html.match(/data-week-preset="/g)||[]).length,6);assert.deepEqual(a.value('nutritionData().profile'),a.value('cleanNutrition'));
 assert.equal(a.value('nutritionData().profile.targets.kcal'),null);assert.equal(a.value('nutritionData().profile.preferences'),'');assert.equal(a.value('nutritionData().profile.allergies'),'');
});
test('budget editor and monthly savings plan edit the same allowance without creating a real transfer',async()=>{
 const a=app();a.run("setSavingsMonthPlan(state,currentPeriod().key,{amount:80,currency:'usd',budgetByn:280});openPeriodEditor();");assert.equal(a.value("modal.fields.find(f=>f.name==='savingsUsd').value"),80);assert.equal(a.value("modal.fields.find(f=>f.name==='savingsByn').value"),280);
 await a.run("modal.submit({salary:0,extra:0,cash:0,housingPlan:0,housingSpent:0,reservePlan:0,savingsUsd:90,savingsByn:315,utilities:0,utilitiesPaid:false,note:''});");
 assert.equal(a.value('savingsMonthPlan(state,currentPeriod().key).plan'),90);assert.equal(a.value('savingsMonthPlan(state,currentPeriod().key).remainingByn'),315);assert.equal(a.value('state.savings.length'),0);assert.equal(a.value('state.account.transactions.length'),0);
});

test('invalid USD allowance in the budget editor leaves all financial state untouched',async()=>{
 const a=app();a.run("setSavingsMonthPlan(state,currentPeriod().key,{amount:80,currency:'usd',budgetByn:280});globalThis.originalBudget=cloneState(state);openPeriodEditor();");
 await assert.rejects(a.run("modal.submit({salary:990,extra:50,cash:0,housingPlan:20,housingSpent:0,reservePlan:5,savingsUsd:90,savingsByn:0,utilities:0,utilitiesPaid:false,note:''});"));
 assert.deepEqual(a.value('state'),a.value('originalBudget'));
});

test('savings planning starts on the selected budget year when planning future months',()=>{
 const a=app();a.run(`selectedPeriodKey='2027-01';globalThis.planningNode={innerHTML:''};document={querySelector:()=>planningNode};renderSavingsPlanning();`);
 assert.match(a.value('planningNode.innerHTML'),/План накоплений: Январь 2027/);assert.doesNotMatch(a.value('planningNode.innerHTML'),/План накоплений: Январь 2026/);
});
