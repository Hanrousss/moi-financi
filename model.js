export const VERSION = 5;
export const MONTHS_RU = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];

export const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const roundMoney = value => {
  const amount = Number(value || 0), magnitude = Math.abs(amount);
  const rounded = Math.round((magnitude + magnitude * Number.EPSILON) * 100) / 100;
  return rounded === 0 ? 0 : amount < 0 ? -rounded : rounded;
};
export function parseMoney(value) {
  const text = String(value ?? '').trim();
  if (!text) return 0;
  if (!/^-?(?:\d+(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(text)) return NaN;
  const amount = roundMoney(Number(text.replace(',', '.')));
  return Number.isSafeInteger(Math.round(amount * 100)) ? amount : NaN;
}
export const toISODate = date => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};
export const parseISODate = value => {
  const [y,m,d] = String(value).split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const formatByn = value => `${Number(value || 0).toLocaleString('ru-RU',{maximumFractionDigits:Number.isInteger(Number(value))?0:2})} BYN`;
export const formatUsd = value => `$${Number(value || 0).toLocaleString('ru-RU',{maximumFractionDigits:Number.isInteger(Number(value))?0:2})}`;

export function periodKeyForDate(date = new Date(), salaryDay = 5) {
  const today=new Date(date.getFullYear(),date.getMonth(),date.getDate());
  const key=toISODate(today).slice(0,7),next=shiftPeriodKey(key,1);
  if(today>=periodStart(next,salaryDay))return next;
  return today<periodStart(key,salaryDay)?shiftPeriodKey(key,-1):key;
}
export function shiftPeriodKey(key, delta) {
  const [y,m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}
export function periodStart(key, salaryDay=5) {
  const [y,m] = key.split('-').map(Number);
  const payday=new Date(y,m-1,salaryDay);
  const weekday=payday.getDay();
  if(weekday===6)payday.setDate(payday.getDate()-1);
  if(weekday===0)payday.setDate(payday.getDate()-2);
  return payday;
}
export function periodEnd(key, salaryDay=5) {
  const end=periodStart(shiftPeriodKey(key,1),salaryDay);
  end.setDate(end.getDate()-1);
  return end;
}
export function periodTitle(key) {
  const [y,m] = key.split('-').map(Number);
  return `${MONTHS_RU[m-1]} ${y}`;
}
export function formatPeriodRange(key, salaryDay=5) {
  const opts = {day:'numeric',month:'long'};
  return `${periodStart(key,salaryDay).toLocaleDateString('ru-RU',opts)} — ${periodEnd(key,salaryDay).toLocaleDateString('ru-RU',opts)}`;
}
function mondayStart(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay() || 7;
  d.setDate(d.getDate() - day + 1);
  return d;
}
function dayAfterISO(value) {
  const d = parseISODate(value);
  d.setDate(d.getDate() + 1);
  return d;
}
function dateOverlapDays(aStart,aEnd,bStart,bEnd) {
  const start = Math.max(aStart.getTime(), bStart.getTime());
  const end = Math.min(aEnd.getTime(), bEnd.getTime());
  return Math.max(0, Math.ceil((end - start) / 86400000));
}
function foodWeekDays(week) {
  return Math.max(1, dateOverlapDays(parseISODate(week.start), dayAfterISO(week.end), parseISODate(week.start), dayAfterISO(week.end)));
}
export function distributeFoodPlan(period,total) {
  const weeks = Array.isArray(period?.foodWeeks) ? period.foodWeeks : [];
  if(!weeks.length)return;
  const amount = Math.max(0,roundMoney(total));
  const totalDays = weeks.reduce((sum,week)=>sum+foodWeekDays(week),0);
  let allocated = 0;
  weeks.forEach((week,index)=>{
    const remaining = roundMoney(amount-allocated);
    const plan = index===weeks.length-1 ? remaining : Math.min(remaining,roundMoney(amount*foodWeekDays(week)/totalDays));
    week.plan=Math.max(0,plan);
    allocated=roundMoney(allocated+week.plan);
  });
  period.foodPlanLayoutVersion=1;
}
export function rebalanceFoodPlan(period,now=new Date()){
  if(!period.foodAllocationEntered&&Number(period.foodAllocated||0)===0)return;
  const today=toISODate(now),weeks=period.foodWeeks||[];
  const cents=value=>Math.round(Number(value||0)*100);
  const automatic=[];let reserved=0;
  for(const [index,week] of weeks.entries()){
    const spent=cents(week.spent);
    if(week.closed||week.end<today){week.plan=spent/100;reserved+=spent;}
    else if(week.planPinned){reserved+=Math.max(spent,cents(week.plan));}
    else{
      week.plan=spent/100;reserved+=spent;
      const from=week.start>today?week.start:today;
      const days=Math.max(1,dateOverlapDays(parseISODate(from),dayAfterISO(week.end),parseISODate(from),dayAfterISO(week.end)));
      automatic.push({week,index,days});
    }
  }
  const amount=Math.max(0,cents(period.foodAllocated)-reserved),days=automatic.reduce((sum,x)=>sum+x.days,0);
  let assigned=0;
  const shares=automatic.map(x=>{const exact=amount*x.days/days,whole=Math.floor(exact);assigned+=whole;return {...x,whole,fraction:exact-whole};});
  const ranked=[...shares].sort((a,b)=>b.fraction-a.fraction||a.index-b.index);
  if(ranked.length)for(let i=0;i<amount-assigned;i++)ranked[i%ranked.length].whole++;
  for(const share of shares)share.week.plan=roundMoney(Number(share.week.spent||0)+share.whole/100);
  period.foodPlanLayoutVersion=1;
}
export function makeFoodWeeks(key, plans=[], salaryDay=5) {
  const periodFrom = periodStart(key,salaryDay);
  const periodTo = periodEnd(key,salaryDay);
  const weeks = [];
  for(let from = mondayStart(periodFrom), index = 0; from <= periodTo; index++){
    const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 6);
    const clippedFrom = from < periodFrom ? periodFrom : from;
    const clippedTo = to > periodTo ? periodTo : to;
    weeks.push({id:`${key}-w${index+1}`,index:index+1,start:toISODate(clippedFrom),end:toISODate(clippedTo),partial:clippedFrom.getTime()!==from.getTime()||clippedTo.getTime()!==to.getTime(),plan:Number(plans[index]||0),spent:0,closed:false});
    from = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7);
  }
  return weeks;
}
export function currentWeekIndex(key,date=new Date(),salaryDay=5) {
  const weeks = makeFoodWeeks(key,[],salaryDay);
  const current = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const index = weeks.findIndex(week => current >= parseISODate(week.start) && current < dayAfterISO(week.end));
  return index >= 0 ? index : current < parseISODate(weeks[0]?.start) ? 0 : Math.max(0,weeks.length-1);
}
export function daysToNextSalary(date=new Date(),salaryDay=5) {
  const today=new Date(date.getFullYear(),date.getMonth(),date.getDate());
  const key=periodKeyForDate(today,salaryDay),start=periodStart(key,salaryDay);
  if(today.getTime()===start.getTime())return 0;
  const next=periodStart(shiftPeriodKey(key,1),salaryDay);
  return Math.max(0,Math.round((Date.UTC(next.getFullYear(),next.getMonth(),next.getDate())-Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()))/86400000));
}

const category = (id,name,icon,color,kind='monthly',order=0)=>({id,name,icon,color,kind,order,visible:true});
export const DEFAULT_CATEGORIES = [
  category('food','Еда','utensils','#dfece1','food',0),
  category('everyday','Остальные повседневные расходы','wallet','#e5edf8','monthly',1),
  category('sport','Спорт','dumbbell','#f4e8dc','monthly',2),
  category('pet','Питомец','paw','#ebe5f5','pet',3),
  category('beauty','Косметика / уход','sparkles','#f2e6e6','monthly',4),
  category('health','Здоровье / аптека','heart','#e9efe2','monthly',5),
  category('clothing','Одежда / обувь','shirt','#f2edda','monthly',6),
  category('gifts','Подарки','gift','#e4edf0','gift',7),
  category('leisure','Отдых / развлечения','ticket','#eee7f4','monthly',8),
  category('home','Уют дома','home','#f5e9dc','monthly',9),
  category('hobby','Хобби','palette','#e5eef0','monthly',10),
  category('unexpected','Непредвиденное','shield','#f1e7e4','monthly',11)
];

function blankBudgets() {
  return Object.fromEntries(DEFAULT_CATEGORIES.filter(c=>c.kind!=='food').map(c=>[c.id,{plan:0,spent:0}]));
}
export function createPeriod(key) {
  const categoryBudgets = blankBudgets();
  return {
    key,
    salary: 0,
    extraIncome: 0,
    cashNow: 0,
    mandatory: {
      housingPlan: 0,
      housingSpent: 0,
      reservePlan: 0,
      reserveAllocated: 0,
      savingsPlanUsd: 0,
      savingsPlanByn: 0,
      sections: [],
      categoryIds: ['food']
    },
    categoryBudgets,
    foodWeeks: makeFoodWeeks(key,[0,0,0,0]),
    passThroughs: [],
    note: ''
  };
}

const payment=(periodKey,planned)=>({id:`payment-${periodKey}`,periodKey,title:'',planned,paid:0,note:''});
export function seedState(now=new Date()) {
  const current=periodKeyForDate(now,5), periods={};
  for(let i=-2;i<=24;i++){
    const key=shiftPeriodKey(current,i);
    periods[key]=createPeriod(key);
  }
  return {
    version: VERSION,
    settings: {
      profileName: 'Пользователь',
      salaryDay: 5,
      usdRate: 1,
      debtInitial: 0,
      navLabels: true,
      navItems: ['home','month','savings','pet','purchases'],
      navIcons: {},
      sectionLabels: {},
      mandatoryLabels: {}
    },
    categories: structuredClone(DEFAULT_CATEGORIES),
    periods,
    payments: [],
    savings: [],
    purchases: [],
    account: {balanceByn:0,transactions:[],migratedAt:toISODate(now),monthlyBalancesVersion:1},
    pet: {balanceByn:0,avatarImage:'',transactions:[],needs:[]},
    safety: {amountUsd:0,goalUsd:0,icon:'shield',iconImage:'',transactions:[]},
    gifts: {balanceByn:0,transactions:[],plans:[],recipients:['Близким','Семье','Другому']}
  };
}

function alignFoodWeeks(period,salaryDay=5) {
  const expected = makeFoodWeeks(period.key,[],salaryDay);
  const current = Array.isArray(period.foodWeeks) ? period.foodWeeks : [];
  const aligned = current.length === expected.length && current.every((week,index)=>week.start===expected[index].start&&week.end===expected[index].end);
  let changed = false;
  if(aligned){
    current.forEach((week,index)=>{if(week.partial!==expected[index].partial){week.partial=expected[index].partial;changed=true;}});
  }else{
    const migrated = expected.map(week=>({...week}));
    for(const oldWeek of current){
      const oldStart = parseISODate(oldWeek.start);
      const oldEnd = dayAfterISO(oldWeek.end);
      let bestIndex = 0, bestOverlap = -1;
      migrated.forEach((week,index)=>{
        const overlap = dateOverlapDays(oldStart,oldEnd,parseISODate(week.start),dayAfterISO(week.end));
        if(overlap>bestOverlap){bestOverlap=overlap;bestIndex=index;}
      });
      migrated[bestIndex].plan = roundMoney(Number(migrated[bestIndex].plan||0) + Number(oldWeek.plan||0));
      migrated[bestIndex].spent = roundMoney(Number(migrated[bestIndex].spent||0) + Number(oldWeek.spent||0));
      for(const flag of ['closed','manualClosed','planPinned'])if(oldWeek[flag])migrated[bestIndex][flag]=true;
    }
    period.foodWeeks = migrated;
    changed=true;
  }
  if(period.foodPlanLayoutVersion!==1){
    period.foodPlanLayoutVersion=1;
    changed=true;
  }
  return changed;
}

export function ensurePeriod(state,key) {
  if(!state.periods[key]) state.periods[key]=createPeriod(key,'normal');
  const mandatory=state.periods[key].mandatory;
  mandatory.sections=Array.isArray(mandatory.sections)?mandatory.sections:['payment','reserve'];
  mandatory.categoryIds=Array.isArray(mandatory.categoryIds)?mandatory.categoryIds:['food'];
  if(!mandatory.categoryIds.includes('food'))mandatory.categoryIds.unshift('food');
  mandatory.sections=mandatory.sections.filter((id,index,arr)=>['payment','reserve'].includes(id)&&arr.indexOf(id)===index);
  mandatory.categoryIds=mandatory.categoryIds.filter((id,index,arr)=>state.categories.some(c=>c.id===id)&&arr.indexOf(id)===index);
  alignFoodWeeks(state.periods[key],state.settings?.salaryDay||5);
  for(const c of state.categories) if(c.kind!=='food'&&!state.periods[key].categoryBudgets[c.id]) state.periods[key].categoryBudgets[c.id]={plan:0,spent:0};
  if(state.periods[key].balanceNow!=null&&!state.periods[key].balanceSnapshot) captureBalanceSnapshot(state,state.periods[key]);
  return state.periods[key];
}
export function foodBudget(period){return{plan:roundMoney(period.foodWeeks.reduce((s,w)=>s+Number(w.plan||0),0)),spent:roundMoney(period.foodWeeks.reduce((s,w)=>s+Number(w.spent||0),0))}}
export function categoryBudget(period,category){return category.kind==='food'?foodBudget(period):(period.categoryBudgets[category.id]||{plan:0,spent:0})}
export function periodIncome(period){return roundMoney(Number(period.salary||0)+Number(period.extraIncome||0))}
export function periodPayment(state,key){let item=state.payments.find(p=>p.periodKey===key);if(!item){item=payment(key,0);state.payments.push(item)}return item}
const savingSign=t=>t.type==='deposit'?1:-1;
const savingCurrency=t=>t.currency||'usd';
const savingUsdAmount=t=>savingCurrency(t)==='byn'?0:Number(t.amountUsd||0);
const savingBynAmount=t=>savingCurrency(t)==='byn'?Number(t.amountByn||0):0;
export function savingsBalanceUsd(state){return roundMoney(state.savings.reduce((s,t)=>s+savingSign(t)*savingUsdAmount(t),0))}
const savingAmountByn=(state,t)=>savingBynAmount(t);
export function savingsBalanceByn(state){return roundMoney(state.savings.reduce((s,t)=>s+savingSign(t)*savingAmountByn(state,t),0))}
export function petBalanceByn(state){return Number.isFinite(Number(state.pet?.balanceByn))?roundMoney(state.pet.balanceByn):roundMoney(state.pet.transactions.reduce((s,t)=>s+(t.type==='topup'?1:-1)*Number(t.amountByn||0),0))}
// Keep booked transactions exact. Round each outstanding instalment before adding it.
export function wholePayment(value){
  return Math.ceil(roundMoney(Number(String(value??0).replace(',','.'))));
}
export function paymentDue(item){
  const planned=Number(item.planned||0),paid=Number(item.paid||0);
  // Subtract the actual payment first, so rounding cannot understate the amount due.
  return wholePayment(Math.max(0,planned-paid));
}
export function periodPaymentDue(state,period){
  const allocation=period.envelopeAllocations?.payment;
  if(allocation!=null)return paymentDue({planned:allocation,paid:periodPaymentsPaid(state,period.key)});
  return state.payments.filter(p=>p.periodKey===period.key).reduce((sum,p)=>sum+paymentDue(p),0);
}
export function periodPaymentPlan(state,key){
  return state.payments.filter(p=>p.periodKey===key).reduce((sum,p)=>sum+wholePayment(p.planned),0);
}
export function paymentsPaidTotal(state){return roundMoney(state.payments.reduce((s,p)=>s+Number(p.paid||0),0))}
export function periodPaymentsPaid(state,key){return roundMoney(state.payments.filter(payment=>payment.periodKey===key).reduce((sum,payment)=>sum+Number(payment.paid||0),0))}
export function debtRemaining(state){const initial=Number(state.settings.debtInitial)||state.payments.reduce((sum,p)=>sum+Number(p.planned||0),0);return Math.max(0,roundMoney(initial-paymentsPaidTotal(state)))}
export function plannedCategoryTotal(state,period){return roundMoney(state.categories.reduce((s,c)=>s+categoryBudget(period,c).plan,0))}
export function savingsTransactionPeriodKey(state,transaction){
  if(transaction.periodKey)return transaction.periodKey;
  const linked=(state.account?.transactions||[]).find(t=>t.id===transaction.accountTransactionId||t.linkedId===`savings:${transaction.id}`);
  return accountTransactionPeriodKey(state,linked||transaction);
}
export function periodSavingsDepositedUsd(state,key){return roundMoney(state.savings.filter(t=>t.type==='deposit'&&savingsTransactionPeriodKey(state,t)===key).reduce((s,t)=>s+savingUsdAmount(t),0))}
export function periodSavingsDepositedByn(state,key){return roundMoney(state.savings.filter(t=>t.type==='deposit'&&savingsTransactionPeriodKey(state,t)===key).reduce((s,t)=>s+Number(t.accountAmountByn??savingAmountByn(state,t)),0))}
function captureBalanceSnapshot(state,period){
  period.balanceSnapshot={
    housingSpent:Number(period.mandatory.housingSpent||0),reserveAllocated:Number(period.mandatory.reserveAllocated||0),paymentPaid:periodPaymentsPaid(state,period.key),savingsDepositedUsd:periodSavingsDepositedUsd(state,period.key),savingsDepositedByn:periodSavingsDepositedByn(state,period.key),
    categories:Object.fromEntries(Object.entries(period.categoryBudgets).map(([id,b])=>[id,Number(b.spent||0)])),
    food:period.foodWeeks.map(w=>Number(w.spent||0))
  };
  return period.balanceSnapshot;
}
function balanceSnapshotSpentTotal(snapshot){
  return roundMoney(
    Number(snapshot?.housingSpent||0)+Number(snapshot?.reserveAllocated||0)+Number(snapshot?.paymentPaid||0)+
    Number(snapshot?.savingsDepositedByn??snapshot?.savingsDepositedUsd??0)+
    Object.values(snapshot?.categories||{}).reduce((sum,value)=>sum+Number(value||0),0)+
    (snapshot?.food||[]).reduce((sum,value)=>sum+Number(value||0),0)
  );
}
export function periodSpentTotal(state,period){
  const mandatorySpend=Number(period.mandatory.housingSpent||0)+legacySafetyOutflow(state,period)+periodPaymentsPaid(state,period.key)+periodSavingsDepositedByn(state,period.key);
  // Category removal changes its presentation and future plans, never history.
  const foodIds=new Set(state.categories.filter(c=>c.kind==='food').map(c=>c.id));
  foodIds.add('food');
  const categorySpend=Object.entries(period.categoryBudgets).reduce((sum,[id,budget])=>sum+(foodIds.has(id)?0:Number(budget.spent||0)),0)
    +period.foodWeeks.reduce((sum,week)=>sum+Number(week.spent||0),0);
  return roundMoney(mandatorySpend+categorySpend);
}
// A legacy safety transfer was booked under reserve; it really left the account.
// Ordinary reserve allocations stay physical cash and are never an expense.
function legacySafetyOutflow(state,period){
  return roundMoney((state.account?.transactions||[]).filter(t=>t.categoryId==='mandatory:reserve'&&String(t.linkedId||'').startsWith('safety:')&&accountTransactionPeriodKey(state,t)===period.key).reduce((sum,t)=>sum-Number(t.deltaByn||0),0));
}
function legacyReserveHeld(state,period){
  return Math.max(0,roundMoney(Number(period.mandatory?.reserveAllocated||0)-legacySafetyOutflow(state,period)));
}
export function savingsMonthPlan(state,key){
  const period=state.periods[key],override=state.savingsPlanning?.monthly?.[key];
  const deposits=state.savings.filter(t=>t.type==='deposit'&&!t.exchangeId&&savingsTransactionPeriodKey(state,t)===key);
  const actualUsd=roundMoney(deposits.reduce((sum,t)=>sum+savingUsdAmount(t),0));
  const actualByn=roundMoney(deposits.reduce((sum,t)=>sum+(t.currency==='byn'?Number(t.amountByn||0):0),0));
  const actualCost=roundMoney(deposits.reduce((sum,t)=>sum+Number(t.accountAmountByn??savingAmountByn(state,t)),0));
  const currency=override?.currency||(Number(period?.mandatory?.savingsPlanByn)>0?'byn':Number(period?.mandatory?.savingsPlanUsd)>0?'usd':state.savingsPlanning?.currency||'byn');
  const plan=override?Number(override.amount||0):Number(currency==='usd'?period?.mandatory?.savingsPlanUsd||0:period?.mandatory?.savingsPlanByn||0);
  const actual=currency==='usd'?actualUsd:actualByn;
  const rate=Number(override?.rate??(state.settings.usdRate||0));
  const missingRate=currency==='usd'&&plan>actual&&(override?!(rate>0)&&!(override.budgetByn>0):!(Number(period?.mandatory?.savingsPlanByn)>0));
  const budgetByn=override?(currency==='byn'?plan:override.budgetByn!=null?Number(override.budgetByn):rate>0?roundMoney(plan*rate):0):Number(period?.mandatory?.savingsPlanByn||0);
  // Reaching a currency target releases unused exchange-rate allowance.
  const matchingCost=override?deposits.filter(t=>(t.currency||'usd')===currency).reduce((sum,t)=>sum+Number(t.accountAmountByn??savingAmountByn(state,t)),0):actualCost;
  const remainingByn=override&&actual>=plan?0:Math.max(0,roundMoney(budgetByn-matchingCost));
  return {key,currency,plan,actual,actualByn,actualUsd,actualCost,budgetByn,remainingByn,missingRate,remaining:Math.max(0,roundMoney(plan-actual)),deviation:roundMoney(actual-plan),targetDate:state.savingsPlanning?.targetDate||''};
}
export function setSavingsMonthPlan(state,key,{amount,currency='byn',budgetByn,rate}={}){
  const value=parseMoney(amount);
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)||!Number.isFinite(value)||value<0||!['byn','usd'].includes(currency))throw new Error('Некорректный план накоплений');
  const row={amount:value,currency};
  if(budgetByn!=null){row.budgetByn=parseMoney(budgetByn);if(!Number.isFinite(row.budgetByn)||row.budgetByn<0)throw new Error('Некорректный бюджет обмена');}
  if(rate!=null){row.rate=parseMoney(rate);if(!Number.isFinite(row.rate)||row.rate<=0)throw new Error('Некорректный курс');}
  if(currency==='usd'&&value>0&&!(row.budgetByn>0)&&!(row.rate>0))throw new Error('Для USD нужен бюджет обмена или курс');
  ensurePeriod(state,key);
  state.savingsPlanning??={currency:'byn',targetAmount:0,targetDate:'',monthly:{}};
  state.savingsPlanning.monthly??={};state.savingsPlanning.monthly[key]=row;
  return row;
}
export function setReserveTarget(period,amount){
  const value=parseMoney(amount);if(!Number.isFinite(value)||value<0)throw new Error('Некорректный резерв');
  period.reserveTargetByn=value;
  period.mandatory.reservePlan=value;(period.envelopeAllocations??={}).reserve=value;
}
export function releaseReserve(state,key,amount){
  const row=financialMonthForecast(state,key),value=parseMoney(amount);
  if(!Number.isFinite(value)||value<=0||value>Math.min(row.reserve,Math.max(0,row.availableNow)))throw new Error('Сумма превышает резерв');
  setReserveTarget(ensurePeriod(state,key),roundMoney(row.reserve-value));
}
export function confirmPeriodCarryover(state,period,amount){
  const value=parseMoney(amount);if(!Number.isFinite(value)||value<0)throw new Error('Введи сумму не меньше нуля');
  if(period.carryoverConfirmed)return false;
  // Older backups may contain an unflagged carryover: add only the difference.
  const booked=roundMoney((state.account?.transactions||[]).filter(t=>t.type==='carryover'&&accountTransactionPeriodKey(state,t)===period.key).reduce((sum,t)=>sum+Number(t.deltaByn||0),0));
  addAccountTransaction(state,{deltaByn:roundMoney(value-booked),type:'carryover',date:toISODate(periodStart(period.key,state.settings.salaryDay)),periodKey:period.key,note:'Подтверждённый перенос остатка',affectsBalance:false});
  period.carryoverConfirmed=true;period.carryoverAmountByn=value;
  return true;
}
export function financialForecast(state,throughKey,fromKey=throughKey){
  const keys=Object.keys(state.periods).filter(key=>/^\d{4}-(0[1-9]|1[0-2])$/.test(key)&&key<=throughKey).sort();
  const rows=[];let previous=null;
  const start=keys[0]&&keys[0]<fromKey?keys[0]:fromKey;
  for(let key=start;key<=throughKey;key=shiftPeriodKey(key,1)){
    const period=state.periods[key]||createPeriod(key);
    const carryTransactions=(state.account?.transactions||[]).filter(t=>t.type==='carryover'&&accountTransactionPeriodKey(state,t)===key);
    const booked=roundMoney(carryTransactions.reduce((sum,t)=>sum+Number(t.deltaByn||0),0));
    const confirmed=!!period.carryoverConfirmed||carryTransactions.length>0;
    const carry=confirmed?Number(period.carryoverAmountByn??booked):(previous?.closing??0);
    const raw=accountBalanceAfterSpending(state,period);
    const availableNow=roundMoney(carry+raw-booked);
    const savings=savingsMonthPlan(state,key);
    const remaining=remainingPlannedOutflows(state,period);
    const closing=roundMoney(availableNow-remaining);
    const legacyPlan=Number(period.envelopeAllocations?.reserve??period.mandatory.reservePlan??0);
    const reserve=roundMoney(period.reserveTargetByn!=null?Number(period.reserveTargetByn):legacyPlan>0?legacyPlan:Math.max(previous?.reserve||0,legacyReserveHeld(state,period)));
    const free=roundMoney(closing-reserve);
    const expenses=roundMoney(periodSpentTotal(state,period)-periodSavingsDepositedByn(state,key)+remaining-savings.remainingByn);
    const debtPayment=roundMoney(state.payments.filter(p=>p.periodKey===key).reduce((sum,p)=>sum+Number(p.paid||0)+paymentDue(p),0));
    const adjustments=roundMoney(closing-carry-periodIncome(period)+expenses+savings.actualCost+savings.remainingByn);
    previous={key,carry,adjustments,carryStatus:confirmed?'confirmed':'forecast',income:periodIncome(period),expenses,reserve,free,closing,availableNow,remaining,savingsPlan:savings,deficit:Math.max(0,-free),debtPayment};
    rows.push(previous);
    if(key===throughKey)break;
  }
  return rows;
}
export function financialMonthForecast(state,key){return financialForecast(state,key).at(-1);}
export function financialYearOverview(state,year,{now=new Date()}={}){
  const rows=financialForecast(state,`${year}-12`,`${year}-01`);
  const initial=state.settings.paymentPageTotalByn!=null?Number(state.settings.paymentPageTotalByn):Number(state.settings.debtInitial)||state.payments.reduce((sum,p)=>sum+Number(p.planned||0),0);
  const firstKey=rows[0].key,currentKey=periodKeyForDate(now,state.settings.salaryDay);
  let debt=Math.max(0,roundMoney(initial-state.payments.filter(p=>p.periodKey<firstKey).reduce((sum,p)=>sum+Number(p.paid||0),0)));
  let usd=0,byn=0;
  for(const t of state.savings.filter(t=>savingsTransactionPeriodKey(state,t)<firstKey)){
    usd=roundMoney(usd+savingSign(t)*savingUsdAmount(t));
    if(t.currency==='byn')byn=roundMoney(byn+savingSign(t)*Number(t.amountByn||0));
  }
  for(const row of rows){
    debt=Math.max(0,roundMoney(debt-row.debtPayment));
    for(const t of state.savings.filter(t=>savingsTransactionPeriodKey(state,t)===row.key)){
      usd=roundMoney(usd+savingSign(t)*savingUsdAmount(t));
      if(t.currency==='byn')byn=roundMoney(byn+savingSign(t)*Number(t.amountByn||0));
    }
    const p=row.savingsPlan;
    if(row.key>=currentKey&&!p.missingRate){if(p.currency==='usd')usd=roundMoney(usd+p.remaining);else byn=roundMoney(byn+p.remaining);}
    row.debt=debt;row.savingsByn=byn;row.savingsUsd=usd;
  }
  return rows.filter(row=>row.key.startsWith(`${year}-`));
}

export function plannedFreeBalance(state,period){
  return financialMonthForecast(state,period.key).free;
}
export function accountBalanceAfterSpending(state,period){
  // Income and spending stored in the period already include their ledger entries.
  // Only add operations absent from those totals, such as account reconciliation
  // and returns from envelopes. Never use the shared account as a monthly base.
  const savingsDeposits=new Set(state.savings.filter(t=>t.type==='deposit').map(t=>`savings:${t.id}`));
  const budgetCategories=new Set(['mandatory:housing','mandatory:payment','mandatory:reserve','food',...Object.keys(period.categoryBudgets)]);
  const otherOperations=(state.account?.transactions||[]).reduce((sum,transaction)=>{
    if(accountTransactionPeriodKey(state,transaction)!==period.key)return sum;
    if(transaction.linkedId===`income:${period.key}`||budgetCategories.has(transaction.categoryId)||savingsDeposits.has(transaction.linkedId))return sum;
    return sum+Number(transaction.deltaByn||0);
  },0);
  return roundMoney(Number(period.accountOpeningAdjustmentByn||0)+periodIncome(period)-periodSpentTotal(state,period)+otherOperations);
}
export function remainingPlannedOutflows(state,period){
  const savingsRemaining=savingsMonthPlan(state,period.key).remainingByn;
  const sections=Array.isArray(period.mandatory.sections)?period.mandatory.sections:['payment','reserve'];
  const remainingPayment=sections.includes('payment')?periodPaymentDue(state,period):0;
  const remainingMandatory=Math.max(0,Number(period.envelopeAllocations?.housing??period.mandatory.housingPlan??0)-Number(period.mandatory.housingSpent||0))+remainingPayment+savingsRemaining;
  const remainingCategories=state.categories.reduce((sum,c)=>{
    if(c.kind==='food') return sum+(period.foodAllocated==null?period.foodWeeks.reduce((s,w)=>s+(w.closed?0:Math.max(0,Number(w.plan||0)-Number(w.spent||0))),0):Math.max(0,Number(period.foodAllocated)-foodBudget(period).spent));
    const b=categoryBudget(period,c);return sum+Math.max(0,Number(b.plan||0)-Number(b.spent||0));
  },0);
  return roundMoney(remainingMandatory+remainingCategories);
}
export function liveFreeBalance(state,period){
  return plannedFreeBalance(state,period);
}
export function reconcileFreeBalance(state,period,target,{date=toISODate(new Date()),note='Корректировка свободного остатка'}={}){
  const amount=parseMoney(target);
  if(!Number.isFinite(amount))throw new Error('Некорректная сумма остатка');
  return addAccountTransaction(state,{deltaByn:roundMoney(amount-liveFreeBalance(state,period)),type:'adjustment',date,periodKey:period.key,note});
}

function legacyPreviousFreeBalance(state,period,seen=new Set()){
  const previous=state.periods?.[shiftPeriodKey(period.key,-1)];
  if(!previous||seen.has(previous.key))return 0;
  seen.add(previous.key);
  const savingsPlanByn=Number(previous.mandatory?.savingsPlanByn??previous.mandatory?.savingsPlanUsd??0);
  const sections=Array.isArray(previous.mandatory?.sections)?previous.mandatory.sections:['payment','reserve'];
  const paymentPlan=sections.includes('payment')?Number(state.payments.find(p=>p.periodKey===previous.key)?.planned||0):0;
  const reservePlan=sections.includes('reserve')?Number(previous.mandatory?.reservePlan||0):0;
  const base=periodIncome(previous)+legacyPreviousFreeBalance(state,previous,seen)-Number(previous.mandatory?.housingPlan||0)-paymentPlan-reservePlan-savingsPlanByn-plannedCategoryTotal(state,previous);
  const overCategories=state.categories.filter(c=>c.visible&&c.kind!=='food').reduce((sum,c)=>{const budget=categoryBudget(previous,c);return sum+Math.min(0,Number(budget.plan||0)-Number(budget.spent||0))},0);
  const foodVariance=(previous.foodWeeks||[]).reduce((sum,week)=>{const delta=Number(week.plan||0)-Number(week.spent||0);return sum+(week.closed?delta:Math.min(0,delta))},0);
  return Math.max(0,roundMoney(base+overCategories+foodVariance));
}

export function accountBalanceByn(state){return roundMoney(Number(state.account?.balanceByn||0))}
export function accountTransactionPeriodKey(state,transaction){
  return transaction.periodKey||periodKeyForDate(parseISODate(transaction.date),state.settings.salaryDay);
}
export function migrateMonthlyBalances(state){
  if(state.account.monthlyBalancesVersion===1)return false;
  // Preserve any unrecorded opening balance from older backups in its original
  // period only. Subsequent months must not inherit this starting amount.
  const key=accountTransactionPeriodKey(state,{date:state.account.migratedAt||toISODate(new Date())});
  const period=ensurePeriod(state,key),transactions=state.account.transactions||[];
  const totalDelta=roundMoney(transactions.filter(t=>t.affectsAccountBalance!==false).reduce((sum,t)=>sum+Number(t.deltaByn||0),0));
  const periodDelta=roundMoney(transactions.filter(t=>accountTransactionPeriodKey(state,t)===key).reduce((sum,t)=>sum+Number(t.deltaByn||0),0));
  const budgetOpening=roundMoney(accountBalanceAfterSpending(state,period)-periodDelta);
  period.accountOpeningAdjustmentByn=roundMoney(accountBalanceByn(state)-totalDelta-budgetOpening);
  state.account.monthlyBalancesVersion=1;
  return true;
}
export function migrateLegacyAccount(state,period){
  if(state.account&&Number.isFinite(Number(state.account.balanceByn))){
    state.account.transactions=Array.isArray(state.account.transactions)?state.account.transactions:[];
    return state.account;
  }
  let balance;
  if(period?.balanceNow!=null){
    const snapshot=period.balanceSnapshot||captureBalanceSnapshot(state,period);
    balance=Number(period.balanceNow||0)-roundMoney(periodSpentTotal(state,period)-balanceSnapshotSpentTotal(snapshot));
  }else if(period){
    balance=periodIncome(period)+legacyPreviousFreeBalance(state,period)-periodSpentTotal(state,period);
  }else balance=0;
  state.account={balanceByn:roundMoney(balance),transactions:[],migratedAt:toISODate(new Date())};
  return state.account;
}
export function addAccountTransaction(state,{deltaByn=0,type='adjustment',date=toISODate(new Date()),periodKey='',categoryId='',note='',linkedId='',affectsBalance=true}={}){
  migrateLegacyAccount(state);
  const delta=roundMoney(deltaByn);
  if(!delta)return null;
  const transaction={id:uid(),deltaByn:delta,type,date,periodKey,categoryId,note,linkedId};
  if(affectsBalance)state.account.balanceByn=roundMoney(accountBalanceByn(state)+delta);
  else transaction.affectsAccountBalance=false;
  state.account.transactions.push(transaction);
  return transaction;
}
export function deleteAccountTransaction(state,id){
  migrateLegacyAccount(state);
  const transaction=state.account.transactions.find(item=>item.id===id);
  if(!transaction)return null;
  if(transaction.affectsAccountBalance!==false)state.account.balanceByn=roundMoney(accountBalanceByn(state)-Number(transaction.deltaByn||0));
  state.account.transactions=state.account.transactions.filter(item=>item.id!==id);
  return transaction;
}
export function purchaseAvailable(state,cost){return savingsBalanceUsd(state)>=Number(cost||0)}
export function monthlySavingsRows(state){
  const map=new Map();
  for(const t of state.savings){
    const key=t.date.slice(0,7),row=map.get(key)||{period:key,deposited:0,withdrawn:0,depositedByn:0,withdrawnByn:0,notes:[]};
    if(t.type==='deposit'){
      row.deposited=roundMoney(row.deposited+savingUsdAmount(t));
      row.depositedByn=roundMoney(row.depositedByn+savingAmountByn(state,t));
    }else{
      row.withdrawn=roundMoney(row.withdrawn+savingUsdAmount(t));
      row.withdrawnByn=roundMoney(row.withdrawnByn+savingAmountByn(state,t));
    }
    if(t.note)row.notes.push(t.note);
    map.set(key,row);
  }
  return [...map.values()].sort((a,b)=>b.period.localeCompare(a.period));
}
export function validateState(v){
  const object=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
  const money=value=>value==null||((typeof value==='number'||typeof value==='string')&&Number.isFinite(Number(value)));
  const moneyFields=(value,keys)=>object(value)&&keys.every(key=>money(value[key]));
  const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&toISODate(parseISODate(value))===value;
  if(!object(v)||v.version!==VERSION||!object(v.settings)||!Array.isArray(v.categories)||!object(v.periods)||!Array.isArray(v.payments)||!Array.isArray(v.savings)||!Array.isArray(v.purchases)||!object(v.account)||!object(v.pet))return false;
  if(v.settings.paymentPageTotalByn!=null&&(!Number.isFinite(v.settings.paymentPageTotalByn)||v.settings.paymentPageTotalByn<0))return false;
  if(v.settings.salaryDay!=null&&(!Number.isInteger(Number(v.settings.salaryDay))||Number(v.settings.salaryDay)<1||Number(v.settings.salaryDay)>28))return false;
  if(new Set(v.categories.map(c=>c?.id)).size!==v.categories.length||!v.categories.every(c=>object(c)&&typeof c.id==='string'&&c.id.length>0))return false;
  if(v.categories.filter(c=>c.kind==='food').length!==1)return false;
  if(!Object.entries(v.periods).every(([key,p])=>/^\d{4}-(0[1-9]|1[0-2])$/.test(key)&&(p.housingHidden==null||typeof p.housingHidden==='boolean')&&(p.spentEnvelopeIds==null||Array.isArray(p.spentEnvelopeIds)&&p.spentEnvelopeIds.every(id=>typeof id==='string'))&&moneyFields(p,['salary','extraIncome','cashNow','accountOpeningAdjustmentByn','foodAllocated'])&&moneyFields(p.mandatory,['housingPlan','housingSpent','reservePlan','reserveAllocated','savingsPlanUsd','savingsPlanByn'])&&(p.envelopeAllocations==null||object(p.envelopeAllocations)&&moneyFields(p.envelopeAllocations,['housing','payment','reserve']))&&object(p.categoryBudgets)&&Object.values(p.categoryBudgets).every(b=>moneyFields(b,['plan','spent','envelopeAllocated'])&&(b.checkpoints==null||Array.isArray(b.checkpoints)&&new Set(b.checkpoints.map(r=>r?.id)).size===b.checkpoints.length&&b.checkpoints.every(r=>object(r)&&typeof r.id==='string'&&typeof r.title==='string'&&moneyFields(r,['amount','bookedPlan','bookedSpent'])&&Number(r.amount)>0&&typeof r.paid==='boolean')))&&Array.isArray(p.foodWeeks)&&p.foodWeeks.every(w=>moneyFields(w,['plan','spent']))))return false;
  const month=value=>typeof value==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(value);
  const nonnegative=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
  if(Object.values(v.periods).some(p=>p.reserveTargetByn!=null&&!nonnegative(p.reserveTargetByn)||p.carryoverAmountByn!=null&&!nonnegative(p.carryoverAmountByn)||p.carryoverReserveByn!=null&&!nonnegative(p.carryoverReserveByn)))return false;
  if(v.savingsPlanning!=null){
    const p=v.savingsPlanning;
    if(!object(p)||!['byn','usd'].includes(p.currency)||!nonnegative(p.targetAmount)||typeof p.targetDate!=='string'||p.targetDate!==''&&!date(p.targetDate)||!object(p.monthly)||!Object.entries(p.monthly).every(([key,row])=>month(key)&&object(row)&&['byn','usd'].includes(row.currency)&&nonnegative(row.amount)&&(row.budgetByn==null||nonnegative(row.budgetByn))&&(row.rate==null||typeof row.rate==='number'&&Number.isFinite(row.rate)&&row.rate>0)))return false;
  }
  if(!money(v.account.balanceByn)||!Array.isArray(v.account.transactions)||!v.account.transactions.every(t=>moneyFields(t,['deltaByn'])&&date(t.date)&&(t.affectsAccountBalance==null||typeof t.affectsAccountBalance==='boolean')))return false;
  if(!v.payments.every(p=>moneyFields(p,['planned','paid'])&&/^\d{4}-(0[1-9]|1[0-2])$/.test(p.periodKey)))return false;
  if(!v.savings.every(t=>moneyFields(t,['amountUsd','amountByn','accountAmountByn'])&&date(t.date)))return false;
  return money(v.pet.balanceByn)&&Array.isArray(v.pet.transactions)&&Array.isArray(v.pet.needs);
}
