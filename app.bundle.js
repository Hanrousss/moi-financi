'use strict';

// Generated fallback bundle for file:// and simple static hosting.

// Includes legacy menu validation so full backups remain compatible.

const VERSION = 5;
const MONTHS_RU = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];

const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const roundMoney = value => {
  const amount = Number(value || 0), magnitude = Math.abs(amount);
  const rounded = Math.round((magnitude + magnitude * Number.EPSILON) * 100) / 100;
  return rounded === 0 ? 0 : amount < 0 ? -rounded : rounded;
};
function parseMoney(value) {
  const text = String(value ?? '').trim();
  if (!text) return 0;
  if (!/^-?(?:\d+(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(text)) return NaN;
  const amount = roundMoney(Number(text.replace(',', '.')));
  return Number.isSafeInteger(Math.round(amount * 100)) ? amount : NaN;
}
const toISODate = date => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};
const parseISODate = value => {
  const [y,m,d] = String(value).split('-').map(Number);
  return new Date(y, m - 1, d);
};
const formatByn = value => `${Number(value || 0).toLocaleString('ru-RU',{maximumFractionDigits:Number.isInteger(Number(value))?0:2})} BYN`;
const formatUsd = value => `$${Number(value || 0).toLocaleString('ru-RU',{maximumFractionDigits:Number.isInteger(Number(value))?0:2})}`;

// A numeric argument is the original fixed-payday API. With a variable
// payday only confirmed starts determine which month owns a dated entry.
function manualPaydays(schedule){
  return schedule?.salaryMode==='manual'?schedule.paydays:null;
}
function periodKeyForDate(date = new Date(), salaryDay = 5) {
  const starts=manualPaydays(salaryDay);
  if(starts?.length){
    const iso=toISODate(date);
    const opened=starts.findLast(row=>row.date<=iso);
    if(opened)return opened.key;
    // Before manual setup, retain the previous fixed calendar.
    const prior=periodKeyForDate(date,salaryDay.salaryDay);
    return prior<starts[0].key?prior:shiftPeriodKey(starts[0].key,-1);
  }
  const today=new Date(date.getFullYear(),date.getMonth(),date.getDate());
  const key=toISODate(today).slice(0,7),next=shiftPeriodKey(key,1);
  if(today>=periodStart(next,salaryDay))return next;
  return today<periodStart(key,salaryDay)?shiftPeriodKey(key,-1):key;
}
function shiftPeriodKey(key, delta) {
  const [y,m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}
function periodStart(key, salaryDay=5) {
  const [y,m] = key.split('-').map(Number);
  const starts=manualPaydays(salaryDay);
  if(starts?.length){
    const actual=starts.find(row=>row.key===key);
    if(actual)return parseISODate(actual.date);
    const last=starts.at(-1);
    // Future week layouts are estimates only. They never advance the active month.
    if(key>last.key){
      const anchor=parseISODate(last.date);
      const [ay,am]=last.key.split('-').map(Number);
      const month=anchor.getMonth()+(y-ay)*12+m-am;
      return new Date(anchor.getFullYear(),month,Math.min(anchor.getDate(),new Date(anchor.getFullYear(),month+1,0).getDate()));
    }
  }
  if(typeof salaryDay==='object')salaryDay=salaryDay?.salaryDay||5;
  const payday=new Date(y,m-1,Math.min(salaryDay,new Date(y,m,0).getDate()));
  const weekday=payday.getDay();
  if(weekday===6)payday.setDate(payday.getDate()-1);
  if(weekday===0)payday.setDate(payday.getDate()-2);
  return payday;
}
function periodEnd(key, salaryDay=5) {
  const end=periodStart(shiftPeriodKey(key,1),salaryDay);
  end.setDate(end.getDate()-1);
  return end;
}
function periodTitle(key) {
  const [y,m] = key.split('-').map(Number);
  return `${MONTHS_RU[m-1]} ${y}`;
}
function formatPeriodRange(key, salaryDay=5) {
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
function distributeFoodPlan(period,total) {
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
function rebalanceFoodPlan(period,now=new Date()){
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
function makeFoodWeeks(key, plans=[], salaryDay=5) {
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
function currentWeekIndex(key,date=new Date(),salaryDay=5) {
  const weeks = makeFoodWeeks(key,[],salaryDay);
  const current = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const index = weeks.findIndex(week => current >= parseISODate(week.start) && current < dayAfterISO(week.end));
  return index >= 0 ? index : current < parseISODate(weeks[0]?.start) ? 0 : Math.max(0,weeks.length-1);
}
function daysToNextSalary(date=new Date(),salaryDay=5) {
  const today=new Date(date.getFullYear(),date.getMonth(),date.getDate());
  const key=periodKeyForDate(today,salaryDay),start=periodStart(key,salaryDay);
  if(today.getTime()===start.getTime())return 0;
  const next=periodStart(shiftPeriodKey(key,1),salaryDay);
  return Math.max(0,Math.round((Date.UTC(next.getFullYear(),next.getMonth(),next.getDate())-Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()))/86400000));
}

const category = (id,name,icon,color,kind='monthly',order=0)=>({id,name,icon,color,kind,order,visible:true});
const DEFAULT_CATEGORIES = [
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
function createPeriod(key) {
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
function defaultOrganizer() {
  return {cards:['wishlist'],menu:[],types:[]};
}

function seedState(now=new Date()) {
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
    life: {organizer:defaultOrganizer()},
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

function ensurePeriod(state,key) {
  if(!state.periods[key]) state.periods[key]=createPeriod(key,'normal');
  const mandatory=state.periods[key].mandatory;
  mandatory.sections=Array.isArray(mandatory.sections)?mandatory.sections:['payment','reserve'];
  mandatory.categoryIds=Array.isArray(mandatory.categoryIds)?mandatory.categoryIds:['food'];
  if(!mandatory.categoryIds.includes('food'))mandatory.categoryIds.unshift('food');
  mandatory.sections=mandatory.sections.filter((id,index,arr)=>['payment','reserve'].includes(id)&&arr.indexOf(id)===index);
  mandatory.categoryIds=mandatory.categoryIds.filter((id,index,arr)=>state.categories.some(c=>c.id===id)&&arr.indexOf(id)===index);
  alignFoodWeeks(state.periods[key],state.settings);
  for(const c of state.categories) if(c.kind!=='food'&&!state.periods[key].categoryBudgets[c.id]) state.periods[key].categoryBudgets[c.id]={plan:0,spent:0};
  if(state.periods[key].balanceNow!=null&&!state.periods[key].balanceSnapshot) captureBalanceSnapshot(state,state.periods[key]);
  return state.periods[key];
}
function foodBudget(period){return{plan:roundMoney(period.foodWeeks.reduce((s,w)=>s+Number(w.plan||0),0)),spent:roundMoney(period.foodWeeks.reduce((s,w)=>s+Number(w.spent||0),0))}}
function categoryBudget(period,category){return category.kind==='food'?foodBudget(period):(period.categoryBudgets[category.id]||{plan:0,spent:0})}
function periodIncome(period){return roundMoney(Number(period.salary||0)+Number(period.extraIncome||0))}
function periodPayment(state,key){let item=state.payments.find(p=>p.periodKey===key);if(!item){item=payment(key,0);state.payments.push(item)}return item}
const savingSign=t=>t.type==='deposit'?1:-1;
const savingCurrency=t=>t.currency||'usd';
const savingUsdAmount=t=>savingCurrency(t)==='byn'?0:Number(t.amountUsd||0);
const savingBynAmount=t=>savingCurrency(t)==='byn'?Number(t.amountByn||0):0;
function savingsBalanceUsd(state){return roundMoney(state.savings.reduce((s,t)=>s+savingSign(t)*savingUsdAmount(t),0))}
const savingAmountByn=(state,t)=>savingBynAmount(t);
function savingsBalanceByn(state){return roundMoney(state.savings.reduce((s,t)=>s+savingSign(t)*savingAmountByn(state,t),0))}
function petBalanceByn(state){return Number.isFinite(Number(state.pet?.balanceByn))?roundMoney(state.pet.balanceByn):roundMoney(state.pet.transactions.reduce((s,t)=>s+(t.type==='topup'?1:-1)*Number(t.amountByn||0),0))}
// Keep booked transactions exact. Round each outstanding instalment before adding it.
function wholePayment(value){
  return Math.ceil(roundMoney(Number(String(value??0).replace(',','.'))));
}
function paymentDue(item){
  const planned=Number(item.planned||0),paid=Number(item.paid||0);
  // Subtract the actual payment first, so rounding cannot understate the amount due.
  return wholePayment(Math.max(0,planned-paid));
}
function periodPaymentDue(state,period){
  const allocation=period.envelopeAllocations?.payment;
  if(allocation!=null)return paymentDue({planned:allocation,paid:periodPaymentsPaid(state,period.key)});
  return state.payments.filter(p=>p.periodKey===period.key).reduce((sum,p)=>sum+paymentDue(p),0);
}
function periodPaymentPlan(state,key){
  return state.payments.filter(p=>p.periodKey===key).reduce((sum,p)=>sum+wholePayment(p.planned),0);
}
function paymentsPaidTotal(state){return roundMoney(state.payments.reduce((s,p)=>s+Number(p.paid||0),0))}
function periodPaymentsPaid(state,key){return roundMoney(state.payments.filter(payment=>payment.periodKey===key).reduce((sum,payment)=>sum+Number(payment.paid||0),0))}
function debtRemaining(state){const initial=Number(state.settings.debtInitial)||state.payments.reduce((sum,p)=>sum+Number(p.planned||0),0);return Math.max(0,roundMoney(initial-paymentsPaidTotal(state)))}
function plannedCategoryTotal(state,period){return roundMoney(state.categories.reduce((s,c)=>s+categoryBudget(period,c).plan,0))}
function savingsTransactionPeriodKey(state,transaction){
  if(transaction.periodKey)return transaction.periodKey;
  const linked=(state.account?.transactions||[]).find(t=>t.id===transaction.accountTransactionId||t.linkedId===`savings:${transaction.id}`);
  return accountTransactionPeriodKey(state,linked||transaction);
}
function periodSavingsDepositedUsd(state,key){return roundMoney(state.savings.filter(t=>t.type==='deposit'&&savingsTransactionPeriodKey(state,t)===key).reduce((s,t)=>s+savingUsdAmount(t),0))}
function periodSavingsDepositedByn(state,key){return roundMoney(state.savings.filter(t=>t.type==='deposit'&&savingsTransactionPeriodKey(state,t)===key).reduce((s,t)=>s+Number(t.accountAmountByn??savingAmountByn(state,t)),0))}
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
// One calculation for the receipt, the dashboard and the cash forecast.
// A closed envelope covers only the difference not already itemised.
function closeEnvelope(period,id,allocated,planned,spent,remaining){
  const closed=id!=='food'&&!!period.spentEnvelopeIds?.includes(id);
  const extra=closed?Math.max(0,remaining):0;
  return {allocated,planned,spent:roundMoney(spent+extra),remaining:closed?0:remaining,
    actualSpent:spent,extra,fullySpent:closed};
}
function mandatoryBudget(state,period,kind){
  const payment=kind==='payment';
  const planned=payment?periodPaymentPlan(state,period.key):Number(period.mandatory.housingPlan||0);
  const allocated=Number(period.envelopeAllocations?.[kind]??planned);
  const spent=payment?periodPaymentsPaid(state,period.key):Number(period.mandatory.housingSpent||0);
  const left=payment&&allocated>=spent?periodPaymentDue(state,period):roundMoney(allocated-spent);
  return closeEnvelope(period,'mandatory:'+kind,allocated,planned,spent,left);
}
function giftPeriod(state,t){
  return t.budgetPeriodKey||t.periodKey||(t.date?accountTransactionPeriodKey(state,t):state.settings.undatedGiftPeriod||periodKeyForDate(new Date(),state.settings));
}
// A recurring gift belongs to the named calendar month, even before payday.
// Occurrences are derived, never appended to the plan on render or import.
function birthdayItems(state,period){
  const [year,month]=period.key.split('-').map(Number);
  return (state.gifts?.birthdays||[]).flatMap(b=>{
    if(b.month!==month||period.key<b.fromKey||b.untilKey&&period.key>=b.untilKey)return [];
    const id='birthday:'+b.id+':'+year;
    if(period.excludedGiftPlanIds?.includes(id))return [];
    const purchase=state.gifts.transactions?.find(t=>t.giftPlanId===id);
    if(purchase&&giftPeriod(state,purchase)!==period.key)return [];
    const day=Math.min(b.day,new Date(year,month,0).getDate());
    const date=new Date(year,month-1,day).toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
    return [{id,birthdayId:b.id,periodKey:period.key,name:b.name,recipient:'День рождения',note:date,
      completed:!!purchase,costByn:purchase?.amountByn??b.amountByn}];
  });
}
function giftItems(state,period){
  const fallback=state.settings.undatedGiftPeriod||periodKeyForDate(new Date(),state.settings);
  return (state.gifts?.plans||[]).filter(g=>{
    if(period.excludedGiftPlanIds?.includes(g.id))return false;
    if(g.periodKey)return g.periodKey===period.key;
    if(!g.completed)return fallback===period.key;
    const purchase=state.gifts.transactions?.find(t=>t.giftPlanId===g.id);
    return purchase&&giftPeriod(state,purchase)===period.key;
  }).concat(birthdayItems(state,period));
}
function giftFlows(state){
  const flows=new Map();
  for(const t of state.gifts?.transactions||[]){
    const key=giftPeriod(state,t);
    if(!flows.has(key))flows.set(key,{funded:0,purchases:0});
    flows.get(key)[t.type==='topup'?'funded':'purchases']+=Number(t.amountByn||0);
  }
  return flows;
}
function giftBreakdown(state,period,b,{funded=0,purchases=0}={}){
  const plans=giftItems(state,period);
  const pending=roundMoney(plans.reduce((sum,g)=>sum+(g.completed?0:Number(g.costByn||0)),0));
  const planned=roundMoney(plans.reduce((sum,g)=>sum+Number(g.costByn||0),0));
  // Older top-ups already debited the ordinary account. A purchase uses
  // those funds first. Only the uncovered part consumes more cash.
  const direct=Math.max(0,roundMoney(Number(b.spent||0)-funded));
  const spent=roundMoney(direct+purchases);
  const allocated=Math.max(Number(b.plan||0),planned);
  const left=roundMoney(pending?Math.max(allocated-spent,pending):allocated-spent);
  const e=closeEnvelope(period,'gifts',allocated,planned,spent,left);
  return {e,direct,funded,purchases};
}
function priorGiftCredit(state,throughKey,currentKey,flows){
  let carried=Number(state.gifts?.balanceByn||0);
  if(!carried&&!flows.size)return 0;
  const keys=new Set([...flows.keys(),...Object.keys(state.periods)]);
  for(const key of [...keys].filter(k=>k<throughKey).sort()){
    const prior=state.periods[key]||createPeriod(key);
    const prev=giftBreakdown(state,prior,prior.categoryBudgets.gifts||{},flows.get(key));
    // Direct purchases cannot create a negative envelope. Future plans
    // may use earlier funding once, while expired plans release it.
    const committed=key>=currentKey?Math.max(0,prev.e.remaining):0;
    carried=Math.max(0,roundMoney(carried+prev.funded-prev.purchases-prev.e.extra-committed));
  }
  return Math.max(0,carried);
}
function giftCredit(state){
  return priorGiftCredit(state,'9999-13','9999-13',giftFlows(state));
}
function giftBudget(state,period,b,currentKey){
  const flows=giftFlows(state);
  const carried=priorGiftCredit(state,period.key,currentKey,flows);
  const {e,direct,funded,purchases}=giftBreakdown(state,period,b,flows.get(period.key));
  const credit=roundMoney(Math.max(0,carried)+funded);
  e.budgetSpent=roundMoney(direct+funded+Math.max(0,purchases+e.extra-credit));
  e.budgetRemaining=roundMoney(Math.max(0,e.remaining-Math.max(0,credit-purchases)));
  return e;
}
function categoryEnvelope(state,period,category,currentKey=periodKeyForDate(new Date(),state.settings)){
  const b=categoryBudget(period,category);
  if(category.kind==='gift')return giftBudget(state,period,b,currentKey);
  const spent=Number(b.spent||0);
  if(category.kind==='food'){
    const allocated=Number(period.foodAllocated??b.plan);
    const left=period.foodAllocated==null
      ?period.foodWeeks.reduce((sum,w)=>sum+(w.closed?0:Math.max(0,Number(w.plan||0)-Number(w.spent||0))),0)
      :allocated-spent;
    return closeEnvelope(period,'food',allocated,b.plan,spent,roundMoney(left));
  }
  const rows=b.checkpoints||[];
  const planned=roundMoney(rows.reduce((sum,r)=>sum+Number(r.amount||0),0));
  const unpaid=roundMoney(rows.reduce((sum,r)=>sum+(r.paid?0:Number(r.amount||0)),0));
  const allocated=Math.max(Number(b.plan||0),planned);
  // An unrelated expense cannot pay an unchecked item.
  const remaining=roundMoney(unpaid?Math.max(unpaid,allocated-spent):allocated-spent);
  return closeEnvelope(period,category.id,allocated,planned,spent,remaining);
}
function monthAmounts(state,period,currentKey){
  const housing=mandatoryBudget(state,period,'housing'),payment=mandatoryBudget(state,period,'payment');
  // Displaying/removing a payments row must not remove recorded obligations.
  // mandatoryBudget still respects a deliberately entered monthly allocation.
  let spent=housing.spent+payment.spent,debited=spent;
  let pending=Math.max(0,housing.remaining)+Math.max(0,payment.remaining);
  const active=new Set(['food']);
  for(const c of state.categories){
    active.add(c.id);
    const e=categoryEnvelope(state,period,c,currentKey);
    spent+=e.spent;
    debited+=e.budgetSpent??e.spent;
    pending+=e.budgetRemaining??Math.max(0,e.remaining);
  }
  for(const [id,b] of Object.entries(period.categoryBudgets)){
    if(active.has(id))continue;
    spent+=Number(b.spent||0)+Number(b.archivedExtra||0);
    debited+=Number(b.spent||0)+Number(b.archivedDebitExtra||0);
  }
  const transfers=legacySafetyOutflow(state,period)+periodSavingsDepositedByn(state,period.key);
  return {spent:roundMoney(spent),debited:roundMoney(debited+transfers),pending:roundMoney(pending),payment};
}
function periodSpentTotal(state,period){return monthAmounts(state,period).debited;}
function periodExpenses(state,period){return monthAmounts(state,period).spent;}
// A legacy safety transfer was booked under reserve; it really left the account.
// Ordinary reserve allocations stay physical cash and are never an expense.
function legacySafetyOutflow(state,period){
  return roundMoney((state.account?.transactions||[]).filter(t=>t.categoryId==='mandatory:reserve'&&String(t.linkedId||'').startsWith('safety:')&&accountTransactionPeriodKey(state,t)===period.key).reduce((sum,t)=>sum-Number(t.deltaByn||0),0));
}
function savingsMonthPlan(state,key){
  const period=state.periods[key],override=state.savingsPlanning?.monthly?.[key];
  const deposits=state.savings.filter(t=>t.type==='deposit'&&!t.exchangeId&&!t.reconciliation&&!t.opening&&savingsTransactionPeriodKey(state,t)===key);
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
function setSavingsMonthPlan(state,key,{amount,currency='byn',budgetByn,rate}={}){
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
function confirmPeriodCarryover(state,period,amount){
  const value=parseMoney(amount);if(!Number.isFinite(value)||value<0)throw new Error('Введи сумму не меньше нуля');
  if(period.carryoverConfirmed)return false;
  // Older backups may contain an unflagged carryover: add only the difference.
  const booked=roundMoney((state.account?.transactions||[]).filter(t=>t.type==='carryover'&&accountTransactionPeriodKey(state,t)===period.key).reduce((sum,t)=>sum+Number(t.deltaByn||0),0));
  addAccountTransaction(state,{deltaByn:roundMoney(value-booked),type:'carryover',date:toISODate(periodStart(period.key,state.settings)),periodKey:period.key,note:'Подтверждённый перенос остатка',affectsBalance:false});
  period.carryoverConfirmed=true;period.carryoverAmountByn=value;
  return true;
}
// A rescue plan is temporary. It replaces only the remaining allocations used
// for the current period's available-money calculation, never the saved plan.
function rescueMandatoryTransaction(t,period){
  // The first-run bill envelope has an explicit stable ID when created by
  // new builds. Older untagged categories and all ordinary expenses remain
  // unassigned: never infer a bill from a user's category name.
  const firstPlanPaymentId=period?.firstPlan?.paymentCategoryId;
  return t.type==='expense'&&Number(t.deltaByn)!==0&&(t.categoryId==='mandatory:housing'||t.categoryId==='mandatory:payment'||String(t.linkedId||'').startsWith('payment:')||(typeof firstPlanPaymentId==='string'&&firstPlanPaymentId.length>0&&t.categoryId===firstPlanPaymentId));
}
function rescueRemainingDue(state,period){
  const plan=period?.rescuePlan;
  if(!plan||!Number.isFinite(plan.dueByn))return null;
  const prior=new Set(plan.priorMandatoryIds||[]);
  // Older rescue plans saved only the negative IDs; same-day positive entries
  // cannot be dated relative to that initial confirmation. Keep them unchanged
  // until the user explicitly confirms a fresh plan, whose baseline is complete.
  const paid=(state.account?.transactions||[]).filter(t=>accountTransactionPeriodKey(state,t)===period.key&&t.date>=plan.startedOn&&!prior.has(t.id)&&rescueMandatoryTransaction(t,period)&&(plan.signedMandatoryV1===true||Number(t.deltaByn)<0)).reduce((sum,t)=>sum-Number(t.deltaByn||0),0);
  return Math.max(0,roundMoney(plan.dueByn-paid));
}
function rescueActualCash(state,period,now=new Date()){
  const row=financialForecast(state,period.key,period.key,now).at(-1);
  return roundMoney(row.availableNow-(row.income-row.received));
}
function applyBudgetRescue(state,key,{cash,due,savedByn=null,nextDate=''},now=new Date()){
  const today=toISODate(now);
  if(key!==periodKeyForDate(now,state.settings))throw new Error('Период изменился. Открой пересчёт заново.');
  const nonnegative=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=99999999;
  if(!nonnegative(cash)||!nonnegative(due)||savedByn!==null&&!nonnegative(savedByn)||nextDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)||toISODate(parseISODate(nextDate))!==nextDate))throw new Error('Проверь введённые суммы и дату.');
  const period=ensurePeriod(state,key),current=rescueActualCash(state,period,now),delta=roundMoney(cash-current);
  if(delta)addAccountTransaction(state,{deltaByn:delta,type:'adjustment',date:today,periodKey:key,note:'Уточнение остатка'});
  if(savedByn!==null){
    const difference=roundMoney(savedByn-savingsBalanceByn(state));
    if(difference)state.savings.push({id:uid(),type:difference>0?'deposit':'withdraw',currency:'byn',amountUsd:0,amountByn:Math.abs(difference),accountAmountByn:0,periodKey:key,date:today,note:'Уточнение накоплений',reconciliation:true});
  }
  period.rescuePlan={dueByn:roundMoney(due),startedOn:today,nextDate,signedMandatoryV1:true,
    priorMandatoryIds:(state.account?.transactions||[]).filter(t=>accountTransactionPeriodKey(state,t)===key&&rescueMandatoryTransaction(t,period)).map(t=>t.id)};
  return period.rescuePlan;
}
function financialForecast(state,throughKey,fromKey=throughKey,now=new Date()){
  const currentKey=periodKeyForDate(now,state.settings),today=toISODate(now);
  const keys=Object.keys(state.periods).filter(key=>/^\d{4}-(0[1-9]|1[0-2])$/.test(key)&&key<=throughKey).sort();
  const rows=[];let previous=null;
  const start=keys[0]&&keys[0]<fromKey?keys[0]:fromKey;
  for(let key=start;key<=throughKey;key=shiftPeriodKey(key,1)){
    const period=state.periods[key]||createPeriod(key);
    const carryTransactions=(state.account?.transactions||[]).filter(t=>t.type==='carryover'&&accountTransactionPeriodKey(state,t)===key);
    const booked=roundMoney(carryTransactions.reduce((sum,t)=>sum+Number(t.deltaByn||0),0));
    const confirmed=!!period.carryoverConfirmed||carryTransactions.length>0;
    // At rollover unused plans expire. The confirmed cash amount replaces
    // this estimate, including a confirmed zero, without crediting it again.
    const carry=confirmed?Number(period.carryoverAmountByn??booked):(previous?.closing??0);
    const amounts=monthAmounts(state,period,currentKey);
    const raw=accountBalanceAfterSpending(state,period,amounts.debited);
    const availableNow=roundMoney(carry+raw-booked);
    const savings=savingsMonthPlan(state,key);
    const settled=key<currentKey;
    const rescueDue=key===currentKey?rescueRemainingDue(state,period):null;
    const rescueActive=rescueDue!==null;
    const pending=settled?0:rescueActive?rescueDue:amounts.pending;
    const afterExpenses=roundMoney(availableNow-pending);
    const wanted=settled||rescueActive?0:savings.remainingByn;
    const funded=roundMoney(Math.min(wanted,Math.max(0,afterExpenses)));
    const savingsShortfall=roundMoney(wanted-funded);
    const remaining=roundMoney(pending+funded);
    const closing=roundMoney(afterExpenses-funded);
    const expenses=roundMoney(amounts.spent+pending);
    const scheduledDue=state.payments.filter(p=>p.periodKey===key).reduce((sum,p)=>sum+paymentDue(p),0);
    // Forecast only the scheduled amount actually reserved. Plan B's aggregate
    // reserve is unassigned, so do not promise a particular debt repayment from it.
    const reservedPayment=settled||rescueActive?0:Math.min(scheduledDue,Math.max(0,amounts.payment.remaining));
    const paymentShortfall=settled||rescueActive?0:Math.max(0,roundMoney(scheduledDue-reservedPayment));
    const debtPayment=roundMoney(periodPaymentsPaid(state,key)+reservedPayment);
    const adjustments=roundMoney(closing-carry-periodIncome(period)+expenses+savings.actualCost+funded);
    const expected=key!==currentKey?0:roundMoney(state.account.transactions.reduce((sum,t)=>
      t.linkedId==='income:'+key&&(t.extraIncomeDate||t.date)>today?sum+Number(t.extraIncomeDelta??t.deltaByn):sum,0));
    const beforeSavings=roundMoney(afterExpenses-expected);
    const spendable=roundMoney(beforeSavings-Math.min(wanted,Math.max(0,beforeSavings)));
    const growth=roundMoney(closing-carry);
    const goal=Number(period.piggyGoalByn||0);
    const goalShortfall=goal?Math.max(0,roundMoney(goal-Math.max(0,growth))):0;
    previous={key,carry,adjustments,carryStatus:confirmed?'confirmed':'forecast',income:periodIncome(period),expenses,
      free:closing,closing,spendable,beforeSavings,wanted,received:roundMoney(periodIncome(period)-expected),availableNow,remaining,savingsPlan:savings,funded,savingsShortfall,goalShortfall,
      deficit:Math.max(0,-(key===currentKey?beforeSavings:afterExpenses)),
      currentDeficit:key===currentKey?Math.max(0,-beforeSavings):0,
      forecastDeficit:Math.max(0,-afterExpenses),debtPayment,paymentShortfall,rescueActive,rescueDue};
    rows.push(previous);
    if(key===throughKey)break;
  }
  return rows;
}
function financialMonthForecast(state,key){return financialForecast(state,key).at(-1);}
function financialYearOverview(state,year,{now=new Date()}={}){
  const rows=financialForecast(state,`${year}-12`,`${year}-01`,now);
  const initial=state.settings.paymentPageTotalByn!=null?Number(state.settings.paymentPageTotalByn):Number(state.settings.debtInitial)||state.payments.reduce((sum,p)=>sum+Number(p.planned||0),0);
  const firstKey=rows[0].key,currentKey=periodKeyForDate(now,state.settings);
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
    if(row.key>=currentKey&&!p.missingRate&&p.remainingByn>0){
      const achievable=Math.min(p.remaining,roundMoney(p.remaining*row.funded/p.remainingByn));
      if(p.currency==='usd')usd=roundMoney(usd+achievable);else byn=roundMoney(byn+achievable);
    }
    row.debt=debt;row.savingsByn=byn;row.savingsUsd=usd;
  }
  return rows.filter(row=>row.key.startsWith(`${year}-`));
}

function plannedFreeBalance(state,period){
  return financialMonthForecast(state,period.key).free;
}
function accountBalanceAfterSpending(state,period,debited=periodSpentTotal(state,period)){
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
  return roundMoney(Number(period.accountOpeningAdjustmentByn||0)+periodIncome(period)-debited+otherOperations);
}
function remainingPlannedOutflows(state,period){
  return financialMonthForecast(state,period.key).remaining;
}
function liveFreeBalance(state,period){
  return financialMonthForecast(state,period.key).spendable;
}
function reconcileFreeBalance(state,period,target,{date=toISODate(new Date()),note='Корректировка свободного остатка'}={}){
  const amount=parseMoney(target);
  if(!Number.isFinite(amount))throw new Error('Некорректная сумма остатка');
  const row=financialMonthForecast(state,period.key);
  if(amount===row.spendable)return null;
  const delta=amount+(amount>0?row.wanted:0)-row.beforeSavings;
  return addAccountTransaction(state,{deltaByn:roundMoney(delta),type:'adjustment',date,periodKey:period.key,note});
}

function legacyPreviousFreeBalance(state,period,seen=new Set()){
  const previous=state.periods?.[shiftPeriodKey(period.key,-1)];
  if(!previous||seen.has(previous.key))return 0;
  seen.add(previous.key);
  const savingsPlanByn=Number(previous.mandatory?.savingsPlanByn??previous.mandatory?.savingsPlanUsd??0);
  const sections=Array.isArray(previous.mandatory?.sections)?previous.mandatory.sections:['payment','reserve'];
  const paymentPlan=sections.includes('payment')?Number(state.payments.find(p=>p.periodKey===previous.key)?.planned||0):0;
  const base=periodIncome(previous)+legacyPreviousFreeBalance(state,previous,seen)-Number(previous.mandatory?.housingPlan||0)-paymentPlan-savingsPlanByn-plannedCategoryTotal(state,previous);
  const overCategories=state.categories.filter(c=>c.visible&&c.kind!=='food').reduce((sum,c)=>{const budget=categoryBudget(previous,c);return sum+Math.min(0,Number(budget.plan||0)-Number(budget.spent||0))},0);
  const foodVariance=(previous.foodWeeks||[]).reduce((sum,week)=>{const delta=Number(week.plan||0)-Number(week.spent||0);return sum+(week.closed?delta:Math.min(0,delta))},0);
  return Math.max(0,roundMoney(base+overCategories+foodVariance));
}

function accountBalanceByn(state){return roundMoney(Number(state.account?.balanceByn||0))}
function accountTransactionPeriodKey(state,transaction){
  return transaction.periodKey||periodKeyForDate(parseISODate(transaction.date),state.settings);
}
function migrateMonthlyBalances(state){
  if(state.account.monthlyBalancesVersion===1)return false;
  // Preserve any unrecorded opening balance from older backups in its original
  // period only. Subsequent months must not inherit this starting amount.
  const key=accountTransactionPeriodKey(state,{date:state.account.migratedAt||toISODate(new Date())});
  const period=ensurePeriod(state,key),transactions=state.account.transactions||[];
  const totalDelta=roundMoney(transactions.filter(t=>t.affectsAccountBalance!==false).reduce((sum,t)=>sum+Number(t.deltaByn||0),0));
  const periodDelta=roundMoney(transactions.filter(t=>accountTransactionPeriodKey(state,t)===key).reduce((sum,t)=>sum+Number(t.deltaByn||0),0));
  // An old single-account balance already includes earlier months. Anchor
  // that opening once instead of also adding a computed carry to it.
  const row=financialMonthForecast(state,key);
  const inherited=row.carryStatus==='confirmed'?0:row.carry;
  const budgetOpening=roundMoney(accountBalanceAfterSpending(state,period)+inherited-periodDelta);
  period.accountOpeningAdjustmentByn=roundMoney(accountBalanceByn(state)-totalDelta-budgetOpening);
  state.account.monthlyBalancesVersion=1;
  return true;
}
function migrateLegacyAccount(state,period){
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
function addAccountTransaction(state,{deltaByn=0,type='adjustment',date=toISODate(new Date()),periodKey='',categoryId='',note='',linkedId='',affectsBalance=true}={}){
  migrateLegacyAccount(state);
  const delta=roundMoney(deltaByn);
  if(!delta)return null;
  const transaction={id:uid(),deltaByn:delta,type,date,periodKey,categoryId,note,linkedId};
  if(affectsBalance)state.account.balanceByn=roundMoney(accountBalanceByn(state)+delta);
  else transaction.affectsAccountBalance=false;
  state.account.transactions.push(transaction);
  return transaction;
}
function deleteAccountTransaction(state,id){
  migrateLegacyAccount(state);
  const transaction=state.account.transactions.find(item=>item.id===id);
  if(!transaction)return null;
  if(transaction.affectsAccountBalance!==false)state.account.balanceByn=roundMoney(accountBalanceByn(state)-Number(transaction.deltaByn||0));
  state.account.transactions=state.account.transactions.filter(item=>item.id!==id);
  return transaction;
}
function purchaseAvailable(state,cost){return savingsBalanceUsd(state)>=Number(cost||0)}
function monthlySavingsRows(state){
  const map=new Map();
  for(const t of state.savings){
    if(t.opening===true||t.reconciliation===true)continue;
    const key=savingsTransactionPeriodKey(state,t),row=map.get(key)||{period:key,deposited:0,withdrawn:0,depositedByn:0,withdrawnByn:0,exchangedByn:0,exchangedUsd:0,notes:[]};
    if(t.exchangeId){
      if(t.type==='withdraw'&&savingCurrency(t)==='byn')row.exchangedByn=roundMoney(row.exchangedByn+savingAmountByn(state,t));
      if(t.type==='deposit'&&savingCurrency(t)==='usd')row.exchangedUsd=roundMoney(row.exchangedUsd+savingUsdAmount(t));
    }else if(t.type==='deposit'){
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
function validateState(v){
  const object=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
  const money=value=>value==null||((typeof value==='number'||typeof value==='string')&&Number.isFinite(Number(value)));
  const moneyFields=(value,keys)=>object(value)&&keys.every(key=>money(value[key]));
  const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&toISODate(parseISODate(value))===value;
  if(!object(v)||v.version!==VERSION||!object(v.settings)||!Array.isArray(v.categories)||!object(v.periods)||!Array.isArray(v.payments)||!Array.isArray(v.savings)||!Array.isArray(v.purchases)||!object(v.account)||!object(v.pet))return false;
  if(v.settings.paymentPageTotalByn!=null&&(!Number.isFinite(v.settings.paymentPageTotalByn)||v.settings.paymentPageTotalByn<0))return false;
  if(v.settings.salaryDay!=null&&(!Number.isInteger(Number(v.settings.salaryDay))||Number(v.settings.salaryDay)<1||Number(v.settings.salaryDay)>31))return false;
  if(new Set(v.categories.map(c=>c?.id)).size!==v.categories.length||!v.categories.every(c=>object(c)&&typeof c.id==='string'&&c.id.length>0))return false;
  if(v.categories.filter(c=>c.kind==='food').length!==1)return false;
  if(!Object.entries(v.periods).every(([key,p])=>/^\d{4}-(0[1-9]|1[0-2])$/.test(key)&&(p.housingHidden==null||typeof p.housingHidden==='boolean')&&(p.spentEnvelopeIds==null||Array.isArray(p.spentEnvelopeIds)&&p.spentEnvelopeIds.every(id=>typeof id==='string'))&&moneyFields(p,['salary','extraIncome','cashNow','accountOpeningAdjustmentByn','foodAllocated'])&&moneyFields(p.mandatory,['housingPlan','housingSpent','reservePlan','reserveAllocated','savingsPlanUsd','savingsPlanByn'])&&(p.envelopeAllocations==null||object(p.envelopeAllocations)&&moneyFields(p.envelopeAllocations,['housing','payment','reserve']))&&object(p.categoryBudgets)&&Object.values(p.categoryBudgets).every(b=>moneyFields(b,['plan','spent','envelopeAllocated','archivedExtra','archivedDebitExtra'])&&(b.checkpoints==null||Array.isArray(b.checkpoints)&&new Set(b.checkpoints.map(r=>r?.id)).size===b.checkpoints.length&&b.checkpoints.every(r=>object(r)&&typeof r.id==='string'&&typeof r.title==='string'&&moneyFields(r,['amount','bookedPlan','bookedSpent'])&&Number(r.amount)>0&&typeof r.paid==='boolean')))&&Array.isArray(p.foodWeeks)&&p.foodWeeks.every(w=>moneyFields(w,['plan','spent']))))return false;
  const month=value=>typeof value==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(value);
  if(v.settings.salaryMode==='manual'){
    const starts=v.settings.paydays;
    if(!Array.isArray(starts)||!starts.length||!starts.every((row,i)=>
      object(row)&&month(row.key)&&date(row.date)&&
      (!i||(row.date>starts[i-1].date&&row.key===shiftPeriodKey(starts[i-1].key,1)))))return false;
  }
  const nonnegative=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
  const birthdays=v.gifts?.birthdays;
  if(birthdays!=null&&(!Array.isArray(birthdays)||!birthdays.every(b=>
    object(b)&&typeof b.id==='string'&&/^[a-zA-Z0-9_-]+$/.test(b.id)&&typeof b.name==='string'&&b.name.trim()&&
    Number.isInteger(b.month)&&b.month>=1&&b.month<=12&&Number.isInteger(b.day)&&b.day>=1&&
    b.day<=new Date(2000,b.month,0).getDate()&&nonnegative(b.amountByn)&&Number.isSafeInteger(b.amountByn)&&
    month(b.fromKey)&&(b.untilKey==null||month(b.untilKey)&&b.fromKey<b.untilKey))))return false;
  const lastEnd=new Map();
  for(const b of [...(birthdays||[])].sort((a,b)=>a.fromKey.localeCompare(b.fromKey))){
    if(lastEnd.has(b.id)&&lastEnd.get(b.id)>b.fromKey)return false;
    lastEnd.set(b.id,b.untilKey||'9999-99');
  }
  if(v.settings.undatedGiftPeriod!=null&&!month(v.settings.undatedGiftPeriod))return false;
  if(Object.values(v.periods).some(p=>p.envelopeClosedOn!=null&&(!object(p.envelopeClosedOn)||!Object.values(p.envelopeClosedOn).every(date))))return false;
  if(Object.values(v.periods).some(p=>p.piggyGoalByn!=null&&!nonnegative(p.piggyGoalByn)||p.reserveTargetByn!=null&&!nonnegative(p.reserveTargetByn)||p.carryoverAmountByn!=null&&!nonnegative(p.carryoverAmountByn)||p.carryoverReserveByn!=null&&!nonnegative(p.carryoverReserveByn)))return false;
  if(Object.values(v.periods).some(p=>p.rescuePlan!=null&&(!object(p.rescuePlan)||!nonnegative(p.rescuePlan.dueByn)||!date(p.rescuePlan.startedOn)||(p.rescuePlan.signedMandatoryV1!=null&&typeof p.rescuePlan.signedMandatoryV1!=='boolean')||(p.rescuePlan.nextDate!==''&&!date(p.rescuePlan.nextDate))||!Array.isArray(p.rescuePlan.priorMandatoryIds)||!p.rescuePlan.priorMandatoryIds.every(id=>typeof id==='string'))))return false;
  if(v.savingsPlanning!=null){
    const p=v.savingsPlanning;
    if(!object(p)||!['byn','usd'].includes(p.currency)||!nonnegative(p.targetAmount)||typeof p.targetDate!=='string'||p.targetDate!==''&&!date(p.targetDate)||!object(p.monthly)||!Object.entries(p.monthly).every(([key,row])=>month(key)&&object(row)&&['byn','usd'].includes(row.currency)&&nonnegative(row.amount)&&(row.budgetByn==null||nonnegative(row.budgetByn))&&(row.rate==null||typeof row.rate==='number'&&Number.isFinite(row.rate)&&row.rate>0)))return false;
  }
  if(!money(v.account.balanceByn)||!Array.isArray(v.account.transactions)||!v.account.transactions.every(t=>moneyFields(t,['deltaByn'])&&date(t.date)&&(t.affectsAccountBalance==null||typeof t.affectsAccountBalance==='boolean')))return false;
  if(!v.payments.every(p=>moneyFields(p,['planned','paid'])&&/^\d{4}-(0[1-9]|1[0-2])$/.test(p.periodKey)))return false;
  if(!v.savings.every(t=>moneyFields(t,['amountUsd','amountByn','accountAmountByn'])&&date(t.date)))return false;
  const shopping=v.pet.shoppingList;
  if(shopping!=null&&(!Array.isArray(shopping)||new Set(shopping.map(x=>x?.id)).size!==shopping.length||
    !shopping.every(x=>object(x)&&typeof x.id==='string'&&x.id&&typeof x.title==='string'&&x.title.trim()&&
      (x.amount==null||nonnegative(x.amount)&&x.amount>0))))return false;
  return money(v.pet.balanceByn)&&Array.isArray(v.pet.transactions)&&Array.isArray(v.pet.needs);
}


// Receipt parsing produces a draft only. Applying stock requires explicit approval.
const RECEIPT_LIMIT=200;
const receiptNormalize=s=>String(s||'').toLocaleLowerCase('ru').replaceAll('ё','е').replace(/\s+/g,' ').trim();
const RECEIPT_ALIASES=[
 ['Молоко 2.5%',/\bmilk\b|молоко/i,/овсян|миндал|кокос|растительн|соев/i],
 ['Яйца',/яйц|\beggs?\b/i],['Шампиньоны',/шампин|champignon|mushroom/i,/маринован|консерв/i],
 ['Сыр полутвёрдый',/сыр.*(?:российск|голландск|гауда|тильзит|полутверд)|\bcheese\b/i,/плавлен|творожн|сырок|соус/i],
 ['Ветчина',/ветчин|\bham\b/i,/пицц|сэндвич|салат/i],['Картофель',/картоф|\bpotato/i,/чипс|пюре|фри/i],
 ['Куриное филе',/(?:курин|куриц).*филе|филе.*(?:курин|куриц)|chicken breast/i,/фарш|котлет/i],
 ['Фарш птицы, около 8% жира',/фарш.*(?:птиц|курин|индей)|(?:птиц|курин|индей).*фарш/i],
 ['Творог рассыпчатый 5%',/творог/i,/сырок|масса|десерт/i],['Йогурт натуральный 2%',/йогурт.*(?:натурал|без сахар)|натурал.*йогурт/i,/питьев|клубнич|десерт/i],
 ['Огурцы',/огурц/i,/маринован|солен/i],['Помидоры',/помидор|томаты свеж/i],['Капуста белокочанная',/капуст.*белокочан|белокочан.*капуст/i],
 ['Морковь',/морков/i,/по-корейск/i],['Лук репчатый',/лук.*репчат|репчат.*лук/i],['Рис',/(?:^|\s)рис(?:\s|$|,)/i,/каша|готов|смесь/i],
 ['Макароны',/макарон|спагетти|пенне|фузилли/i],['Мука',/мука.*пшенич|пшенич.*мука/i],['Лаваш тонкий',/лаваш/i,/рулет|начинк/i],
 ['Хлеб для тостов',/хлеб.*тост|тост.*хлеб/i],['Брокколи замороженная',/брокколи/i,/суп|смесь|соус/i],['Нут консервированный без жидкости',/нут.*консерв|консерв.*нут/i],
 ['Яблоки',/яблок/i,/сок|пюре|повидл|компот|пирог/i],['Банан без кожуры',/банан/i,/йогурт|сок|молок/i],['Груша',/груш/i,/сок|пюре|компот/i]
];
function receiptMatchProduct(name,products){
 const text=receiptNormalize(name);
 const exact=products.filter(p=>text===receiptNormalize(p.name)||text.startsWith(receiptNormalize(p.name)+' '));
 if(exact.length===1&&!RECEIPT_ALIASES.some(([canonical,,reject])=>canonical===exact[0].name&&reject?.test(text)))return exact[0];
 const aliases=RECEIPT_ALIASES.filter(([,pattern,reject])=>pattern.test(text)&&!reject?.test(text));
 const candidates=products.filter(p=>aliases.some(([canonical])=>receiptNormalize(p.name)===receiptNormalize(canonical)));
 return candidates.length===1?candidates[0]:null;
}
function receiptAmount(text,product){
 if(/-\s*\d+(?:[.,]\d+)?\s*(?:кг|гр|г|мл|л|шт|kg|ml|g|l|pcs?)(?=\s|$|[^а-яa-z])|[xх×*]\s*-\d/i.test(text))return {quantity:null,unit:product?.unit||'g',warning:'Отрицательное количество: проверь возврат. Автоматического пополнения не будет.'};
 const cleaned=text.replaceAll(',', '.'),mass=cleaned.match(/(\d+(?:\.\d+)?)\s*(кг|kg|г\.?|гр\.?|g|мл|ml|л|l)(?=\s|$|[^а-яa-z])/i);
 const countMatch=cleaned.match(/(?:кг|гр|г|мл|л|шт\.?|pcs?|kg|ml|g|l)\s*[xх×*]\s*(\d{1,3})(?![.\d])/i)||cleaned.match(/(?:кол(?:ичество|[.-]во)?\s*[:=]?\s*)(\d{1,3})(?![.\d])/i);
 const pieces=cleaned.match(/(\d{1,3})\s*(?:шт\.?|pcs?)(?=\s|$|[^a-zа-я])/i);
 const count=countMatch?Number(countMatch[1]):mass&&pieces?Number(pieces[1]):1;
 if(count<1||count>100)return {quantity:null,unit:product?.unit||'g',warning:'Проверь число упаковок'};
 if(mass&&product?.name==='Банан без кожуры')return {quantity:null,unit:'g',warning:'В чеке обычно вес с кожурой. Укажи вес мякоти вручную.'};
 if(mass&&product?.name==='Нут консервированный без жидкости'&&!/без жидкост|слит|drained/i.test(text))return {quantity:null,unit:'g',warning:'Нужен вес нута без жидкости, а не вес банки. Проверь упаковку и укажи вручную.'};
 if(mass){const unit=mass[2].toLowerCase().replace('.',''),volume=['мл','ml','л','l'].includes(unit),basis=['кг','kg','л','l'].includes(unit)?1000:1,quantity=Math.round(Number(mass[1])*basis*count*100)/100;
  if(product&&product.unit!==(volume?'ml':'g'))return {quantity:null,unit:product.unit,warning:'В чеке другая единица: укажи количество в единицах продукта'};
  return {quantity:quantity>0&&quantity<=1e7?quantity:null,unit:volume?'ml':'g',warning:count>1?`Учтено упаковок: ${count}. Проверь общий вес / объём.`:''};
 }
 if(pieces&&product?.name==='Яйца')return {quantity:Number(pieces[1])*count*50,unit:'g',warning:'Оценка: одно яйцо ≈ 50 г без скорлупы. Проверь количество.'};
 return {quantity:null,unit:product?.unit||'g',warning:'Вес или объём не распознан. Укажи вручную; цена не используется как вес.'};
}
function receiptDraftRow(rawName,products,index){
 const product=receiptMatchProduct(rawName,products),amount=receiptAmount(rawName,product);
 return {id:'row-'+index,rawName:rawName.slice(0,600),name:rawName.replace(/\s+\d.*$/,'').slice(0,200),productId:product?.id||'',...amount,selected:!!product&&amount.quantity>0};
}
function receiptParse(input,products){
 if(typeof input!=='string'||input.length>200000)throw new Error('Слишком много текста. Загрузи один чек или часть списка.');
 const trimmed=input.trim();if(!trimmed)return [];
 if(/(?:^|\n)\s*(?:(?:кассовый\s+)?чек\s+возврата|возврат\s+прихода)/i.test(trimmed))throw new Error('Это чек возврата. Исправь остатки вручную; он не должен пополнять запасы.');
 if(/^[\[{]/.test(trimmed)){
  let parsed;try{parsed=JSON.parse(trimmed);}catch{throw new Error('Не удалось прочитать JSON чека');}
  const items=Array.isArray(parsed)?parsed:parsed.items||parsed.products||parsed.positions;
  if(!Array.isArray(items)||items.length>RECEIPT_LIMIT)throw new Error('В JSON нужен список items с name, quantity и unit.');
  return items.filter(i=>i&&typeof (i.name||i.title)==='string').map((i,n)=>{
   const title=i.name||i.title,unit=String(i.unit||''),q=Number(i.quantity),count=Number(i.count||1),pack=Number(i.packSize);
   const text=title+(Number.isFinite(pack)&&pack>0?' '+pack+' '+unit:Number.isFinite(q)&&q>0&&unit?' '+q+' '+unit:'')+(count>1?' x '+count:'');
   const row=receiptDraftRow(text,products,n);row.rawName=title;
   if(!(Number.isFinite(q)&&q>0&&unit)&&!(pack>0&&unit)){row.quantity=null;row.selected=false;row.warning='Укажи вес или объём вручную';}return row;
  });
 }
 const rawLines=trimmed.split(/\r?\n/);const separator=rawLines[0].includes(';')?';':rawLines[0].includes('\t')?'\t':',';
 const csvCells=line=>{const out=[];let value='',quoted=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'){if(quoted&&line[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}else if(c===separator&&!quoted){out.push(value.trim());value='';}else value+=c;}out.push(value.trim());return out;};
 const headers=csvCells(rawLines[0]).map(receiptNormalize),nameIndex=headers.findIndex(x=>['name','title','наименование','товар','продукт'].includes(x)),quantityIndex=headers.findIndex(x=>['quantity','количество','вес'].includes(x)),unitIndex=headers.findIndex(x=>['unit','единица','ед'].includes(x));
 if(nameIndex>=0&&quantityIndex>=0&&unitIndex>=0){return receiptParse(JSON.stringify({items:rawLines.slice(1).filter(x=>x.trim()).map(line=>{const cells=csvCells(line);return {name:cells[nameIndex],quantity:Number(String(cells[quantityIndex]).replace(',','.')),unit:cells[unitIndex]};})}),products);}
 const lines=trimmed.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<\/(?:p|div|li|tr|h\d)>|<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').split(/\r?\n/).map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean);
 const skip=/^(?:итого|всего|к оплате|кассир|скидка|бонус|адрес|телефон|инн|унп|чек|доставка|оплата|номер заказа|заказ\s*№|магазин|штрихкод|банковск|наличн|безналич|сдача|подытог|итог|total|subtotal|payment|www\.|https?:|[\d\s:./-]+$)/i;
 const rows=[];
 for(let i=0;i<lines.length;i++){
  let line=lines[i];if(/^\d+(?:[.,]\d+)?\s*(?:BYN|BR|руб\.?|р\.?|ƃ|₽)\s*$/i.test(line))continue;if(skip.test(line)||!/[а-яa-z]{3}/i.test(line)||line.length<3)continue;
  // Weight/count and fiscal arithmetic often sit on the following one or two lines.
  for(let n=0;n<3&&i+1<lines.length;n++){const next=lines[i+1];if(/^(?:\d+(?:[.,]\d+)?\s*(?:кг|г|гр|мл|л|шт|kg|g|ml|l|pc)|[xх×*]\s*\d|кол(?:ичество|[.-]во)?\s*[:=])/i.test(next)){line+=' '+next;i++;}else break;}
  rows.push(receiptDraftRow(line,products,rows.length));if(rows.length>RECEIPT_LIMIT)throw new Error('В списке больше 200 строк. Загрузи один чек.');
 }
 return rows;
}
function receiptValidDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
function validateReceiptHistory(history){return Array.isArray(history)&&history.length<=200&&history.every(r=>r&&Array.isArray(r.fingerprints)&&r.fingerprints.length>0&&r.fingerprints.length<=2&&r.fingerprints.every(f=>typeof f==='string'&&/^[a-f0-9]{64}$/.test(f))&&receiptValidDate(r.weekKey)&&new Date(r.weekKey).getUTCDay()===1&&receiptValidDate(r.date)&&Number.isInteger(r.count)&&r.count>0&&r.count<=200);}
function receiptWasImported(data,fingerprints){return (data.receiptImports||[]).some(r=>r.fingerprints.some(f=>fingerprints.includes(f)));}
async function receiptFingerprint(value){const bytes=typeof value==='string'?new TextEncoder().encode(receiptNormalize(value)):value;return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');}
function receiptApply(data,weekKey,draft,{approved=false,allowDuplicate=false,fingerprints=[],date,idFactory}={}){
 if(!approved)throw new Error('Сначала проверь строки и подтверди добавление.');
 if(!Array.isArray(draft)||draft.length>200)throw new Error('Некорректный список покупок');
 if(receiptWasImported(data,fingerprints)&&!allowDuplicate)throw new Error('Этот чек уже добавлялся. Подтверди повторное добавление отдельно.');
 const rows=draft.filter(r=>r.selected);if(!rows.length)throw new Error('Выбери хотя бы один продукт');
 const products=structuredClone(data.products),pantry={...(data.weeks[weekKey]?.pantry||{})};let sequence=0;
 for(const row of rows){
  if(!Number.isFinite(row.quantity)||row.quantity<=0||row.quantity>1e7||!['g','ml'].includes(row.unit))throw new Error('Проверь количество в каждой выбранной строке');
  let product=products.find(p=>p.id===row.productId);
  if(row.productId==='__new__'){
   const name=String(row.name||'').trim();if(!name||name.length>200)throw new Error('Укажи название нового продукта');
   product=products.find(p=>receiptNormalize(p.name)===receiptNormalize(name)&&p.unit===row.unit);
   if(!product){let id;do{id=idFactory?idFactory():'receipt-product-'+Date.now()+'-'+sequence++;}while(products.some(p=>p.id===id));product={id,name,unit:row.unit,nutrition:{kcal:null,protein:null,fat:null,carbs:null},price:null,note:'Добавлен из покупки. КБЖУ нужно заполнить отдельно.'};products.push(product);}
  }
  if(!product||product.unit!==row.unit)throw new Error('Выбери продукт и проверь его единицу измерения');
  pantry[product.id]=Math.round(((pantry[product.id]||0)+row.quantity)*100)/100;if(pantry[product.id]>1e9)throw new Error('Слишком большое количество');
 }
 if(products.length>2000)throw new Error('В книге уже слишком много продуктов');
 const history=[...(data.receiptImports||[]),{fingerprints:[...new Set(fingerprints)],weekKey,date,count:rows.length}].slice(-200);
 if(!validateReceiptHistory(history)||!data.weeks[weekKey])throw new Error('Проверь неделю и данные чека');
 // Commit only after every selected row and the duplicate check have passed.
 data.products=products;data.weeks[weekKey].pantry=pantry;data.receiptImports=history;
 return rows.length;
}


// Public catalogue estimates are independent of financial transactions and nutrition values.
const GROCERY_STORES={edostavka:{name:'Е-доставка',home:'https://edostavka.by/'},green:{name:'Green',home:'https://green-dostavka.by/'}};
const GROCERY_PRODUCT_NAMES={mushrooms:['шампиньоны'],cheese:['сыр полутвердый']};
const groceryName=s=>String(s).toLowerCase().replaceAll('ё','е').trim();
function groceryUrl(value,store){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname===new URL(GROCERY_STORES[store].home).hostname&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/product\/[a-zA-Z0-9_%.-]+\/?$/.test(u.pathname)?u.href:null;}catch{return null;}}
function validateGroceryOffer(o,store){return !!o&&typeof o==='object'&&groceryUrl(o.url,store)&&typeof o.title==='string'&&o.title.length>0&&o.title.length<500&&['g','ml'].includes(o.unit)&&['manual','catalog'].includes(o.origin)&&Number.isFinite(o.byn)&&o.byn>=0&&o.byn<1e6&&Number.isFinite(o.quantity)&&o.quantity>0&&o.quantity<1e7&&Number.isFinite(o.purchaseStep)&&o.purchaseStep>0&&o.purchaseStep<1e7&&(o.cardByn==null||Number.isFinite(o.cardByn)&&o.cardByn>=0&&o.cardByn<1e6)&&typeof o.checkedAt==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(o.checkedAt)&&Number.isFinite(Date.parse(o.checkedAt))&&new Date(o.checkedAt).toISOString().slice(0,10)===o.checkedAt;}
function validateGrocerySettings(g){return !!g&&typeof g==='object'&&!Array.isArray(g)&&['','edostavka','green','compare'].includes(g.store)&&typeof g.address==='string'&&g.address.length<=300&&typeof g.greenCard==='boolean';}
function validateGroceryProduct(p){return p.marketOffers==null||!!p.marketOffers&&typeof p.marketOffers==='object'&&!Array.isArray(p.marketOffers)&&Object.entries(p.marketOffers).every(([store,o])=>Object.hasOwn(GROCERY_STORES,store)&&validateGroceryOffer(o,store)&&o.unit===p.unit);}
function validateGroceryCatalogStatus(s){return !!s&&typeof s==='object'&&typeof s.attemptAt==='string'&&s.attemptAt.length<40&&Number.isFinite(Date.parse(s.attemptAt))&&Array.isArray(s.failedStores)&&s.failedStores.length<=2&&s.failedStores.every(k=>Object.hasOwn(GROCERY_STORES,k));}
function groceryApplyCatalog(data,feed){
 if(!feed||feed.version!==1||!Array.isArray(feed.offers)||feed.offers.length>500||!feed.offers.every(o=>Object.hasOwn(GROCERY_PRODUCT_NAMES,o.key)&&Object.hasOwn(GROCERY_STORES,o.store)&&validateGroceryOffer(o,o.store)&&o.origin==='catalog'))throw new Error('Некорректный каталог цен');
 if(feed.lastAttemptAt!=null){const status={attemptAt:feed.lastAttemptAt,failedStores:[...new Set((feed.failures||[]).map(f=>f.store).filter(k=>Object.hasOwn(GROCERY_STORES,k)))]};if(!validateGroceryCatalogStatus(status))throw new Error('Некорректная дата каталога');data.groceryCatalogStatus=status;}
 let count=0;
 for(const product of data.products){const key=Object.keys(GROCERY_PRODUCT_NAMES).find(k=>GROCERY_PRODUCT_NAMES[k].includes(groceryName(product.name)));if(!key)continue;
  for(const offer of feed.offers.filter(o=>o.key===key&&o.unit===product.unit)){
   const old=product.marketOffers?.[offer.store];if(old?.origin==='manual'||old&&old.checkedAt>offer.checkedAt)continue;
   product.marketOffers??={};product.marketOffers[offer.store]=structuredClone(offer);count++;
  }
 }
 return count;
}
function groceryOffer(data,product,store){const o=product.marketOffers?.[store];if(!validateGroceryOffer(o,store)||o.unit!==product.unit)return null;return {...o,byn:store==='green'&&data.grocery?.greenCard&&o.cardByn!=null?o.cardByn:o.byn};}
function groceryShopping(data,week,store){
 if(!store)return nutritionShopping(data,week);
 if(!Object.hasOwn(GROCERY_STORES,store))throw new Error('Выбери магазин');
 const products=data.products.map(p=>{const o=groceryOffer(data,p,store);return {...p,price:o?{quantity:o.quantity,purchaseStep:o.purchaseStep,byn:o.byn,status:'reference',date:o.checkedAt,source:GROCERY_STORES[store].name}:null};});
 const result=nutritionShopping({...data,products},week);
 result.rows=result.rows.map(row=>({...row,offer:row.product?groceryOffer(data,data.products.find(p=>p.id===row.id),store):null}));
 return {...result,knownTotal:Math.round(result.rows.reduce((sum,r)=>sum+(r.cost||0),0)*100)/100,missingCount:result.rows.filter(r=>r.cost==null).length,store};
}
function groceryPriceAge(offer,now=new Date()){
 if(!offer)return 'Нет цены';const age=Math.floor((now-new Date(offer.checkedAt+'T00:00:00'))/86400000);
 return age>2?'Цена устарела · '+offer.checkedAt:age<0?'Проверь дату цены · '+offer.checkedAt:'Проверено '+offer.checkedAt;
}


// Nutrition planning is deliberately separate from financial envelopes.
const NUTRIENTS=['kcal','protein','fat','carbs'];
const NUTRITION_MEALS={breakfast:'Завтрак',lunch:'Обед',dinner:'Ужин',snack:'Перекус',drink:'Напитки'};
function createNutrition(){return {version:1,profile:{targets:{kcal:null,protein:null,fat:null,carbs:null},budget:null,people:1,allergies:'',preferences:'',shop:'',prepMinutes:null},products:[],recipes:[],weeks:{},recipePreferences:{}};}
function nutritionWeekKey(date=new Date()){
 const d=typeof date==='string'?new Date(date+'T12:00:00'):new Date(date);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function nutritionDate(key,offset=0){const d=new Date(key+'T12:00:00');d.setDate(d.getDate()+offset);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function createNutritionWeek(){return {days:Array.from({length:7},()=>({breakfast:null,lunch:null,dinner:null,extras:[]})),pantry:{},bought:[],prepared:[],preparedBases:[]};}
function nutritionEntries(week){return week.days.flatMap(day=>[day.breakfast,day.lunch,day.dinner,...day.extras].filter(Boolean));}
function nutritionRound(value){return Math.round((value+Number.EPSILON)*100)/100;}
function nutritionRecipeTotals(data,recipe,servings=1){
 const totals={kcal:0,protein:0,fat:0,carbs:0,cost:0};
 for(const ingredient of recipe.ingredients){
  const product=data.products.find(p=>p.id===ingredient.productId),quantity=ingredient.quantity*servings/recipe.portions;
  for(const key of NUTRIENTS){const value=product?.nutrition?.[key];if(value==null)totals[key]=null;else if(totals[key]!=null)totals[key]+=quantity/100*value;}
  if(!product?.price||product.price.byn==null)totals.cost=null;
  else if(totals.cost!=null)totals.cost+=quantity/product.price.quantity*product.price.byn;
 }
 // An empty ingredient list does not imply a calorie-free meal.
 if(!recipe.ingredients.length)for(const key of Object.keys(totals))totals[key]=null;
 return Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,v==null?null:nutritionRound(v)]));
}
function nutritionDayTotals(data,day){
 const entries=[day.breakfast,day.lunch,day.dinner,...day.extras].filter(Boolean),total={kcal:0,protein:0,fat:0,carbs:0,cost:0};
 for(const entry of entries){const recipe=data.recipes.find(r=>r.id===entry.recipeId);const part=recipe?nutritionRecipeTotals(data,recipe,entry.servings):null;for(const k of Object.keys(total)){if(!part||part[k]==null)total[k]=null;else if(total[k]!=null)total[k]+=part[k];}}
 return Object.fromEntries(Object.entries(total).map(([k,v])=>[k,v==null?null:nutritionRound(v)]));
}
function nutritionBatches(data,week){
 const grouped=new Map();for(const entry of nutritionEntries(week))grouped.set(entry.recipeId,(grouped.get(entry.recipeId)||0)+entry.servings);
 return [...grouped].map(([id,servings])=>({recipe:data.recipes.find(r=>r.id===id),servings})).filter(b=>b.recipe);
}
function nutritionShopping(data,week){
 const needed=new Map();
 for(const {recipe,servings} of nutritionBatches(data,week))for(const ingredient of recipe.ingredients)needed.set(ingredient.productId,(needed.get(ingredient.productId)||0)+ingredient.quantity/recipe.portions*servings);
 const rows=[...needed].map(([id,quantity])=>{
  const product=data.products.find(p=>p.id===id);if(!product)return {id,missing:true,quantity:nutritionRound(quantity),cost:null};
  const have=Math.max(0,Number(week.pantry[id])||0),toBuy=nutritionRound(Math.max(0,quantity-have)),pack=product.price?.quantity;
  // Round quantities first so floating point noise cannot add a whole pack.
  const step=product.price?.purchaseStep||pack;
  const packs=step?Math.ceil(nutritionRound(toBuy)/step):null;
  return {id,product,quantity:nutritionRound(quantity),have,toBuy,packs,purchased:step?nutritionRound(packs*step):toBuy,packaged:step===pack,cost:toBuy===0?0:packs!=null&&product.price.byn!=null?nutritionRound(packs*step/pack*product.price.byn):null};
 });
 return {rows,total:rows.some(r=>r.cost==null)?null:nutritionRound(rows.reduce((n,r)=>n+r.cost,0))};
}
function validateNutrition(value){
 const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x),text=x=>typeof x==='string'&&x.length<=20000;
 const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e9,positive=x=>finite(x)&&x>0,nullable=x=>x===null||finite(x);
 const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x)&&!['__proto__','prototype','constructor'].includes(x);
 const unique=rows=>Array.isArray(rows)&&rows.length<=2000&&rows.every(x=>object(x)&&id(x.id))&&new Set(rows.map(x=>x.id)).size===rows.length;
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&nutritionDate(x)===x;
 if(!object(value)||value.version!==1||!object(value.profile)||!unique(value.products)||!unique(value.recipes)||!object(value.weeks))return false;
 if(value.activeMenuKey!=null&&(typeof value.activeMenuKey!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.activeMenuKey)||Number.isNaN(Date.parse(value.activeMenuKey))||nutritionWeekKey(value.activeMenuKey)!==value.activeMenuKey||!Object.hasOwn(value.weeks,value.activeMenuKey)))return false;
 if(value.receiptImports!=null&&!validateReceiptHistory(value.receiptImports))return false;
 if(value.groceryCatalogStatus!=null&&!validateGroceryCatalogStatus(value.groceryCatalogStatus))return false;
 if(Object.values(value.weeks).some(w=>w&&w.planning!=null&&(!object(w.planning)||!['wishes','pantry'].includes(w.planning.mode)||!text(w.planning.wishes)||w.planning.wishes.length>500||!Number.isInteger(w.planning.startDay)||w.planning.startDay<0||w.planning.startDay>6||!Number.isInteger(w.planning.days)||w.planning.days<1||w.planning.startDay+w.planning.days>7||!nullable(w.planning.activeMinutes)||!Array.isArray(w.planning.avoidedProducts)||w.planning.avoidedProducts.some(id=>!value.products.some(p=>p.id===id)))))return false;
 if(value.grocery!=null&&!validateGrocerySettings(value.grocery)||!value.products.every(validateGroceryProduct))return false;
 const p=value.profile;if(!object(p.targets)||!NUTRIENTS.every(k=>nullable(p.targets[k]))||!nullable(p.budget)||!positive(p.people)||!nullable(p.prepMinutes)||!['allergies','preferences','shop'].every(k=>text(p[k])))return false;
 if(!value.products.every(p=>text(p.name)&&['g','ml'].includes(p.unit)&&object(p.nutrition)&&NUTRIENTS.every(k=>nullable(p.nutrition[k]))&&(p.price===null||object(p.price)&&positive(p.price.quantity)&&(p.price.purchaseStep==null||positive(p.price.purchaseStep))&&nullable(p.price.byn)&&['estimate','reference','confirmed'].includes(p.price.status)&&text(p.price.date)&&text(p.price.source))&&(p.note==null||text(p.note))))return false;
 const productIds=new Set(value.products.map(p=>p.id)),recipeIds=new Set(value.recipes.map(r=>r.id));
 if(!value.recipes.every(r=>text(r.title)&&Object.hasOwn(NUTRITION_MEALS,r.meal)&&positive(r.portions)&&Array.isArray(r.ingredients)&&r.ingredients.length<=200&&r.ingredients.every(i=>object(i)&&productIds.has(i.productId)&&positive(i.quantity))&&text(r.instructions)&&text(r.notes)&&nullable(r.minutes)&&typeof r.draft==='boolean'))return false;
 if(value.recipePreferences!=null&&(!object(value.recipePreferences)||Object.keys(value.recipePreferences).length>2000||!Object.entries(value.recipePreferences).every(([key,v])=>id(key)&&['liked','complex','hidden'].includes(v))))return false;
 if(value.recipes.some(r=>r.activeMinutes!=null&&!finite(r.activeMinutes)||r.prepBaseId!=null&&!NUTRITION_PREP_BASES.some(b=>b.id===r.prepBaseId)||r.sourceRecipeId!=null&&!id(r.sourceRecipeId)))return false;
 const entry=x=>x===null||object(x)&&recipeIds.has(x.recipeId)&&positive(x.servings);
 if(Object.keys(value.weeks).length>1000)return false;
 return Object.entries(value.weeks).every(([key,w])=>date(key)&&nutritionWeekKey(key)===key&&object(w)&&Array.isArray(w.days)&&w.days.length===7&&w.days.every(d=>object(d)&&['breakfast','lunch','dinner'].every(k=>entry(d[k]))&&Array.isArray(d.extras)&&d.extras.length<=30&&d.extras.every(x=>x!==null&&entry(x)))&&object(w.pantry)&&Object.entries(w.pantry).every(([id,n])=>productIds.has(id)&&finite(n))&&Array.isArray(w.bought)&&w.bought.every(id=>productIds.has(id))&&(w.preparedBases==null||Array.isArray(w.preparedBases)&&w.preparedBases.every(id=>NUTRITION_PREP_BASES.some(b=>b.id===id)))&&Array.isArray(w.prepared)&&w.prepared.every(id=>recipeIds.has(id)));
}

function nutritionDayStatus(data,day){
 const totals=nutritionDayTotals(data,day),targets=data.profile.targets;
 const complete=['breakfast','lunch','dinner'].every(key=>!!day[key]);
 const calorieDelta=totals.kcal==null||!(targets.kcal>0)?null:nutritionRound(totals.kcal-targets.kcal);
 const proteinMissing=totals.protein==null||!(targets.protein>0)?null:nutritionRound(Math.max(0,targets.protein-totals.protein));
 const known=NUTRIENTS.every(key=>totals[key]!=null);
 return {totals,complete,calorieDelta,proteinMissing,known,fits:complete&&known&&nutritionMacroFit(totals,targets)};
}
function nutritionReplaceMeal(day,meal,extraIndex,entry){
 const copy={...day,extras:[...day.extras]};
 if(meal==='extra'){if(extraIndex==null)copy.extras.push(entry);else copy.extras[extraIndex]=entry;}else copy[meal]=entry;
 return copy;
}
// Simulate opened packs chronologically. Future meals cannot create leftovers
// in the past, and an earlier leftover is consumed before opening another pack.
function nutritionRecentLeftovers(data,week,dayIndex,meal='breakfast',extraIndex=null){
 const products=new Map(data.products.map(p=>[p.id,p])),recipes=new Map(data.recipes.map(r=>[r.id,r]));
 const lots=new Map(Object.entries(week.pantry).map(([id,amount])=>[id,[{amount,opened:null}]]));
 const consume=(entry,day)=>{
  const recipe=recipes.get(entry?.recipeId);if(!recipe)return;
  for(const i of recipe.ingredients){
   let need=nutritionRound(i.quantity/recipe.portions*entry.servings);const stock=lots.get(i.productId)||[];
   for(const lot of stock){const used=Math.min(need,lot.amount);lot.amount=nutritionRound(lot.amount-used);need=nutritionRound(need-used);if(need<=0)break;}
   if(need>0){const product=products.get(i.productId),step=product?.price?.purchaseStep||product?.price?.quantity;
    if(step>0){const purchased=Math.ceil(need/step)*step;stock.push({amount:nutritionRound(purchased-need),opened:day});}}
   lots.set(i.productId,stock);
  }
 };
 for(let d=0;d<=dayIndex;d++){
  const day=week.days[d];for(const key of ['breakfast','lunch','dinner']){
   if(d===dayIndex&&key===meal)return recent();consume(day[key],d);
  }
  for(let j=0;j<day.extras.length;j++){if(d===dayIndex&&meal==='extra'&&j===extraIndex)return recent();consume(day.extras[j],d);}
 }
 return recent();
 function recent(){
  return [...lots].flatMap(([id,stock])=>stock.filter(l=>l.amount>0&&l.opened!=null&&dayIndex-l.opened>=1&&dayIndex-l.opened<=2).map(l=>({productId:id,quantity:l.amount,day:l.opened,product:products.get(id)})));
 }
}
function nutritionGoalScore(totals,targets){
 if(NUTRIENTS.some(key=>totals[key]==null))return 1e6;
 let score=0;
 if(targets.kcal>0)score+=Math.abs(totals.kcal-targets.kcal)/100;
 if(targets.protein>0)score+=Math.max(0,targets.protein-totals.protein)*10+Math.abs(totals.protein-targets.protein)/targets.protein;
 for(const key of ['fat','carbs'])if(targets[key]>0)score+=Math.abs(totals[key]-targets[key])/targets[key]*2;
 return score;
}
// A recommendation label means all configured macro targets fit, not just calories.
function nutritionMacroFit(totals,targets){
 if(!(targets.kcal>0)||!(targets.protein>0)||!NUTRIENTS.every(k=>Number.isFinite(totals[k])))return false;
 return Math.abs(nutritionRound(totals.kcal-targets.kcal))<=100&&totals.protein>=targets.protein&&['fat','carbs'].every(k=>targets[k]==null||Math.abs(totals[k]-targets[k])<=Math.max(.1,targets[k]*.1)+1e-8);
}
function nutritionReadyAfter(data,week,recipe,dayIndex,meal,extraIndex){
 const slots=[];for(let d=dayIndex;d<7;d++){
  const day=week.days[d];for(const k of ['breakfast','lunch','dinner'])if(d>dayIndex||(meal!=='extra'&&['breakfast','lunch','dinner'].indexOf(k)>=['breakfast','lunch','dinner'].indexOf(meal)))slots.push(day[k]);
  day.extras.forEach((e,i)=>{if(d>dayIndex||meal!=='extra'||extraIndex!=null&&i>=extraIndex)slots.push(e);});
 }
 const scheduled=slots.some(e=>e?.recipeId===recipe.id);
 return {ready:scheduled&&week.prepared.includes(recipe.id),base:scheduled&&recipe.prepBaseId&&(week.preparedBases||[]).includes(recipe.prepBaseId)};
}
function nutritionStockReasons(data,week,recipe,quantities,reuse,dayIndex,meal,extraIndex){
 const pantry=[...quantities].flatMap(([id,need])=>{const product=data.products.find(p=>p.id===id),used=Math.min(need,Number(week.pantry[id])||0);return used>=10&&!/масло|сахар|чеснок|имбирь|корица|кофе|чай|соевый/i.test(product?.name||'')?[{productId:id,product,used:nutritionRound(used)}]:[];});
 const leftovers=reuse.filter(l=>week.bought.includes(l.productId)&&l.used>=10),prepared=nutritionReadyAfter(data,week,recipe,dayIndex,meal,extraIndex);
 const reasons=[];if(prepared.ready)reasons.push('Блюдо уже приготовлено');else if(prepared.base)reasons.push('Есть готовая заготовка');
 if(pantry.length)reasons.push('Есть дома: '+pantry.slice(0,3).map(p=>p.product.name.toLocaleLowerCase('ru')).join(', '));
 if(leftovers.length)reasons.push('Использует остатки купленных продуктов');
 return {pantry,prepared,leftovers,reasons};
}

function nutritionRecommendations(data,week,dayIndex,meal,extraIndex=null,{recipeFilter=()=>true,completionFilter=recipeFilter}={}){
 const day=week.days[dayIndex],targets=data.profile.targets,base=nutritionReplaceMeal(day,meal,extraIndex,null);
 if(meal==='extra')base.extras=base.extras.filter(Boolean);
 const leftovers=nutritionRecentLeftovers(data,week,dayIndex,meal,extraIndex),baseRecipeTotals=new Map(data.recipes.map(r=>[r.id,nutritionRecipeTotals(data,r)]));
 const options=data.recipes.filter(r=>recipeFilter(r)&&nutritionRecipeAllowed(data,r)&&(meal==='extra'?['snack','drink'].includes(r.meal):r.meal===meal));
 const empty=['breakfast','lunch','dinner'].filter(key=>key!==meal&&!base[key]);
 const multipliers=[.5,.75,1,1.25,1.5,2];
 const completionOptions=empty.map(key=>data.recipes.filter(r=>r.meal===key&&completionFilter(r)&&nutritionRecipeAllowed(data,r)&&NUTRIENTS.every(k=>baseRecipeTotals.get(r.id)[k]!=null)).flatMap(r=>multipliers.map(servings=>({recipeId:r.id,servings,meal:key}))));
 const completions=[];
 function combine(index,items){if(index===empty.length){completions.push(items);return;}for(const entry of completionOptions[index])combine(index+1,[...items,entry]);}
 if(empty.length<=2)combine(0,[]);if(!completions.length)completions.push([]);
 const baseTotal=nutritionDayTotals(data,base);
 return options.map(recipe=>{
  const unit=baseRecipeTotals.get(recipe.id);let best=null;
  for(const completion of completions){
   const other={...baseTotal};
   for(const item of completion){const t=baseRecipeTotals.get(item.recipeId);for(const k of Object.keys(other)){if(t[k]==null||other[k]==null)other[k]=null;else other[k]+=t[k]*item.servings;}}
   // Find a practical portion that meets both the calorie band and protein floor.
   let lower=.5,upper=2;
   if(targets.kcal>0&&unit.kcal>0&&other.kcal!=null){lower=Math.max(lower,(targets.kcal-100-other.kcal)/unit.kcal);upper=Math.min(upper,(targets.kcal+100-other.kcal)/unit.kcal);}
   if(targets.protein>0&&unit.protein>0&&other.protein!=null)lower=Math.max(lower,(targets.protein-other.protein)/unit.protein);
   const desired=targets.kcal>0&&unit.kcal>0&&other.kcal!=null?(targets.kcal-other.kcal)/unit.kcal:1;
   const portions=new Set([1,...multipliers]);
   if(lower<=upper){const floor=Math.ceil((lower-1e-8)*100)/100,ceiling=Math.floor((upper+1e-8)*100)/100;if(floor<=ceiling)portions.add(nutritionRound(Math.max(floor,Math.min(ceiling,desired))));}
   let idealLower=lower,idealUpper=upper;
   for(const key of ['fat','carbs'])if(targets[key]!=null&&other[key]!=null){const tolerance=Math.max(.1,targets[key]*.1);if(unit[key]>0){idealLower=Math.max(idealLower,(targets[key]-tolerance-other[key])/unit[key]);idealUpper=Math.min(idealUpper,(targets[key]+tolerance-other[key])/unit[key]);}else if(Math.abs(other[key]-targets[key])>tolerance)idealUpper=-1;}
   if(idealLower<=idealUpper){const lo=Math.ceil((idealLower-1e-8)*100)/100,hi=Math.floor((idealUpper+1e-8)*100)/100;if(lo<=hi)portions.add(nutritionRound(Math.max(lo,Math.min(hi,desired))));}
   for(const servings of portions){
    const totals={};for(const k of Object.keys(other))totals[k]=other[k]==null||unit[k]==null?null:nutritionRound(other[k]+unit[k]*servings);
    const complete=empty.length===completion.length;
    const feasible=complete&&NUTRIENTS.every(k=>totals[k]!=null)&&targets.kcal>0&&targets.protein>0&&Math.abs(nutritionRound(totals.kcal-targets.kcal))<=100&&totals.protein>=targets.protein;
    const macroFit=feasible&&nutritionMacroFit(totals,targets);
    const taste=nutritionRecipePreference(data,recipe);
    const score=nutritionGoalScore(totals,targets)+Math.abs(servings-1)*.15+(taste==='complex'?3:taste==='liked'?-1:0);
    if(!best||Number(macroFit)>Number(best.macroFit)||macroFit===best.macroFit&&(Number(feasible)>Number(best.feasible)||feasible===best.feasible&&score<best.score))best={servings,totals,completion,feasible,macroFit,score};
   }
  }
  const quantities=new Map();for(const i of recipe.ingredients)quantities.set(i.productId,(quantities.get(i.productId)||0)+i.quantity/recipe.portions*best.servings);
  const reuse=leftovers.filter(l=>quantities.has(l.productId)).map(l=>({...l,used:nutritionRound(Math.min(l.quantity,quantities.get(l.productId)))}));
  // Prioritise useful meal ingredients over tiny spice/dry-coffee leftovers.
  const reuseScore=reuse.reduce((n,l)=>n+(l.used>=10?Math.min(1,l.used/l.quantity)*( /фарш|мяс|куриц|говяд|индей|рыб|творог|сыр|гриб/i.test(l.product?.name||'')?3:1):0),0);
  const stock=nutritionStockReasons(data,week,recipe,quantities,reuse,dayIndex,meal,extraIndex);
  const reasons=[...(best.macroFit?[best.completion.length?'Подходит по КБЖУ с дополнением дня':'Подходит по КБЖУ']:[]),...stock.reasons];
  return {recipe,...best,reuse,reuseScore,stock,reasons,recommended:reasons.length>0};
 }).sort((a,b)=>Number(b.recommended)-Number(a.recommended)||Number(b.macroFit)-Number(a.macroFit)||Number(b.feasible)-Number(a.feasible)||Number(b.stock.prepared.ready||b.stock.prepared.base)-Number(a.stock.prepared.ready||a.stock.prepared.base)||(a.score-Math.min(1.5,a.reuseScore*.5))-(b.score-Math.min(1.5,b.reuseScore*.5))||a.recipe.title.localeCompare(b.recipe.title,'ru'));
}

function nutritionActiveMinutes(recipe){
 if(Number.isFinite(recipe.activeMinutes)&&recipe.activeMinutes>=0)return recipe.activeMinutes;
 const match=(recipe.notes||'').match(/Работа руками\s*[—–-]\s*(?:около\s*)?(\d+(?:[.,]\d+)?)\s*мин/i);
 return match?Number(match[1].replace(',','.')):recipe.minutes??null;
}
function nutritionRecipePreference(data,recipe){return data.recipePreferences?.[recipe.id]??data.recipePreferences?.[recipe.sourceRecipeId]??'';}
function nutritionSetPreference(data,recipeId,value){
 if(!data.recipes.some(r=>r.id===recipeId)||!['','liked','complex','hidden'].includes(value))throw new Error('Неизвестное блюдо или предпочтение');
 data.recipePreferences??={};if(value)data.recipePreferences[recipeId]=value;else delete data.recipePreferences[recipeId];
}
const NUTRITION_PRODUCT_ALIASES={картошка:'картоф',картошки:'картоф',картофель:'картоф',грибы:'шампин',грибами:'шампин',грибов:'шампин',шампиньоны:'шампин',яйца:'яйц',яйцо:'яйц',яиц:'яйц',курица:'курин',курицу:'курин',ветчина:'ветчин',сыр:'сыр',рис:'рис',макароны:'макарон',паста:'макарон',творог:'творог',овсянка:'овсян',молоко:'молок'};
function nutritionSearchText(value){return String(value||'').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();}
function nutritionTerms(value){return String(value||'').split(/[,;\s]+/).map(nutritionSearchText).filter(v=>v.length>1&&!['есть','дома','меня','хочу','что','без','люблю','нет'].includes(v));}
function nutritionProductMatches(product,term){const normalized=nutritionSearchText(term),needle=NUTRITION_PRODUCT_ALIASES[normalized]||normalized;return nutritionSearchText(product?.name).includes(needle);}
function nutritionRecipeAllowed(data,recipe){
 if(nutritionRecipePreference(data,recipe)==='hidden')return false;
 const exclusions=nutritionTerms(data.profile.allergies);
 return !recipe.ingredients.some(i=>exclusions.some(term=>nutritionProductMatches(data.products.find(p=>p.id===i.productId),term)));
}
function nutritionFindRecipes(data,week,{products='',maxActiveMinutes=null,meal='',limit=3}={}){
 const terms=nutritionTerms(products),stock=new Set(Object.entries(week?.pantry||{}).filter(([,n])=>n>0).map(([id])=>id));
 return data.recipes.filter(r=>nutritionRecipeAllowed(data,r)&&(!meal||r.meal===meal)).flatMap(recipe=>{
  const active=nutritionActiveMinutes(recipe);
  if(maxActiveMinutes!=null&&(active==null||active>maxActiveMinutes))return [];
  const ingredients=recipe.ingredients.map(i=>({...i,product:data.products.find(p=>p.id===i.productId)}));
  const matches=ingredients.filter(i=>terms.length?terms.some(term=>nutritionProductMatches(i.product,term)):stock.has(i.productId));
  if(terms.length&&!matches.length)return [];
  const preference=nutritionRecipePreference(data,recipe),liked=preference==='liked'?3:preference==='complex'?-4:0;
  const favorites=nutritionTerms(data.profile.preferences),taste=ingredients.filter(i=>favorites.some(term=>nutritionProductMatches(i.product,term))).length;
  const score=matches.length*10+liked+taste*.5-(active??120)/100;
  return [{recipe,active,matches,other:ingredients.filter(i=>!matches.includes(i)),score}];
 }).sort((a,b)=>b.score-a.score||a.recipe.title.localeCompare(b.recipe.title,'ru')).slice(0,Math.max(1,Math.min(50,limit)));
}
// Plan all requested meals atomically. Occupied slots need an explicit replacement choice.
function nutritionPlanMeals(data,weekKey,requests,{replace=false,newRecipes=[],replaceWeekExtras=false}={}){
 if(nutritionWeekKey(weekKey)!==weekKey||!Array.isArray(requests)||!requests.length||requests.length>21)return {ok:false,error:'Проверь неделю и список блюд'};
 const recipes=[...data.recipes,...newRecipes],known=new Map(recipes.map(r=>[r.id,r]));
 if(new Set(recipes.map(r=>r.id)).size!==recipes.length)return {ok:false,error:'Такой вариант блюда уже существует'};
 const before=data.weeks[weekKey]||createNutritionWeek(),next=structuredClone(before),conflicts=[],slots=new Set();
 if(replaceWeekExtras&&!replace&&before.days.some(day=>day.extras.some(Boolean)))return {ok:false,conflicts:[{meal:'extra'}],error:'В неделе уже есть перекусы. Для замены всего меню нужно разрешить замену.'};
 if(replaceWeekExtras)next.days.forEach(day=>{day.extras=[];});
 for(const item of requests){
  const {dayIndex,meal,recipeId,servings,extraIndex=null}=item;
  if(!Number.isInteger(dayIndex)||dayIndex<0||dayIndex>6||!['breakfast','lunch','dinner','extra'].includes(meal)||!known.has(recipeId)||!Number.isFinite(servings)||servings<=0)return {ok:false,error:'Проверь день, блюдо и число порций'};
  const day=next.days[dayIndex],entry={recipeId,servings};
  if(meal==='extra'){
   if(extraIndex!=null){if(!Number.isInteger(extraIndex)||extraIndex<0||extraIndex>=day.extras.length)return {ok:false,error:'Дополнительное блюдо не найдено'};const slot=dayIndex+':extra:'+extraIndex;if(slots.has(slot))return {ok:false,error:'Выбрана одна и та же дополнительная позиция'};slots.add(slot);conflicts.push({dayIndex,meal,extraIndex});day.extras[extraIndex]=entry;}
   else{if(day.extras.length>=30)return {ok:false,error:'В этом дне уже 30 дополнительных позиций'};day.extras.push(entry);}
  }else{
   const slot=dayIndex+':'+meal;
   if(slots.has(slot))return {ok:false,error:'Для одного приёма пищи выбрано несколько блюд'};
   slots.add(slot);
   if(day[meal])conflicts.push({dayIndex,meal});
   day[meal]=entry;
  }
 }
 if(conflicts.length&&!replace)return {ok:false,conflicts,error:'В выбранное время уже запланирована еда. Разреши замену или выбери другой день.'};
 const candidate={...data,recipes,weeks:{...data.weeks,[weekKey]:next}};
 if(!validateNutrition(candidate))return {ok:false,error:'Не удалось сохранить план. Проверь состав блюд.'};
 const oldShopping=nutritionShopping(data,before),shopping=nutritionShopping(candidate,next);
 next.bought=next.bought.filter(id=>(shopping.rows.find(r=>r.id===id)?.toBuy||0)<=(oldShopping.rows.find(r=>r.id===id)?.toBuy||0));
 const oldBatches=nutritionBatches(data,before),batches=nutritionBatches(candidate,next);
 next.prepared=next.prepared.filter(id=>(batches.find(b=>b.recipe.id===id)?.servings||0)<=(oldBatches.find(b=>b.recipe.id===id)?.servings||0));
 const oldShared=nutritionSharedPrep(data,before),shared=nutritionSharedPrep(candidate,next);
 next.preparedBases=(next.preparedBases||[]).filter(id=>(shared.find(g=>g.base.id===id)?.quantity||0)<=(oldShared.find(g=>g.base.id===id)?.quantity||0));
 if(newRecipes.length)data.recipes.push(...newRecipes);
 data.weeks[weekKey]=next;return {ok:true,shopping,conflicts};
}
function nutritionSubstituteRecipe(data,recipe,{ingredientIndex,productId,quantity,id,instructions=recipe.instructions,minutes=recipe.minutes}){
 const target=data.products.find(p=>p.id===productId);
 if(!recipe.ingredients[ingredientIndex]||!target||!Number.isFinite(quantity)||quantity<=0||typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||['__proto__','prototype','constructor'].includes(id)||data.recipes.some(r=>r.id===id))throw new Error('Проверь ингредиент и его количество');
 const original=data.products.find(p=>p.id===recipe.ingredients[ingredientIndex].productId);
 const ingredients=recipe.ingredients.map((i,index)=>index===ingredientIndex?{productId,quantity}:{...i});
 const combined=new Map();for(const i of ingredients)combined.set(i.productId,nutritionRound((combined.get(i.productId)||0)+i.quantity));
 const variant={...structuredClone(recipe),id,title:recipe.title+' · '+target.name,sourceRecipeId:recipe.sourceRecipeId||recipe.id,ingredients:[...combined].map(([productId,quantity])=>({productId,quantity})),instructions,minutes,notes:`Замена: ${original?.name||'ингредиент'} → ${target.name}. Количество и приготовление проверены при сохранении варианта.\n`+recipe.notes};
 delete variant.libraryKey;delete variant.catalogRevision;delete variant.prepBaseId;
 return variant;
}
// The bases add no ingredients: shopping uses the full raw amounts in each recipe exactly once.
const NUTRITION_PREP_BASES=[
  {
    "id": "mushrooms",
    "title": "Грибы на три блюда",
    "productKey": "mushrooms",
    "minutes": 30,
    "active": 10,
    "instructions": "Нарезать шампиньоны, разложить одним слоем на пергаменте без масла. Запекать при 200 °C 15–25 минут до готовности и испарения основной влаги. Разделить готовые грибы пропорционально сырому весу для каждого блюда. Масло из состава блюд использовать при завершении.",
    "dishes": [
      {
        "key": "b9",
        "minutes": 10,
        "active": 5,
        "instructions": "Прогреть свою порцию готовых грибов с маслом из состава. Разложить на хлебе, посыпать сыром и прогреть под крышкой 4–6 минут. Помидор нарезать перед подачей.",
        "composition": [
          {
            "name": "Хлеб для тостов",
            "unit": "g",
            "quantity": 60
          },
          {
            "name": "Шампиньоны",
            "unit": "g",
            "quantity": 120
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 35
          },
          {
            "name": "Помидоры",
            "unit": "g",
            "quantity": 100
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "breakfast"
      },
      {
        "key": "d9",
        "minutes": 15,
        "active": 8,
        "instructions": "Сварить макароны по упаковке. Пока они варятся, прогреть готовые грибы с маслом, ветчиной и чесноком. Муку размешать в холодном молоке, влить и готовить при слабом кипении 3–4 минуты. Добавить сыр и макароны, перемешать.",
        "composition": [
          {
            "name": "Макароны",
            "unit": "g",
            "quantity": 60
          },
          {
            "name": "Ветчина",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Шампиньоны",
            "unit": "g",
            "quantity": 150
          },
          {
            "name": "Молоко 2.5%",
            "unit": "ml",
            "quantity": 100
          },
          {
            "name": "Мука",
            "unit": "g",
            "quantity": 4
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 20
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          },
          {
            "name": "Чеснок",
            "unit": "g",
            "quantity": 3
          }
        ],
        "portions": 1,
        "meal": "dinner"
      },
      {
        "key": "d8",
        "minutes": 30,
        "active": 7,
        "instructions": "Разогреть духовку до 200 °C. В форму положить свою порцию готовых грибов и ветчину, добавить масло из состава. Муку размешать в холодном молоке с чесноком, залить форму и посыпать сыром. Запекать 15–20 минут до горячей середины. Подать с хлебом и огурцом.",
        "composition": [
          {
            "name": "Шампиньоны",
            "unit": "g",
            "quantity": 180
          },
          {
            "name": "Ветчина",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 25
          },
          {
            "name": "Молоко 2.5%",
            "unit": "ml",
            "quantity": 80
          },
          {
            "name": "Мука",
            "unit": "g",
            "quantity": 4
          },
          {
            "name": "Хлеб для тостов",
            "unit": "g",
            "quantity": 50
          },
          {
            "name": "Огурцы",
            "unit": "g",
            "quantity": 150
          },
          {
            "name": "Чеснок",
            "unit": "g",
            "quantity": 3
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "dinner"
      }
    ]
  },
  {
    "id": "potato",
    "title": "Картофель на три блюда",
    "productKey": "potato",
    "minutes": 30,
    "active": 10,
    "instructions": "Картофель нарезать кубиками около 1,5 см и отварить 12–18 минут до мягкости, слить воду. Разделить пропорционально сырому весу для каждого блюда. Масло, соусы и свежие овощи добавить при завершении.",
    "dishes": [
      {
        "key": "b6",
        "minutes": 15,
        "active": 7,
        "instructions": "Свою порцию готового картофеля прогреть на сковороде с маслом и ветчиной. Добавить яйца, посыпать сыром и довести под крышкой до полного схватывания белка и желтка. Подать с помидором.",
        "composition": [
          {
            "name": "Картофель",
            "unit": "g",
            "quantity": 180
          },
          {
            "name": "Ветчина",
            "unit": "g",
            "quantity": 50
          },
          {
            "name": "Яйца",
            "unit": "g",
            "quantity": 100
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 20
          },
          {
            "name": "Помидоры",
            "unit": "g",
            "quantity": 100
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "breakfast"
      },
      {
        "key": "b15",
        "minutes": 25,
        "active": 5,
        "instructions": "Разогреть духовку до 180 °C. Готовый картофель смешать с ветчиной в небольшой форме, посыпать сыром и прогреть 15 минут до горячей середины. Йогурт подать как соус, огурец нарезать отдельно.",
        "composition": [
          {
            "name": "Картофель",
            "unit": "g",
            "quantity": 250
          },
          {
            "name": "Ветчина",
            "unit": "g",
            "quantity": 100
          },
          {
            "name": "Йогурт натуральный 2%",
            "unit": "g",
            "quantity": 50
          },
          {
            "name": "Огурцы",
            "unit": "g",
            "quantity": 120
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 25
          }
        ],
        "portions": 1,
        "meal": "breakfast"
      },
      {
        "key": "d11",
        "minutes": 40,
        "active": 8,
        "instructions": "Разогреть духовку до 200 °C. Сырое филе нарезать кусочками 2–3 см, смешать с йогуртом и чесноком и запекать в небольшой форме 25–30 минут до 74 °C внутри. За 10 минут до конца добавить готовый картофель с маслом и прогреть вместе. Подать с огурцом.",
        "composition": [
          {
            "name": "Куриное филе",
            "unit": "g",
            "quantity": 180
          },
          {
            "name": "Йогурт натуральный 2%",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Чеснок",
            "unit": "g",
            "quantity": 5
          },
          {
            "name": "Картофель",
            "unit": "g",
            "quantity": 220
          },
          {
            "name": "Огурцы",
            "unit": "g",
            "quantity": 150
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "dinner"
      }
    ]
  },
  {
    "id": "chicken",
    "title": "Курица на три блюда",
    "productKey": "chicken",
    "minutes": 40,
    "active": 10,
    "instructions": "Филе нарезать кусочками 2–3 см, положить одним слоем в форму, добавить немного воды и накрыть фольгой. Запекать при 200 °C 25–30 минут до 74 °C внутри. Разделить пропорционально сырому весу. Соусы и масло из рецептов добавить при завершении.",
    "dishes": [
      {
        "key": "b4",
        "minutes": 30,
        "active": 8,
        "instructions": "Рис промыть и сварить по упаковке. На сковороде с маслом прогреть свою порцию готовой курицы, добавить рис и яйцо и готовить до полного схватывания яйца и горячей середины. Влить соевый соус. Подать с огурцом.",
        "composition": [
          {
            "name": "Рис",
            "unit": "g",
            "quantity": 40
          },
          {
            "name": "Яйца",
            "unit": "g",
            "quantity": 50
          },
          {
            "name": "Куриное филе",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Огурцы",
            "unit": "g",
            "quantity": 100
          },
          {
            "name": "Соевый соус SanBonsai классический",
            "unit": "g",
            "quantity": 10
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "breakfast"
      },
      {
        "key": "d1",
        "minutes": 15,
        "active": 10,
        "instructions": "Прогреть свою порцию готовой курицы с маслом до горячей середины. Нарезать капусту и огурец, смешать йогурт с чесноком. Подготовить достаточно большой кусок лаваша, положить курицу, овощи, соус и сыр. Свернуть, подвернув края, и подрумянить швом вниз.",
        "composition": [
          {
            "name": "Куриное филе",
            "unit": "g",
            "quantity": 130
          },
          {
            "name": "Лаваш тонкий",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Огурцы",
            "unit": "g",
            "quantity": 100
          },
          {
            "name": "Капуста белокочанная",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Йогурт натуральный 2%",
            "unit": "g",
            "quantity": 50
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 15
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          },
          {
            "name": "Чеснок",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "dinner"
      },
      {
        "key": "d6",
        "minutes": 30,
        "active": 10,
        "instructions": "Разогреть духовку до 200 °C. Грибы нарезать и готовить с маслом 8–10 минут до испарения жидкости. Лаваш положить на пергамент, смазать томатами. Добавить свою порцию готовой курицы, грибы и сыр. Запекать 5–8 минут до горячей середины, следить за краями лаваша.",
        "composition": [
          {
            "name": "Лаваш тонкий",
            "unit": "g",
            "quantity": 60
          },
          {
            "name": "Куриное филе",
            "unit": "g",
            "quantity": 150
          },
          {
            "name": "Шампиньоны",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Томаты протёртые без масла",
            "unit": "g",
            "quantity": 70
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 25
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "dinner"
      }
    ]
  }
];
function nutritionPrepOptions(data,baseId){
 const base=NUTRITION_PREP_BASES.find(b=>b.id===baseId);if(!base)return [];
 return base.dishes.flatMap(finish=>{
  const recipe=data.recipes.find(r=>r.libraryKey===finish.key);
  // Shared cooking instructions apply only to the unchanged library composition.
  if(!recipe||!nutritionRecipeAllowed(data,recipe)||recipe.prepBaseId||recipe.portions!==finish.portions||recipe.meal!==finish.meal||recipe.ingredients.length!==finish.composition.length)return [];
  const expected=finish.composition.map(i=>i.name+'|'+i.unit+'|'+i.quantity).sort();
  const actual=recipe.ingredients.map(i=>{const p=data.products.find(p=>p.id===i.productId);return (p?.name||'')+'|'+p?.unit+'|'+i.quantity;}).sort();
  if(expected.some((v,i)=>actual[i]!==v))return [];
  return [{recipe,finish}];
 });
}
function nutritionBuildPrepPlan(data,baseId,{dayIndex=0,servings=1,recipeIds=null,idPrefix='prep'}={}){
 const base=NUTRITION_PREP_BASES.find(b=>b.id===baseId);if(!base)throw new Error('Неизвестная заготовка');
 if(!Number.isInteger(dayIndex)||dayIndex<0||dayIndex>6||!Number.isFinite(servings)||servings<=0)throw new Error('Проверь день и количество порций');
 const options=nutritionPrepOptions(data,baseId).filter(x=>!recipeIds||recipeIds.includes(x.recipe.id));
 if(options.length<2)throw new Error('Выбери хотя бы два блюда');
 const recipes=[],requests=[],slots=new Set();
 for(const [index,{recipe,finish}] of options.entries()){
  let day=dayIndex+Math.floor(index/2);while(slots.has(day+':'+recipe.meal))day++;
  if(day>6)throw new Error('Для этих блюд не хватает дней в выбранной неделе');
  slots.add(day+':'+recipe.meal);
  const variant={...structuredClone(recipe),id:idPrefix+'-'+index,sourceRecipeId:recipe.id,prepBaseId:baseId,title:recipe.title+' · из заготовки',minutes:finish.minutes,activeMinutes:finish.active,instructions:finish.instructions,notes:'Основа: '+base.title+'. '+base.instructions+'\nРабота руками при завершении — около '+finish.active+' мин. Готовую основу разделить по небольшим контейнерам и убрать в холодильник (0–5 °C) в течение 1–2 часов. Использовать за 48 часов, оставшиеся порции заморозить после охлаждения. Размораживать в холодильнике. Разогревать только нужную порцию один раз до горячей середины. Рис готовить перед едой или охладить в течение часа и использовать за 24 часа. Количества в составе указаны до приготовления.'};
  delete variant.libraryKey;delete variant.catalogRevision;
  recipes.push(variant);requests.push({recipeId:variant.id,dayIndex:day,meal:recipe.meal,servings});
 }
 return {base,recipes,requests};
}
function nutritionSharedPrep(data,week){
 return NUTRITION_PREP_BASES.flatMap(base=>{
  const batches=nutritionBatches(data,week).filter(b=>b.recipe.prepBaseId===base.id);
  if(!batches.length)return [];
  const used=new Set(batches.flatMap(b=>b.recipe.ingredients.map(i=>i.productId)));
  const product=data.products.filter(p=>used.has(p.id)).find(p=>nutritionProductMatches(p,base.productKey==='mushrooms'?'грибы':base.productKey==='chicken'?'курица':'картошка'));
  const dishes=batches.map(b=>({...b,quantity:nutritionRound(b.recipe.ingredients.filter(i=>i.productId===product?.id).reduce((n,i)=>n+i.quantity,0)/b.recipe.portions*b.servings)}));
  return [{base,product,dishes,quantity:nutritionRound(dishes.reduce((n,d)=>n+d.quantity,0)),prepared:(week.preparedBases||[]).includes(base.id)}];
 });
}


const {loadPersistentState,savePersistentState,clearPersistentState}=(()=>{

const DB_NAME='personal-budget-private-v1';
const STORE='state';
const KEY='app';
const FALLBACK_KEY='personal-budget-private-v1-state';
const STORAGE_KIND='moi-dengi-storage';
let lastRevision=0, databaseWasReachable=false;

function openDB(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE);};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
function storedValue(value){
  if(value?.kind===STORAGE_KIND)return {state:value.state,revision:Number(value.revision)||0};
  if(!value)return null;
  const {__storageRevision=0,__storageDeleted=false,...state}=value;
  return {state:__storageDeleted?null:state,revision:Number(__storageRevision)||0};
}
function readDatabaseWithDeadline(){
  // Give an unresponsive IndexedDB a deadline on launch. The pending read may
  // finish later; it never writes. If there is no fallback copy, do not seed
  // over a store we could not read.
  let timer;
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('IndexedDB read timeout')),6000);});
  return Promise.race([readDatabase(),deadline]).finally(()=>clearTimeout(timer));
}
async function readDatabase(){
  const db=await openDB();
  try{
    return await new Promise((resolve,reject)=>{
      const transaction=db.transaction(STORE,'readonly');
      const request=transaction.objectStore(STORE).get(KEY);
      request.onsuccess=()=>resolve(request.result||null);
      request.onerror=()=>reject(request.error);
      transaction.onabort=()=>reject(transaction.error||new Error('Хранилище недоступно'));
    });
  }finally{db.close();}
}
function storageConflict(){
  return Object.assign(new Error('Данные уже изменены в другом окне.'),{code:'storage-conflict'});
}
function readFallback(){
  try{return storedValue(JSON.parse(localStorage.getItem(FALLBACK_KEY)||'null'));}catch{return null;}
}
function newestValue(database,fallback){
  return [database,fallback].filter(Boolean).sort((a,b)=>b.revision-a.revision)[0]||null;
}
function checkedValue(snapshot,newest,expected){
  if((newest?.revision||0)!==expected)throw storageConflict();
  const revision=Math.max(Date.now(),expected+1);
  return snapshot?{...snapshot,__storageRevision:revision}:{__storageRevision:revision,__storageDeleted:true};
}
async function writeDatabaseChecked(snapshot,expected){
  const db=await openDB();
  try{
    return await new Promise((resolve,reject)=>{
      // Serializes the revision read and the write across every connection,
      // including browsers in which the localStorage mirror is unavailable.
      const transaction=db.transaction(STORE,'readwrite');
      const store=transaction.objectStore(STORE),request=store.get(KEY);
      let value,conflict=null,checked=false;
      request.onsuccess=()=>{
        try{
          value=checkedValue(snapshot,newestValue(storedValue(request.result),readFallback()),expected);
          checked=true;
          store.put(value,KEY);
        }catch(error){
          conflict=error;
          transaction.abort?.();
          reject(error);
        }
      };
      request.onerror=()=>reject(request.error||new Error('Не удалось проверить сохранение'));
      transaction.oncomplete=()=>resolve(value);
      const failed=()=>reject(conflict||Object.assign(new Error('Не удалось сохранить данные'),{cause:transaction.error,revisionChecked:checked}));
      transaction.onerror=failed;
      transaction.onabort=failed;
    });
  }finally{db.close();}
}
async function loadState(){
  let database=null,readError=null;
  try{database=storedValue(await readDatabaseWithDeadline());databaseWasReachable=true;}catch(error){readError=error??new Error('Хранилище недоступно');}
  const newest=newestValue(database,readFallback());
  if(!newest&&readError)throw readError;
  lastRevision=newest?.revision||0;
  return newest?.state||null;
}
async function saveSnapshot(snapshot){
  const expected=lastRevision;
  let value;
  try{
    value=await writeDatabaseChecked(snapshot,expected);
  }catch(error){
    if(error?.code==='storage-conflict')throw error;
    // A failed transaction must not allow stale writes to its fallback.
    // Re-check the mirror and fail safely if the loaded revision can no longer
    // be seen and the database could not be checked.
    const fallback=readFallback();
    if((fallback?.revision||0)>expected)throw storageConflict();
    if(!error?.revisionChecked&&(databaseWasReachable||(fallback?.revision||0)!==expected))throw Object.assign(new Error('Не удалось проверить последнюю версию данных.'),{code:'storage-conflict'});
    value=checkedValue(snapshot,{revision:expected},expected);
    try{localStorage.setItem(FALLBACK_KEY,JSON.stringify(value));}
    catch{throw new Error('Оба локальных хранилища недоступны');}
    lastRevision=value.__storageRevision;
    return;
  }
  // The committed database is authoritative. Never mirror an older revision
  // over a newer mirror after another connection has already committed.
  try{
    if((readFallback()?.revision||0)<=value.__storageRevision)localStorage.setItem(FALLBACK_KEY,JSON.stringify(value));
  }catch{}
  lastRevision=value.__storageRevision;
  databaseWasReachable=true;
}
async function saveState(state){
  const snapshot=JSON.parse(JSON.stringify(state));
  // Web Locks also serialize the rare localStorage-only fallback path.
  const locks=globalThis.navigator?.locks;
  if(locks?.request)return locks.request(DB_NAME,()=>saveSnapshot(snapshot));
  return saveSnapshot(snapshot);
}
async function clearState(){
  // An empty copy with a revision prevents an unavailable, older store from
  // resurrecting deleted data after a later reload.
  await saveState(null);
}


return {loadPersistentState:loadState,savePersistentState:saveState,clearPersistentState:clearState};})();

// Personal collections are opt-in and stay in the existing local backup.
function newPersonal(){
  return {plans:[],wishes:Array.from({length:9},(_,i)=>({id:`wish-${i}`,title:'',emoji:'🎀',done:false})),wins:[]};
}
function validPersonal(value){
  if(value==null)return true;
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string';
  const unique=list=>new Set(list.map(x=>x?.id)).size===list.length;
  const steps=list=>Array.isArray(list)&&unique(list)&&list.every(s=>obj(s)&&str(s.id)&&str(s.title)&&typeof s.done==='boolean');
  return obj(value)&&Array.isArray(value.plans)&&unique(value.plans)&&value.plans.every(p=>obj(p)&&str(p.id)&&str(p.title)&&typeof p.done==='boolean'&&steps(p.steps)&&(p.previousStepDone==null||obj(p.previousStepDone)&&Object.values(p.previousStepDone).every(x=>typeof x==='boolean')))&&Array.isArray(value.wishes)&&value.wishes.length===9&&unique(value.wishes)&&value.wishes.every(w=>obj(w)&&str(w.id)&&str(w.title)&&str(w.emoji)&&typeof w.done==='boolean'&&(!w.done||!!w.title.trim())&&(w.planId==null||str(w.planId)))&&Array.isArray(value.wins)&&unique(value.wins)&&value.wins.every(w=>obj(w)&&str(w.id)&&str(w.title)&&str(w.date)&&str(w.emoji));
}
function personalWin(data,id,title,date,emoji='✨'){
  const old=data.wins.find(w=>w.id===id);
  if(old){old.title=title;return;}
  data.wins.unshift({id,title,date,emoji});
}
function personalSteps(plan,text,makeId){
  const available=[...(plan.steps||[])];
  plan.steps=String(text||'').split('\n').map(s=>s.trim()).filter(Boolean).map(title=>{
    const index=available.findIndex(s=>s.title===title);
    return index>=0?available.splice(index,1)[0]:{id:makeId(),title,done:false};
  });
  if(plan.steps.length)plan.done=plan.steps.every(step=>step.done);
}
function personalStepDone(data,plan,stepId,date){
  const step=plan.steps?.find(s=>s.id===stepId);if(!step||step.done)return;
  const previous=Object.fromEntries(plan.steps.map(s=>[s.id,!!s.done]));
  step.done=true;personalWin(data,`step:${plan.id}:${step.id}`,step.title,date,'🌷');
  if(plan.steps.every(s=>s.done)){
    plan.previousStepDone=previous;plan.done=true;
    const wish=data.wishes.find(w=>w.planId===plan.id);
    if(wish)wish.done=true;
    personalWin(data,`plan:${plan.id}`,plan.title,date,'🎀');
  }
}
function personalWishToggle(data,wish,plans,date){
  if(!wish.title.trim())return;
  const plan=plans.find(p=>p.id===wish.planId);wish.done=!wish.done;
  if(wish.done){
    if(plan){plan.previousStepDone=Object.fromEntries((plan.steps||[]).map(s=>[s.id,!!s.done]));for(const s of plan.steps||[])s.done=true;plan.done=true;}
    personalWin(data,plan?`plan:${plan.id}`:`wish:${wish.id}`,wish.title,date,'🎀');
  }else{
    const id=plan?`plan:${plan.id}`:`wish:${wish.id}`;data.wins=data.wins.filter(w=>w.id!==id);
    if(plan){plan.done=false;for(const s of plan.steps||[]){s.done=!!plan.previousStepDone?.[s.id];if(!s.done)data.wins=data.wins.filter(w=>w.id!==`step:${plan.id}:${s.id}`);}}
  }
}

function createPersonalController(api){
  const {esc,icon,uid,today,modal,closeModal,toast}=api;
  let tab='plans',detail='',expanded='',busy=false,timer=null,timerRemaining=300,timerRunning=false;
  const read=()=>api.state().life?.personal||newPersonal();
  const allPlans=()=>[...(api.state().life?.plans||[]),...read().plans];
  const planById=id=>allPlans().find(p=>p.id===id);
  const data=()=>{api.state().life??={};return api.state().life.personal??=newPersonal();};
  function stopTimer(){clearInterval(timer);timer=null;timerRunning=false;}
  function leave(){stopTimer();}
  async function change(action,message=''){
    if(busy)return false;busy=true;
    const before=structuredClone(api.state());
    try{action(data());await api.save();if(message)toast(message);return true;}
    catch(error){api.restore(before);api.render();return false;}
    finally{busy=false;}
  }
  const ideas=[
    ['🎧','Собрать плейлист'],['🌷','Купить себе цветы'],['🍓','Сделать десерт'],
    ['🎞️','Кино в одиночку'],['🫧','Вечер без планов'],['📸','Фотопрогулка'],
    ['🧋','Новое кафе'],['🎨','Рисовать под музыку'],['🪩','Танцы на кухне'],
    ['🍒','Пикник в парке'],['🎤','Караоке дома'],['💌','Отправить открытку'],
    ['📚','Зайти в книжный'],['🎀','Попробовать новый образ'],['🌇','Встретить закат'],
    ['🧁','Испечь кексы'],['🪴','Завести растение'],['🧩','Собрать пазл']
  ];
  const prompts=[['🦋','Попробовала новое'],['🌱','Начала с малого'],['🫧','Выбрала отдых'],['💬','Попросила помощи'],['🪩','Сделала по-своему'],['💐','Позаботилась о себе']];
  let ideaPage=0;
  const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  function renderPlans(){
    const items=allPlans(),active=items.filter(x=>!x.done),archive=items.filter(x=>x.done);
    const row=item=>`<button type="button" class="diary-plan-row" data-personal-plan="${esc(item.id)}"><span aria-hidden="true">${item.done?'🌷':'🎀'}</span><span><b>${esc(item.title)}</b></span>${icon('chevronRight',15)}</button>`;
    return `<div class="diary-plans-heading"><h2>Мои планы</h2>${active.length?`<button type="button" class="mini-icon" data-personal-new-plan aria-label="Добавить мой план">${icon('plus',20)}</button>`:''}</div>
      ${active.map(row).join('')||'<button type="button" class="dp-first" data-personal-new-plan>＋ Новый план</button>'}
      <button type="button" class="diary-plan-row diary-calendar-link" data-personal-calendar><span aria-hidden="true">📖</span><span><b>Ежедневник</b><small>Календарь и записи</small></span>${icon('chevronRight',15)}</button>
      ${archive.length?`<details class="dp-basket"><summary><span aria-hidden="true">🧺</span>Архив <small>${archive.length}</small>${icon('chevronRight',16)}</summary>${archive.map(row).join('')}</details>`:''}`;
  }
  function renderBingo(p){
    const hits=new Set(lines.filter(line=>line.every(i=>p.wishes[i].done)).flat());
    const empty=p.wishes.some(w=>!w.title);
    const cells=p.wishes.map((w,i)=>{
      const suggestion=ideas[i+9*ideaPage];
      const [emoji,title]=w.title?[w.emoji,w.title]:suggestion||['＋','Своё желание'];
      const action=w.title?'data-personal-wish="'+esc(w.id)+'"':'data-personal-idea="'+i+'"';
      return `<button type="button" class="diary-wish ${w.done?'done':''} ${w.title?'':'empty'} ${hits.has(i)?'dp-hit':''}" ${action} aria-label="${esc((w.title?'':'Идея · ')+title+(w.done?' · Сбылось':''))}">
        <span aria-hidden="true">${esc(emoji)}</span><span>${esc(title)}</span>${!w.title&&suggestion?'<i aria-hidden="true">+</i>':''}</button>`;
    }).join('');
    return `<div class="dp-intro"><div><h2>${hits.size?'Есть бинго!':'Бинго желаний'}</h2><p>Три сбывшихся желания в линию — бинго! По диагонали тоже считается.</p></div><img src="./assets/months/12.png" alt=""></div>
      <div class="dp-tools">${empty?`<span>${ideaPage===2?'Свои желания':'Пунктир — идеи'}</span><button type="button" data-personal-shuffle>${ideaPage===2?'Показать идеи':'Другие идеи'}</button>`:'<span>В желании есть кнопка «Сбылось»</span>'}</div>
      <div class="diary-bingo">${cells}</div>
      ${empty?`<div class="dp-tools"><button type="button" data-personal-custom>＋ Своё желание</button>${ideaPage!==2?'<button type="button" data-personal-hide-ideas>Скрыть идеи</button>':''}</div>`:''}
      <p class="dp-hint">${empty?'В клетке можно выбрать идею или вписать своё. ':''}Отметка «Сбылось» добавляет победу.</p>`;
  }
  function renderWins(p){
    return `<div class="dp-intro"><div><h2>Мои победы</h2><p>Завершённые шаги и сбывшиеся желания попадают сюда сами. Можно записать и свою маленькую радость.</p></div><img src="./assets/months/5.png" alt=""></div>
      <button class="dp-add" type="button" data-personal-new-win>${icon('plus',18)} Записать победу</button>
      <div class="dp-tools"><span>Идеи для записи</span></div>
      <div class="dp-prompts">${prompts.map(([emoji,title],i)=>`<button type="button" data-personal-prompt="${i}"><span aria-hidden="true">${emoji}</span>${title}</button>`).join('')}</div>
      ${p.wins.length?'<h3 class="dp-collection">Моя коллекция</h3>':''}
      ${p.wins.map(w=>{const plan=w.id.startsWith('plan:')?planById(w.id.slice(5)):null;return `<article class="diary-win-row"><span aria-hidden="true">${esc(w.emoji)}</span><div><b>${esc(w.title)}</b><small>${esc(w.date)}${plan&&!plan.done?' · План снова в работе':''}</small></div></article>`}).join('')}`;
  }
  function reopenPlan(p,plan){
    const wish=p.wishes.find(w=>w.planId===plan.id);
    if(wish)wish.done=false;
    plan.done=false;
    p.wins=p.wins.filter(w=>w.id!=='plan:'+plan.id);
    for(const step of plan.steps||[]){
      if(plan.previousStepDone)step.done=!!plan.previousStepDone[step.id];
      if(!step.done)p.wins=p.wins.filter(w=>w.id!=='step:'+plan.id+':'+step.id);
    }
    delete plan.previousStepDone;
  }
  function planEditor(plan=null,wishId=''){
    modal(plan?'Мой план':'Новый план',[{name:'title',label:'Что мне интересно',required:true,value:plan?.title||read().wishes.find(w=>w.id===wishId)?.title||''},{name:'steps',label:'Маленькие шаги — каждый с новой строки',type:'textarea',value:(plan?.steps||[]).map(s=>s.title).join('\n'),help:'Шаги можно добавить позже.'}],async values=>{
      const title=values.title.trim();if(!title)return;
      const id=plan?.id||uid();
      if(await change(p=>{
        const target=planById(id)||{id,title,done:false,steps:[]};
        target.title=title;personalSteps(target,values.steps,uid);
        if(!planById(id))p.plans.push(target);
        const wish=p.wishes.find(w=>w.id===wishId||w.planId===id);if(wish){wish.planId=id;wish.title=title;wish.done=!!target.done;}
        const win=p.wins.find(w=>w.id===`plan:${id}`);if(win)win.title=title;
      })){
        closeModal();detail=id;expanded=planById(id)?.steps?.[0]?.id||'';api.render();
      }
    });
  }
  function wishEditor(wish,idea){
    modal('Моя хотелка',[{name:'title',label:'Чего хочется',required:true,value:idea?.[1]||wish.title},{name:'emoji',label:'Значок',value:idea?.[0]||wish.emoji||'🎀'}],async values=>{
      const title=values.title.trim();if(!title)return;
      if(await change(p=>{const w=p.wishes.find(x=>x.id===wish.id);w.title=title;w.emoji=values.emoji.trim().slice(0,12)||'🎀';const plan=planById(w.planId);if(plan)plan.title=title;const win=p.wins.find(x=>x.id===(plan?`plan:${plan.id}`:`wish:${w.id}`));if(win)win.title=title;}))closeModal();
    });
  }
  function wishOpen(wish){
    if(!wish.title){wishEditor(wish);return;}
    modal(wish.title,[],null);
    const box=document.querySelector('#modalBody');
    document.querySelector('#modalSubmit').hidden=true;
    box.innerHTML=`<div class="diary-wish-actions"><button type="button" class="primary-button" data-personal-toggle-wish="${esc(wish.id)}">${wish.done?'Снять отметку':'Сбылось'}</button><button type="button" class="secondary-button" data-personal-wish-plan="${esc(wish.id)}">${wish.planId?'Открыть мой план':'Создать мой план'}</button><button type="button" class="text-button" data-personal-edit-wish="${esc(wish.id)}">Изменить хотелку</button></div>`;
  }
  function addWin(idea){modal('Моя победа',[{name:'title',label:'Что получилось',value:idea?.[1]||'',required:true},{name:'emoji',label:'Значок',value:idea?.[0]||'✨'},{name:'date',label:'Дата',type:'date',value:today(),required:true}],async values=>{
    if(!values.title.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(values.date))return;
    if(await change(p=>personalWin(p,uid(),values.title.trim(),values.date,values.emoji?.trim().slice(0,12)||'✨'),'В победах ♡'))closeModal();
  });}
  function smallerStep(plan,step){modal('Маленький шаг',[{name:'title',label:'Самый маленький вариант',required:true,value:step.title}],async values=>{
    const title=values.title.trim();if(!title)return;
    if(await change(()=>{const target=planById(plan.id)?.steps?.find(s=>s.id===step.id);if(target){target.originalTitle??=target.title;target.title=title;}}))closeModal();
  });}
  function timerStart(){stopTimer();if(timerRemaining<=0)timerRemaining=300;timerRunning=true;timer=setInterval(()=>{
    timerRemaining=Math.max(0,timerRemaining-1);const el=api.container()?.querySelector('[data-personal-clock]');if(el)el.textContent=clock();
    if(!el||timerRemaining===0){stopTimer();if(el){toast('Время таймера прошло');api.render();}}
  },1000);}
  const clock=()=>String(Math.floor(timerRemaining/60)).padStart(2,'0')+':'+String(timerRemaining%60).padStart(2,'0');
  function render(){
    const root=api.container();if(!root)return;
    root.classList.add('diary-personal');
    const p=read(),plan=planById(detail);
    if(plan){
      root.innerHTML=`<section class="diary-plan-detail"><div class="section-row"><button type="button" class="text-button" data-personal-back>‹ Мои планы</button><button type="button" class="mini-icon" data-personal-edit-plan="${esc(plan.id)}" aria-label="Изменить план">${icon('edit',18)}</button></div><h1>${esc(plan.title)}</h1><div class="diary-step-list">${(plan.steps||[]).map(s=>`<article class="diary-step"><button type="button" class="diary-step-toggle" data-personal-expand="${esc(s.id)}" aria-expanded="${expanded===s.id}"><span class="${s.done?'done':''}" aria-hidden="true">${s.done?'✓':'·'}</span><span>${esc(s.title)}</span>${icon(expanded===s.id?'arrowUp':'arrowDown',16)}</button>${expanded===s.id?`<div class="diary-step-body"><p>${esc(s.title)}</p>${s.done?'<p class="diary-step-saved">Готово ♡</p>':`<div class="diary-step-tools"><button type="button" data-personal-smaller="${esc(s.id)}">Сделать попроще</button><button type="button" data-personal-timer>${timer?'Убрать таймер':'Таймер на 5 минут'}</button></div>${timer?`<div class="diary-timer"><strong data-personal-clock>${clock()}</strong><button type="button" data-personal-pause aria-label="${timerRunning?'Пауза':'Продолжить'}">${icon(timerRunning?'minus':'plus',18)}</button></div>`:''}<button type="button" class="diary-step-done" data-personal-done="${esc(s.id)}">${icon('check',18)} Шаг готов</button>`}</div>`:''}</article>`).join('')}</div>${!plan.steps?.length?'<button type="button" class="secondary-button" data-personal-add-steps>Добавить маленький шаг</button>':''}${plan.done?'<button type="button" class="dp-first" data-personal-reopen>Вернуть в планы</button>':'<button type="button" class="text-button" data-personal-plan-finished>Отметить план выполненным</button>'}</section>`;
      return;
    }
    const tabs=[['plans','Планы'],['bingo','Бинго'],['wins','Победы']];
    const body=tab==='plans'?renderPlans():tab==='bingo'?renderBingo(p):renderWins(p);
    root.innerHTML=`<header class="diary-personal-heading"><h1>Моё</h1><button type="button" class="dp-directory" data-board="sections">Все разделы</button></header><div class="diary-personal-layout"><nav class="diary-tabs" aria-label="Мои коллекции">${tabs.map(([id,label])=>`<button type="button" data-personal-tab="${id}" ${tab===id?'aria-current="page"':''}>${label}</button>`).join('')}</nav><div class="diary-personal-content">${body}</div></div>`;
  }
  function bind(){document.addEventListener('click',async event=>{
    const button=event.target.closest('button');if(!button||!api.active())return;
    if(button.hasAttribute('data-personal-shuffle')){ideaPage=ideaPage===0?1:0;api.render();return;}
    if(button.hasAttribute('data-personal-hide-ideas')){ideaPage=2;api.render();return;}
    if(button.hasAttribute('data-personal-custom')){const w=read().wishes.find(x=>!x.title);if(w)wishEditor(w);return;}
    if(button.dataset.personalIdea!=null){
      const index=Number(button.dataset.personalIdea),wish=read().wishes[index];
      if(wish&&!wish.title)wishEditor(wish,ideas[index+9*ideaPage]);return;
    }
    if(button.dataset.personalPrompt!=null){addWin(prompts[Number(button.dataset.personalPrompt)]);return;}
    if(button.hasAttribute('data-personal-new-plan')){planEditor();return;}
    if(button.hasAttribute('data-personal-new-win')){addWin();return;}
    if(button.hasAttribute('data-personal-calendar')){leave();api.calendar();return;}
    if(button.hasAttribute('data-personal-back')){leave();detail='';expanded='';api.render();return;}
    if(button.dataset.personalTab){leave();tab=button.dataset.personalTab;detail='';api.render();return;}
    if(button.dataset.personalPlan){leave();detail=button.dataset.personalPlan;expanded='';api.render();return;}
    if(button.dataset.personalExpand){leave();expanded=expanded===button.dataset.personalExpand?'':button.dataset.personalExpand;api.render();return;}
    const plan=planById(detail);
    if(button.hasAttribute('data-personal-reopen')&&plan?.done){
      if(await change(p=>reopenPlan(p,plan))){leave();detail='';tab='plans';api.render();}return;
    }
    if(button.dataset.personalEditPlan){planEditor(planById(button.dataset.personalEditPlan));return;}
    if(button.hasAttribute('data-personal-add-steps')){planEditor(plan);return;}
    if(button.dataset.personalSmaller&&plan){const step=plan.steps.find(s=>s.id===button.dataset.personalSmaller);if(step)smallerStep(plan,step);return;}
    if(button.dataset.personalDone&&plan){leave();await change(p=>personalStepDone(p,planById(plan.id),button.dataset.personalDone,today()),'В победах ♡');return;}
    if(button.hasAttribute('data-personal-plan-finished')&&plan){leave();await change(p=>{const target=planById(plan.id);target.previousStepDone=Object.fromEntries((target.steps||[]).map(s=>[s.id,!!s.done]));target.done=true;for(const s of target.steps||[])s.done=true;const wish=p.wishes.find(w=>w.planId===target.id);if(wish)wish.done=true;personalWin(p,`plan:${target.id}`,target.title,today(),'🎀');},'В победах ♡');return;}
    if(button.hasAttribute('data-personal-timer')){if(timer)stopTimer();else{timerRemaining=300;timerStart();}api.render();return;}
    if(button.hasAttribute('data-personal-pause')){if(timerRunning){clearInterval(timer);timerRunning=false;}else timerStart();api.render();return;}
    const wishId=button.dataset.personalWish||button.dataset.personalEditWish||button.dataset.personalWishPlan||button.dataset.personalToggleWish;
    if(wishId){const wish=read().wishes.find(w=>w.id===wishId);if(!wish)return;
      if(button.dataset.personalEditWish){wishEditor(wish);return;}
      if(button.dataset.personalWishPlan){if(wish.planId&&planById(wish.planId)){closeModal();detail=wish.planId;expanded='';api.render();}else planEditor(null,wish.id);return;}
      if(button.dataset.personalToggleWish){if(await change(p=>personalWishToggle(p,p.wishes.find(w=>w.id===wishId),allPlans(),today()),wish.done?'Отметка снята':'В победах ♡'))closeModal();return;}
      wishOpen(wish);
    }
  });}
  return {render,bind,leave};
}


const mascotNum=value=>Number(value)||0;
const mascotCurrentPeriod=(data,day)=>periodKeyForDate(new Date(day+'T12:00:00'),data.settings);
function mascotIncomeRows(data,today){
 // Ledger entries keep their existing accounting dates. Where an extra
 // income date is recorded, display only that portion on its actual day.
 return (data.account?.transactions||[]).filter(t=>t.type==='income').flatMap(t=>{
   if(!t.extraIncomeDate||!mascotNum(t.extraIncomeDelta))return t.date===today?[t]:[];
   return [
     ...(t.date===today?[{deltaByn:mascotNum(t.deltaByn)-mascotNum(t.extraIncomeDelta)}]:[]),
     ...(t.extraIncomeDate===today?[{deltaByn:mascotNum(t.extraIncomeDelta)}]:[])
   ];
 });
}
const mascotNetIncome=rows=>rows.reduce((sum,row)=>sum+mascotNum(row.deltaByn),0);
function mascotFree(data,key){
 const period=data.periods?.[key];
 return period?liveFreeBalance(data,period):0;
}
function mascotSavingsGoalCrossed(before,after,key){
 const newSafety=mascotNum(after.safety?.amountUsd),oldSafety=mascotNum(before.safety?.amountUsd),goal=mascotNum(after.safety?.goalUsd);
 if(goal>0&&oldSafety<goal&&newSafety>=goal&&newSafety>oldSafety)return true;
 const budget=after.periods?.[key]?.mandatory;
 return [[budget?.savingsPlanUsd,periodSavingsDepositedUsd],[budget?.savingsPlanByn,periodSavingsDepositedByn]].some(([target,progress])=>{
   const limit=mascotNum(target);
   return limit>0&&progress(before,key)<limit&&progress(after,key)>=limit;
 });
}
function mascotMenuProgress(week){
 const start=Number.isInteger(week?.planning?.startDay)?week.planning.startDay:0;
 const count=Number.isInteger(week?.planning?.days)?week.planning.days:7;
 const dishes=(week?.days||[]).map(d=>[d.breakfast,d.lunch,d.dinner,...(d.extras||[])].filter(x=>x?.recipeId).map(x=>x.recipeId));
 const window=dishes.slice(start,start+count);
 return {ready:count>0&&window.length===count&&window.every(day=>day.length>0),dishes};
}
function mascotDoneTasks(life={}){
 return [...(life.plans||[]),...Object.values(life.monthPlanner||{}).flatMap(page=>(page.lists||[]).flatMap(list=>list.items||[]))].filter(task=>task.done).map(task=>task.id);
}
function mascotHabitMarks(life={}){
 return Object.entries(life.monthPlanner||{}).flatMap(([month,page])=>(page.habits||[]).flatMap((habit,i)=>(habit.days||[]).map(day=>month+':'+i+':'+day)));
}
function mascotSavedReaction(before,after,today){
 if(!before||!after)return '';
 const prior=before.life||{},next=after.life||{},key=mascotCurrentPeriod(after,today);
 const hadSavings=new Set((before.savings||[]).map(row=>row.id));
 const saved=(after.savings||[]).some(row=>!hadSavings.has(row.id)&&row.type==='deposit'&&!row.exchangeId&&(mascotNum(row.amountUsd)>0||mascotNum(row.amountByn)>0))
   ||mascotNum(after.safety?.amountUsd)>mascotNum(before.safety?.amountUsd);
 if(saved&&mascotSavingsGoalCrossed(before,after,key))return 'goal';
 if(saved)return 'saving';
 const priorGym=new Set((prior.activities||[]).filter(row=>row.kind==='gym').map(row=>row.id+':'+row.date));
 if((next.activities||[]).some(row=>row.kind==='gym'&&row.date<=today&&!priorGym.has(row.id+':'+row.date)))return 'gym';
 if(mascotNetIncome(mascotIncomeRows(after,today))>Math.max(0,mascotNetIncome(mascotIncomeRows(before,today))))return 'income';
 const priorMarks=new Set(mascotHabitMarks(prior));
 if(mascotHabitMarks(next).some(value=>!priorMarks.has(value)))return 'habit';
 const priorDone=new Set(mascotDoneTasks(prior));
 if(mascotDoneTasks(next).some(value=>!priorDone.has(value)))return 'task';
 const oldWeeks=prior.nutrition?.weeks||{};
 for(const [weekKey,week] of Object.entries(next.nutrition?.weeks||{})){
   if(nutritionDate(weekKey,6)<today)continue;
   const now=mascotMenuProgress(week);
   if(!now.ready)continue;
   const previous=mascotMenuProgress(oldWeeks[weekKey]);
   if(!previous.ready&&JSON.stringify(previous.dishes)!==JSON.stringify(now.dishes))return 'menu';
 }
 if(mascotFree(after,key)<0&&mascotFree(before,key)>=0)return 'low';
 return '';
}
function mascotDayScene(data,period,free,today){
 const rows=mascotIncomeRows(data,today);
 const salaryDay=period?.key&&mascotNum(period.salary)>0&&toISODate(periodStart(period.key,data.settings))===today;
 if(rows.length?mascotNetIncome(rows)>0:salaryDay)return 'income';
 if(free<0)return 'low';
 if((data.life?.activities||[]).some(row=>row.kind==='gym'&&row.date===today))return 'gym';
 return 'rest';
}

// Rotate in three-day blocks based on the user's local calendar date.
function mascotRoomForDay(day){
 const ordinal=(Date.parse(day+'T00:00:00Z')-Date.UTC(2026,11,8))/86400000;
 return Number.isFinite(ordinal)&&Math.abs(Math.floor(ordinal/3)%2)===1?'garden':'morning';
}


// Fictional amounts for the introductory film only.
const WELCOME_PLAN=[60,39,50],WELCOME_SNACK=5;
const WELCOME_LEFT=[WELCOME_PLAN[0],WELCOME_PLAN[1],WELCOME_PLAN[2]-WELCOME_SNACK];
const envelopeFilmDefs=String.raw`
<g id="dh-ear">
 <path fill="#ee883c" d="M137 76Q100 43 75 94C62 121 37 135 55 172Q54 193 75 195Q89 218 109 201Q135 208 141 170L145 91Z"/>
 <path fill="#ffb448" stroke="none" d="M124 78Q96 51 77 97Q51 132 61 155Q70 129 84 125Q73 150 87 169Q98 142 112 133Q108 158 126 165Z"/>
 <path d="M91 96Q64 131 74 148M91 142Q72 179 91 187M116 162Q114 183 101 192" stroke="#ae4830" stroke-width="3"/>
 <path d="M80 105Q91 76 109 79" stroke="#ffe597" stroke-width="6"/>
</g>
<g id="dh-paw">
 <path d="M-25 7C-27-18 17-28 25 1Q30 19 13 16Q6 21-4 17Q-24 21-25 7Z" fill="#fff4d6"/>
 <path d="M-9 4q-5 5-2 12M6 3q-3 6 0 13" stroke-width="2.7"/>
</g>
<g id="dh-pup">
 <g class="dh-ears"><use href="#dh-ear"/><use href="#dh-ear" transform="translate(372 0) scale(-1 1)"/></g>
 <path d="M109 109C103 36 144 25 185 29Q202 15 218 25L210 31C255 35 270 72 262 114C284 201 85 211 109 109Z" fill="#ffa848" stroke-width="4.3"/>
 <path d="M166 33C184 50 176 92 155 108Q105 126 128 157C151 196 236 191 251 146Q255 121 217 109C195 90 193 50 203 32Q180 42 166 33Z" stroke="none" fill="#fff5d8"/>
 <path d="M116 124Q120 139 136 144M257 124Q254 135 241 140" stroke="#ee7836" stroke-width="7"/>
 <path d="M124 74q8-16 23-13m70-4q15-9 26 6" stroke-width="5"/>
 <g class="dh-blink">
 <g fill="#fffdf3"><ellipse cx="149" cy="94" rx="22" ry="27"/><ellipse cx="222" cy="91" rx="22" ry="27"/></g>
 <g fill="#552939"><ellipse cx="155" cy="94" rx="16" ry="23"/><ellipse cx="228" cy="91" rx="16" ry="23"/></g>
 <g fill="#29152e"><ellipse cx="158" cy="90" rx="10" ry="16"/><ellipse cx="231" cy="87" rx="10" ry="16"/></g>
 <g fill="white" stroke="none"><circle cx="160" cy="84" r="6"/><circle cx="233" cy="81" r="6"/><circle cx="150" cy="98" r="3"/><circle cx="223" cy="95" r="3"/></g>
 </g>
 <path d="M161 139Q190 151 215 136C207 184 169 178 161 139Z" fill="#682636"/>
 <path d="M175 148C198 133 215 157 199 170Q179 184 175 148Z" fill="#ff7395" stroke-width="3"/>
 <path d="M184 145q6 4 7 11" stroke="#c43267" stroke-width="2.6"/>
 <path d="M148 131Q145 103 181 110L196 109Q229 103 232 129Q223 148 207 143Q193 140 189 131Q167 157 148 131Z" fill="#fff6de" stroke="none"/>
 <path d="M148 132Q163 155 189 132Q213 154 230 130M189 132v-8"/>
 <path d="M171 115C170 101 207 99 206 114Q189 137 171 115Z" fill="#452032"/>
 <path d="M178 111q4-3 10-2" stroke="#ffdad5" stroke-width="3.3"/>
 <path d="M157 122h1m8 6h1m45-4h1m7-5h1" stroke="#b56641" stroke-width="3"/>
</g>
<g id="dh-coat">
 <g class="dh-wag"><path d="M240 278Q313 259 309 201Q351 252 309 282Q289 295 251 300Z" fill="#ffa249"/><path d="M309 201Q331 223 326 249l-15-9-11 5q11-24 9-44Z" fill="#fff5d8" stroke-width="2.6"/></g>
 <use href="#dh-paw" transform="translate(141 310) scale(1.13)"/><use href="#dh-paw" transform="translate(233 310) scale(1.13)"/>
 <path d="M111 174Q78 185 84 210Q53 221 68 247Q43 271 80 291Q99 319 120 303Q142 325 159 307Q192 326 211 308Q237 323 257 303Q284 312 287 291Q320 277 303 254Q318 229 293 215Q294 186 261 172Z" fill="#ed5b9e" stroke-width="4.5"/>
 <path d="M118 224Q91 244 111 261Q80 286 116 296Q140 280 150 289Q171 277 185 291Q216 277 227 290Q249 283 259 293Q275 265 249 250Q271 229 249 215Z" fill="#ff8bc8" stroke="none"/>
 <path d="M186 221v73M131 242q-21 7-14 25m132-25q20 13 9 25" stroke="#a53873" stroke-width="4"/>
 <path d="M184 224Q154 243 133 217Q106 231 92 204Q64 189 83 165Q79 141 122 149L189 182L250 147Q291 135 290 160Q319 192 286 204Q280 230 248 219Q224 242 184 224Z" fill="#ffefd6" stroke-width="4"/>
 <path d="M96 197q20 12 30-3m104 19q13 4 20-9m-123 3q9 12 17 7" stroke="#efae9a" stroke-width="4"/>
 <g fill="#ffe063"><circle cx="186" cy="249" r="7"/><circle cx="186" cy="278" r="7"/></g>
 <path d="M163 219l10-11h26l11 11-24 22Z" fill="#6fe5d6"/><path d="M165 219h42m-27-11-3 11 9 20 9-20-4-11" stroke-width="2"/>
 <g class="dh-tilt"><use href="#dh-pup" transform="translate(0 6)"/></g>
</g>
<g id="dh-house" stroke-width="5">
 <path d="M-22 0L0-19 22 0M-16-3V18H16V-3M-5 18V4H5V18"/>
</g>
<g id="dh-paws" fill="#542042" stroke="none">
 <path d="M-14 3C-26 14-14 24-4 18C7 15 13 26 19 14Q23 6 11 0Q0-17-14 3Z"/>
 <ellipse cx="-18" cy="-7" rx="5" ry="7" transform="rotate(-23 -18 -7)"/><ellipse cx="-6" cy="-15" rx="5" ry="7"/><ellipse cx="7" cy="-15" rx="5" ry="7"/><ellipse cx="19" cy="-7" rx="5" ry="7" transform="rotate(20 19 -7)"/>
</g>
<g id="dh-meal" stroke-width="4">
 <path d="M-19-18v11q0 12 14 0v-11m-7 0v37M12-1v20"/>
 <ellipse cx="12" cy="-9" rx="6" ry="10" fill="#29152e"/>
</g>
<g id="dh-biscuit" fill="#ffdc8a">
 <path d="M-30-10C-43-36-64-12-51 0C-66 16-40 33-30 10H30C45 34 64 12 51 0C64-13 43-34 30-10Z" stroke-width="4"/>
 <path d="M-48-10q4-6 10-1m6 6h50" stroke="#fff4be" stroke-width="4"/>
 <path d="M-41 5h.3m13-5h.3m11 2h.3m13-4h.3m12 5h.3m13-5h.3m14 4h.3m7-10h.3" stroke="#9e5537" stroke-width="4"/>
</g>
<g id="dh-desk">
 <path d="M-10 227Q192 181 390 227L417 380H-37Z" stroke="none" fill="#a6ca96"/>
 <path d="M-10 227Q192 181 390 227" stroke-width="4"/>
 <path d="M14 240l33-6m261 90h33M57 314l-29 1" stroke="#73a277" stroke-width="3"/>
</g>
<g id="dh-rest">
 <path fill="#ffb483" d="M-31-10Q-28-26-10-24L13-19Q33-16 32 2Q31 14 23 11Q16 21 7 15Q-2 22-11 13Q-25 16-30 9Z"/>
 <path d="M-11 12l1-9m17 12 2-11m14 7 1-8" stroke-width="2.7"/>
</g>
<g id="dh-table-hero">
 <g class="dh-laugh"><use href="#dh-cheer" transform="rotate(5 185 173)"/></g>
 <use href="#dh-shirt"/>
 <path d="M50 298L46 332L91 328L96 305ZM285 292L300 332L344 328L328 275Z" fill="#ffb483"/>
</g>
<g id="dh-calc">
 <rect x="-53" y="-62" width="106" height="135" rx="13" fill="#286d68"/>
 <rect x="-53" y="-70" width="106" height="135" rx="13" fill="#57d2ad"/>
 <rect x="-42" y="-58" width="84" height="37" rx="6" fill="#fffadc"/>
 <g fill="#fff7d9" stroke-width="2.6">
 <rect x="-42" y="-10" width="22" height="14" rx="4"/><rect x="-11" y="-10" width="22" height="14" rx="4"/><rect x="20" y="-10" width="22" height="14" rx="4"/>
 <rect x="-42" y="13" width="22" height="14" rx="4"/><rect x="-11" y="13" width="22" height="14" rx="4"/><rect x="20" y="13" width="22" height="37" rx="5" fill="#ff868e"/>
 <rect x="-42" y="36" width="53" height="14" rx="4"/></g>
 <path d="M25 31h12m-6-6v12" stroke-width="3"/>
</g>
<g id="dh-point">
 <path d="M-25-91L16-97L29-63Q43-47 34-28Q30-19 22-23Q17-17 10-22V-4Q10 10-4 6Q-10 4-10-10L-12-31Q-20-17-30-26Q-38-33-28-49L-19-62Z" fill="#ffb483"/>
 <path d="M-12-31l-1-12m23 21v-15m12 14v-14" stroke-width="2.8"/>
 <use href="#dh-watch" transform="translate(0 -72) rotate(-8)"/>
</g>
<g id="dh-treat-hand">
 <path d="M-33-139L25-140L35-52C38-32 19 1 4 5L-9-33Q-29-28-30-15Q-33 0-46-5Q-55-12-48-29L-29-53Z" fill="#ffb483"/>
 <path d="M-39-135Q-48-171 0-174Q39-176 36-141L39-111H-39Z" fill="#64d8be"/>
 <use href="#dh-watch" transform="translate(1 -73) scale(1.3)"/>
 <use href="#dh-biscuit" transform="translate(-5 7) rotate(17) scale(1.1)"/>
 <path d="M22-39Q37-25 17 2L8 9Q-1 16-8 7Q-11 14-22 9Q-31 6-28-3L-15-26" fill="#ffb483"/>
 <path d="M-8 7l13-23M6 9l12-20"/>
</g>
<g id="dh-bank" stroke="#29152e" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round">
 <path d="M56 11Q87 13 83-6C80-18 65-10 73 0Q82 9 92-1" fill="none" stroke-width="5.5"/>
 <path d="M-50 34L-47 57C-46 66-26 66-23 60L-17 42M18 45L24 61C28 66 47 65 48 57L52 33" fill="#ff954a"/>
 <path d="M-56-26C-65-43-68-64-58-67Q-47-70-29-49Z" fill="#ffbd38"/>
 <path d="M-55-39Q-63-69-44-51L-49-40Z" fill="#ff8291" stroke="none"/>
 <path d="M-65 3C-65-41-34-62 1-62C42-62 69-37 69 2C70 42 39 55 1 55C-44 55-68 38-65 3Z" fill="#ffcf4b"/>
 <path d="M-62 12C-53 54 46 58 62 8Q65-1 65-10C77 74-65 65-62 12Z" stroke="none" fill="#ffa535"/>
 <path d="M-47-32Q-35-47-19-50" stroke="#fff299" stroke-width="6" fill="none"/>
 <path d="M-14-49Q6-54 24-48" stroke-width="7" fill="none"/>
 <path d="M-12-43Q6-48 21-43" stroke-width="3" stroke="#ffed96" fill="none"/>
 <g class="dh-bank-ear">
  <path d="M26-39C32-55 59-72 63-58Q66-44 54-22" fill="#ffcb45"/>
  <path d="M35-39Q43-50 54-52Q55-42 49-31Z" fill="#ff8791" stroke="none"/>
 </g>
 <g fill="#ff8982" stroke="none"><ellipse cx="-51" cy="12" rx="9" ry="6"/><ellipse cx="27" cy="13" rx="12" ry="7"/></g>
 <g class="dh-bank-eyes" stroke-width="3.3" fill="#fffdf3">
  <ellipse cx="-42" cy="-8" rx="11.5" ry="15"/><ellipse cx="14" cy="-8" rx="13" ry="16"/>
  <g stroke="none">
   <g fill="#341b34"><ellipse cx="-44" cy="-9" rx="8.5" ry="12"/><ellipse cx="11" cy="-9" rx="9.5" ry="13"/></g>
   <circle cx="-46" cy="-14" r="3.6"/><circle cx="8" cy="-14" r="4"/><circle cx="-41" cy="-5" r="1.8"/><circle cx="15" cy="-4" r="2"/>
  </g>
 </g>
 <path d="M-49-28q4-5 10-4m46 0q7-3 13 2" fill="none" stroke-width="3.4"/>
 <path d="M-26 22Q-16 27-4 21C-6 39-23 40-26 22Z" fill="#65223a" stroke-width="3.5"/>
 <path d="M-21 31q6-7 12-1-5 7-12 1" stroke="none" fill="#ff86a2"/>
 <ellipse cx="-16" cy="9" rx="21" ry="15" fill="#ff9992" stroke-width="4"/>
 <path d="M-24 6v6m16-6v6" stroke-width="5.5"/>
 <path d="M-26 1q5-4 12-3" stroke="#ffd9bc" fill="none" stroke-width="3.5"/>
</g>
`;

function envelopeFilmArt(){
 const signs=['house','meal','paws'],paint=['#94dbf3','#ffce60','#ff8a9b'];
 const use=(id,x,y,s=1,r=0)=>`<use href="#dh-${id}" transform="translate(${x} ${y}) rotate(${r}) scale(${s})"/>`;
 const text=(x,y,n,size=26)=>`<text x="${x}" y="${y}" fill="#29152e" stroke="none" text-anchor="middle" style="font:850 ${size}px system-ui,sans-serif;font-variant-numeric:tabular-nums">${n}</text>`;
 const group=(id,body)=>`<g data-move="${id}">${body}</g>`;
 const take=(id,body)=>`<g data-take="${id}">${body}</g>`;
 const amountTag=amount=>`<rect x="-34" y="6" width="68" height="30" rx="8" stroke-width="2.4" fill="#fff9db"/>${text(-10,29,amount,23)}${use('co',18,21,.36)}`;
 const paper=(i,amount='',open=false)=>`<rect x="-53" y="-35" width="106" height="75" rx="8" fill="${paint[i]}"/>
 <path d="M-50-31L-24-11M50-31L24-11" stroke-width="2.6"/>
 ${open?'<path d="M-52-30L-8-60Q0-66 8-60L52-30L0-17Z" fill="#ec6683"/>':''}
 ${use(signs[i],0,amount!==''?-12:2,amount!==''?.7:.94)}
 ${amount!==''?amountTag(amount):''}`;
 const desk=use('desk',0,0);
 const places=[0,2,1],xs=[72,190,308];
 const row=(amounts,scale=1,y=265)=>places.map((i,j)=>`<g transform="translate(${xs[j]} ${y}) scale(${scale})">${paper(i,amounts?.[i])}</g>`).join('');
 const puppy='<path d="M56 157Q38 187 42 233H129Q133 171 105 145Z" fill="#ffb448"/><path d="M69 163Q61 193 68 228H99L102 155Z" fill="#fff3d4" stroke="none"/>'+use('pup',-23,65,.58,-6);
 const feet=use('paw',60,221,.67)+use('paw',120,216,.67);
 const friends=`<g transform="translate(362 14) scale(-.61 .61)">${use('table-hero',0,0)}</g>`;
 const presenter=(reaction=false)=>use('ledger-chair',0,0)+
 `<g transform="translate(-9 2) scale(.83)" stroke-width="4">${group('look',
  use('ledger-face',0,0)+(reaction?
   group('neutral','<path d="M181 151Q193 146 207 149"/>')+
   group('smile','<path d="M176 145Q201 151 221 139Q206 181 176 145Z" fill="#6d2340"/><path d="M191 155Q199 150 209 154Q201 162 191 155Z" fill="#ff84a3" stroke="none"/>'):
   '<path d="M181 151Q193 146 207 149"/>'))}</g>`+
 use('ledger-desk',0,0)+use('ledger-book',0,0)+use('ledger-left',0,0);
 const sleeve='<path d="M33 235Q15 278 42 283L75 274L68 245L57 249L60 240Z" fill="#ffb483"/>';
 const palm=use('watch',72,260,.81,68)+use('rest',100,257,.87);
 const calculator=use('calc',140,254,.78)+
 '<path d="M119 230l12-15m-4 17 10-13" stroke="#fff" stroke-width="4"/>';
 const pointing=`<path d="M66 248Q86 232 113 235L142 245Q151 251 144 257Q142 260 135 258L119 254Q125 262 116 266Q115 274 105 273Q99 281 87 275L63 267" fill="#ffb483"/>
 <path d="M119 254l-10-4m7 16-12-5m1 12-9-5" stroke-width="2.7"/>${use('watch',76,258,.87,83)}`;
 const distribute=places.map((i,j)=>group('paper'+j,
   `<path d="M-52-30L-8-56Q0-60 8-56L52-30V32H-52Z" fill="${paint[i]}"/>
   <path d="M-50-30L0-22L50-30" stroke-width="4" opacity=".34"/>`+
   [0,1,2].map(k=>group('drop'+j+k,use('co',0,0,.62))).join('')+
   `<path d="M-53-31L0-24L53-31V32Q53 41 45 41H-45Q-53 41-53 32Z" fill="${paint[i]}"/>`+
   use(signs[i],0,-10,.6)+group('tag'+j,amountTag(WELCOME_PLAN[i]))
 )).join('');
 const coinOnTable=use('co',188,329,.61);
 const phone=`<rect x="-88" y="-146" width="182" height="302" rx="27" fill="#bd4573" stroke-width="5"/>
 <rect x="-92" y="-151" width="180" height="300" rx="26" fill="#ff769b" stroke-width="5"/>
 <rect x="-82" y="-140" width="160" height="278" rx="20" fill="#fff7de"/>
 <rect x="-31" y="-134" width="58" height="12" rx="6" fill="#29152e"/>
 ${text(-2,-94,'Делишки',19)}
 <path d="M-25 127H20" stroke-width="5"/>`;
 const card=i=>`<rect x="-68" y="-29" width="136" height="58" rx="13" fill="${paint[i]}"/>${use(signs[i],-37,0,.7)}${text(24,9,WELCOME_LEFT[i],27)}`;
 const cards=places.map((i,j)=>`<g transform="translate(-2 ${-54+j*68})">${card(i)}</g>`).join('');
 const showPhone=(id)=>take(id,`${group('present',use('table-hero',-27,24,.61))}
 ${desk}${group('mobile',phone)}
 ${places.map((i,j)=>group('fly'+j,paper(i,WELCOME_LEFT[i]))+group('card'+j,card(i))).join('')}
 ${coinOnTable}`);
 const forecast=6,change=2;
 const projection=`<rect x="34" y="24" width="312" height="164" rx="22" fill="#ec91bc"/>
 <rect x="34" y="18" width="312" height="164" rx="22" fill="#fff9de"/>
 <path fill="#ff91b3" d="M34 59V40Q34 18 56 18H324Q346 18 346 40V59Z"/>
 <path d="M74 8v19M306 8v19" stroke-width="8"/>
 ${text(190,47,'Через месяц',22)}
 <path d="M51 101H329M51 141H329" stroke-width="1.7" stroke="#d4b5a3" stroke-dasharray="4 5"/>
 ${[['По плану',forecast],['Тратим на '+change+' меньше',forecast+change],['Тратим на '+change+' больше',forecast-change]].map(([label,total],i)=>
   group('estimate'+i,`<g transform="translate(0 ${81+40*i})">
   <text x="54" y="6" fill="#29152e" stroke="none" style="font:700 18px system-ui,sans-serif">${label}</text>
   ${text(283,8,total,23)}${use('co',313,0,.42)}</g>`)).join('')}
 <ellipse cx="187" cy="332" rx="92" ry="10" fill="#371835" stroke="none" opacity=".14"/>
 ${group('saving',use('bank',183,265,1.05))}
 ${group('glints',use('spark',83,246,.95)+use('spark',297,224,.8)+use('spark',314,287,.53))}`;
 const bank=`<g transform="translate(123 169) rotate(-6) scale(.89)">${phone}${cards}</g>`;
 return [
 '<use href="#dh-ledger" class="dh-ledger-title"/>',
 take(5,presenter()+group('pig',use('ledger-bank',0,0))+sleeve+group('grip',palm)+
   places.map((i,j)=>group('paper'+j,'<g>'+paper(i)+'</g>')).join('')+
   group('thumb','<path d="M93 249Q93 232 101 233Q110 234 109 251L107 263" fill="#ffb483"/>')),
 take(6,presenter()+use('ledger-bank',0,0)+calculator+sleeve+group('press',pointing)+
   group('tap','<path d="M0-12v-8m10 11 6-7m0 16h8" stroke-width="3.2"/>')),
 take(7,presenter(true)+sleeve+palm+distribute+
   group('last',use('co',0,0,.48))+
   group('yes','<path d="M238 65l11-12m-5 25 19-5" stroke-width="5"/>'+use('spark',273,40,.75))),
 take(8,friends+group('peek',puppy)+desk+use('rest',317,219,.75)+group('paws',feet)+row(WELCOME_PLAN,.92,280)+group('reach',use('point',0,0,.78))),
 take(9,`<g transform="translate(246 56) scale(.78)">${paper(0,WELCOME_PLAN[0])}</g>
 <g transform="translate(181 301) scale(.78)">${paper(1,WELCOME_PLAN[1])}</g>
 <g transform="translate(103 203) scale(1.48)">${paper(2,'',true)}</g>
 <clipPath id="dh-closeup"><rect x="0" y="-35" width="380" height="280" rx="14"/></clipPath>
 <g clip-path="url(#dh-closeup)">${group('pull',use('treat-hand',0,0,1.05))}</g>
 <g transform="translate(103 203) scale(1.48)"><path d="M-53-29L0-13 53-29V30Q53 40 43 40H-43Q-53 40-53 30Z" fill="#ff8a9b"/>${use('paws',0,11,.83)}</g>
 <g transform="translate(279 188) rotate(5)"><rect x="-77" y="-66" width="154" height="132" rx="15" fill="#fff9de"/>
 <clipPath id="dh-roll-mask"><rect x="-66" y="-57" width="132" height="68"/></clipPath>
 <g clip-path="url(#dh-roll-mask)">${group('roll',Array.from({length:WELCOME_SNACK+1},(_,i)=>text(0,-2+i*70,WELCOME_PLAN[2]-i,60)).join(''))}</g>
 <path d="M-61 16H61"/>${group('minus',text(0,48,'−'+WELCOME_SNACK+' монеток',21))}</g>`),
 take(10,friends+group('yum',puppy)+desk+use('rest',317,219,.75)+feet+row(WELCOME_LEFT,.92,280)+
 group('offer',`<path d="M10-20Q24-32 44-14L80 26Q91 47 67 52L25 1Q18 19 5 6" fill="#ffb483"/>
 ${use('biscuit',-20,0,.65,-10)}<path d="M37-25Q20-31 6-10Q-3 3 12 4L24-6" fill="#ffb483"/>`)+
 `<path d="M31 109l-12-9m24-5-7-15m104 16 10-13" stroke-width="5"/>`),
 take(11,friends+group('hopeful',puppy)+desk+use('rest',317,219,.75)+feet+row(WELCOME_LEFT,.92,280)+
   group('remind',use('point',0,0,.78))+
   group('request',`<path d="M-31-62H30Q54-62 54-39V-26Q54-6 31-6H14L0 7L-3-6H-31Q-55-6-55-28V-39Q-55-62-31-62Z" fill="#fff9de"/>
     ${use('biscuit',-10,-34,.55,-13)}${text(33,-24,'?',29)}`)),
 showPhone(12),showPhone(13),
 take(14,desk+bank+group('bank',use('bank',289,266,.79))+
 `<clipPath id="dh-slot"><path d="M0-50H380V226H247V380H0Z"/></clipPath>
 <g clip-path="url(#dh-slot)">${group('free',use('co',0,0,.82))}</g>`+
 group('bling',use('spark',243,187,.89)+use('spark',347,211,.74)+use('spark',319,160,.69))),
 take(15,projection)
 ].join('');
}

function paintEnvelopeBeat(take,scene,ms){
 // Sample the active shot from film time so pause, replay and skipped frames agree.
 const t=ms/1000;
 const node=key=>take.querySelector(`[data-move="${key}"]`);
 const move=(key,x,y,scale=1,angle=0)=>node(key).setAttribute('transform',`translate(${x} ${y}) rotate(${angle}) scale(${scale})`);
 const fade=(key,value)=>node(key).setAttribute('opacity',value);
 const ramp=(time,start,duration)=>Math.min(1,Math.max(0,(time-start)/duration));
 const ease=(time,start,duration)=>{
   const p=ramp(time,start,duration);
   return p*p*(3-2*p);
 };
 const arc=p=>4*p*(1-p);
 const xs=[72,190,308];
 switch(scene){
 case 5:{
   const raise=ease(t,0,.42),release=ease(t,.45,.32);
   move('look',0,3,1,1);
   fade('pig',1-ease(t,1.3,.32));
   move('grip',2*raise,-15*raise*(1-release));
   move('thumb',2*raise,-15*raise);
   fade('thumb',1-release);
   xs.forEach((x,j)=>{
     const p=ease(t,.37+j*.14,.55),forward=ease(t,1.31,.66);
     const spread=(j-1)*15;
     const y=243-23*raise+66*p-27*arc(p)-25*forward-10*arc(forward);
     move('paper'+j,99+spread+(x-99-spread)*p,y,.46+.11*p+.43*forward,(j-1)*16*(1-p));
   });
   break;
 }
 case 6:{
   const tap=t/.5,phase=tap%1,down=arc(phase);
   const shift=12*Math.sin(Math.PI*(tap-.5));
   move('look',-1,4+2*down,1,1.5);
   move('press',shift,4-10*down);
   move('tap',148+shift,251);
   fade('tap',1-ease(phase,0,.32));
   break;
 }
 case 7:{
   let bounce=0;
   xs.forEach((x,j)=>{
     const tag=ease(t,.02+j*.1,.28);
     move('tag'+j,0,20*(1-tag),tag+.16*arc(tag));
     const hit=arc(ramp(t,1.05+j*.51,.43));
     bounce=Math.max(bounce,hit);
     move('paper'+j,x,261+6*hit);
     for(let k=0;k<3;k++){
       const p=ramp(t,.56+j*.51+k*.13,.64);
       move('drop'+j+k,(k-1)*14,-144+139*p*p-12*arc(p),.86+.14*arc(p),360*p);
       fade('drop'+j+k,ease(p,0,.15)*(1-ease(p,.84,.16)));
     }
   });
   const smile=ease(t,.95,.27);
   move('look',0,3-6*smile-5*bounce);
   fade('neutral',1-smile);fade('smile',smile);
   fade('yes',smile);move('yes',0,-6*bounce);
   const fall=ramp(t,2.29,.53);
   move('last',335-145*fall,135+194*fall*fall-14*arc(ramp(t,2.82,.18)),1,360*fall);
   fade('last',ease(t,2.29,.12));
   break;
 }
 case 8:
   move('peek',0,174-152*ease(t,.02,.66)-9*Math.sin(t*5));
   fade('paws',ease(t,.42,.18));
   move('reach',190,232+19*ease(t,.78,.72),1,6);
   fade('reach',ease(t,.68,.22));
   break;
 case 9:{
   const p=ease(t,.25,1.08);
   move('pull',104-13*p,197-106*p,1,-10-31*p);
   move('roll',0,-70*WELCOME_SNACK*ease(t,.63,1.35));
   fade('minus',ease(t,.6,.22));
   break;
 }
 case 10:{
   const p=ease(t,0,.52);
   move('yum',0,22-25*p+7*Math.sin(t*12));
   move('offer',143-13*p,170-23*p,1,7-5*p);
   break;
 }
 case 11:{
   const ask=ease(t,.05,.38),nod=arc(ramp(t,.1,.56));
   move('hopeful',0,15-11*nod);
   move('request',88,66,ask+.14*arc(ask),-4*nod);
   move('remind',190,222+26*ease(t,.57,.45)+4*arc(ramp(t,1.08,.38)),1,6);
   break;
 }
 case 12:
 case 13:{
   const time=scene===12?t:t+2;
   const emerge=ease(time,3.98,.83);
   move('present',0,145*(1-emerge));
   fade('present',ease(emerge,0,.32));
   move('mobile',495-218*ease(time,.5,1.25),160);
   xs.forEach((x,j)=>{
     const rise=ease(time,j*.22,1.35),fly=ease(time,2+j*.82,.79);
     const y=65+j*81;
     move('fly'+j,x+(91-x)*rise+184*fly,265+(y-265)*rise-66*arc(rise)+(106+j*68-y)*fly-57*arc(fly),1-.17*rise-.28*fly,-12*rise+12*fly+17*arc(fly));
     fade('fly'+j,1-ease(fly,.87,.13));
     const p=ease(fly,.81,.19);
     move('card'+j,275,106+j*68,p+.12*arc(p));
   });
   break;
 }
 case 14:{
   const p=ramp(t,.85,1.88);
   const land=arc(ramp(t,2.55,.48));
   move('free',188+106*ease(p,0,.8),329-68*p-192*arc(p),.74+.26*arc(p),p*720);
   move('bank',0,7*land);
   fade('bling',arc(ramp(t,2.56,1.34)));
   break;
 }
 case 15:{
   for(let j=0;j<3;j++){
     const p=ease(t,.15+j*.62,.34);
     move('estimate'+j,0,9*(1-p));fade('estimate'+j,p);
   }
   move('saving',0,-9*arc(ramp(t,.65,.56))-6*arc(ramp(t,1.38,.49)));
   fade('glints',ease(t,1.67,.5));
   break;
 }
 }
}


// Resolve a chosen day to the nearest actual date, without guessing a month or
// inventing a day that does not exist in a short month.
function nextPayDateForDay(day,now=new Date()){
  const n=Number(day);
  if(!Number.isInteger(n)||n<1||n>31)return '';
  for(let offset=0;offset<3;offset++){
    const month=new Date(now.getFullYear(),now.getMonth()+offset,1,12);
    const date=new Date(month.getFullYear(),month.getMonth(),n,12);
    if(date.getMonth()!==month.getMonth()||date<new Date(now.getFullYear(),now.getMonth(),now.getDate(),0))continue;
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }
  return '';
}
// Zero cash is not evidence that there are no bills. Keep the question
// sequence stable so every first-run plan explicitly considers payments.
const FIRST_PLAN_ORDER=Object.freeze([6,2,5,0,3,1]);
function firstPlanStepAfter(step,editing=false){
  return editing||!FIRST_PLAN_ORDER.includes(step)?4:FIRST_PLAN_ORDER[FIRST_PLAN_ORDER.indexOf(step)+1]??4;
}
function firstPlanStepBefore(step,editing=false){
  return editing?4:step===4?FIRST_PLAN_ORDER.at(-1):FIRST_PLAN_ORDER[FIRST_PLAN_ORDER.indexOf(step)-1];
}
function fitFirstPlanAmount(el){
  const field=el.closest('.first-amount-field'),mirror=field?.querySelector('.first-amount-mirror');
  if(!field||!mirror)return;
  mirror.textContent=el.value||'0';
  field.dataset.length=String(Math.max(1,el.value.length));
  field.style.width=(mirror.offsetWidth+12)+'px';
}
// First-run questions are temporary. Only the final confirmation writes the plan.
function mountFirstPlan(container,{accept,backToName,skip,readOnly}){
const root=container.attachShadow({mode:'open'});
const style=document.createElement('style');
style.textContent=`*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
:host{--pink:#ffb6de;--txt:#fff8ff;--muted:#c9bdd0;--card:#2d2436;--edge:#48384f;--bg:#19131f;--green:#a4e7ca;--gold:#ffdb91;--dark:#391f33}
main{margin:0;color:#362739;background:#f4eff4;font:16px/1.26 ui-rounded,"SF Pro Rounded",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:-.25px;height:calc(100dvh / var(--app-ui-zoom,1));background-image:radial-gradient(#e2dce4 .8px,transparent 1px);background-size:18px 18px}
button,input{color:inherit;letter-spacing:inherit;font:inherit;border:0;background:none;margin:0;padding:0;min-width:0}
button{cursor:pointer;transition:filter .15s,transform .15s;display:flex;align-items:center;justify-content:center;gap:7px}
button:hover{filter:brightness(1.09)}button:active{transform:scale(.975)}
button:focus-visible,input:focus-visible{outline:2px solid #bc87ee;outline-offset:1px}
.nav button{color:#73657a;font-size:13px;border-radius:24px;padding:5px 12px}.nav .active{background:#f8d3e6;color:#702c51}
svg,img{flex-shrink:0;vertical-align:middle;pointer-events:none}svg{display:block}
.top{display:flex;align-items:center;justify-content:space-between;height:44px;margin:0 21px;flex-shrink:0;position:relative}
.top .step{margin:auto;position:absolute;inset:0;width:114px;height:5px;display:flex;gap:5px}
.step i{background:#403449;flex:1;border-radius:10px}.step i.on{background:var(--pink)}
.text{font-size:16px;color:var(--pink);font-weight:600;gap:3px}.back{color:var(--pink);gap:1px;margin-left:-6px;font-weight:580}
.content{padding:0 20px 10px;overflow:auto;flex:1;scrollbar-width:none;overscroll-behavior:contain}
.content::-webkit-scrollbar{display:none}.foot{padding:10px 20px 33px;flex-shrink:0}
h1,h2,h3,p{margin:0}h1{font-size:32px;line-height:1.08;letter-spacing:-1.1px;font-weight:780;margin:17px 0 11px}h2{font-size:21px;letter-spacing:-.5px;margin:23px 0 12px;font-weight:725}h3{font-size:18px;line-height:1.16;font-weight:680;letter-spacing:-.3px}
p,small,.muted{color:var(--muted)}p{font-size:16px;line-height:1.36}small{font-size:14px;font-weight:460;display:block;line-height:1.25;margin-top:4px}
.row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;justify-content:flex-start}.grow{flex:1;min-width:0}.between{display:flex;align-items:center;justify-content:space-between;gap:6px}
.primary,.secondary{width:100%;height:57px;background:var(--pink);color:var(--dark);border-radius:21px;font-weight:720;font-size:18px}.secondary{background:#453048;color:var(--pink)}
.hero{display:grid;place-items:center;position:relative;height:clamp(85px,calc(var(--height) - 687px),173px);isolation:isolate}
.hero:before{content:'';position:absolute;inset:-40% -8%;background:radial-gradient(closest-side,#75375a88,transparent);z-index:-1}
.hero .mascot{height:100%;position:absolute;bottom:0;filter:drop-shadow(0 6px 6px #0e051035)}
.hero .coin{position:absolute;height:34%;top:14%;left:17%;transform:rotate(-25deg)}.hero .coin.right{height:27%;left:auto;top:58%;right:18%;transform:rotate(21deg)}
.spark{position:absolute;color:var(--gold);font-size:24px}.s1{top:5%;right:21%}.s2{bottom:8%;left:21%;color:var(--pink);font-size:16px}
.intro{text-align:center}.intro h1{margin:8px 0}.choices{display:grid;gap:10px;margin-top:22px}
.choice{padding:14px 15px 14px 12px;min-height:80px;background:var(--card);border-radius:23px;border:1.6px solid transparent;text-align:left;gap:12px}
.choice.sel{border-color:var(--pink);background:#462b43}.choice img{width:49px;height:49px;object-fit:contain}.choice h3{font-size:17.5px}
.radio,.check{width:24px;height:24px;border:2px solid #796987;border-radius:100%;display:grid;place-items:center;flex-shrink:0}.sel .radio,.check.on{background:var(--pink);color:var(--dark);border-color:var(--pink)}
.pane{background:var(--card);border-radius:24px;padding:0 17px;margin:12px 0}
.pane>.row{min-height:67px}.pane>.row+.row{border-top:1px solid var(--edge)}
.money{background:linear-gradient(112deg,#4b3149,#392941);padding:19px;border-radius:25px;margin:22px 0 17px;position:relative;overflow:hidden}
.money>img{position:absolute;width:82px;right:8px;top:9px;transform:rotate(8deg)}
.money .amount{font-size:42px;width:100%;max-width:225px;field-sizing:content;min-width:38px;letter-spacing:-1.6px;line-height:1.24;font-weight:750;color:#fff}
.money label{display:flex;align-items:baseline;color:var(--pink);font-weight:650;gap:7px;font-size:20px;margin-top:8px}
.pink{color:var(--pink)}.grn{color:var(--green)}.gold{color:var(--gold)}
.money small{margin-top:8px}.ico{width:38px;height:38px;object-fit:contain}.value{width:100px;color:var(--pink);font-weight:670;text-align:right;font-size:18px}
.line{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:12px 0;font-size:16px}
.sum{padding:18px;background:#412c43;border-radius:24px;margin-top:20px}
.big{font-size:38px;letter-spacing:-1.2px;font-weight:750;margin:4px 0}.sum .big{font-size:34px}
.check{border-radius:8px;width:23px;height:23px}.listrow{display:flex;align-items:center;gap:14px;min-height:62px}.listrow+.listrow{border-top:1px solid var(--edge)}
.listrow button{justify-content:flex-start;text-align:left;gap:12px;font-weight:620;min-height:48px}
.listrow .edit{font-weight:560;font-size:16px;color:var(--muted);gap:5px}
.add{justify-content:flex-start;color:var(--pink);font-weight:620;gap:10px;min-height:50px;width:100%}
.scale{display:flex;gap:4px;height:8px;border-radius:12px;overflow:hidden;margin:12px 0 14px}.scale i{background:var(--pink);border-radius:8px}.scale i+i{background:var(--gold)}
.veil{position:absolute;inset:0;background:#100713ad;z-index:5;display:flex;align-items:flex-end}
.sheet{width:100%;background:#302638;border-radius:34px 34px 0 0;padding:12px 20px 38px;max-height:92%;overflow:auto;animation:up .19s ease-out}
.sheet:before{content:'';display:block;width:45px;height:5px;border-radius:8px;background:#786a82;margin:0 auto 15px}
.sheet h2{margin:8px 0 12px;font-size:25px}.sheet p{margin-bottom:20px}.sheet .pane,.sheet .field{background:#43354d}.field{width:100%;padding:16px;margin:8px 0;border-radius:18px;font-size:18px;color-scheme:dark}.sheet .primary{margin-top:18px}
.close{width:34px;height:34px;border-radius:100%;background:#493c51}
@keyframes up{from{transform:translateY(25px);opacity:.2}}
.compact .status{height:50px}.compact .island{top:9px;height:32px}.compact h1{margin-top:9px;font-size:30px}
.compact .choices{margin-top:16px;gap:8px}.compact .choice{min-height:69px;padding:9px 12px}.compact .choice img{width:45px;height:45px}
.compact .foot{padding:8px 20px 29px}.compact .primary{height:53px}.compact .money{margin:14px 0 11px;padding:15px}
.compact h2{margin:16px 0 9px}.compact .pane>.row{min-height:60px}.compact .sum{margin-top:14px;padding:14px 16px}.compact .listrow{min-height:55px}.compact .line{margin:8px 0}
@media(min-width:950px){header{padding:16px 0;flex-direction:row}.bar button{padding:10px 25px}.nav{display:none}}
@media(max-height:700px){header{gap:4px;padding:6px 0}.bar button{padding:6px 14px}.nav button{padding:4px 10px}main{padding-bottom:5px}}
@media(max-width:365px){.bar button{padding-inline:10px}.nav button{padding-inline:8px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
.money .amount{width:3ch;max-width:175px}
.money .amount::placeholder,.value::placeholder{color:#e2c9de;opacity:.85}
.money label{gap:5px}.money>img{width:76px;right:13px;top:10px}
.hero:before{inset:-10% 1%;background:radial-gradient(closest-side,#ae51714a,transparent)}
.hero .mascot{filter:drop-shadow(0 6px 6px #0e051035)}
.compact .hero{height:clamp(94px,calc(var(--height) - 591px),160px)}
.compact .sum .big{font-size:32px}
.compact .scale{margin:8px 0 9px}
.compact .sum p,.compact .content>p{font-size:15.5px}
.compact .listrow{min-height:51px}
.compact .money{padding:14px 16px}
.compact .money small{margin-top:5px}
.compact .pane>.row{min-height:57px}
.compact .pane{margin:10px 0}
.compact .sum{margin-top:10px}
.compact .content{padding-bottom:4px}
.compact .listrow button{min-height:43px;overflow-wrap:anywhere}
.listrow .edit{white-space:nowrap;flex-shrink:0}
.compact .intro h1{margin-top:5px}
.compact .modline{min-height:70px}
.focused .caption b{background:#ffcee6;color:#702c51}
.quick{border-radius:18px;background:var(--card);padding:12px;margin:9px 0;text-align:left}
.dock{display:flex;gap:14px;overflow:auto;align-items:center;padding:10px;background:var(--card);border-radius:24px;margin-top:12px}
.dock button{flex-direction:column;gap:2px;white-space:nowrap;font-size:13px}
.dock img{width:39px;height:39px;object-fit:contain}
.sheet .pane{padding:0 15px}
@media(min-width:950px){.focused .phone{box-shadow:inset 0 0 0 1px #89828b,0 0 0 1px #1a161b,0 18px 34px -9px #9543773d,0 4px 7px #30203220}}
.dock{justify-content:space-around;justify-content:safe space-around;margin:0;padding:7px 10px}.dock button{flex-shrink:0;min-width:72px;height:53px;justify-content:space-between}.dock button svg{margin:4px 0;color:var(--pink)}.dock img{width:34px;height:34px}.dock button{font-size:12px}
.wrap{overflow:clip;overflow-clip-margin:42px}
.flow{display:flex;flex-direction:column;text-align:center;padding:0 23px 4px;gap:12px}
.flow>*{flex-shrink:0}.flow h1,.compact .flow h1{font-size:30px;margin:0;letter-spacing:-.8px;line-height:1.09}
.flow p,.compact .flow>p{font-size:16px;line-height:1.3}
.flow .hero,.compact .flow .hero{margin:0 auto;width:280px;height:clamp(99px,calc(var(--height) - 621px),175px);flex:1 0 auto;max-height:184px}
.pose{height:100%;aspect-ratio:1;background-repeat:no-repeat;background-size:300% 300%}
.flow .hero .coin{left:10%;height:34%}.flow .hero .coin.right{left:auto;right:9%;height:27%}
.flow .hero .s1{right:13%}.flow .hero .s2{left:14%}
.cashbox{display:flex;gap:9px;justify-content:center;align-items:baseline;color:var(--pink);border:1.5px solid transparent;min-height:77px;border-radius:22px;background:#312539;padding:8px 12px;font-size:20px;cursor:text}
.cashbox.current{background:#402b40;border-color:#ab7398}
.cashbox input{text-align:center;background:none;font-weight:720;color:#fff;caret-color:var(--pink);letter-spacing:-.6px;max-width:245px;outline:none}
.cashbox input::placeholder{color:#d9bdcf;opacity:1}.cashbox.mini{align-items:center;font-size:17px;min-height:58px;text-align:left;gap:9px}
.mini .ico{width:37px;height:37px}.mini input{max-width:135px;text-align:right}.mini b.grow{color:var(--txt)}.pair{display:grid;gap:9px}
.pad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:auto}
.key{border-radius:17px;font-size:25px;font-weight:550;height:clamp(44px,calc(10px + var(--height)*.05),56px);background:#302638}
.key:nth-child(10),.key:last-child{background:transparent;color:var(--pink)}
.key:active{background:#764964}.foot .primary:disabled{opacity:.52;cursor:default}
.flow.f1 .hero{max-height:135px}
.f2,.f4{text-align:left;padding-top:16px}
.f2{text-align:center}.payday-picker{display:grid;gap:12px;width:100%;margin:16px 0 0;padding:20px 16px 17px;background:#302638;border-radius:26px;text-align:center}.payday-picker>span{font-size:15px;color:var(--muted);font-weight:550}.payday-choice{position:relative;display:grid;place-items:center}.payday-choice select{appearance:none;-webkit-appearance:none;width:100%;min-height:76px;color:#fff7ff;text-align:center;text-align-last:center;font-size:34px;font-weight:720;letter-spacing:-.7px;border:1px solid #ab7398;border-radius:22px;background:#402b40;padding:10px 38px;cursor:pointer}.payday-choice>svg{position:absolute;right:13px;transform:rotate(90deg);pointer-events:none;color:var(--pink)}.payday-picker small{font-size:14px;color:var(--pink)}
.calendar{border-radius:26px;background:var(--card);padding:19px 13px;margin-top:12px;text-align:center}
.calendar h3:first-letter{text-transform:uppercase}.calendar .between{padding:0 6px;margin-bottom:12px}
.dates{display:grid;grid-template-columns:repeat(7,1fr);align-items:center;justify-items:center;gap:5px 0}
.dates small{margin:5px 0;color:var(--muted)}
.dates button,.dates span{font-size:17px;width:40px;height:40px;display:grid;place-items:center;border-radius:50%}
.dates button{font-weight:620}.dates span{color:#918499}.dates .today{color:var(--pink);border:1px solid #915976}
.dates .chosen{background:var(--pink);color:var(--dark)}.dates button:hover{box-shadow:0 0 0 1px var(--pink)}
.later{width:100%;padding:0 0 15px}
.f4 .sum{margin:7px 0 0}.f4 .recap-note{color:var(--muted);font-size:13px;margin:0 2px 6px}.recap .ico{width:27px;height:27px}.recap .row{gap:9px}.recap .row b{font-size:16px}
.compact .flow{gap:9px}.compact .flow .hero{max-height:121px}
.compact .flow.f1 .hero{max-height:103px}.compact .flow h1{font-size:28px}.compact .flow p{font-size:15px}
.compact .key{height:44px}.compact .pad{gap:6px}.compact .cashbox{min-height:68px;padding:4px 13px}.compact .cashbox.mini{min-height:54px}
.compact .calendar{margin-top:5px;padding:14px 12px}.compact .dates{gap:2px 0}

html,main,main,.stage{width:100%;height:100%;padding:0;margin:0;overflow:hidden}
main{background:var(--bg);color:var(--txt)}
main{display:block}
.stage{display:flex;align-items:stretch;gap:0;position:relative;flex-direction:column}
.foot,.compact .foot{padding-bottom:8px}
.sheet{padding-bottom:20px}
.flow .hero{max-height:166px}
.f1 .hero{max-height:125px}
.catalog{padding-bottom:20px;mask-image:none}
@media(max-width:390px){.flow h1{font-size:27px}.flow p{font-size:15px}.dates button,.dates span{width:37px;height:37px}.banner p{max-width:171px}.scene{right:-13px}.recap .row{font-size:15px}}
@media(max-height:650px){.compact .flow .hero{height:65px;max-height:70px}.compact .flow h1{font-size:25px}.compact .flow{gap:6px}.compact .key{height:40px}}
.flow h1,.flow p{text-wrap:balance}
.flow h1.long{font-size:27px}.flow.f1 .hero{max-height:105px}
.flow.f0 .hero,.flow.f3 .hero{max-height:145px}
.flow .hero{min-height:80px;flex-shrink:1}
.flow.f2 h1,.flow.f2 p,.flow.f4 h1{text-wrap:pretty}
@media(max-width:390px){.flow h1.long{font-size:25px}}
.fromPig{border-top:1px solid #73506c;margin-top:15px;padding-top:10px}
.savingsLine{gap:7px;min-height:38px;font-size:16px}
.savingsLine img{width:29px;height:29px}
.savingsLine b,.used b,.transfer b{white-space:nowrap}
.savingsLine svg{color:var(--pink)}
.take{width:100%;margin-top:11px;background:var(--pink);color:var(--dark);padding:13px 10px;border-radius:16px;font-weight:720;font-size:16px}
.used{padding-top:8px;color:var(--muted);font-size:15px}
.undo{font-size:15px;margin-top:13px}
.transfer .between{padding:14px 0}
.transfer .between+.between{border-top:1px solid #695272}
.transfer .between:nth-child(3){font-weight:620;color:#ffcae8}
.transfer .between:nth-child(4){color:var(--gold)}
.decline{margin:18px auto 3px}
.f4 .small{font-size:15px}
.f4 .sum{padding:16px}
.f4 .recap>.row{min-height:59px}
.sheet h2{max-width:305px}
.flow.f6{padding-top:36px;gap:22px}
.flow.f6 .hero{max-height:202px;min-height:145px;flex:0 0 202px}
.answers{display:grid;gap:12px;padding-top:8px}
.answers .choice{padding:15px 13px;gap:13px;min-height:92px}
.answers .choice img{width:47px;height:47px}
.answers .choice h3{font-size:20px}
.answers .choice small{font-size:15px;text-wrap:pretty}
.answers .choice svg{color:var(--pink)}
@media(max-height:710px){.flow.f6{padding-top:10px;gap:16px}.flow.f6 .hero{flex-basis:146px}}
@media(max-width:390px){.recap .row{font-size:14px;gap:6px}.recap .row b{font-size:14px}.recap .ico{width:22px;height:22px}}

:host{display:block;position:absolute;inset:0;color-scheme:dark;background:var(--bg);z-index:10}
main{width:100%;height:100%;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);background:var(--bg);color:var(--txt);font:16px/1.26 ui-rounded,"SF Pro Rounded",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.stage{margin:auto;max-width:460px;max-height:920px}
.stage .primary{background:var(--pink);color:var(--dark);font-size:18px;font-weight:720}
.stage .text,.stage .back{color:var(--pink)}
.stage .answers button{justify-content:flex-start}
.stage .pad .key{background:var(--card);font-size:25px}
.stage .pad .key:nth-child(10),.stage .pad .key:last-child{background:none;color:var(--pink)}
.stage button:active{filter:brightness(.85)}
.stage .take{background:var(--pink);color:var(--dark);padding:13px;font-weight:680}
.stage .calendar .chosen{background:var(--pink);color:var(--dark)}
.stage .calendar button{font-size:17px}
.stage .cashbox input{font-weight:720;color:white}
/* Measure the real digits, not the width of an assumed character. This is
   the same sizing technique used for the Plan B money fields. */
.stage .first-amount-field{position:relative;display:inline-flex;flex:none;align-items:baseline;max-width:76%;min-width:3ch;font:720 48px/1.26 ui-rounded,"SF Pro Rounded",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.6px}
.stage .first-amount-field:is([data-length="6"],[data-length="7"],[data-length="8"]){font-size:clamp(24px,6.1vw,36px)}
.stage .first-amount-field:is([data-length="9"],[data-length="10"],[data-length="11"]){font-size:clamp(19px,5vw,28px)}
.stage .first-amount-mirror,.stage .first-amount-field input{white-space:pre;box-sizing:border-box;font:inherit;font-variant-numeric:tabular-nums;letter-spacing:inherit;padding:0 10px;min-width:0}
.stage .first-amount-mirror{position:absolute;width:max-content;max-width:none;inset:auto;visibility:hidden;pointer-events:none}
.stage .first-amount-field input{width:100%;min-width:0;max-width:none;padding:0 6px;border:0;text-align:center;appearance:none;-webkit-appearance:none;display:block}
.stage .foot{padding-bottom:12px}
.stage .leave{margin-left:auto;font-size:15px}
.stage .leave.replay-exit{width:44px;height:44px;min-height:44px;padding:0;flex-shrink:0;border:1px solid currentColor;border-radius:50%}
.stage .close{background:#493c51}
.stage [role=alert]{padding:6px;color:var(--gold);text-align:center}
`;
const main=document.createElement('main');
root.append(style,main);
const art={"pig": "./assets/mascot/pig.webp?v=2", "reactions": "./assets/mascot/reactions.webp?v=4", "wallet": "./assets/board/wallet.png", "coin": "./assets/board/coin.png", "card": "./assets/board/card.png", "book": "./assets/board/book.png"};
const incomeStep=6,expectedStep=5
function payQuestion(steady=data.steady){
 if(steady===true)return ['Какого числа следующая выплата?','Выбери число ближайшей зарплаты или аванса.']
 if(steady===false)return ['Какого числа ждёшь выплату?','Выбери примерное число или пропусти этот шаг.']
 return ['Какого числа следующая выплата?','Можно выбрать число или нажать «Пока не знаю».']
}
function stability(){
 const pick=(yes,title,sub,icon)=>btn('steady:'+Number(yes),`${pic(icon)}<div class="grow"><h3>${title}</h3><small>${sub}</small></div>${data.steady===yes?ic('tick',22):ic('next',20)}`,'row choice '+(data.steady===yes?'sel':''))
 return frame(`${figure('50% 50%')}${promptText()}<div class="answers">${pick(true,'Да','Деньги приходят регулярно','wallet')}${pick(false,'Нет','Доход меняется или его пока нет','coin')}</div>`,'','')
}

let editOnly=false,beforeEdit=null
const forward=()=>firstPlanStepAfter(step,editOnly)
const previous=()=>firstPlanStepBefore(step,editOnly)
function wording(s=step){
 if(s===incomeStep)return ['У тебя есть стабильный заработок?','']
 if(s===2)return payQuestion()
 if(s===expectedStep)return ['Сумма ожидаемой выплаты', 'Укажи примерную сумму следующей зарплаты или выплаты. Эти деньги пока не входят в доступный баланс.']
 const d=data.date?dateText(data.date):''
 const copy=[
 ['Сколько денег есть сейчас?','Только деньги, которые уже у тебя на руках или на картах. Не включай будущую зарплату и накопления.'],
 ['Сколько уже в копилке?','Только отдельные накопления. Деньги на руках и будущую зарплату сюда не добавляй. Если накоплений нет, пропусти этот шаг.'],
 null,
 [d?`Сколько денег нужно на платежи до ${d}?`:'Сколько денег нужно на ближайшие платежи?','Учти только то, что ещё нужно оплатить. Например, аренду и интернет.'],
 [d?`План до ${d}`:'Твой бюджет','']
 ]
 if(s===1&&allocated())return ['Сколько денег было в копилке до расчёта?', 'Укажи всю сумму, включая деньги, которые пойдут на оплату счетов.']
 return copy[s]
}
function promptText(){
 const [question,hint]=wording()
 return `<h1 class="${question.length>37?'long':''}">${question}</h1>${hint?`<p>${hint}</p>`:''}`
}
function editStep(i){
 beforeEdit={...data}
 editOnly=true
 go(i)
}
function endEdit(cancel=false){
 if(!cancel)data.confirmed=allocated()
 if(cancel&&beforeEdit)Object.assign(data,beforeEdit)
 beforeEdit=null
 editOnly=false
}
function cta(){
 if(editOnly)return 'Готово'
 if(step===expectedStep&&!data.expected)return 'Пока не знаю'
 if(step===1&&!data.saved)return 'Пропустить'
 if(step===3&&!cents('due'))return 'Платежей нет'
 return forward()===4?'Показать план':'Дальше'
}
function frame(content,action='next',title=cta(),extra=''){
 const progress=FIRST_PLAN_ORDER
 const index=(step<4||step===incomeStep||step===expectedStep)&&!editOnly?`<div class="step">${progress.map((s,i)=>`<i class="${i<=progress.indexOf(step)?'on':''}"></i>`).join('')}</div>`:''
 return `<div class="top">${previous()!=null?btn('previous',ic('back',23)+'Назад','back'):btn('name',ic('back',23)+'Назад','back')}${index}${btn('leave',readOnly?ic('close',22):'Позже',readOnly?'text leave replay-exit':'text leave',readOnly?'Выйти из туториала':'')}</div><div class="content flow f${step}">${content}</div>${action?`<div class="foot">${extra}${btn(action,title,'primary')}</div>`:''}`
}
function ask(){
 if(step===incomeStep)return stability()
 if(step===expectedStep)return frame(`${figure('50% 50%')}${promptText()}${field('expected')}${keys()}`)
 if(step===0)return frame(`${figure()}${promptText()}${field('cash')}${keys()}`)
 if(step===1)return frame(`${figure('0% 0%')}${promptText()}${field('saved')}${keys()}`)
 if(step===2)return payDayPicker()
 if(step===3)return frame(`${figure('100% 50%')}${promptText()}${field('due')}${keys()}`)
 return plan()
}

const paths={plus:'M12 5v14M5 12h14',tick:'m5 12 4 4 10-10',back:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',close:'M6 6l12 12M6 18 18 6',date:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h2m4 0h2m-8 3h2',grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 14v6m-3-3h6',star:'M10 3Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 3ZM18 2v6m-3-3h6',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',pen:'M4 16 16 4l4 4L8 20H4zM14 6l4 4',clock:'M12 3a9 9 0 1 0 .1 0M12 7v5l3 2'}
const ic=(k,n=20)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const pic=(name,cl='ico')=>`<img class="${cl}" src="${art[name]}" alt="">`
const btn=(a,t,c='',label='')=>`<button type="button" class="${c}" data-act="${a}" ${label?`aria-label="${label}"`:''}>${t}</button>`
const num=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:2})
const rub=v=>num(v)+' р.'
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let step=6, sheet=null, focus=null
const data={steady:null,cash:'',date:'',expected:'',saved:'',confirmed:0,due:''}
const now=new Date()
const dateText=d=>d?new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'}):'Пока не знаю'
const cents=k=>Math.round(Number(String(data[k]).replace(',','.'))*100)
const money=k=>rub(cents(k)/100)

const labels={cash:'Деньги на картах и наличными',saved:'Копилка',due:'Сумма предстоящих платежей',expected:'Ожидаемая сумма следующей выплаты'}
function figure(which='pig'){
 return `<div class="hero">${which==='pig'?pic('pig','mascot'):`<div class="pose" style="background-image:url(${art.reactions});background-position:${which}"></div>`}${pic('coin','coin')}${pic('coin','coin right')}<span class="spark s1">✦</span><span class="spark s2">✦</span></div>`
}
function field(key){
 const v=data[key]
 return `<label class="cashbox ${focus===key?'current':''}"><span class="first-amount-field"><span class="first-amount-mirror" aria-hidden="true">${esc(v||'0')}</span><input type="text" autocomplete="off" inputmode="none" data-key="${key}" maxlength="11" aria-label="${labels[key]}" value="${esc(v)}" placeholder="0"></span><b>BYN</b></label>`
}
const keys=()=>`<div class="pad">${[1,2,3,4,5,6,7,8,9,',',0,'erase'].map(x=>btn('key:'+x,x==='erase'?'<svg width="28" height="23" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M10 3H24Q26 3 26 5V19Q26 21 24 21H10L2 12ZM13 9L19 15M13 15L19 9"/></svg>':x,'key',x==='erase'?'Стереть':String(x))).join('')}</div>`
function payDayPicker(){
 const selected=data.date?Number(data.date.slice(-2)):0
 const options=Array.from({length:31},(_,i)=>`<option value="${i+1}"${selected===i+1?' selected':''}>${i+1}</option>`).join('')
 return frame(`${figure('50% 50%')}${promptText()}<label class="payday-picker"><span>Число месяца</span><div class="payday-choice"><select data-payday aria-label="Число следующей выплаты"><option value="" disabled${selected?'':' selected'}>Выбрать</option>${options}</select>${ic('next',22)}</div><small>${data.date?'Ближайшая выплата: '+esc(dateText(data.date)):'Покажем ближайшую дату'}</small></label>`,data.date?'next':'unknown',data.date?cta():'Пока не знаю',data.date?btn('unknown','Пока не знаю','text later'):'')
}

function plan(){
 const lines=[['cash','wallet','Деньги сейчас',0],['due','book','Предстоит оплатить',3],['saved','coin','В копилке',1],['date','clock','Дата выплаты',2],['expected','wallet','Ожидаемая выплата',expectedStep]]
 const rows=lines.filter(([k])=>k!=='saved'||!shortage()||!cents(k)).map(([k,img,label,i])=>btn('edit:'+i,`${k==='date'?ic('date',23):pic(img)}<span class="grow">${label}</span><b>${k==='date'?(data.date?dateText(data.date):'Не указана'):(k==='expected'&&!data.expected?'Не указана':money(k))}</b>${ic('next',16)}`,'row')).join('')
 return frame(`${promptText()}${result()}<div class="pane recap">${rows}</div><p class="recap-note">Ожидаемая выплата не включена в бюджет до её получения.</p>`,'finish',readOnly?'Завершить просмотр':'Сохранить план')
}


// Only confirmed savings can be applied. Changes can reduce this amount but never raise it.
const shortage=()=>Math.max(0,cents('due')-cents('cash'))
const savingsLimit=()=>Math.min(shortage(),cents('saved'))
const allocated=()=>Math.min(data.confirmed,savingsLimit())
const savingsLeft=()=>cents('saved')-allocated()
const left=()=>cents('cash')+allocated()-cents('due')
const offer=()=>Math.min(Math.max(0,-left()),savingsLeft())
function savingsPanel(){
 const used=allocated(), amount=offer()
 if(!used&&!amount)return ''
 return `<div class="fromPig">
 <button class="row savingsLine" data-act="edit:1">${pic('coin')}<span class="grow">${used?'Останется в копилке':'В копилке'}</span><b>${rub(savingsLeft()/100)}</b>${ic('next',16)}</button>
 ${used?`<div class="between used"><span>На платежи из копилки</span><b>${rub(used/100)}</b></div>${btn('undoMoney','Отменить','text undo')}`:''}
 ${amount?btn('useMoney','Взять '+rub(amount/100)+' из копилки','take'):''}
 </div>`
}
function confirmMoney(){
 const amount=offer()
 const remaining=shortage()-allocated()-amount
 const line=(label,n)=>`<div class="between"><span>${label}</span><b>${rub(n/100)}</b></div>`
 return `<div class="between"><h2>Взять ${rub(amount/100)} из копилки?</h2>${closeBtn()}</div>
 <p>${remaining?'Этой суммы хватит на часть платежей.':'Этой суммы хватит, чтобы оплатить все счета.'}</p>
 <div class="pane transfer">${line('Сейчас в копилке',savingsLeft())}${line('На оплату счетов',amount)}${line('Останется в копилке',savingsLeft()-amount)}${remaining?line('Ещё не хватает',remaining):''}</div>
 ${btn('confirmMoney','Взять '+rub(amount/100),'primary')}${btn('close','Оставить в копилке','text decline')}`
}
function result(){
 const free=left()
 let title=data.date?'Свободно до выплаты':'Доступно сейчас',amount=rub(free/100),hint=data.date?'До '+dateText(data.date):'После обязательных платежей.'
 if(free<0){
  title=allocated()?'На платежи ещё не хватает':'На платежи не хватает'; amount=rub(-free/100)
  hint=`Нужно ${money('due')}, есть ${rub((cents('cash')+allocated())/100)}`
 }else if(!free){
  title=cents('cash')||allocated()?'После платежей останется':'Доступно сейчас'
  hint=cents('cash')||allocated()?'Весь остаток понадобится на оплату счетов.':'Когда получишь деньги, нажми «Доход» на главной.'
 }
 return `<div class="sum"><div class="between"><b>${title}</b>${ic('clock')}</div><div class="big ${free<0?'gold':allocated()?'grn':'pink'}">${amount}</div><p>${hint}</p>${savingsPanel()}</div>`
}

let busy=false
const closeBtn=()=>btn('close',ic('close'),'close','Закрыть')
function render(){
 main.innerHTML='<div class="stage">'+ask()+(sheet?'<div class="veil"><div class="sheet" role="dialog" aria-modal="true">'+confirmMoney()+'</div></div>':'')+'</div>'
 updateButtons()
 sizing()
}
function sizing(){
 main.style.setProperty('--height',Math.min(920,main.clientHeight+86)+'px')
 main.classList.toggle('compact',main.clientHeight<721)
 main.querySelectorAll('[data-key]').forEach(fitFirstPlanAmount)
}
const resize=new ResizeObserver(sizing)
resize.observe(main)
const dispose=()=>{resize.disconnect();container.remove()}
async function finishFirstPlan(later){
 busy=true;main.inert=true
 try{
  if(later)await skip()
  else await accept({initial:true,steady:data.steady,date:data.date,expected:data.expected?cents('expected')/100:null,cash:cents('cash')/100,due:cents('due')/100,saved:savingsLeft()/100,fromSavings:allocated()/100})
  dispose()
 }catch{
  busy=false;main.inert=false
  render()
  const msg=document.createElement('div')
  msg.setAttribute('role','alert')
  msg.textContent='Не удалось сохранить данные. Попробуй ещё раз.'
  main.querySelector('.foot,.content').prepend(msg)
 }
}
function selectField(el){
 focus=el.dataset.key
 main.querySelectorAll('.cashbox').forEach(b=>b.classList.toggle('current',b.contains(el)))
}
function updateButtons(){
 const button=main.querySelector('[data-act="next"]')
 if(!button)return
 button.textContent=cta()
}
function update(el,str){
 let k=el.dataset.key
 let val=str.replace('.',',').replace(/^,/,'0,').replace(/^0+(?=\d)/,'')
 if(!/^\d{0,8}(,\d{0,2})?$/.test(val))val=data[k]
 el.value=data[k]=val
 fitFirstPlanAmount(el);updateButtons()
}
function enterKey(x){
 let el=main.querySelector(`[data-key="${focus}"]`)
 if(!el)return
 let s=el.value
 update(el,x==='erase'?s.slice(0,-1):s+x)
}
function go(i){

 step=i
 focus=({0:'cash',1:'saved',3:'due',[expectedStep]:'expected'})[i]??null
}
main.addEventListener('focusin',e=>{if(e.target.dataset.key)selectField(e.target)})
main.addEventListener('input',e=>{if(e.target.dataset.key)update(e.target,e.target.value)})
main.addEventListener('change',e=>{if(e.target.hasAttribute('data-payday')){data.date=nextPayDateForDay(e.target.value,now);render();}})
main.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&sheet){sheet=null;render(true);return}
 if(busy||sheet||e.ctrlKey||e.metaKey||e.altKey||!focus)return
 if(e.key==='Enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();main.querySelector('[data-act="next"]')?.click();return}
 if(e.target.dataset.key)return
 if(/^[0-9.,]$/.test(e.key)||e.key==='Backspace'){e.preventDefault();enterKey(e.key==='Backspace'?'erase':e.key)}
})
main.addEventListener('click',e=>{
 const t=e.target.closest('button')
 if(e.target.classList.contains('veil')){sheet=null;render(true);return}
 if(!t)return
 let [a,x]=t.dataset.act.split(':'),i=+x,keep=false
 if(busy||sheet&&!t.closest('.sheet'))return
 switch(a){
 case 'name':dispose();backToName();return
 case 'finish':finishFirstPlan(false);return
 case 'leave':finishFirstPlan(true);return
 case 'key':enterKey(x);return
 case 'steady':data.steady=!!i;go(2);break
 case 'unknown':data.date=''; // continue without a daily estimate
 case 'next':go(forward());endEdit();break
 case 'previous':go(previous());endEdit(true);break
 case 'edit':editStep(i);break

 case 'useMoney':if(offer()>0)sheet=['transfer',offer()];break
 case 'confirmMoney':
  if(sheet?.[0]==='transfer'&&sheet[1]===offer())data.confirmed=allocated()+offer()
  sheet=null;break
 case 'undoMoney':data.confirmed=0;break
 case 'close':sheet=null;break
 }
 render()
})
render()
}


const SEASONAL_PIG_CRACKS=[
  'M54 43l-6 10 5 5-7 11 3 12m-1-28-8 4-5 8',
  'M47 24l-4 9 5 8-7 9m2-17-10 4-6-3',
  'M82 42l-12 9 3 9-9 5 4 15m5-20 9 4',
  'M53 58l12-5 5-9 9-4m-33 29-8 1-7 12m37-2-3 9'
];
const SEASONAL_PIG_TAPS=5,SEASONAL_PIG_RECOVER_MS=7000;
const SEASONAL_PIG_SHEET='./assets/months/seasonal-pigs.webp';
const SEASONAL_PIG_CROPS=[[46,14,353,363],[401,66,701,362],[753,67,1062,364],[47,399,352,695],[398,400,706,696],[751,401,1062,696],[43,734,354,1033],[397,734,706,1033],[753,735,1063,1033],[40,1078,356,1384],[393,1076,721,1408],[747,1076,1063,1386]];
const SEASONAL_PIG_FRAGMENTS=[
  ['0,0 51,0 45,35 53,48 26,61 0,48',-43,-20,-62],
  ['51,0 100,0 100,48 67,39 53,48 45,35',36,-39,61],
  ['0,48 26,61 53,48 40,75 37,100 0,100',-40,25,-105],
  ['53,48 67,39 100,48 100,100 70,100 63,73',40,24,106],
  ['53,48 63,73 70,100 37,100 40,75',5,46,54]
];
function seasonalPigHtml(month,{tutorial=false}={}){
  const i=Math.max(0,Math.min(11,Math.floor(Number(month)||1)-1));
  const [x,y,right,bottom]=SEASONAL_PIG_CROPS[i], pad=4,w=right-x+2*pad,h=bottom-y+2*pad;
  const prefix=tutorial?'tutorialPig':'seasonalPig';
  const cropId=prefix+'Crop'+i, picId=prefix+'Image'+i;
  const fragments=SEASONAL_PIG_FRAGMENTS.map(([points],j)=>'<clipPath id="'+prefix+'Shard'+i+'-'+j+'"><polygon points="'+points+'"/></clipPath>').join('');
  const pieces=SEASONAL_PIG_FRAGMENTS.map(([,dx,dy,rot],j)=>'<g class="seasonal-pig-shard" style="--dx:'+dx+'px;--dy:'+dy+'px;--rot:'+rot+'deg"><g clip-path="url(#'+prefix+'Shard'+i+'-'+j+')"><use href="#'+picId+'"/></g></g>').join('');
  const crackMask=prefix+'CrackMask'+i;
  const cracks=SEASONAL_PIG_CRACKS.map((d,j)=>'<g class="seasonal-pig-crack" data-crack="'+(j+1)+'"><path d="'+d+'" stroke="#ffcad9" stroke-width="2.4" transform="translate(.35 .55)"/><path d="'+d+'" stroke="#8f3755" stroke-width="1.25"/></g>').join('');
  const coins=[[-43,-34,-75],[35,-43,80],[4,-42,54],[-34,28,-95],[32,29,100],[7,40,-45]].map(([dx,dy,rot],j)=>'<g class="seasonal-pig-coin" style="--dx:'+dx+'px;--dy:'+dy+'px;--rot:'+rot+'deg;--delay:'+j*12+'ms"><circle cx="50" cy="50" r="6" fill="url(#'+prefix+'Gold'+i+')" stroke="#edb75f" stroke-width=".6"/><circle cx="50" cy="50" r="4.3" fill="none" stroke="#fff1b1" stroke-width=".55"/><path d="M50 47v6m-2.5-3h5" stroke="#c48b37" stroke-width=".8" stroke-linecap="round"/></g>').join('');
  return '<button type="button" class="seasonal-pig" id="'+(tutorial?'tutorialPigBtn':'seasonalPigBtn')+'" aria-label="Разбить копилочку и пересчитать бюджет"><svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="'+cropId+'" clipPathUnits="userSpaceOnUse"><rect x="'+(x-pad)+'" y="'+(y-pad)+'" width="'+w+'" height="'+h+'"/></clipPath><g id="'+picId+'"><svg x="0" y="0" width="100" height="100" viewBox="'+(x-pad)+' '+(y-pad)+' '+w+' '+h+'" overflow="hidden"><image href="'+SEASONAL_PIG_SHEET+'" width="1086" height="1448" clip-path="url(#'+cropId+')"/></svg></g>'+fragments+'<mask id="'+crackMask+'" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" style="mask-type:alpha"><use href="#'+picId+'"/></mask><radialGradient id="'+prefix+'Gold'+i+'" cx="30%" cy="20%" r="80%"><stop stop-color="#fffad0"/><stop offset=".55" stop-color="#f8cb6a"/><stop offset="1" stop-color="#ba8133"/></radialGradient></defs><g class="seasonal-pig-whole"><use href="#'+picId+'"/><g mask="url(#'+crackMask+')" fill="none" stroke-linecap="round" stroke-linejoin="round">'+cracks+'</g></g><g class="seasonal-pig-burst">'+pieces+coins+'</g></svg></button>';
}

const seasonalPigBindings=new WeakMap();
function seasonalPigSfx(win,stage=SEASONAL_PIG_TAPS){
  try{
    const Ctx=win.AudioContext||win.webkitAudioContext;if(!Ctx)return;
    const c=new Ctx(),t=c.currentTime;c.resume?.().catch(()=>{});
    const master=c.createGain();master.gain.value=.18;master.connect(c.destination);
    const tone=(when,f,d)=>{
      const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.setValueAtTime(f,when);o.frequency.exponentialRampToValueAtTime(f*.64,when+d);g.gain.setValueAtTime(.32,when);g.gain.exponentialRampToValueAtTime(.001,when+d);o.connect(g);g.connect(master);o.start(when);o.stop(when+d);
    };
    tone(t+.015,380-stage*30,.085);
    if(stage<SEASONAL_PIG_TAPS){if(stage>1)tone(t+.045,670+stage*70,.05);win.setTimeout(()=>{c.close().catch(()=>{})},260);return;}
    const burst=t+.6,len=Math.floor(c.sampleRate*.13),buf=c.createBuffer(1,len,c.sampleRate),samples=buf.getChannelData(0);
    for(let i=0;i<len;i++)samples[i]=(Math.random()*2-1)*Math.pow(1-i/len,3);
    const n=c.createBufferSource(),bp=c.createBiquadFilter(),ng=c.createGain();n.buffer=buf;bp.type='bandpass';bp.frequency.value=1850;bp.Q.value=1.5;ng.gain.value=.45;n.connect(bp);bp.connect(ng);ng.connect(master);n.start(burst);
    [970,1460,1840].forEach((f,i)=>tone(burst+.045+i*.055,f,.13));
    win.setTimeout(()=>{c.close().catch(()=>{})},1600);
  }catch{} // sound is optional; cannot block reset UI
}
function bindSeasonalPig(button,onOpen,{soundEnabled=false}={}){
  if(!button||typeof onOpen!=='function')return ()=>{};
  seasonalPigBindings.get(button)?.();
  const win=button.ownerDocument?.defaultView||globalThis;
  let timer=0,running=false,disposed=false,stage=0,lastTap=0;
  const clearTimer=()=>{win.clearTimeout(timer);timer=0;};
  const reset=()=>{
    clearTimer();stage=0;lastTap=0;
    button.classList.remove('seasonal-pig-breaking','seasonal-pig-hit');
    button.removeAttribute('data-pig-stage');button.removeAttribute('aria-busy');
    button.setAttribute('aria-label','Разбить копилочку и пересчитать бюджет');
  };
  const finish=()=>{
    if(!running||disposed)return;
    running=false;reset();
    if(button.isConnected!==false)onOpen();
  };
  const click=()=>{
    if(disposed||running)return;
    if(stage&&Date.now()-lastTap>=SEASONAL_PIG_RECOVER_MS)reset();
    clearTimer();lastTap=Date.now();stage++;
    button.setAttribute('data-pig-stage',String(stage));
    if(soundEnabled)seasonalPigSfx(win,stage);
    if(stage===SEASONAL_PIG_TAPS){
      running=true;button.classList.remove('seasonal-pig-hit');
      button.setAttribute('aria-busy','true');
      if(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches){finish();return;}
      button.classList.add('seasonal-pig-breaking');timer=win.setTimeout(finish,1150);return;
    }
    button.setAttribute('aria-label','Копилочка треснула. Нажми ещё '+(SEASONAL_PIG_TAPS-stage));
    button.classList.remove('seasonal-pig-hit');
    void button.offsetWidth;
    button.classList.add('seasonal-pig-hit');
    timer=win.setTimeout(reset,SEASONAL_PIG_RECOVER_MS);
  };
  button.addEventListener('click',click);
  const destroy=()=>{
    if(disposed)return;disposed=true;running=false;reset();button.removeEventListener('click',click);
    if(seasonalPigBindings.get(button)===destroy)seasonalPigBindings.delete(button);
  };
  seasonalPigBindings.set(button,destroy);return destroy;
}

const PIG_TUTORIAL_QUESTION='Не следил за финансами и запутался в расчётах?';
const PIG_TUTORIAL_SOLUTION='Разбей копилочку, чтобы пересчитать бюджет без сброса месяца.';
function openSeasonalPigTutorial(dialog,month){
  if(!dialog||dialog.open)return;
  const win=dialog.ownerDocument.defaultView;
  let timers=[],disposePig=()=>{},step=0,finished=false;
  const clear=()=>{timers.forEach(id=>win.clearTimeout(id));timers=[];disposePig();disposePig=()=>{};};
  const later=(fn,ms)=>timers.push(win.setTimeout(fn,ms));
  const close=()=>{clear();dialog.close();};
  const button=(act,copy,cls='')=>'<button type="button" class="'+cls+'" data-pig-tutorial="'+act+'">'+copy+'</button>';
  const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function render(){
    clear();finished=false;
    const story=step===0
      ? '<div class="pig-tutorial-receipt" aria-hidden="true"><div class="pig-tutorial-receipt-head">Бюджет месяца</div><div class="pig-tutorial-row"><span>По плану</span><strong>600 BYN</strong></div><div class="pig-tutorial-row"><span>Деньги сейчас</span><strong>200 BYN</strong></div><div class="pig-tutorial-confused">?</div></div>'
      : '<div class="pig-tutorial-demo"><div class="pig-tutorial-demo-pig">'+seasonalPigHtml(month,{tutorial:true})+'<span class="pig-tutorial-pulse" aria-hidden="true"></span></div><div class="pig-tutorial-result" hidden><b>План Б</b><div class="pig-tutorial-row"><span>Деньги сейчас</span><strong>200 BYN</strong></div><div class="pig-tutorial-row"><span>Обязательные платежи</span><strong>60 BYN</strong></div><div class="pig-tutorial-row pig-tutorial-free"><span>Свободно</span><strong>140 BYN</strong></div><small>История расходов сохранена</small></div></div>';
    dialog.innerHTML='<header class="pig-tutorial-header"><small>Знакомство с Делишками · '+(step+1)+'/2</small><button type="button" data-pig-tutorial="close" aria-label="Закрыть туториал">×</button></header><div class="pig-tutorial-progress" aria-hidden="true"><i></i><i class="'+(step===1?'on':'')+'"></i></div><h2 id="pigTutorialTitle">'+(step===0?PIG_TUTORIAL_QUESTION:PIG_TUTORIAL_SOLUTION)+'</h2>'+story+'<small class="pig-tutorial-caption">Пример · твои данные не меняются</small><footer>'+ (step===0?button('next','Дальше','pig-tutorial-primary'):button('back','Назад')+button('replay','Повторить')+button('close','Готово','pig-tutorial-primary'))+'</footer>';
    if(step===1){
      const demo=dialog.querySelector('#tutorialPigBtn'),pulse=dialog.querySelector('.pig-tutorial-pulse');
      const complete=()=>{if(finished)return;finished=true;timers.forEach(id=>win.clearTimeout(id));timers=[];dialog.querySelector('.pig-tutorial-demo-pig').hidden=true;dialog.querySelector('.pig-tutorial-result').hidden=false;};
      disposePig=bindSeasonalPig(demo,complete);
      function strike(){if(finished||!dialog.open)return;demo.click();pulse.classList.remove('on');void pulse.offsetWidth;pulse.classList.add('on');}
      if(reduced){for(let i=0;i<5;i++)strike();}
      else for(let i=0;i<5;i++)later(strike,650+i*450);
    }
    dialog.querySelector('[data-pig-tutorial="close"]')?.focus({preventScroll:true});
  }
  const action=e=>{
    const act=e.target.closest('[data-pig-tutorial]')?.dataset.pigTutorial;
    if(act==='close')close();else if(act==='next'){step=1;render();}else if(act==='back'){step=0;render();}else if(act==='replay')render();
  };
  const cleanClose=()=>{clear();dialog.removeEventListener('click',action);dialog.removeEventListener('close',cleanClose);};
  dialog.addEventListener('click',action);dialog.addEventListener('close',cleanClose);
  dialog.showModal();render();
}


const rescueIcon=(name,size=21)=>`<img class="rescue-icon" src="./assets/board/${name}.png" width="${size}" height="${size}" alt="">`;
const rescueSvg=(path,size=22)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const rescueEsc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const rescueDateLabel=date=>date?new Date(date+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'}):'Не указана';
// Empty is unanswered, not an instruction to zero out a balance.
const rescueMoney=value=>{if(value==null||!String(value).trim())return null;const amount=parseMoney(value);return Number.isFinite(amount)&&amount>=0&&amount<=99999999?amount:null;};
const rescueEntry=value=>{const v=String(value).replace('.',',').replace(/^,/,'0,').replace(/^0+(?=\d)/,'');return /^\d{0,8}(,\d{0,2})?$/.test(v)?v:null;};

function mountBudgetRescue({cashEstimate,dueEstimate=null,savingsByn=0,nextDate='',onSave,onClose}){
 if(document.getElementById('budgetRescue'))return;
 const app=document.getElementById('app'),origin=document.activeElement,wasInert=app.inert;
 const host=document.createElement('section');host.id='budgetRescue';host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-labelledby','rescueHeading');
 const steps=['cash','due',...(savingsByn>0?['saved']:[]),...(!nextDate?['date']:[]),'review'];
 const data={cash:'',due:dueEstimate==null?'':String(dueEstimate).replace('.',','),saved:savingsByn>0?String(savingsByn).replace('.',','):null,date:nextDate||''};
 let step=0,editing=false,editOriginal=null,busy=false,error='';
 const close=()=>{if(busy)return;host.remove();app.inert=wasInert;document.body.classList.remove('rescue-open');origin?.focus?.({preventScroll:true});onClose?.();};
 const current=()=>steps[step];
 const valid=()=>current()==='date'||current()==='review'||rescueMoney(data[current()])!==null;
 const jump=value=>{const index=steps.indexOf(value);if(index>=0){editOriginal=data[value];step=index;editing=true;render();}};
 const move=()=>{if(!valid())return;step=editing?steps.length-1:Math.min(step+1,steps.length-1);editing=false;editOriginal=null;error='';render();};
 const button=(act,content,cl='',attrs='')=>`<button type="button" class="${cl}" data-rescue-act="${act}" ${attrs}>${content}</button>`;
 const keypad=()=>`<div class="rescue-pad">${[1,2,3,4,5,6,7,8,9,',',0,'erase'].map(k=>button('key:'+k,k==='erase'?rescueSvg('M4 5h16v14H4l-3-7 3-7m5 4 6 6m0-6-6 6',24):k,'',k==='erase'?'aria-label="Стереть"':'')).join('')}</div>`;
 const pig=pose=>`<div class="rescue-pose ${pose}" aria-hidden="true"></div>`;
 function questions(key){
  const copy={cash:['Сколько денег осталось?','Введи деньги на картах и наличными, без накоплений. Затем учтём платежи. История расходов сохранится.','rest'],due:['Что ещё нужно оплатить?','Укажи общую сумму обязательных платежей до следующей выплаты. Вычтем её из текущего остатка.','task'],saved:['Сколько осталось в копилке?','Уточним накопления в BYN. Они не будут добавлены к доступным на расходы деньгам.','saving']};
  const [title,hint,pose]=copy[key];
  const extra=key==='cash'?`<small>Сейчас в приложении: ${formatByn(cashEstimate)}</small>`:key==='saved'?`<small>Было в копилке: ${formatByn(savingsByn)}</small>`:'';
  return `<div class="rescue-flow"><span class="rescue-pill">${data.date?'План до '+rescueEsc(rescueDateLabel(data.date)):'План Б'}</span>${pig(pose)}<h1 id="rescueHeading">${title}</h1><p>${hint}</p>${extra}<label class="rescue-money"><span class="rescue-amount-field"><span class="rescue-amount-mirror" aria-hidden="true">${rescueEsc(data[key]||'0')}</span><input aria-label="${rescueEsc(title)}" inputmode="none" autocomplete="off" type="text" placeholder="0" value="${rescueEsc(data[key]??'')}"></span><b>BYN</b></label>${keypad()}</div><div class="rescue-buttons">${button('next','Дальше','rescue-primary',valid()?'':'disabled')}${key==='due'?button('zero','Обязательных платежей нет','rescue-text'):key==='saved'?button('unchanged','Оставить как есть','rescue-text'):''}</div>`;
 }
 function dateQuestion(){
  const day=data.date?Number(data.date.slice(-2)):0;
  return `<div class="rescue-flow">${pig('task')}<h1 id="rescueHeading">Какого числа следующая выплата?</h1><p>Если известно, выбери число месяца.</p><label class="rescue-select">Число месяца <select aria-label="Число следующей выплаты"><option disabled value="" ${!day?'selected':''}>Выбрать</option>${Array.from({length:31},(_,i)=>`<option value="${i+1}" ${day===i+1?'selected':''}>${i+1}</option>`).join('')}</select><small>${data.date?'Ближайшая выплата: '+rescueEsc(rescueDateLabel(data.date)):'Можно пропустить'}</small></label></div><div class="rescue-buttons">${button('next',data.date?'Дальше':'Пока не знаю','rescue-primary')}</div>`;
 }
 function review(){
  const cash=rescueMoney(data.cash)??0,due=rescueMoney(data.due)??0,saved=data.saved===null?null:rescueMoney(data.saved),free=Math.round((cash-due)*100)/100;
  const row=(key,name,icon,value)=>button('edit:'+key,`${rescueIcon(icon,26)}<span>${name}</span><b>${rescueEsc(value)}</b>${rescueSvg('m9 6 6 6-6 6',18)}`,'rescue-summary-row');
  return `<div class="rescue-review">${pig(free<0?'rest':'goal')}<h1 id="rescueHeading">Проверь новый план</h1><p>${data.date?'Новый план до '+rescueEsc(rescueDateLabel(data.date)):'Новый план'}</p><div class="rescue-total"><b>${free<0?'Не хватает на платежи':data.date?'Свободно до выплаты':'Доступно сейчас'}</b><strong class="${free<0?'rescue-deficit':''}">${formatByn(Math.abs(free))}</strong></div><div class="rescue-rows">${row('cash','Деньги сейчас','wallet',formatByn(cash))}${row('due','Обязательные платежи','book',formatByn(due))}${saved!==null?row('saved','В копилке отдельно','coin',formatByn(saved)):''}${steps.includes('date')?row('date','Дата выплаты','card',data.date?rescueDateLabel(data.date):'Не указана'):''}</div><div class="rescue-note"><b>История расходов и обычный план сохранятся.</b><br>Обновим указанные остатки и обязательные платежи.</div>${error?`<p class="rescue-error" role="alert">${rescueEsc(error)}</p>`:''}</div><div class="rescue-buttons">${button('save','Обновить план','rescue-primary',busy?'disabled':'')}</div>`;
 }
 function syncAmountDisplay(){
  const input=host.querySelector('input'),field=host.querySelector('.rescue-amount-field'),mirror=host.querySelector('.rescue-amount-mirror');
  if(!input||!field||!mirror)return;
  mirror.textContent=input.value||'0';field.dataset.length=String(Math.max(1,input.value.length));
  field.style.width=(mirror.offsetWidth+12)+'px';
 }
 function render(){
  const key=current();
  host.innerHTML=`<div class="rescue-shell"><div class="rescue-top">${step>0||editing?button('back',rescueSvg('m15 6-6 6 6 6',18)+'Назад','rescue-text'):'<span></span>'}<div class="rescue-progress" aria-label="Шаг ${step+1} из ${steps.length}">${steps.map((_,i)=>`<i class="${i<=step?'on':''}"></i>`).join('')}</div>${button('close',rescueSvg('M6 6l12 12M6 18 18 6'),'rescue-close','aria-label="Закрыть пересчёт"')}</div>${key==='review'?review():key==='date'?dateQuestion():questions(key)}</div>`;
  syncAmountDisplay();
 }
 function setValue(value){
  const key=current();if(!['cash','due','saved'].includes(key))return;
  const v=rescueEntry(value);if(v!==null)data[key]=v;
  // Reject invalid paste/keystrokes in both the displayed field and the saved value.
  const input=host.querySelector('input');if(input){input.value=data[key];syncAmountDisplay();}
  const next=host.querySelector('[data-rescue-act="next"]');if(next)next.disabled=!valid();
 }
 host.addEventListener('input',e=>{if(e.target.matches('input'))setValue(e.target.value);});
 host.addEventListener('change',e=>{if(e.target.matches('select')){data.date=nextPayDateForDay(e.target.value);render();}});
 host.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}});
 host.addEventListener('click',async e=>{
  const target=e.target.closest('button[data-rescue-act]');if(!target||target.disabled||busy)return;
  const [act,arg]=target.dataset.rescueAct.split(':');
  if(act==='close')close();
  else if(act==='back'){if(editing)data[current()]=editOriginal;step=editing?steps.length-1:Math.max(0,step-1);editing=false;editOriginal=null;render();}
  else if(act==='key'){const v=data[current()]??'';setValue(arg==='erase'?v.slice(0,-1):v+arg);}
  else if(act==='zero'){data.due='0';move();}
  else if(act==='unchanged'){data.saved=String(savingsByn);move();}
  else if(act==='next')move();
  else if(act==='edit')jump(arg);
  else if(act==='save'){
   const invalid=['cash','due',...(data.saved===null?[]:['saved'])].find(k=>rescueMoney(data[k])===null);
   if(invalid){jump(invalid);return;}
   busy=true;render();
   try{await onSave({cash:rescueMoney(data.cash),due:rescueMoney(data.due),savedByn:data.saved===null?null:rescueMoney(data.saved),nextDate:data.date});busy=false;close();}
   catch(e){busy=false;error=e?.message||'Не удалось сохранить план.';render();}
  }
 });
 app.inert=true;document.body.classList.add('rescue-open');document.body.append(host);render();host.querySelector('[data-rescue-act="close"]')?.focus({preventScroll:true});
 return close;
}


// Preview and save use the same instalments. Only the next 12 months are planned.
// For a bank schedule both figures come from the user, including any interest.
function welcomePayments(d,months){
  const total=d.debtKind?Number(d.debtTotal)||0:0;
  const room=Math.max(0,Math.min(...months.map(m=>m.delta)));
  const suggested=d.debtKind==='Долг'?Math.min(Math.ceil(total/12),Math.floor(room/2)):0;
  const amount=d.instalment?Number(d.instalment):suggested;
  let left=total;
  const payments=months.map(()=>{
    const value=Math.min(left,amount);
    left-=value;
    return value;
  });
  return {total,suggested,payments,left};
}

// Calculator and the silent dog reaction advance automatically; reading scenes wait for the user.
const WELCOME_AUTO_SCENES=new Set([6,10]);
const WELCOME_SCENES=[
 ['Ого, зарплата!','«Я весь месяц пахал. Надо себя наградить!»',3000,'Купить суши'],
 ['Суши на завтрак','«А что? Живём один раз!»',3000,'Купить новый айфон'],
 ['Новый айфон','«А как ещё красиво сфоткать суши?»',3000,'Купить шубу для пса'],
 ['И шуба для пса','«Он тоже работал. Грел мне ноги!»',3000,'Заглянуть в кошелёк'],
 ['Через два дня…','«Дружище, одолжишь до зарплаты?»',4000,'Собрать свой план'],
 ['Метод конвертов','У нас 150 монеток. Разложим их по конвертам для обязательных расходов. У меня это жильё, еда и уход за псом.',2000,'Посчитать расходы'],
 ['Считаем расходы','Считаем, сколько положить в каждый конверт на месяц.',3000,'Разложить монетки'],
 ['План готов!','В конвертах 149 монеток. Ещё одна осталась свободной.',3000,'Кто там?'],
 ['«А это мне?»','Кое-кто узнал свой конверт.',2000,'Купить вкусняшку'],
 ['Вкусняшка за 5','Было 50 монеток на пса. Осталось 45.',3000,'Угостить пса'],
 ['Хрум!','',1000,'Пёс просит ещё'],
 ['«А можно ещё?»','Дружок, давай не будем тратить весь конверт на вкусняшки. Тебе скоро на прививку, да и корм заканчивается. Если потом останутся монетки, купим ещё!',4000,'Открыть «Делишки»'],
 ['Теперь в телефон','В «Делишках» конверты станут карточками.',2000,'Перенести конверты'],
 ['План — ориентир','Можно потратить больше. «Делишки» покажут разницу.',3000,'Отложить монетку'],
 ['Свободный остаток','Монетку можно потратить или отложить. Пусть летит в Копилочку!',4000,'Заглянуть в будущее'],
 ['Сколько накопится?','В Копилочке видно, сколько монеток получится отложить за месяц или за год. Это ориентир. Меняешь план или записываешь траты — прогноз обновляется сам.',3000,'К моим расходам']
];
const WELCOME_STARTS=WELCOME_SCENES.map((_,i)=>WELCOME_SCENES.slice(0,i).reduce((t,line)=>t+line[2],0));
const WELCOME_TOTAL=WELCOME_STARTS.at(-1)+WELCOME_SCENES.at(-1)[2];
const WELCOME_BEATS=16;

// Keep the film, its artwork and the temporary form isolated from the app's input handlers.
function mountWelcome({finish,readOnly=false,onTour,onBirthday,demoStep=null,demoSample=false}){
const host=document.createElement('div'),app=document.getElementById('app');
host.id='welcome';
host.style.cssText='position:fixed;inset:0;z-index:99999;overflow:auto;overscroll-behavior:contain;background:#19131f;color-scheme:light';
const shadow=host.attachShadow({mode:'open'});
const browserTheme=document.querySelector('meta[name="theme-color"]');
const originalTheme=browserTheme?.getAttribute('content');
const fullBleed=matchMedia('(max-width:640px)');
let currentPalette=null;
function previewEdges(top='#19131f',bottom=top,dark=false){
 if(window.parent!==window)window.parent.postMessage({type:'delishki-phone-edges',top,bottom,dark},location.protocol==='file:'?'*':location.origin);
}
function refreshBackdrop(){
 if(!currentPalette||!fullBleed.matches){
   host.removeAttribute('data-welcome-backdrop');
   previewEdges();
   if(browserTheme&&originalTheme!=null)browserTheme.setAttribute('content',originalTheme);
   return;
 }
 const [view,stop,endVar]=currentPalette, colors=getComputedStyle(view);
 const top=colors.getPropertyValue('--paper').trim(),bottom=colors.getPropertyValue(endVar).trim();
 if(!top||!bottom)return;
 previewEdges(top,bottom,true);
 host.style.setProperty('--welcome-bg','linear-gradient(180deg,'+top+','+bottom+' '+stop+'%)');
 host.setAttribute('data-welcome-backdrop','');
 browserTheme?.setAttribute('content',top);
}
function showBackdrop(view,stop,endVar){currentPalette=[view,stop,endVar];refreshBackdrop();}
function clearBackdrop(){currentPalette=null;refreshBackdrop();}
shadow.innerHTML=String.raw`<div id="deli-hello" lang="ru">
<style>
#deli-hello{padding:10px 0;--ink:#27162e;--cream:#fffbee}
#deli-hello *{box-sizing:border-box}
#deli-hello .dh-phone{container-type:inline-size;position:relative;width:min(100%,372px);margin:auto;border-radius:34px;overflow:hidden;font:500 16px/1.35 ui-rounded,"SF Pro Rounded",-apple-system,system-ui,sans-serif;letter-spacing:-.025em;color:var(--ink);box-shadow:0 6px 20px #260b3420;isolation:isolate;touch-action:pan-y}
#deli-hello [hidden]{display:none!important}
#deli-hello button{appearance:none;display:flex;align-items:center;justify-content:center;gap:7px;letter-spacing:inherit;font:inherit;color:inherit;border:0;background:none;padding:0;min-height:44px;touch-action:manipulation;transition:transform .18s,background .25s}
#deli-hello button:active{transform:scale(.965)}
#deli-hello svg{display:block;flex:none}
#deli-hello .dh-story{--paper:#ffb8d5;--base:#ffdfec;position:relative;display:flex;flex-direction:column;min-height:182cqw;background:linear-gradient(180deg,var(--paper),var(--base) 64%);padding:19px 0 23px}
#deli-hello .dh-story[data-part="1"]{--paper:#a2e3cd;--base:#d5f8e6}
#deli-hello .dh-story[data-part="2"]{--paper:#ffbd8f;--base:#ffe5c1}
#deli-hello .dh-story[data-part="3"]{--paper:#bdabff;--base:#e6deff}
#deli-hello .dh-bars{display:flex;gap:5px;margin:0 22px 4px;position:relative;z-index:2}
#deli-hello .dh-bars i{height:4px;flex:1;background:#31112d25;border-radius:6px}
#deli-hello .dh-bars .on{background:var(--ink)}
#deli-hello .dh-top{display:flex;align-items:center;position:relative;z-index:2;padding:1px 22px}
#deli-hello .dh-logo{font-size:23px;font-weight:950;letter-spacing:-1.35px;line-height:1;margin-right:auto}
#deli-hello .dh-skip{font-size:14px;font-weight:650}
#deli-hello .dh-sound{width:44px;margin-right:5px}
#deli-hello .dh-hero{position:relative;isolation:isolate}
#deli-hello .dh-hero:before,#deli-hello .dh-hero:after{content:"";position:absolute;inset:-15% 0 -6%;z-index:-1;opacity:var(--rays,1);background:repeating-conic-gradient(from -8deg at 50% 54%,#fff8df88 0 8deg,transparent 8deg 20deg);mask-image:radial-gradient(ellipse,#000 6%,transparent 81%);-webkit-mask-image:radial-gradient(ellipse,#000 6%,transparent 81%)}
#deli-hello .dh-hero:after{inset:0;background:radial-gradient(#9b356633 1px,transparent 1.2px) 0 0/5px 5px;mask-image:radial-gradient(ellipse,#000 30%,transparent 72%);-webkit-mask-image:radial-gradient(ellipse,#000 30%,transparent 72%)}
#deli-hello .dh-art{width:100%;height:auto;overflow:visible;stroke:var(--ink);stroke-linecap:round;stroke-linejoin:round;stroke-width:3.3;fill:none}
#deli-hello .dh-copy{position:relative;text-align:center;padding:1.6cqw 16px 5cqw;flex:1;display:flex;align-items:center;flex-direction:column;justify-content:center}
#deli-hello h2.dh-title{font:950 11.6cqw/.98 ui-rounded,"SF Pro Rounded",-apple-system,system-ui,sans-serif;letter-spacing:-.06em;margin:0;color:var(--ink);text-wrap:balance}
#deli-hello .dh-copy p{color:#40293e;font-size:clamp(15px,4.45cqw,17px);line-height:1.36;letter-spacing:-.018em;max-width:84cqw;margin:15px auto 0;text-wrap:pretty}
#deli-hello .dh-copy b{font-weight:800;white-space:nowrap;color:var(--ink)}
#deli-hello .dh-foot{display:flex;gap:11px;padding:0 21px;margin-top:8px}
#deli-hello .dh-next,#deli-hello .dh-back{font-weight:750;border-radius:30px;min-height:55px;gap:11px}
#deli-hello .dh-next{background:var(--ink);color:var(--cream);font-size:clamp(15px,4.55cqw,18px);flex:1}
#deli-hello .dh-back{width:55px;border:1.8px solid var(--ink)}
#deli-hello .dh-next:hover{background:#412245}
#deli-hello .dh-rise{animation:dpintro .48s cubic-bezier(.16,.95,.35,1.22) both;transform-origin:50% 70%}
#deli-hello .dh-read{animation:dpwords .32s ease-out both}
#deli-hello .dh-float,#deli-hello .dh-wave,#deli-hello .dh-money,#deli-hello .dh-blink,#deli-hello .dh-shine,#deli-hello .dh-slide{transform-box:fill-box;transform-origin:center}
#deli-hello .dh-float{animation:dphop 2.8s ease-in-out infinite}
#deli-hello .dh-wave{transform-origin:38% 92%;animation:dpwave 3.2s ease-in-out infinite}
#deli-hello .dh-money{animation:dpmoney 3s ease-in-out infinite alternate}
#deli-hello .dh-blink{animation:dpblink 4.1s linear infinite}
#deli-hello .dh-shine{animation:dptwinkle 2s ease-in-out infinite alternate}
#deli-hello .dh-slide{animation:dpdrop .78s ease-out both}
#deli-hello .dh-delay{animation-delay:-1.3s}
#deli-hello .dh-stop *{animation:none!important;transition:none!important}
@keyframes dpintro{from{transform:translateY(17px) scale(.95)}to{transform:none;opacity:1}}
@keyframes dpwords{from{transform:translateY(7px)}to{transform:none;opacity:1}}
@keyframes dphop{0%,100%{transform:translateY(2px) rotate(1deg)}50%{transform:translateY(-6px) rotate(-1deg)}}
@keyframes dpwave{0%,35%,100%{transform:rotate(0)}9%,26%{transform:rotate(14deg)}18%{transform:rotate(-9deg)}}
@keyframes dpmoney{to{transform:translateY(-9px) rotate(13deg)}}
@keyframes dpblink{0%,45%,49%,100%{transform:scaleY(1)}47%{transform:scaleY(.04)}}
@keyframes dptwinkle{to{transform:scale(.52) rotate(19deg);opacity:.55}}
@keyframes dpdrop{from{transform:translateY(-40px) rotate(-11deg)}to{transform:none;opacity:1}}
@media(prefers-reduced-motion:reduce){#deli-hello *{animation:none!important;transition:none!important}}
</style>
<style>
#deli-hello .dh-cost:has(.dh-why){grid-template-columns:1fr 32%}
#deli-hello .dh-cost .dh-why,#deli-hello .dh-pair .dh-why{width:100%;min-width:0;justify-content:flex-start;gap:8px;text-align:left;line-height:1.1}
#deli-hello .dh-why small{display:flex;align-items:center;justify-content:center;width:16px;height:16px;border:1.4px solid #40264390;color:#543251;border-radius:50%;font-weight:770;font-size:11px;flex-shrink:0}
#deli-hello .dh-info-layer{position:absolute;inset:0;background:#22143477;z-index:7;display:flex;flex-direction:column;justify-content:center;padding:0 12px}
#deli-hello .dh-info{position:relative;background:#fffbf5;border-radius:29px;padding:20px;box-shadow:0 12px 40px #2c09363b;overflow-wrap:anywhere;animation:dhintro .26s ease-out}
#deli-hello .dh-info .dh-head{display:flex;align-items:center;gap:11px}
#deli-hello .dh-info .dh-head svg{width:42px;height:42px;transform:rotate(-8deg)}
#deli-hello .dh-head h3{margin:0;color:var(--ink);font:900 23px/1.05 ui-rounded,system-ui,sans-serif;letter-spacing:-.04em}
#deli-hello .dh-head button{margin-left:auto;min-width:44px;font-weight:500;font-size:26px;margin-right:0}
#deli-hello .dh-info p{font-size:15px;line-height:1.32;margin:10px 0 0;color:#472942}
#deli-hello .dh-info .dh-qn{font-weight:800;font-size:18px;line-height:1.16;margin-top:16px;color:var(--ink)}
#deli-hello .dh-info label{font-size:14px;font-weight:700}
#deli-hello .dh-amount{display:flex;align-items:center;gap:10px;margin-top:7px}
#deli-hello .dh-amount input{appearance:none;min-width:0;flex:1;background:#fff;color:var(--ink);border:1.5px solid #54385270;padding:0 13px;border-radius:16px;height:50px;font:700 19px ui-rounded,system-ui,sans-serif}
#deli-hello .dh-info .dh-amount button{min-height:50px;font-size:16px;padding:0 21px;background:var(--ink);color:#fff7fc;border-radius:25px;font-weight:700}
#deli-hello .dh-info [role=alert]{margin-top:5px;font-size:13px}
#deli-hello .dh-info a{color:inherit;text-underline-offset:2px}
</style>
<div class="dh-phone" aria-label="Знакомство с Делишками">
<div class="dh-info-layer" hidden><section class="dh-info" role="dialog" aria-modal="true" aria-labelledby="dh-topic"></section></div>
<style>
#deli-hello .dh-film{--paper:#ffd24f;--film2:#ffe99b;display:flex;flex-direction:column;position:relative;min-height:max(630px,183cqw);padding:17px 0 22px;background:var(--film2);isolation:isolate}
#deli-hello .dh-film[data-scene="1"]{--paper:#ffad7d;--film2:#ffe0ae}
#deli-hello .dh-film[data-scene="2"]{--paper:#81d9ef;--film2:#cdf8f0}
#deli-hello .dh-film[data-scene="3"]{--paper:#f795bd;--film2:#ffdaec}
#deli-hello .dh-film[data-scene="4"]{--paper:#a594e5;--film2:#e1dbff}
#deli-hello .dh-film[data-envelopes]{--paper:#acddff;--film2:#e0f3ff}
#deli-hello .dh-film .dh-ledger-title{display:none}
#deli-hello .dh-film[data-envelopes][data-intro] .dh-ledger-title{display:block}
#deli-hello .dh-film[data-envelopes][data-intro] [data-take].dh-current{display:none}
#deli-hello .dh-film[data-envelopes="desk"] .dh-film-art{width:93%}
#deli-hello .dh-film[data-scene="6"] .dh-transport{flex-direction:row}
#deli-hello .dh-film[data-scene="6"] .dh-audio{order:-1}
#deli-hello .dh-captioning p:empty{display:none}
#deli-hello .dh-film[data-intro] .dh-captioning h2{font-size:8.5cqw;line-height:1.04;white-space:pre-line}
#deli-hello .dh-film[data-envelopes="desk"] [data-take="5"] [data-move^="paper"]>g{animation:dh-hover-paper 2.8s 2s ease-in-out infinite}
@keyframes dh-hover-paper{50%{transform:translateY(-5px)}}
#deli-hello .dh-film[data-envelopes="snack"]{--paper:#ffabb7;--film2:#ffead7}
#deli-hello .dh-film[data-envelopes="phone"]{--paper:#8ce2cc}
#deli-hello .dh-film[data-envelopes] .dh-film-art>ellipse,#deli-hello .dh-film[data-envelopes] .dh-film-art>.dh-shine{display:none}
#deli-hello .dh-film[data-envelopes] [data-take].dh-current{animation:none}
#deli-hello .dh-film[data-envelopes] .dh-captioning h2{font-size:8.6cqw}
#deli-hello .dh-tilt{transform-origin:186px 161px;animation:dhtilt 2.4s ease-in-out infinite}
#deli-hello .dh-ears{animation:dhears 1.15s ease-in-out infinite}
#deli-hello .dh-wag{transform-origin:250px 274px;animation:dhwag .57s ease-in-out infinite alternate}
@keyframes dhtilt{45%,68%{transform:translateY(4px) rotate(-8deg)}}
@keyframes dhears{45%{transform:translateY(5px)}}
@keyframes dhwag{from{transform:rotate(-14deg)}to{transform:rotate(12deg)}}
#deli-hello .dh-film:before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,var(--paper),transparent 80%);z-index:-3}
#deli-hello .dh-film .dh-top{padding:0 20px}
#deli-hello .dh-cut{display:flex;align-items:center;justify-content:center;position:relative;flex:1}
#deli-hello .dh-cut:after,#deli-hello .dh-cut:before{content:'';position:absolute;inset:-9% 0 -7%;z-index:-1;background:repeating-conic-gradient(from 6deg,#fffde3a6 0 9deg,transparent 9deg 22deg);mask-image:radial-gradient(ellipse,#000 6%,transparent 73%);-webkit-mask-image:radial-gradient(ellipse,#000 6%,transparent 73%);opacity:var(--rays)}
#deli-hello .dh-cut:after{background:radial-gradient(#75376e33 1px,transparent 1.15px) 0 0/5px 5px}
#deli-hello .dh-film svg.dh-film-art{width:100%;height:auto;fill:none;stroke:#29152e;stroke-linecap:round;stroke-linejoin:round;stroke-width:3.5;overflow:visible}
#deli-hello .dh-captioning{padding:5px 17px 12px;text-align:center;min-height:42cqw;display:flex;flex-direction:column;justify-content:center}
#deli-hello .dh-captioning h2{color:#28162f;font:950 10.1cqw/.98 ui-rounded,system-ui,sans-serif;letter-spacing:-.05em;text-wrap:balance;margin:0}
#deli-hello .dh-captioning p{font-size:clamp(15px,4.6cqw,18px);color:#39213d;font-weight:600;line-height:1.26;margin:11px 1px 0;text-wrap:balance}
#deli-hello .dh-film .dh-transport{display:flex;align-items:center;justify-content:space-between;flex-direction:row-reverse;padding:8px 26px 6px 21px}
#deli-hello .dh-film .dh-play{position:relative;width:72px;height:72px;border:3px solid var(--ink);border-radius:50%;background:#ff84bb;color:var(--ink);box-shadow:0 5px 0 var(--ink);isolation:isolate}
#deli-hello .dh-film[data-intro] .dh-play{animation:dh-pulse 1.65s ease-in-out infinite}
#deli-hello .dh-film[data-intro] .dh-play::before{content:'';position:absolute;inset:-3px;border-radius:inherit;border:3px solid #ca336e;pointer-events:none;animation:dh-ripple 1.65s ease-out infinite}
#deli-hello .dh-film[data-intro] .dh-play svg{animation:dh-nudge 1.65s ease-in-out infinite}
#deli-hello .dh-film .dh-play:active{animation:none;transform:translateY(4px);box-shadow:0 1px 0 var(--ink)}
#deli-hello .dh-film:not([data-intro]) .dh-transport{padding:10px 5cqw 9px;gap:2.2cqw;min-height:86px}
#deli-hello .dh-film:not([data-intro]) .dh-play{display:grid;place-items:center;flex:none;width:52px;height:52px;margin-inline-start:auto;padding:0}
#deli-hello .dh-film .dh-play[hidden]{display:none}
#deli-hello .dh-film .dh-prev{background:#fff9eb96;border-radius:50%;width:46px;height:46px}
#deli-hello .dh-film:not([data-intro]) .dh-audio{width:46px;height:46px}
#deli-hello .dh-play svg{flex:none}

#deli-hello .dh-film .dh-audio{width:50px;height:50px;background:#fff9eb96;border-radius:50%}
@keyframes dh-pulse{0%,55%,100%{transform:scale(1)}22%{transform:scale(1.09)}}
@keyframes dh-nudge{0%,52%,100%{transform:translateX(-1px)}24%{transform:translateX(4px)}}
@keyframes dh-ripple{0%{opacity:0;transform:scale(1)}15%{opacity:.6}65%,100%{opacity:0;transform:scale(1.44)}}
@media(prefers-reduced-motion:reduce){#deli-hello .dh-film[data-intro] .dh-play::before{display:none}}
@media(max-height:740px){#deli-hello .dh-film svg.dh-film-art{max-height:46svh}#deli-hello .dh-captioning{min-height:32cqw}}
#deli-hello .dh-film .dh-skipfilm{font-size:14px;font-weight:680}
#deli-hello .dh-film .dh-exitfilm,#deli-hello .dh-skip.dh-exit{width:44px;height:44px;min-height:44px;flex-shrink:0;border:1px solid currentColor;border-radius:50%;padding:0}
#deli-hello .dh-film .dh-exitfilm{margin-left:12px}
#deli-hello .dh-film[data-intro] [data-take="0"],#deli-hello .dh-film[data-intro] [data-take="0"] *{animation:none}
#deli-hello .dh-film[data-intro] [data-take="0"] :is(.dh-toss,.dh-fall,.dh-payday-alert){visibility:hidden}
#deli-hello .dh-payday-alert{transform-origin:98px 40px;animation:dh-payday-arrives .38s cubic-bezier(.15,.83,.3,1.25) both}
@keyframes dh-payday-arrives{from{transform:translateY(-13px) scale(.93)}to{transform:none}}
#deli-hello .dh-film .dh-top .dh-logo{font-size:24px}
#deli-hello .dh-film .dh-stripe{margin:0 20px 5px;display:flex;gap:5px}
#deli-hello .dh-stripe i{flex:1;border-radius:8px;height:4px;background:#2c133226;overflow:hidden}
#deli-hello .dh-stripe i:after{display:block;content:'';height:100%;background:#27162e;transform-origin:left;transform:scaleX(var(--part,0))}
#deli-hello .dh-cut [data-take]{display:none}
#deli-hello .dh-film [data-take].dh-current{display:block;transform-origin:190px 300px;animation:dhfilm-in .5s cubic-bezier(.15,.83,.3,1.28) both}
#deli-hello .dh-flap{transform-origin:78px 308px;animation:flapnotes 1.8s ease-in-out infinite}
#deli-hello .dh-laugh{transform-origin:195px 215px;animation:dhlaugh 2s ease-in-out infinite}
#deli-hello .dh-fall{animation:dhfall 3s linear infinite}
#deli-hello .dh-fly{transform-origin:55px 126px;animation:dhfly 1.65s ease-in-out infinite}
#deli-hello .dh-replay{width:44px;margin-right:1px}
#deli-hello .dh-film:not([data-scene="0"]) h2{font-size:8.7cqw}
#deli-hello .dh-toss{animation:dh-toss 2.2s ease-in-out var(--lag,0s) infinite}
#deli-hello .dh-spin{animation:dh-spin 2.2s ease-in-out var(--lag,0s) infinite;transform-origin:0 0}
#deli-hello .dh-lift{transform-origin:320px 55px;animation:dh-lift 2.65s ease-in-out infinite}
#deli-hello .dh-click{transform-origin:234px 169px;animation:dh-snap 3s ease-in-out both}
#deli-hello .dh-flash{animation:dh-flash 3s linear both}
@keyframes dh-toss{0%,100%{transform:translateY(7px) rotate(-8deg)}48%{transform:translateY(-21px) rotate(17deg)}}
@keyframes dh-spin{0%,20%,76%,100%{transform:scaleX(1)}34%,62%{transform:scaleX(.14)}48%{transform:scaleX(-1)}}
@keyframes dh-lift{0%,100%{transform:rotate(-14deg)}43%,68%{transform:rotate(5deg)}}
@keyframes dh-snap{0%{transform:translateY(30px) rotate(-7deg)}54%,100%{transform:none}68%{transform:scale(.97)}74%{transform:scale(1.04)}}
@keyframes dh-flash{0%,68%,78%,100%{opacity:0}69%{opacity:.94}}
@keyframes dhfly{0%,100%{transform:translate(4px,1px) rotate(5deg)}40%{transform:translate(22px,-21px) rotate(22deg)}75%{transform:translate(8px,-29px) rotate(-17deg)}}
@keyframes dhfilm-in{from{transform:translateY(45px) scale(.8) rotate(-5deg)}to{transform:none}}
#deli-hello .dh-reply{transform-origin:281px 123px;animation:dh-answer .22s .8s cubic-bezier(.14,.8,.42,1.3) both}
@keyframes dh-answer{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@keyframes flapnotes{0%,50%,100%{transform:rotate(0)}20%,62%{transform:rotate(-5deg)}36%,76%{transform:rotate(4deg)}}
@keyframes dhlaugh{0%,100%{transform:rotate(-2deg)}26%{transform:translateY(-5px) rotate(3deg)}37%{transform:rotate(1deg)}50%{transform:translateY(-6px) rotate(4deg)}}
@keyframes dhfall{0%{transform:translateY(-65px);opacity:0}14%,70%{opacity:1}92%,100%{transform:translateY(255px);opacity:0}}
</style>
<section class="dh-film" data-scene="0" data-intro aria-label="Мультик о зарплате">
<div class="dh-stripe" aria-hidden="true"></div>
<div class="dh-top"><span class="dh-logo">делишки</span><button class="dh-skipfilm" data-go="skipfilm">Сразу к вопросам ›</button><button class="dh-exitfilm" data-go="exitfilm" aria-label="Выйти из туториала" hidden><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg></button></div>
<div class="dh-cut">
<svg class="dh-film-art" viewBox="0 0 380 354" aria-hidden="true">
<defs>
<g id="dh-man">
<path fill="#f3a277" d="M149 151L147 215L191 244L214 209L205 149Z"/>
<path fill="#cb6743" stroke="none" d="M150 167V206L206 181L204 154Z"/>
<path fill="#392135" d="M113 136C80 113 69 67 106 54C92 21 142 6 160 26Q182 1 217 19C235 6 266 14 264 38C306 31 293 89 249 86L169 104Z"/>
<path d="M97 85Q84 65 116 62M115 53Q110 28 143 37M181 33Q201 15 215 36Q252 13 248 42" stroke="#73405a" stroke-width="6"/>
<path d="M122 114C89 80 77 131 103 146Q109 151 123 149Q137 193 197 192C239 193 259 157 248 108L238 74Q205 96 151 68Q145 90 132 108Z" fill="#ffb483" stroke-width="4"/>
<path d="M127 141Q151 197 222 184Q158 206 127 141" fill="#de764f" stroke="none"/>
<path d="M101 123q12-8 14 9M113 128l-4 5" stroke="#9b493e" stroke-width="3"/>
<circle cx="109" cy="147" r="6" fill="#ffdc60"/>
<path d="M167 167l2-4m6 11 2-4m8 7 2-3m9 8 1-4m-45-18 2-4m3 13 1-4" stroke-width="1.8"/>
<path fill="#f58a70" stroke="none" d="M148 131q-3-7 12-9t17 7q-2 7-14 8t-15-6Z"/>
</g>
<g id="dh-cheer">
<use href="#dh-man"/>
<path d="M151 90q14-18 28-8m33-2q12-8 22 3" stroke-width="7"/>
<g class="dh-blink">
<ellipse cx="176" cy="108" rx="18" ry="20" fill="#fffdf3"/>
<ellipse cx="223" cy="105" rx="17" ry="20" fill="#fffdf3"/>
<g fill="#29152e"><ellipse cx="170" cy="110" rx="7" ry="11"/><ellipse cx="217" cy="106" rx="7" ry="11"/></g>
<circle cx="172" cy="106" r="3" fill="white" stroke="none"/><circle cx="219" cy="102" r="3" fill="white" stroke="none"/>
</g>
<path d="M173 139Q208 144 237 130Q238 165 211 167Q187 168 173 139" fill="#5b2438"/>
<path d="M178 140Q208 143 236 131L233 142Q214 151 186 150Z" fill="#fffdf3" stroke-width="2.5"/>
<path d="M195 161Q210 151 222 163Q207 169 195 161" stroke="none" fill="#ff718e"/>
<path d="M201 107Q229 124 203 129L197 127" fill="#ffac76"/>
</g>
<g id="dh-plead">
<use href="#dh-man"/>
<path d="M157 26q-22-21-38-11m50 7Q162 7 172 4" stroke-width="5"/>
<path d="M162 135q11 6 22 0m31-4q14 6 23-5" stroke="#ad604e" stroke-width="3"/>
<path d="M149 151l3-6m5 8 3-5m6 11 2-6m13 13 3-5m24 13 2-5m10-1 1-6m9-7 1-6m6-4 2-6" stroke-width="2.4"/>
<path d="M151 90Q175 90 181 75M214 75q8 11 22 9" stroke-width="7"/>
<g class="dh-blink"><ellipse cx="174" cy="111" rx="20" ry="23" fill="white"/><ellipse cx="223" cy="108" rx="19" ry="23" fill="white"/>
<g fill="#281931"><ellipse cx="182" cy="107" rx="11" ry="15"/><ellipse cx="231" cy="103" rx="10" ry="14"/></g>
<g fill="white" stroke="none"><circle cx="186" cy="101" r="5"/><circle cx="234" cy="98" r="5"/><circle cx="178" cy="113" r="2"/><circle cx="227" cy="109" r="2"/></g></g>
<path d="M201 112Q229 127 202 132" fill="#ffa36c"/>
<ellipse cx="204" cy="151" rx="9" ry="10" fill="#6d3141"/>
<path d="M153 122C123 152 169 159 153 122Z" fill="#9aeefe" stroke-width="2.5"/>
</g>
<g id="dh-shirt">
<path d="M142 189L88 208Q49 226 49 313L95 319L96 345H281L288 305L334 288Q311 214 270 209L214 191L184 227Z" fill="#64d8be" stroke-width="4"/>
<path d="M141 183L115 199L147 239L178 222L202 237L237 200L214 182L182 214Z" fill="#b3f4db"/>
<path d="M179 217L163 230L174 250L154 330L181 351L201 333L186 250L196 229Z" fill="#fb6087"/>
<path d="M173 249H186M104 256L98 317M277 246l6 59"/>
<path d="M173 267l12 10m-18 14 21 13m-25 7 28 17" stroke="#ffc17a" stroke-width="7"/>
<path d="M219 252h44v26l-22 13-22-13Z" fill="#a2efce"/>
<path d="M220 259h42" stroke-width="2.5"/>
</g>
<g id="dh-watch" stroke-width="3">
<rect x="-24" y="-8" width="48" height="16" rx="4" fill="#ffb535"/>
<path d="M-19-6V6M19-6V6" stroke="#ba6226" stroke-width="2"/>
<circle r="15" fill="#ffd74a"/>
<circle r="10.6" fill="#fff5c3" stroke-width="2.1"/>
<path d="M-3-6L0 0L6-2" stroke-width="2.6"/>
<circle r="1.7" fill="#29152e" stroke="none"/>
<path d="M-11-6Q-8-12-3-12" stroke="white" stroke-width="2.3"/>
</g>
<g id="dh-cash-grip">
<path d="M79 284Q84 277 87 265L90 252Q92 244 99 245Q105 246 105 253L107 244Q109 234 117 235Q125 236 123 246L125 241C130 231 143 236 140 247L135 262L141 253C147 244 160 251 156 261L146 281Q142 290 127 295L111 311Z" fill="#ffb483" stroke-width="3.3"/>
<path d="M105 253L102 266M123 246L118 264M135 262L131 271" stroke-width="2.8"/>
<path d="M109 295Q134 292 144 279L153 265Q149 278 142 287Q136 293 124 296L113 306Z" fill="#e88a60" stroke="none"/>
<use href="#dh-watch" transform="translate(95 295) rotate(34)"/>
</g>
<g id="dh-ledger-chair"><path d="M37 249L34 168Q33 142 59 142H199Q227 142 227 165V249Z" fill="#9460bf"/>
<path d="M44 195V166Q44 153 58 153H80" stroke="#d7a3ff" stroke-width="5"/></g>
<g id="dh-ledger-face"><use href="#dh-man"/>
  <g fill="#fffdf3" stroke-width="2.6" class="dl-glance">
   <ellipse cx="172" cy="111" rx="18" ry="19"/><ellipse cx="226" cy="109" rx="17" ry="19"/>
   <g class="dl-pupils" stroke="none">
    <g fill="#2a1832"><ellipse cx="172" cy="110" rx="9" ry="10.5"/><ellipse cx="226" cy="108" rx="9" ry="10.5"/></g>
    <circle cx="175" cy="106" r="3"/><circle cx="229" cy="104" r="3"/>
   </g>
  </g>
  <path d="M148 81Q161 74 181 83" class="dl-brow" stroke-width="7"/>
  <path d="M214 82Q229 74 238 80" stroke-width="7"/>
  <path d="M198 108Q223 127 203 131L195 129" fill="#ffb483" stroke-width="3"/>
  <g stroke="#281832" stroke-width="6">
   <path d="M118 106L146 102M196 105Q200 100 203 104M249 99L254 98"/>
   <path d="M146 98Q146 89 155 89L186 88Q196 88 196 98L194 115C192 140 151 141 148 116ZM203 97Q203 88 212 87L241 86Q250 86 249 97L247 113C244 136 208 138 205 114Z" fill="#b9e8ff" fill-opacity=".08"/>
  </g>
  <path d="M153 104L161 95M235 95l-7 7" stroke="#fff" stroke-width="3" opacity=".8"/></g>
<g id="dh-ledger-desk"><g transform="translate(-9 2) scale(.83)" stroke-width="4"> <path d="M143 189L91 207Q54 215 42 277L105 290L108 314H272L280 284L322 263Q306 215 269 207L212 189L179 222Z" fill="#64d8be"/>
 <path d="M141 183L115 199L147 239L178 222L202 237L237 200L214 191L182 214Z" fill="#b3f4db"/>
 <path d="M179 217L163 230L174 250L154 330L181 351L201 333L186 250L196 229Z" fill="#fb6087"/>
 <path d="M173 249H186M104 255L105 289M269 244l11 40"/>
 <path d="M172 261l15 11m-20 11 22 15" stroke="#ffc17a" stroke-width="7"/>
 <path d="M219 252h40v26l-20 12-20-12Z" fill="#a2efce"/>
</g>
<path d="M13 254Q13 244 28 244H346Q356 244 360 254L374 302Q379 320 359 320H21Q1 320 6 302Z" fill="#ba79ba"/>
<path d="M15 248Q18 239 32 239H342Q356 239 358 248L373 296Q376 310 359 310H21Q4 310 8 296Z" fill="#e1c4ff"/>
<g fill="#9163a9" opacity=".34" stroke="none">
 <ellipse cx="310" cy="296" rx="48" ry="8"/><ellipse cx="133" cy="300" rx="104" ry="8"/><ellipse cx="75" cy="282" rx="58" ry="10"/>
</g>
<path d="M225 234L253 221Q274 258 251 271L215 284L204 259L232 252Z" fill="#ffb483"/></g>
<g id="dh-ledger-book"><g stroke-width="3">
 <path d="M93 254Q95 250 102 250H215Q221 250 223 256L238 297Q240 304 232 304H83Q77 303 79 296Z" fill="#fc648e"/>
 <path d="M101 254Q125 247 158 255Q183 246 216 254L230 295Q192 290 158 298Q126 290 86 296Z" fill="#fff8d9"/>
 <path d="M158 255V298" stroke="#ae789d" stroke-width="2"/>
 <path d="M111 264h35m-39 9h43m-45 10h45m18-19h32m-32 9h36m-36 10h45" stroke="#e9b6b8" stroke-width="1.7"/>
 <path d="M170 264l3-4 3 4 4-5m6 4h11m-27 10 4-4 3 4 4-5m6 4h14M114 273l6-3 5 3 6-4 2 3h7" stroke="#5c4563" stroke-width="2.3"/>
 <path d="M123 282l3-3 2 4 3-4 2 4 3-4 2 4 3-3 4 2" class="dl-ink" stroke="#5c4563" stroke-width="2"/>
 <path d="M154 261q4-5 8 0m-8 9q4-5 8 0m-8 9q4-5 8 0m-8 9q4-5 8 0" stroke-width="3.3"/>
</g></g>
<g id="dh-ledger-left"><path d="M242 247Q221 246 207 256Q194 272 205 276Q208 285 217 282Q223 289 230 282Q237 284 243 275L250 269" fill="#ffb483"/>
<path d="M205 275l6-7m6 13 4-8m9 8 4-7" stroke-width="2.6"/>
</g>
<g id="dh-ledger-bank"><use href="#dh-bank" transform="translate(310 254) scale(.68)"/></g>
<g id="dh-ledger-writing"><path d="M56 252L60 240L33 235Q23 247 21 265Q20 286 43 284L64 275L61 254" fill="#ffb483" stroke="none"/><path d="M56 252L60 240L33 235Q23 247 21 265Q20 286 43 284"/>
<g class="dl-stretch"><path d="M43 284L79 275L78 249L53 252" fill="#ffb483"/></g>
<g class="dl-pencil">
 <path d="M65 253L90 246L94 274L66 278Z" fill="#ffb483" stroke="none"/>
 <path d="M82 249Q99 225 109 248L116 263Q119 282 93 276L81 268" fill="#ffb483"/>
 <g transform="translate(123 282) rotate(-28)">
  <rect x="-5.5" y="-89" width="11" height="77" rx="3" fill="#ffcb37" stroke-width="2.7"/>
  <rect x="-6" y="-93" width="12" height="13" rx="4" fill="#ff729c" stroke-width="2.6"/>
  <path d="M-5-79H5" stroke-width="5"/>
  <path d="M-5-13L0 0L5-13Z" fill="#ffe1a3" stroke-width="2.4"/>
 </g>
 <path d="M82 251Q91 241 100 243L113 248Q122 251 118 258Q124 264 117 268Q118 277 107 276L96 274" fill="#ffb483"/>
 <path d="M118 258l-11-3m10 13-11-4" stroke-width="2.5"/>
 <use href="#dh-watch" transform="translate(69 266) rotate(79) scale(.86)"/>
</g></g>
<g id="dh-ledger">
 <use href="#dh-ledger-chair"/>
 <g transform="translate(-9 2) scale(.83)" stroke-width="4">
  <g class="dl-look"><use href="#dh-ledger-face"/><path d="M181 151Q193 146 207 149"/></g>
 </g>
 <use href="#dh-ledger-desk"/><use href="#dh-ledger-book"/>
 <use href="#dh-ledger-left"/><use href="#dh-ledger-bank"/><use href="#dh-ledger-writing"/>
</g>
${envelopeFilmDefs}
<g id="dh-maki">
<path d="M-33-8v23c0 26 66 26 66 0V-8" fill="#284247"/>
<path d="M-25 8v9m6-6v10M24 8v8" stroke="#52a28c" stroke-width="4"/>
<ellipse cy="-8" rx="33" ry="23" fill="#5ac4a3"/>
<ellipse cy="-8" rx="28" ry="18.5" fill="#fffae5" stroke-width="2.4"/>
<path d="M-17-12Q-10-24 7-16L4 2Q-10 5-17-3Z" fill="#ff8257" stroke-width="2.5"/>
<path d="M7-16Q20-13 16-3L4 2Z" fill="#b9e646" stroke-width="2.5"/>
<path d="M-11-12l10 6" stroke="#ffd296" stroke-width="3"/>
<path d="M-22-9l2-4m6 18 2 1m33-13-1 3" stroke="#d4aa80" stroke-width="2.2"/>
</g>
<g id="dh-nigiri">
<path d="M-47 3Q-51 26-30 27Q-22 32-16 29Q-3 34 8 30Q17 33 23 27Q50 29 44 1Z" fill="#fffbed"/>
<path d="M-35 15l4 4m9-3 1 4m11-4 4 2m12 4 3-4m16-4 3 2" stroke="#dda87f" stroke-width="3"/>
<path d="M-56 4Q-48-27-15-26Q44-29 54 4Q57 14 43 12Q7 6-37 12Q-60 19-56 4Z" fill="#ff6d49"/>
<path d="M-47 1Q-34-18-11-20Q22-23 42-7" stroke="#ff9d67" stroke-width="7"/>
<path d="M-30 9Q-25-10-7-23M-7 7Q-5-8 12-22M15 7Q15-6 28-17M34 9Q35 1 42-6" stroke="#ffdec0" stroke-width="5"/>
</g>
<g id="dh-platter">
<path d="M-155 0Q-140 82 0 82Q140 82 155 0" fill="#8774d6" stroke-width="4"/>
<ellipse rx="155" ry="72" fill="#fff9ee" stroke-width="4"/>
<ellipse rx="135" ry="57" fill="#ffeacb" stroke="#7054b2" stroke-width="3"/>
<path d="M-107 8Q-84 47-8 48Q94 54 118 12L74-28H-85Z" fill="#ce9d80" opacity=".5" stroke="none"/>
<use href="#dh-maki" transform="translate(-65 -26) rotate(-8)"/>
<use href="#dh-maki" transform="translate(-1 -37) rotate(7)"/>
<use href="#dh-nigiri" transform="translate(68 -20) rotate(16) scale(.93)"/>
<use href="#dh-nigiri" transform="translate(-61 11) rotate(-9)"/>
<use href="#dh-maki" transform="translate(25 13) rotate(7)"/>
<path d="M67 24Q57 15 71 8Q61-5 80 3Q93-5 97 6Q111 10 101 19Q104 28 88 30Z" fill="#b3df54"/>
<path d="M73 15q5-7 13-6" stroke="#f4ff99" stroke-width="4"/>
</g>
<g id="dh-rags">
<path d="M142 189L88 208Q49 226 49 313L61 306L68 319L79 309L95 319L96 345H281L288 305L301 301L306 287L318 296L321 281L334 288Q311 214 270 209L214 191L184 227Z" fill="#7eafa6" stroke-width="4"/>
<path d="M141 183L115 199L147 239L178 222L202 237L237 200L214 182L182 214Z" fill="#b6d2b8"/>
<path d="M179 217L163 230L174 250L143 331L154 325L157 343L168 333L176 345L186 250L196 229Z" fill="#d26977"/>
<path d="M173 249H186M104 256L98 317M277 246l6 59"/>
<path d="M171 266l10 9m-17 11 15 10m-21 6 16 11" stroke="#e9b978" stroke-width="6"/>
<path d="M216 297l37 9-9 33-37-9Z" fill="#f3c58a"/>
<path d="M219 292l-3 11m17-8-3 11m-2 23-3 11m16-9-3 11m-34-20 11 3m-7-16 11 3" stroke-width="2.5"/>
</g>
</defs>
<use href="#dh-spark" x="48" y="106" class="dh-shine"/>
<use href="#dh-spark" x="314" y="149" class="dh-shine dh-delay"/>
<use href="#dh-spark" x="67" y="54" class="dh-shine dh-delay"/>
<ellipse cx="187" cy="331" rx="136" ry="12" stroke="none" fill="#57364e" opacity=".17"/>
<g data-take="0">
<g transform="translate(321 53) rotate(17) scale(.8)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g transform="translate(52 173) rotate(-17) scale(.66)"><g class="dh-toss" style="--lag:-1.1s"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g class="dh-fall" style="animation-delay:-.65s"><use href="#dh-note" transform="translate(342 143) rotate(70) scale(.61)"/></g>
<g class="dh-fall" style="animation-delay:-1.9s"><use href="#dh-note" transform="translate(34 65) rotate(-42) scale(.51)"/></g>
<g transform="translate(14 12) scale(.92)"><g class="dh-laugh"><use href="#dh-cheer" transform="rotate(-6 180 179)"/></g>
<use href="#dh-shirt"/>
<g class="dh-flap">
<path d="M51 288Q43 318 63 331Q83 346 111 311L127 282L91 265L81 290Z" fill="#ffb483"/>
<path d="M52 305Q60 346 99 321Q75 347 55 321Z" fill="#e88a60" stroke="none"/>
<path d="M82 283C88 260 107 234 132 236Q161 237 157 262L129 282Z" fill="#ee9566"/>
<use href="#dh-note" transform="translate(87 230) rotate(38) scale(1.09)"/>
<use href="#dh-note" transform="translate(115 219) rotate(65) scale(1.12)"/>
<use href="#dh-note" transform="translate(146 216) rotate(94) scale(1.12)"/>
<use href="#dh-cash-grip"/>
</g>
<path d="M222 250L207 249Q186 221 199 214Q206 210 216 226L237 237Z" fill="#f3a277"/>
<g transform="translate(222 158) rotate(13)">
<rect width="68" height="115" rx="12" fill="#9163df" stroke-width="3.8"/>
<path d="M7 25V12Q7 6 13 6H49" stroke="#cea7ff" stroke-width="3"/>
<circle cx="18" cy="19" r="8" fill="#3c2954"/><circle cx="39" cy="19" r="6" fill="#3c2954"/>
<circle cx="16" cy="17" r="2" fill="#b798e8" stroke="none"/>
</g>
<path d="M308 284Q295 269 294 248Q293 226 277 220L250 209C238 204 232 215 242 222L262 232L232 222C219 218 215 231 226 236L254 247L230 241C218 238 216 251 225 255L249 264L234 261C224 259 222 271 231 275L245 282Q250 291 254 299L270 319C285 339 315 324 316 301L314 295" fill="#ffb483"/>
<path d="M308 284L314 295M262 232L271 236M254 247L263 251M249 264L257 267" stroke-width="3"/>
<path d="M250 282Q256 288 264 289" stroke="#db734b" stroke-width="2.8"/>
<path d="M277 320Q298 328 310 304Q304 331 282 323Z" fill="#ea885e" stroke="none"/>
<path d="M278 129l10-17m1 27 19-9" stroke-width="5"/>
</g>
<g class="dh-payday-alert">
 <rect x="16" y="12" width="172" height="48" rx="14" fill="#fffbed" stroke-width="3"/>
 <circle cx="41" cy="36" r="13" fill="#ffcf48" stroke-width="2.5"/>
 <path d="M35 36l4 4 7-8" stroke-width="2.7"/>
 <text x="60" y="41" fill="#29152e" stroke="none" style="font:800 13px/1 system-ui,sans-serif">Зарплата пришла!</text>
</g>
</g>
<g data-take="1">
<g transform="translate(63 159) rotate(-17) scale(.73)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<use href="#dh-platter" transform="translate(190 245)"/>
<g class="dh-lift">
<path d="M92 124L332 19Q339 19 339 30L95 131Z" fill="#ff5179"/>
<use href="#dh-maki" transform="translate(145 107) rotate(-19) scale(1.33)"/>
<path d="M109 145L355 55Q362 54 361 68L112 152Z" fill="#ff648b"/>
<path d="M291 41l2 5m8-10 2 6m14 31 2 6m9-10 2 6" stroke="#ffe073" stroke-width="5"/>
<path d="M90 73l-13-8m28-5-7-15m26 7-1-11" stroke-width="4.5"/>
</g>
<use href="#dh-spark" x="257" y="146" class="dh-shine"/>
</g>
<g data-take="2">
<g transform="translate(72 71) rotate(-15) scale(.76)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<use href="#dh-platter" transform="translate(137 239) rotate(-7) scale(.78)"/>
<g class="dh-click">
<g transform="translate(234 169) rotate(10)">
<rect x="-83" y="-141" width="172" height="297" rx="33" fill="#ec643a" stroke-width="4"/>
<rect x="-88" y="-148" width="171" height="298" rx="33" fill="#ff9454" stroke-width="4"/>
<rect x="-80" y="-140" width="155" height="282" rx="26" fill="#29152e"/>
<path d="M87-60v35m-178-56v17m0 12v23" stroke-width="6"/>
<rect x="-76" y="-136" width="147" height="274" rx="23" fill="#543653" stroke="none"/>
<rect x="-33" y="-131" width="60" height="14" rx="7" fill="#180f23" stroke="none"/>
<circle cx="18" cy="-124" r="3" fill="#9172e6" stroke="none"/>
<path fill="#ffdc99" d="M-76-97H71V85H-76Z"/>
<path fill="#f3b774" stroke="none" d="M-74 7L69-79V83H-74Z"/>
<g transform="translate(-2 -2) scale(.45)" stroke-width="5"><use href="#dh-platter"/></g>
<path d="M-60-61v-18h18m81 0h17v18m0 111v17H39m-81 0h-18V50" stroke="white" stroke-width="4"/>
<circle cx="-2" cy="111" r="20" stroke="#fff9ee"/><circle cx="-2" cy="111" r="15" stroke="none" fill="#fff9ee"/>
<rect x="-62" y="99" width="23" height="23" rx="5" fill="#99d9bd"/>
<path d="M36 110a10 10 0 0 1 19-4l-1-6m1 6-7-1m8 7a10 10 0 0 1-19 4l1 6m-1-6 7 1" stroke="#fff9ee" stroke-width="2.4"/>
<rect class="dh-flash" opacity="0" x="-76" y="-97" width="147" height="182" fill="white" stroke="none"/>
</g>
</g>
<path d="M138 85l-20-10m23-5-13-18m7 50-26-2" stroke-width="5"/>
<g transform="translate(336 57)"><use href="#dh-spark" class="dh-shine"/></g>
</g>
<g data-take="3">
<use href="#dh-coat" transform="translate(5 4)"/>
<g transform="translate(45 151) scale(.73)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g class="dh-fall" style="animation-delay:-1s"><use href="#dh-note" transform="translate(331 41) rotate(52) scale(.59)"/></g>
<g class="dh-fall" style="animation-delay:-2.1s"><use href="#dh-note" transform="translate(38 42) rotate(-35) scale(.56)"/></g>
<g transform="translate(304 58)"><use class="dh-shine" href="#dh-spark"/></g>
<path d="M40 266l10-8m-11 24 11-2M311 104l12-12m-5 25 15-3" stroke-width="5"/>
</g>
<g data-take="4">
<g transform="translate(167 129) scale(.59)"><use href="#dh-coat"/></g>
<g transform="translate(-28 68) scale(.76)">
<g class="dh-laugh"><use href="#dh-plead" transform="rotate(5 190 185)"/></g><use href="#dh-rags"/>
<path d="M303 276L323 284Q341 302 323 321Q303 334 279 321L250 298Q231 296 212 282L198 271C191 263 199 255 208 260L227 270L197 247C188 240 197 230 205 235L235 255L211 232C204 224 213 214 221 222L247 244L235 227C229 217 239 211 247 219L272 246Q278 252 279 246L277 231C276 220 288 218 293 230L301 256Q303 263 300 274Z" fill="#ffb483"/>
<path d="M227 270L238 275M235 255L243 261M247 244L255 252M278 251Q263 257 262 275" stroke-width="3"/>
<path d="M252 290Q269 299 288 314Q304 326 323 312Q313 331 292 324Q281 322 252 294Z" fill="#e88a60" stroke="none"/>
<path d="M53 287Q45 313 65 329Q85 345 111 311L133 271L100 247L76 287Z" fill="#ffb483"/>
<path d="M85 208L135 194L184 203L184 264L138 254L83 271Z" fill="#9d5a45"/>
<path d="M96 204L139 188L184 197V211L139 205L95 222Z" fill="#733d45"/>
<path d="M139 206V252M95 237L130 226M150 225L174 232M151 238L174 245"/>
<use href="#dh-cash-grip"/>
<path stroke-dasharray="4 7" d="M83 218Q29 209 58 173Q84 152 77 179Q61 192 53 130" stroke-width="2.5"/>
<g class="dh-fly"><ellipse cx="54" cy="126" rx="5" ry="7" fill="#29152e"/><path d="M54 122q-31-13-6-16l7 14q19-25 16-6Z" fill="white" stroke-width="2"/></g>
</g>
<g class="dh-reply"><g class="dh-float">
<path d="M223 18H324Q367 18 367 58Q367 100 324 100H302L281 123L280 100H223Q180 100 180 58Q180 18 223 18Z" fill="#fffbed"/>
<text x="274" y="46" text-anchor="middle" fill="#29152e" stroke="none" style="font:800 17px/1 system-ui,sans-serif">А что у вас<tspan x="274" dy="20">в залог?</tspan><tspan x="274" dy="20">Суши остались?</tspan></text>
</g></g>
</g>
${envelopeFilmArt()}
</svg></div>
<div class="dh-captioning" aria-live="polite"><h2></h2><p></p><span style="position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden"></span></div>
<div class="dh-transport"><button class="dh-play" data-go="playfilm"></button><button class="dh-prev" data-go="prevfilm" aria-label="Предыдущий кадр" hidden><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button><button class="dh-audio" data-go="music" aria-label="Музыка и звуки" aria-pressed="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="dh-notes" d="M16 9q3 3 0 6m3-9q6 6 0 12"/></svg></button></div>
</section>
<section class="dh-story" data-part="0" aria-label="Как устроен бюджет">
<div class="dh-bars" role="progressbar" aria-label="Сцена" aria-valuemin="1" aria-valuemax="6" aria-valuenow="1"><i class="on"></i><i></i><i></i><i></i><i></i><i></i></div>
<div class="dh-top"><span class="dh-logo">делишки</span>
<button class="dh-replay" data-go="replay" aria-label="Ещё раз посмотреть мультик"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/><path d="M11 9l5 3-5 3Z" fill="currentColor" stroke-width="1"/></svg></button>
<button class="dh-sound" aria-label="Звук в обучении" aria-pressed="true" data-go="sound"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="dh-waves" d="M16 10l5 5m0-5-5 5"/></svg></button>
<button class="dh-skip" data-go="skip">Позже</button></div>
<div class="dh-hero">
<svg class="dh-art" viewBox="0 0 380 342" aria-hidden="true">
<defs>
<g id="dh-friendly-pup" stroke-width="4">
 <g class="dh-wag">
  <path d="M248 275Q301 265 311 204C350 246 328 302 248 298Z" fill="#ff993e"/>
  <path d="M311 211Q327 229 326 248L315 239L304 244L311 233L303 232Q309 220 311 211Z" fill="#fff5d8" stroke="none"/>
 </g>
 <path d="M130 157Q122 206 112 238C78 245 81 305 120 305H253C298 304 294 245 264 238Q253 188 241 154Z" fill="#ffa848"/>
 <path d="M135 176Q129 205 147 234L135 230Q132 279 158 295Q180 307 211 295Q246 246 220 181Z" fill="#fff4d6" stroke="none"/>
 <path d="M102 261q22-2 23 25m149-25q-23-1-24 25" stroke="#bd5730" stroke-width="3"/>
 <use href="#dh-paw" transform="translate(115 294) scale(.94)"/>
 <use href="#dh-paw" transform="translate(263 294) scale(.83)"/>
 <path d="M192 236Q185 270 189 298L231 299Q244 254 234 230" fill="#ffa848"/>
 <use href="#dh-paw" transform="translate(209 301)"/>
 <path d="M119 160Q182 190 249 158L242 192Q187 212 129 193Z" fill="#57d8bc"/>
 <circle cx="185" cy="204" r="15" fill="#ffd34e"/>
 <path d="M179 200q1-4 6-4" stroke="#fffacc" stroke-width="4"/>
 <g class="dh-tilt"><use href="#dh-pup" y="2"/></g>
 <g class="dh-wave" style="transform-origin:84% 85%">
  <path fill="#ffa848" d="M146 220Q118 222 94 192L59 214Q98 280 146 258"/>
  <g transform="translate(71 191) rotate(-23)">
   <path fill="#fff5d8" d="M-31-2C-41-22-25-37-15-26C-13-49 10-49 13-27C28-40 41-19 31-4C41 14 23 35 4 33Q-34 34-31-2Z"/>
   <g fill="#f88597" stroke="none">
    <ellipse cx="-21" cy="-11" rx="6" ry="9"/><ellipse cy="-20" rx="7" ry="10"/><ellipse cx="22" cy="-11" rx="6" ry="9"/>
    <path d="M-17 11Q-2-12 13 3C27 20 15 25 3 21C-10 24-23 23-17 11Z"/>
   </g>
  </g>
 </g>
</g>
<path id="dh-spark" d="M0-19Q2-2 14 0Q2 2 0 19Q-2 2-14 0Q-2-2 0-19Z" fill="#fffbed" stroke-width="2.1"/>
<g id="dh-co">
<ellipse cy="3" rx="24" ry="28" fill="#e99321"/>
<ellipse cy="-2" rx="24" ry="28" fill="#ffdb4f"/>
<ellipse cy="-2" rx="17.5" ry="21" stroke="#dc821d" stroke-width="2.5"/>
<path d="M-19-10Q-16-20-8-23M7-23l3 2" stroke="#fff9bf" stroke-width="4"/>
<path d="M0-15Q3-5 11-2Q3 0 0 11Q-2 1-11-2Q-2-5 0-15" fill="#fff9bf" stroke-width="2.3"/>
<path d="M-11 24v3m8-1v3m8-3v3m8-6v3" stroke-width="1.8"/>
</g>
<g id="dh-note">
<rect x="-53" y="-25" width="106" height="54" rx="4" fill="#42ae7b"/>
<rect x="-53" y="-29" width="106" height="53" rx="4" fill="#92f3b4"/>
<path d="M-44-13q8 0 8-8h72q0 8 8 8V8q-8 0-8 8h-72q0-8-8-8Z" stroke="#2c885b" stroke-width="2.1"/>
<ellipse cy="-2" rx="16" ry="19" fill="#4ccb8b" stroke-width="2.3"/>
<path d="M-7-6Q-10-14 0-9Q10-14 7-6Q6-2 0 4Q-6-2-7-6Z" fill="#ebffbc" stroke-width="2" transform="translate(0 1)"/>
<circle cx="-30" r="3" fill="#287d58" stroke="none"/><circle cx="30" r="3" fill="#287d58" stroke="none"/>
</g>
<g id="dh-eye">
<path d="M-17 4C-19-8-13-24 0-24S18-12 17 2Q16 18 2 19Q-15 19-17 4Z" fill="#fffdf3"/>
<path d="M-17 3Q-19-20-32-24Q-20-23-15-19L-21-30L-10-23L-11-32L-5-25Q11-30 17-9Q7-25-6-19Q-16-15-17 3" stroke-width="1.8" fill="#27162e"/>
<ellipse cx="2" cy="-2" rx="11" ry="17" fill="#27162e" stroke="none"/>
<circle cx="5" cy="-10" r="4.3" fill="white" stroke="none"/>
<circle cx="-1" cy="1" r="2" fill="white" stroke="none"/>
</g>
<g id="dh-face">
<g class="dh-blink"><use href="#dh-eye" x="-25"/><use href="#dh-eye" transform="translate(25) scale(-1 1)"/></g>
<path d="M-43-36q6-8 17-5M26-41q10-3 17 5" stroke-width="3.5"/>
<g fill="#f43173" stroke="none" opacity=".8"><ellipse cx="-46" cy="22" rx="14" ry="7"/><ellipse cx="46" cy="22" rx="14" ry="7"/></g>
<path d="M-52 23l3-4m4 5 3-4m-1 0m84 3 3-4m4 5 3-4" stroke="#ffb5c3" stroke-width="2"/>
<g transform="translate(0 5)"><path d="M-22 20Q-1 29 22 17C17 47-12 49-22 20Z" fill="#30152e"/>
<path d="M-16 23Q0 27 17 21Q14 29-8 28Z" fill="#fffdf3" stroke="none"/>
<path d="M-11 34Q-3 27 9 35Q0 43-11 34Z" fill="#ff657f" stroke="none"/>
<path d="M-25 23q0-4 5-6m17 29h5" stroke-width="2.6"/></g>
</g>
<g id="dh-boot">
<path d="M-13-6L12-5Q11 4 22 9C44 11 47 30 34 32Q8 38-15 29Q-20 27-16 16Z" fill="#fff9f0"/>
<path d="M-15 24Q4 32 40 25L39 32Q22 40-16 32Z" fill="#b995ff"/>
<path d="M-13 22L-11 4L-4 5L-7 23Z" fill="#d2b1ff" stroke="none"/>
<path d="M10 15l6-8m1 11 6-7" stroke-width="2.5"/>
<rect x="-17" y="-12" width="33" height="12" rx="6" fill="#fff9f0"/>
<path d="M-9-5H8" stroke="#fe799c" stroke-width="3"/>
</g>
<g id="dh-hand">
<path d="M-13 3Q-26-10-25-28C-25-37-15-37-12-27L-10-20L-9-50C-9-62 2-63 3-51L4-31L13-58C17-68 27-63 24-53L17-27L29-43C37-51 44-42 38-33L26-15Q25 1 11 6Z" fill="#fffaf0"/>
<path d="M-10-20Q4-20 7-8M-5-16L2-26" stroke-width="2.4"/>
<path d="M19-8Q8 2-11-3L-9 4L12 6Z" fill="#d8b8ff" stroke="none"/>
<rect x="-16" y="-1" width="32" height="13" rx="6.5" transform="rotate(10)" fill="#fffaf0"/>
</g>
<g id="dh-bow" stroke-width="3">
<path d="M0 1C-35-28-39-15-32 6Q-30 23 0 3C28 25 36 20 34-8Q32-27 0 1Z" fill="#b499ff"/>
<path d="M-4 3L-23-4M3 3L22-5" stroke-width="2.6"/>
<path d="M-30-8L-29-3M22-12L26-13" stroke="#fff4ff" stroke-width="4"/>
<rect x="-8" y="-7" width="16" height="20" rx="6" fill="#d3baff"/>
</g>
<g id="dh-diva">
<path d="M158 220Q133 249 156 279M223 220Q233 256 268 250" stroke-width="11"/>
<use href="#dh-boot" transform="translate(155 276) rotate(-8)"/>
<use href="#dh-boot" transform="translate(266 249) rotate(-48)"/>
<path d="M115 154Q47 165 65 212M264 167Q308 174 314 117" stroke-width="10"/>
<g transform="translate(63 212) rotate(151) scale(.74)"><use href="#dh-hand"/></g>
<g transform="translate(313 117) rotate(-10)"><g class="dh-wave"><use href="#dh-hand"/></g></g>
<g transform="rotate(-7 190 155)">
<path d="M108 119Q119 58 196 60Q257 62 273 132Z" fill="#a82665"/>
<g class="dh-money"><use href="#dh-note" transform="translate(157 81) rotate(-51) scale(.91)"/><use href="#dh-note" transform="translate(221 77) rotate(-18) scale(.89)"/></g>
<path d="M121 98C107 133 77 163 89 208C103 251 162 231 188 235C246 242 292 234 293 190Q292 154 258 104Q190 73 121 98Z" fill="#ff75ad" stroke-width="4"/>
<path d="M100 217Q117 228 154 223C209 215 281 243 276 182Q274 151 254 112Q310 193 278 218C248 246 204 225 172 233Q118 239 100 217Z" stroke="none" fill="#e23677"/>
<path d="M97 201Q95 174 109 155M112 149l3-5" stroke="#ffc5d4" stroke-width="6"/>
<path d="M110 128C118 83 145 79 190 79Q261 79 270 128" stroke-width="17"/>
<path d="M110 128C118 83 145 79 190 79Q261 79 270 128" stroke="#ffcd3f" stroke-width="10"/>
<path d="M117 111Q126 80 165 80M208 78Q252 80 259 99" stroke="#fff6a0" stroke-width="3"/>
<path d="M188 79l-9-17m14 17 10-17" stroke-width="7"/>
<g fill="#ffd447"><circle cx="177" cy="60" r="12"/><circle cx="204" cy="60" r="12"/></g>
<path d="M171 59l3-4m24 3 3-4" stroke="#ffffc3" stroke-width="4"/>
<use href="#dh-bow" transform="translate(116 107) rotate(-25)"/>
<use href="#dh-face" transform="translate(192 161) scale(1.05)"/>
<use href="#dh-spark" transform="translate(264 197) scale(.6)"/>
</g></g>
</defs>
<g stroke="none" fill="#783052" opacity=".19"><ellipse cx="187" cy="312" rx="103" ry="9"/><ellipse cx="303" cy="312" rx="8" ry="3"/><ellipse cx="68" cy="311" rx="11" ry="3"/></g>
<g transform="translate(49 122)"><use href="#dh-spark" class="dh-shine"/></g>
<g transform="translate(290 38) scale(.71)"><use href="#dh-spark" class="dh-shine dh-delay"/></g>
<g transform="translate(323 248) scale(.84)"><use href="#dh-spark" class="dh-shine"/></g>
<g transform="translate(107 262) scale(.63)"><use href="#dh-spark" class="dh-shine dh-delay"/></g>
<path class="dh-accents" d="M92 57l-4-10m-3 15-11-6M333 186l10-9m-6 18 13-1M59 290l-12 5" stroke-width="3"/>
<g class="dh-shot">
 <g transform="translate(-8 15) scale(.83)" stroke-width="4">
  <g class="dh-laugh"><use href="#dh-cheer" transform="rotate(5 185 173)"/></g>
  <use href="#dh-shirt"/>
  <path d="M52 316Q40 361 76 354L142 350C153 361 190 362 197 351Q204 340 190 329Q186 309 164 307Q149 304 132 317L93 321L93 319" fill="#ffb483"/>
  <path d="M161 351q-2-12 7-16m14 18q-3-10 5-15" stroke-width="3"/>
  <use href="#dh-watch" transform="translate(112 336) rotate(85) scale(.92)"/>
 </g>
 <use href="#dh-friendly-pup" transform="translate(142 110) scale(.65)"/>
 <path d="M266 109l3-14m12 18 13-12m-5 24 12-3" stroke-width="4"/>
</g>
<g class="dh-shot" style="display:none">
<g transform="translate(315 101) rotate(28) scale(.91)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g transform="translate(60 209) rotate(-32) scale(.83)"><g class="dh-toss" style="--lag:-1.1s"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g class="dh-float">
<g transform="rotate(6 190 185)">
<path d="M74 144L177 56Q190 45 204 56L306 144V278H74Z" fill="#aa78e7"/>
<path d="M74 144H306" stroke-dasharray="6 6" stroke-width="2"/>
<g class="dh-slide">
<use href="#dh-note" transform="translate(157 131) rotate(-58) scale(1.47)"/>
<use href="#dh-note" transform="translate(217 116) rotate(-75) scale(1.56)"/>
<use href="#dh-note" transform="translate(251 145) rotate(-36) scale(1.36)"/>
</g>
<path d="M74 144L191 215L306 144V278Q306 290 294 290H86Q74 290 74 278Z" fill="#b895ff" stroke-width="4"/>
<path d="M74 278L169 206Q190 189 211 206L306 278Q306 290 294 290H86Q74 290 74 278Z" fill="#dfc5ff"/>
<path d="M84 278L162 218M220 218L294 277" stroke-width="1.7" stroke-dasharray="5 6"/>
<path d="M186 242C135 215 174 186 190 208C206 186 245 215 194 242Q190 245 186 242" fill="#fc6698"/>
<path d="M171 216q0-7 6-7" stroke="#ffdceb" stroke-width="4"/>
</g></g>
<use href="#dh-spark" x="125" y="69"/>
</g>
<g class="dh-shot" style="display:none">
<g transform="translate(56 242) rotate(-30) scale(.86)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g transform="translate(311 72) rotate(24) scale(.72)"><g class="dh-toss" style="--lag:-1.1s"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g class="dh-float"><g transform="rotate(-8 189 176)">
<path d="M151 51c18-16-18-19 1-39M185 54c20-18-19-24 0-46M219 45c14-12-13-16-1-30" stroke-width="7" stroke="#fffcf2"/>
<path d="M114 94L133 283Q134 295 192 295Q250 295 251 283L270 94Z" fill="#fffbed" stroke-width="4"/>
<path d="M227 110L213 292Q248 290 249 282L267 104Z" fill="#f3c083" stroke="none"/>
<path d="M113 144Q185 151 270 144L258 252Q190 261 124 252Z" fill="#ff84ae"/>
<path d="M226 149L216 253L256 250L267 147Z" fill="#f54b82" stroke="none"/>
<path d="M107 88L113 69Q120 61 192 61Q260 61 268 69L275 88Z" fill="#9875ff"/>
<rect x="98" y="85" width="187" height="24" rx="9" fill="#c6a9ff"/>
<path d="M112 93h30m8 0h8M124 72h21" stroke="#fff9fc" stroke-width="5"/>
<use href="#dh-bow" transform="translate(257 117) rotate(20) scale(.85)"/>
<use href="#dh-face" transform="translate(191 200) scale(.85)"/>
</g></g>
<g class="dh-check">
<circle cx="277" cy="251" r="37" fill="#8ef0ad"/>
<path d="M260 252l12 11 22-26" stroke-width="8" />
</g>
</g>
<g class="dh-shot" style="display:none">
<g transform="translate(49 62) rotate(33) scale(.68)"><use class="dh-money dh-delay" href="#dh-note"/></g>
<g transform="translate(327 191) rotate(-19) scale(.74)"><use class="dh-money" href="#dh-note"/></g>
<g transform="translate(380 0) scale(-1 1)"><g class="dh-float">
<use href="#dh-diva"/>
<g transform="rotate(-7 190 155) translate(192 157)">
<path d="M-65-17Q-36-26-6-15Q0-12 6-15Q36-26 65-17L64-9C51-7 62 22 31 22Q14 23 7 0Q1-11-7 0Q-14 23-31 22C-62 22-51-7-64-9Z" fill="#301732"/>
<path d="M-46 6l16-18m-6 22 12-14M20 6l16-18m-5 22 12-14" stroke-width="5" stroke="#bca0ff"/>
<use href="#dh-spark" transform="translate(48 -16) scale(.86)"/></g></g></g>
<path d="M94 21l8 13m7 271 9-6M280 69l7-9M33 176l-12 3" stroke="#ff4079" stroke-width="6"/>
<path d="M105 53l10-4m198 91 8 6M34 213l6-6M318 281l9-10" stroke="#fff4a8" stroke-width="7"/>
</g>
<g class="dh-shot" style="display:none">
<g transform="translate(48 70) rotate(-23)"><use href="#dh-bow" class="dh-money"/></g>
<g class="dh-float">
<g transform="rotate(-5 195 196)" stroke-width="4">
<ellipse cx="189" cy="271" rx="136" ry="25" fill="#9d7de9"/>
<ellipse cx="189" cy="263" rx="136" ry="25" fill="#eadbff"/>
<path d="M88 128H290V251C282 284 96 284 88 251Z" fill="#ffd578"/>
<path d="M88 209C105 237 274 237 290 209V231C274 258 105 258 88 231Z" fill="#ff6399" stroke-width="3"/>
<path d="M88 120C97 90 282 90 290 120V179Q274 202 262 172V160Q253 140 244 164V174C237 194 228 179 226 170C216 141 157 143 146 166Q139 184 131 166Q121 151 115 165V183Q102 211 88 185Z" fill="#fff5ec"/>
<ellipse cx="189" cy="119" rx="101" ry="25" fill="#ff91b6"/>
<path d="M118 117l6 3m16-13 6 3m86 14 7-5m18 2 6-4m-115 8 6 3" stroke="#fff9db" stroke-width="5"/>
<g fill="#98edcf"><rect x="181" y="58" width="17" height="65" rx="6"/><path d="M182 71l14-6m-14 22 14-6m-14 22 14-6" stroke-width="6" stroke="#fffcf2"/></g>
<path d="M189 57v-9"/><g class="dh-shine"><path d="M189 10C194 23 211 39 195 48Q182 53 177 41Q174 30 189 10Z" fill="#ff9952"/><path d="M190 27Q181 43 190 44T190 27" fill="#ffed6d" stroke="none"/></g>
<circle cx="134" cy="110" r="15" fill="#fb4265"/><path d="M134 98Q131 71 154 73"/><path d="M126 107l3-3" stroke="white" stroke-width="5"/>
<circle cx="238" cy="110" r="15" fill="#fb4265"/><path d="M238 98Q242 76 261 78"/><path d="M231 107l3-3" stroke="white" stroke-width="5"/>
<use href="#dh-face" transform="translate(188 192) scale(.8)"/>
</g></g>
<path d="M310 66l8-6M66 207l-12-5m234 81 6 9" stroke="#f54678" stroke-width="8"/>
<path d="M115 53l-9-9m215 113 8-7" stroke="#764fe0" stroke-width="7"/>
</g>
<g class="dh-shot" style="display:none">
<g transform="translate(64 186) rotate(-19) scale(.95)"><use class="dh-money" href="#dh-note"/></g>
<g transform="translate(316 106) rotate(28) scale(.88)"><g class="dh-toss" style="--lag:-1.1s"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g class="dh-float" stroke-width="4.3">
<g transform="rotate(6 188 178)">
<rect x="81" y="69" width="217" height="211" rx="33" fill="#9682fa"/>
<rect x="81" y="58" width="217" height="209" rx="33" fill="#fff8eb"/>
<path d="M81 118V90Q81 58 114 58H264Q298 58 298 90V118Z" fill="#ff73a8"/>
<g fill="#ffda54"><rect x="116" y="37" width="20" height="50" rx="10"/><rect x="245" y="37" width="20" height="50" rx="10"/></g>
<path d="M94 132v85Q93 251 125 253" stroke-width="6" stroke="#fedebc"/>
<use href="#dh-face" transform="translate(190 185) scale(1.15)"/>
<g transform="translate(269 244) rotate(-26) scale(1.48)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
</g></g></g>
<g class="dh-shot" data-notebook style="display:none"><use href="#dh-ledger"/></g>
</svg></div>
<div class="dh-copy" aria-live="polite" aria-atomic="true">
<h2 class="dh-title">Привет!<br>Как тебя зовут?</h2><p></p></div>
<style>

.dl-stretch,.dl-look,.dl-pupils,.dl-pencil,.dl-glance,.dl-ink,.dl-brow{animation-duration:5.8s;animation-timing-function:ease-in-out;animation-iteration-count:infinite;transform-box:view-box}
.dl-look{transform-origin:176px 181px;animation-name:dlLook}
.dl-pupils{animation-name:dlEyes}
.dl-glance{animation-name:dlBlink;transform-origin:197px 110px}
.dl-brow{animation-name:dlBrow}
.dl-pencil{transform-origin:46px 273px;animation-name:dlWrite}
.dl-ink{animation-name:dlLine;stroke-dasharray:34;stroke-dashoffset:34}
@keyframes dlLook{0%,47%,87%,100%{transform:translate(1px,1px) rotate(6deg)}55%,79%{transform:translate(-3px,-3px) rotate(-2deg)}}
@keyframes dlEyes{0%,45%,84%,100%{transform:translate(-1px,8px)}50%,78%{transform:translate(-5px,-2px)}}
@keyframes dlBlink{0%,23%,27%,46%,50%,79%,83%,100%{transform:scaleY(1)}25%,48%,81%{transform:scaleY(.04)}}
@keyframes dlBrow{0%,50%,81%,100%{transform:translateY(0)}56%,75%{transform:translateY(-5px)}}
.dl-stretch{animation-name:dlArm;transform-origin:43px 269px;animation-timing-function:linear}
@keyframes dlArm{0%,100%{transform:scaleX(1)}45%{transform:scaleX(1.63)}52%,79%{transform:rotate(-8deg) scaleX(1.55)}88%{transform:rotate(-5deg) scaleX(1.14)}}
@keyframes dlWrite{
0%,100%{transform:translate(0,0)}
4%{transform:translate(2px,0) rotate(-2deg)}
8%{transform:translate(4px,0) rotate(1deg)}
12%{transform:translate(6px,0) rotate(-1.5deg)}
16%{transform:translate(8px,0) rotate(1deg)}
20%{transform:translate(10px,0) rotate(-1.5deg)}
24%{transform:translate(12px,0) rotate(.6deg)}
28%{transform:translate(14px,0) rotate(-1.5deg)}
32%{transform:translate(16px,0) rotate(.4deg)}
36%{transform:translate(18px,0) rotate(-1.5deg)}
40%{transform:translate(20px,0) rotate(.3deg)}
45%{transform:translate(22px,0)}
52%,79%{transform:translate(20px,-3px) rotate(-5deg)}
88%{transform:translate(4px,0) rotate(-4deg)}}
@keyframes dlLine{0%{stroke-dashoffset:34}45%,83%{stroke-dashoffset:0;opacity:1}93%,100%{stroke-dashoffset:0;opacity:0}}
@media(prefers-reduced-motion:reduce){.dh-shot *{animation:none!important}}

.dh-bank-eyes{transform-origin:-12px -8px;animation:dlPigBlink 4.9s linear infinite}
.dh-bank-ear{transform-origin:42px -33px;animation:dlEar 5.8s ease-in-out infinite}
@keyframes dlPigBlink{0%,34%,39%,100%{transform:scaleY(1)}36.5%{transform:scaleY(.04)}}
@keyframes dlEar{0%,58%,68%,100%{transform:rotate(0)}61%{transform:rotate(10deg)}64%{transform:rotate(-5deg)}}
@media(prefers-reduced-motion:reduce){.dh-bank-eyes,.dh-bank-ear{animation:none!important}}
#deli-hello .dh-phone{width:min(100%,382px);font-variant-numeric:tabular-nums}
#deli-hello .dh-story{min-height:max(645px,185cqw);padding-bottom:18px}
#deli-hello .dh-story[data-part="4"]{--paper:#ffa6c4;--base:#ffe1ed}
#deli-hello .dh-story[data-part="5"]{--paper:#acddff;--base:#e0f3ff}
#deli-hello .dh-hero{display:flex;align-items:center;justify-content:center;flex:0 0 auto}
#deli-hello .dh-art{width:var(--art,80%);margin:auto}
#deli-hello .dh-story[data-step="0"] .dh-hero{flex:1}
#deli-hello .dh-story:is([data-step="0"],[data-step="1"]) .dh-accents{display:none}
#deli-hello .dh-copy{padding:7px 19px 13px;flex:none}
#deli-hello .dh-copy h2{font-size:clamp(26px,8.35cqw,35px);line-height:1.04;overflow-wrap:anywhere;letter-spacing:-.045em}
#deli-hello [data-step="0"] .dh-copy h2{font-size:10cqw}
#deli-hello .dh-copy p{font-size:clamp(14px,4.2cqw,16px);line-height:1.32;margin-top:9px;text-wrap:balance;max-width:90cqw}
#deli-hello [data-step="4"] .dh-copy{padding-bottom:8px}
#deli-hello [data-step="4"] .dh-fields{align-content:start;padding-top:4px}
#deli-hello [data-step="4"] .dh-fields>.dh-hint:first-child{font-size:clamp(14px,4.2cqw,16px);font-weight:650;margin-bottom:5px}
#deli-hello .dh-self-note{color:#52344b;margin:8px 0 0;text-wrap:pretty}
#deli-hello .dh-self-choice{display:flex;flex:1;gap:8px}
#deli-hello .dh-self-choice button{flex:1;padding:5px 8px;line-height:1.12;border:1.8px solid var(--ink);border-radius:28px;font-size:clamp(14px,3.8cqw,16px);font-weight:730}
#deli-hello .dh-self-choice button:last-child{background:var(--ink);color:var(--cream)}
#deli-hello .dh-fields{padding:0 21px;display:grid;align-content:center;gap:8px;position:relative;flex:1}
#deli-hello [data-step="0"] .dh-fields{flex:none;padding-bottom:4px}
#deli-hello .dh-fields input,#deli-hello .dh-fields select{box-sizing:border-box;min-width:0;width:100%;margin:0;border:1.5px solid #40223938;border-radius:15px;min-height:44px;background:#fffcf6;color:#24152f;font:680 16px/1.2 ui-rounded,system-ui,sans-serif;letter-spacing:-.02em;padding:8px 11px;box-shadow:none}
#deli-hello .dh-fields input::placeholder{font-weight:500;opacity:1;color:#755e77}
#deli-hello .dh-fields input:focus,#deli-hello .dh-fields select:focus{border-color:var(--ink);outline:2px solid #2c172f24}
#deli-hello .dh-fields input[data-key=name]{min-height:55px;font-size:19px;border-radius:27px;text-align:center;border:1.8px solid #27162e}
#deli-hello .dh-ghost{font-size:14px;font-weight:650;align-self:center;min-height:44px;padding:0 12px}
#deli-hello .dh-ghost:hover{text-decoration:underline}
#deli-hello .dh-foot{margin-top:14px}
#deli-hello .dh-flexrow{display:flex;gap:8px;align-items:center;min-width:0;justify-content:space-between}
#deli-hello .dh-demand{font-size:15px;font-weight:700;margin:3px 0 0}
#deli-hello .dh-caption{color:#51374f;font-weight:550;font-size:14px;line-height:1.35;text-align:center;margin:3px 0 0;text-wrap:balance}
#deli-hello .dh-fields select{appearance:none;-webkit-appearance:none;padding-right:25px;background-image:linear-gradient(45deg,transparent 50%,#33182d 50%),linear-gradient(135deg,#33182d 50%,transparent 50%);background-repeat:no-repeat;background-size:6px 6px;background-position:calc(100% - 17px) 50%,calc(100% - 11px) 50%}
#deli-hello .dh-fields .dh-big{font-size:23px;min-height:53px;font-weight:800}
#deli-hello .dh-fields select.dh-cur{font-size:17px;width:98px;min-height:53px;flex:none}
#deli-hello .dh-fields .dh-payday{flex:none;width:46%;font-size:16px}
#deli-hello .dh-cost{display:grid;grid-template-columns:29px 1fr 32%;align-items:center;gap:8px;font-size:15px;font-weight:680;min-width:0;line-height:1.14}
#deli-hello .dh-cost input[data-money]{text-align:right;padding:8px;font-size:16px}
@media(max-width:640px){#deli-hello .dh-fields input[data-money]:not(.dh-big){font-size:17px}}
#deli-hello .dh-cost svg{width:28px;height:28px}
#deli-hello .dh-cost .dh-extra{padding-left:0;background:transparent;border-radius:0;border-width:0 0 1px}
#deli-hello .dh-fields .dh-cost button{min-width:30px}
#deli-hello .dh-fields .dh-add{font-size:15px;font-weight:680;border:1.4px dashed #48243875;border-radius:18px;width:100%}
#deli-hello .dh-sum{padding:10px 0 1px;border-top:1.5px dashed #49234266;font-size:15px;line-height:1.25;display:grid;gap:5px}
#deli-hello .dh-sum b{font-size:17px;font-weight:810;letter-spacing:-.04em}
#deli-hello .dh-flexrow>*{min-width:0;overflow-wrap:anywhere}
#deli-hello .dh-sum b,#deli-hello .dh-line b{flex:none;max-width:62%;text-align:right}
#deli-hello .dh-line{font-size:15px;font-weight:600;line-height:1.32;text-align:left;width:100%;padding:0 1px}
#deli-hello .dh-fields button.dh-line{justify-content:space-between;min-height:44px;border-bottom:1px solid #50243e2b}
#deli-hello .dh-small{font-size:13px;font-weight:550;color:#523d54;line-height:1.25;display:block;margin-top:4px}
#deli-hello .dh-suggest{display:flex;gap:8px;align-items:center;justify-content:center}
#deli-hello .dh-suggest button{background:#fffcf68a;font-size:14px;font-weight:700;border-radius:25px;padding:0 13px;flex:1}
#deli-hello .dh-suggest button[aria-pressed=true]{background:var(--ink);color:var(--cream)}
#deli-hello .dh-error{font-size:14px;padding:7px 21px 0;text-align:center;font-weight:680}
#deli-hello .dh-tally{font-weight:900;font-size:clamp(24px,8.6cqw,34px);line-height:1.06;text-align:center;letter-spacing:-.055em;overflow-wrap:anywhere}
#deli-hello .dh-fields .dh-more{font-size:14px;min-height:44px;text-decoration:underline;text-underline-offset:3px}
#deli-hello .dh-forecast{display:grid;gap:9px;min-width:0}
#deli-hello .dh-forecast .dh-line{font-size:14px}
#deli-hello .dh-debt .dh-line span{text-wrap:balance}
#deli-hello [data-step="6"] .dh-fields{align-content:start;gap:12px}
#deli-hello [data-step="6"] .dh-copy h2{font-size:clamp(23px,7.3cqw,31px)}
#deli-hello .dh-month-result{display:grid;gap:6px;padding:12px 14px 15px;border-radius:22px;background:#fff9ed99;text-align:center}
#deli-hello .dh-month-result .dh-caption{margin-top:0;font-weight:650}
#deli-hello .dh-month-result .dh-tally{font-size:clamp(23px,7.6cqw,32px);font-variant-numeric:tabular-nums}
#deli-hello .dh-month-result .dh-hint{max-width:28ch;margin:auto}
#deli-hello .dh-annual{padding-top:12px;border-top:1.5px dashed #49234266;display:grid;gap:7px}
#deli-hello .dh-annual .dh-line{font-weight:690}
#deli-hello .dh-annual .dh-hint{text-align:left;font-size:13px;font-weight:500}
#deli-hello .dh-forecast .dh-line b{font-size:15px}
#deli-hello .dh-hint{margin:0;font-size:14px;font-weight:540;line-height:1.35;text-align:center;text-wrap:balance}
#deli-hello .dh-tip{background:#392942;border-radius:20px;padding:16px;margin:6px 0 12px;font-size:15px;line-height:1.4;color:#ebd9ed}
#deli-hello .dh-tip strong{color:#ffe7f5;font-weight:730;display:block;font-size:17px;margin-bottom:6px}
#deli-hello .dh-tip button{color:#ffb4db;font-weight:700;min-height:44px;margin-bottom:-7px}
#deli-hello .dh-nums{flex-wrap:wrap}
#deli-hello .dh-total strong,#deli-hello .dh-tip,#deli-hello .dh-sheet p{overflow-wrap:anywhere}
#deli-hello .dh-sheet p{white-space:pre-line}
#deli-hello .dh-empty{font-size:14px;font-weight:550;text-align:center;padding:13px 10px;color:#edcdec}
#deli-hello .dh-fields .dh-pair{display:grid;grid-template-columns:1fr 33%;gap:8px;align-items:center;font-size:16px;font-weight:750}
#deli-hello .dh-pair input{text-align:right}
#deli-hello .dh-story[data-step="2"] .dh-copy{padding-bottom:9px}
#deli-hello .dh-story[data-step="2"] .dh-fields{gap:5px}
#deli-hello .dh-story[data-step="2"] .dh-add{border:0;justify-content:flex-start}
#deli-hello .dh-story[data-step="2"] .dh-copy h2{font-size:6.7cqw;min-height:17cqw;display:flex;align-items:center;margin-left:19cqw}
#deli-hello .dh-story[data-step="2"] .dh-hero{position:absolute;top:76px;left:4cqw;width:21cqw}
#deli-hello .dh-story[data-step="2"] .dh-art{width:100%}
#deli-hello .dh-story[data-step="2"] .dh-copy p{font-size:clamp(14px,4cqw,15px);text-wrap:pretty;line-height:1.28}
#deli-hello .dh-story[data-step="2"] .dh-demand{margin:4px 0 6px;font-size:clamp(14px,4.35cqw,17px)}
#deli-hello .dh-miniart{width:74px;margin:0 auto 6px}
@container(max-width:350px){#deli-hello .dh-cost{font-size:14px;grid-template-columns:25px 1fr 32%}#deli-hello .dh-fields{padding:0 16px}#deli-hello .dh-foot{padding:0 16px;gap:8px}#deli-hello .dh-next,#deli-hello .dh-back{min-height:49px}#deli-hello .dh-back{width:49px}#deli-hello .dh-fields .dh-suggest button{padding:0 7px}}
</style>
<div class="dh-fields"></div><div role="alert" class="dh-error" hidden></div>
<div class="dh-foot"><button class="dh-back" data-go="back" aria-label="Назад" hidden><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>
<div class="dh-self-choice" hidden><button data-go="leaveEmpty">Пока без суммы</button><button data-go="chooseAmount">Выбрать сумму</button></div>
<button class="dh-next" data-go="next"><span>Собрать мой план</span><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h17m-7-7 7 7-7 7"/></svg></button></div>
</section>
</div></div>
<style>
#deli-hello{padding:0}
@media(max-width:640px){
 :host([data-welcome-backdrop]){background:var(--welcome-bg)!important}
 #deli-hello .dh-phone{box-shadow:none}
 #deli-hello .dh-film,#deli-hello .dh-film:before,#deli-hello .dh-story{background:none}
}
#deli-hello .dh-phone{border-radius:0;width:min(100%,430px);container-type:normal;overflow:clip;overflow-wrap:anywhere}
#deli-hello .dh-story,#deli-hello .dh-film{container-type:inline-size;min-height:calc(100vh / var(--app-ui-zoom,1));min-height:calc(100dvh / var(--app-ui-zoom,1));padding-top:calc(16px + env(safe-area-inset-top));padding-bottom:calc(20px + env(safe-area-inset-bottom))}
#deli-hello .dh-info-layer{position:fixed;overflow:auto;justify-content:flex-start;padding:24px 12px}
#deli-hello .dh-info{margin:auto;width:min(100%,390px)}
#deli-hello .dh-info label{display:block;margin-top:18px}
#deli-hello .dh-story[data-step="2"] .dh-hero{top:calc(76px + env(safe-area-inset-top))}
#deli-hello .dh-spot{position:fixed;box-shadow:0 0 0 6px #ffb7df29;outline:2px solid #ffc8e7;border-radius:20px}
#deli-hello .dh-tour{position:fixed;left:0;right:0;margin-inline:auto;width:min(92%,380px);padding:17px 19px 13px;border-radius:26px;background:linear-gradient(155deg,#ffe184,#fff1c8);color:#28162f;border:2px solid #28162f;box-shadow:0 5px 0 #28162f,0 12px 30px #110c2540;font:500 16px/1.35 ui-rounded,-apple-system,system-ui,sans-serif;letter-spacing:-.02em;overflow:auto;overscroll-behavior:contain}
#deli-hello .dh-tour .dh-art{width:88px;margin:0}
#deli-hello .dh-tour header{display:flex;align-items:center;gap:12px}
#deli-hello .dh-tour h2{margin:0;font-size:23px;line-height:1.04;letter-spacing:-.035em;font-weight:840}
#deli-hello .dh-tour p{margin:9px 0 12px;color:#39213d}
#deli-hello .dh-tour>p>span{display:grid;grid-template-columns:6em 1fr;gap:7px;align-items:baseline;margin-top:10px;font-size:15px}
#deli-hello .dh-tour>p>span b{color:#28162f;font-weight:850}
#deli-hello .dh-tour.dh-rollover{inset:0;height:fit-content;max-height:calc(100dvh / var(--app-ui-zoom,1) - 60px);margin:auto;padding:21px 22px 18px}
#deli-hello .dh-rollover h2{color:#28162f;font-size:21px}
#deli-hello .dh-rollover p{margin:8px 0 17px}
#deli-hello .dh-rollover .dh-on{width:100%;margin-top:3px}
#deli-hello .dh-rollover svg{display:block;width:100%;max-width:302px;max-height:20dvh;margin:0 auto 15px}
#deli-hello .dh-crossing{animation:dh-transfer 1.65s .22s ease-in-out both}
#deli-hello .dh-gain{animation:dh-gain .38s 1.75s ease-out both}
@keyframes dh-transfer{0%{transform:translate(59px,86px) scale(.5)}50%{transform:translate(153px,23px) scale(.64)}86%{opacity:1;transform:translate(241px,36px) scale(.5)}100%{opacity:0;transform:translate(241px,61px) scale(.1)}}
@keyframes dh-gain{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){#deli-hello .dh-crossing{display:none}}
#deli-hello .dh-tour footer{display:flex;justify-content:space-between;align-items:center;gap:8px}
#deli-hello .dh-tour footer button{font-weight:680;font-size:15px}
#deli-hello .dh-tour .dh-on{background:#ff84bb;color:#28162f;border:2px solid #28162f;box-shadow:0 3px 0 #28162f;padding:0 18px;border-radius:24px}
#deli-hello .dh-tour .dh-date-link{font:inherit;font-weight:750;margin:0 0 10px;color:#67244a}
#deli-hello .dh-tour summary{font-size:15px;color:#592050;padding:8px 0 14px;cursor:pointer}
#deli-hello .dh-tour details p{font-size:14px;overflow-wrap:anywhere;display:grid;grid-template-columns:1fr 1fr;gap:8px 12px}
@media(prefers-reduced-motion:reduce){#deli-hello *{animation:none!important;transition:none!important}}
</style>`;
for(const type of ['click','input','change','keydown'])host.addEventListener(type,e=>e.stopPropagation());
const events=new AbortController();
fullBleed.addEventListener('change',refreshBackdrop,{signal:events.signal});
let saving=false;
async function exit(plan){
 if(saving)return;
 if(readOnly){dispose();return;}
 saving=true;
 pausePlanMusic();
 try{
  await finish(readOnly?null:plan);
 }catch{
  saving=false;
  syncPlanMusic();
  msg('Не удалось сохранить план. Можно попробовать ещё раз.');
  return;
 }
 if(plan){
   try{showTour(onTour());return}catch{ /* The budget is already saved. */ }
 }
 dispose();
}
function dispose(){
 clearBackdrop();
 events.abort();
 cancelAnimationFrame(frame);
 quiet();
 track.removeAttribute('src');
 track.load();
 soundtracks.forEach(url=>URL.revokeObjectURL(url));
 URL.revokeObjectURL(titleTrack);
 if(planTrack){planTrack.removeAttribute('src');planTrack.load();URL.revokeObjectURL(planTrackUrl);}
 ac?.close().catch(()=>{});
 app.inert=false;
 host.remove();
}
const root=shadow.getElementById('deli-hello'),q=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)],story=q('.dh-story'),fields=q('.dh-fields'),next=q('.dh-next'),back=q('.dh-back'),err=q('.dh-error');
function showTour(categories,startAt='home'){
 sound=false;quiet();pausePlanMusic();ac?.close().catch(()=>{});ac=null;
 const slides=[
  ['#gardenHome .db-pay','notebook','На главной','Сверху видно, сколько денег свободно на этот месяц. Жильё, еда и другие обязательные расходы уже учтены. Остаток можно потратить или оставить в Копилочке.'],
  ['#gardenHome .db-heading',3,'Под рукой','Кнопка «Настроить» позволяет выбрать виджеты и поменять их местами.'],
  ['#gardenHome [data-garden-open="wishlist"]',3,'Мои желания','Это список того, что хочется купить. Если указать цену, «Делишки» покажут, хватает ли накоплений или сколько ещё нужно отложить. Расход появится, когда отметишь покупку.'],
  ['#settingsBtn',4,'Дни рождения','В настройках можно добавить день рождения и сумму на подарок. Каждый год «Делишки» сами включат её в план на месяц праздника.'],
  ['#primaryNav [data-garden-open="finance"]',1,'Вкладка «Финансы»','Здесь видны траты по категориям и план месяца. Через «+» рядом с категориями можно добавить конверты на хобби и спорт.']
 ].filter(([selector])=>document.querySelector(selector));
 if(!slides.length){dispose();return;}
 story.hidden=true;
 clearBackdrop();
 host.style.background='transparent';
 host.scrollTop=0;
 const spot=document.createElement('div'),card=document.createElement('section');
 spot.className='dh-spot';
 card.className='dh-tour';
 card.setAttribute('role','dialog');
 card.setAttribute('aria-modal','true');
 card.setAttribute('aria-labelledby','tourTitle');
 card.innerHTML='<header><h2 id="tourTitle"></h2></header><p></p><details><summary>Какие есть категории?</summary><p></p></details><footer><button>Закрыть</button><button class="dh-on"></button></footer>';
 // The art is reused after both the film and the form have been hidden.
 const symbols=document.createElementNS('http://www.w3.org/2000/svg','svg');
 symbols.setAttribute('width','0');symbols.setAttribute('height','0');symbols.setAttribute('aria-hidden','true');
 symbols.style.position='absolute';
 symbols.append(q('.dh-film-art defs'),q('.dh-art defs'));
 root.append(symbols);
 card.querySelector('header').prepend(q('.dh-art'));
 root.append(spot,card);
 card.querySelector('details p').innerHTML=categories.map(label=>'<span>'+clean(label)+'</span>').join('');
 const birthdaySlide=slides.findIndex(([selector])=>selector==='#settingsBtn');
 let step=startAt==='birthdays'?Math.max(0,birthdaySlide):0;
 const addDate=document.createElement('button');
 addDate.textContent='＋ Добавить дату';
 addDate.className='dh-date-link';
 card.querySelector('footer').before(addDate);
 addDate.onclick=async()=>{
   host.hidden=true;
   try{await onBirthday()}finally{host.hidden=false;position();button.focus({preventScroll:true})}
 };
 const last=slides.length-1,button=card.querySelector('.dh-on');
 function position(){
  if(spot.hidden)return;
  const target=document.querySelector(slides[step][0])||document.querySelector('#gardenHome .db-heading');
  const box=target.getBoundingClientRect();
  const top=box.top-4,bottom=box.bottom+4;
  Object.assign(spot.style,{top:top+'px',left:box.left-4+'px',width:box.width+8+'px',height:box.height+8+'px'});
  const above=top>innerHeight-bottom;
  const bound=above?innerHeight-top+16:bottom+16;
  Object.assign(card.style,{top:above?'auto':bound+'px',bottom:above?bound+'px':'auto',maxHeight:Math.max(145,innerHeight-bound-25)+'px'});
 }
 function show(){
  const [selector,shot,title,copy]=slides[step];
  const target=document.querySelector(selector);
  if(target&&!selector.startsWith('#primaryNav')&&(target.getBoundingClientRect().top<60||target.getBoundingClientRect().bottom>innerHeight-100))target.scrollIntoView({block:'center',behavior:'instant'});
  all('.dh-shot').forEach((el,i)=>{el.classList.remove('dh-rise');el.style.display=(shot==='notebook'?el.hasAttribute('data-notebook'):i===shot)?'':'none'});
  card.querySelector('h2').textContent=title;
  const description=card.querySelector('p');
  description.textContent=copy;
  if(selector==='#gardenHome .db-pay'){
    for(const [label,action] of [['− Расход','записать покупку'],['+ Доход','добавить деньги сверх зарплаты']]){
      const row=document.createElement('span'),name=document.createElement('b');
      name.textContent=label;row.append(name,action);description.append(row);
    }
  }
  addDate.hidden=step!==birthdaySlide||readOnly||!onBirthday;
  const details=card.querySelector('details');
  details.hidden=!selector.startsWith('#primaryNav')||step===birthdaySlide;
  button.textContent='Дальше →';
  card.classList.remove('dh-read');void card.offsetWidth;card.classList.add('dh-read');
  card.scrollTop=0;position();button.focus({preventScroll:true});
 }
 card.querySelector('footer button').onclick=dispose;
 function rollover(){
  spot.hidden=true;
  host.style.background='#19131f';
  card.removeAttribute('style');
  card.className='dh-tour dh-rollover dh-read';
  const startCopy=d.day?'Новый месяц начнётся автоматически в день зарплаты.':'Если зарплата приходит в разные дни, новый месяц можно начать кнопкой «Получил ЗП» на главной.';
  card.innerHTML=`<svg viewBox="0 0 300 145" fill="none" stroke="#29152e" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
   <path d="M7 79L48 49Q57 42 65 49L107 79V130H7Z" fill="#ec9942"/>
   <path d="M104 40Q152 3 202 29" stroke="#843863" stroke-width="2.5" stroke-dasharray="3 7"/>
   <g class="dh-crossing"><use href="#dh-co"/></g>
   <path d="M7 79Q7 72 15 75L57 93 98 75Q107 72 107 79V127Q107 136 98 136H16Q7 136 7 127Z" fill="#ffce60"/>
   <use href="#dh-meal" transform="translate(57 111) scale(.83)"/>
   <use href="#dh-bank" transform="translate(236 97) scale(.56)"/>
   <text class="dh-gain" x="241" y="46" text-anchor="middle" fill="#39213d" stroke="none" style="font:850 24px system-ui">+5</text>
  </svg>
  <h2 id="tourTitle">В конце месяца</h2>
  <p>В конверте на еду было 39 монеток. Потратили 34. Оставшиеся 5 перейдут в Копилочку, как и остатки из других конвертов.</p>
  <h2>В начале нового месяца</h2>
  <p>${startCopy}</p>
  <p>В «Финансах» можно подтвердить остаток. Эти 5 монеток уже в сумме переноса.</p>
  <footer><button class="dh-on">Понятно</button></footer>`;
  card.scrollTop=0;
  const done=card.querySelector('button');
  done.onclick=dispose;done.focus({preventScroll:true});
 }
 button.onclick=()=>{if(step===last)rollover();else{step++;show()}};
 window.addEventListener('resize',position,{signal:events.signal});
 card.onkeydown=e=>{if(e.key==='Escape')dispose()};
 if(startAt==='rollover')rollover();else show();
}
const fixed=['Жильё','Продукты','Всё для дома','Телефон','Интернет','Подписки'];
const icons=[
'<path fill="#ff7298" d="M4 13L16 3l12 10v15H4Z"/><path d="M2 14L16 2l14 12"/><path fill="#fff5c3" d="M13 28V18h7v10"/><path d="M23 7V4h3v6" fill="#ffdeb4"/>',
'<path d="M16 11C-6 0 3 35 16 28C28 35 38 1 16 11Z" fill="#ff6883"/><path d="M16 12L14 3M16 8Q18 0 27 3Q25 10 16 8Z" fill="#86d595"/><path stroke="#fff4e5" d="M9 15l-1 3"/>',
'<path d="M10 10h10v4q7 2 7 11v4H6V18q0-5 4-5Z" fill="#b895ff"/><path d="M10 10V6h9v4M8 5V2h17v4" fill="#fff6c1"/><path fill="#f3ceff" d="M6 17h12v8H6z"/>',
'<rect x="7" y="2" width="18" height="28" rx="5" fill="#81dbf5"/><path d="M13 5h6M14 26h4"/><path d="M11 16q-2-6 5-4 8-2 5 4l-5 5Z" fill="#ff80af"/>',
'<circle cx="16" cy="24" r="4" fill="#ffe266"/><path stroke-width="3" d="M3 11q13-12 26 0M7 16q9-8 18 0M12 20q4-4 8 0"/>',
'<rect x="2" y="5" width="28" height="22" rx="6" fill="#ffacdd"/><path d="M13 11l8 5-8 5Z" fill="#fff6c0"/>'
];
const labels=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
const gen=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
let start,year;
const cap=s=>s[0].toUpperCase()+s.slice(1);
const blank=()=>({name:'',salary:'',foreign:'',currency:'BYN',unit:'BYN',day:'',items:fixed.map(label=>({label,v:''})),birth:[],self:'',oops:'',debtKind:'',debtTotal:'',instalment:''});
// Step numbers are also shared preview links. Step 3 now opens the home tour.
const planSteps=[0,1,2,4,5,6];
let d=blank(),page=0,expanded=false,selfEmptyConfirmed=false;
if(demoSample){
 Object.assign(d,{name:'Тестовый профиль',salary:'3800',day:'5',self:'220',oops:'150',debtKind:'Рассрочка',debtTotal:'840',instalment:'140'});
 const costs=['1100','750','90','30','35','50'];d.items.forEach((it,i)=>it.v=costs[i]);
}
const num=v=>Number(v)||0,fmt=v=>String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g,' '),cash=v=>(v<0?'−':'')+fmt(v)+' '+d.unit;
const clean=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function calc(){
const base=d.items.reduce((a,x)=>a+num(x.v),0),extra=num(d.self)+num(d.oops),pay=num(d.salary),regular=base+extra;
let yearFree=0;
const months=Array.from({length:12},(_,i)=>{
 const m=(start+i)%12,events=d.birth.filter(b=>b.m===m).map(b=>({...b,day:Math.min(b.day,new Date(year+Math.floor((start+i)/12),m+1,0).getDate())})).sort((a,b)=>a.day-b.day);
 const gifts=events.reduce((a,b)=>a+num(b.sum),0),delta=pay-regular-gifts;
 return {m,events,gifts,delta,y:year+Math.floor((start+i)/12)};
});
const debt=welcomePayments(d,months);
months.forEach((row,i)=>{
 row.payment=debt.payments[i];
 row.delta-=row.payment;
 yearFree+=row.delta;
 row.total=yearFree;
});
return {base,extra,pay,regular,months,debt,gifts:months[0].gifts,free:months[0].delta,yearFree,allGifts:months.reduce((a,x)=>a+x.gifts,0)};
}
let ac,sound=true;
function chirp(mode='pop'){
if(!sound)return;
try{
 ac=ac||new(window.AudioContext||window.webkitAudioContext)();
 if(ac.state==='suspended')ac.resume().catch(()=>{});
 const seq=mode==='pay'?[1175,1568]:mode==='back'?[660,440]:[480,720];
 seq.forEach((f,i)=>{
 const osc=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime+i*.082;
 osc.frequency.setValueAtTime(mode==='pop'?f*.51:f,t);osc.frequency.exponentialRampToValueAtTime(f,t+.055);
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.044,t+.013);gain.gain.exponentialRampToValueAtTime(.0001,t+.22);
 osc.connect(gain);gain.connect(ac.destination);osc.start(t);osc.stop(t+.23);
 });
}catch{ /* Sound availability does not change the user's preference. */ }
}
const btn=(a,t,c='dh-add',attrs='')=>'<button type="button" class="'+c+'" data-go="'+a+'" '+attrs+'>'+t+'</button>';
const input=(k,v,ph,label,number=true,cl='')=>'<input autocomplete="off" class="'+cl+'" data-key="'+k+'" '+(number?'data-money inputmode="numeric" maxlength="10"':'maxlength="24"')+' value="'+clean(v)+'" placeholder="'+clean(ph)+'" aria-label="'+clean(label)+'">';
const opt=(v,t,sel)=>'<option value="'+v+'" '+(String(v)===String(sel)?'selected':'')+'>'+t+'</option>';
const days=(val,n=31,suffix='')=>Array.from({length:n},(_,i)=>opt(i+1,i+1+suffix,val)).join('');
const line=(a,b)=>'<div class="dh-flexrow dh-line"><span>'+a+'</span><b>'+b+'</b></div>';
const hint=t=>'<p class="dh-hint">'+t+'</p>';
const emptyNotice=()=>d.salary===''?'Без суммы дохода пока видны только расходы.':'';
function msg(t=''){err.hidden=!t;err.textContent=t}
function header(title,desc,action){
q('.dh-title').innerHTML=title;
const p=q('.dh-copy p');p.innerHTML=desc;p.hidden=!desc;
q('.dh-next span').textContent=action;
}
function go(n){
const previous=page;
if(n===7){exit({...d,debt:calc().debt});return}
page=n;expanded=false;msg();story.hidden=false;host.scrollTop=0;syncPlanMusic();
[year,start]=(d.day?periodKeyForDate(new Date(),Number(d.day)):toISODate(new Date()).slice(0,7)).split('-').map(Number);
start--;
const palette=[0,5,1,4,2,5,3][n],size=[87,72,32,null,39,39,34][n];
const shot=n<2?q('[data-notebook]'):all('.dh-shot')[palette];
story.dataset.part=palette;story.dataset.step=n;story.style.setProperty('--art',size+'%');showBackdrop(story,64,'--base');
const progress=planSteps.indexOf(n);
q('.dh-bars').setAttribute('aria-valuenow',progress+1);
all('.dh-bars i').forEach((el,i)=>el.classList.toggle('on',i<=progress));
all('.dh-shot').forEach(el=>el.style.display=el===shot?'':'none');
q('.dh-check').style.display='none';
back.hidden=n===0;q('.dh-replay').hidden=n!==0&&n!==2;
q('.dh-replay').setAttribute('aria-label',n===2?'Ещё раз про конверты':'Ещё раз посмотреть мультик');
q('.dh-skip').hidden=!readOnly&&n===6;
q('.dh-skip').classList.toggle('dh-exit',readOnly);
if(readOnly){q('.dh-skip').innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg>';q('.dh-skip').setAttribute('aria-label','Выйти из туториала');}
else{q('.dh-skip').textContent=n>=2?'Выйти':'Позже';q('.dh-skip').removeAttribute('aria-label');}
const a=calc();
if(!n){
 const greeting='Давай сделаем так, чтобы на суши хватало даже за день до зарплаты.';
 header('Привет!<br>Как тебя зовут?',greeting+(readOnly?' Это знакомство без сохранения. Твой бюджет останется как есть.':''),'Собрать мой план');
 fields.innerHTML=input('name',d.name,'Имя или ник, если хочется','Как к тебе обращаться',false);
}else if(n===1){
 const who=d.name.trim().split(/\s+/)[0];
 header(who?clean(who)+', что по&nbsp;зарплате?':'Что по&nbsp;зарплате?','Примерной суммы хватит. Всё можно поменять позже.','К расходам');
 fields.innerHTML='<label class="dh-demand" for="dh-salary">Сколько приходит на руки за месяц?</label><div class="dh-flexrow">'+input(d.currency==='BYN'?'salary':'foreign',d.currency==='BYN'?d.salary:d.foreign,'Сумма','Доход за месяц',true,'dh-big').replace('<input','<input id="dh-salary"')+'<select aria-label="Валюта зарплаты" class="dh-cur" data-key="currency">'+['BYN','USD','EUR'].map(x=>opt(x,x,d.currency)).join('')+'</select></div>'+(d.currency==='BYN'?'':'<label class="dh-pair">Примерно в BYN'+input('salary',d.salary,'Сумма','Зарплата в BYN')+'</label>')+'<label class="dh-flexrow dh-demand">Обычно какого числа?<select class="dh-payday" data-key="day">'+opt('','По-разному',d.day)+days(d.day,31,'-го')+'</select></label><p class="dh-caption" id="dh-currency"></p>';
}else if(n===2){
 header('Твои конверты','','Дальше');
 fields.innerHTML='<div class="dh-demand">Сколько обычно уходит в месяц?</div>'+d.items.map((it,i)=>'<div class="dh-cost">'+(i<fixed.length?btn('explain',iconFor(i)+'<span>'+it.label+'</span><small aria-hidden="true">?</small>','dh-why','aria-haspopup="dialog" data-index="'+i+'"'):btn('remove','×','','data-index="'+i+'" aria-label="Убрать категорию"')+input('label'+i,it.label,'Название','Своя категория',false,'dh-extra'))+input('cost'+i,it.v,'0',it.label||'Сумма').replace('<input','<input id="dh-item-'+i+'"')+'</div>').join('')+btn('add','＋ Своя категория')+'<div class="dh-sum" aria-live="polite"></div>';
}else if(n===4){
 header('Деньги на себя','','Дальше');
 const pool=a.free+a.extra,base=200,ideas=[base,base*1.5].filter(x=>x<=pool);
 fields.innerHTML=hint('Сколько реально выделить на месяц, чтобы хватило на кофе, встречи с друзьями и что-нибудь для себя просто так?')+
   '<div class="dh-pair"><button class="dh-why" data-go="explain" data-index="6" aria-haspopup="dialog"><span>На себя</span><small aria-hidden="true">?</small></button>'+input('self',d.self,'0','На себя в месяц')+'</div>'+
   (ideas.length?'<div class="dh-suggest">'+ideas.map(x=>btn('suggest',cash(x),'','data-n="'+x+'" aria-pressed="false"')).join('')+'</div>':'')+
   '<div class="dh-pair"><button class="dh-why" data-go="explain" data-index="7" aria-haspopup="dialog"><span>На всякий случай</span><small aria-hidden="true">?</small></button>'+input('oops',d.oops,'0','Непредвиденные расходы в месяц')+'</div>'+
   '<div class="dh-sum dh-live" aria-live="polite"></div><p class="dh-hint dh-self-note" role="status" hidden></p>';
}else if(n===5){
 header('Есть долг, кредит или рассрочка?',d.debtKind==='Долг'?'Можно прикинуть, сколько возвращать каждый месяц.':d.debtKind?'Суммы из графика банка, с процентами. Первый платёж в этом месяце.':'Добавить долг можно и позже в разделе «Платежи».','Нет');
 const kinds=['Долг','Кредит','Рассрочка'];
 fields.innerHTML='<div class="dh-suggest">'+kinds.map((kind,i)=>btn('kind',kind,'','data-index="'+i+'" aria-pressed="'+(kind===d.debtKind)+'"')).join('')+'</div>';
 if(d.debtKind){
   fields.innerHTML+='<label class="dh-pair">Осталось вернуть, BYN'+input('debtTotal',d.debtTotal,'0','Осталось вернуть')+'</label>'+
     '<label class="dh-pair">'+(d.debtKind==='Долг'?'В месяц, BYN':'По графику в месяц, BYN')+input('instalment',d.instalment,'0','Платёж за месяц')+'</label>'+
     '<div class="dh-sum dh-debt" aria-live="polite"></div>'+btn('laterDebt','Нет','dh-more');
   q('.dh-next span').textContent='Посмотреть итог';
 }
}else if(n===6){
 header('План на '+labels[start],a.pay?'':'Доход можно добавить позже. Пока видны расходы.',readOnly?'К главной':'Сохранить план');
 summary();
}
refresh();
const copy=q('.dh-copy');
if(previous!==n||n===0){
 const sameDesk=previous>=0&&previous<2&&n<2;
 if(!sameDesk)shot.classList.remove('dh-rise');
 copy.classList.remove('dh-read');void story.offsetWidth;
 if(!sameDesk)shot.classList.add('dh-rise');
 copy.classList.add('dh-read');
}
fields.classList.remove('dh-read');void fields.offsetWidth;fields.classList.add('dh-read');
}
function refresh(){
 const a=calc();
 if(page===1){
   const note=q('#dh-currency');
   note.hidden=!d.day;
   note.textContent=d.day?'Все суммы в плане будут в BYN.':'';
 }
 if(page===5&&d.debtKind){
   const {suggested,payments,left,total}=a.debt;
   const simple=d.debtKind==='Долг';
   const field=q('[data-key=instalment]');
   field.placeholder=suggested?String(suggested):'0';
   let text=hint(simple?'По желанию можно указать свою сумму.':'Для разных платежей есть отдельный график в «Финансах».');
   if(total&&payments[0]){
     text=line(simple&&!d.instalment?'Предлагаю в месяц':'Первый платёж',cash(payments[0]));
     if(left)text+=line('Останется вернуть через год',cash(left));
     else{
       const end=a.months[payments.findLastIndex(value=>value>0)];
       text+=line('Последний платёж',cap(labels[end.m])+' '+end.y);
     }
     if(simple)text+=hint('Платёж можно изменить здесь или позже в «Финансах» → «Платежи».');
   }else if(total)text=hint('Пока без графика. Платёж можно указать здесь или позже в «Финансах».');
   q('.dh-debt').innerHTML=text;
 }
 const zero=page===4&&d.self!==''&&!num(d.self);
 const ask=zero&&!selfEmptyConfirmed;
 next.hidden=ask;
 q('.dh-self-choice').hidden=!ask;
 if(page===4){
   const note=q('.dh-self-note');
   note.hidden=!zero;
   note.textContent=!zero?'':ask?'Лучше не оставлять этот конверт пустым. Жёсткие ограничения могут привести к срывам и импульсивным покупкам.':'Если пока нет возможности выделить деньги на себя, ничего страшного. Вместе постараемся это изменить 💛';
 }
 if(page===2||page===4){
 const box=q(page===2?'.dh-sum':'.dh-live'),left=page===2?a.pay-a.base:a.free;
 const costs=page===2?line('Обязательные траты',cash(a.base)):a.gifts?line('Подарки · '+labels[start],cash(a.gifts)):'';
 box.innerHTML=costs+(d.salary!==''?line(left<0?'Сверх дохода':page===2?'После этих трат':'Свободно · '+labels[start],cash(Math.abs(left))):hint(emptyNotice()));
 all('[data-go=suggest]').forEach(el=>el.setAttribute('aria-pressed',String(d.self===el.dataset.n)));
 }
}
function summary(){
 const a=calc(),neg=a.months.find(x=>x.total<0);
 const payment=a.months[0].payment;
 let body='';
 if(a.pay){
   const label=a.free<0?'Не хватает в этом месяце':payment?'Останется после всех трат и платежа':'Останется после всех трат';
   const note=a.free<0?'Запланированные траты больше дохода.':a.free===0?'Весь доход распределён по плану.':'Эти деньги можно потратить или оставить в Копилочке.';
   body+='<div class="dh-month-result"><p class="dh-caption">'+label+'</p><div class="dh-tally">'+cash(Math.abs(a.free))+'</div>'+hint(note)+'</div>';
 }
 body+='<div class="dh-forecast">'+line('Доход за месяц',d.salary?cash(a.pay):'Пока без суммы')+line('Обязательные траты',cash(a.base))+
   (a.extra?line('На себя и на всякий случай',cash(a.extra)):'')+(a.gifts?line('Подарки',cash(a.gifts)):'')+
   (payment?line('Платёж · '+d.debtKind.toLowerCase(),cash(payment)):'')+'</div>';
 body+='<div class="dh-annual">';
 if(a.pay){
   body+=line(a.yearFree<0?'Не хватает за год':'В Копилочке через год',cash(Math.abs(a.yearFree)));
   if(a.yearFree>=0)body+=hint('Если каждый месяц оставлять свободные деньги в Копилочке.');
   if(neg&&neg!==a.months[0])body+=hint('Впервые не хватит '+cash(-neg.total)+' за '+labels[neg.m]+'.');
   if(neg)body+=btn('revise','Вернуться к расходам','dh-more');
 }else body+=line('Расходы за год',cash(a.regular*12+a.allGifts+a.debt.total-a.debt.left));
 body+='</div>';
 body+=btn('expand',expanded?'Свернуть месяцы ⌃':'По месяцам ⌄','dh-more','aria-expanded="'+expanded+'"');
 if(expanded){
 body+='<div class="dh-forecast dh-read">'+hint(a.pay?'Остаток к концу каждого месяца, начиная с нуля':'Планы по месяцам')+a.months.map(x=>line(cap(labels[x.m])+' '+x.y+x.events.map(b=>'<small class="dh-small">'+b.day+' '+gen[x.m]+' · '+clean(b.who)+(num(b.sum)?' · '+cash(num(b.sum)):'')+'</small>').join(''),cash(a.pay?x.total:a.regular+x.gifts+x.payment))).join('')+'</div>';
 }
 body+=hint(readOnly?'Это просмотр без сохранения.':'План можно менять в каждом месяце.');
 fields.innerHTML=body;
}
function change(e){
 const el=e.target,k=el.dataset.key;if(!k)return;
 let v=el.value;
 if(el.hasAttribute('data-money')){
 v=v.replace(/[  ]/g,'');
 if(!/^\d{0,8}$/.test(v)){
 el.value=el.dataset.last||'';msg('Здесь подойдут целые суммы до 8 цифр.');return
 }
 el.value=v;
 }
 msg();
 if(k==='currency'){d.currency=v;d.salary='';d.foreign='';go(1);return}
 if(k==='self')selfEmptyConfirmed=false;
 if(k.startsWith('cost'))d.items[+k.slice(4)].v=v;
 else if(k.startsWith('label'))d.items[+k.slice(5)].label=v;
 else d[k]=v;
 el.dataset.last=v;refresh();
}
fields.addEventListener('focusin',e=>{if(e.target.matches('input'))e.target.dataset.last=e.target.value});
fields.addEventListener('input',e=>{if(e.target.tagName==='INPUT')change(e)});
fields.addEventListener('change',e=>{if(e.target.tagName==='SELECT')change(e)});
const layer=q('.dh-info-layer'),info=q('.dh-info');
const topics=[
['Сколько в месяц уходит на жильё?','Твоя часть аренды или платежа за квартиру, плюс коммуналка. Если свет и вода уже в цене, второй раз их считать не нужно.'],
['Сколько обычно уходит на продукты за месяц?','Еда и напитки из магазина или с рынка. Кофе в городе и доставку готовых блюд можно считать отдельно.'],
['Сколько уходит на покупки для дома?','Порошок, губки, бумажные полотенца, мешки для мусора. Да, даже та самая губка, которая куда-то пропала.'],
['Сколько стоит твоя мобильная связь в месяц?','Тариф на телефоне, звонки, мобильный интернет и дополнительные пакеты. Домашний Wi-Fi идёт отдельно.'],
['Сколько стоит интернет дома?','Ежемесячный платёж провайдеру. Если интернет и ТВ приходят одним счётом, весь пакет можно записать сюда один раз.'],
['Сколько списывается за подписки каждый месяц?','YouTube Premium, Яндекс Музыка, PlayStation Plus, кинотеатры или облако. Если музыка и кино в одном пакете, он считается один раз.'],
['Сколько хочется оставить на себя?','Кофе с друзьями, кино, книги или хобби. Сюда удобно записать то, что хочется позволить себе без долгих раздумий.'],
['Сколько оставить на неожиданности?','Например, на срочный ремонт или незапланированную поездку.'],
];
let origin=null;
const iconFor=i=>'<svg viewBox="0 0 32 32" stroke="#29172f" stroke-width="2.1" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+(icons[i]||icons[5])+'</svg>';
function explain(trigger){
 const id=+trigger.dataset.index,key=id<6?'cost'+id:id===6?'self':'oops',name=fixed[id]||['На себя','На всякий случай'][id-6];
 const [ask,inside]=topics[id],target=q('[data-key='+key+']');
 origin=trigger;
 info.innerHTML='<div class="dh-head">'+iconFor(id)+'<h3 id="dh-topic">'+name+'</h3>'+btn('dismiss','×','','aria-label="Закрыть без изменений"')+'</div><p class="dh-qn">'+ask+'</p><p>'+inside+'</p><label for="dh-figure">Моя сумма в месяц, '+d.unit+'</label><div class="dh-amount"><input id="dh-figure" inputmode="numeric" autocomplete="off" placeholder="0" maxlength="10">'+btn('accept','Готово','')+'</div><div role="alert"></div>';
 const inp=q('#dh-figure');inp.value=target.value;
 layer.hidden=false;story.inert=true;
 q('[data-go=dismiss]').focus({preventScroll:true});
 inp.oninput=()=>{q('.dh-info [role=alert]').textContent=''};
 q('[data-go=accept]').onclick=()=>{
 const raw=inp.value.replace(/[  ]/g,'');
 if(!/^\d{0,8}$/.test(raw)){q('.dh-info [role=alert]').textContent='Здесь подойдёт целая сумма до 8 цифр.';return}
 if(raw!==target.value){target.value=raw;target.dispatchEvent(new Event('input',{bubbles:true}))}
 dismiss();
 };
 inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();q('[data-go=accept]').click()}};
}
function dismiss(){layer.hidden=true;story.inert=false;info.replaceChildren();if(origin)origin.focus({preventScroll:true});origin=null}
let shownEnvelopes=false;
function startFirstPlan(){
 if(shadow.querySelector('[data-first-plan]'))return;
 pausePlanMusic();clearBackdrop();story.hidden=true;
 const form=document.createElement('section');
 form.dataset.firstPlan='';
 shadow.append(form);
 host.scrollTop=0;
 const complete=async answers=>{
   await finish(readOnly?null:answers);
   dispose();
 };
 mountFirstPlan(form,{readOnly,
   accept:answers=>complete({...answers,name:d.name}),
   skip:()=>complete(null),
   backToName:()=>go(0)
 });
}
function advance(){
 if(page===0){startFirstPlan();return}

 if(page===4&&!num(d.self)&&!selfEmptyConfirmed){
   d.self='0';q('[data-key=self]').value='0';refresh();
   q('[data-go=chooseAmount]').focus();return;
 }
 if(page===1&&num(d.foreign)&&!num(d.salary)){msg('Для расчёта нужна примерная сумма в BYN.');return}
 if(page===1&&!shownEnvelopes){playChapter(true);return}
 if(page===5&&d.debtKind){
   if(!num(d.debtTotal)){msg('Нужна сумма долга или можно пропустить этот шаг.');return}
   if(num(d.instalment)>num(d.debtTotal)){msg('Платёж больше остатка долга.');return}
 }
 if(page===2)d.items.forEach((it,i)=>{if(i>=fixed.length&&num(it.v)&&!it.label.trim())it.label='Другое'});
 go(planSteps[planSteps.indexOf(page)+1]??7);if(page!==6)chirp(page===2?'pay':'pop');
}
root.addEventListener('click',ev=>{
 if(ev.target===layer){dismiss();return}
 const b=ev.target.closest('button[data-go]');if(!b)return;
 const i=+b.dataset.index;
 switch(b.dataset.go){
 case 'sound':sound=!sound;syncPlanMusic();chirp('pay');b.setAttribute('aria-pressed',String(sound));q('.dh-waves').setAttribute('d',sound?'M16 9q3 3 0 6m3-9q6 6 0 12':'M16 10l5 5m0-5-5 5');break;
 case 'replay':playChapter(page===2);break;
 case 'explain':explain(b);break;
 case 'dismiss':dismiss();break;
 case 'accept':break;
 case 'kind':{
   const kind=b.textContent;
   d.debtKind=d.debtKind===kind?'':kind;
   d.instalment='';go(5);chirp();break;
 }
 case 'laterDebt':d.debtKind='';d.debtTotal='';d.instalment='';go(6);break;
 case 'next':advance();break;
 case 'skip':exit(readOnly&&page===0?{}:null);break;
 case 'back':go(planSteps[planSteps.indexOf(page)-1]??0);chirp('back');break;
 case 'add':d.items.push({label:'',v:''});go(2);q('[data-key=label'+(d.items.length-1)+']').focus();chirp();break;
 case 'remove':d.items.splice(i,1);go(2);break;
 case 'leaveEmpty':
   selfEmptyConfirmed=true;refresh();next.focus();break;
 case 'chooseAmount':
   selfEmptyConfirmed=false;d.self='';q('[data-key=self]').value='';refresh();q('[data-key=self]').focus();break;
 case 'suggest':selfEmptyConfirmed=false;d.self=d.self===b.dataset.n?'':b.dataset.n;q('[data-key=self]').value=d.self;refresh();chirp();break;
 case 'revise':go(2);break;
 case 'expand':expanded=!expanded;summary();break;
 }
});
root.addEventListener('keydown',e=>{
 if(!layer.hidden){if(e.key==='Escape')dismiss();return}
 if(e.key!=='Enter'||e.target.tagName!=='INPUT')return;
 e.preventDefault();const inputs=all('.dh-fields input'),j=inputs.indexOf(e.target);if(j>=0&&j<inputs.length-1)inputs[j+1].focus();else advance();
});
const film=q('.dh-film'),play=q('.dh-play'),notes=q('.dh-notes');
const lines=WELCOME_SCENES;
const takes=all('[data-take]');
let firstScene=0,lastScene=4;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
let scene=-1,frame=0;
function drawFilm(ix){
 if(scene===ix)return;scene=ix;film.dataset.scene=ix;
 if(ix>=5)film.dataset.envelopes=ix<8?'desk':ix<12?'snack':'phone';
 else delete film.dataset.envelopes;
 film.toggleAttribute('data-intro',onTitle);
 showBackdrop(film,80,'--film2');
 takes.forEach(take=>take.classList.toggle('dh-current',Number(take.dataset.take)===ix));
 const box=q('.dh-captioning');box.classList.remove('dh-read');void box.offsetWidth;box.classList.add('dh-read');
 const intro=onTitle,second=firstScene===5;
 box.querySelector('h2').textContent=intro?(second?'День зарплаты с «Делишками»':'День зарплаты\n(до «Делишек»)'):lines[ix][0];
 box.querySelector('p').textContent=intro?(second?'Покажу, как работает метод конвертов.':''):lines[ix][1];
 const reply=q('.dh-current .dh-reply text');
 box.querySelector('span').textContent=reply?'Пёс отвечает. '+Array.from(reply.childNodes,n=>n.textContent).join(' '):'';
}
// The button reflects the user's choice. Autoplay may wait for a gesture.
const track=new Audio();
track.preload='auto';
const soundtracks=lines.map((_,ix)=>URL.createObjectURL(new Blob([welcomeSong(ix)],{type:'audio/wav'})));
const titleAudio=welcomeTitleSong();
const titleTrack=URL.createObjectURL(new Blob([titleAudio],{type:'audio/wav'}));
let playRequest=0,onTitle=true,waitingForGesture=false,titleLoop=null;
let planTrack=null,planTrackUrl=null;
function pausePlanMusic(){planTrack?.pause();}
function syncPlanMusic(){
 if(!sound||saving||document.hidden||story.hidden||!film.hidden||page<1){pausePlanMusic();return;}
 if(!planTrack){
  planTrack=new Audio();
  planTrackUrl=URL.createObjectURL(new Blob([welcomePlanSong()],{type:'audio/wav'}));
  planTrack.src=planTrackUrl;planTrack.loop=true;
 }
 if(planTrack.paused)planTrack.play().catch(()=>{});
}
function stopLoop(){
 if(titleLoop){titleLoop.stop();titleLoop.disconnect();titleLoop=null}
}
async function tryTitleLoop(request){
 // Some hosts allow Web Audio on entry even when media playback is unavailable.
 try{
   ac=ac||new(window.AudioContext||window.webkitAudioContext)();
   if(ac.state!=='running')return;
   const buffer=await ac.decodeAudioData(titleAudio.slice(0));
   if(request!==playRequest||ac.state!=='running')return;
   titleLoop=ac.createBufferSource();
   titleLoop.buffer=buffer;
   titleLoop.loop=true;
   titleLoop.connect(ac.destination);
   titleLoop.start();
   waitingForGesture=false;
 }catch{if(request===playRequest)stopLoop()}
}
function quiet(){
 playRequest++;
 waitingForGesture=false;
 stopLoop();
 track.pause();
}
function startMusic(restart=false){
 if(!sound||film.hidden||document.hidden)return;
 stopLoop();
 waitingForGesture=false;
 const request=++playRequest;
 const source=onTitle?titleTrack:soundtracks[scene];
 if(track.src!==source){
   track.pause();
   track.loop=onTitle;
   track.src=source;
 }else if(restart)track.currentTime=0;
 else if(track.ended)return;
 track.play().catch(()=>{
   if(request!==playRequest)return;
   waitingForGesture=true;
   if(onTitle)void tryTitleLoop(request);
 });
}
function updateSpeaker(){
 const speaker=q('.dh-audio'),enabled=sound;
 speaker.setAttribute('aria-pressed',String(enabled));
 speaker.setAttribute('aria-label',enabled?'Выключить музыку':'Включить музыку');
 notes.setAttribute('d',enabled?'M16 9q3 3 0 6m3-9q6 6 0 12':'M16 10l5 5m0-5-5 5');
}
function filmUI(){
 const label=onTitle?(firstScene===5?'Что такое метод конвертов?':'Начать мультик'):lines[scene][3];
 play.hidden=!onTitle&&WELCOME_AUTO_SCENES.has(scene);
 play.setAttribute('aria-label',label);
 play.innerHTML='<svg aria-hidden="true" width="'+(onTitle?42:28)+'" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 20h27m-12-12 12 12-12 12"/></svg>';
 q('.dh-prev').hidden=onTitle||scene===firstScene;
 q('.dh-skipfilm').hidden=scene===lastScene;
 q('.dh-exitfilm').hidden=!readOnly;
 bars.forEach((v,i)=>v.style.setProperty('--part',!onTitle&&i<=scene?1:0));
 updateSpeaker();
}
function stopFilm(){
 cancelAnimationFrame(frame);quiet();
 onTitle=false;film.removeAttribute('data-intro');film.hidden=true;go(firstScene===5?2:0);
 q('.dh-sound').setAttribute('aria-pressed',String(sound));q('.dh-waves').setAttribute('d',sound?'M16 9q3 3 0 6m3-9q6 6 0 12':'M16 10l5 5m0-5-5 5');
}
const bars=lines.map(()=>q('.dh-stripe').appendChild(document.createElement('i')));
function showChapter(second){
 firstScene=second?5:0;
 lastScene=second?lines.length-1:4;
 film.setAttribute('aria-label',second?'Метод конвертов':'Мультик о зарплате');
 q('.dh-skipfilm').textContent=second?'К расходам ›':'Сразу к вопросам ›';
 bars.forEach((v,i)=>{v.hidden=i<firstScene||i>lastScene});
}
function playChapter(second){
 if(second)shownEnvelopes=true;
 story.hidden=true;pausePlanMusic();film.hidden=false;host.scrollTop=0;
 showChapter(second);
 if(!second){showFrame(firstScene);return}
 onTitle=true;scene=-1;drawFilm(firstScene);filmUI();startMusic(true);
}
function showFrame(ix){
 cancelAnimationFrame(frame);
 if(ix>lastScene){stopFilm();return}
 if(ix<firstScene)return;
 if(onTitle){onTitle=false;scene=-1;}
 drawFilm(ix);filmUI();startMusic(true);
 if(ix<5)return;
 const start=performance.now(),duration=lines[ix][2],auto=WELCOME_AUTO_SCENES.has(ix);
 function animate(t){
   const elapsed=Math.min(duration,Math.max(0,t-start));
   paintEnvelopeBeat(takes[ix],ix,reduced.matches?duration:elapsed);
   if(elapsed<duration&&(auto||!reduced.matches))frame=requestAnimationFrame(animate);
   else if(auto&&!film.hidden&&scene===ix)showFrame(ix+1);
 }
 animate(start);
}
function retryAudio(e){
 if(!waitingForGesture||e.target.closest('button'))return;
 startMusic();
}
for(const event of ['pointerdown','touchend','keydown'])film.addEventListener(event,retryAudio,{passive:true});
film.addEventListener('click',e=>{
 const action=e.target.closest('button')?.dataset.go;
 if(!action){
   retryAudio(e);
   return;
 }
 e.stopPropagation();
 if(action==='exitfilm'&&readOnly){dispose();return}
 if(action==='skipfilm'){stopFilm();return}
 if(action==='music'){
   sound=!sound;
   if(sound)startMusic(track.ended);else quiet();
   updateSpeaker();return;
 }
 if(action==='prevfilm')showFrame(scene-1);
 else if(action==='playfilm'&&!play.hidden)showFrame(onTitle?firstScene:scene+1);
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
   pausePlanMusic();
   if(!film.hidden)quiet();
 }else if(!film.hidden)startMusic();
 else syncPlanMusic();
},{signal:events.signal});
document.body.append(host);
app.inert=true;
showChapter(false);story.hidden=true;drawFilm(0);filmUI();
if(demoStep==='rollover'||demoStep===3){
 onTitle=false;film.hidden=true;showTour(onTour(),demoStep===3?'birthdays':'rollover');
}else if(demoStep===1){
 onTitle=false;film.removeAttribute('data-intro');film.hidden=true;startFirstPlan();
}else if(Number.isInteger(demoStep)&&demoStep>=0&&demoStep<=6){
 onTitle=false;film.removeAttribute('data-intro');film.hidden=true;go(demoStep);
}else startMusic();
}

// Soft music-box loop for the opening screen. Mix at a lower
// level in the samples themselves so the user's device volume stays intact.
function welcomeTitleSong(){
 const lead=[76,79,0,81,79,76,0,72, 74,77,0,79,77,74,0,0,
             72,76,0,79,81,79,0,76, 74,0,71,74,76,72,0,0];
 const chords=[[48,55,64],[45,52,60],[41,48,57],[43,50,59],
               [45,52,60],[41,48,57],[43,50,59],[48,55,64]];
 return welcomeAudio(32,(k,tone)=>{
   const [bass,fifth,third]=chords[Math.floor(k/4)];
   if(k%4===0)tone(bass,.69,.048);
   if(k%4===2){tone(fifth,.49,.024);tone(third,.49,.021,'sine',0,.045)}
   if(lead[k]){
     tone(lead[k],.52,.042);
     tone(lead[k]+12,.22,.009,'sine',0,.016);
   }
 },.3125);
}

// A slow, quiet variation on the title's music-box harmony, only for the plan form.
function welcomePlanSong(){
 const chords=[[48,55,64,67],[45,52,60,64],[41,48,57,64],[43,50,59,62],
               [48,55,64,67],[40,47,55,62],[41,48,57,60],[43,50,59,62]];
 const phrase=[76,0,79,0, 76,0,72,0, 74,0,72,0, 71,0,0,0,
               76,0,79,0, 74,0,71,0, 72,0,69,0, 71,0,0,0];
 return welcomeAudio(32,(k,tone)=>{
   const [root,fifth,third,upper]=chords[k>>2];
   if(k%4===0){tone(root,1.30,.025);tone(third,.98,.014,'sine',0,.085);}
   if(k%4===2){tone(fifth,1.27,.018);tone(upper,.86,.011,'sine',0,.065);}
   if(phrase[k]){tone(phrase[k],.70,.022);tone(phrase[k]+12,.35,.004,'sine',0,.025);}
 },60/76);
}

// An in-memory PCM track also works offline and needs no external requests.
function welcomeSong(ix=0){
 const duration=WELCOME_SCENES[ix][2]/1000;
 if(ix<5)return welcomeAudio(WELCOME_BEATS,(k,tone)=>welcomeBeat(ix*WELCOME_BEATS+k,tone),3/WELCOME_BEATS,duration-3);
 const offset=(WELCOME_STARTS[ix]-WELCOME_STARTS[5])/250;
 return welcomeAudio(duration*4,(k,tone)=>envelopeBeat(offset+k,tone),.25);
}
function envelopeBeat(k,tone){
 const roots=[48,45,41,43,48,45,41,43,48,45,41,43,43,48,48];
 const tune=[76,79,0,81,79,0,76,72, 76,0,72,76,69,72,0,0,
             77,81,0,79,76,0,72,69, 71,74,0,76,79,74,0,0];
 const n=tune[k%32];
 if(k%4===0)tone(roots[k>>3],.65,.115,'triangle');
 if(k%4===2)tone(roots[k>>3]+7,.43,.075);
 if(n&&k<116)tone(n,.39,.084);
 if([10,13,16,19].includes(k))tone(68,.08,.096,'triangle',-9);
 if([22,25,28,31,102].includes(k)){
   tone(88,.27,.12);tone(95,.25,.07,'sine',0,.055);
 }
 if(k>=43&&k<=47)tone(85-(k-43)*2,.1,.065,'triangle',-3);
 if(k===54){tone(54,.13,.16,'triangle',-7);tone(62,.12,.12,'triangle',-9,.11)}
 if([82,85,89].includes(k))tone(74,.25,.068,'sine',10);
 if(k===104||k===116)[72,76,79,84].forEach((note,i)=>tone(note,.59,.074,'sine',0,i*.09));
}
function welcomeAudio(beats,score,step,tailSeconds=0){
 const rate=24000;
 const samples=new Float32Array(Math.round(rate*(beats*step+tailSeconds)));
 for(let k=0;k<beats;k++){
   score(k,(note,length,volume,kind='sine',slide=0,delay=0)=>{
     const start=Math.round((k*step+delay)*rate);
     const hz=440*2**((note-69)/12);
     let phase=0;
     for(let i=0;i<length*rate&&start+i<samples.length;i++){
       const t=i/rate;
       phase+=hz/rate*(slide?2**(slide*Math.min(1,t/(.85*length))/12):1);
       const wave=kind==='triangle'?1-4*Math.abs(phase-Math.floor(phase+.5)):Math.sin(2*Math.PI*phase);
       const envelope=Math.min(1,t/.009)*(1-t/length)**2;
       samples[start+i]+=wave*volume*envelope;
     }
   });
 }
 // Avoid a click if the last note extends past the end of a scene.
 for(let i=0;i<rate*.025;i++)samples[samples.length-1-i]*=i/(rate*.025);
 const data=new ArrayBuffer(44+samples.length*2),view=new DataView(data);
 function tag(offset,text){for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i))}
 tag(0,'RIFF');view.setUint32(4,data.byteLength-8,true);tag(8,'WAVEfmt ');
 view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
 view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);
 view.setUint16(32,2,true);view.setUint16(34,16,true);
 tag(36,'data');view.setUint32(40,samples.length*2,true);
 for(let i=0;i<samples.length;i++)view.setInt16(44+2*i,Math.round(27500*Math.tanh(4*samples[i])),true);
 return data;
}
function welcomeBeat(k,tone){
 const part=Math.floor(k/WELCOME_BEATS),j=k%WELCOME_BEATS;
 const song=[
 [76,0,79,81,0,79,76,0,72,76,0,79,83,0,84,0],
 [72,0,72,0,76,77,79,0,81,0,79,76,74,0,72,0],
 [76,79,84,0,83,79,74,0,76,0,79,0,0,0,79,0],
 [67,72,76,0,79,0,76,79,81,0,84,0,79,0,84,0],
 [67,0,0,0,65,0,0,0,62,0,0,0,0,0,0,0]
 ];
 const bass=[48,52,53,55,53,57,50,55,48,55,48,55,53,55,48,48,48,46,43,0][Math.floor(k/4)];
 if(j%4===0&&bass)tone(bass,.36,.15,'triangle',-1);
 if(part!==4&&j%4===2){tone(bass+12,.18,.045,'triangle');tone(bass+19,.21,.046,'triangle')}
 if(song[part][j])tone(song[part][j],part===4?.62:.28,.09,part===4?'triangle':'sine',part===4?-6:0);
 if(k===1){tone(91,.36,.055);tone(96,.35,.045,'sine',0,.08)}
 if(k===16)tone(53,.5,.13,'triangle',18);
 if(k===43){tone(91,.06,.085,'triangle',-22);tone(84,.09,.07,'triangle',-25,.09)}
 if(k===48)tone(63,.31,.08,'sine',17);
 if(k===62){tone(76,.36,.08);tone(72,.36,.08)}
 if(k===76){tone(78,.17,.1,'sine',4);tone(82,.42,.09,'sine',-9,.13)}
}


const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const num = value => Number(String(value ?? '').replace(',', '.')) || 0;
const APP_BUILD='1.12.12';
const DEMO_QUERY=new URLSearchParams(location.search);
const DEMO_STEP_VALUE=DEMO_QUERY.get('demo');
const DEMO_STAGE=DEMO_STEP_VALUE!==null&&/^(intro|home|rollover|[0-6])$/.test(DEMO_STEP_VALUE)?DEMO_STEP_VALUE:null;
function loadState(){return DEMO_STAGE===null?loadPersistentState():Promise.resolve(null);}
let pendingStorageWrites=0;
async function saveState(value){
  if(deletingProfile)throw new Error('Profile cleared');
  if(storageConflictDraft)throw Object.assign(new Error('Сначала открой свежую версию.'),{code:'storage-conflict'});
  pendingStorageWrites++;
  try{return DEMO_STAGE===null?await savePersistentState(value):undefined;}
  finally{pendingStorageWrites--;}
}
function clearState(){return DEMO_STAGE===null?clearPersistentState():Promise.resolve();}
const RECEIPT_IMPORT_ENABLED=true;
const ICON_CENTER_VERSION=2;
function alphaBounds(img){
  const canvas=document.createElement('canvas');
  canvas.width=img.width;canvas.height=img.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0);
  const data=ctx.getImageData(0,0,img.width,img.height).data;
  let minX=img.width,minY=img.height,maxX=-1,maxY=-1;
  for(let y=0;y<img.height;y++)for(let x=0;x<img.width;x++){
    if(data[(y*img.width+x)*4+3]>12){
      if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
    }
  }
  return maxX>=0?{minX,minY,maxX,maxY}:null;
}
const loadImage = src => new Promise((resolve,reject)=>{
  const img=new Image();
  img.onload=()=>resolve(img);
  img.onerror=()=>reject(new Error('image'));
  img.src=src;
});
function centeredIconCanvas(img,maxSize=256){
  const bounds=alphaBounds(img);
  if(!bounds)return null;
  const squareLimit=Math.min(img.width,img.height);
  const cropSize=Math.min(Math.max(bounds.maxX-bounds.minX+1,bounds.maxY-bounds.minY+1)*1.16,squareLimit);
  const centerX=(bounds.minX+bounds.maxX+1)/2,centerY=(bounds.minY+bounds.maxY+1)/2;
  const sx=Math.max(0,Math.min(img.width-cropSize,centerX-cropSize/2));
  const sy=Math.max(0,Math.min(img.height-cropSize,centerY-cropSize/2));
  const scale=Math.min(1,maxSize/cropSize);
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(cropSize*scale));
  canvas.height=Math.max(1,Math.round(cropSize*scale));
  canvas.getContext('2d').drawImage(img,sx,sy,cropSize,cropSize,0,0,canvas.width,canvas.height);
  return canvas;
}
async function centeredIconDataUrl(src,maxSize=256){
  if(!String(src||'').startsWith('data:image/'))return src;
  try{
    const canvas=centeredIconCanvas(await loadImage(src),maxSize);
    return canvas?canvas.toDataURL('image/png'):src;
  }catch{return src;}
}
const imageToDataUrl = (file,maxSize=900,{cropSquare=false,zoom=1,offsetX=0,offsetY=0}={}) => new Promise((resolve,reject)=>{
  if(!file){resolve('');return;}
  const reader=new FileReader();
  reader.onerror=()=>reject(reader.error);
  reader.onload=()=>{
    const img=new Image();
    img.onerror=()=>reject(new Error('image'));
    img.onload=()=>{
      const transparentSource=file.type==='image/png'||file.type==='image/webp'||file.name?.toLowerCase().endsWith('.png');
      const bounds=cropSquare&&transparentSource?alphaBounds(img):null;
      const squareLimit=Math.min(img.width,img.height);
      const baseSize=bounds?Math.min(Math.max(bounds.maxX-bounds.minX+1,bounds.maxY-bounds.minY+1)*1.16,squareLimit):squareLimit;
      const zoomValue=cropSquare?Math.max(1,Math.min(4,num(zoom)||1)):1;
      const cropSize=baseSize/zoomValue;
      const scale=Math.min(1,maxSize/(cropSquare?cropSize:Math.max(img.width,img.height)));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round((cropSquare?cropSize:img.width)*scale));
      canvas.height=Math.max(1,Math.round((cropSquare?cropSize:img.height)*scale));
      const ctx=canvas.getContext('2d');
      if(cropSquare){
        const centerX=bounds?(bounds.minX+bounds.maxX+1)/2:img.width/2;
        const centerY=bounds?(bounds.minY+bounds.maxY+1)/2:img.height/2;
        const maxShiftX=Math.max(0,(img.width-cropSize)/2),maxShiftY=Math.max(0,(img.height-cropSize)/2);
        const sx=Math.max(0,Math.min(img.width-cropSize,centerX-cropSize/2+(num(offsetX)||0)/100*maxShiftX));
        const sy=Math.max(0,Math.min(img.height-cropSize,centerY-cropSize/2+(num(offsetY)||0)/100*maxShiftY));
        ctx.drawImage(img,sx,sy,cropSize,cropSize,0,0,canvas.width,canvas.height);
      }else ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const format=transparentSource?(file.type==='image/webp'?'image/webp':'image/png'):'image/jpeg';
      resolve(format==='image/png'?canvas.toDataURL(format):canvas.toDataURL(format,.82));
    };
    img.src=reader.result;
  };
  reader.readAsDataURL(file);
});
function cropOptions(values,name){
  return {cropSquare:true,zoom:num(values[`${name}Zoom`])||1,offsetX:num(values[`${name}X`])||0,offsetY:num(values[`${name}Y`])||0};
}
const todayISO = () => toISODate(new Date());
const dateLabel = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'}) : '';
const shortDate = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'}) : '';
const pluralDays = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'день' : [2,3,4].includes(n % 10) && ![12,13,14].includes(n % 100) ? 'дня' : 'дней'}`;

const PACK_NAV={"month": "./icons/universal/01-navigation/month.png", "settings": "./icons/universal/01-navigation/settings.png", "home": "./icons/universal/01-navigation/home.png", "savings": "./icons/universal/01-navigation/savings.png", "food": "./icons/universal/01-navigation/food.png", "payments": "./icons/universal/01-navigation/payments.png", "pet": "./icons/universal/01-navigation/pet.png", "purchases": "./icons/universal/01-navigation/purchases.png"};
const PACK_CATEGORIES={"pet": "./icons/universal/02-categories/04-pet.png", "hobby": "./icons/universal/02-categories/11-hobby.png", "unexpected": "./icons/universal/02-categories/12-unexpected.png", "beauty": "./icons/universal/02-categories/05-beauty.png", "home": "./icons/universal/02-categories/10-home.png", "health": "./icons/universal/02-categories/06-health.png", "leisure": "./icons/universal/02-categories/09-leisure.png", "everyday": "./icons/universal/02-categories/02-everyday.png", "sport": "./icons/universal/02-categories/03-sport.png", "clothing": "./icons/universal/02-categories/07-clothing.png", "gifts": "./icons/universal/02-categories/08-gifts.png", "food": "./icons/universal/02-categories/01-food.png"};
const PACK_ICONS={"home": "./icons/universal/01-navigation/home.png", "calendar": "./icons/universal/01-navigation/month.png", "piggy": "./icons/universal/01-navigation/savings.png", "paw": "./icons/universal/01-navigation/pet.png", "bag": "./icons/universal/01-navigation/purchases.png", "settings": "./icons/universal/01-navigation/settings.png", "money": "./icons/universal/01-navigation/payments.png", "utensils": "./icons/universal/01-navigation/food.png", "shield": "./icons/universal/03-safety/safety.png", "wallet": "./icons/universal/02-categories/02-everyday.png", "dumbbell": "./icons/universal/02-categories/03-sport.png", "sparkles": "./icons/universal/02-categories/05-beauty.png", "heart": "./icons/universal/02-categories/06-health.png", "shirt": "./icons/universal/02-categories/07-clothing.png", "gift": "./icons/universal/02-categories/08-gifts.png", "ticket": "./icons/universal/02-categories/09-leisure.png", "palette": "./icons/universal/02-categories/11-hobby.png"};
const iconPaths = {
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  sliders:'<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  swap:'<path d="M3 7h18l-4-4M21 17H3l4 4"/>',
  home:'<path d="M3 11.5 12 4l9 7.5v8a2 2 0 0 1-2 2h-5v-6h-4v6H5a2 2 0 0 1-2-2z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  piggy:'<path d="M19 10a7 7 0 0 0-13.7-2H3v4l2 1.5V17a3 3 0 0 0 3 3h1v2h3v-2h4v2h3v-3.2A6 6 0 0 0 19 10Z"/><path d="M16 8h.01M8 6c.8-1.2 2.1-2 3.7-2"/>',
  paw:'<circle cx="7.2" cy="8" r="2"/><circle cx="16.8" cy="8" r="2"/><circle cx="5" cy="13" r="1.8"/><circle cx="19" cy="13" r="1.8"/><path d="M12 11c-3 0-5.2 2.2-5.2 5 0 2.2 1.6 4 3.7 4 .7 0 1.1-.4 1.5-.4s.8.4 1.5.4c2.1 0 3.7-1.8 3.7-4 0-2.8-2.2-5-5.2-5Z"/>',
  bag:'<path d="M6 8h12l1 13H5L6 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.8 1.8 0 0 0 .4 2l.1.1-2.8 2.8-.1-.1a1.8 1.8 0 0 0-2-.4 1.8 1.8 0 0 0-1 1.6v.2h-4V21a1.8 1.8 0 0 0-1-1.6 1.8 1.8 0 0 0-2 .4l-.1.1-2.8-2.8.1-.1a1.8 1.8 0 0 0 .4-2A1.8 1.8 0 0 0 3 14H2.8v-4H3a1.8 1.8 0 0 0 1.6-1 1.8 1.8 0 0 0-.4-2l-.1-.1 2.8-2.8.1.1a1.8 1.8 0 0 0 2 .4A1.8 1.8 0 0 0 10 3V2.8h4V3a1.8 1.8 0 0 0 1 1.6 1.8 1.8 0 0 0 2-.4l.1-.1 2.8 2.8-.1.1a1.8 1.8 0 0 0-.4 2A1.8 1.8 0 0 0 21 10h.2v4H21a1.8 1.8 0 0 0-1.6 1Z"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  chevronLeft:'<path d="m15 18-6-6 6-6"/>', chevronRight:'<path d="m9 18 6-6-6-6"/>',
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
  wallet:'<path d="M4 6h14a2 2 0 0 1 2 2v11H4a2 2 0 0 1-2-2V6a3 3 0 0 1 3-3h12v3"/><path d="M16 12h4"/>',
  utensils:'<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M16 3v18M16 3c3 2 4 5 4 8h-4"/>',
  dumbbell:'<path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12"/>',
  sparkles:'<path d="m12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2ZM5 14l.8 2.2L8 17l-2.2.8L5 20l-.8-2.2L2 17l2.2-.8ZM19 14l.8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8Z"/>',
  heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/>',
  shirt:'<path d="m8 4-5 3 3 5 2-1v10h8V11l2 1 3-5-5-3a4 4 0 0 1-8 0Z"/>',
  gift:'<rect x="3" y="8" width="18" height="13" rx="1"/><path d="M12 8v13M3 12h18M7.5 8C5 8 4 6.8 4 5.5S5 3 6.5 3C9 3 12 8 12 8M16.5 8C19 8 20 6.8 20 5.5S19 3 17.5 3C15 3 12 8 12 8"/>',
  ticket:'<path d="M2 9a3 3 0 0 0 0 6v4h20v-4a3 3 0 0 0 0-6V5H2Z"/><path d="M13 5v2M13 11v2M13 17v2"/>',
  palette:'<path d="M12 3a9 9 0 0 0 0 18h1.5a1.5 1.5 0 0 0 0-3H12a2 2 0 0 1 0-4h4a5 5 0 0 0 5-5c0-3.3-4-6-9-6Z"/><circle cx="7.5" cy="9" r="1"/><circle cx="10.5" cy="6.5" r="1"/><circle cx="15" cy="7" r="1"/>',
  shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
  money:'<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 9H5v1M18 15h1v-1"/>',
  bookmark:'<path d="M6 3h12v18l-6-4-6 4V3Z"/>',
  arrowUp:'<path d="m18 15-6-6-6 6"/>', arrowDown:'<path d="m6 9 6 6 6-6"/>',
  download:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', upload:'<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  undo:'<path d="M3 7v6h6"/><path d="M5.5 17.5A8 8 0 1 0 5 8l-2 5"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'
};
function icon(name,size=22){if(PACK_ICONS[name])return `<img class="pack-icon" src="${PACK_ICONS[name]}" width="${size}" height="${size}" alt="" aria-hidden="true">`;return `<svg class="icon pixel-action" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]||iconPaths.wallet}</svg>`}
function petAvatar(){return `<button class="pet-avatar-button" data-edit-pet-avatar aria-label="Изменить аватар питомца"><img src="${esc(state.pet?.avatarImage||'./icons/universal/04-avatar/pet-avatar.png')}" alt="Питомец" loading="lazy"></button>`}
function migrateUniversalIcons(){
  if(state.settings.universalIconPackVersion===1)return false;
  state.settings.navIcons=state.settings.navIcons||{};
  for(const [id,image] of Object.entries(PACK_NAV))state.settings.navIcons[id]={...(state.settings.navIcons[id]||{}),image};
  for(const category of state.categories||[])if(PACK_CATEGORIES[category.id])category.iconImage=PACK_CATEGORIES[category.id];
  state.safety.iconImage=PACK_ICONS.shield;
  state.pet.avatarImage=state.pet.avatarImage||'./icons/universal/04-avatar/pet-avatar.png';
  state.settings.universalIconPackVersion=1;
  return true;
}
function standardizePetEnvelope(){
  if(state.settings.petEnvelopeStandardized)return false;
  // Existing balances, history and needs belong to the backup being restored.
  // Mark the migration complete without deleting or rebooking those amounts.
  state.settings.petEnvelopeStandardized=true;
  return true;
}

function normalizeState(){
  if(!state.settings.optionalEnvelopesIntroduced){
    for(const period of Object.values(state.periods)){
      const hasPayment=state.payments.some(item=>item.periodKey===period.key&&(num(item.planned)>0||num(item.paid)>0))||num(period.envelopeAllocations?.payment)>0;
      const hasReserve=num(period.mandatory.reservePlan)>0||num(period.mandatory.reserveAllocated)>0||num(period.envelopeAllocations?.reserve)>0;
      period.mandatory.sections=(period.mandatory.sections||[]).filter(id=>id==='payment'?hasPayment:id==='reserve'?hasReserve:false);
    }
    state.settings.optionalEnvelopesIntroduced=true;
  }
  if(!state.settings.plansSectionIntroduced){
    state.settings.hiddenAppSections=[...new Set([...(state.settings.hiddenAppSections||[]),'diary'])];
    state.settings.plansSectionIntroduced=true;
  }
  state.settings.navItems=Array.isArray(state.settings.navItems)?state.settings.navItems:['home','month','savings','pet','purchases'];
  for(const id of ['home'])if(!state.settings.navItems.includes(id))state.settings.navItems.unshift(id);
  state.settings.navItems=state.settings.navItems.filter((id,index,arr)=>navDefaults.some(item=>item.id===id)&&arr.indexOf(id)===index);
  state.settings.sectionLabels=state.settings.sectionLabels&&typeof state.settings.sectionLabels==='object'?state.settings.sectionLabels:{};
  for(const id of ['food','pet']){
    const category=state.categories?.find(c=>c.id===id), item=navDefaults.find(x=>x.id===id);
    if(category&&item&&category.name!==item.label&&!state.settings.sectionLabels[id])state.settings.sectionLabels[id]=category.name;
  }
  const foodCategory=state.categories?.find(c=>c.id==='food');
  if(foodCategory)foodCategory.visible=true;
  const activePeriod=ensurePeriod(state,periodKeyForDate(new Date(),state.settings));
  migrateLegacyAccount(state,activePeriod);
  const monthlyBalancesMigrated=migrateMonthlyBalances(state);
  state.account.transactions=Array.isArray(state.account.transactions)?state.account.transactions:[];
  let savingsPeriodsPinned=false;
  for(const transaction of state.savings){
    if(!transaction.periodKey){transaction.periodKey=savingsTransactionPeriodKey(state,transaction);savingsPeriodsPinned=true;}
  }
  Object.values(state.periods||{}).forEach(period=>{delete period.balanceNow;delete period.balanceSnapshot;});
  state.pet=state.pet||{transactions:[],needs:[]};
  if(!Number.isFinite(Number(state.pet.balanceByn)))state.pet.balanceByn=petBalanceByn(state);
  state.pet.avatarImage=state.pet.avatarImage||'';
  state.safety=state.safety&&typeof state.safety==='object'?state.safety:{};
  state.safety.amountUsd=num(state.safety.amountUsd);
  state.safety.goalUsd=num(state.safety.goalUsd);
  state.safety.icon=state.safety.icon||'shield';
  state.safety.iconImage=state.safety.iconImage||'';
  state.safety.transactions=Array.isArray(state.safety.transactions)?state.safety.transactions:[];
  state.gifts=state.gifts&&typeof state.gifts==='object'?state.gifts:{};
  state.gifts.balanceByn=num(state.gifts.balanceByn);
  state.gifts.transactions=Array.isArray(state.gifts.transactions)?state.gifts.transactions:[];
  state.gifts.plans=Array.isArray(state.gifts.plans)?state.gifts.plans:[];
  state.gifts.recipients=Array.isArray(state.gifts.recipients)&&state.gifts.recipients.length?state.gifts.recipients:['Близким','Семье','Другому'];
  const pinGifts=!state.settings.undatedGiftPeriod&&(state.gifts.plans.some(g=>!g.periodKey&&!g.completed)||state.gifts.transactions.some(t=>!t.periodKey&&!t.date));
  if(pinGifts)state.settings.undatedGiftPeriod=activePeriod.key;
  const giftsCategory=state.categories?.find(c=>c.id==='gifts');
  if(giftsCategory)giftsCategory.kind='gift';
  const iconsMigrated=migrateUniversalIcons();
  let manualFoodMigrated=false;
  for(const period of Object.values(state.periods)){
    if(period.foodManualWeeksVersion!==1){
      for(const week of period.foodWeeks)week.closed=!!week.manualClosed;
      period.foodManualWeeksVersion=1;
      if(period.key===periodKeyForDate(new Date(),state.settings)&&period.foodAllocated!=null)rebalanceFoodPlan(period);
      manualFoodMigrated=true;
    }
  }
  const petStandardized=standardizePetEnvelope();
  let resetPlansRepaired=false;
  for(const p of Object.values(state.periods)){
    const wasEmptyReset=p.carryoverConfirmed&&Array.isArray(p.selectedCategoryIds)&&p.selectedCategoryIds.length===0&&p.foodAllocated===0&&p.envelopeAllocations&&Object.values(p.envelopeAllocations).every(v=>num(v)===0)&&num(p.salary)===0&&num(p.extraIncome)===0&&num(p.mandatory.housingPlan)===0&&num(p.mandatory.housingSpent)===0&&num(p.mandatory.reservePlan)===0&&num(p.mandatory.reserveAllocated)===0&&Object.values(p.categoryBudgets).every(b=>num(b.plan)===0&&num(b.spent)===0)&&p.foodWeeks.every(w=>num(w.plan)===0&&num(w.spent)===0)&&!state.payments.some(item=>item.periodKey===p.key);
    if(wasEmptyReset&&!p.resetPlansRepaired){
      p.excludedPetNeedIds=[...new Set([...(p.excludedPetNeedIds||[]),...state.pet.needs.filter(item=>!item.periodKey).map(item=>item.id)])];
      p.excludedGiftPlanIds=[...new Set([...(p.excludedGiftPlanIds||[]),...state.gifts.plans.filter(item=>!item.periodKey).map(item=>item.id)])];
      p.resetPlansRepaired=true;resetPlansRepaired=true;
    }
  }
  return reconcileCheckpointBudgets()||pinGifts||monthlyBalancesMigrated||savingsPeriodsPinned||iconsMigrated||resetPlansRepaired||petStandardized||manualFoodMigrated;
}

async function centerStoredIconImages(){
  state.settings.iconCenterVersion=num(state.settings.iconCenterVersion);
  if(state.settings.iconCenterVersion>=ICON_CENTER_VERSION)return false;
  let changed=false;
  const updateImage=async(owner,key,maxSize=256)=>{
    if(!owner?.[key])return;
    const centered=await centeredIconDataUrl(owner[key],maxSize);
    if(centered&&centered!==owner[key]){owner[key]=centered;changed=true;}
  };
  for(const category of state.categories||[])await updateImage(category,'iconImage',256);
  const icons=navIconSettings();
  for(const item of Object.values(icons))await updateImage(item,'image',160);
  await updateImage(state.safety,'iconImage',256);
  state.settings.iconCenterVersion=ICON_CENTER_VERSION;
  return changed;
}

let state;
let activeScreen='home';
let selectedPeriodKey=periodKeyForDate(new Date(),5);
let foodPeriodKey=selectedPeriodKey;
let observedCurrentPeriodKey='';
let purchaseTab='required';
let saveQueue=Promise.resolve(),pendingCommits=0;
let storageConflictDraft=null;
const CONFLICT_DRAFT_KEY='delishki-conflict-draft-v1';
let committedState=null;
let undoState=null;
let undoing=false;

const cloneState = value => JSON.parse(JSON.stringify(value));

function currentPeriod(){const p=ensurePeriod(state,periodKeyForDate(new Date(),state.settings));syncPeriodAutoClosedWeeks(p);return p;}
function refreshCurrentPeriodSelection(){
  const key=periodKeyForDate(new Date(),state.settings);
  if(key===observedCurrentPeriodKey)return false;
  if(categoryLayer||$('#modalBackdrop')?.hidden===false)return false;
  const previous=observedCurrentPeriodKey;
  observedCurrentPeriodKey=key;
  if(!previous||selectedPeriodKey===previous)selectedPeriodKey=key;
  if(!previous||foodPeriodKey===previous)foodPeriodKey=key;
  ensurePeriod(state,key);
  return true;
}
async function refreshCurrentPeriod(){
  const changed=refreshCurrentPeriodSelection();
  if(syncAllAutoClosedWeeks())await commit(true,{undoable:false});else if(changed)renderAll();
  if(todayISO()!==gardenPetLastDay){
    gardenPetLastDay=todayISO();
    if(activeScreen==='dashboard')renderGardenShell();
    if(activeScreen==='home'&&state.settings.salaryMode==='manual')renderHome();
    if(activeScreen==='life'&&lifeSection==='activity')renderLifeActivity();
  }
  if(activeScreen==='home'&&lifeSection==='home')await maybeAskCarryover();
}

function selectedPeriod(){const p=ensurePeriod(state,selectedPeriodKey);syncPeriodAutoClosedWeeks(p);return p;}
// A price suffix belongs to the underlying record, not the compact category label.
function categoryCaption(category){
  const name=String(category?.name||'');
  const trimPrice=value=>value.replace(/\s+·\s*\$\s*\d+(?:[.,]\d+)?\s*$/u,'').trim();
  const short=trimPrice(name);
  if(!short||short===name)return name;
  return state.categories.some(other=>other.id!==category.id&&trimPrice(String(other.name||''))===short)?name:short;
}
function categoryById(id){return state.categories.find(c=>c.id===id);}
function periodSavingsDeposited(key){return roundMoney(state.savings.filter(t=>t.type==='deposit'&&savingsTransactionPeriodKey(state,t)===key).reduce((s,t)=>s+num(t.amountUsd),0));}
function syncPeriodAutoClosedWeeks(){return false;}
function syncAllAutoClosedWeeks(){return false;}
function setFoodWeekSpent(period,index,amount){
  const week=period.foodWeeks[index],value=parseMoney(amount);
  if(!week||!Number.isFinite(value)||value<0)throw new Error('Некорректная сумма недели');
  const difference=roundMoney(value-num(week.spent));
  if(!difference)return;
  week.spent=value;
  const transaction=recordAccountDelta(-difference,{type:'expense',date:week.start,periodKey:period.key,categoryId:'food',note:`Еда · неделя ${index+1}`});
  if(transaction)transaction.foodChanges=[{weekId:week.id,start:week.start,deltaSpent:difference}];
  rebalanceFoodPlan(period);
}
function categoryAvailable(period,category){const b=categoryBudget(period,category);return roundMoney(num(b.plan)-num(b.spent));}
function accountPeriodKey(date=todayISO()){return periodKeyForDate(new Date(`${date}T12:00:00`),state.settings);}
function recordAccountDelta(deltaByn,{type='adjustment',date=todayISO(),periodKey='',categoryId='',note='',linkedId=''}={}){
  return addAccountTransaction(state,{deltaByn,type,date,periodKey:periodKey||accountPeriodKey(date),categoryId,note,linkedId});
}
function periodOperationDate(period){
  return accountPeriodKey()===period.key?todayISO():toISODate(periodStart(period.key,state.settings));
}
function setCategorySpent(period,category,targetSpent){
  const target=Math.max(0,roundMoney(targetSpent)), current=num(categoryBudget(period,category).spent), difference=roundMoney(target-current);
  if(!difference)return null;
  const date=periodOperationDate(period);
  const foodBefore=category.kind==='food'?period.foodWeeks.map(week=>num(week.spent)):null;
  if(category.kind==='food'){
    if(difference>0){
      const index=currentWeekIndex(period.key,new Date(`${date}T12:00:00`),state.settings),week=period.foodWeeks[index]||period.foodWeeks[0];
      if(week)week.spent=roundMoney(num(week.spent)+difference);
    }else{
      let amountToRemove=-difference;
      for(let index=period.foodWeeks.length-1;index>=0&&amountToRemove>0;index--){
        const week=period.foodWeeks[index], removed=Math.min(num(week.spent),amountToRemove);
        week.spent=roundMoney(num(week.spent)-removed);amountToRemove=roundMoney(amountToRemove-removed);
      }
    }
  }else{
    period.categoryBudgets[category.id]=period.categoryBudgets[category.id]||{plan:0,spent:0};
    period.categoryBudgets[category.id].spent=target;
  }
  if(category.kind==='food')rebalanceFoodPlan(period);
  const transaction=recordAccountDelta(-difference,{type:'expense',date,periodKey:period.key,categoryId:category.id,note:`Корректировка расходов · ${category.name}`});
  if(transaction&&foodBefore)transaction.foodChanges=period.foodWeeks.map((week,index)=>({weekId:week.id,start:week.start,deltaSpent:roundMoney(num(week.spent)-foodBefore[index])})).filter(change=>change.deltaSpent!==0);
  return transaction;
}
function rollbackAccountCategory(transaction){
  const period=state.periods?.[accountTransactionPeriodKey(state,transaction)];
  if(!period||!transaction.categoryId)return true;
  const delta=num(transaction.deltaByn);
  const changes=[];
  const add=(target,key,amount)=>{if(target)changes.push({target,key,value:roundMoney(num(target[key])+amount)});};
  if(transaction.categoryId==='mandatory:housing')add(period.mandatory,'housingSpent',delta);
  else if(transaction.categoryId==='mandatory:reserve')add(period.mandatory,'reserveAllocated',delta);
  else if(transaction.categoryId==='mandatory:payment'){
    const paymentId=String(transaction.linkedId||'').startsWith('payment:')?transaction.linkedId.slice(8):'';
    const payment=paymentId?state.payments.find(item=>item.id===paymentId):periodPayment(state,period.key);
    add(payment,'paid',delta);
  }
  else if(categoryById(transaction.categoryId)?.kind==='food'){
    if(transaction.foodChanges){
      for(const change of transaction.foodChanges){
        const week=period.foodWeeks.find(w=>w.id===change.weekId)||period.foodWeeks.find(w=>change.start>=w.start&&change.start<=w.end)||period.foodWeeks[0];
        add(week,'spent',-num(change.deltaSpent));
      }
    }else{
      const index=currentWeekIndex(period.key,new Date(`${transaction.date}T12:00:00`),state.settings),week=period.foodWeeks[index]||period.foodWeeks[0];
      add(week,'spent',delta);
    }
  }else{
    period.categoryBudgets[transaction.categoryId]=period.categoryBudgets[transaction.categoryId]||{plan:0,spent:0};
    add(period.categoryBudgets[transaction.categoryId],'spent',delta);
  }
  // An older expense can have a later manual reduction that depends on it.
  // Silently clamping its inverse to zero would make history and totals disagree.
  if(changes.some(change=>change.value<0)){toast('Сначала удали более позднюю корректировку расходов этой категории или платежа.');return false;}
  if(changes.some(change=>change.key==='spent'&&Array.isArray(change.target.checkpoints)&&change.value<checkpointTotal(change.target.checkpoints,true))){toast('Оплата связана со списком трат. Сначала сними галочку у соответствующей траты в конверте.');return false;}
  for(const change of changes)change.target[change.key]=change.value;
  if(categoryById(transaction.categoryId)?.kind==='food')rebalanceFoodPlan(period);
  return true;
}
function deleteAccountOperation(id){
  const transaction=state.account.transactions.find(item=>item.id===id);
  if(!transaction)return false;
  const [owner,linkedId]=String(transaction.linkedId||'').split(':');
  if(transaction.checkpointId){
    const period=state.periods[accountTransactionPeriodKey(state,transaction)],budget=period?.categoryBudgets?.[transaction.categoryId];
    const row=budget?.checkpoints?.find(row=>row.id===transaction.checkpointId);
    const linked=state.account.transactions.filter(t=>t.checkpointId===transaction.checkpointId&&t.categoryId===transaction.categoryId&&accountTransactionPeriodKey(state,t)===period?.key);
    const paid=roundMoney(-linked.reduce((sum,t)=>sum+num(t.deltaByn),0));
    if(row&&roundMoney(row.paid?num(row.amount):0)!==paid){toast('Эта операция связана со старой оплатой. Измени её через список трат в конверте.');return false;}
    if(budget&&roundMoney(num(budget.spent)-paid)<0){toast('Сначала отмени более позднюю корректировку расходов.');return false;}
    if(budget)budget.spent=roundMoney(num(budget.spent)-paid);
    if(row){row.paid=false;row.bookedSpent=0;}
    for(const item of linked)deleteAccountTransaction(state,item.id);
    return true;
  }
  if(owner==='savings'&&!canRemoveSavings([linkedId]))return false;
  if(owner==='pet'){
    const item=state.pet.transactions.find(t=>t.id===linkedId);
    if(item?.type==='topup'&&num(item.amountByn)>petBalanceByn(state)){toast('Это пополнение уже потрачено. Сначала отмени связанные траты питомца.');return false;}
  }
  if(owner==='gifts'){
    const item=state.gifts.transactions.find(t=>t.id===linkedId);
    if(item?.type==='topup'&&num(item.amountByn)>giftBalanceByn()){toast('Это пополнение уже потрачено. Сначала отмени связанные траты подарков.');return false;}
  }
  if(owner==='safety'){
    const item=state.safety.transactions.find(tx=>tx.id===linkedId);
    if(item?.type==='topup'&&roundMoney(num(state.safety.amountUsd)-num(item.amountUsd))<0){toast('Сначала отмени более поздние траты или возвраты из подушки безопасности.');return false;}
  }
  if(!rollbackAccountCategory(transaction))return false;
  if(owner==='savings')state.savings=state.savings.filter(item=>item.id!==linkedId);
  if(owner==='pet'){
    const item=state.pet.transactions.find(tx=>tx.id===linkedId);
    if(item)state.pet.balanceByn=roundMoney(petBalanceByn(state)+(item.type==='topup'?-num(item.amountByn):num(item.amountByn)));
    state.pet.transactions=state.pet.transactions.filter(tx=>tx.id!==linkedId);
  }
  if(owner==='gifts')state.gifts.transactions=state.gifts.transactions.filter(item=>item.id!==linkedId);
  if(owner==='safety'){
    const item=state.safety.transactions.find(tx=>tx.id===linkedId);
    if(item)state.safety.amountUsd=Math.max(0,roundMoney(num(state.safety.amountUsd)+(item.type==='topup'?-num(item.amountUsd):num(item.amountUsd))));
    state.safety.transactions=state.safety.transactions.filter(tx=>tx.id!==linkedId);
  }
  if(owner==='income'){
    const period=state.periods?.[linkedId];
    if(period&&Number.isFinite(Number(transaction.previousSalary))){
      // Freeze the deltas of all legacy entries before removing any snapshot.
      // Otherwise a later deletion would derive its delta from an altered total.
      const entries=state.account.transactions.filter(t=>t.linkedId===transaction.linkedId&&t.previousSalary!=null);
      entries.forEach((entry,index)=>{
        const next=entries[index+1];
        entry.salaryDelta??=roundMoney(num(next?.previousSalary??period.salary)-num(entry.previousSalary));
        entry.extraIncomeDelta??=roundMoney(num(next?.previousExtraIncome??period.extraIncome)-num(entry.previousExtraIncome));
      });
      period.salary=roundMoney(num(period.salary)-transaction.salaryDelta);period.extraIncome=roundMoney(num(period.extraIncome)-transaction.extraIncomeDelta);
    }
  }
  if(owner==='purchase'){
    const purchase=state.purchases.find(item=>item.id===linkedId);
    if(purchase){purchase.completed=false;delete purchase.completedAt;delete purchase.paidFrom;}
  }
  deleteAccountTransaction(state,id);
  if(transaction.type==='carryover'){const period=state.periods[accountTransactionPeriodKey(state,transaction)];if(period)period.carryoverAmountByn=roundMoney(state.account.transactions.filter(t=>t.type==='carryover'&&accountTransactionPeriodKey(state,t)===period.key).reduce((sum,t)=>sum+num(t.deltaByn),0));}
  return true;
}
// The original expense stays in its own ledger. These rows are projections,
// never a second account debit. Old flags without dates do not invent history.
function isFirstPlanOpening(t){
  return t.type==='adjustment'&&(t.opening===true||(!t.linkedId&&t.note==='Остаток на день первого запуска'));
}
function monthOperations(period){
  const rows=state.account.transactions.filter(t=>!isFirstPlanOpening(t)&&accountTransactionPeriodKey(state,t)===period.key);
  for(const t of state.gifts.transactions){
    if(t.type!=='spend'||giftPeriod(state,t)!==period.key||rows.some(r=>t.accountTransactionId&&r.id===t.accountTransactionId||r.linkedId==='gifts:'+t.id))continue;
    rows.push({id:t.id,date:t.date,periodKey:period.key,deltaByn:-num(t.amountByn),note:t.note||'Подарки',gift:true});
  }
  for(const id of period.spentEnvelopeIds||[]){
    const date=period.envelopeClosedOn?.[id];
    if(!date)continue;
    const c=categoryById(id),kind=id==='mandatory:housing'?'housing':id==='mandatory:payment'?'payment':'';
    const e=kind?mandatoryBudget(state,period,kind):c?categoryEnvelope(state,period,c):null;
    if(!e?.extra)continue;
    const label=kind==='payment'?sectionLabel('payments'):kind?mandatoryLabel(kind):categoryCaption(c);
    rows.push({id,date,periodKey:period.key,deltaByn:-e.extra,note:label+' · Потрачено',closure:true});
  }
  return rows.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
function historyDeleteAttribute(t){
  if(t.closure)return 'data-undo-closure="'+esc(t.id)+'"';
  if(t.gift)return 'data-delete-gift-tx="'+esc(t.id)+'"';
  return 'data-delete-account-tx="'+esc(t.id)+'"';
}
function accountTransactionTitle(transaction){
  if(transaction.note)return transaction.note;
  return ({income:'Доход',expense:'Расход',transfer_out:'Перевод в конверт',transfer_in:'Возврат из конверта',adjustment:'Корректировка счета'}[transaction.type]||'Операция');
}
function visibleCategories(){return [...state.categories].filter(c=>c.visible).sort((a,b)=>a.order-b.order);}
function mandatorySections(period){
  return (period.mandatory.sections??['payment']).filter(id=>id==='payment');
}
function mandatoryCategoryIds(period){
  period.mandatory.categoryIds=Array.isArray(period.mandatory.categoryIds)?period.mandatory.categoryIds:['food'];
  if(!period.mandatory.categoryIds.includes('food'))period.mandatory.categoryIds.unshift('food');
  period.mandatory.categoryIds=period.mandatory.categoryIds.filter((id,index,arr)=>state.categories.some(c=>c.id===id)&&arr.indexOf(id)===index);
  return period.mandatory.categoryIds;
}
function mandatoryCategories(period){
  const ids=mandatoryCategoryIds(period);
  return ids.map(id=>categoryById(id)).filter(c=>c&&(c.visible||c.id==='food')).sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));
}
function optionalCategories(period){
  const ids=mandatoryCategoryIds(period);
  return visibleCategories().filter(c=>!ids.includes(c.id));
}
function totalOpenNeeds(){return envelopePlanItems(petViewPeriod(),'pet').filter(n=>!n.completed).reduce((s,n)=>s+num(n.costByn),0);}
function txSavingCurrency(t){return t.currency||'usd';}
function savingTxUsd(t){return txSavingCurrency(t)==='byn'?0:num(t.amountUsd);}
function savingTxByn(t){return txSavingCurrency(t)==='byn'?num(t.amountByn):0;}
function formatSavingsTotal(usd,byn){return num(byn)!==0?`${formatUsd(usd)} + ${formatByn(byn)}`:formatUsd(usd);}
function formatSavingTx(t){return txSavingCurrency(t)==='byn'?formatByn(savingTxByn(t)):formatUsd(savingTxUsd(t));}
function purchaseCostUsd(item){return num(item?.costUsd ?? item?.costByn);}
function safetyIconHtml(size=25){return state.safety.iconImage?`<span class="safe-icon-art"><img class="custom-category-icon" src="${esc(state.safety.iconImage)}" alt=""></span>`:icon(state.safety.icon||'shield',size);}
function safetyProgressText(){return num(state.safety.amountUsd)>=num(state.safety.goalUsd)?formatUsd(state.safety.amountUsd):`${formatUsd(state.safety.amountUsd)} / ${formatUsd(state.safety.goalUsd)}`;}
function giftBalanceByn(){return giftCredit(state);}
function giftPinnedRank(item){return (state.gifts.recipients||[]).indexOf(item.recipient)===0?0:(state.gifts.recipients||[]).indexOf(item.recipient)===1?1:2;}
const dashboardDefaults=['savings','payments','pet','purchases'];
const navDefaults=[
  {id:'home',icon:'home',label:'Главная'},
  {id:'month',icon:'calendar',label:'Месяц'},
  {id:'food',icon:'utensils',label:'Еда'},
  {id:'savings',icon:'piggy',label:'Накопления'},
  {id:'payments',icon:'money',label:'Платежи'},
  {id:'pet',icon:'paw',label:'Питомец'},
  {id:'purchases',icon:'bag',label:'Покупки'}
];
const settingsControlDefault={id:'settings',icon:'settings',label:'Настройки'};
function menuIconItem(id){
  return id==='settings'?settingsControlDefault:navDefaults.find(x=>x.id===id);
}
function sectionLabels(){
  state.settings.sectionLabels=state.settings.sectionLabels&&typeof state.settings.sectionLabels==='object'?state.settings.sectionLabels:{};
  return state.settings.sectionLabels;
}
function sectionLabel(id){
  const item=navDefaults.find(x=>x.id===id);
  return sectionLabels()[id]||item?.label||id;
}
function setSectionLabel(id,name){
  const item=navDefaults.find(x=>x.id===id), value=String(name||'').trim();
  if(!item||!value)return;
  if(value===item.label)delete sectionLabels()[id];else sectionLabels()[id]=value;
  const linkedCategory=state.categories?.find(c=>c.id===id&&['food','pet'].includes(c.kind));
  if(linkedCategory)linkedCategory.name=value;
}
function mandatoryLabels(){
  state.settings.mandatoryLabels=state.settings.mandatoryLabels&&typeof state.settings.mandatoryLabels==='object'?state.settings.mandatoryLabels:{};
  return state.settings.mandatoryLabels;
}
function mandatoryLabel(id){
  return mandatoryLabels()[id]||({housing:'Квартира'}[id]||id);
}
function setMandatoryLabel(id,name){
  const value=String(name||'').trim(), defaults={housing:'Квартира'};
  if(!value)return;
  if(value===defaults[id])delete mandatoryLabels()[id];else mandatoryLabels()[id]=value;
}
function dashboardCards(){
  state.settings.dashboardCards=Array.isArray(state.settings.dashboardCards)?state.settings.dashboardCards:[...dashboardDefaults];
  state.settings.dashboardCards=state.settings.dashboardCards.filter((id,index,arr)=>isDashboardCardAvailable(id)&&arr.indexOf(id)===index);
  return state.settings.dashboardCards;
}
function dashboardCategoryKey(id){return `cat:${id}`;}
function dashboardCategoryId(key){return String(key||'').startsWith('cat:')?String(key).slice(4):'';}
function isDashboardCardAvailable(id){
  if(dashboardDefaults.includes(id))return true;
  const categoryId=dashboardCategoryId(id);
  return !!categoryId&&!!state.categories?.some(c=>c.id===categoryId&&c.visible);
}
function navIconSettings(){
  state.settings.navIcons=state.settings.navIcons&&typeof state.settings.navIcons==='object'?state.settings.navIcons:{};
  return state.settings.navIcons;
}
function navItems(){
  state.settings.navItems=Array.isArray(state.settings.navItems)?state.settings.navItems:['home','month','savings','pet','purchases'];
  for(const id of ['home'])if(!state.settings.navItems.includes(id))state.settings.navItems.unshift(id);
  return state.settings.navItems.filter(id=>navDefaults.some(item=>item.id===id));
}
function showNavLabels(){
  if(typeof state.settings.navLabels!=='boolean')state.settings.navLabels=true;
  return state.settings.navLabels;
}
function appearanceSettings(){
  state.settings.appearance=state.settings.appearance&&typeof state.settings.appearance==='object'?state.settings.appearance:{};
  return state.settings.appearance;
}
function safeHex(value,fallback){return /^#[0-9a-f]{6}$/i.test(String(value||''))?value:fallback;}
const THEME_PRESETS = {
  lime:{label:'Лайм',description:'Как в референсе',accent:'#c5ec63',bg:'#f0f6e7',card:'#ffffff',ink:'#20251f',muted:'#66705f',dark:'#202820',onDark:'#f6faee',line:'#dfe6d5',soft:'#e5eddb',success:'#426221',red:'#b6323d',redSoft:'#fce7e9',warning:'#845314',warningSoft:'#fff0d5'},
  mint:{label:'Мята',description:'Свежая и спокойная',accent:'#9de3c3',bg:'#edf6f0',card:'#ffffff',ink:'#20312c',muted:'#5b7167',dark:'#1c3029',onDark:'#f1fbf6',line:'#d5e6dc',soft:'#deeee5',success:'#286348',red:'#af3544',redSoft:'#fce7ec',warning:'#80591c',warningSoft:'#fcf0d9'},
  lilac:{label:'Лаванда',description:'Мягкий фиолетовый',accent:'#d0b9f5',bg:'#f3eff9',card:'#ffffff',ink:'#2e273c',muted:'#71667f',dark:'#2c2438',onDark:'#faf5ff',line:'#e4dcec',soft:'#ebe2f4',success:'#4d6360',red:'#b02e4f',redSoft:'#fbe5ed',warning:'#80541b',warningSoft:'#fff0d9'},
  peach:{label:'Персик',description:'Тёплая палитра',accent:'#ffc69a',bg:'#fbf2e9',card:'#fffdf9',ink:'#382b23',muted:'#796959',dark:'#332a24',onDark:'#fff7ee',line:'#ebdfd3',soft:'#f4e6d8',success:'#526638',red:'#af3434',redSoft:'#fbe5e1',warning:'#805517',warningSoft:'#fff0cf'},
  sky:{label:'Небо',description:'Прохладный голубой',accent:'#b0d8ff',bg:'#edf3fa',card:'#ffffff',ink:'#243141',muted:'#60738a',dark:'#202d3d',onDark:'#f1f7ff',line:'#dce5ef',soft:'#e0ebf6',success:'#326953',red:'#b3324c',redSoft:'#fce5ed',warning:'#805618',warningSoft:'#fff0d7'},
  sand:{label:'Песок',description:'Сдержанная и нейтральная',accent:'#ded4b5',bg:'#f4f2eb',card:'#fffefa',ink:'#302f29',muted:'#706e61',dark:'#2d2e28',onDark:'#faf9f0',line:'#e3dfd2',soft:'#eae6da',success:'#526039',red:'#aa3740',redSoft:'#f8e6e5',warning:'#795821',warningSoft:'#f8edda'}
};
Object.assign(THEME_PRESETS,{
  sage:{...THEME_PRESETS.sand,label:'Тёплый шалфей',description:'Олива, сливки и тёплый зелёный',accent:'#c5d4a5',bg:'#f4f3e9',card:'#fffef8',ink:'#30392b',muted:'#66705d',dark:'#344232',line:'#dfe3d3',soft:'#e7ebdb',success:'#4f6738'},
  rose:{...THEME_PRESETS.peach,label:'Роза и олива',description:'Пудровый розовый с зеленью',accent:'#eab9c4',bg:'#faf0f1',card:'#fffafb',ink:'#3d3035',muted:'#78636b',dark:'#354336',line:'#ebdce0',soft:'#f1e1e6',success:'#4c643b'},
  stone:{...THEME_PRESETS.sand,label:'Серый кашемир',description:'Тёплый серый и фисташка',accent:'#c6d7ad',bg:'#f0efec',card:'#fcfbf8',ink:'#343733',muted:'#696e66',dark:'#353a36',line:'#dddfd8',soft:'#e5e8df',success:'#50633f'},
  butter:{...THEME_PRESETS.sand,label:'Матча и сливки',description:'Масляный жёлтый и матча',accent:'#f1dc97',bg:'#f7f5e9',card:'#fffef7',ink:'#37432e',muted:'#6b735d',dark:'#3d4c32',line:'#e2e5cf',soft:'#e9eedb',success:'#53672f'},
  cherry:{...THEME_PRESETS.peach,label:'Вишнёвое молоко',description:'Вишня, молочный и розовый',accent:'#f0b7c4',bg:'#fcf1ee',card:'#fffaf6',ink:'#492c35',muted:'#80656d',dark:'#592536',line:'#eedce0',soft:'#f4e0e6',success:'#596946'},
  plum:{...THEME_PRESETS.lilac,label:'Нефрит и слива',description:'Приглушённая зелень и слива',accent:'#b4d1bd',bg:'#eff4ef',card:'#fbfdf9',ink:'#39313d',muted:'#6c706b',dark:'#392b40',line:'#dce6dc',soft:'#e1ebe1',success:'#3d6551'},
  checkerRed:{...THEME_PRESETS.sand,label:'Шахматы · красный',description:'Чёрно-белый и вишнёвый',accent:'#b92d45',onAccent:'#ffffff',bg:'#f4f1ed',card:'#fffefa',ink:'#262422',muted:'#706964',dark:'#242322',onDark:'#fffaf5',line:'#e2dcd6',soft:'#eee7e0',success:'#47633e',checker:true},
  checkerPink:{...THEME_PRESETS.lilac,label:'Шахматы · розовый',description:'Чёрно-белый и bubblegum',accent:'#f2a8ce',bg:'#fbf1f7',card:'#fffafd',ink:'#302730',muted:'#796675',dark:'#29252b',onDark:'#fff7fc',line:'#eadce6',soft:'#f3e1ed',success:'#45644c',checker:true}
});
const APPROVED_THEME={label:'Светлый ежедневник',accent:'#eed9e1',bg:'#fffaf4',card:'#fffefb',ink:'#54404a',muted:'#7b6873',dark:'#845969',onDark:'#fffafb',line:'#e9dedc',soft:'#f9edf1',success:'#845969',red:'#975263',redSoft:'#f9e9ee',warning:'#845969',warningSoft:'#f9edf1'};
function selectedTheme(){return APPROVED_THEME;}
function applyAppearance(){
  if(!state?.settings)return;
  const a=appearanceSettings(),t=selectedTheme(),root=document.documentElement;
  const tokens={bg:t.bg,card:t.card,text:t.ink,heading:t.ink,muted:t.muted,subtle:t.muted,line:t.line,'line-strong':t.line,
    green:t.accent,'green-dark':t.success,'green-soft':t.soft,'green-tint':t.bg,blue:t.ink,'blue-soft':t.soft,'blue-line':t.line,
    lavender:t.soft,peach:t.soft,orange:t.warning,'orange-soft':t.warningSoft,'orange-line':t.warning,
    red:t.red,'red-soft':t.redSoft,'red-line':t.red,grey:t.muted,'grey-soft':t.soft,
    'icon-frame':t.soft,'icon-frame-line':t.line,dark:t.dark,'on-dark':t.onDark,'on-accent':t.onAccent||t.ink,'surface-soft':t.soft};
  Object.entries(tokens).forEach(([key,value])=>root.style.setProperty(`--${key}`,value));
  root.dataset.theme='receipt';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content','#19131f');
  document.querySelector('link[rel="icon"]')?.setAttribute('href',a.appIcon||'./icons/lifie-pig-32.png');
  document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href',a.appIcon||'./icons/lifie-pig-180.png');
}
function navItemIconHtml(item,size=21){
  const custom=navIconSettings()[item.id]||{};
  if(custom.image)return `<img class="custom-nav-icon" src="${esc(custom.image)}" alt="">`;
  return icon(custom.icon||item.icon,size);
}
const quickActionOptions=[
  {value:'expense',label:'Расход'},{value:'month',label:'Бюджет'},
  {value:'savings',label:'Отложить'},{value:'gifts',label:'Подарки'},
  {value:'payments',label:'Платежи'},{value:'pet',label:'Питомец'},
  {value:'purchases',label:'Покупки'},{value:'food',label:'Еда'}
];
function quickActionIds(){
  const defaults=['expense','month','savings','gifts'];
  return defaults.map((fallback,index)=>quickActionOptions.some(o=>o.value===state.settings.quickActions?.[index])?state.settings.quickActions[index]:fallback);
}
function freeAfterPlans(period){
  return liveFreeBalance(state,period);
}

function moneyActionTone(period){const free=freeAfterPlans(period);return free<0?'negative':free>0?'positive':'zero';}
function reconcileSpendable(period,target,options){
  return reconcileFreeBalance(state,period,target,options);
}
function renderQuickActions(){
  $('#homeQuickActions').innerHTML='';
  $('#editQuickActionsBtn').hidden=true;
  const button=$('#navExpenseBtn'),tone=moneyActionTone(currentPeriod());
  button.dataset.tone=tone;
  button.setAttribute('aria-label','Записать расход или отложить деньги. '+({positive:'Есть свободные деньги',zero:'Всё запланировано',negative:'По планам не хватает денег'}[tone]));
  button.innerHTML='<span class="nav-symbol" aria-hidden="true"><span class="money-minus"></span></span>'+(showNavLabels()?'<small>Деньги</small>':'');
}
function expensePickerModal(){
  const period=currentPeriod(),categories=orderedMonthCategories(period);
  openModal('Деньги',[],null);
  $('#modalBackdrop').classList.add('expense-picker-modal');
  const mandatory=[{id:'housing',name:mandatoryLabel('housing')}];
  if(mandatorySections(period).includes('payment'))mandatory.push({id:'payment',name:sectionLabel('payments')});
  $('#modalBody').innerHTML=`<button type="button" class="money-menu-button save-money-choice" data-picker-save><span>Отложить</span></button><h3 class="expense-picker-label">− Траты</h3><div class="expense-picker-list" role="group" aria-label="Категории трат">${mandatory.map(c=>`<button type="button" class="money-menu-button" data-picker-mandatory="${c.id}">${esc(c.name)}</button>`).join('')}${categories.map(c=>`<button type="button" class="money-menu-button" data-picker-category="${esc(c.id)}">${categoryIconHtml(c,22)}<span>${esc(categoryCaption(c))}</span></button>`).join('')}</div>`;
  $('#modalBody').onclick=e=>{
    if(e.target.closest('[data-picker-save]')){savingsModal('deposit');return;}
    const category=e.target.closest('[data-picker-category]');if(category){quickExpenseModal(category.dataset.pickerCategory);return;}
    const mandatory=e.target.closest('[data-picker-mandatory]');if(mandatory)mandatoryExpenseModal(mandatory.dataset.pickerMandatory);
  };
  $('#modalBody [data-picker-save]').focus();
}
function mandatoryExpenseModal(kind){
  if(!['housing','payment'].includes(kind))return;
  const period=currentPeriod(),name=kind==='payment'?sectionLabel('payments'):mandatoryLabel(kind);
  openModal('Трата · '+name,[{name:'amount',label:'Сумма, BYN',type:'money',whole:kind==='payment',min:0.01,required:true}],async values=>{
    const amount=kind==='payment'?wholePayment(values.amount):roundMoney(num(values.amount));if(amount<=0){toast('Введи сумму расхода');return;}
    let linkedId='';
    if(kind==='housing')period.mandatory.housingSpent=roundMoney(num(period.mandatory.housingSpent)+amount);
    else{let payment=state.payments.find(item=>item.periodKey===period.key&&num(item.paid)<num(item.planned))||state.payments.find(item=>item.periodKey===period.key);if(!payment){payment={id:uid(),periodKey:period.key,planned:0,paid:0};state.payments.push(payment);}payment.paid=roundMoney(num(payment.paid)+amount);linkedId='payment:'+payment.id;}
    recordAccountDelta(-amount,{type:'expense',date:todayISO(),periodKey:period.key,categoryId:'mandatory:'+kind,linkedId,note:name});
    await commit();closeModal();
  },{submitLabel:'Учесть расход'});
}
function quickActionsModal(){
  const ids=quickActionIds();
  openModal('Кружки на главной',ids.map((id,index)=>({name:'slot'+index,label:`Кружок ${index+1}`,type:'select',value:id,options:quickActionOptions})),async values=>{
    const selected=ids.map((_,index)=>values['slot'+index]);
    if(selected.some(id=>!quickActionOptions.some(o=>o.value===id)))return;
    if(new Set(selected).size!==selected.length){toast('Выбери разные действия для кружков');return;}
    state.settings.quickActions=selected;await commit();closeModal();
  });
}

function sharedSectionIconHtml(id,size=22){
  const linkedCategory=state.categories?.find(category=>category.id===id);
  if(linkedCategory)return categoryIconHtml(linkedCategory,size);
  const item=navDefaults.find(x=>x.id===id);
  return item?navItemIconHtml(item,size):icon(id,size);
}

async function commit(render=true,{undoable=true,petReaction=undoable,deferWelcome=false}={}){
  // A skipped first setup can be resumed until the first manual save.
  if(deferWelcome)state.settings.welcomeDeferred=true;
  else delete state.settings.welcomeDeferred;
  const snapshot=cloneState(state);
  pendingCommits++;
  const pending=saveQueue.then(async()=>{
    await saveState(snapshot);
    const previous=committedState;
    if(undoable&&previous)undoState=cloneState(previous);
    committedState=snapshot;
    if(render)renderAll();
    // Feedback is cosmetic and must never fail or retry a successful save.
    if(petReaction&&typeof document!=='undefined'){
      try{
        const cue=$('#petCue');
        if(cue?.replaceChildren){const scene=mascotSavedReaction(previous,snapshot,todayISO());if(scene)playGardenPet(scene);}
      }catch{}
    }
  });
  saveQueue=pending.catch(()=>{});
  try{await pending;}catch(error){
    if(error?.code==='storage-conflict'&&!storageConflictDraft)showStorageConflict(snapshot,error.message);
    else if(error?.code==='storage-conflict')showStorageConflict(snapshot);
    else toast('Не удалось сохранить изменения. Скачай резервную копию в настройках.');
    throw error;
  }finally{pendingCommits--;}
}
async function undoLastAction(){
  if(undoing)return;
  undoing=true;
  try{
    await saveQueue;
    if(!undoState){toast('Пока нечего отменять');return;}
    state=cloneState(undoState);
    normalizeState();
    const restoredKey=periodKeyForDate(new Date(),state.settings);
    if(restoredKey!==observedCurrentPeriodKey)selectedPeriodKey=foodPeriodKey=observedCurrentPeriodKey=restoredKey;
    ensurePeriod(state,restoredKey);
    await commit(true,{undoable:false});
    undoState=null;
    renderAll();toast('Последнее действие отменено');
  }finally{undoing=false;}
}
function toast(message){const el=$('#toast');el.textContent=message;el.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>{el.hidden=true},2600);}
function warnUnsavedConflict(event){
  if(storageConflictDraft){event.preventDefault();event.returnValue='';}
}
function showStorageConflict(snapshot,reason='Данные изменились в другом окне.'){
  storageConflictDraft=cloneState(snapshot);
  try{
    sessionStorage.setItem(CONFLICT_DRAFT_KEY,JSON.stringify(storageConflictDraft));
    window.removeEventListener('beforeunload',warnUnsavedConflict);
  }catch{if(typeof window!=='undefined')window.addEventListener('beforeunload',warnUnsavedConflict);}

  if(typeof document==='undefined'||typeof document.createElement!=='function')return;
  let dialog=$('#storageConflictDialog');
  if(!dialog){
    dialog=document.createElement('dialog');dialog.id='storageConflictDialog';
    dialog.style.cssText='max-width:min(90vw,360px);padding:20px;border-radius:20px;border:1px solid #55415e;background:#2c2334;color:#fff4fb;margin:auto';
    dialog.setAttribute('aria-labelledby','storageConflictTitle');
    dialog.innerHTML='<h2 id="storageConflictTitle">Данные изменились в другом окне</h2><p>Несохранённые изменения не перезаписали новые данные. Скачай их отдельным файлом перед открытием свежей версии.</p><div style="display:grid;gap:8px"><button type="button" class="primary-button" data-conflict-download>Скачать черновик</button><button type="button" class="secondary-button" data-conflict-reload>Открыть свежую версию</button></div><p style="font-size:13px">Черновик нужен для сравнения; он не заменяет свежую копию.</p>';
    dialog.dataset.downloaded='false';
    dialog.addEventListener('cancel',event=>event.preventDefault());
    dialog.querySelector('[data-conflict-download]').addEventListener('click',()=>{
      const payload=cloneState(storageConflictDraft),blob=new Blob([JSON.stringify({kind:'delishki-conflict-draft',exportedAt:new Date().toISOString(),payload},null,2)],{type:'application/json'});
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='delishki-unsaved-draft-'+todayISO()+'.json';a.click();URL.revokeObjectURL(url);
      dialog.dataset.downloaded='true';
    });
    dialog.querySelector('[data-conflict-reload]').addEventListener('click',()=>{
      // Keep local draft until user explicitly chooses to proceed. No merge or
      // replacing the newer profile is performed in this window.
      if(dialog.dataset.downloaded!=='true'&&!confirm('Открыть свежую версию без скачивания черновика?'))return;
      try{sessionStorage.removeItem(CONFLICT_DRAFT_KEY);}catch{}
      storageConflictDraft=null;
      window.removeEventListener('beforeunload',warnUnsavedConflict);
      location.reload();
    });
    document.body.append(dialog);
  }
  dialog.dataset.downloaded='false';
  dialog.querySelector('#storageConflictTitle').textContent=reason;
  if(!dialog.open)dialog.showModal();
}
function restoreStorageConflictDraft(){
  try{
    const draft=JSON.parse(sessionStorage.getItem(CONFLICT_DRAFT_KEY)||'null');
    if(draft)showStorageConflict(draft);
  }catch{}
}


let paymentViewPeriod='';
let gardenReturnScreen='dashboard';
function setScreen(id){
  personalController?.leave();
  document.querySelector('.order-done')?.click();
  if(id==='month')id='home';
  if(!['life','settings'].includes(id))lifeSection='home';
  activeScreen=id;
  if(id==='dashboard'&&$('#petCue'))$('#petCue').hidden=true;
  $$('.screen').forEach(el=>el.classList.toggle('active',el.id===id));
  $$('.bottom-nav button').forEach(el=>el.classList.toggle('active',el.dataset.nav===id));
  const overlay=['food','gifts','payments','settings'].includes(id);
  $('#settingsBtn').hidden=overlay;
  $('#settingsBtn').setAttribute('aria-label',activeScreen==='life'&&lifeSection==='activity'?'Настройки активности':'Настройки');
  $('#closeOverlayBtn').hidden=!overlay;
  const titles={home:sectionLabel('home'),month:sectionLabel('month'),savings:sectionLabel('savings'),pet:sectionLabel('pet'),purchases:sectionLabel('purchases'),food:sectionLabel('food'),gifts:'Подарки',payments:sectionLabel('payments'),settings:'Настройки'};
  $('#screenTitle').textContent=titles[id]||'';
  renderAll();
  window.scrollTo({top:0,behavior:'instant'});
}
function openOverlay(id){if(id==='settings')gardenReturnScreen=activeScreen;setScreen(id);}
function closeOverlay(){setScreen(activeScreen==='settings'?gardenReturnScreen:lifeSection==='home'?'home':'life');}

const GARDEN_COMPANION_ENABLED=false;
const GARDEN_SECTIONS=[{id:'dashboard',title:'Главная',icon:'home'},{id:'finance',title:'Финансы',icon:'wallet'},{id:'activity',title:'Активность',icon:'dumbbell'},{id:'personal',title:'Моё',icon:'bookmark'}];
const GARDEN_FINANCE_SCREENS=['home','food','savings','payments','purchases','pet','gifts'];
function gardenLineIcon(name,size=20){return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]||iconPaths.wallet}</svg>`;}
function gardenCompanionState(free,hasActivity=true){
 if(free<0)return {mood:'sleepy',tag:'Расходы выше бюджета',title:'Проверь остаток.',copy:'На запланированные расходы не хватает денег.',note:'Проверь обязательные платежи и уточни остаток.'};
 if(!hasActivity)return {mood:'happy',tag:'Бюджет ещё не настроен',title:'Настрой финансы.',copy:'Укажи доходы и обязательные платежи.',note:'После настройки появится свободный остаток.'};
 return {mood:'happy',tag:'Бюджет на месяц',title:'Свободный остаток.',copy:'Деньги на запланированные расходы учтены.',note:'Остаток обновляется после новых операций.'};
}
const GARDEN_PET_SCENES=Object.freeze({
 saving:{tag:'Звенит копилка!',copy:'Копилочка радуется новому пополнению.',effect:'●'},
 income:{tag:'День дохода',copy:'Копилочка достала купюры.',effect:'✦'},
 low:{tag:'Копилочке нужна забота',copy:'На все планы пока не хватает денег. Копилочка заглянула в копилку.',effect:'…'},
 gym:{tag:'Копилочка тоже в зале',copy:'Два подъёма гантелей. И ещё один!',effect:'✦'},
 goal:{tag:'Цель накоплений достигнута',copy:'Флажок в копилке и конфетти!',effect:'✦'},
 habit:{tag:'Плюс звёздочка',copy:'Копилочка отметила привычку в ежедневнике.',effect:'★'},
 task:{tag:'Дело сделано',copy:'Копилочка отметила дело стрелочкой в блокноте.',effect:'✓'},
 menu:{tag:'Меню готово',copy:'Копилочка надела фартук и пробует с ложки.',effect:'﹏'},
 rest:{tag:'Чайная пауза',copy:'Копилочка греет копытца о чашку чая.',effect:'﹏'}
});
let gardenPetReaction='',gardenPetReactionUntil=0,gardenPetReactionTimer,gardenPetCueTimer,gardenPetLastDay='',gardenPetPreviewScene='';
function gardenPetStatus(period,free){
 const day=todayISO();
 gardenPetLastDay=day;
 const scene=gardenPetPreviewScene||(Date.now()<gardenPetReactionUntil&&gardenPetReaction?gardenPetReaction:mascotDayScene(state,period,free,day));
 const base=gardenCompanionState(free,periodIncome(period)!==0||free!==0||periodSpentTotal(state,period)>0);
 const info=GARDEN_PET_SCENES[scene];
 return {note:base.note,scene,mood:scene==='low'?'sleepy':'happy',tag:info.tag,copy:info.copy};
}
function refreshGardenPetDay(){
 const root=$('#gardenHome'),hero=root?.querySelector?.('.fg-hero');
 if(!hero)return;
 const period=currentPeriod(),status=gardenPetStatus(period,freeAfterPlans(period));
 root.dataset.room=mascotRoomForDay(gardenPetLastDay);
 if(hero.dataset.petScene===status.scene)return;
 hero.dataset.petScene=status.scene;root.dataset.mood=status.mood;
 hero.querySelector('.fg-pig-art').dataset.pigPose=status.scene;
 hero.querySelector('.fg-scene-effect').textContent=GARDEN_PET_SCENES[status.scene].effect;
 hero.querySelector('[data-pet-state]').textContent=status.tag+' '+status.copy;
}
function playGardenPet(scene){
 if(!GARDEN_COMPANION_ENABLED)return;
 if(!Object.hasOwn(GARDEN_PET_SCENES,scene))return;
 gardenPetReaction=scene;gardenPetReactionUntil=Date.now()+9500;
 clearTimeout(gardenPetReactionTimer);
 gardenPetReactionTimer=setTimeout(()=>{gardenPetReaction='';if(activeScreen==='dashboard')refreshGardenPetDay();},9600);
 const cue=$('#petCue');
 clearTimeout(gardenPetCueTimer);
 if(activeScreen==='dashboard'){cue.hidden=true;refreshGardenPetDay();return;}
 const art=document.createElement('span'),message=document.createElement('span');
 art.className='fg-pig-art fg-pet-cue-art';art.dataset.pigPose=scene;art.setAttribute('aria-hidden','true');
 message.textContent=GARDEN_PET_SCENES[scene].tag;
 cue.replaceChildren(art,message);cue.dataset.petScene=scene;cue.hidden=false;
 gardenPetCueTimer=setTimeout(()=>{cue.hidden=true;},3950);
}

function gardenMainSection(){
 const screen=activeScreen==='settings'?gardenReturnScreen:activeScreen;
 return screen==='life'?(['personal','monthPlanner'].includes(lifeSection)?'personal':lifeSection):GARDEN_FINANCE_SCREENS.includes(screen)?'finance':'dashboard';
}
const boardItems={
  menu:['Меню','meal'],
  dashboard:['Главная','home'],finance:['Финансы','wallet'],activity:['Активность','dumbbell'],
  personal:['Моё','book'],pet:['Питомец','paw'],wishlist:['Вишлист','bag'],savings:['Накопления','coin'],history:['Операции','card']
};
const boardOptions={cards:['activity','wishlist','pet','savings','history'],menu:['activity','pet','personal','wishlist','savings','history','menu']};
const widgetViews={
  finance:['Обзор месяца','Только баланс'],activity:['Неделя','Список занятий'],
  wishlist:['Первое желание','Три желания'],pet:['В конверте','Бюджет месяца'],
  savings:['Общая сумма','За месяц'],history:['Последняя операция','Три операции']
};
const sportIcons={
  pulse:'Пульс',heartbeat:'Сердце с пульсом',heartline:'Контур сердца',rings:'Кольца активности',bolt:'Молния',flame:'Огонёк',
  shoe:'Кроссовок',dumbbell:'Гантель',flower:'Цветок',clover:'Клевер',moon:'Месяц',butterfly:'Бабочка'
};
const sportDays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
function boardState(){
  return state.life?.organizer??defaultOrganizer();
}
function validOrganizer(data){
  if(data==null)return true;
  if(data.views!=null&&(typeof data.views!=='object'||Array.isArray(data.views)||
    !Object.entries(data.views).every(([id,index])=>Object.hasOwn(widgetViews,id)&&Number.isInteger(index)&&index>=0&&index<widgetViews[id].length)))return false;
  const unique=list=>Array.isArray(list)&&new Set(list).size===list.length;
  if(!Object.entries(boardOptions).every(([key,allowed])=>unique(data[key])&&data[key].every(x=>allowed.includes(x)))||data.menu.length>3)return false;
  return Array.isArray(data.types)&&unique(data.types.map(t=>t?.id))&&data.types.every(t=>
    t&&typeof t.id==='string'&&!!t.id&&typeof t.title==='string'&&t.title.trim()&&typeof t.icon==='string'&&Object.hasOwn(sportIcons,t.icon)&&
    Number.isInteger(t.frequency)&&t.frequency>=1&&t.frequency<=7&&t.days&&typeof t.days==='object'&&!Array.isArray(t.days)&&
    Object.entries(t.days).every(([date,on])=>/^\d{4}-\d\d-\d\d$/.test(date)&&typeof on==='boolean'&&toISODate(new Date(date+'T12:00:00'))===date));
}
let boardBusy=false,sportOffset=0;
async function saveBoard(change){
  if(boardBusy)return false;
  const next=structuredClone(boardState());
  change(next);
  if(!validOrganizer(next))return false;
  boardBusy=true;
  const life=lifeData(),previous=life.organizer;
  life.organizer=next;
  try{await commit(true,{petReaction:false});return true;}
  catch{if(previous)life.organizer=previous;else delete life.organizer;renderAll();return false;}
  finally{boardBusy=false;}
}
function calendarVisible(board){
  return board.menu.includes('activity')||board.cards.includes('activity');
}
function toggleMenuTab(id){
  const menu=boardState().menu;
  if(!menu.includes(id)&&menu.length>=3){
    boardLayoutDialog(id);
    return;
  }
  return saveBoard(b=>{
    if(b.menu.includes(id))b.menu=b.menu.filter(item=>item!==id);
    else b.menu.push(id);
  });
}
function toggleCalendar(){
  return saveBoard(b=>{
    if(calendarVisible(b)){
      b.menu=b.menu.filter(id=>id!=='activity');
      b.cards=b.cards.filter(id=>id!=='activity');
    }else{
      if(b.menu.length<3)b.menu.push('activity');
      b.cards.push('activity');
    }
  });
}
function sportWeek(offset=0,now=new Date()){
  const start=new Date(now.getFullYear(),now.getMonth(),now.getDate()-(now.getDay()+6)%7+7*offset,12);
  return sportDays.map((_,j)=>{const d=new Date(start);d.setDate(d.getDate()+j);return toISODate(d);});
}
function sportRange(dates){
  const first=new Date(dates[0]+'T12:00:00'),last=new Date(dates[6]+'T12:00:00');
  const label=d=>d.toLocaleDateString('ru-RU',{month:'long',day:'numeric'});
  return (first.getMonth()===last.getMonth()?first.getDate():label(first))+'–'+label(last);
}
function upsertSport(board,id,values,dates){
  const old=board.types.find(t=>t.id===id);
  const title=values.title.trim();
  if(!title||board.types.some(t=>t.id!==id&&t.title.toLowerCase()===title.toLowerCase()))return false;
  const entry={id,title,icon:values.sportIcon,frequency:Number(values.frequency),days:{...old?.days}};
  dates.forEach((d,j)=>{
    if(values['day'+j])entry.days[d]??=false;
    else delete entry.days[d];
  });
  if(old)Object.assign(old,entry);else board.types.push(entry);
  return true;
}
function boardArt(key){
  if(key==='meal')return '<img class="db-art" src="./icons/universal/01-navigation/food.png" alt="">';
  const month={flower:3,clover:4,moon:11,butterfly:5}[key];
  if(month)return `<img class="db-art" src="./assets/months/${month}.png" alt="">`;
  return `<img class="db-art" src="./assets/board/${key}.png" alt="">`;
}
function boardButton(action,content,cls='',attrs=''){
  return `<button type="button" class="${cls}" data-board="${esc(action)}" ${attrs}>${content}</button>`;
}
function dbIcon(action,key,label){
  return boardButton(action,gardenLineIcon(key,19),'db-icon',`aria-label="${esc(label)}"`);
}
function sportSessions(d){
  return boardState().types.flatMap((t,i)=>Object.hasOwn(t.days,d)?[{t,i}]:[]);
}
function sportRibbon(dates){
  const today=todayISO();
  return `<div class="db-days">${dates.map((d,j)=>{
    const sessions=sportSessions(d),count=sessions.length;
    const attr=d===today?'aria-current="date"':'';
    const date=`<small>${sportDays[j]}</small><b>${Number(d.slice(-2))}</b>`;
    if(!count)return `<div class="db-day" ${attr}>${date}<i aria-hidden="true"></i></div>`;
    const {t,i}=sessions.find(({t})=>t.days[d])||sessions[0];
    const label=new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
    const content=date+boardArt(t.icon);
    if(count===1)return boardButton(`mark:${i}:${d}`,content,'db-day db-mark',
      `${attr} aria-pressed="${t.days[d]}" aria-label="${esc(t.title)}, ${label}"`);
    const status=sessions.every(({t})=>t.days[d])?'done':sessions.some(({t})=>t.days[d])?'partial':'open';
    return boardButton('sessions:'+d,content+`<span aria-hidden="true">${count}</span>`,'db-day db-mark',
      `${attr} data-status="${status}" aria-haspopup="dialog" aria-label="${label}, занятий: ${count}. ${esc(sessions.map(({t})=>t.title+(t.days[d]?' ✓':'')).join(', '))}"`);
  }).join('')}</div>`;
}
function sportDayDialog(date){
  const title=new Date(date+'T12:00:00').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
  const sessions=sportSessions(date);
  const draft=new Map(sessions.map(({t})=>[t.id,t.days[date]]));
  openModal(title[0].toUpperCase()+title.slice(1),[],async()=>{
    if(sessions.every(({t})=>draft.get(t.id)===t.days[date]))return closeModal();
    if(await saveBoard(b=>{
      for(const t of b.types)if(draft.has(t.id)&&Object.hasOwn(t.days,date))t.days[date]=draft.get(t.id);
    }))closeModal();
  },{submitLabel:'Готово'});
  const body=$('#modalBody');
  body.innerHTML=`<div class="db-editor db-daily">${sessions.map(({t},i)=>boardButton(
    'session:'+i,boardArt(t.icon)+`<span>${esc(t.title)}</span>`+gardenLineIcon('check',18),
    'db-mark db-type',`aria-pressed="${t.days[date]}"`
  )).join('')}</div>`;
  body.onclick=event=>{
    const button=event.target.closest('.db-daily [data-board]');
    if(!button)return;
    event.stopPropagation();
    const {t}=sessions[button.dataset.board.split(':')[1]];
    draft.set(t.id,!draft.get(t.id));
    button.setAttribute('aria-pressed',String(draft.get(t.id)));
  };
}
function boardTicket(id,title,detail){
  return `<button type="button" class="db-pass" data-garden-open="${id}"><span><small>${boardItems[id][0]}</small><strong>${esc(title)}</strong>${detail?`<span>${esc(detail)}</span>`:''}</span><span>${boardArt(boardItems[id][1])}</span></button>`;
}
function boardList(id,rows,empty){
  return `<button type="button" class="db-listcard" data-garden-open="${id}">
    <span class="db-listhead">${boardArt(boardItems[id][1])}<b>${boardItems[id][0]}</b>${gardenLineIcon('chevronRight',15)}</span>
    ${rows.length?rows.map(([name,value])=>`<span class="db-listrow"><span>${esc(name)}</span><b>${esc(value)}</b></span>`).join(''):`<small>${empty}</small>`}
  </button>`;
}
function sportList(dates){
  const entries=dates.flatMap((date,j)=>boardState().types.map((t,i)=>!Object.hasOwn(t.days,date)?'':boardButton(
    'mark:'+i+':'+date,boardArt(t.icon)+`<b>${esc(t.title)}</b><small>${sportDays[j]}, ${Number(date.slice(-2))}</small>`,
    'db-mark db-session',`aria-pressed="${t.days[date]}"`
  )).filter(Boolean));
  return entries.join('')||'<small class="db-quiet">На этой неделе свободно</small>';
}
function boardWidget(id,info,variant=boardState().views?.[id]||0){
  const period=currentPeriod();
  if(id==='finance'){
    const month=Number(period.key.slice(5,7));
    const loc=['январе','феврале','марте','апреле','мае','июне','июле','августе','сентябре','октябре','ноябре','декабре'][month-1];
    return `<button class="db-wallet ${variant?'db-compact':''}" type="button" data-garden-open="finance" aria-label="Финансы · ${MONTHS_RU[month-1]} · ${esc(info.free)}">
      <span><small>${info.rescueActive?'Свободно до выплаты':'Свободно в '+loc}</small><strong class="${info.freeNegative?'negative-number':''}">${esc(info.free)}</strong></span><img src="./assets/months/${month}.png" alt="">
    </button>
    ${info.firstPlanNote?`<small style="display:block;text-align:center;padding:6px 0">${esc(info.firstPlanNote)}</small>`:''}
    ${info.shortfall||''}<div class="db-pay"><button type="button" data-expense-picker>${gardenLineIcon('minus')}Расход</button><button type="button" data-diary-income>${gardenLineIcon('plus')}Доход</button></div>
    ${variant?'':`<div class="db-stats">${[[info.spent,'Потрачено'],[info.remaining,info.rescueActive?'Обязательные платежи':'Ещё по плану'],[info.income,'Доходы']].map(([value,label])=>`<div><b>${esc(value)}</b><small>${label}</small></div>`).join('')}</div>`}`;
  }
  if(id==='activity'){
    const dates=sportWeek();
    return `<section class="db-calendar"><button type="button" data-garden-open="activity"><b>Активность</b><span>${sportRange(dates)}</span>${gardenLineIcon('chevronRight',15)}</button>${variant?sportList(dates):sportRibbon(dates)}</section>`;
  }
  if(id==='wishlist'){
    const wishes=state.purchases.filter(p=>p.priority==='wish'&&!p.completed),wish=wishes[0];
    if(variant)return boardList(id,wishes.slice(0,3).map(w=>[w.name,formatUsd(purchaseCostUsd(w))]),'Здесь появятся первые три желания');
    return boardTicket(id,wish?.name||'Мои желания',wish?formatUsd(purchaseCostUsd(wish)):'');
  }
  if(id==='pet'){
    const category=categoryById('pet'),e=category&&envelopeSummary(period,category);
    if(variant)return boardList(id,e?[['Выделено',formatByn(e.allocated)],['Потрачено',formatByn(e.spent)],['Осталось',formatByn(e.remaining)]]:[],'Конверт пока пуст');
    return boardTicket(id,e?formatByn(e.remaining):'Питомец',e?'В конверте':'');
  }
  if(id==='savings'){
    if(!variant)return boardTicket(id,info.savings,'В копилке');
    const s=savingsMonthPlan(state,period.key),fmt=s.currency==='usd'?formatUsd:formatByn;
    return boardList(id,[['План на месяц',fmt(s.plan)],['Внесено',fmt(s.actual)]],'');
  }
  const entries=monthOperations(period);
  const label=t=>t.note||categoryById(t.categoryId)?.name||dateLabel(t.date)||'Операция';
  if(variant)return boardList(id,entries.slice(0,3).map(t=>[label(t),formatByn(t.deltaByn)]),'В этом месяце операций пока нет');
  return boardTicket(id,entries.length?label(entries[0]):'История операций',entries.length?formatByn(entries[0].deltaByn):'');
}
function diaryDashboardHtml(info){
  return `<div class="db-board">
    ${boardWidget('finance',info)}${paydayButton()}
    <div class="db-heading"><h2>Под рукой</h2>${boardButton('layout','Настроить '+gardenLineIcon('sliders',16))}</div>
    ${boardState().cards.map(id=>boardWidget(id,info)).join('')}
  </div>`;
}
function boardNav(){
  const tabs=['dashboard','finance',...boardState().menu];
  const screen=activeScreen==='settings'?gardenReturnScreen:activeScreen;
  const selected=screen==='purchases'&&purchaseTab==='wish'?'wishlist':screen==='home'&&$('.account-history-disclosure')?.open?'history':screen;
  const current=tabs.includes(selected)?selected:gardenMainSection();
  return tabs.map(key=>`<button type="button" data-garden-open="${key}" ${key===current?'aria-current="page"':''}>${boardArt(boardItems[key][1])}<small>${boardItems[key][0]}</small></button>`).join('');
}
function openGardenSection(section){
  if(section==='menu'){openMealPlanner();return;}
  if(section==='monthPlanner'){switchLife('monthPlanner');return;}
  if(section==='activity')sportOffset=0;
  if(['activity','personal'].includes(section)){switchLife(section);return;}
  if(section==='dashboard'){setScreen('dashboard');return;}
  if(!['finance','pet','savings','wishlist','history'].includes(section))return;
  selectedPeriodKey=currentPeriod().key;
  if(section==='wishlist'){purchaseTab='wish';setScreen('purchases');return;}
  if(section==='pet'||section==='savings'){setScreen(section);return;}
  const history=$('.account-history-disclosure');
  history.open=section==='history';
  setScreen('home');
  if(history.open)requestAnimationFrame(()=>history.scrollIntoView({block:'start'}));
  else void maybeAskCarryover();
}
function renderGardenShell(){
  document.body.classList.add('garden-interface');
  $('#primaryNav').innerHTML=boardNav();
  const finance=$('#financeSectionNav');finance.hidden=activeScreen==='pet'||!GARDEN_FINANCE_SCREENS.includes(activeScreen);
  if(finance.hidden)finance.innerHTML='';
  if(!finance.hidden)finance.innerHTML=[['home','Обзор'],['savings','Копилка'],['purchases','Покупки'],['payments','Платежи'],['pet',sectionLabel('pet')],['gifts','Подарки']].map(([id,title])=>`<button type="button" data-finance-screen="${id}" ${activeScreen===id?'aria-current="page"':''}>${esc(title)}</button>`).join('');
  const board=boardState(),showCalendar=calendarVisible(board);
  for(const id of ['pet','personal']){
    $('#'+id+'Switch').setAttribute('aria-checked',String(board.menu.includes(id)));
  }
  $('#calendarSwitch').setAttribute('aria-checked',String(showCalendar));
  $('#interfaceSoundSwitch')?.setAttribute('aria-checked',String(interfaceSoundEnabled()));
  $('#calendarSetup').hidden=!showCalendar;
  const directory=$('#settingsDirectory');
  if(directory)directory.hidden=board.menu.includes('personal');
  const date=$('#boardDate');
  if(date){date.hidden=activeScreen!=='dashboard';date.textContent=new Date().toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'long'});}
  const tab=finance.querySelector?.('[aria-current]');
  if(tab)finance.scrollLeft=Math.max(0,tab.offsetLeft-finance.offsetLeft+tab.offsetWidth-finance.clientWidth+6);
  if(activeScreen==='dashboard')$('#gardenHome').innerHTML=diaryDashboardHtml(diaryDashboardSummary());
}

let seasonalPigCleanup=null,seasonalPigMonth=0,seasonalPigSound=false,seasonalPigHintDismissed=false;
const seasonalPigHintKey='delishki-pig-rescue-hint-v1';
function hideSeasonalPigHint(){
 seasonalPigHintDismissed=true;
 if(DEMO_STAGE===null)try{localStorage.setItem(seasonalPigHintKey,'1')}catch{}
 const hint=$('#seasonalPigHint');if(hint)hint.hidden=true;
}
function renderSeasonalPigHint(){
 const hint=$('#seasonalPigHint');if(!hint)return;
 let learned=seasonalPigHintDismissed;
 if(DEMO_STAGE===null)try{learned=learned||localStorage.getItem(seasonalPigHintKey)==='1'}catch{}
 hint.hidden=activeScreen!=='home'||learned;
 const close=hint.querySelector?.('button');if(close)close.onclick=hideSeasonalPigHint;
}
const interfaceSoundKey='delishki-interface-sound-v1';
function interfaceSoundEnabled(){try{return localStorage.getItem(interfaceSoundKey)==='1';}catch{return false;}}
function setInterfaceSound(enabled){try{localStorage.setItem(interfaceSoundKey,enabled?'1':'0');}catch{} $('#interfaceSoundSwitch')?.setAttribute('aria-checked',String(enabled));}
let interfaceAudio=null;
const interfaceAnimations=new WeakMap();
function interfaceBounce(button){
 if(!button?.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||button.classList?.contains('seasonal-pig'))return;
 try{
  interfaceAnimations.get(button)?.cancel();
  const animation=button.animate([
   {scale:'0.92',offset:0},
   {scale:'1.045',offset:.43},
   {scale:'0.985',offset:.72},
   {scale:'1',offset:1}
  ],{duration:320,easing:'cubic-bezier(.22,.75,.3,1)'});
  interfaceAnimations.set(button,animation);
 }catch{}
}
function playInterfaceTap(button){
 if(!interfaceSoundEnabled())return;
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  interfaceAudio=interfaceAudio||new Audio();const ctx=interfaceAudio;ctx.resume?.().catch(()=>{});
  const t=ctx.currentTime;
  const key=button?.dataset?.rescueAct?.startsWith('key:'),close=button?.getAttribute?.('aria-label')?.toLowerCase().includes('закрыть');
  const tone=(frequency,end,dur,volume,delay=0,type='sine')=>{
   const start=t+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;
   o.frequency.setValueAtTime(frequency,start);o.frequency.exponentialRampToValueAtTime(end,start+dur);
   g.gain.setValueAtTime(.001,start);g.gain.exponentialRampToValueAtTime(volume,start+.007);g.gain.exponentialRampToValueAtTime(.001,start+dur);
   o.connect(g);g.connect(ctx.destination);o.start(start);o.stop(start+dur+.01);
  };
  if(key){tone(680,330,.065,.044);tone(1350,660,.037,.014,.006);}
  else if(close){tone(440,205,.105,.055);tone(760,360,.065,.018,.009);}
  else{tone(530,245,.13,.075);tone(920,540,.065,.026,.008);tone(660,970,.09,.028,.055);}
 }catch{}
}
function nextRescueDate(period){
 const today=todayISO(),saved=period.rescuePlan?.nextDate||period.firstPlan?.nextDate;
 if(saved&&saved>=today)return saved;
 if(state.settings.salaryMode==='manual')return '';
 const date=toISODate(periodStart(shiftPeriodKey(period.key,1),state.settings));return date>=today?date:'';
}
function openBudgetRescue(){
 if(document.getElementById('budgetRescue'))return;
 const period=currentPeriod(),key=period.key,forecast=financialMonthForecast(state,key);
 if(activeScreen==='home'&&selectedPeriodKey!==key){selectedPeriodKey=key;renderAll();}
 mountBudgetRescue({cashEstimate:rescueActualCash(state,period),dueEstimate:forecast.rescueActive?forecast.rescueDue:null,savingsByn:Math.max(0,savingsBalanceByn(state)),nextDate:nextRescueDate(period),onSave:async answers=>{
  const before=cloneState(state);
  try{applyBudgetRescue(state,key,answers);await commit(true,{petReaction:false,deferWelcome:!!state.settings.welcomeDeferred});toast('План обновлён');}
  catch(error){state=before;renderAll();throw error;}
 }});
}
async function stopBudgetRescue(){
 const period=currentPeriod();if(!period.rescuePlan)return;
 if(!confirm('Вернуться к обычному плану? Уточнённые остатки и история останутся.'))return;
 const before=cloneState(state);delete period.rescuePlan;
 try{await commit(true,{petReaction:false,deferWelcome:!!state.settings.welcomeDeferred});}
 catch(error){state=before;renderAll();throw error;}
}
function renderSeasonalPig(cover,month){
 if(!cover?.querySelector||!cover.insertAdjacentHTML)return;
 renderSeasonalPigHint();
 const existing=cover.querySelector('#seasonalPigBtn'),sound=interfaceSoundEnabled();
 if(activeScreen!=='home'){seasonalPigCleanup?.();seasonalPigCleanup=null;existing?.remove();seasonalPigMonth=0;return;}
 if(existing&&seasonalPigMonth===month&&seasonalPigSound===sound)return;
 seasonalPigCleanup?.();existing?.remove();cover.insertAdjacentHTML('beforeend',seasonalPigHtml(month));
 seasonalPigMonth=month;seasonalPigSound=sound;
 seasonalPigCleanup=bindSeasonalPig(cover.querySelector('#seasonalPigBtn'),()=>{hideSeasonalPigHint();openBudgetRescue();},{soundEnabled:sound});
}
function renderRescueSummary(period){
 const panel=$('#budgetRescueSummary'),home=$('#home');if(!panel?.classList||!home?.classList)return;
 const row=financialMonthForecast(state,period.key),active=!!row.rescueActive;
 home.classList.toggle('rescue-active',active);panel.hidden=!active;
 if(!active){panel.innerHTML='';return;}
 if($('#weekCard'))$('#weekCard').hidden=true;
 const date=period.rescuePlan.nextDate,when=date?'До '+dateLabel(date):'До следующей выплаты';
 panel.innerHTML=`<div class="rescue-summary-head"><b>План Б</b><span>${esc(when)}</span></div><strong>${row.spendable<0?'Не хватает '+formatByn(-row.spendable):formatByn(row.spendable)+' свободно'}</strong><small>Деньги сейчас ${formatByn(rescueActualCash(state,period))} · обязательные платежи ${formatByn(row.rescueDue)}</small><div class="rescue-summary-actions"><button type="button" data-rescue-edit>Уточнить план</button><button type="button" data-rescue-stop>Вернуться к обычному плану</button></div>`;
 panel.querySelector('[data-rescue-edit]').onclick=openBudgetRescue;
 panel.querySelector('[data-rescue-stop]').onclick=stopBudgetRescue;
}

function firstPlanNote(period){
 const date=period.firstPlan?.nextDate,amount=period.firstPlan?.nextAmountByn;
 const upcoming=!!date&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&date>=todayISO();
 const parts=[];
 if(upcoming)parts.push('Следующая выплата '+parseISODate(date).toLocaleDateString('ru-RU',{day:'numeric',month:'long'}));
 if((upcoming||!date)&&Number.isFinite(amount)&&amount>0)parts.push('Ожидается '+formatByn(amount)+' · не в балансе');
 return parts.join(' · ');
}
function diaryDashboardSummary(){
 const period=currentPeriod(),next=state.payments.filter(p=>p.periodKey>=period.key&&num(p.planned)>num(p.paid)).sort((a,b)=>a.periodKey.localeCompare(b.periodKey)||String(a.dueDate||'').localeCompare(String(b.dueDate||'')))[0];
 const spent=periodExpenses(state,period),forecast=financialMonthForecast(state,period.key);
 const usd=savingsBalanceUsd(state),byn=savingsBalanceByn(state);
 return {rescueActive:forecast.rescueActive,firstPlanNote:forecast.rescueActive?'План Б · '+(period.rescuePlan.nextDate?'до '+dateLabel(period.rescuePlan.nextDate):'до выплаты'):firstPlanNote(period),income:formatByn(forecast.received),free:formatByn(forecast.spendable),freeNegative:forecast.spendable<0,spent:formatByn(spent),remaining:formatByn(forecast.remaining),shortfall:forecast.rescueActive?'':shortfallHtml(forecast),periodTitle:periodTitle(period.key),date:new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long'}),savings:usd?`${formatByn(byn)} · ${formatUsd(usd)}`:formatByn(byn),next:next?{title:next.title||'Платёж',date:next.dueDate?dateLabel(next.dueDate):periodTitle(next.periodKey),amount:formatByn(paymentDue(next))}:null};
}
function diaryIncomeModal(){
 openModal('Новый доход',[{name:'amount',label:'Сумма, BYN',type:'money',min:0.01,required:true},{name:'date',label:'Дата',type:'date',required:true,value:todayISO()},{name:'note',label:'Комментарий'}],async v=>{
  if(!Number.isFinite(v.amount)||v.amount<=0||!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||Number.isNaN(Date.parse(v.date)))return;
  const before=cloneState(state),period=ensurePeriod(state,accountPeriodKey(v.date)),oldExtra=num(period.extraIncome);
  period.extraIncome=roundMoney(oldExtra+v.amount);
  const tx=recordAccountDelta(v.amount,{type:'income',date:v.date,periodKey:period.key,note:v.note?.trim()||'Доход',linkedId:`income:${period.key}`});
  if(tx)Object.assign(tx,{previousSalary:num(period.salary),previousExtraIncome:oldExtra,salaryDelta:0,extraIncomeDelta:v.amount,extraIncomeDate:v.date});
  try{await commit();closeModal();}catch(error){state=before;renderAll();throw error;}
 });
}

function gardenHeroHtml(status){
 return `<section class="fg-hero" data-pet-scene="${status.scene}" aria-label="Домик финансового питомца">
      <div class="fg-room">
        <div class="fg-window" aria-hidden="true"><span></span></div><div class="fg-light" aria-hidden="true"></div><div class="fg-wall-line" aria-hidden="true"></div>
        <div class="fg-pot" aria-hidden="true"><span></span><i></i><b></b></div><div class="fg-picture" aria-hidden="true">☼</div>
        <div class="fg-floor" aria-hidden="true"></div><div class="fg-rug" aria-hidden="true"></div><div class="fg-shadow" aria-hidden="true"></div>
        <div class="fg-spark fg-spark-one" aria-hidden="true">✦</div><div class="fg-spark fg-spark-two" aria-hidden="true">✧</div><div class="fg-spark fg-spark-three" aria-hidden="true">✦</div>
        <div class="fg-pig-position"><button type="button" class="fg-pig" data-garden-pig aria-label="Погладить Копилочку">
          <span class="fg-pig-motion"><span class="fg-pig-art" data-pig-pose="${status.scene}" aria-hidden="true"></span>
          <span class="fg-pig-glint" aria-hidden="true">✧</span></span>
          <span class="fg-scene-effect" aria-hidden="true">${GARDEN_PET_SCENES[status.scene].effect}</span>
          <span class="fg-tap-fx" aria-hidden="true"></span>
        </button></div>
        <span class="fg-pig-status" role="status" data-pig-reply></span>
      </div>
      <span class="fg-pet-sr" role="status" data-pet-state>${esc(status.tag)} ${esc(status.copy)}</span>
    </section>`;
}

const gardenPigTimers=new WeakMap();
// Each tuple gives the glyph, origin (%) within the pose, travel (px),
// and delay. The press layer is separate from the idle art and its loops.
const GARDEN_TAP_HEARTS=[
 ['heart','♥',26,48,-46,-46,0],['heart','♥',74,42,43,-35,55],['heart','♥',60,28,21,-40,110]
];
const GARDEN_TAP_EFFECTS={
 rest:GARDEN_TAP_HEARTS,
 gym:GARDEN_TAP_HEARTS,
 menu:GARDEN_TAP_HEARTS,
 saving:[GARDEN_TAP_HEARTS[0],['star','★',72,61,44,-49,55],GARDEN_TAP_HEARTS[2],['star','★',28,67,-36,-15,125]],
 income:[['dollar','$',34,60,-53,-13,0],['dollar','$',64,60,55,-38,30],
  ['dollar','$',49,60,-32,-69,50],['dollar','$',40,62,-60,-47,105],['dollar','$',57,65,56,1,118]],
 low:[['tear','',39,49,0,20,0],['tear','',56,47,1,19,125],
  ['tear','',39,49,-1,23,330],['tear','',56,47,1,23,445]],
 goal:[['confetti','',36,32,-50,37,0],['confetti','',78,30,44,52,28],['confetti','',44,22,-33,41,38],
  ['confetti','',65,24,46,16,75],['confetti','',46,33,-16,48,90],['confetti','',75,28,56,33,125],
  ['confetti','',49,22,18,53,145],['confetti','',32,34,-35,50,175],['confetti','',60,26,34,40,142]],
 habit:[['star','★',61,69,55,-45,15],['star','★',63,70,42,-10,75],
  ['star','★',42,68,-49,-38,80],['star','★',55,67,-29,-57,155]],
 task:[['formula','x² + y²',25,43,-43,-35,0],['formula','√x',75,39,42,-36,65],
  ['formula','πr²',57,22,12,-42,110],['formula','∑',23,60,-54,-16,140],
  ['formula','a + b = c',76,59,45,-8,160]]
};
function greetGardenPig(button){
 const home=button.closest('#gardenHome');
 const scene=button.closest('[data-pet-scene]')?.dataset.petScene||'rest';
 const reply=home?.querySelector('[data-pig-reply]');
 const layer=button.querySelector('.fg-tap-fx');
 if(!layer)return;
 const fragments=document.createDocumentFragment();
 const particles=Object.hasOwn(GARDEN_TAP_EFFECTS,scene)?GARDEN_TAP_EFFECTS[scene]:GARDEN_TAP_HEARTS;
 particles.forEach(([kind,glyph,x,y,dx,dy,delay],i)=>{
  const particle=document.createElement('span');
  particle.className='fg-tap-particle';
  particle.dataset.kind=kind;
  particle.textContent=glyph;
  for(const [name,value] of Object.entries({
   '--x':x+'%','--y':y+'%','--dx':dx+'px','--dy':dy+'px','--lag':delay+'ms',
   '--turn':(i%2?-1:1)*(kind==='confetti'?135:10)+'deg',
   '--size':(kind==='formula'?14+(i%3)*2:14+(i%3)*3)+'px'
  }))particle.style.setProperty(name,value);
  fragments.append(particle);
 });
 clearTimeout(gardenPigTimers.get(button));
 layer.replaceChildren(fragments);
 // For tears keep the sad pose still enough that the drops track the face.
 // The existing idle animation otherwise runs continuously under the tap effect.
 button.classList.toggle('fg-pig-cry',scene==='low');
 button.classList.remove('fg-pig-greet');
 if(scene==='income'){void button.offsetWidth;button.classList.add('fg-pig-greet');}
 gardenPigTimers.set(button,setTimeout(()=>{
  layer.replaceChildren();
  button.classList.remove('fg-pig-cry','fg-pig-greet');
  gardenPigTimers.delete(button);
 },1450));
 if(reply)reply.textContent=scene==='low'?'Копилочка рада, что ты рядом!':'Хрю! Копилочка рада тебя видеть.';
}

function statusClass(value){return value<0?'negative':value===0?'neutral':'positive';}
function budgetToneClass(plan,available){return available<0?'card-negative':num(plan)>0&&available<=num(plan)*0.2?'card-warning':'';}
function budgetValueClass(plan,available){return available<0?'negative-number':num(plan)>0&&available<=num(plan)*0.2?'warning-number':'';}
function periodSpentDigest(period){
  const rows=[];
  const add=(name,spent)=>{const value=roundMoney(num(spent));if(value>0)rows.push({name,spent:value});};
  add(mandatoryLabel('housing'),mandatoryEnvelope(period,'housing',num(period.mandatory.housingPlan),num(period.mandatory.housingSpent)).spent);
  add(sectionLabel('payments'),mandatoryEnvelope(period,'payment',periodPaymentPlan(state,period.key),periodPaymentsPaid(state,period.key)).spent);
  state.categories.forEach(category=>{
    add(categoryCaption(category),envelopeSummary(period,category).spent);
  });
  Object.entries(period.categoryBudgets).filter(([id])=>!categoryById(id)).forEach(([,budget])=>add(budget.archivedName||'Удаленная категория',num(budget.spent)+num(budget.archivedExtra)));
  rows.sort((a,b)=>b.spent-a.spent);
  const total=roundMoney(rows.reduce((sum,row)=>sum+row.spent,0));
  return rows.length?`Потрачено сейчас: ${formatByn(total)} · ${rows.map(row=>`${row.name} ${formatByn(row.spent)}`).join(' · ')}`:'Потрачено сейчас: 0 BYN · пока без расходов по категориям';
}
function renderHome(){
  const p=selectedPeriod(),isCurrent=p.key===currentPeriod().key;
  const foodCategory=state.categories.find(c=>c.kind==='food');
  const weekPlan=envelopeSummary(p,foodCategory).remaining;
  $('#dailyActions').hidden=!isCurrent;
  const salaryNote=$('#receiptSalaryNote'),manual=state.settings.salaryMode==='manual';
  salaryNote.hidden=!isCurrent||(manual&&!canStartSalaryMonth());
  if(manual)salaryNote.innerHTML=isCurrent?paydayButton():'';
  else salaryNote.textContent='До зарплаты — '+pluralDays(daysToNextSalary(new Date(),state.settings));
  $('#dailySummary').hidden=!isCurrent;
  $('#carryoverBtn').hidden=!(isCurrent&&state.settings.carryoverStartPeriod&&p.key>state.settings.carryoverStartPeriod&&!p.carryoverConfirmed);
  $('#weekPlan').textContent=formatByn(weekPlan);
  $('#weekCard span').textContent=`${sectionLabel('food')} · осталось на месяц`;
  $('#weekCard').classList.toggle('card-negative',weekPlan<0);
  renderHomeInfo(p);
  const digestText=periodSpentDigest(p), digestTrack=$('#spendDigest');
  digestTrack.innerHTML='<span></span>';
  digestTrack.querySelector('span').textContent=digestText;
  digestTrack.querySelector('span').dataset.repeat=digestText;
  $('#weekCard').hidden=activeScreen!=='home'||!isCurrent||!monthCategoryIds(p).includes(foodCategory.id);
}

function metric(label,value,fieldHtml=''){return `<div class="metric"><span>${label}</span>${fieldHtml||`<strong>${value}</strong>`}</div>`;}
function categoryColorStyle(color){
  const hex=safeHex(color,selectedTheme().soft);
  const rgb=[1,3,5].map(offset=>parseInt(hex.slice(offset,offset+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const luminance=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
  return `background:${hex};color:${luminance<.25?'var(--on-dark)':'var(--text)'}`;
}
function categoryIconHtml(category,size=22){return category.iconImage?`<img class="custom-category-icon" src="${category.iconImage}" alt="">`:icon(category.icon,size);}
const envelopePin = '<span class="envelope-pin" role="img" aria-label="Закреплено"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m15 3 6 6-3 1-4 5v3l-8-8h3l5-4zM9 15l-6 6"/></svg></span>';
function receiptNumbers(plan,spent,remaining){
  return [plan,spent,remaining].map(value=>`<span class="receipt-number ${value<0?'negative-number':''}">${num(value).toLocaleString('ru-RU',{maximumFractionDigits:2})}</span>`).join('');
}
function isEnvelopeFullySpent(period,id){return (period.spentEnvelopeIds||[]).includes(id);}
function setEnvelopeFullySpent(period,id,checked){
  const ids=period.spentEnvelopeIds||[];
  if(checked===ids.includes(id))return;
  period.spentEnvelopeIds=checked?[...ids,id]:ids.filter(value=>value!==id);
  if(checked)(period.envelopeClosedOn??={})[id]=periodOperationDate(period);
  else if(period.envelopeClosedOn)delete period.envelopeClosedOn[id];
}
function envelopeSpentToggle(period,id){
  if(categoryById(id)?.kind==='food')return '<span>Потрачено</span>';
  return `<label class="envelope-spent-toggle"><input type="checkbox" data-envelope-full-spent="${esc(id)}" data-envelope-period="${esc(period.key)}" ${isEnvelopeFullySpent(period,id)?'checked':''} aria-label="Вся сумма конверта потрачена"><span>Потрачено</span></label>`;
}
function displayedPeriodSpent(period){return periodExpenses(state,period);}
function envelopeView(e){
  const result={allocated:e.allocated,planned:e.planned,spent:e.spent,remaining:e.remaining};
  if(e.fullySpent)Object.assign(result,{fullySpent:true,actualSpent:e.actualSpent});
  return result;
}
function mandatoryEnvelope(period,kind){
  const view=envelopeView(mandatoryBudget(state,period,kind));
  if(kind==='payment'){
    for(const field of ['allocated','planned','spent'])view[field]=wholePayment(view[field]);
    if(view.remaining<0)view.remaining=-wholePayment(-view.remaining);
  }
  return view;
}
function shortfallHtml(row){
  const notes=[];
  if(row.paymentShortfall)notes.push('Не выделено на платежи '+formatByn(row.paymentShortfall));
  if(row.savingsShortfall)notes.push('До плана накоплений '+formatByn(row.savingsShortfall));
  if(row.goalShortfall)notes.push('До цели Копилочки '+formatByn(row.goalShortfall));
  return notes.length?`<small class="goal-gap">${notes.join(' · ')}</small>`:'';
}
function monthFreePath(data,currentKey,selectedKey){
  const first=selectedKey<currentKey?selectedKey:currentKey;
  const rows=financialForecast(data,selectedKey,first);
  const start=rows.findIndex(row=>row.key===first);
  const opening=selectedKey<currentKey?rows[start].carry:rows[start].spendable;
  const steps=rows.slice(start).map((row,i)=>({
    key:row.key,change:roundMoney(row.free-(i?rows[start+i-1].free:opening))
  }));
  const final=rows.at(-1).free;
  return {opening,final,change:roundMoney(final-opening),steps};
}

function freeTimelineHtml(period,currentKey){
  const {opening,final,change,steps}=monthFreePath(state,currentKey,period.key);
  const count=steps.length,past=period.key<currentKey;
  const amount=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2});
  const signed=n=>(n>0?'+':'')+amount(n);
  const month=MONTHS_RU[Number(period.key.slice(5))-1].toLowerCase();
  const plural={one:'месяц',few:'месяца',many:'месяцев'}[new Intl.PluralRules('ru').select(count)];
  const label=count===1?'за '+month:'за '+count+' '+plural;
  const note=shortfallHtml(financialMonthForecast(state,period.key));
  const summary=`<span class="point"><b class="${opening<0?'deficit':''}">${amount(opening)}</b>${past?'В начале':'Сейчас'}</span>
    <span class="increase"><b>${signed(change)}</b><i aria-hidden="true"></i><span>${label}${count>1?'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>':''}</span></span>
    <span class="point goal"><b class="${final<0?'deficit':''}">${amount(final)}</b>${past?'Итог':'Прогноз'}</span>`;
  if(count===1)return `<div class="free-line">${summary}</div>${note}`;
  const ticks=steps.map(({key,change})=>`<span class="month-tick" aria-label="${periodTitle(key)} ${signed(change)} BYN"><b>${signed(change)}</b>${MONTHS_RU[Number(key.slice(5))-1].slice(0,3).toLowerCase()}</span>`).join('');
  return `<details class="free-path"><summary class="free-line">${summary}</summary>
    <div class="step-scroll"><div class="month-steps" aria-label="Изменения по месяцам">${ticks}</div></div></details>${note}`;
}

function pinnedMandatory(period){
  return Array.isArray(period.mandatory.pins)?period.mandatory.pins:['housing'];
}

function changePin(ids,id,pinned){
  const remaining=ids.filter(item=>item!==id);
  return pinned?[...remaining,id]:remaining;
}

function openCategoryPins(){
  const period=selectedPeriod(), mandatory=[
    {id:'housing',name:mandatoryLabel('housing')},
    ...(mandatorySections(period).includes('payment')?[{id:'payment',name:sectionLabel('payments')}]:[])
  ];
  const categories=orderedMonthCategories(period);
  const fields=[
    ...mandatory.map(({id,name})=>({name:'mandatory:'+id,label:name,type:'checkbox',value:pinnedMandatory(period).includes(id)})),
    ...categories.map(c=>({name:'category:'+c.id,label:categoryCaption(c),type:'checkbox',value:period.pinnedCategoryIds.includes(c.id)}))
  ];
  openModal('Закрепление · '+periodTitle(period.key),fields,async values=>{
    for(const {id} of mandatory)period.mandatory.pins=changePin(pinnedMandatory(period),id,values['mandatory:'+id]);
    for(const {id} of categories)period.pinnedCategoryIds=changePin(period.pinnedCategoryIds,id,values['category:'+id]);
    await commit(true,{petReaction:false});closeModal();
  });
}

function categoryPin(id,name,pinned,mandatory=false){
  return `<button type="button" class="month-pin" ${mandatory?'data-pin-mandatory':'data-pin-category'}="${esc(id)}" aria-pressed="${pinned}" aria-label="${pinned?'Открепить':'Закрепить'} категорию «${esc(name)}»">${pinned?envelopePin:''}</button>`;
}

function monthRows(period,sections){
  const pins=pinnedMandatory(period);
  const fixed=[['housing',mandatoryLabel('housing'),period.mandatory.housingPlan,period.mandatory.housingSpent]];
  if(sections.includes('payment')){
    const plan=periodPaymentPlan(state,period.key);
    fixed.push(['payment',sectionLabel('payments'),roundMoney(plan),periodPaymentsPaid(state,period.key)]);
  }
  const categories=orderedMonthCategories(period);
  return [true,false].flatMap(pinned=>[
    ...fixed.filter(([id])=>pins.includes(id)===pinned).map(([id,name,plan,spent])=>renderMandatoryCard(name,num(plan),num(spent),id)),
    ...categories.filter(c=>period.pinnedCategoryIds.includes(c.id)===pinned).map(c=>renderCategorySummary(c,period))
  ]).join('');
}


function renderMandatoryCard(name,plan,spent,kind){
  const pin=categoryPin(kind,name,pinnedMandatory(selectedPeriod()).includes(kind),true);
  const action=kind==='payment'?'data-payment-card':`data-edit-mandatory="${kind}"`,e=mandatoryEnvelope(selectedPeriod(),kind,plan,spent);
  return `<article class="receipt-item"><div class="receipt-row">${pin}<button class="receipt-name text-button" ${action}><b class="${e.allocated>0&&e.remaining<=0?'paid-in-ink':''}">${esc(name)}</b></button><span class="receipt-number"><input class="receipt-allocation" data-mandatory-allocation="${kind}" ${moneyInputAttributes(0,kind==='payment')} value="${e.allocated||''}" placeholder="${plan||'0'}" aria-label="Отложено: ${esc(name)}">${allocationRecommendation(selectedPeriod(),'mandatory:'+kind,e.allocated)}</span><span class="receipt-number ${e.remaining<0?'negative-number':''}">${e.remaining.toLocaleString('ru-RU')}</span></div></article>`;
}
function renderUtilityEnvelope(period){
  const utility=period.passThroughs?.[0];
  return `<article class="utility-receipt-action"><label class="utility-envelope"><input type="checkbox" aria-label="Коммунальные оплачены" data-utility-paid="${period.key}" ${utility?.paid?'checked':''}><span class="receipt-name"><span class="${utility?.paid?'paid-in-ink':''}">Коммунальные</span></span></label></article>`;
}
function monthCategoryIds(period){
  const food=state.categories.find(c=>c.kind==='food');
  const defaultPins=!Array.isArray(period.pinnedCategoryIds);
  if(defaultPins)period.pinnedCategoryIds=food?[food.id]:[];
  if(!Array.isArray(period.selectedCategoryIds)){
    period.selectedCategoryIds=[...state.categories].sort((a,b)=>a.order-b.order).filter(c=>{const b=categoryEnvelope(state,period,c);return b.allocated>0||b.spent>0;}).map(c=>c.id);
  }
  if(defaultPins&&food&&!period.selectedCategoryIds.includes(food.id))period.selectedCategoryIds.unshift(food.id);
  period.selectedCategoryIds=period.selectedCategoryIds.filter((id,index,ids)=>categoryById(id)&&ids.indexOf(id)===index);
  if(categoryById('gifts')&&!period.selectedCategoryIds.includes('gifts')&&birthdayItems(state,period).length)
    return [...period.selectedCategoryIds,'gifts'];
  return period.selectedCategoryIds;
}
function categoryFinished(period,category){const e=envelopeSummary(period,category);return e.allocated>0&&e.remaining<=0;}
function orderedMonthCategories(period){return monthCategoryIds(period).map(categoryById).sort((a,b)=>Number((period.pinnedCategoryIds||[]).includes(b.id))-Number((period.pinnedCategoryIds||[]).includes(a.id)));}
function moveMonthCategory(period,id,targetId){
  const ids=monthCategoryIds(period),from=ids.indexOf(id),to=ids.indexOf(targetId);
  if(from<0||to<0||from===to||(period.pinnedCategoryIds||[]).includes(id)!==(period.pinnedCategoryIds||[]).includes(targetId))return false;
  ids.splice(from,1);ids.splice(to,0,id);period.selectedCategoryIds=ids;return true;
}
function categoryDragHandle(id){
  const pinned=(selectedPeriod().pinnedCategoryIds||[]).includes(id);
  return `<div class="row-edit-tools"><button type="button" class="text-button" data-pin-category="${esc(id)}">${pinned?'Открепить':'Закрепить'}</button><button type="button" class="text-button" data-rename-budget-category="${esc(id)}">Переименовать</button><button type="button" class="category-drag-handle" data-drag-category="${esc(id)}" aria-label="Перетащить категорию; стрелки вверх и вниз меняют порядок">⠿</button></div>`;
}
function recommendedAllocation(period,id){
  const counts=new Map();
  for(let offset=1;offset<=6;offset++){
    const previous=state.periods[shiftPeriodKey(period.key,-offset)];
    if(!previous)continue;
    let amount;
    if(id.startsWith('mandatory:')){
      const kind=id.slice(10);
      const fallback=kind==='housing'?previous.mandatory.housingPlan:periodPaymentPlan(state,previous.key);
      amount=previous.envelopeAllocations?.[kind]??fallback;
      if(kind==='payment')amount=wholePayment(amount);
    }else{
      const category=categoryById(id);
      amount=category?.kind==='food'?previous.foodAllocated??foodBudget(previous).plan:previous.categoryBudgets[id]?.plan;
    }
    amount=roundMoney(num(amount));
    if(amount>0)counts.set(amount,(counts.get(amount)||0)+1);
  }
  let recommended=0,frequency=1;
  for(const [amount,count] of counts)if(count>frequency){recommended=amount;frequency=count;}
  return recommended;
}
function allocationRecommendation(period,id,allocated){
  const amount=recommendedAllocation(period,id);
  if(!amount||roundMoney(allocated)===amount)return '';
  return `<button type="button" class="allocation-recommendation" data-recommend-allocation="${esc(id)}" data-recommend-period="${esc(period.key)}" aria-label="Рекомендуется распределить ${esc(formatByn(amount))}">Рекомендуется ${formatByn(amount)}</button>`;
}
async function deleteBudgetCategory(id){
  const category=categoryById(id);
  if(!category||['food','pet'].includes(category.kind))return false;
  if(!confirm(`Удалить «${category.name}» из списка категорий во всех месяцах? История расходов сохранится.`))return false;
  if(categoryLayer?.category?.id===id)dismissCategoryLayer();
  const closed=new Map();
  for(const p of Object.values(state.periods)){
    if(isEnvelopeFullySpent(p,id)||category.kind==='gift')closed.set(p.key,categoryEnvelope(state,p,category));
  }
  state.categories=state.categories.filter(c=>c.id!==id);
  for(const period of Object.values(state.periods)){
    const budget=period.categoryBudgets[id];
    const frozen=closed.get(period.key);
    if(budget){
      if(frozen){budget.archivedExtra=roundMoney(frozen.spent-num(budget.spent));budget.archivedDebitExtra=roundMoney((frozen.budgetSpent??frozen.spent)-num(budget.spent));}
      budget.plan=0;budget.archivedName=category.name;
    }
    for(const field of ['selectedCategoryIds','pinnedCategoryIds','spentEnvelopeIds'])if(Array.isArray(period[field]))period[field]=period[field].filter(value=>value!==id);
    if(period.mandatory?.categoryIds)period.mandatory.categoryIds=period.mandatory.categoryIds.filter(value=>value!==id);
  }
  await commit();
  return true;
}
function monthCategoryPicker(draft=null){
  const period=selectedPeriod(),selected=monthCategoryIds(period),sections=mandatorySections(period);
  const categories=state.categories.filter(c=>c.kind!=='food').sort((a,b)=>a.order-b.order);
  const fields=[{name:'pinned-payment',label:sectionLabel('payments'),type:'checkbox',value:draft?.['pinned-payment']??sections.includes('payment')}];
  fields.push(...categories.map(c=>{
    const recommendation=recommendedAllocation(period,c.id);
    return {name:c.id,label:categoryCaption(c),type:'checkbox',value:draft?.[c.id]??selected.includes(c.id),help:recommendation?`Рекомендуется ${formatByn(recommendation)}`:'',deleteCategoryId:['food','pet'].includes(c.kind)?'':c.id};
  }));
  openModal('Категории месяца',fields,async values=>{
    const showPayments=values['pinned-payment']??sections.includes('payment');
    period.mandatory.sections=sections.filter(id=>id!=='payment');
    if(showPayments)period.mandatory.sections.unshift('payment');
    const retained=selected.filter(id=>categoryById(id)?.kind==='food'||(values[id]??true));
    for(const category of categories){
      const included=values[category.id]??selected.includes(category.id);
      if(included&&!retained.includes(category.id))retained.push(category.id);
      if(!included&&selected.includes(category.id)){
        setEnvelopeAllocation(period,category,0);
        setEnvelopeFullySpent(period,category.id,false);
      }
    }
    period.selectedCategoryIds=retained;
    period.pinnedCategoryIds=(period.pinnedCategoryIds||[]).filter(id=>retained.includes(id));
    await commit();closeModal();
  });
}

const homeInfoOptions=[{value:'salary',label:'Дни до зарплаты'},{value:'free',label:'Можно потратить'},{value:'planned',label:'Запланированные траты'},{value:'spent',label:'Потрачено за месяц'}];
function renderHomeInfo(period){
  const mode=state.settings.homeInfo||'salary';
  const rows={
    salary:state.settings.salaryMode==='manual'?['Финансовый месяц',periodTitle(period.key),'Зарплата в разные дни']:['До зарплаты',pluralDays(daysToNextSalary(new Date(),state.settings)),`Новый период с ${state.settings.salaryDay}-го числа`],
    free:['Можно потратить',formatByn(freeAfterPlans(period)),'После запланированных расходов'],
    planned:['Запланированные траты',formatByn(remainingPlannedOutflows(state,period)),'Ещё предстоит потратить'],
    spent:['Потрачено за месяц',formatByn(displayedPeriodSpent(period)),'По всем категориям']
  };
  const [title,value,description]=rows[mode]||rows.salary;
  $('#homeInfoEditIcon').innerHTML=icon('edit',18);$('#homeInfoTitle').textContent=title;$('#daysToSalary').textContent=value;$('#salaryMeta').textContent=description;
}
function homeInfoModal(){
  openModal('Информация на главной',[{name:'mode',label:'Что показывать в карточке',type:'select',value:state.settings.homeInfo||'salary',options:homeInfoOptions}],async values=>{
    if(!homeInfoOptions.some(option=>option.value===values.mode))return;
    state.settings.homeInfo=values.mode;await commit();closeModal();
  });
}
// The shopping list is shared across months. Only items moved into a
// period become budget checkpoints. No transfer or payment is booked.
function petShoppingHtml(period,rows){
  const month=periodTitle(period.key),closed=isEnvelopeFullySpent(period,'pet');
  const items=state.pet.shoppingList||[];
  const move=(item,back)=>`<button type="button" class="pet-move" data-pet-${back?'return':'plan'}="${esc(item.id)}" aria-label="${back?'Вернуть в список покупок':'Добавить в план · '+month} · ${esc(item.title)}">${gardenLineIcon(back?'minus':'plus',19)}</button>`;
  const name=(item,planned)=>`<button type="button" class="pet-entry" ${planned?'data-check-edit':'data-pet-edit'}="${esc(item.id)}"><span>${esc(item.title)}</span><b>${item.amount?formatByn(item.amount):''}</b></button>`;
  return `<section class="pet-shopping" data-pet-period="${period.key}" data-checkpoints="pet">
    <div class="pet-shopping-head"><h3>Список покупок</h3><button type="button" data-pet-new>Добавить</button></div>
    ${items.map(item=>`<div class="pet-shopping-row">${name(item,false)}${move(item,false)}</div>`).join('')}
    ${rows.length?`<h3>План · ${month}</h3>${rows.map(item=>`<div class="pet-shopping-row">
      <label><input type="checkbox" data-check-paid="${esc(item.id)}" aria-label="Оплачено · ${esc(item.title)}" ${item.paid?'checked':''}></label>
      ${name(item,true)}${item.paid?'':move(item,true)}</div>`).join('')}`:
      items.length?`<small>Плюс добавит покупку в план · ${month}</small>`:''}
  </section>`;
}
function planPetItem(period,id,price){
  const item=state.pet.shoppingList?.find(x=>x.id===id);
  if(!item||isEnvelopeFullySpent(period,'pet'))return false;
  const amount=price??item.amount;
  if(!Number.isFinite(amount)||amount<=0)return false;
  const budget=period.categoryBudgets.pet??={plan:0,spent:0};
  if(budget.checkpoints?.some(x=>x.id===id))return false;
  changeCheckpoint(period,categoryById('pet'),null,{id,title:item.title,amount,paid:false});
  state.pet.shoppingList=state.pet.shoppingList.filter(x=>x.id!==id);
  const ids=monthCategoryIds(period);
  if(!ids.includes('pet'))period.selectedCategoryIds.push('pet');
  return true;
}
function returnPetItem(period,id){
  const row=period.categoryBudgets.pet?.checkpoints?.find(x=>x.id===id);
  if(!row||row.paid||isEnvelopeFullySpent(period,'pet'))return false;
  const list=state.pet.shoppingList??=[];
  list.push({id:list.some(x=>x.id===id)?uid():id,title:row.title,amount:num(row.amount)});
  changeCheckpoint(period,categoryById('pet'),row,null);
  return true;
}
async function savePetShopping(change){
  const before=cloneState(state);
  if(!change())return false;
  try{await commit();return true;}
  catch{state=before;renderAll();return false;}
}
function petShoppingEditor(item){
  openModal(item?'Изменить покупку':'В список покупок',[
    {name:'title',label:'Что купить',required:true,value:item?.title||''},
    {name:'amount',label:'Стоимость, BYN',type:'money',whole:true,min:1,allowEmpty:true,placeholder:'Необязательно',value:item?.amount??''}
  ],async values=>{
    const title=values.title.trim(),amount=values.amount??null;
    if(!title||amount!==null&&(!Number.isFinite(amount)||amount<=0))return;
    if(await savePetShopping(()=>{
      const list=state.pet.shoppingList??=[];
      if(!item)list.push({id:uid(),title,amount});
      else{
        const entry=list.find(x=>x.id===item.id);
        if(!entry)return false;
        Object.assign(entry,{title,amount});
      }
      return true;
    }))closeModal();
  },{extraAction:item?{label:'Удалить из списка',handler:async()=>{
    if(!confirm('Удалить покупку из списка?'))return;
    if(await savePetShopping(()=>{
      state.pet.shoppingList=state.pet.shoppingList.filter(x=>x.id!==item.id);
      return true;
    }))closeModal();
  }}:null});
}
async function handlePetShopping(button){
  const key=button.closest('[data-pet-period]').dataset.petPeriod;
  const period=state.periods[key];
  if(!period)return;
  if(button.hasAttribute('data-pet-new'))return petShoppingEditor();
  const {petEdit,petPlan,petReturn}=button.dataset;
  const item=state.pet.shoppingList?.find(x=>x.id===(petEdit??petPlan));
  if(petEdit)return item&&petShoppingEditor(item);
  if(isEnvelopeFullySpent(period,'pet'))return toast('Конверт закрыт отметкой «Потрачено»');
  if(petReturn)return savePetShopping(()=>returnPetItem(period,petReturn));
  if(!item)return;
  const add=price=>savePetShopping(()=>planPetItem(state.periods[key],item.id,price));
  if(item.amount)return add();
  openModal(item.title,[{name:'amount',label:'Стоимость, BYN',type:'money',whole:true,min:1,required:true}],
    async values=>{if(await add(values.amount))closeModal();},{submitLabel:'В план · '+periodTitle(key)});
}
function checkpointList(period,category){
  if(!['monthly','pet'].includes(category.kind))return '';
  const rows=period.categoryBudgets[category.id]?.checkpoints||[];
  if(category.kind==='pet')return petShoppingHtml(period,rows);
  const rowHtml=r=>`<div class="checkpoint-row"><input type="checkbox" aria-label="Оплачено: ${esc(r.title)}" data-check-paid="${esc(r.id)}" ${r.paid?'checked':''}><button type="button" class="text-button checkpoint-title" data-check-edit="${esc(r.id)}">${esc(r.title)}</button><label class="inline-money-input"><input class="number-field compact" data-check-amount="${esc(r.id)}" ${moneyInputAttributes(0.01)} value="${r.amount}" aria-label="Стоимость: ${esc(r.title)}"><span>BYN</span></label></div>`;
  if(category.id==='health'){
    const planned=rows.filter(r=>!r.paid),paid=rows.filter(r=>r.paid);
    const operations=state.account.transactions.filter(t=>t.categoryId===category.id&&!t.checkpointId&&accountTransactionPeriodKey(state,t)===period.key).slice().sort((a,b)=>b.date.localeCompare(a.date));
    const spent=num(categoryBudget(period,category).spent);
    const earlier=roundMoney(spent-checkpointTotal(paid)-operations.reduce((sum,t)=>sum-num(t.deltaByn),0));
    return `<section class="health-purchases" data-checkpoints="${esc(category.id)}"><h3>Запланированные покупки · ${formatByn(checkpointTotal(planned))}</h3>${planned.map(rowHtml).join('')||'<p class="empty-state">Покупок в планах пока нет</p>'}<button type="button" data-check-add class="text-button">+ Запланировать покупку</button><h3>Оплаченные расходы · ${formatByn(spent)}</h3>${paid.map(rowHtml).join('')}${operations.map(t=>`<div class="health-expense"><span>${esc(t.note||'Расход')}<small>${dateLabel(t.date)}</small></span><b>${t.deltaByn>0?'−':''}${formatByn(Math.abs(t.deltaByn))}</b></div>`).join('')}${earlier>0?`<div class="health-expense"><span>Ранее учтённые расходы</span><b>${formatByn(earlier)}</b></div>`:''}${!paid.length&&!operations.length&&earlier<=0?'<p class="empty-state">Оплаченных расходов пока нет</p>':''}</section>`;
  }
  return `<details class="checkpoint-list" data-checkpoints="${esc(category.id)}"><summary>Список трат${rows.length?'':' · добавить'}</summary>${rows.map(rowHtml).join('')}<button type="button" data-check-add class="text-button">+ Добавить трату</button></details>`;
}
let categoryLayer=null;
function showCategoryLayer(category,period){
  if(!category)return;
  showPeriodLayer(period,{category,panel:{food:'food',gift:'gifts'}[category.kind]});
}
function showPeriodLayer(period,{category,panel}){
  if(categoryLayer)return;
  const layer=$('#categoryLayer'),body=$('#categoryLayerBody');
  const payments=panel==='payments';
  if(payments)paymentViewPeriod=period.key;
  categoryLayer={category,previous:selectedPeriodKey,food:foodPeriodKey,focus:document.activeElement};
  selectedPeriodKey=period.key;foodPeriodKey=period.key;
  $('#categoryLayerTitle').textContent=payments?sectionLabel('payments'):categoryCaption(category);
  layer.hidden=false;document.body.classList.add('category-layer-open');$('#app').inert=true;
  if(panel){const node=$('#'+panel),marker=document.createComment('category');node.before(marker);categoryLayer.marker=marker;categoryLayer.node=node;body.append(node);if(panel==='food')renderFood();}
  if(payments)renderPayments();
  if(panel==='gifts')renderGifts();
  renderCategoryLayer();
  $('#categoryLayerClose').focus({preventScroll:true});
}
function renderPaymentEnvelopeCard(period){
  const planned=periodPaymentPlan(state,period.key);
  const e=mandatoryEnvelope(period,'payment',planned,periodPaymentsPaid(state,period.key));
  return `<article class="category-card payment-envelope-card ${e.fullySpent?'spent-all-card':''}"><div class="category-budget-fields"><div class="category-budget-field"><span>Потратить в этом месяце</span><label class="inline-money-input"><input class="number-field compact" data-mandatory-allocation="payment" ${moneyInputAttributes(0,true)} value="${e.allocated||''}" placeholder="${e.planned||'0'}" aria-label="Потратить в этом месяце"><span>BYN</span></label>${allocationRecommendation(period,'mandatory:payment',e.allocated)}</div></div><div class="category-remaining"><span>Осталось</span><strong class="${e.remaining<0?'negative-number':''}">${formatByn(e.remaining)}</strong></div><div class="category-remaining">${envelopeSpentToggle(period,'mandatory:payment')}<strong>${formatByn(e.spent)}</strong></div></article>`;
}
function renderCategoryLayer(){
  if(!categoryLayer)return;
  const payments=categoryLayer.node?.id==='payments';
  const body=$('#categoryLayerBody'),category=categoryLayer.category;
  if(!payments&&!category)return;
  $('#categoryLayerTitle').textContent=payments?sectionLabel('payments'):categoryCaption(category);
  let fields=body.querySelector('[data-layer-fields]');
  if(['food','gift'].includes(category?.kind)){if(fields)fields.remove();return;}
  if(!fields){fields=document.createElement('div');fields.dataset.layerFields='';body.prepend(fields);}
  fields.innerHTML=payments?renderPaymentEnvelopeCard(selectedPeriod()):renderCategoryCard(category,selectedPeriod());
  const details=fields.querySelector('details');if(details)details.open=true;
}
function dismissCategoryLayer(){
  if(!categoryLayer)return;
  const {previous,food,node,marker,focus}=categoryLayer;categoryLayer=null;
  if(node)marker.replaceWith(node);
  $('#categoryLayerBody').replaceChildren();$('#categoryLayer').hidden=true;$('#app').inert=false;
  document.body.classList.remove('category-layer-open');selectedPeriodKey=previous;foodPeriodKey=food;
  if(node?.id==='payments'){paymentViewPeriod='';renderPayments();}else renderMonth();
  if(focus?.isConnected)focus.focus({preventScroll:true});
}
function bindCategoryLayer(){
  bindCheckpoints($('#categoryLayerBody'));
  $('#categoryLayerClose').onclick=dismissCategoryLayer;
  $('#categoryLayer').onclick=e=>{if(e.target===e.currentTarget)dismissCategoryLayer();};
  $('#categoryLayer').addEventListener('keydown',e=>{if(e.key==='Escape'&&categoryLayer&&$('#modalBackdrop').hidden){e.preventDefault();dismissCategoryLayer();}});
}
function checkpointTotal(rows,paidOnly=false){
  return roundMoney(rows.reduce((sum,row)=>sum+(!paidOnly||row.paid?num(row.amount):0),0));
}
function reconcileCheckpointBudgets(){
  let changed=false;
  for(const p of Object.values(state.periods)){
    if(p.foodAllocated==null){p.foodAllocated=foodBudget(p).plan;changed=true;}
    if(!p.envelopeAllocations){p.envelopeAllocations={housing:num(p.mandatory.housingPlan)};changed=true;}
  }
  return changed;
}
function envelopePlanItems(period,kind){
  if(kind==='gift')return giftItems(state,period);
  const pet=kind==='pet',items=state.pet.needs;
  const excluded=period[pet?'excludedPetNeedIds':'excludedGiftPlanIds']||[];
  return items.filter(item=>!excluded.includes(item.id)&&(!item.periodKey||item.periodKey===period.key));
}
function resetEnvelopePlans(period){
  for(const [kind,field] of [['pet','excludedPetNeedIds'],['gift','excludedGiftPlanIds']]){
    period[field]=[...new Set([...(period[field]||[]),...envelopePlanItems(period,kind).map(item=>item.id)])];
  }
}
function petViewPeriod(){return categoryLayer?.category?.kind==='pet'?selectedPeriod():currentPeriod();}
function envelopeSummary(period,category){
  return envelopeView(categoryEnvelope(state,period,category));
}
function setEnvelopeAllocation(period,category,amount){
  if(category.kind==='food'){period.foodAllocated=amount;period.foodAllocationEntered=true;rebalanceFoodPlan(period);}
  else if(category.kind==='gift'){const b=period.categoryBudgets[category.id]??={plan:0,spent:0};b.envelopeAllocated=amount;b.plan=amount;}
  else (period.categoryBudgets[category.id]??={plan:0,spent:0}).plan=amount;
}
function changeCheckpoint(period,category,row,next){
  const b=period.categoryBudgets[category.id];
  const oldPlan=num(row?.amount), newPlan=num(next?.amount);
  const oldSpent=row?.paid?oldPlan:0, newSpent=next?.paid?newPlan:0;
  if(category.kind==='food'){
    const date=row?.foodDate||periodOperationDate(period);
    const week=period.foodWeeks[currentWeekIndex(period.key,new Date(date+'T12:00:00'),state.settings)]||period.foodWeeks[0];

    const before=num(week.spent);
    week.spent=Math.max(0,roundMoney(before+newSpent-oldSpent));
    const delta=roundMoney(week.spent-before);
    if(delta){
      const transaction=recordAccountDelta(-delta,{type:'expense',date,periodKey:period.key,categoryId:category.id,note:next?.title||row.title});
      if(transaction)transaction.foodChanges=[{weekId:week.id,start:week.start,deltaSpent:delta}];
    }
    if(next)next.foodDate=date;
  }else{

    if(newSpent!==oldSpent){
      const transaction=setCategorySpent(period,category,roundMoney(num(b.spent)+newSpent-oldSpent));
      if(transaction){transaction.checkpointId=next?.id||row.id;transaction.note=next?.title||row.title;}
    }
  }
  if(next){
    const updated={...next,bookedPlan:newPlan,bookedSpent:newSpent};
    if(row)Object.assign(row,updated);
    else (b.checkpoints??=[]).push(updated);
  }else b.checkpoints=b.checkpoints.filter(r=>r.id!==row.id);
}
function bindCheckpoints(list=$('#categoryList')){
  function change(el,row,next){changeCheckpoint(selectedPeriod(),categoryById(el.closest('[data-checkpoints]').dataset.checkpoints),row,next);}
  function context(el){const id=el.closest('[data-checkpoints]').dataset.checkpoints;return selectedPeriod().categoryBudgets[id]??={plan:0,spent:0};}
  async function save(el){const id=el.closest('[data-checkpoints]').dataset.checkpoints;await commit();const d=[...list.querySelectorAll('[data-checkpoints]')].find(x=>x.dataset.checkpoints===id);if(d)d.open=true;}
  list.addEventListener('change',async e=>{const el=e.target.closest('[data-check-amount]');if(!el)return;const row=context(el)?.checkpoints?.find(r=>r.id===el.dataset.checkAmount);if(!row)return;if(!validateMoneyInput(el)){el.value=row.amount;el.setCustomValidity('');toast('Введи положительную сумму с точностью до копеек');return;}change(el,row,{...row,amount:parseMoney(el.value)});await save(el);});
  list.addEventListener('change',async e=>{const el=e.target.closest('[data-check-paid]');if(!el)return;const row=context(el)?.checkpoints?.find(r=>r.id===el.dataset.checkPaid);if(row){change(el,row,{...row,paid:el.checked});await save(el);}});
  list.addEventListener('click',e=>{
    const button=e.target.closest('[data-pet-new],[data-pet-edit],[data-pet-plan],[data-pet-return]');
    if(button){void handlePetShopping(button);return;}
    const el=e.target.closest('[data-check-add],[data-check-edit]');if(!el)return;const b=context(el);if(!b)return;
    const row=b.checkpoints?.find(r=>r.id===el.dataset.checkEdit);
    openModal(row?'Изменить трату':'Добавить трату',[{name:'title',label:'Что оплатить',required:true,value:row?.title||''},{name:'amount',label:'Стоимость, BYN',type:'money',min:0.01,required:true,value:row?.amount??''}],async v=>{
      if(!v.title.trim()||!Number.isFinite(v.amount)||v.amount<=0){toast('Введи название и стоимость больше нуля');return;}
      change(el,row,{...(row||{id:uid(),paid:false}),title:v.title.trim(),amount:v.amount});
      await save(el);closeModal();
    },{extraAction:row?{label:'Удалить пункт',handler:async()=>{if(!confirm('Удалить этот пункт списка трат?'))return;change(el,row,null);await save(el);closeModal();}}:null});
  });
}

function renderCategorySummary(category,period){
  const caption=categoryCaption(category),id=esc(category.id),e=envelopeSummary(period,category),pinned=(period.pinnedCategoryIds||[]).includes(category.id);
  const allocated=`<input class="receipt-allocation" data-category-plan="${id}" ${moneyInputAttributes(0)} value="${e.allocated||''}" placeholder="${e.planned||'0'}" aria-label="Всего распределено: ${esc(caption)}">`;
  return `<article class="receipt-item" data-month-category="${id}" data-category="${id}"><div class="receipt-row">${categoryPin(category.id,caption,pinned)}<button type="button" class="receipt-name text-button" data-layer-title><b class="${e.allocated>0&&e.remaining<=0?'paid-in-ink':''}">${esc(caption)}</b></button><span class="receipt-number">${allocated}${allocationRecommendation(period,category.id,e.allocated)}</span>${[e.remaining].map(v=>`<span class="receipt-number ${v<0?'negative-number':''}">${num(v).toLocaleString('ru-RU',{maximumFractionDigits:2})}</span>`).join('')}</div>${categoryDragHandle(category.id)}</article>`;
}
function renderCategoryCard(category,period){
  const e=envelopeSummary(period,category),manual=category.kind==='food'?e.allocated:num(period.categoryBudgets[category.id]?.plan);
  return `<article class="category-card ${e.fullySpent?'spent-all-card':''}">${category.id==='pet'?`<div class="pet-envelope-avatar">${petAvatar()}</div>`:''}<div class="category-budget-fields"><div class="category-budget-field"><span>Потратить в этом месяце</span><label class="inline-money-input"><input class="number-field compact" data-category-plan="${esc(category.id)}" data-envelope-period="${esc(period.key)}" ${moneyInputAttributes(0)} value="${manual||''}" placeholder="${e.planned||'0'}" aria-label="Потратить в этом месяце"><span>BYN</span></label>${manual<e.allocated?`<small>По списку ${formatByn(e.allocated)}</small>`:allocationRecommendation(period,category.id,e.allocated)}</div></div><div class="category-remaining"><span>Осталось</span><strong class="${e.remaining<0?'negative-number':''}">${formatByn(e.remaining)}</strong></div><div class="category-remaining">${envelopeSpentToggle(period,category.id)}<strong>${formatByn(e.spent)}</strong></div>${checkpointList(period,category)}</article>`;
}
let savingsViewYear=0;
function renderSavingsPlanning(){
  const el=$('#savingsPlanning');if(!el)return;
  const year=savingsViewYear||Number(selectedPeriod().key.slice(0,4)),goal=state.savingsPlanning;
  const currency=goal?.currency||'byn',format=value=>currency==='usd'?formatUsd(value):formatByn(value),actual=currency==='usd'?savingsBalanceUsd(state):savingsBalanceByn(state);
  el.innerHTML=`<div class="section-row"><h2>План накоплений</h2><button class="text-button" type="button" data-edit-savings-goal>${goal?'Изменить цель':'Добавить цель'}</button></div>${goal?`<p>${format(actual)} / ${format(goal.targetAmount)}${goal.targetDate?` · к ${dateLabel(goal.targetDate)}`:''}</p>`:''}<div class="planning-year"><button class="mini-icon" type="button" data-savings-year-shift="-1" aria-label="Предыдущий год плана">‹</button><b>${year}</b><button class="mini-icon" type="button" data-savings-year-shift="1" aria-label="Следующий год плана">›</button></div><div class="planning-table-scroll" tabindex="0" aria-label="План и факт накоплений"><table class="planning-table"><thead><tr><th>Месяц</th><th>План</th><th>Факт</th><th>Осталось</th></tr></thead><tbody>${Array.from({length:12},(_,i)=>{const key=`${year}-${String(i+1).padStart(2,'0')}`,r=savingsMonthPlan(state,key),fmt=value=>r.currency==='usd'?formatUsd(value):formatByn(value);return `<tr><th scope="row"><button type="button" class="text-button" data-edit-savings-plan="${key}" aria-label="План накоплений: ${esc(periodTitle(key))}">${esc(MONTHS_RU[i])}</button></th><td>${fmt(r.plan)}</td><td>${fmt(r.actual)}</td><td>${fmt(r.remaining)}${r.missingRate?'<small>Нужен бюджет USD</small>':''}</td></tr>`;}).join('')}</tbody></table></div>`;
}
function savingsGoalModal(){
  const g=state.savingsPlanning||{};
  openModal('Цель накоплений',[
    {name:'target',label:'Целевая сумма',type:'money',min:0,required:true,value:g.targetAmount||0},
    {name:'currency',label:'Валюта цели',type:'select',value:g.currency||'byn',options:[{value:'byn',label:'BYN'},{value:'usd',label:'USD'}]},
    {name:'date',label:'Целевая дата',type:'date',value:g.targetDate||''}
  ],async v=>{const target=parseMoney(v.target);if(!Number.isFinite(target)||target<0)throw new Error('Некорректная цель');state.savingsPlanning={...g,targetAmount:target,currency:v.currency==='usd'?'usd':'byn',targetDate:v.date||'',monthly:g.monthly||{}};await commit();closeModal();});
}
function savingsPlanModal(key){
  const r=savingsMonthPlan(state,key),stored=state.savingsPlanning?.monthly?.[key];
  openModal(`Пополнение · ${periodTitle(key)}`,[
    {name:'amount',label:'Запланировать пополнение',type:'money',min:0,required:true,value:r.plan},
    {name:'currency',label:'Валюта',type:'select',value:r.currency,options:[{value:'byn',label:'BYN'},{value:'usd',label:'USD'}]},
    {name:'budget',label:'Бюджет покупки USD, BYN',type:'money',min:0,value:stored?.budgetByn??'',help:'Только для USD. Сколько BYN планируется потратить на обмен. Сохраняет расчёт без условного курса. Это план, не совершённый перевод.'}
  ],async v=>{if(v.currency==='usd'&&num(v.amount)>0&&!(num(v.budget)>0)){toast('Для USD нужен положительный бюджет обмена в BYN');return;}setSavingsMonthPlan(state,key,{amount:v.amount,currency:v.currency,budgetByn:v.currency==='usd'?v.budget:undefined});await commit();closeModal();});
}

function renderMonth(){
  const opened=[...document.querySelectorAll('[data-receipt-category][open]')].map(el=>el.dataset.receiptCategory);
  const p=selectedPeriod();
  reconcileCheckpointBudgets();
  const sections=mandatorySections(p);
  const [year,month]=p.key.split('-').map(Number);
  const cover=$('#monthCover');
  cover.hidden=activeScreen!=='home';
  cover.setAttribute?.('data-month',String(month));
  $('#monthTitle').innerHTML=MONTHS_RU[month-1]+' <small>'+year+'</small>';
  renderSeasonalPig(cover,month);renderRescueSummary(p);
  $('#categoryList').innerHTML=monthRows(p,sections);
  // Quick utility-payment checkbox is temporarily hidden. The monthly plan and its saved payment data remain unchanged.
  $('#utilityAction').innerHTML='';
  const timeline=$('#freeTimeline');
  const keepOpen=timeline.getAttribute?.('data-period')===p.key&&timeline.querySelector('details[open]');
  timeline.setAttribute?.('data-period',p.key);
  timeline.innerHTML=freeTimelineHtml(p,currentPeriod().key);
  const path=timeline.querySelector('details');
  if(path){
    path.ontoggle=()=>{
      if(!path.open)return;
      const scroll=path.querySelector('.step-scroll');
      scroll.scrollLeft=scroll.scrollWidth;
    };
    if(keepOpen)path.open=true;
  }
  for(const el of document.querySelectorAll('[data-receipt-category]'))if(opened.includes(el.dataset.receiptCategory))el.open=true;
  const accountRows=monthOperations(p);
  $('#accountHistory').innerHTML=accountRows.length?accountRows.map(transaction=>`<article class="history-row"><span class="history-icon ${num(transaction.deltaByn)>=0?'green':'red'}">${icon(num(transaction.deltaByn)>=0?'arrowDown':'arrowUp',18)}</span><div><b class="${num(transaction.deltaByn)<0?'negative-number':''}">${num(transaction.deltaByn)>=0?'+':'−'} ${formatByn(Math.abs(num(transaction.deltaByn)))}</b><small>${esc(accountTransactionTitle(transaction))} · ${dateLabel(transaction.date)}</small></div><button class="mini-icon" ${historyDeleteAttribute(transaction)} aria-label="Удалить операцию">${icon('trash',17)}</button></article>`).join(''):'<div class="empty-state">В этом периоде пока нет новых операций по счету</div>';
}

function addFoodExpense(amount,date){
 const category=state.categories.find(c=>c.kind==='food');
 const period=ensurePeriod(state,accountPeriodKey(date));
 const week=period.foodWeeks[currentWeekIndex(period.key,new Date(date+'T12:00:00'),state.settings)]||period.foodWeeks[0];
 week.spent=roundMoney(num(week.spent)+amount);
 const transaction=recordAccountDelta(-amount,{type:'expense',date,periodKey:period.key,categoryId:category.id,note:category.name});
 transaction.foodChanges=[{weekId:week.id,start:week.start,deltaSpent:amount}];
 rebalanceFoodPlan(period);
 return transaction;
}
function foodExpenseModal(id=null,periodKey=foodPeriodKey){
 const transaction=id?state.account.transactions.find(t=>t.id===id):null;
 const category=state.categories.find(c=>c.kind==='food');
 if(id&&(!transaction||transaction.categoryId!==category.id||transaction.deltaByn>=0||transaction.checkpointId||transaction.linkedId))return;
 const period=ensurePeriod(state,periodKey);
 openModal(id?'Изменить трату на еду':'Трата на еду',[
  {name:'amount',label:'Сумма, BYN',type:'money',min:0.01,required:true,value:transaction?-transaction.deltaByn:''},
  {name:'date',label:'Дата',type:'date',required:true,value:transaction?.date||periodOperationDate(period)}
 ],async values=>{
  const amount=roundMoney(num(values.amount)),date=String(values.date||'');
  if(!Number.isFinite(amount)||amount<=0||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date){toast('Проверь сумму и дату');return;}
  const before=cloneState(state);
  if(transaction&&!deleteAccountOperation(transaction.id))return;
  const added=addFoodExpense(amount,date);
  if(transaction)added.id=transaction.id;
  try{await commit();}catch{state=before;renderAll();return;}
  closeModal();
 },{submitLabel:id?'Сохранить':'Учесть расход'});
}
function renderFood(){
 const period=ensurePeriod(state,foodPeriodKey),category=state.categories.find(c=>c.kind==='food');
 const summary=envelopeSummary(period,category);
 $('#foodMonthTitle').textContent=periodTitle(period.key);
 $('#foodMonthRange').textContent=state.settings.salaryMode==='manual'?periodTitle(period.key):formatPeriodRange(period.key,state.settings);
 const status=summary.remaining<0?'Перерасход — '+formatByn(-summary.remaining):summary.remaining===0&&summary.spent>0?'Бюджет израсходован':'';
 $('#foodTotal').innerHTML=renderCategoryCard(category,period)+(status?`<p class="food-budget-status" role="status">${esc(status)}</p>`:'')+`<button type="button" class="primary-button food-add-expense" data-food-expense>− Добавить трату</button>`;
 const rows=state.account.transactions.filter(t=>t.categoryId===category.id&&accountTransactionPeriodKey(state,t)===period.key).slice().sort((a,b)=>b.date.localeCompare(a.date));
 $('#foodHistory').innerHTML='<h3>Траты за месяц</h3>'+(rows.map(t=>`<article class="food-expense-row"><div><b>${t.deltaByn>0?'+':'−'} ${formatByn(Math.abs(t.deltaByn))}</b><small>${dateLabel(t.date)}</small></div><div class="settings-actions">${t.deltaByn<0&&!t.checkpointId&&!t.linkedId?`<button type="button" class="mini-icon" data-food-expense="${esc(t.id)}" aria-label="Изменить трату от ${esc(dateLabel(t.date))}">${icon('edit',17)}</button>`:''}<button type="button" class="mini-icon" data-delete-account-tx="${esc(t.id)}" aria-label="Удалить трату от ${esc(dateLabel(t.date))}">${icon('trash',17)}</button></div></article>`).join('')||'<p class="empty-state">Пока нет отдельных трат за этот месяц</p>');
}

function renderSavings(){
  const balance=savingsBalanceUsd(state), balanceByn=savingsBalanceByn(state);
  $('#savingsBalance').textContent=formatSavingsTotal(balance,balanceByn);
  $('#savingsEquivalent').innerHTML=balanceByn>0?`<button class="savings-alert" data-exchange-savings-byn>Обменять ${formatByn(balanceByn)} в USD</button>`:'Все накопления в USD';
  $('#safetyCard').innerHTML=`<button class="safe-icon" data-edit-safety aria-label="Изменить подушку безопасности">${safetyIconHtml()}</button><div><span>Подушка безопасности</span><strong>${safetyProgressText()}</strong><small>Отдельно от Копилочки и накоплений</small></div><button class="mini-icon" data-edit-safety aria-label="Изменить подушку безопасности">${icon('edit',16)}</button>`;
  renderSavingsPlanning();
  const rows=monthlySavingsRows(state);
  $('#monthlySavings').innerHTML=rows.length?rows.map(row=>{const net=roundMoney(row.deposited-row.withdrawn), netByn=roundMoney(row.depositedByn-row.withdrawnByn);return `<article class="monthly-row"><div><b>${periodTitle(row.period)}</b><small>${row.notes.slice(0,2).map(esc).join(' · ')||'Без комментария'}</small></div><div><span>Отложила ${formatSavingsTotal(row.deposited,row.depositedByn)}</span><span>Взяла ${formatSavingsTotal(row.withdrawn,row.withdrawnByn)}</span><strong class="${net<0||netByn<0?'negative-number':''}">${formatSavingsTotal(net,netByn)}</strong>${row.exchangedByn||row.exchangedUsd?'<small>Обменено '+formatByn(row.exchangedByn)+' → '+formatUsd(row.exchangedUsd)+'</small>':''}</div></article>`}).join(''):'<div class="empty-state">В этом разделе пока нет данных</div>';
  const visibleSavings=state.savings.filter(t=>t.opening!==true);
  $('#savingsHistory').innerHTML=visibleSavings.length?[...visibleSavings].sort((a,b)=>b.date.localeCompare(a.date)).map(t=>`<article class="history-row"><span class="history-icon ${t.type==='deposit'?'green':'red'}">${icon(t.type==='deposit'?'arrowDown':'arrowUp',18)}</span><div><b class="${t.type==='withdraw'?'negative-number':''}">${t.type==='deposit'?'+':'−'} ${formatSavingTx(t)}</b><small>${esc(t.note||'Без комментария')} · ${dateLabel(t.date)} · бюджет ${esc(periodTitle(savingsTransactionPeriodKey(state,t)))}${num(t.exchangeRate)>0&&txSavingCurrency(t)==='usd'?` · курс ${num(t.exchangeRate).toLocaleString('ru-RU')} BYN`:''}</small></div>${t.accountTransactionId||state.account.transactions.some(entry=>entry.linkedId===`savings:${t.id}`)?`<button class="mini-icon" data-saving-period="${esc(t.id)}" aria-label="Изменить месяц перевода">${icon('edit',17)}</button>`:''}<button class="mini-icon" data-delete-saving="${t.id}" aria-label="Удалить">${icon('trash',17)}</button></article>`).join(''):'<div class="empty-state">История пока пустая</div>';
}

function renderPet(){
  $('#petLegacyContent').hidden=true;
  const category=categoryById('pet');
  $('#petEnvelopeContent').innerHTML=category?renderCategoryCard(category,selectedPeriod()):'<div class="empty-state">Категория питомца не добавлена</div>';
}

function activeBirthdays(){
  return (state.gifts.birthdays||[]).filter(b=>!b.untilKey);
}
function changeBirthday(id,values){
  const fromKey=currentPeriod().key;
  const list=state.gifts.birthdays??=[];
  if(id){
    const old=list.find(b=>b.id===id&&!b.untilKey);
    if(!old)return;
    // Keep past months and their purchase links intact when the schedule changes.
    if(old.fromKey<fromKey)old.untilKey=fromKey;
    else list.splice(list.indexOf(old),1);
  }
  if(!values)return;
  if(!categoryById('gifts'))state.categories.push({...DEFAULT_CATEGORIES.find(c=>c.id==='gifts'),order:state.categories.length});
  list.push({id:id||uid(),fromKey,name:values.name.trim(),day:Number(values.day),month:Number(values.month),amountByn:num(values.amount)});
}
function birthdayList(){
  const dates=activeBirthdays().sort((a,b)=>a.month-b.month||a.day-b.day);
  openModal('Дни рождения',[],null);
  $('#modalSubmit').hidden=true;
  const body=$('#modalBody');
  body.innerHTML='<p class="field-help">Каждый год в месяце праздника появится план в «Подарках». Сумму можно указать позже.</p>'+
    dates.map(b=>{
      const text=new Date(2000,b.month-1,b.day).toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
      return '<button type="button" class="settings-row" data-birthday="'+esc(b.id)+'"><span><b>'+esc(b.name)+'</b><small>'+text+(b.amountByn?' · '+formatByn(b.amountByn):'')+'</small></span>'+icon('edit',18)+'</button>';
    }).join('')+'<button type="button" class="primary-button" data-birthday="">＋ Добавить день рождения</button>';
  body.onclick=e=>{
    const row=e.target.closest('[data-birthday]');
    if(row)birthdayEditor(row.dataset.birthday);
  };
}
function birthdayEditor(id){
  const entry=activeBirthdays().find(b=>b.id===id);
  if(id&&!entry){birthdayList();return;}
  const month=entry?.month||Number(selectedPeriod().key.slice(5));
  const days=m=>Array.from({length:new Date(2000,m,0).getDate()},(_,i)=>({value:i+1,label:i+1}));
  async function save(values){
    const before=cloneState(state);
    changeBirthday(id,values);
    try{await commit();}catch(e){state=before;renderAll();throw e;}
    birthdayList();
  }
  openModal('День рождения',[
    {name:'name',label:'У кого',value:entry?.name||'',required:true},
    {name:'month',label:'Месяц',type:'select',value:month,options:MONTHS_RU.map((label,i)=>({label,value:i+1}))},
    {name:'day',label:'День',type:'select',value:entry?.day||1,options:days(month)},
    {name:'amount',label:'На подарок, BYN',type:'money',whole:true,min:0,allowEmpty:true,placeholder:'Необязательно',value:entry?.amountByn||'',help:'Повторяется каждый год. Покупка отмечается отдельно.'}
  ],async values=>{
    if(!values.name.trim()){toast('Нужно имя или короткая подпись');return;}
    if(values.amount!=null&&(!Number.isSafeInteger(values.amount)||values.amount<0)){toast('Нужна целая сумма');return;}
    await save(values);
  },{extraAction:entry?{label:'Удалить дату',handler:async()=>{
    if(confirm('Удалить дату и будущие планы? Уже внесённые расходы сохранятся.'))await save(null);
  }}:null});
  $('#field-month').onchange=e=>{
    const day=$('#field-day'),options=days(Number(e.target.value)),value=Math.min(day.value,options.length);
    day.replaceChildren(...options.map(o=>new Option(o.label,o.value,false,o.value===value)));
  };
}
function renderGifts(){
  const period=selectedPeriod(),category=state.categories.find(c=>c.kind==='gift');
  const balance=category?envelopeSummary(period,category).remaining:0,open=envelopePlanItems(period,'gift').filter(g=>!g.completed);
  $('#giftEnvelopeContent').innerHTML=category?renderCategoryCard(category,period):'';
  $('#giftBalance').textContent=formatByn(balance);
  $('#giftSummary').textContent=isEnvelopeFullySpent(period,'gifts')?'Конверт закрыт · учтено в расходах':open.length?`Запланировано ${open.length} · нужно ${formatByn(open.reduce((s,g)=>s+num(g.costByn),0))}`:'Планов подарков пока нет';
  $('#giftPlans').innerHTML=open.length?[...open].sort((a,b)=>giftPinnedRank(a)-giftPinnedRank(b)||a.name.localeCompare(b.name)).map(g=>{
    const color=g.color||'#e4edf0', enough=balance>=num(g.costByn);
    return `<article class="gift-card ${enough?'affordable':''}" style="--gift-color:${esc(color)}">${g.imageDataUrl?`<img class="purchase-thumb" src="${g.imageDataUrl}" alt="">`:`<span class="gift-envelope" style="${categoryColorStyle(g.color)}">${icon('gift',40)}</span>`}<div><b>${esc(g.name)}</b><small>${esc(g.recipient||'Другому')}${g.note?` · ${esc(g.note)}`:''}</small>${g.link?`<a href="${esc(g.link)}" target="_blank" rel="noreferrer">Ссылка на подарок</a>`:''}</div><div class="purchase-cost"><b>${formatByn(g.costByn)}</b><small class="${enough?'success-text':'negative-number'}">${enough?'Конверт позволяет':`Не хватает ${formatByn(num(g.costByn)-balance)}`}</small><div><button class="mini-icon" data-complete-gift="${g.id}">${icon('check',16)}</button><button class="mini-icon" data-edit-gift="${g.id}">${icon('edit',16)}</button></div></div></article>`;
  }).join(''):'<div class="empty-state">Добавь подарок, ссылку или идею</div>';
  $('#giftHistory').innerHTML=state.gifts.transactions.length?[...state.gifts.transactions].sort((a,b)=>b.date.localeCompare(a.date)).map(t=>`<article class="history-row"><span class="history-icon ${t.type==='topup'?'green':'red'}">${icon(t.type==='topup'?'arrowDown':'arrowUp',18)}</span><div><b class="${t.type==='spend'?'negative-number':''}">${t.type==='topup'?'+':'−'} ${formatByn(t.amountByn)}</b><small>${esc(t.note||'Без комментария')} · ${dateLabel(t.date)}</small></div><button class="mini-icon" data-delete-gift-tx="${t.id}">${icon('trash',17)}</button></article>`).join(''):'<div class="empty-state">История конверта пока пустая</div>';
}

const purchaseTitles={required:'Обязательные',desired:'Желательные',wish:'Вишлист'};
function movePurchase(id,direction){
  if(![-1,1].includes(direction))return false;
  const item=state.purchases.find(p=>p.id===id);
  if(!item)return false;
  const group=state.purchases.filter(p=>p.priority===item.priority&&!!p.completed===!!item.completed);
  const index=group.indexOf(item),other=group[index+direction];
  if(!other)return false;
  const from=state.purchases.indexOf(item),to=state.purchases.indexOf(other);
  [state.purchases[from],state.purchases[to]]=[state.purchases[to],state.purchases[from]];
  return true;
}
function deletePurchase(id){
  const item=state.purchases.find(p=>p.id===id);
  if(!item||rollbackCompletedPurchase(item)===false)return false;
  state.purchases=state.purchases.filter(p=>p.id!==id);
  return true;
}
function renderPurchases(){
  const savings=savingsBalanceUsd(state), byn=savingsBalanceByn(state);
  $('#purchaseSavingsByn').textContent=formatByn(byn);$('#purchaseSavingsUsd').textContent=formatUsd(savings);
  $$('#purchaseTabs button').forEach(b=>b.classList.toggle('active',b.dataset.purchaseTab===purchaseTab));$('#purchaseTitle').textContent=purchaseTitles[purchaseTab];
  const items=state.purchases.filter(p=>p.priority===purchaseTab).sort((a,b)=>Number(a.completed)-Number(b.completed));
  const sourceLabels={savings:'накоплений',safety:'подушки',account:'обычного счета'};
  $('#purchaseList').innerHTML=items.length?items.map(p=>{const group=items.filter(other=>!!other.completed===!!p.completed),position=group.indexOf(p);const cost=purchaseCostUsd(p), enough=purchaseAvailable(state,cost), missing=Math.max(0,cost-savings),status=p.completed?`Куплено из ${sourceLabels[p.paidFrom]||'выбранного источника'}`:enough?'Накоплений хватает':`Не хватает ${formatUsd(missing)}`;return `<article class="purchase-card ${p.completed||enough?'affordable':''}">${p.imageDataUrl?`<img class="purchase-thumb" src="${p.imageDataUrl}" alt="">`:''}<div><b>${esc(p.name)}</b>${p.note?`<small>${esc(p.note)}</small>`:''}</div><div class="purchase-cost"><b>${formatUsd(cost)}</b><small class="${p.completed||enough?'success-text':'negative-number'}">${esc(status)}</small><div>${p.completed?'':`<button class="mini-icon" data-complete-purchase="${p.id}" aria-label="Отметить купленной">${icon('check',16)}</button>`}<button class="mini-icon" data-edit-purchase="${esc(p.id)}" aria-label="Изменить покупку">${icon('edit',16)}</button></div></div><div class="purchase-order-actions"><button type="button" class="mini-icon" data-move-purchase="${esc(p.id)}" data-direction="-1" aria-label="Поднять желание: ${esc(p.name)}" ${position===0?'disabled':''}>${icon('arrowUp',18)}</button><button type="button" class="mini-icon" data-move-purchase="${esc(p.id)}" data-direction="1" aria-label="Опустить желание: ${esc(p.name)}" ${position===group.length-1?'disabled':''}>${icon('arrowDown',18)}</button><button type="button" class="mini-icon" data-delete-purchase="${esc(p.id)}" aria-label="Удалить желание: ${esc(p.name)}">${icon('trash',17)}</button></div></article>`}).join(''):'<div class="empty-state">В этом разделе пока нет покупок</div>';
}

function paymentPageSummary(){
  const paid=paymentsPaidTotal(state);
  const target=state.settings.paymentPageTotalByn??(num(state.settings.debtInitial)||null);
  const scheduled=state.payments.reduce((sum,p)=>sum+paymentDue(p),0);
  const excess=state.payments.reduce((sum,p)=>sum+Math.max(0,num(p.paid)-num(p.planned)),0);
  const remaining=wholePayment(Math.max(0,target==null?scheduled-excess:target-paid));
  const total=target==null?roundMoney(paid+remaining):target;
  return {total,paid,remaining,scheduled,unallocated:Math.max(0,remaining-scheduled),overallocated:Math.max(0,scheduled-remaining)};
}
function editedPayment(value,original){
  const next=wholePayment(value);
  return next===wholePayment(original)?num(original):next;
}
function paymentRemainingModal(){
  openModal('Осталось закрыть',[
    {name:'remaining',label:'Оставшаяся сумма, BYN',type:'money',whole:true,required:true,value:paymentPageSummary().remaining,help:'Только для страницы «Платежи» и подсказки при добавлении платежа. Бюджет не изменится. По мере оплаты платежей эта сумма уменьшается.'}
  ],async values=>{
    const amount=parseMoney(values.remaining);
    if(!Number.isFinite(amount)||amount<0){toast('Введи сумму не меньше нуля');return;}
    if(state.settings.paymentPageTotalByn!=null&&wholePayment(amount)===paymentPageSummary().remaining){closeModal();return;}
    state.settings.paymentPageTotalByn=roundMoney(wholePayment(amount)+paymentsPaidTotal(state));
    await commit();closeModal();
  });
}
function renderPayments(){
  const {paid,total:initial,remaining,scheduled,unallocated,overallocated}=paymentPageSummary(),progress=initial?Math.min(100,paid/initial*100):0;
  $('#debtRemaining').textContent=formatByn(remaining);$('#debtProgress').style.width=`${progress}%`;$('#debtMeta').textContent=`В графике осталось ${formatByn(scheduled)} · ${overallocated?`Сверх оставшейся суммы ${formatByn(overallocated)}`:`Не распределено ${formatByn(unallocated)}`}`;
  $('#paymentScheduleTitle').textContent=paymentViewPeriod?'График · '+periodTitle(paymentViewPeriod):'График';
  const sorted=state.payments.filter(p=>!paymentViewPeriod||p.periodKey===paymentViewPeriod).sort((a,b)=>a.periodKey.localeCompare(b.periodKey));
  $('#paymentsList').innerHTML=sorted.map(p=>{
    const left=paymentDue(p),title=p.title?.trim()||periodTitle(p.periodKey);
    const paidLabel=(num(p.paid)!==wholePayment(p.paid)?'&lt; ':'')+formatByn(wholePayment(p.paid));
    return `<article class="payment-row ${p.planned>0&&p.paid<=0?'planned':''}"><div><b>${esc(title)}</b><small>${p.note?esc(p.note):p.title?.trim()?periodTitle(p.periodKey):left===0&&p.planned>0?'Оплачено':'Плановый платеж'}</small></div><div><span>План ${formatByn(wholePayment(p.planned))}</span><span>Оплачено ${paidLabel}</span><strong>${left?`Осталось ${formatByn(left)}`:'Закрыто'}</strong><button type="button" class="payment-edit-button" data-edit-payment="${esc(p.id)}" aria-label="Изменить платёж: ${esc(title)}">${icon('edit',18)}<span>Изменить</span></button></div></article>`}).join('')||(paymentViewPeriod?'<div class="empty-state">На этот месяц платежей пока нет</div>':'');
}

function renderSettings(){
  $('#editAppearanceBtn').hidden=true;
  $('#editAppIconBtn').innerHTML=`<span><img class="settings-avatar" src="${esc(appearanceSettings().appIcon||'./icons/lifie-pig-180.png')}" alt=""><span><b>Иконка приложения</b><small>Выбрать изображение или вернуть свинку</small></span></span>${icon('chevronRight',18)}`;
  $('#editProfileAvatarBtn').innerHTML=`<span><img class="settings-avatar" src="${esc(profileAvatarSource())}" alt=""><span><b>Моя аватарка</b><small>Выбрать фото и настроить кадр</small></span></span>${icon('chevronRight',18)}`;
  $('#editGeneralBtn').innerHTML=`<span><b>Профиль и расчеты</b><small>${esc(state.settings.profileName)} · зарплата ${state.settings.salaryMode==='manual'?'в разные дни':state.settings.salaryDay+' числа'}</small></span>${icon('chevronRight',18)}`;
  $('#editAppearanceBtn').innerHTML=`<span><span class="theme-preview-dot" aria-hidden="true"></span><span><b>Цветовая тема</b><small>${esc(selectedTheme().label)} · ${Object.keys(THEME_PRESETS).length} готовых палитр</small></span></span>${icon('chevronRight',18)}`;
  const settingsIconRow=`<article class="settings-row dashboard-setting"><span><span class="nav-icon-preview">${navItemIconHtml(settingsControlDefault,20)}</span><span><b>Кнопка настроек</b><small>Верхняя кнопка справа</small></span></span><span class="settings-actions"><button class="mini-icon" data-edit-nav-icon="settings" aria-label="Изменить иконку настроек">${icon('edit',16)}</button></span></article>`;
  $('#settingsNavIcons').innerHTML=`<label class="toggle-field"><input type="checkbox" data-nav-labels ${showNavLabels()?'checked':''}><span><b>Показывать названия</b><small>Если выключить, нижнее меню останется только с крупными иконками.</small></span></label>`+settingsIconRow+navDefaults.filter(item=>item.id!=='month').map(item=>`<article class="settings-row dashboard-setting"><span><span class="nav-icon-preview">${navItemIconHtml(item,20)}</span><span><b>${esc(sectionLabel(item.id))}</b><small>${['home'].includes(item.id)?'Обязательный раздел':navItems().includes(item.id)?'Показывается':'Скрыт'}</small></span></span><span class="settings-actions"><label class="mini-toggle"><input type="checkbox" data-nav-item="${item.id}" ${navItems().includes(item.id)?'checked':''} ${['home'].includes(item.id)?'disabled':''}><span></span></label><button class="mini-icon" data-edit-nav-icon="${item.id}" aria-label="Изменить раздел">${icon('edit',16)}</button></span></article>`).join('');
  const cardLabels={savings:sectionLabel('savings'),payments:sectionLabel('payments'),pet:sectionLabel('pet'),purchases:sectionLabel('purchases')};
  const dashboardLabel=id=>cardLabels[id]||categoryCaption(categoryById(dashboardCategoryId(id)))||id;
  $('#settingsCategories').innerHTML=[...state.categories].sort((a,b)=>a.order-b.order).map(c=>`<button class="settings-row" data-settings-category="${c.id}"><span><span class="category-icon" style="${categoryColorStyle(c.color)}">${categoryIconHtml(c,20)}</span><span><b>${esc(categoryCaption(c))}</b><small>${c.visible?'Показывается':'Скрыта'} · ${c.kind==='food'?'по месяцу':['pet','gift'].includes(c.kind)?'расширенная':'обычная'}</small></span></span>${icon('chevronRight',18)}</button>`).join('');
  $('#exportBtn').innerHTML=`<span>${icon('download',20)}<b>Скачать полную резервную копию</b></span>${icon('chevronRight',18)}`;
  $('#importContent').innerHTML=`<span>${icon('upload',20)}<b>Загрузить меню или полную копию</b></span>${icon('chevronRight',18)}`;
  $('#resetBtn').innerHTML=`<span>${icon('trash',20)}<b>Удалить профиль</b></span>${icon('chevronRight',18)}`;
}

function profileAvatarSource(){return state.settings.profileAvatarImage||'./icons/icon-192.png';}
function renderNav(){
  const avatar=$('#profileAvatar');if(avatar.getAttribute('src')!==profileAvatarSource())avatar.setAttribute('src',profileAvatarSource());
  const nav=$('.bottom-nav'), labels=showNavLabels();
  const visible=navItems().filter(id=>id!=='month');
  nav.style.setProperty('--nav-count',visible.length+1);
  $('#navExpenseBtn').style.order=String(Math.ceil(visible.length/2)*2-1);
  nav.classList.toggle('icons-only',!labels);
  $$('.bottom-nav button[data-nav]').forEach(button=>{const item=navDefaults.find(item=>item.id===button.dataset.nav),shown=visible.includes(item.id);button.style.order=String(visible.indexOf(item.id)*2);button.hidden=!shown;button.setAttribute('aria-label',sectionLabel(item.id));button.setAttribute('aria-current',activeScreen===item.id?'page':'false');button.innerHTML=`<span class="nav-symbol">${navItemIconHtml(item,29)}</span>${labels?`<small>${esc(sectionLabel(item.id))}</small>`:''}`;button.classList.toggle('active',activeScreen===item.id);});
  const settingsIcon=navIconSettings().settings;
  const defaultGear=(!settingsIcon?.image||settingsIcon.image===PACK_NAV.settings)&&(!settingsIcon?.icon||settingsIcon.icon==='settings');
  $('#settingsBtn').innerHTML=defaultGear?gardenLineIcon('settings',21):navItemIconHtml(settingsControlDefault,21);
  $('#closeOverlayBtn').innerHTML=icon('close',21);
  $('#prevMonth').innerHTML=icon('chevronLeft');$('#nextMonth').innerHTML=icon('chevronRight');$('#foodPrevMonth').innerHTML=icon('chevronLeft');$('#foodNextMonth').innerHTML=icon('chevronRight');
  renderQuickActions();
  $('#editQuickActionsBtn').innerHTML=icon('edit',16);$('#addCategoryBtn').innerHTML=icon('plus',17);$('#addCategoryBtn').setAttribute('aria-label','Добавить или удалить категории месяца');$('#depositSavings').innerHTML=`${icon('plus',18)} Отложить`;$('#withdrawSavings').innerHTML=`${icon('minus',18)} Взять`;$('#topupPet').innerHTML=`${icon('plus',18)} Пополнить`;$('#spendPet').innerHTML=`${icon('minus',18)} Вычесть`;$('#topupGifts').innerHTML=`${icon('plus',18)} Пополнить`;$('#spendGifts').innerHTML=`${icon('minus',18)} Вычесть`;$('#addPetNeed').innerHTML=`${icon('plus',17)} Добавить`;$('#addGiftPlan').innerHTML=`${icon('plus',17)} Добавить`;$('#addPurchaseBtn').innerHTML=`${icon('plus',17)} Добавить`;$('#addPaymentBtn').innerHTML=`${icon('plus',17)} Добавить`;$('#settingsAddCategory').innerHTML=`${icon('plus',17)} Добавить`;$('#modalClose').innerHTML=icon('close',19);
}
function fitReceiptAmounts(){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  for(const el of document.querySelectorAll('.receipt-number,.free-line b')){
    const input=el.matches('input')?el:el.querySelector('input'),target=input||el;
    target.style.fontSize='';
    const style=getComputedStyle(target),text=input?input.value:el.textContent;
    let size=parseFloat(style.fontSize),width=target.clientWidth;
    if(!width)continue;
    ctx.font=style.font;
    const measured=ctx.measureText(text).width+3;
    if(measured>width)target.style.fontSize=Math.max(8,size*width/measured)+'px';
  }
}
function renderAll(){applyAppearance();renderNav();renderHome();renderMonth();renderSavings();renderPet();renderGifts();renderPurchases();renderFood();renderPayments();renderSettings();renderLife();renderGardenShell();renderCategoryLayer();requestAnimationFrame(fitReceiptAmounts);}
if(typeof window!=='undefined')window.addEventListener('resize',()=>requestAnimationFrame(fitReceiptAmounts));

function moneyInputAttributes(min=0,whole=false){
  return `type="text" inputmode="${whole?'numeric':'decimal'}" ${whole?'data-whole-payment':''} data-money ${min!=null?`data-money-min="${min}"`:''}`;
}
function validateMoneyInput(input){
  if(input.hasAttribute('data-money-optional')&&!input.value.trim()){input.setCustomValidity('');return true;}
  const amount=parseMoney(input.value), min=input.dataset.moneyMin;
  const message=!Number.isFinite(amount)
    ?(input.hasAttribute('data-whole-payment')?'Нужна сумма в целых рублях':'Введи сумму с точностью до двух знаков: 37,56 или 37.56')
    :min!=null&&amount<Number(min)?`Минимальная сумма: ${min}`:'';
  input.setCustomValidity(message);
  return input.checkValidity();
}
function fieldHtml(field){
  const id=`field-${field.name}`;const value=field.value??'';const common=`id="${id}" name="${field.name}" ${field.required?'required':''}`;
  if(field.type==='diary')return diaryEditorField(value);
  if(field.type==='money')return `<label class="form-field"><span>${esc(field.label)}</span><input ${common} ${moneyInputAttributes(field.min,field.whole)} ${field.allowEmpty?'data-money-optional':''} value="${esc(value)}" placeholder="${esc(field.placeholder||'')}">${field.help?`<small>${esc(field.help)}</small>`:''}</label>`;
  if(field.type==='theme')return `<fieldset class="theme-picker"><legend>${esc(field.label)}</legend><div class="theme-grid">${Object.entries(THEME_PRESETS).map(([key,t])=>`<label class="theme-option"><input type="radio" name="${esc(field.name)}" value="${key}" ${value===key?'checked':''}><span class="theme-tile ${t.checker?'theme-checkered':''}" style="--preview-bg:${t.bg};--preview-ink:${t.ink};--preview-muted:${t.muted};--preview-card:${t.card};--preview-accent:${t.accent};--preview-dark:${t.dark}"><span class="theme-miniature" aria-hidden="true"><i></i><i></i><i></i></span><b>${t.label}<span class="theme-check">✓</span></b><small>${t.description}</small></span></label>`).join('')}</div><p class="field-help">${esc(field.help)}</p></fieldset>`;
  if(field.type==='palette'){
    const hasMatch=field.options.some(o=>String(o.value).toLowerCase()===String(value).toLowerCase());
    const options=!hasMatch&&/^#[0-9a-f]{6}$/i.test(String(value))?[{label:'Текущий',value},...field.options]:field.options;
    return `<fieldset class="form-field palette-field"><legend>${esc(field.label)}</legend><div class="color-palette">${options.map((o,i)=>`<label class="color-dot" title="${esc(o.label)}"><input type="radio" name="${esc(field.name)}" value="${esc(o.value)}" ${String(o.value).toLowerCase()===String(value).toLowerCase()||(!hasMatch&&i===0)?'checked':''}><span style="background:${esc(o.value)}"></span></label>`).join('')}</div>${field.help?`<small>${esc(field.help)}</small>`:''}</fieldset>`;
  }
  if(field.type==='select')return `<label class="form-field"><span>${esc(field.label)}</span><select ${common}>${field.options.map(o=>`<option value="${esc(o.value)}" ${String(o.value)===String(value)?'selected':''}>${esc(o.label)}</option>`).join('')}</select>${field.help?`<small>${esc(field.help)}</small>`:''}</label>`;
  if(field.type==='textarea')return `<label class="form-field"><span>${esc(field.label)}</span><textarea ${common} rows="3" placeholder="${esc(field.placeholder||'')}">${esc(value)}</textarea>${field.help?`<small>${esc(field.help)}</small>`:''}</label>`;
  if(field.type==='checkbox'){
    const label=`<label class="toggle-field"><input type="checkbox" ${common} ${value?'checked':''}><span><b>${esc(field.label)}</b>${field.help?`<small>${esc(field.help)}</small>`:''}</span></label>`;
    return field.deleteCategoryId?`<div class="category-picker-row">${label}<button type="button" class="mini-icon" data-picker-delete-category="${esc(field.deleteCategoryId)}" aria-label="Удалить категорию «${esc(field.label)}»">${icon('trash',17)}</button></div>`:label;
  }
  if(field.type==='file'){
    if(field.crop)return `<label class="form-field file-picker crop-picker" data-crop-field="${esc(field.name)}"><span>${esc(field.label)}</span><div class="crop-preview" data-crop-preview="${esc(field.name)}" ${field.preview?`style="background-image:url('${esc(field.preview)}')"`:''}></div><input ${common} type="file" accept="${esc(field.accept||'image/*')}" data-crop-input="${esc(field.name)}"><div class="crop-controls" data-crop-controls="${esc(field.name)}" hidden><label><span>Масштаб</span><input name="${esc(field.name)}Zoom" type="range" min="1" max="3" step="0.05" value="1" data-crop-slider="${esc(field.name)}"></label><label><span>Горизонталь</span><input name="${esc(field.name)}X" type="range" min="-100" max="100" step="1" value="0" data-crop-slider="${esc(field.name)}"></label><label><span>Вертикаль</span><input name="${esc(field.name)}Y" type="range" min="-100" max="100" step="1" value="0" data-crop-slider="${esc(field.name)}"></label></div>${field.help?`<small>${esc(field.help)}</small>`:''}</label>`;
    return `<label class="form-field file-picker"><span>${esc(field.label)}</span>${field.preview?`<img src="${esc(field.preview)}" alt="">`:''}<input ${common} type="file" accept="${esc(field.accept||'image/*')}">${field.help?`<small>${esc(field.help)}</small>`:''}</label>`;
  }
  return `<label class="form-field"><span>${esc(field.label)}</span><input ${common} type="${field.type||'text'}" value="${esc(value)}" placeholder="${esc(field.placeholder||'')}" ${field.min!=null?`min="${field.min}"`:''} ${field.step!=null?`step="${field.step}"`:''} ${field.inputmode?`inputmode="${field.inputmode}"`:''}>${field.help?`<small>${esc(field.help)}</small>`:''}</label>`;
}
let modalSubmitHandler=null, modalExtraHandler=null, modalSubmitting=false;
let modalFocusSession=null,modalFocusTimer=null;
const MODAL_FOCUS_SELECTOR='button, input, select, textarea, a[href], summary, [contenteditable="true"], [tabindex]';
function modalDeepActive(){
  let target=document.activeElement;
  while(target?.shadowRoot?.activeElement)target=target.shadowRoot.activeElement;
  return target;
}
function modalCanFocus(target){
  if(!target?.isConnected||typeof target.focus!=='function'||target.disabled||target.matches?.(':disabled')||!target.getClientRects().length)return false;
  // contenteditable is a native tab stop even when its DOM tabIndex is -1.
  if(target.tabIndex<0&&!(target.isContentEditable&&!target.hasAttribute?.('tabindex')))return false;
  for(let parent=target;parent;parent=parent.parentElement||parent.getRootNode()?.host){
    if(parent.hidden||parent.inert)return false;
  }
  const visibility=target.ownerDocument.defaultView.getComputedStyle(target).visibility;
  return visibility!=='hidden'&&visibility!=='collapse';
}
function modalTabStops(){
  return [...$('#modalBackdrop').querySelectorAll(MODAL_FOCUS_SELECTOR)].filter(modalCanFocus);
}
function focusInModal(target){
  if(modalCanFocus(target))target.focus({preventScroll:true});
  else modalTabStops()[0]?.focus({preventScroll:true});
}
function captureModalFocus(){
  if(modalFocusSession)return;
  const target=modalDeepActive(),id=target?.id||'';
  const data=[...(target?.attributes||[])].filter(a=>a.name.startsWith('data-')).map(a=>[a.name,a.value]);
  const backgrounds=['#app','#categoryLayer','#welcome'].map(sel=>$(sel)).filter(Boolean).map(el=>[el,el.inert]);
  modalFocusSession={target,id,data,backgrounds};
  for(const [el] of backgrounds)el.inert=true;
}
function restoreModalFocus(){
  const session=modalFocusSession;modalFocusSession=null;
  if(!session)return;
  for(const [el,previous] of session.backgrounds)if(el.isConnected)el.inert=previous;
  function restore(){
    if(!$('#modalBackdrop').hidden)return;
    const candidate=modalCanFocus(session.target)?session.target:session.id&&document.getElementById(session.id);
    if(modalCanFocus(candidate)){candidate.focus({preventScroll:true});return;}
    // Many successful saves replace the opener DOM. Find the same visible
    // action by its data attributes, without moving to any hidden duplicate.
    if(session.data.length){
      const replacement=[...document.querySelectorAll(MODAL_FOCUS_SELECTOR)].find(el=>session.data.every(([name,value])=>el.getAttribute(name)===value)&&modalCanFocus(el));
      if(replacement){replacement.focus({preventScroll:true});return;}
    }
    const fallback=[$('#categoryLayerClose'),$('#closeOverlayBtn'),$('#primaryNav [aria-current="page"]'),$('#settingsBtn')].find(modalCanFocus);
    fallback?.focus({preventScroll:true});
  }
  restore();
  // A caller can synchronously navigate/rerender immediately after closing.
  // Don't steal a deliberately moved focus or reopen a now-hidden modal.
  requestAnimationFrame(()=>{if(!modalCanFocus(modalDeepActive()))restore();});
}
function bindModalKeyboard(){
  document.addEventListener?.('keydown',e=>{
    if($('#modalBackdrop').hidden)return;
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();
      if(!modalSubmitting)closeModal();
      return;
    }
    if(e.key!=='Tab')return;
    const stops=modalTabStops(),active=modalDeepActive(),first=stops[0],last=stops.at(-1);
    if(!first){e.preventDefault();return;}
    if(!stops.includes(active)||(!e.shiftKey&&active===last)||(e.shiftKey&&active===first)){
      e.preventDefault();focusInModal(e.shiftKey?last:first);
    }
  },true);
  document.addEventListener?.('focusin',e=>{
    const backdrop=$('#modalBackdrop');
    if(!backdrop.hidden&&!backdrop.contains(e.target))focusInModal();
  },true);
}
function openModal(title,fields,onSubmit,{submitLabel='Сохранить',extraAction=null}={}){
  captureModalFocus();
  $('#modalBackdrop').classList.remove('expense-picker-modal');$('#modalBody').onclick=null;$('#modalBody').onchange=null;$('#modalBody').oninput=null;$('#modalSubmit').hidden=false;$('#modalSubmit').disabled=false;
  $('#modalTitle').textContent=title;$('#modalBody').innerHTML=fields.map(fieldHtml).join('')+(extraAction?`<button type="button" id="modalExtra" class="danger-button">${esc(extraAction.label)}</button>`:'');$('#modalSubmit').textContent=submitLabel;$('#modalBackdrop').hidden=false;document.body.classList.add('modal-open');modalSubmitHandler=onSubmit;modalExtraHandler=extraAction?.handler||null;
  clearTimeout(modalFocusTimer);
  // Retain forms' existing initial input focus; a modal with no first field
  // still needs a keyboard entry point. Explicit focus by callers wins.
  modalFocusTimer=setTimeout(()=>{
    const backdrop=$('#modalBackdrop');
    if(backdrop.hidden||backdrop.contains(modalDeepActive()))return;
    focusInModal(backdrop.classList.contains('nutrition-picker-modal')?null:$('#modalBody input:not([type="checkbox"]), #modalBody select'));
  },40);
}
function closeModal(){
  if(diaryDirty&&!confirm('Закрыть запись без сохранения изменений?'))return;
  clearTimeout(modalFocusTimer);diaryDirty=false;$('#modalBackdrop').classList.remove('diary-modal','expense-picker-modal');$('#modalBackdrop').hidden=true;document.body.classList.remove('modal-open');modalSubmitHandler=null;modalExtraHandler=null;
  restoreModalFocus();
}
function formValues(form){const result={};form.querySelectorAll('[name]').forEach(el=>{if(el.type==='radio'){if(el.checked)result[el.name]=el.value;return;}result[el.name]=el.hasAttribute('data-money-optional')&&!el.value.trim()?null:el.hasAttribute('data-money')?parseMoney(el.value):el.type==='checkbox'?el.checked:el.type==='file'?el.files?.[0]||null:el.value;});form.querySelectorAll('[data-rich-editor]').forEach(el=>{result[el.dataset.richEditor]=cleanDiaryHtml(el.innerHTML);});return result;}
async function updateCropPreview(root,name){
  const preview=root.querySelector(`[data-crop-preview="${name}"]`);
  const input=root.querySelector(`[data-crop-input="${name}"]`);
  const controls=root.querySelector(`[data-crop-controls="${name}"]`);
  if(!preview)return;
  const file=input?.files?.[0];
  const zoom=Math.max(1,num(root.querySelector(`[name="${name}Zoom"]`)?.value)||1);
  const x=num(root.querySelector(`[name="${name}X"]`)?.value)||0;
  const y=num(root.querySelector(`[name="${name}Y"]`)?.value)||0;
  if(file){
    if(controls)controls.hidden=false;
    const dataUrl=await imageToDataUrl(file,176,{cropSquare:true,zoom,offsetX:x,offsetY:y});
    preview.style.backgroundImage=`url("${dataUrl}")`;
  }
  preview.style.backgroundSize='cover';
  preview.style.backgroundPosition='center';
}

function openMonthCalendar(){
  if(state.settings.salaryMode==='manual')return generalModal();
  const key=selectedPeriod().key;
  let startDay=state.settings.salaryDay;
  openModal('Даты периода · '+periodTitle(key),[],async ()=>{
    state.settings.salaryDay=startDay;
    await commit();closeModal();
  });
  const body=$('#modalBody');
  function draw(){
    const first=new Date(key+'-01T12:00:00');
    const offset=(first.getDay()+6)%7;
    const days=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
    body.innerHTML=`<p class="period-calendar-label">Начало каждого бюджетного месяца</p><div class="period-calendar">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(day=>`<small>${day}</small>`).join('')}${'<span></span>'.repeat(offset)}${Array.from({length:days},(_,i)=>`<button type="button" data-period-day="${i+1}" aria-pressed="${i+1===startDay}">${i+1}</button>`).join('')}</div><p aria-live="polite">${formatPeriodRange(key,startDay)}</p>`;
    body.querySelector('.period-calendar').onclick=event=>{
      const button=event.target.closest('[data-period-day]');
      if(!button||button.disabled)return;
      startDay=Number(button.dataset.periodDay);draw();
      body.querySelector('[aria-pressed="true"]').focus();
    };
  }
  draw();
}
function openPeriodEditor(){const p=selectedPeriod(),saving=savingsMonthPlan(state,p.key),explicitSaving=state.savingsPlanning?.monthly?.[p.key], utility=p.passThroughs?.[0]||{amount:120};openModal(`Параметры · ${periodTitle(p.key)}`,[
  {name:'salary',label:'Зарплата, BYN',type:'money',value:p.salary},
  {name:'extra',label:'Дополнительный доход, BYN',type:'money',value:p.extraIncome},
  {name:'cash',label:'Отдельно отложено / наличные, BYN',type:'money',value:p.cashNow},
  {name:'housingPlan',label:`${mandatoryLabel('housing')} — план, BYN`,type:'money',value:p.envelopeAllocations?.housing??p.mandatory.housingPlan},
  {name:'housingSpent',label:`${mandatoryLabel('housing')} — оплачено, BYN`,type:'money',value:p.mandatory.housingSpent},
  {name:'piggyGoal',label:'Цель прироста Копилочки за месяц, BYN',type:'money',min:0,value:p.piggyGoalByn||'',placeholder:'Необязательно',help:'Цель для сравнения с прогнозом. Деньги остаются свободными.'},
  {name:'savingsUsd',label:`${sectionLabel('savings')} — план, $`,type:'money',value:explicitSaving&&saving.currency==='usd'?saving.plan:p.mandatory.savingsPlanUsd},
  {name:'savingsByn',label:`${sectionLabel('savings')} — план, BYN`,type:'money',value:explicitSaving?saving.budgetByn:p.mandatory.savingsPlanByn??0,help:'Бюджет пополнения в BYN. Для плана USD — бюджет обмена, без второго списания.'},
  {name:'utilities',label:'Коммунальные из аванса, BYN',type:'money',value:utility.amount},
  {name:'utilitiesPaid',label:'Коммунальные оплачены',type:'checkbox',value:!!utility.paid},
  {name:'note',label:'Комментарий',type:'textarea',value:p.note}
],async v=>{
  if(explicitSaving)setSavingsMonthPlan(state,p.key,{currency:saving.currency,amount:saving.currency==='usd'?v.savingsUsd:v.savingsByn,budgetByn:saving.currency==='usd'?v.savingsByn:undefined});
  const oldSalary=num(p.salary),oldExtraIncome=num(p.extraIncome),oldIncome=periodIncome(p), oldHousing=num(p.mandatory.housingSpent);
  p.salary=num(v.salary);p.extraIncome=num(v.extra);p.cashNow=num(v.cash);p.mandatory.housingPlan=num(v.housingPlan);if(num(v.housingPlan)>0)p.housingHidden=false;(p.envelopeAllocations??={}).housing=num(v.housingPlan);p.mandatory.housingSpent=num(v.housingSpent);
  if(v.piggyGoal!=null)p.piggyGoalByn=Math.max(0,wholePayment(v.piggyGoal));
  p.mandatory.savingsPlanUsd=num(v.savingsUsd);p.mandatory.savingsPlanByn=num(v.savingsByn);p.passThroughs=[{...(p.passThroughs?.[0]||{id:`${p.key}-utilities`,name:'Коммунальные',dueDay:25}),amount:num(v.utilities),paid:v.utilitiesPaid,note:'Аванс приходит и сразу уходит'}];p.note=v.note;
  const operationDate=toISODate(periodStart(p.key,state.settings));
  const incomeTransaction=recordAccountDelta(periodIncome(p)-oldIncome,{type:'income',date:operationDate,periodKey:p.key,note:`Доход · ${periodTitle(p.key)}`,linkedId:`income:${p.key}`});
  if(incomeTransaction){incomeTransaction.previousSalary=oldSalary;incomeTransaction.previousExtraIncome=oldExtraIncome;incomeTransaction.salaryDelta=roundMoney(p.salary-oldSalary);incomeTransaction.extraIncomeDelta=roundMoney(p.extraIncome-oldExtraIncome);if(incomeTransaction.extraIncomeDelta&&p.key===accountPeriodKey())incomeTransaction.extraIncomeDate=todayISO();}
  recordAccountDelta(-(num(p.mandatory.housingSpent)-oldHousing),{type:'expense',date:todayISO(),periodKey:p.key,categoryId:'mandatory:housing',note:mandatoryLabel('housing')});
  await commit();closeModal();
});}
function saveCarryover(period,amount){
  return confirmPeriodCarryover(state,period,amount);
}

async function maybeAskCarryover({force=false}={}){
  const period=currentPeriod();
  if(!state.settings.carryoverStartPeriod){
    state.settings.carryoverStartPeriod=period.key;
    await commit(false,{undoable:false});
    return;
  }
  if(period.key<=state.settings.carryoverStartPeriod||period.carryoverConfirmed||(!force&&period.carryoverPrompted)||!$('#modalBackdrop').hidden)return;
  const firstPrompt=!period.carryoverPrompted;
  period.carryoverPrompted=true;
  const forecast=financialMonthForecast(state,period.key);
  const fields=[{name:'amount',label:'Остаток на счетах, BYN',type:'money',min:0,value:Math.max(0,forecast.carry),required:true,
    help:'Копилочка уже учтена. Накопления и подушка считаются отдельно.'}];
  openModal('Сколько перенести с прошлого месяца?',fields,async values=>{
    saveCarryover(period,values.amount);
    await commit();closeModal();
  },{submitLabel:'Начать период'});
  if(firstPrompt)try{await commit(false,{undoable:false});}catch{/* Keep the prompt dismissed for this session if storage is unavailable. */}
}

function openBalanceEditor(){
  const p=selectedPeriod();
  openModal('Копилочка · '+periodTitle(p.key),[
    {name:'balance',label:'Свободный остаток, BYN',type:'money',min:null,required:true,value:freeAfterPlans(p),help:'Разница сохранится в истории как корректировка.'},
    {name:'cash',label:'Отдельно отложено / наличные, BYN',type:'money',value:p.cashNow},
    {name:'note',label:'Комментарий',value:'Сверка свободного остатка'}
  ],async v=>{syncPeriodAutoClosedWeeks(p);p.cashNow=num(v.cash);reconcileSpendable(p,v.balance,{date:periodOperationDate(p),note:v.note.trim()||'Корректировка свободного остатка'});await commit();closeModal();});
}
function quickExpenseModal(categoryId=null){
  if(categoryById(categoryId)?.kind==='food'){foodExpenseModal(null,currentPeriod().key);return;}
  const categories=[...state.categories].sort((a,b)=>a.order-b.order);
  if(!categories.length){toast('Сначала добавь категорию');return;}
  openModal(categoryId?'Трата · '+(categoryCaption(categoryById(categoryId))||'Категория'):'Новый расход',[
    {name:'amount',label:'Сумма, BYN',type:'money',min:0.01,required:true},
    {name:'category',label:'Категория',type:'select',value:categoryId||categories[0].id,options:categories.map(category=>({value:category.id,label:category.kind==='pet'||category.kind==='gift'?`${categoryCaption(category)} — из конверта`:categoryCaption(category)}))}
  ],async values=>{
    const amount=roundMoney(num(values.amount));
    const category=categoryById(values.category);
    if(amount<=0){toast('Введи сумму расхода');return;}
    if(!category){toast('Выбери категорию');return;}
    const period=currentPeriod();
    if(category.kind==='gift'){
      state.gifts.transactions.push({id:uid(),type:'spend',amountByn:amount,date:todayISO(),periodKey:period.key,note:'Быстрый расход'});
      await commit();closeModal();toast(`${formatByn(amount)} · ${categoryCaption(category)}`);return;
    }
    if(category.kind==='food')addFoodExpense(amount,todayISO());
    else{
      period.categoryBudgets[category.id]=period.categoryBudgets[category.id]||{plan:0,spent:0};
      period.categoryBudgets[category.id].spent=roundMoney(num(period.categoryBudgets[category.id].spent)+amount);
      recordAccountDelta(-amount,{type:'expense',date:todayISO(),periodKey:period.key,categoryId:category.id,note:category.name});
    }
    await commit();
    closeModal();
    toast(`${formatByn(amount)} · ${categoryCaption(category)}`);
  },{submitLabel:'Учесть расход'});
}
function openMandatoryEditor(kind){if(!['housing','payment'].includes(kind))return;const p=selectedPeriod();if(kind==='payment'&&state.payments.filter(item=>item.periodKey===p.key).length>1){showPeriodLayer(p,{panel:'payments'});return;}const pay=state.payments.find(item=>item.periodKey===p.key)||{id:uid(),periodKey:p.key,title:'',planned:0,paid:0,note:''};const config={housing:{title:mandatoryLabel('housing'),plan:mandatoryEnvelope(p,'housing',num(p.mandatory.housingPlan),num(p.mandatory.housingSpent)).allocated,spent:p.mandatory.housingSpent},payment:{title:sectionLabel('payments'),plan:pay.planned,spent:pay.paid}}[kind];let detailedSpent=num(config.spent);openModal(config.title,[{name:'name',label:'Название',value:config.title},{name:'plan',label:'Потратить в этом месяце, BYN',type:'money',whole:kind==='payment',value:kind==='payment'?wholePayment(config.plan):config.plan},{name:'spent',label:'Потрачено, BYN',type:'money',whole:kind==='payment',value:kind==='payment'?wholePayment(config.spent):config.spent},{name:'fullSpent',label:'Вся сумма потрачена',type:'checkbox',value:isEnvelopeFullySpent(p,'mandatory:'+kind)}],async v=>{const oldSpent=num(config.spent),newActual=v.fullSpent?detailedSpent:num(v.spent);setEnvelopeFullySpent(p,'mandatory:'+kind,!!v.fullSpent);if(kind!=='payment')(p.envelopeAllocations??={})[kind]=num(v.plan);if(kind==='payment')setSectionLabel('payments',v.name);else setMandatoryLabel(kind,v.name);if(kind==='housing'){p.mandatory.housingPlan=num(v.plan);p.mandatory.housingSpent=newActual}else if(kind==='payment'){if(!state.payments.includes(pay))state.payments.push(pay);pay.planned=editedPayment(v.plan,pay.planned);pay.paid=editedPayment(newActual,oldSpent)}const newSpent=kind==='housing'?num(p.mandatory.housingSpent):num(pay.paid);recordAccountDelta(-(newSpent-oldSpent),{type:'expense',date:todayISO(),periodKey:p.key,categoryId:`mandatory:${kind}`,linkedId:kind==='payment'?`payment:${pay.id}`:'',note:v.name.trim()||config.title});await commit();closeModal();});
  if(typeof document!=='undefined'){
    const body=$('#modalBody'),amount=body.querySelector('[name=spent]'),all=body.querySelector('[name=fullSpent]'),plan=body.querySelector('[name=plan]');
    const update=()=>{if(!amount||!all)return;if(all.checked){if(!amount.readOnly)detailedSpent=num(amount.value);amount.value=plan.value;amount.readOnly=true;}else{if(amount.readOnly)amount.value=detailedSpent;amount.readOnly=false;}};
    update();body.onchange=e=>{if(e.target===all||e.target===plan)update();};
  }
}

const iconOptions=['wallet','home','calendar','piggy','paw','bag','money','utensils','dumbbell','sparkles','heart','shirt','gift','ticket','palette','shield'].map(i=>({label:i,value:i}));
const colorOptions=[
  ['Молочный','#ffffff'],['Графит','#202820'],['Лайм','#c5ec63'],['Мята','#9de3c3'],
  ['Лаванда','#d0b9f5'],['Персик','#ffc69a'],['Небо','#b0d8ff'],['Песок','#ded4b5'],
  ['Роза','#f3bdcd'],['Шалфей','#b2d0b5'],['Лимон','#f3df91'],['Облако','#e1e6eb']
].map(([label,value])=>({label,value}));
function navIconModal(id){
  const item=menuIconItem(id);if(!item)return;
  const isSettings=id==='settings';
  const settings=navIconSettings(), current=settings[id]||{};
  const fields=[...(isSettings?[]:[{name:'name',label:'Название',value:sectionLabel(item.id)}]),{name:'icon',label:'Стандартная иконка',type:'select',value:current.icon||item.icon,options:iconOptions},{name:'image',label:'Своя картинка',type:'file',crop:true,preview:current.image||'',accept:'image/png,image/jpeg,image/webp,image/*',help:'PNG с прозрачным фоном сохранится вместе с альфа-каналом. После выбора файла можно вручную настроить кроп.'}];
  openModal(isSettings?'Кнопка настроек':`Раздел: ${sectionLabel(item.id)}`,fields,async v=>{
    if(!isSettings)setSectionLabel(id,v.name);
    const image=v.image?await imageToDataUrl(v.image,160,cropOptions(v,'image')):current.image||'';
    settings[id]={icon:v.icon||item.icon,image};
    if(settings[id].icon===item.icon&&!settings[id].image)delete settings[id];
    const linkedCategory=state.categories?.find(c=>c.id===id&&['food','pet'].includes(c.kind));
    if(linkedCategory){linkedCategory.icon=v.icon||linkedCategory.icon;linkedCategory.iconImage=image||'';}
    await commit();closeModal();
  },{extraAction:current.icon||current.image?{label:'Сбросить иконку',handler:async()=>{delete settings[id];await commit();closeModal();}}:null});
}
function petAvatarModal(){
  openModal('Аватар питомца',[{name:'avatar',label:'Картинка питомца',type:'file',crop:true,preview:state.pet.avatarImage||'./icons/universal/04-avatar/pet-avatar.png',accept:'image/png,image/jpeg,image/webp,image/*',help:'Можно загрузить новую картинку, настроить кроп или сбросить к стандартной.'}],async v=>{if(v.avatar)state.pet.avatarImage=await imageToDataUrl(v.avatar,512,cropOptions(v,'avatar'));await commit();closeModal();},{extraAction:state.pet.avatarImage?{label:'Вернуть стандартную картинку',handler:async()=>{state.pet.avatarImage='';await commit();closeModal();}}:null});
}
function openCategoryEditor(id){
  const c=categoryById(id), p=selectedPeriod(), b=categoryBudget(p,c);const deletable=!['food','pet'].includes(c.kind);
  const fields=[{name:'name',label:'Название',value:c.name},{name:'plan',label:'Отложено в конверт, BYN',type:'money',value:envelopeSummary(p,c).allocated},{name:'icon',label:'Иконка',type:'select',value:c.icon,options:iconOptions},{name:'iconImage',label:'Своя иконка',type:'file',crop:true,preview:c.iconImage||'',help:'Загруженная картинка заменит выбранную иконку. После выбора файла можно вручную настроить кроп.'},{name:'color',label:'Цвет',type:'palette',value:c.color,options:colorOptions},{name:'visible',label:'Показывать категорию',type:'checkbox',value:c.visible}];
  openModal('Категория',fields,async v=>{
    c.name=v.name.trim()||c.name;
    if(['food','pet'].includes(c.kind))setSectionLabel(c.id,c.name);
    c.icon=v.icon;c.color=v.color;c.visible=v.visible;
    if(v.iconImage)c.iconImage=await imageToDataUrl(v.iconImage,256,cropOptions(v,'iconImage'));
    if(['food','pet'].includes(c.kind)){
      const item=navDefaults.find(x=>x.id===c.id);
      navIconSettings()[c.id]={icon:c.icon||item?.icon,image:c.iconImage||''};
      if(navIconSettings()[c.id].icon===item?.icon&&!navIconSettings()[c.id].image)delete navIconSettings()[c.id];
    }
    const plan=num(v.plan);
    setEnvelopeAllocation(p,c,plan);
    await commit();closeModal();
  },{extraAction:deletable?{label:'Удалить категорию',handler:async()=>{if(await deleteBudgetCategory(id))closeModal();}}:null});
}

function openNewCategory(){openModal('Новая категория',[{name:'name',label:'Название',required:true},{name:'plan',label:'Отложено в конверт, BYN',type:'money',value:0},{name:'icon',label:'Иконка',type:'select',value:'wallet',options:iconOptions},{name:'iconImage',label:'Своя иконка',type:'file',crop:true,help:'Можно загрузить свою картинку и вручную настроить кроп.'},{name:'color',label:'Цвет',type:'palette',value:'#C8E4E8',options:colorOptions}],async v=>{const id=`category-${uid()}`;const order=Math.max(0,...state.categories.map(c=>c.order))+1;state.categories.push({id,name:v.name.trim()||'Новая категория',icon:v.icon,iconImage:v.iconImage?await imageToDataUrl(v.iconImage,256,cropOptions(v,'iconImage')):'',color:v.color,kind:'monthly',order,visible:true});Object.values(state.periods).forEach(period=>{period.categoryBudgets[id]={plan:period.key===selectedPeriodKey?num(v.plan):0,spent:0}});if(num(v.plan)>0){const ids=monthCategoryIds(selectedPeriod());if(!ids.includes(id))ids.push(id);}await commit();closeModal();});}

function savingsModal(type){
 const period=selectedPeriod();
 openModal(type==='deposit'?'Перевести в накопления':'Вернуть из накоплений',[
  {name:'currency',label:'Валюта накоплений',type:'select',value:'usd',options:[{value:'usd',label:'USD'},{value:'byn',label:'BYN'}]},
  {name:'amount',label:'Сумма в выбранной валюте',type:'money',min:0,required:true},
  {name:'accountByn',label:type==='deposit'?'Списать с обычного счета, BYN':'Вернуть на обычный счет, BYN',type:'money',min:0,help:'Для BYN приложение возьмет ту же сумму. Для USD укажи реальную сумму обмена в BYN.'},
  {name:'period',label:'Месяц бюджета',type:'month',required:true,value:period.key,help:'Перевод и запись в истории относятся к этому месяцу.'},
  {name:'date',label:'Дата',type:'date',value:todayISO()},
  {name:'note',label:'Комментарий',value:''}
 ],async v=>{
  const currency=v.currency==='byn'?'byn':'usd',amount=num(v.amount),accountAmount=currency==='byn'?amount:num(v.accountByn);
  if(amount<=0){toast('Введи сумму');return;}
  if(accountAmount<=0){toast('Введи изменение обычного счета в BYN');return;}
  if(type==='withdraw'){
    const available=currency==='byn'?savingsBalanceByn(state):savingsBalanceUsd(state);
    if(amount>available){toast('В накоплениях доступно '+(currency==='byn'?formatByn(Math.max(0,available)):formatUsd(Math.max(0,available)))+'. Введи меньшую сумму.');return;}
  }
  const key=v.period??period.key;
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)){toast('Выбери месяц бюджета');return;}
  ensurePeriod(state,key);
  const date=v.date||todayISO(),note=v.note.trim()||`${type==='deposit'?'В накопления':'Из накоплений'} ${currency.toUpperCase()}`;
  const transaction={id:uid(),type,currency,amountUsd:currency==='usd'?amount:0,amountByn:currency==='byn'?amount:0,accountAmountByn:accountAmount,exchangeRate:currency==='usd'?roundMoney(accountAmount/amount):1,date,note,periodKey:key};
  const accountTransaction=recordAccountDelta(type==='deposit'?-accountAmount:accountAmount,{type:type==='deposit'?'transfer_out':'transfer_in',date,periodKey:key,note,linkedId:`savings:${transaction.id}`});
  transaction.accountTransactionId=accountTransaction.id;
  state.savings.push(transaction);
  await commit();closeModal();
 });
}
function savingsPeriodModal(id){
 const transaction=state.savings.find(t=>t.id===id);
 if(!transaction)return;
 const linked=state.account.transactions.filter(t=>t.id===transaction.accountTransactionId||t.linkedId===`savings:${id}`);
 if(!linked.length){toast('У этой записи нет связанного перевода бюджета');return;}
 openModal('Месяц перевода',[
  {name:'period',label:'Месяц бюджета',type:'month',required:true,value:savingsTransactionPeriodKey(state,transaction),help:'Перенос сохраняет сумму, дату и баланс накоплений. Списание и история переходят в выбранный месяц.'}
 ],async v=>{
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(v.period)){toast('Выбери месяц бюджета');return;}
  ensurePeriod(state,v.period);
  transaction.periodKey=v.period;
  for(const entry of linked)entry.periodKey=v.period;
  await commit();closeModal();
 });
}

function safetyModal(){openModal('Подушка безопасности',[
  {name:'amount',label:'Сумма в сейфе, USD',type:'money',min:0,value:state.safety.amountUsd},
  {name:'accountByn',label:'Изменение обычного счета, BYN',type:'money',min:0,help:'Укажи реальные BYN перевода. Подушка учитывается отдельно от Копилочки.'},
  {name:'goal',label:'Цель, USD',type:'money',min:0,value:state.safety.goalUsd||0},
  {name:'icon',label:'Иконка',type:'select',value:state.safety.icon||'shield',options:iconOptions},
  {name:'iconImage',label:'Своя иконка сейфа',type:'file',crop:true,preview:state.safety.iconImage||'',help:'Картинка будет обрезана в квадрат без потери прозрачности, кроп можно настроить вручную.'}
],async v=>{
  const oldAmount=num(state.safety.amountUsd),newAmount=num(v.amount),difference=roundMoney(newAmount-oldAmount),accountAmount=num(v.accountByn);
  if(difference!==0&&accountAmount<=0){toast('Введи изменение обычного счета в BYN');return;}
  state.safety.amountUsd=newAmount;state.safety.goalUsd=num(v.goal);state.safety.icon=v.icon||'shield';
  if(v.iconImage)state.safety.iconImage=await imageToDataUrl(v.iconImage,256,cropOptions(v,'iconImage'));
  if(difference!==0){
    const transaction={id:uid(),type:difference>0?'topup':'spend',amountUsd:Math.abs(difference),accountAmountByn:accountAmount,date:todayISO(),note:'Подушка безопасности'};
    const key=accountPeriodKey(transaction.date),period=ensurePeriod(state,key);
    const accountTransaction=recordAccountDelta(difference>0?-accountAmount:accountAmount,{type:difference>0?'transfer_out':'transfer_in',date:transaction.date,periodKey:key,categoryId:'',note:transaction.note,linkedId:`safety:${transaction.id}`});
    transaction.accountTransactionId=accountTransaction?.id||'';state.safety.transactions.push(transaction);
  }
  await commit();closeModal();
},{extraAction:state.safety.iconImage?{label:'Сбросить свою иконку',handler:async()=>{state.safety.iconImage='';await commit();closeModal();}}:null});}
function exchangeSavingsBynModal(){
  const byn=savingsBalanceByn(state);
  if(byn<=0)return;
  openModal('Обмен BYN в USD',[{name:'usd',label:'Сколько USD куплено',type:'money',min:0,required:true},{name:'date',label:'Дата',type:'date',value:todayISO()},{name:'note',label:'Комментарий',value:'Обмен накоплений BYN в USD'}],async v=>{
    const usd=num(v.usd), date=v.date||todayISO(), note=v.note.trim()||'Обмен накоплений BYN в USD';
    if(usd<=0){toast('Введи сумму USD');return;}
    const exchangeRate=byn/usd, exchangeId=uid(), periodKey=accountPeriodKey(date);
    state.savings.push({id:uid(),type:'withdraw',currency:'byn',amountUsd:0,amountByn:byn,accountAmountByn:0,exchangeRate,exchangeId,periodKey,date,note});
    state.savings.push({id:uid(),type:'deposit',currency:'usd',amountUsd:usd,amountByn:0,accountAmountByn:0,exchangeRate,exchangeId,periodKey,date,note});
    await commit();closeModal();toast('BYN обменяны в USD');
  });
}
function canRemoveSavings(ids){
  const candidate={...state,savings:state.savings.filter(t=>!ids.includes(t.id))};
  if(savingsBalanceUsd(candidate)<Math.min(0,savingsBalanceUsd(state))||savingsBalanceByn(candidate)<Math.min(0,savingsBalanceByn(state))){toast('Эти накопления уже потрачены или обменены. Сначала отмени связанные траты или обмен.');return false;}
  return true;
}
function deleteSavingsOperation(id){
  const transaction=state.savings.find(t=>t.id===id);
  if(!transaction)return false;
  const ids=state.savings.filter(t=>transaction.exchangeId?t.exchangeId===transaction.exchangeId:t.id===id).map(t=>t.id);
  if(!canRemoveSavings(ids))return false;
  if(transaction.accountTransactionId){if(!deleteAccountOperation(transaction.accountTransactionId))return false;}
  else state.savings=state.savings.filter(t=>!ids.includes(t.id));
  if(transaction.purchaseId){const purchase=state.purchases.find(item=>item.id===transaction.purchaseId);if(purchase){purchase.completed=false;delete purchase.completedAt;delete purchase.paidFrom;}}
  return true;
}
function petTransactionModal(type){openModal(type==='topup'?'Перевести питомцу':'Потратить из баланса питомца',[{name:'amount',label:'Сумма, BYN',type:'money',min:0,required:true},{name:'date',label:'Дата',type:'date',value:todayISO()},{name:'note',label:'Комментарий',value:''}],async v=>{const amount=num(v.amount),date=v.date||todayISO();if(amount<=0){toast('Введи сумму');return;}const tx={id:uid(),type,amountByn:amount,date,periodKey:accountPeriodKey(date),note:v.note.trim()};state.pet.balanceByn=roundMoney(petBalanceByn(state)+(type==='topup'?amount:-amount));if(type==='topup'){const key=accountPeriodKey(date),p=ensurePeriod(state,key);p.categoryBudgets.pet=p.categoryBudgets.pet||{plan:0,spent:0};p.categoryBudgets.pet.spent=roundMoney(num(p.categoryBudgets.pet.spent)+amount);tx.budgetPeriodKey=key;const accountTransaction=recordAccountDelta(-amount,{type:'transfer_out',date,periodKey:key,categoryId:'pet',note:tx.note||sectionLabel('pet'),linkedId:`pet:${tx.id}`});tx.accountTransactionId=accountTransaction?.id||'';}state.pet.transactions.push(tx);await commit();closeModal();});}
function rollbackCompletedNeed(item){
  const transactions=state.pet.transactions.filter(t=>t.needId===item.id);
  state.pet.balanceByn=roundMoney(petBalanceByn(state)+transactions.reduce((sum,t)=>sum+num(t.amountByn),0));
  state.pet.transactions=state.pet.transactions.filter(t=>t.needId!==item.id);
  item.completed=false;
}
function needModal(item=null){openModal(item?'План питомца':'Добавить для питомца',[{name:'name',label:'Что нужно',value:item?.name||'',required:true},{name:'cost',label:'Стоимость, BYN',type:'money',value:item?.costByn||0},{name:'due',label:'Срок',type:'date',value:item?.dueDate||''},{name:'note',label:'Комментарий',value:item?.note||''}],async v=>{if(item){if(item.completed&&num(v.cost)!==num(item.costByn))rollbackCompletedNeed(item);item.name=v.name;item.costByn=num(v.cost);item.dueDate=v.due;item.note=v.note}else state.pet.needs.push({id:uid(),periodKey:petViewPeriod().key,name:v.name,costByn:num(v.cost),dueDate:v.due,note:v.note,completed:false});await commit();closeModal();},{extraAction:item?{label:'Удалить',handler:async()=>{rollbackCompletedNeed(item);state.pet.needs=state.pet.needs.filter(n=>n.id!==item.id);await commit();closeModal();}}:null});}
function giftTransactionModal(type){openModal(type==='topup'?'Перевести в конверт подарков':'Потратить из конверта подарков',[{name:'amount',label:'Сумма, BYN',type:'money',min:0,required:true},{name:'date',label:'Дата',type:'date',value:todayISO()},{name:'note',label:'Комментарий',value:''}],async v=>{const amount=num(v.amount),date=v.date||todayISO();if(amount<=0){toast('Введи сумму');return;}const transaction={id:uid(),type,amountByn:amount,date,periodKey:accountPeriodKey(date),note:v.note.trim()};if(type==='topup'){const key=accountPeriodKey(date),period=ensurePeriod(state,key);period.categoryBudgets.gifts=period.categoryBudgets.gifts||{plan:0,spent:0};period.categoryBudgets.gifts.spent=roundMoney(num(period.categoryBudgets.gifts.spent)+amount);transaction.budgetPeriodKey=key;const accountTransaction=recordAccountDelta(-amount,{type:'transfer_out',date,periodKey:key,categoryId:'gifts',note:transaction.note||'Конверт подарков',linkedId:`gifts:${transaction.id}`});transaction.accountTransactionId=accountTransaction?.id||'';}state.gifts.transactions.push(transaction);await commit();closeModal();});}
function rollbackCompletedGift(item){
  state.gifts.transactions=state.gifts.transactions.filter(t=>t.giftPlanId!==item.id);
  item.completed=false;
}
function giftModal(item=null){const recipients=[...new Set([...(state.gifts.recipients||[]),'Близким','Семье','Другому'])];openModal(item?'Подарок':'Новый подарок',[{name:'name',label:'Название',value:item?.name||'',required:true},{name:'recipient',label:'Кому',type:'select',value:item?.recipient||recipients[0],options:recipients.map(r=>({value:r,label:r}))},{name:'recipientCustom',label:'Другой получатель',value:'',help:'Заполни, если нужно добавить новый пресет.'},{name:'cost',label:'Стоимость, BYN',type:'money',value:item?.costByn||0},{name:'color',label:'Цвет карточки',type:'palette',value:item?.color||'#FBC9AE',options:colorOptions},{name:'link',label:'Ссылка',value:item?.link||''},{name:'image',label:'Изображение',type:'file',preview:item?.imageDataUrl||'',help:'Можно прикрепить фото или скрин подарка.'},{name:'note',label:'Комментарий',value:item?.note||''}],async v=>{const recipient=(v.recipientCustom||'').trim()||v.recipient;if(!state.gifts.recipients.includes(recipient))state.gifts.recipients.push(recipient);const imageDataUrl=v.image?await imageToDataUrl(v.image):item?.imageDataUrl||'';if(item){if(item.completed&&num(v.cost)!==num(item.costByn))rollbackCompletedGift(item);item.name=v.name;item.recipient=recipient;item.costByn=num(v.cost);item.color=v.color;item.link=v.link;item.note=v.note;item.imageDataUrl=imageDataUrl}else state.gifts.plans.push({id:uid(),periodKey:selectedPeriod().key,name:v.name,recipient,costByn:num(v.cost),color:v.color,link:v.link,note:v.note,imageDataUrl,completed:false});await commit();closeModal();},{extraAction:item?{label:'Удалить подарок',handler:async()=>{rollbackCompletedGift(item);state.gifts.plans=state.gifts.plans.filter(g=>g.id!==item.id);await commit();closeModal();}}:null});}
function rollbackCompletedPurchase(item){
  if(!item?.completed)return;
  if(item.paidFrom==='account'){
    const accountIds=state.account.transactions.filter(transaction=>transaction.linkedId===`purchase:${item.id}`).map(transaction=>transaction.id);
    for(const id of accountIds.reverse())if(!deleteAccountOperation(id))return false;
  }else if(item.paidFrom==='savings'){
    state.savings=state.savings.filter(transaction=>transaction.purchaseId!==item.id);
  }else if(item.paidFrom==='safety'){
    const transactions=state.safety.transactions.filter(transaction=>transaction.purchaseId===item.id);
    state.safety.amountUsd=roundMoney(num(state.safety.amountUsd)+transactions.reduce((sum,transaction)=>sum+num(transaction.amountUsd),0));
    state.safety.transactions=state.safety.transactions.filter(transaction=>transaction.purchaseId!==item.id);
  }
  item.completed=false;delete item.completedAt;delete item.paidFrom;
}
function purchaseModal(item=null){
  openModal(item?'Покупка':'Новая покупка',[
    {name:'name',label:'Название',value:item?.name||'',required:true},
    {name:'priority',label:'Раздел',type:'select',value:item?.priority||purchaseTab,options:Object.entries(purchaseTitles).map(([value,label])=>({value,label}))},
    {name:'cost',label:'Стоимость, USD',type:'money',value:purchaseCostUsd(item)},
    {name:'image',label:'Изображение',type:'file',preview:item?.imageDataUrl||'',help:'Можно добавить фото товара или скрин.'},
    {name:'note',label:'Комментарий',value:item?.note||''}
  ],async v=>{
    const imageDataUrl=v.image?await imageToDataUrl(v.image):item?.imageDataUrl||'';
    if(item){
      if(item.completed&&num(v.cost)!==purchaseCostUsd(item)&&rollbackCompletedPurchase(item)===false)return;
      item.name=v.name;item.priority=v.priority;item.costUsd=num(v.cost);delete item.costByn;item.note=v.note;item.imageDataUrl=imageDataUrl;
    }else state.purchases.push({id:uid(),name:v.name,priority:v.priority,costUsd:num(v.cost),note:v.note,imageDataUrl,completed:false});
    purchaseTab=v.priority;await commit();closeModal();
  },{extraAction:item?{label:'Удалить',handler:async()=>{if(!deletePurchase(item.id))return;await commit();closeModal();}}:null});
}
function completePurchaseModal(item){
  const categories=visibleCategories();
  openModal(`Купить · ${item.name}`,[
    {name:'source',label:'Откуда списать',type:'select',value:'savings',options:[{value:'savings',label:'Накопления USD'},{value:'safety',label:'Подушка безопасности USD'},{value:'account',label:'Обычный счет BYN'}]},
    {name:'accountByn',label:'Сумма с обычного счета, BYN',type:'money',min:0,help:'Нужно заполнить только при оплате с обычного счета.'},
    {name:'category',label:'Категория для обычного счета',type:'select',value:categories[0]?.id||'',options:categories.map(category=>({value:category.id,label:categoryCaption(category)}))},
    {name:'date',label:'Дата',type:'date',value:todayISO()}
  ],async v=>{
    const cost=purchaseCostUsd(item),date=v.date||todayISO();
    if(v.source==='savings'){
      if(savingsBalanceUsd(state)<cost){toast('В накоплениях недостаточно USD');return;}
      state.savings.push({id:uid(),type:'withdraw',currency:'usd',amountUsd:cost,amountByn:0,accountAmountByn:0,date,note:`Покупка: ${item.name}`,purchaseId:item.id});
    }else if(v.source==='safety'){
      if(num(state.safety.amountUsd)<cost){toast('В подушке недостаточно USD');return;}
      state.safety.amountUsd=roundMoney(num(state.safety.amountUsd)-cost);
      state.safety.transactions.push({id:uid(),type:'spend',amountUsd:cost,accountAmountByn:0,date,note:`Покупка: ${item.name}`,purchaseId:item.id});
    }else{
      const amount=num(v.accountByn),category=categoryById(v.category);
      if(amount<=0){toast('Введи сумму списания в BYN');return;}
      if(!category){toast('Выбери категорию');return;}
      const period=ensurePeriod(state,accountPeriodKey(date));
      if(category.kind==='food'){
        const index=currentWeekIndex(period.key,new Date(`${date}T12:00:00`),state.settings),week=period.foodWeeks[index]||period.foodWeeks[0];
        if(week)week.spent=roundMoney(num(week.spent)+amount);
      }else{
        period.categoryBudgets[category.id]=period.categoryBudgets[category.id]||{plan:0,spent:0};
        period.categoryBudgets[category.id].spent=roundMoney(num(period.categoryBudgets[category.id].spent)+amount);
      }
      const transaction=recordAccountDelta(-amount,{type:'expense',date,periodKey:period.key,categoryId:category.id,note:`Покупка: ${item.name}`,linkedId:`purchase:${item.id}`});
      if(category.kind==='food')rebalanceFoodPlan(period);
    if(category.kind==='food'&&transaction){const week=period.foodWeeks[currentWeekIndex(period.key,new Date(`${date}T12:00:00`),state.settings)]||period.foodWeeks[0];transaction.foodChanges=[{weekId:week.id,start:week.start,deltaSpent:amount}];}
    }
    item.completed=true;item.completedAt=date;item.paidFrom=v.source;await commit();closeModal();
  },{submitLabel:'Подтвердить покупку'});
}
async function resetSelectedMonth(){
  const key=selectedPeriodKey;
  if(!confirm(`Полностью сбросить ${periodTitle(key)}?

Будут удалены доходы, перенос остатка, планы, расходы, выбранные категории и платежи этого месяца. Переводы и траты в накоплениях и конвертах за этот месяц тоже будут отменены. Другие месяцы и настройки сохранятся.

После сброса можно отменить действие кнопкой отмены на главной.`))return;
  const before=cloneState(state);
  const belongs=tx=>{
    const linked=state.account.transactions.find(a=>a.id===tx.accountTransactionId);
    return (tx.periodKey||tx.budgetPeriodKey||(linked?accountTransactionPeriodKey(state,linked):tx.date?accountPeriodKey(tx.date):''))===key;
  };
  const removedAccount=state.account.transactions.filter(t=>accountTransactionPeriodKey(state,t)===key);
  const purchaseIds=new Set(removedAccount.filter(t=>String(t.linkedId||'').startsWith('purchase:')).map(t=>t.linkedId.slice(9)));
  const removedSavings=state.savings.filter(t=>savingsTransactionPeriodKey(state,t)===key);
  const removedSavingsIds=new Set(removedSavings.map(t=>t.id));
  const removedExchangeIds=new Set(removedSavings.filter(t=>t.exchangeId).map(t=>t.exchangeId));
  if(state.savings.some(t=>t.exchangeId&&removedExchangeIds.has(t.exchangeId)&&!removedSavingsIds.has(t.id))){
    toast('Сброс невозможен: часть связанного обмена находится в другом месяце. Сначала отмени обмен.');return;
  }
  if(!canRemoveSavings([...removedSavingsIds]))return;
  removedSavings.forEach(t=>{if(t.purchaseId)purchaseIds.add(t.purchaseId);});
  state.savings=state.savings.filter(t=>!removedSavings.includes(t));
  for(const owner of ['pet','gifts','safety']){
    const bucket=state[owner];if(!bucket?.transactions)continue;
    const removed=bucket.transactions.filter(belongs);
    for(const tx of removed){
      if(owner==='pet')bucket.balanceByn=roundMoney(num(bucket.balanceByn)+(tx.type==='topup'?-1:1)*num(tx.amountByn));
      if(owner==='safety')bucket.amountUsd=roundMoney(num(bucket.amountUsd)+(tx.type==='topup'?-1:1)*num(tx.amountUsd));
      if(tx.purchaseId)purchaseIds.add(tx.purchaseId);
      if(tx.needId){const item=state.pet.needs.find(x=>x.id===tx.needId);if(item)item.completed=false;}
      if(tx.giftPlanId){const item=state.gifts.plans.find(x=>x.id===tx.giftPlanId);if(item)item.completed=false;}
    }
    bucket.transactions=bucket.transactions.filter(t=>!removed.includes(t));
  }
  if(num(state.safety?.amountUsd)<0||num(state.pet?.balanceByn)<0){
    state=before;toast('Сброс невозможен: переводы этого месяца уже потрачены в другом месяце. Сначала отмени связанные траты.');return;
  }
  state.purchases.forEach(item=>{if(purchaseIds.has(item.id)){item.completed=false;delete item.completedAt;delete item.paidFrom;}});
  state.account.balanceByn=roundMoney(num(state.account.balanceByn)-removedAccount.filter(t=>t.affectsAccountBalance!==false).reduce((sum,t)=>sum+num(t.deltaByn),0));
  state.account.transactions=state.account.transactions.filter(t=>!removedAccount.includes(t));
  state.payments=state.payments.filter(p=>p.periodKey!==key);
  const clearedPlans={...state.periods[key]};resetEnvelopePlans(clearedPlans);
  state.periods[key]=createPeriod(key);
  state.periods[key].excludedPetNeedIds=clearedPlans.excludedPetNeedIds;
  state.periods[key].excludedGiftPlanIds=clearedPlans.excludedGiftPlanIds;
  state.periods[key].resetAt=new Date().toISOString();
  state.periods[key].selectedCategoryIds=[];
  state.periods[key].foodAllocated=0;
  // No payment allocation is necessary when the schedule is empty. A new
  // payment added later will reserve its own scheduled amount by default.
  state.periods[key].envelopeAllocations={housing:0};
  state.periods[key].carryoverConfirmed=true;
  ensurePeriod(state,key);
  try{await commit();toast('Месяц полностью сброшен. Действие можно отменить на главной.');}
  catch(error){state=before;renderAll();throw error;}
}

function paymentModal(item=null){
  openModal(item?'Платеж':'Новый платеж',[
    {name:'title',label:'Название',value:item?.title||''},
    {name:'period',label:'Месяц',type:'month',required:true,value:item?.periodKey||selectedPeriodKey},
    {name:'planned',label:'План, BYN',type:'money',whole:true,required:true,value:item?wholePayment(item.planned):'',placeholder:item?'':String(paymentPageSummary().unallocated).replace('.',','),help:item?'':`Рекомендуется ${formatByn(paymentPageSummary().unallocated)} — ещё не распределено по графику. Это подсказка; введи нужную сумму.`},
    {name:'paid',label:'Оплачено, BYN',type:'money',whole:true,value:wholePayment(item?.paid)},
    ...(item&&num(item.paid)!==wholePayment(item.paid)?[{name:'bookRounded',type:'checkbox',label:'Заменить точную оплату округлённой суммой',value:false}]:[]),
    {name:'note',label:'Комментарий',value:item?.note||''}
  ],async v=>{
    const target=item||{id:uid(),title:'',periodKey:v.period,planned:0,paid:0,note:''},oldPaid=num(target.paid);
    if(target.periodKey!==v.period){
      state.account.transactions.filter(t=>t.linkedId===`payment:${target.id}`).forEach(t=>{t.periodKey=v.period;});
    }
    target.title=v.title.trim();target.periodKey=v.period;target.planned=editedPayment(v.planned,target.planned);target.paid=v.bookRounded?wholePayment(v.paid):editedPayment(v.paid,oldPaid);target.note=v.note;
    if(!item)state.payments.push(target);
    recordAccountDelta(-(target.paid-oldPaid),{type:'expense',date:todayISO(),periodKey:target.periodKey,categoryId:'mandatory:payment',note:target.title||sectionLabel('payments'),linkedId:`payment:${target.id}`});
    await commit();closeModal();
  },{extraAction:item?{label:'Удалить',handler:async()=>{
    const accountIds=state.account.transactions.filter(transaction=>transaction.linkedId===`payment:${item.id}`).map(transaction=>transaction.id);
    for(const id of accountIds.reverse())if(!deleteAccountOperation(id))return;
    state.payments=state.payments.filter(p=>p.id!==item.id);await commit();closeModal();
  }}:null});
}
function profileAvatarModal(){
  openModal('Моя аватарка',[
    {name:'avatar',label:'Фото профиля',type:'file',crop:true,preview:profileAvatarSource(),accept:'image/*',help:'Выбери фото. Масштаб и положение помогут настроить кадр для круглой аватарки.'}
  ],async values=>{
    if(values.avatar)state.settings.profileAvatarImage=await imageToDataUrl(values.avatar,512,cropOptions(values,'avatar'));
    await commit();closeModal();
  },{extraAction:state.settings.profileAvatarImage?{label:'Вернуть исходное фото',handler:async()=>{delete state.settings.profileAvatarImage;await commit();closeModal();}}:null});
}
function setSalarySchedule(day,key,date){
  const settings=state.settings;
  if(day==='manual'){
    if(settings.salaryMode==='manual')return;
    settings.salaryMode='manual';
    settings.paydays=[{key,date}];
  }else{
    settings.salaryDay=Math.max(1,Math.min(31,Math.trunc(num(day))||5));
    delete settings.salaryMode;
    delete settings.paydays;
  }
}
function generalModal(){
  const manual=state.settings.salaryMode==='manual';
  openModal('Общие настройки',[
    {name:'name',label:'Имя',value:state.settings.profileName},
    {name:'salaryDay',label:'День зарплаты',type:'select',value:manual?'manual':state.settings.salaryDay,
     options:[{value:'manual',label:'По-разному'},...Array.from({length:31},(_,i)=>({value:i+1,label:(i+1)+'-го'}))]}
  ],async v=>{
    const key=currentPeriod().key;
    state.settings.profileName=v.name.trim()||'Пользователь';
    setSalarySchedule(v.salaryDay,key,toISODate(periodStart(key,state.settings)));
    selectedPeriodKey=foodPeriodKey=observedCurrentPeriodKey=currentPeriod().key;
    await commit();closeModal();
  });
}
function canStartSalaryMonth(){
  return state.settings.salaryMode==='manual'&&state.settings.paydays.at(-1).date<todayISO();
}
function paydayButton(){
  return canStartSalaryMonth()?'<button type="button" class="payday-button" data-payday>Получил ЗП</button>':'';
}
function confirmSalaryMonth(){
  if(!canStartSalaryMonth())return;
  const previous=currentPeriod().key,next=shiftPeriodKey(previous,1);
  openModal('Начать новый финансовый месяц?',[],async()=>{
    if(!canStartSalaryMonth()||previous!==currentPeriod().key)return;
    const before=cloneState(state),selection=[selectedPeriodKey,foodPeriodKey,observedCurrentPeriodKey];
    // The target plan already includes salary. Never post another income.
    state.settings.paydays.push({key:next,date:todayISO()});
    state.settings.carryoverStartPeriod??=previous;
    selectedPeriodKey=foodPeriodKey=observedCurrentPeriodKey=next;
    ensurePeriod(state,next);
    try{await commit();}
    catch(error){
      state=before;
      [selectedPeriodKey,foodPeriodKey,observedCurrentPeriodKey]=selection;
      renderAll();throw error;
    }
    closeModal();
    if(activeScreen==='home')await maybeAskCarryover();
  },{submitLabel:'Начать · '+periodTitle(next)});
}
function appIconModal(){
  const a=appearanceSettings();
  openModal('Иконка приложения',[{name:'appIcon',label:'Изображение иконки',type:'file',crop:true,preview:a.appIcon||'./icons/lifie-pig-180.png',accept:'image/*',help:'На iPhone сохранённый значок может не обновиться автоматически. Для нового значка открой приложение в Safari и добавь его на экран Домой заново. Не очищай данные сайта.'}],async v=>{
    if(v.appIcon)a.appIcon=await imageToDataUrl(v.appIcon,512,cropOptions(v,'appIcon'));
    await commit();closeModal();
  },{extraAction:a.appIcon?{label:'Вернуть свинку',handler:async()=>{delete a.appIcon;await commit();closeModal();}}:null});
}
function appearanceModal(){return APPROVED_THEME;}

const BACKUP_KIND='moi-dengi-full-backup';
const BACKUP_VERSION=2;
function backupSummaryForState(data){
  const periods=Object.keys(data.periods||{}).sort();
  const dataUrlCount=(JSON.stringify(data).match(/data:image\//g)||[]).length;
  return {
    profileName:data.settings?.profileName||'',
    periods:periods.length,
    periodFrom:periods[0]||'',
    periodTo:periods.at(-1)||'',
    categories:Array.isArray(data.categories)?data.categories.length:0,
    payments:Array.isArray(data.payments)?data.payments.length:0,
    savings:Array.isArray(data.savings)?data.savings.length:0,
    purchases:Array.isArray(data.purchases)?data.purchases.length:0,
    accountTransactions:Array.isArray(data.account?.transactions)?data.account.transactions.length:0,
    petTransactions:Array.isArray(data.pet?.transactions)?data.pet.transactions.length:0,
    giftPlans:Array.isArray(data.gifts?.plans)?data.gifts.plans.length:0,
    lifeRecords:Object.values(data.life||{}).filter(Array.isArray).reduce((sum,list)=>sum+list.length+list.reduce((n,item)=>n+(item.entries?.length||0),0),0)+Object.keys(data.life?.monthPlanner||{}).length,
    images:dataUrlCount,
    hasAppearance:!!(data.settings?.appearance?.backgroundImage||data.settings?.appearance?.appIcon)
  };
}
function backupSummaryText(summary){
  return [
    `Профиль: ${summary.profileName||'без имени'}`,
    `Месяцы: ${summary.periods}${summary.periodFrom&&summary.periodTo?` (${summary.periodFrom} — ${summary.periodTo})`:''}`,
    `Категории: ${summary.categories}`,
    `Платежи: ${summary.payments}`,
    `Сбережения: ${summary.savings}`,
    `Покупки: ${summary.purchases}`,
    `Операции счета: ${summary.accountTransactions}`,
    `Операции питомца: ${summary.petTransactions}`,
    `Подарки: ${summary.giftPlans}`,
    `Личные разделы: ${summary.lifeRecords||0} записей`,
    `Картинки/иконки/фон: ${summary.images}`,
    `Внешний вид: ${summary.hasAppearance?'есть':'стандартный'}`
  ].join('\n');
}
async function textChecksum(text){
  if(globalThis.crypto?.subtle){
    const hash=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
    return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');
  }
  let hash=0;for(let i=0;i<text.length;i++)hash=(hash*31+text.charCodeAt(i))>>>0;
  return `fallback-${hash.toString(16)}`;
}
function migrateBackupState(input){
  if(!input||typeof input!=='object')throw new Error('format');
  if(Number(input.version)>VERSION)throw new Error('newer-version');
  if(!Number.isInteger(Number(input.version))||Number(input.version)<1||!input.settings||!input.periods||!Array.isArray(input.categories)||!Array.isArray(input.payments)||!Array.isArray(input.savings)||!Array.isArray(input.purchases))throw new Error('format');
  const restored=structuredClone(input);
  restored.version=VERSION;
  restored.settings=restored.settings&&typeof restored.settings==='object'?restored.settings:{};
  restored.settings.salaryDay??=5;
  restored.settings.navIcons=restored.settings.navIcons&&typeof restored.settings.navIcons==='object'?restored.settings.navIcons:{};
  restored.settings.sectionLabels=restored.settings.sectionLabels&&typeof restored.settings.sectionLabels==='object'?restored.settings.sectionLabels:{};
  restored.settings.mandatoryLabels=restored.settings.mandatoryLabels&&typeof restored.settings.mandatoryLabels==='object'?restored.settings.mandatoryLabels:{};
  restored.categories=Array.isArray(restored.categories)?restored.categories:[];
  restored.periods=restored.periods&&typeof restored.periods==='object'?restored.periods:{};
  restored.payments=Array.isArray(restored.payments)?restored.payments:[];
  restored.savings=Array.isArray(restored.savings)?restored.savings:[];
  restored.purchases=Array.isArray(restored.purchases)?restored.purchases:[];
  for(const [key,period] of Object.entries(restored.periods)){
    if(!period||typeof period!=='object'||Array.isArray(period)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(key))throw new Error('format');
    const defaults=createPeriod(key);
    restored.periods[key]={...defaults,...period,key,mandatory:{...defaults.mandatory,...period.mandatory},categoryBudgets:period.categoryBudgets||defaults.categoryBudgets,foodWeeks:Array.isArray(period.foodWeeks)?period.foodWeeks:defaults.foodWeeks};
  }
  const activePeriod=ensurePeriod(restored,periodKeyForDate(new Date(),restored.settings));
  migrateLegacyAccount(restored,activePeriod);
  restored.pet=restored.pet&&typeof restored.pet==='object'?restored.pet:{balanceByn:0,avatarImage:'',transactions:[],needs:[]};
  restored.pet.transactions=Array.isArray(restored.pet.transactions)?restored.pet.transactions:[];
  restored.pet.needs=Array.isArray(restored.pet.needs)?restored.pet.needs:[];
  restored.safety=restored.safety&&typeof restored.safety==='object'?restored.safety:{amountUsd:0,goalUsd:0,icon:'shield',iconImage:''};
  restored.safety.transactions=Array.isArray(restored.safety.transactions)?restored.safety.transactions:[];
  restored.gifts=restored.gifts&&typeof restored.gifts==='object'?restored.gifts:{balanceByn:0,transactions:[],plans:[],recipients:['Близким','Семье','Другому']};
  restored.gifts.transactions=Array.isArray(restored.gifts.transactions)?restored.gifts.transactions:[];
  restored.gifts.plans=Array.isArray(restored.gifts.plans)?restored.gifts.plans:[];
  restored.gifts.recipients=Array.isArray(restored.gifts.recipients)&&restored.gifts.recipients.length?restored.gifts.recipients:['Близким','Семье','Другому'];
  if(!validateState(restored)||!validLifeData(restored.life))throw new Error('format');
  return restored;
}
async function exportBackup(){
  const payload=structuredClone(state);
  const payloadJson=JSON.stringify(payload);
  const backup={kind:BACKUP_KIND,backupVersion:BACKUP_VERSION,exportedAt:new Date().toISOString(),appStateVersion:VERSION,summary:backupSummaryForState(payload),checksum:await textChecksum(payloadJson),payload};
  const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url;a.download=`moi-dengi-full-backup-${todayISO()}.json`;a.click();URL.revokeObjectURL(url);
  toast('Полная резервная копия сохранена');
}
async function importBackup(file){
  if(DEMO_STAGE!==null){toast('Импорт отключён в тестовом режиме.');return;}
  try{
    const text=await file.text(), parsed=JSON.parse(text.replace(/^\uFEFF/,''));
    if(parsed?.kind==='delishki-menu-profile'){
      if(!validPlannerProfile(parsed)||!parsed.week){
        toast('Некорректный файл меню. Данные не изменены.');
        return;
      }
      openMealPlanner(false,parsed);
      return;
    }
    const isFullBackup=parsed?.kind===BACKUP_KIND;
    const payload=isFullBackup?parsed.payload:parsed;
    if(isFullBackup&&parsed.checksum){
      const actual=await textChecksum(JSON.stringify(payload));
      if(actual!==parsed.checksum)throw new Error('checksum');
    }
    const restored=migrateBackupState(payload), summary=backupSummaryForState(restored);
    const exportedAt=isFullBackup&&parsed.exportedAt?`\nДата копии: ${new Date(parsed.exportedAt).toLocaleString('ru-RU')}`:'';
    if(!confirm(`Восстановить эту резервную копию?${exportedAt}\n\n${backupSummaryText(summary)}\n\nТекущие данные на этом устройстве будут заменены.`))return;
    await saveQueue;
    state=restored;normalizeState();await centerStoredIconImages();
    await commit(true,{petReaction:false});toast('Данные полностью восстановлены');setScreen('home');
  }catch(error){
    if(error?.code==='storage-conflict')return;
    toast(error?.message==='checksum'?'Резервная копия повреждена':error?.message==='newer-version'?'Обнови приложение перед восстановлением':'Не удалось прочитать резервную копию');
  }
}

let deletingProfile=false;
function restartWithoutProfile(){
 const url=new URL(location.href);
 url.searchParams.delete('section');
 url.hash='';
 location.replace(url.href);
}
async function deleteLocalProfile(){
 if(deletingProfile||DEMO_STAGE!==null)return;
 deletingProfile=true;
 try{
   await saveQueue;
   await clearState();
 }catch(error){
   deletingProfile=false;
   if(error?.code==='storage-conflict')showStorageConflict(state,error.message);
   else toast('Не удалось удалить профиль. Попробуй ещё раз.');
   return;
 }
 undoState=null;
 committedState=null;
 restartWithoutProfile();
}
function askDeleteProfile(){
 if(DEMO_STAGE!==null){toast('Тест не меняет твой профиль.');return}
 openModal('Удалить профиль?',[],deleteLocalProfile,{submitLabel:'Удалить профиль'});
 $('#modalBody').innerHTML='<p>С этого устройства удалятся все записи, накопления, меню и настройки. Приложение запустится с нуля.</p><p>Восстановить профиль можно только из сохранённой копии. Скачанные файлы останутся у тебя.</p><button class="text-button" type="button" id="backupBeforeDelete">Скачать копию данных</button>';
 $('#backupBeforeDelete').onclick=exportBackup;
}
function bindOrderEditing(){
  let pending=null,heldRow=null;
  const container=row=>row.closest('#categoryList,#settingsAppSections');
  const stop=()=>{if(pending)clearTimeout(pending.timer);pending=null;};
  function start(row){
    const list=container(row);
    if(!list)return;
    list.classList.add('editing-order');
    if(!list.previousElementSibling?.hasAttribute('data-finish-order')){
      const done=document.createElement('button');
      done.type='button';done.className='order-done';done.dataset.finishOrder='';done.textContent='Готово';
      list.before(done);
      done.onclick=()=>{list.classList.remove('editing-order');done.remove();};
    }
  }
  document.addEventListener('pointerdown',e=>{
    stop();heldRow=null;
    if(!e.isPrimary||e.button!==0)return;
    const row=e.target.closest('[data-month-category],[data-order-section]');
    if(!row||container(row)?.classList.contains('editing-order'))return;
    if(row.hasAttribute('data-month-category')&&!e.target.closest('.receipt-row'))return;
    if(e.target.closest('.settings-actions,.month-pin'))return;
    pending={x:e.clientX,y:e.clientY,id:e.pointerId,timer:setTimeout(()=>{
      start(row);heldRow=row;stop();
    },1500)};
  });
  document.addEventListener('pointermove',e=>{
    if(pending&&(Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>8||e.pointerId!==pending.id))stop();
  },{passive:true});
  for(const type of ['pointerup','pointercancel','scroll'])document.addEventListener(type,stop,true);
  document.addEventListener('contextmenu',e=>{if(pending||heldRow)e.preventDefault();});
  document.addEventListener('click',e=>{
    if(heldRow?.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();heldRow=null;return;}
    const fixedPin=e.target.closest('[data-pin-mandatory]');
    if(fixedPin){
      e.preventDefault();e.stopImmediatePropagation();
      const p=selectedPeriod(),id=fixedPin.dataset.pinMandatory,ids=pinnedMandatory(p);
      p.mandatory.pins=changePin(ids,id,!ids.includes(id));
      commit();return;
    }
    const pin=e.target.closest('[data-pin-category]');
    if(pin){e.preventDefault();e.stopImmediatePropagation();const p=selectedPeriod(),id=pin.dataset.pinCategory,ids=p.pinnedCategoryIds||[];p.pinnedCategoryIds=changePin(ids,id,!ids.includes(id));commit();return;}
    const rename=e.target.closest('[data-rename-budget-category]');
    if(rename){
      const category=categoryById(rename.dataset.renameBudgetCategory);
      openModal('Название категории',[{name:'name',label:'Название',required:true,value:category.name}],async values=>{
        const name=values.name.trim();
        if(!name)return;
        category.name=name;
        if(['food','pet'].includes(category.kind))setSectionLabel(category.id,name);
        await commit();closeModal();
      });
    }
  },true);
  document.addEventListener('keydown',e=>{
    const row=e.target.closest('[data-month-category],[data-order-section]');
    if(row&&e.key==='F2'){e.preventDefault();start(row);}
    if(e.key==='Escape'&&$('#modalBackdrop').hidden)document.querySelector('.order-done')?.click();
  });
}
function bindCategoryDragging(){
  let drag=null,frame=0;
  const scroll=()=>{if(!drag)return;const y=drag.y;let step=y<110?-12:y>window.innerHeight-125?12:0;if(step)window.scrollBy(0,step);frame=requestAnimationFrame(scroll);};
  document.addEventListener('pointerdown',event=>{
    const handle=event.target.closest('[data-drag-category]')||(!event.target.closest('input,.row-edit-tools,.month-pin')&&event.target.closest('#categoryList.editing-order [data-month-category]'));if(!handle||event.button!==0)return;
    const card=handle.closest('[data-month-category]'),list=card.parentElement;
    drag={handle,card,list,id:card.dataset.monthCategory,period:selectedPeriod(),y:event.clientY,changed:false};
    handle.setPointerCapture(event.pointerId);card.classList.add('category-dragging');event.preventDefault();frame=requestAnimationFrame(scroll);
  });
  document.addEventListener('pointermove',event=>{
    if(!drag)return;event.preventDefault();drag.y=event.clientY;
    const target=document.elementsFromPoint(event.clientX,event.clientY).map(el=>el.closest('[data-month-category]')).find(el=>el&&el!==drag.card&&el.parentElement===drag.list);
    if(!target||(drag.period.pinnedCategoryIds||[]).includes(drag.id)!==(drag.period.pinnedCategoryIds||[]).includes(target.dataset.monthCategory))return;
    const cards=[...drag.list.children],down=cards.indexOf(drag.card)<cards.indexOf(target);
    drag.list.insertBefore(drag.card,down?target.nextSibling:target);drag.changed=true;
  },{passive:false});
  const finish=async(event)=>{
    if(!drag)return;const current=drag;drag=null;cancelAnimationFrame(frame);current.card.classList.remove('category-dragging');
    if(event.type==='pointercancel'){renderAll();return;}
    if(current.changed){current.period.selectedCategoryIds=[...current.list.querySelectorAll('[data-month-category]')].map(el=>el.dataset.monthCategory);await commit();}
  };
  document.addEventListener('pointerup',finish);document.addEventListener('pointercancel',finish);
  document.addEventListener('click',event=>{if(event.target.closest('[data-drag-category],#categoryList.editing-order .receipt-row')){event.stopImmediatePropagation();event.preventDefault();}},true);
  document.addEventListener('keydown',async event=>{
    const handle=event.target.closest('[data-drag-category]');if(!handle||!['ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();
    const list=handle.closest('[data-month-category]').parentElement,period=selectedPeriod(),rows=orderedMonthCategories(period),index=rows.findIndex(c=>c.id===handle.dataset.dragCategory),target=rows[index+(event.key==='ArrowUp'?-1:1)];
    if(target&&moveMonthCategory(period,handle.dataset.dragCategory,target.id)){await commit();list.querySelector(`[data-drag-category="${handle.dataset.dragCategory}"]`)?.focus();}
  });
}

function bindStaticEvents(){
  $('#gardenBrand').addEventListener('click',()=>openGardenSection('dashboard'));
  bindCheckpoints();bindCheckpoints($('#petEnvelopeContent'));bindCategoryLayer();
  $('#editPaymentRemainingBtn').addEventListener('click',paymentRemainingModal);
  $('#editAppIconBtn').addEventListener('click',appIconModal);
  $('#profileAvatarBtn').addEventListener('click',profileAvatarModal);$('#editProfileAvatarBtn').addEventListener('click',profileAvatarModal);
  $$('.bottom-nav button[data-nav]').forEach(b=>b.addEventListener('click',()=>setScreen(b.dataset.nav)));
  $('#settingsBtn').addEventListener('click',()=>activeScreen==='life'&&lifeSection==='activity'?sportSettings():openOverlay('settings'));$('#closeOverlayBtn').addEventListener('click',closeOverlay);
  $('#editHomeInfoBtn').addEventListener('click',homeInfoModal);$('#editQuickActionsBtn').addEventListener('click',quickActionsModal);
  $('#carryoverBtn').addEventListener('click',()=>maybeAskCarryover({force:true}));
  $('#editBalanceBtn').addEventListener('click',openBalanceEditor);$('#weekCard').addEventListener('click',()=>showCategoryLayer(state.categories.find(c=>c.kind==='food'),selectedPeriod()));
  $('#monthTitle').addEventListener('click',openMonthCalendar);$('#prevMonth').addEventListener('click',()=>{selectedPeriodKey=shiftPeriodKey(selectedPeriodKey,-1);ensurePeriod(state,selectedPeriodKey);renderAll()});$('#nextMonth').addEventListener('click',()=>{selectedPeriodKey=shiftPeriodKey(selectedPeriodKey,1);ensurePeriod(state,selectedPeriodKey);renderAll()});
  $('#foodPrevMonth').addEventListener('click',()=>{foodPeriodKey=shiftPeriodKey(foodPeriodKey,-1);ensurePeriod(state,foodPeriodKey);renderFood()});$('#foodNextMonth').addEventListener('click',()=>{foodPeriodKey=shiftPeriodKey(foodPeriodKey,1);ensurePeriod(state,foodPeriodKey);renderFood()});
  $('#resetMonthBtn').addEventListener('click',resetSelectedMonth);$('#editPeriodBtn').addEventListener('click',openPeriodEditor);$('#addCategoryBtn').addEventListener('click',()=>monthCategoryPicker());$('#settingsAddCategory').addEventListener('click',openNewCategory);
  $('#depositSavings').addEventListener('click',()=>savingsModal('deposit'));$('#withdrawSavings').addEventListener('click',()=>savingsModal('withdraw'));
  $('#topupPet').addEventListener('click',()=>petTransactionModal('topup'));$('#spendPet').addEventListener('click',()=>petTransactionModal('spend'));$('#addPetNeed').addEventListener('click',()=>needModal());
  $('#calendarSwitch').addEventListener('click',toggleCalendar);
  for(const id of ['pet','personal'])$('#'+id+'Switch').addEventListener('click',()=>toggleMenuTab(id));
  $('#openWelcome').addEventListener('click',()=>startWelcome(false));
  $('#openPigTutorial')?.addEventListener('click',()=>openSeasonalPigTutorial($('#pigTutorialDialog'),new Date().getMonth()+1));
  $('#interfaceSoundSwitch')?.addEventListener('click',()=>setInterfaceSound(!interfaceSoundEnabled()));
  document.addEventListener?.('click',e=>{const b=e.target.closest?.('button');if(!b||b.disabled||b.classList?.contains('seasonal-pig')||b.closest('[data-silent]'))return;interfaceBounce(b);if(b.id!=='interfaceSoundSwitch')playInterfaceTap(b);},true);
  $$('[data-birthdays]').forEach(button=>button.addEventListener('click',birthdayList));
  $('#topupGifts').addEventListener('click',()=>giftTransactionModal('topup'));$('#spendGifts').addEventListener('click',()=>giftTransactionModal('spend'));$('#addGiftPlan').addEventListener('click',()=>giftModal());
  $('#addPurchaseBtn').addEventListener('click',()=>purchaseModal());$('#addPaymentBtn').addEventListener('click',()=>paymentModal());$('#editGeneralBtn').addEventListener('click',generalModal);$('#editAppearanceBtn').addEventListener('click',appearanceModal);
  $('#exportBtn').addEventListener('click',exportBackup);$('#importInput').addEventListener('change',async e=>{const input=e.target,file=input.files?.[0];try{if(file)await importBackup(file);}finally{input.value='';}});$('#resetBtn').addEventListener('click',askDeleteProfile);
  bindModalKeyboard();
  const closeFromUser=()=>{if(!modalSubmitting)closeModal();};
  $('#modalClose').addEventListener('click',closeFromUser);$('#modalCancel').addEventListener('click',closeFromUser);$('#modalBackdrop').addEventListener('click',e=>{if(e.target===e.currentTarget)closeFromUser()});
  $('#modalForm').addEventListener('submit',async e=>{
    e.preventDefault();if(modalSubmitting)return;
    const invalid=[...e.currentTarget.querySelectorAll('[data-money]')].find(input=>!validateMoneyInput(input));
    if(invalid){invalid.reportValidity();return;}
    if(!modalSubmitHandler)return;
    const handler=modalSubmitHandler,values=formValues(e.currentTarget);
    modalSubmitting=true;$('#modalSubmit').disabled=true;
    try{await handler(values);}catch(error){if(error?.code!=='storage-conflict')closeModal();}finally{modalSubmitting=false;if(modalSubmitHandler===handler)$('#modalSubmit').disabled=false;}
  });
  $('#modalBody').addEventListener('click',async e=>{if(e.target.closest('#modalExtra')&&modalExtraHandler)await modalExtraHandler()});
  $('#modalBody').addEventListener('input',e=>{if(e.target.matches('[data-crop-slider]'))updateCropPreview($('#modalBody'),e.target.dataset.cropSlider)});
  $('#modalBody').addEventListener('change',e=>{if(e.target.matches('[data-crop-input]'))updateCropPreview($('#modalBody'),e.target.dataset.cropInput)});
  $('#purchaseTabs').addEventListener('click',e=>{const b=e.target.closest('[data-purchase-tab]');if(!b)return;purchaseTab=b.dataset.purchaseTab;renderPurchases();renderGardenShell()});
}
function bindDelegatedEvents(){
  document.addEventListener('click',e=>{
    const board=e.target.closest('[data-board]');
    if(board){void handleBoard(board.dataset.board);return;}
    if(e.target.closest('[data-payday]')){confirmSalaryMonth();return;}
    if(e.target.closest('[data-diary-income]')){diaryIncomeModal();return;}
    const pig=e.target.closest('[data-garden-pig]');
    if(pig){greetGardenPig(pig);return;}
    const section=e.target.closest('[data-garden-open]');
    if(section){openGardenSection(section.dataset.gardenOpen);return;}
    const finance=e.target.closest('[data-finance-screen]');
    if(finance){setScreen(finance.dataset.financeScreen);return;}
  });
  document.addEventListener('click',async e=>{
    const removeCategory=e.target.closest('[data-picker-delete-category]');
    if(removeCategory){
      const draft=formValues($('#modalForm'));
      if(await deleteBudgetCategory(removeCategory.dataset.pickerDeleteCategory))monthCategoryPicker(draft);
      return;
    }
    const recommendation=e.target.closest('[data-recommend-allocation]');
    if(recommendation){
      const period=ensurePeriod(state,recommendation.dataset.recommendPeriod),id=recommendation.dataset.recommendAllocation;
      const amount=recommendedAllocation(period,id);
      if(!amount)return;
      if(id.startsWith('mandatory:'))(period.envelopeAllocations??={})[id.slice(10)]=amount;
      else{const category=categoryById(id);if(!category)return;setEnvelopeAllocation(period,category,amount);}
      await commit();return;
    }
    if(e.target.closest('[data-expense-picker]')){expensePickerModal();return;}
    const shortcut=e.target.closest('[data-shortcut]');if(shortcut){if(shortcut.dataset.shortcut==='expense')quickExpenseModal();else if(shortcut.dataset.shortcut==='savings')savingsModal('deposit');else if(shortcut.dataset.shortcut==='month')openPeriodEditor();else{if(shortcut.dataset.shortcut==='food')foodPeriodKey=currentPeriod().key;setScreen(shortcut.dataset.shortcut);}return;}
    const dashboard=e.target.closest('[data-dashboard]');if(dashboard){const id=dashboard.dataset.dashboard,category=categoryById(dashboardCategoryId(id));if(category){showCategoryLayer(category,currentPeriod());return;}if(id==='payments')openOverlay('payments');else setScreen(id);return;}
    const nav=e.target.closest('[data-nav-to]');if(nav){setScreen(nav.dataset.navTo);return;}
    if(e.target.closest('[data-open-food]')){foodPeriodKey=selectedPeriodKey;openOverlay('food');return;}
    const detail=e.target.closest('#categoryList [data-category]');if(detail&&(e.target.closest('[data-layer-title]')||!e.target.closest('button,input,label,details,.settings-actions'))){showCategoryLayer(categoryById(detail.dataset.category),selectedPeriod());return;}
    const removeMandatorySection=e.target.closest('[data-remove-mandatory-section]');if(removeMandatorySection){const p=selectedPeriod(),id=removeMandatorySection.dataset.removeMandatorySection;if(id==='payment')p.mandatory.sections=mandatorySections(p).filter(x=>x!==id);await commit();return;}
    const addMandatoryCategory=e.target.closest('[data-add-mandatory-category]');if(addMandatoryCategory){const p=selectedPeriod(),ids=mandatoryCategoryIds(p),id=addMandatoryCategory.dataset.addMandatoryCategory;if(!ids.includes(id))ids.push(id);await commit();return;}
    const removeMandatoryCategory=e.target.closest('[data-remove-mandatory-category]');if(removeMandatoryCategory){const p=selectedPeriod(),id=removeMandatoryCategory.dataset.removeMandatoryCategory;if(id!=='food')p.mandatory.categoryIds=mandatoryCategoryIds(p).filter(x=>x!==id);await commit();return;}
    if(e.target.closest('[data-payment-card]')&&!e.target.closest('.settings-actions')){showPeriodLayer(selectedPeriod(),{panel:'payments'});return;}
    const mandatory=e.target.closest('[data-edit-mandatory]');if(mandatory){openMandatoryEditor(mandatory.dataset.editMandatory);return;}
    const editCategory=e.target.closest('[data-edit-category]');if(editCategory){openCategoryEditor(editCategory.dataset.editCategory);return;}
    if(e.target.closest('[data-settings-category-pins]')){openCategoryPins();return;}
    const settingsCategory=e.target.closest('[data-settings-category]');if(settingsCategory){openCategoryEditor(settingsCategory.dataset.settingsCategory);return;}
    const navIcon=e.target.closest('[data-edit-nav-icon]');if(navIcon){navIconModal(navIcon.dataset.editNavIcon);return;}
    const foodExpense=e.target.closest('[data-food-expense]');if(foodExpense){foodExpenseModal(foodExpense.dataset.foodExpense||null);return;}
    const closure=e.target.closest('[data-undo-closure]');
    if(closure){
      if(confirm('Снять отметку «Потрачено»? Отдельные расходы сохранятся.')){
        setEnvelopeFullySpent(selectedPeriod(),closure.dataset.undoClosure,false);await commit();
      }
      return;
    }
    const accountDelete=e.target.closest('[data-delete-account-tx]');if(accountDelete){if(!confirm('Удалить операцию и отменить ее влияние на деньги?'))return;deleteAccountOperation(accountDelete.dataset.deleteAccountTx);await commit();return;}
    const savingPeriod=e.target.closest('[data-saving-period]');if(savingPeriod){savingsPeriodModal(savingPeriod.dataset.savingPeriod);return;}
    const savingDelete=e.target.closest('[data-delete-saving]');if(savingDelete){if(!confirm('Удалить операцию и отменить перевод или обмен?'))return;deleteSavingsOperation(savingDelete.dataset.deleteSaving);await commit();return;}
    const petDelete=e.target.closest('[data-delete-pet-tx]');if(petDelete){if(!confirm('Удалить операцию и отменить ее влияние на баланс?'))return;const transaction=state.pet.transactions.find(t=>t.id===petDelete.dataset.deletePetTx);if(transaction?.needId){const need=state.pet.needs.find(item=>item.id===transaction.needId);if(need)need.completed=false;}if(transaction?.accountTransactionId)deleteAccountOperation(transaction.accountTransactionId);else if(transaction){if(transaction.type==='topup'&&num(transaction.amountByn)>petBalanceByn(state)){toast('Сначала отмени связанные траты питомца.');return;}state.pet.balanceByn=roundMoney(petBalanceByn(state)+(transaction.type==='topup'?-num(transaction.amountByn):num(transaction.amountByn)));state.pet.transactions=state.pet.transactions.filter(t=>t.id!==transaction.id)}await commit();return;}
    if(e.target.closest('[data-edit-safety]')){safetyModal();return;}
    const completeNeed=e.target.closest('[data-complete-need]');if(completeNeed){const n=state.pet.needs.find(x=>x.id===completeNeed.dataset.completeNeed);if(n&&!n.completed){n.completed=true;const amount=num(n.costByn);if(amount>0){state.pet.balanceByn=roundMoney(petBalanceByn(state)-amount);state.pet.transactions.push({id:uid(),type:'spend',amountByn:amount,date:todayISO(),periodKey:currentPeriod().key,note:`Покупка: ${n.name}`,needId:n.id})}await commit()}return;}
    if(e.target.closest('[data-edit-pet-avatar]')){petAvatarModal();return;}
    const editNeed=e.target.closest('[data-edit-need]');if(editNeed){needModal(state.pet.needs.find(n=>n.id===editNeed.dataset.editNeed));return;}
    const completePurchase=e.target.closest('[data-complete-purchase]');if(completePurchase){const p=state.purchases.find(x=>x.id===completePurchase.dataset.completePurchase);if(p)completePurchaseModal(p);return;}
    const moveWish=e.target.closest('[data-move-purchase]');if(moveWish){if(movePurchase(moveWish.dataset.movePurchase,Number(moveWish.dataset.direction)))await commit();return;}
    const deleteWish=e.target.closest('[data-delete-purchase]');if(deleteWish){const item=state.purchases.find(p=>p.id===deleteWish.dataset.deletePurchase);if(!item)return;if(!confirm(item.completed?'Удалить покупку и отменить связанное списание денег?':'Удалить желание «'+item.name+'»?'))return;if(deletePurchase(item.id))await commit();return;}
    const editPurchase=e.target.closest('[data-edit-purchase]');if(editPurchase){purchaseModal(state.purchases.find(p=>p.id===editPurchase.dataset.editPurchase));return;}
    const completeGift=e.target.closest('[data-complete-gift]');if(completeGift){const g=giftItems(state,selectedPeriod()).find(x=>x.id===completeGift.dataset.completeGift);if(g&&!g.completed){if(g.birthdayId&&!g.costByn){birthdayEditor(g.birthdayId);return;}g.completed=true;const amount=num(g.costByn);if(amount>0)state.gifts.transactions.push({id:uid(),type:'spend',amountByn:amount,date:periodOperationDate(selectedPeriod()),periodKey:selectedPeriod().key,note:`Подарок: ${g.name}`,giftPlanId:g.id});await commit()}return;}
    const editGift=e.target.closest('[data-edit-gift]');if(editGift){const g=giftItems(state,selectedPeriod()).find(x=>x.id===editGift.dataset.editGift);if(g?.birthdayId)birthdayEditor(g.birthdayId);else if(g)giftModal(g);return;}
    const giftDelete=e.target.closest('[data-delete-gift-tx]');if(giftDelete){if(!confirm('Удалить операцию и отменить ее влияние на баланс?'))return;const transaction=state.gifts.transactions.find(t=>t.id===giftDelete.dataset.deleteGiftTx);if(transaction?.giftPlanId){const gift=state.gifts.plans.find(item=>item.id===transaction.giftPlanId);if(gift)gift.completed=false;}if(transaction?.accountTransactionId)deleteAccountOperation(transaction.accountTransactionId);else{if(transaction?.type==='topup'&&num(transaction.amountByn)>giftBalanceByn()){toast('Сначала отмени связанные траты подарков.');return;}state.gifts.transactions=state.gifts.transactions.filter(t=>t.id!==giftDelete.dataset.deleteGiftTx);}await commit();return;}
    const editPayment=e.target.closest('[data-edit-payment]');if(editPayment){const payment=state.payments.find(p=>String(p.id)===editPayment.dataset.editPayment);if(payment)paymentModal(payment);return;}
    if(e.target.closest('[data-edit-savings-goal]')){savingsGoalModal();return;}
    const savingPlan=e.target.closest('[data-edit-savings-plan]');if(savingPlan){savingsPlanModal(savingPlan.dataset.editSavingsPlan);return;}
    const savingYearShift=e.target.closest('[data-savings-year-shift]');if(savingYearShift){savingsViewYear=Math.max(1900,Math.min(9998,(savingsViewYear||Number(selectedPeriod().key.slice(0,4)))+Number(savingYearShift.dataset.savingsYearShift)));renderSavingsPlanning();return;}
    if(e.target.closest('[data-exchange-savings-byn]')){exchangeSavingsBynModal();return;}
  });
  document.addEventListener('change',async e=>{
    if(e.target.matches('[data-money]')&&!validateMoneyInput(e.target)){e.target.reportValidity();return;}
    if(e.target.matches('[data-whole-payment]')&&e.target.value.trim())e.target.value=wholePayment(e.target.value);
    if(e.target.matches('[data-envelope-full-spent]')){const p=ensurePeriod(state,e.target.dataset.envelopePeriod);setEnvelopeFullySpent(p,e.target.dataset.envelopeFullSpent,e.target.checked);await commit();return;}
    if(e.target.matches('[data-mandatory-allocation]')){const p=selectedPeriod();(p.envelopeAllocations??={})[e.target.dataset.mandatoryAllocation]=Math.max(0,parseMoney(e.target.value));await commit();return;}
    if(e.target.matches('[data-category-plan]')){const p=e.target.dataset.envelopePeriod?ensurePeriod(state,e.target.dataset.envelopePeriod):selectedPeriod(),c=categoryById(e.target.dataset.categoryPlan);if(c){const amount=Math.max(0,parseMoney(e.target.value));setEnvelopeAllocation(p,c,amount);await commit()}return;}
    if(e.target.matches('[data-category-spent]')){const p=selectedPeriod(),c=categoryById(e.target.dataset.categorySpent);if(c){const minimum=checkpointTotal(p.categoryBudgets[c.id]?.checkpoints||[],true);if(parseMoney(e.target.value)<minimum){e.target.value=categoryBudget(p,c).spent;toast('Минимальная сумма по списку трат — '+formatByn(minimum));return;}setCategorySpent(p,c,parseMoney(e.target.value));await commit()}return;}
    if(e.target.matches('[data-food-total-plan]')){const p=ensurePeriod(state,foodPeriodKey);setEnvelopeAllocation(p,state.categories.find(c=>c.kind==='food'),Math.max(0,parseMoney(e.target.value)));await commit();return;}
    if(e.target.matches('[data-week-plan]')){const p=ensurePeriod(state,foodPeriodKey),week=p.foodWeeks[num(e.target.dataset.weekPlan)];week.plan=Math.max(0,parseMoney(e.target.value));week.planPinned=e.target.value.trim()!=='';rebalanceFoodPlan(p);await commit();return;}
    if(e.target.matches('[data-week-spent]')){const p=ensurePeriod(state,foodPeriodKey);setFoodWeekSpent(p,num(e.target.dataset.weekSpent),e.target.value);await commit();return;}
    if(e.target.matches('[data-week-closed]')){const p=ensurePeriod(state,foodPeriodKey),week=p.foodWeeks[num(e.target.dataset.weekClosed)];week.closed=e.target.checked;week.manualClosed=e.target.checked;rebalanceFoodPlan(p);await commit();return;}
    if(e.target.matches('[data-utility-paid]')){const p=ensurePeriod(state,e.target.dataset.utilityPaid);p.passThroughs=p.passThroughs?.length?p.passThroughs:[{id:`${p.key}-utilities`,name:'Коммунальные',dueDay:25,amount:120}];p.passThroughs[0].paid=e.target.checked;await commit();return;}
    if(e.target.matches('[data-nav-labels]')){state.settings.navLabels=e.target.checked;await commit();return;}
    if(e.target.matches('[data-nav-item]')){const id=e.target.dataset.navItem;if(['home'].includes(id))return;const list=navItems().filter(x=>!['home'].includes(x));state.settings.navItems=['home',...(e.target.checked?[...list,id]:list.filter(x=>x!==id))];await commit();return;}
  });
  document.addEventListener('input',e=>{if(e.target.matches('[data-money]'))validateMoneyInput(e.target)});
  document.addEventListener('focusin',e=>{if(e.target.matches('input[type="number"],input[data-money]'))e.target.select()});
}

// Personal sections keep their records together in the existing full backup.
const LIFE_SECTIONS={home:'Финанси',plans:'Планы',personal:'Моё',ideas:'Для дома',activity:'Активность',learning:'Изучение',media:'Книги, кино и игры',places:'Места',blog:'Блог',portfolio:'Портфолио',diary:'Дневник',monthPlanner:'Ежедневник'};
let lifeSection='home',lifeDetail=null,activityMonth=toISODate(new Date()).slice(0,7);
let personalController;
function personalUI(){
 return personalController??=createPersonalController({state:()=>state,restore:value=>{state=value;},save:()=>commit(true,{petReaction:false}),render:()=>renderAll(),container:()=>$('#lifeContent'),active:()=>activeScreen==='life'&&lifeSection==='personal',calendar:()=>switchLife('monthPlanner'),esc,icon:gardenLineIcon,uid,today:todayISO,modal:openModal,closeModal,toast});
}
// Separate from legacy nutrition records. Only plain validated data goes into backups.
const plannerKeys=new Set('b2 b3 b5 l3 d1 d6 snack b8 b9 b13 b16 l9 l12 l13 l16 d11 d12 d13 d14 d15 s2 s5 s6'.split(' '));
function plannerRowKey(key,i){
  return plannerKeys.has(key)&&['b','ld','ld','s'][i].includes(key[0]);
}
function validPlannerProfile(p){
  const vector=(a,n,test)=>Array.isArray(a)&&a.length===n&&a.every(test);
  return !!p&&vector(p.targets,4,v=>Number.isInteger(v)&&v>=0&&v<=9999)
    &&vector(p.count,12,v=>typeof v==='boolean')&&typeof p.bigger==='boolean'&&typeof p.show==='boolean'
    &&(p.week===null||vector(p.week,7,row=>typeof row==='string'&&vector(row.split(' '),4,plannerRowKey)));
}
function validMealWeek(p){
  const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
  const map=(v,check)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,x])=>/^[a-z][a-z0-9]*$/i.test(k)&&check(x));
  const portion=(x,i)=>x&&plannerRowKey(x.k,i)&&int(x.n,1,8)&&int(x.w,70,150)
    &&['pro','rich','side','veg'].every(k=>x[k]===undefined||Number.isFinite(x[k])&&x[k]>0&&x[k]<=3)
    &&['fixed','more'].every(k=>x[k]===undefined||typeof x[k]==='boolean')&&(x.extraEgg===undefined||int(x.extraEgg,0,1));
  return !!p&&(p.week===null||Array.isArray(p.week)&&p.week.length===7&&p.week.every(row=>typeof row==='string'&&row.split(' ').length===4&&row.split(' ').every(plannerRowKey)))
    &&int(p.current,0,p.week?3:2)
    &&Array.isArray(p.days)&&p.days.length>0&&p.days.every((d,i)=>int(d,0,6)&&(!i||d>p.days[i-1]))
    &&Array.isArray(p.meals)&&p.meals.length===7&&p.meals.every(row=>Array.isArray(row)&&row.length===4&&row.every(portion))
    &&map(p.bought,n=>int(n,0,1000000))&&map(p.skipped,x=>typeof x==='boolean')&&map(p.moved,d=>int(d,-2,6));
}
function validMealMonday(value){
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d$/.test(value))return false;
  const date=new Date(value+'T12:00:00');
  return date.getDay()===1&&toISODate(date)===value;
}
function validMealPlan(p){
  if(!validPlannerProfile(p)||!validMealWeek(p)||!validMealMonday(p.monday))return false;
  if(!p.home||typeof p.home!=='object'||Array.isArray(p.home)||!Object.entries(p.home).every(([k,n])=>/^[a-z][a-z0-9]*$/i.test(k)&&Number.isInteger(n)&&n>=0&&n<=1000000))return false;
  return p.weeks===undefined||(!!p.weeks&&typeof p.weeks==='object'&&!Array.isArray(p.weeks)&&Object.entries(p.weeks).every(([monday,week])=>validMealMonday(monday)&&validMealWeek(week)));
}
function openMealPlanner(preferences=false,importedProfile=null){
  if(document.getElementById('mealWindow'))return;
  const dialog=document.createElement('dialog'),frame=document.createElement('iframe');
  dialog.id='mealWindow';
  dialog.setAttribute('aria-label','Меню');
  dialog.style.cssText='background:#19131f;color:#fff;border:0;padding:0;width:100%;height:100%;max-width:none;max-height:none;overflow:hidden';
  frame.title='Меню по дням';
  frame.style.cssText='border:0;width:100%;height:100%;display:block';
  frame.mealAPI={
    preferences,importedProfile,
    read:()=>cloneState(state.life?.mealPlanner??null),
    validProfile:validPlannerProfile,
    async write(plan){
      if(!validMealPlan(plan))throw Error('Invalid menu');
      const life=lifeData(),old=life.mealPlanner;
      const next=cloneState(plan);
      life.mealPlanner=next;
      try{await commit(false,{petReaction:false,deferWelcome:!!state.settings.welcomeDeferred});}
      catch(e){if(life.mealPlanner===next)life.mealPlanner=old;throw e;}
    },
    close:()=>dialog.close()
  };
  frame.src='./menu.html?v='+APP_BUILD;
  const overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  dialog.addEventListener('close',()=>{
    document.body.style.overflow=overflow;
    dialog.remove();
    if(['menu','nutrition'].includes(new URLSearchParams(location.search).get('section'))){
      const url=new URL(location.href);
      url.searchParams.delete('section');
      history.replaceState(history.state,'',url);
    }
  },{once:true});
  dialog.append(frame);
  document.body.append(dialog);
  dialog.showModal();
}

function validLifeData(data){
  if(data?.mealPlanner!=null&&!validMealPlan(data.mealPlanner))return false;
  if(data==null)return true;
  if(typeof data!=='object'||Array.isArray(data))return false;
  if(!validOrganizer(data.organizer))return false;
  if(!validPersonal(data.personal))return false;
  if(!validPlannerMonths(data.monthPlanner))return false;
  if(data.nutrition!=null&&!validateNutrition(data.nutrition))return false;
  const record=x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&['text','links','image','image2'].every(k=>x[k]==null||typeof x[k]==='string')&&(x.entries==null||Array.isArray(x.entries)&&x.entries.every(record));
  for(const key of ['ideas','learning','media','places','blog','portfolio','preparation'])if(data[key]!=null&&(!Array.isArray(data[key])||!data[key].every(record)))return false;
  const dated=x=>x&&typeof x.id==='string'&&typeof x.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&!Number.isNaN(Date.parse(x.date));
  if(data.activities!=null&&(!Array.isArray(data.activities)||!data.activities.every(x=>dated(x)&&typeof x.title==='string'&&['gym','steps','other'].includes(x.kind))))return false;
  if(data.diary!=null&&(!Array.isArray(data.diary)||!data.diary.every(x=>dated(x)&&typeof x.title==='string'&&typeof x.html==='string')))return false;
  if(data.customSections!=null&&(!Array.isArray(data.customSections)||!data.customSections.every(s=>s&&typeof s.id==='string'&&s.id.startsWith('section-')&&typeof s.title==='string'&&Array.isArray(s.blocks)&&s.blocks.every(b=>b&&typeof b.id==='string'&&Object.hasOwn(SECTION_BLOCKS,b.type)&&typeof b.title==='string'&&Array.isArray(b.items)&&b.items.every(record)))))return false;
  if(data.weights!=null&&(!Array.isArray(data.weights)||!data.weights.every(x=>dated(x)&&Number.isFinite(x.value)&&x.value>0)))return false;
  return true;
}
function lifeData(){
  state.life??={};
  for(const key of ['ideas','learning','media','places','blog','portfolio','preparation','activities','weights','diary','plans'])if(!Array.isArray(state.life[key]))state.life[key]=[];
  return state.life;
}
function lifeUrl(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:'';}catch{return '';}}
function lifeLinks(text){return String(text||'').split('\n').map(line=>{const url=lifeUrl(line.trim());return url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(new URL(url).hostname)} ↗</a>`:''}).join('');}
function lifePicture(src){return typeof src==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(src)?`<img src="${esc(src)}" alt="" loading="lazy">`:'';}
function switchLife(section){
  if(!['home','activity','monthPlanner','personal'].includes(section)&&!visibleSections().some(s=>s.id===section))return;
  lifeSection=section;lifeDetail=null;
  setScreen(section==='home'?'home':'life');
}
function renderLife(){
  if(!$('#lifeContent'))return;
  const isLife=activeScreen==='life';
  $('#lifeContent').classList.toggle('diary-personal',lifeSection==='personal');
  $('#lifeContent').classList.toggle('life-monochrome',!['monthPlanner','personal','activity'].includes(lifeSection));
  $('#screenTitle').textContent=sectionName(lifeSection);
  $('.bottom-nav').hidden=isLife||lifeSection!=='home';
  renderSectionMenu();renderSectionSettings();
  if(!isLife)return;
  const data=lifeData();
  const custom=customSections().find(s=>s.id===lifeSection);if(custom){renderCustomSection(custom);return;}
  if(lifeSection==='personal'){personalUI().render();return;}
  if(lifeSection==='monthPlanner'){renderMonthPlanner();return;}
  if(lifeSection==='plans'){
    $('#lifeContent').innerHTML=`<form class="plan-entry"><input name="title" required aria-label="Новый план" placeholder="Что запланировать?" autocomplete="off"><button class="mini-icon" type="submit" aria-label="Добавить план">${icon('plus',20)}</button></form><div class="life-stack">${data.plans.map(plan=>`<div class="life-check-row"><label><input type="checkbox" data-plan-check="${esc(plan.id)}" ${plan.done?'checked':''}><span class="${plan.done?'life-done':''}">${esc(plan.title)}</span></label></div>`).join('')}</div>`;
    return;
  }
  if(lifeSection==='diary'){renderDiary();return;}
  if(lifeSection==='activity'){renderLifeActivity();return;}
  const container=$('#lifeContent'),collection=data[lifeSection];
  const book=lifeDetail&&collection.find(item=>item.id===lifeDetail);
  if(book){
    container.innerHTML=`<div class="section-row"><button class="text-button" data-life-back>‹ Все ${lifeSection==='learning'?'темы':'блокноты'}</button><button class="text-button" data-life-edit="${book.id}">Изменить</button></div><h2>${esc(book.title)}</h2>${book.text?`<p class="life-prose">${esc(book.text)}</p>`:''}<div class="section-row"><h2>Материалы</h2><button class="small-button" data-life-note-add>+ Добавить</button></div><div class="life-stack">${(book.entries||[]).map(item=>lifeCard(item,true)).join('')||'<p class="empty-state">Добавь заметку, картинку или ссылку.</p>'}</div>`;
    return;
  }
  const hint={ideas:'Одна задумка — один блокнот.',learning:'Собирай материалы в собственные темы.',media:'То, что хочется прочитать, посмотреть или пройти.',places:'Места, в которых хочется побывать.',blog:'Идеи для TikTok и блога.',portfolio:'Твои работы и будущие задумки.'}[lifeSection];
  container.innerHTML=`<div class="section-row"><p class="section-hint">${hint}</p><button class="small-button" data-life-add>+ Добавить</button></div><div class="${lifeSection==='media'?'life-stack':'life-gallery'}">${collection.map(item=>lifeCard(item)).join('')||'<p class="empty-state">Здесь пока пусто. Добавь первую запись.</p>'}</div>${lifeSection==='blog'?`<div class="section-row"><h2>Доучить / купить</h2><button class="text-button" data-life-prep-add>+ Добавить</button></div><div class="life-stack">${data.preparation.map(item=>`<div class="life-check-row"><label><input type="checkbox" data-life-check="${item.id}" ${item.done?'checked':''}><span class="${item.done?'life-done':''}">${esc(item.title)}</span></label><button class="mini-icon" data-life-prep-edit="${item.id}" aria-label="Изменить пункт">${icon('edit',18)}</button></div>`).join('')||'<p class="empty-state">Общий список подготовки ко всем идеям.</p>'}</div>`:''}`;
}
function lifeCard(item,note=false){
  const book=!note&&['ideas','learning'].includes(lifeSection);
  const badge=lifeSection==='portfolio'?(item.status==='done'?'Готовая работа':'Задумка'):lifeSection==='media'?({book:'Книга',film:'Фильм',series:'Сериал',game:'Игра'}[item.kind]||''):'';
  return `<article class="life-card ${lifeSection==='portfolio'?'portfolio-card':''}"><button class="life-card-open" ${book?'data-life-open':note?'data-life-note-edit':'data-life-edit'}="${esc(item.id)}">${item.image?lifePicture(item.image):lifeSection!=='media'?`<span class="life-cover-placeholder">${icon(book?'book':'sparkles',32)}</span>`:''}<span class="life-card-copy">${badge?`<small class="life-badge ${item.status==='done'?'done':''}">${badge}</small>`:''}<b>${esc(item.title)}</b>${lifeSection==='media'?`<small>${item.rating?`Оценка ${esc(item.rating)} / 5`:'Без оценки'}</small>`:''}</span></button>${!book&&item.text?`<p class="life-prose">${esc(item.text)}</p>`:''}${!book&&item.image2?lifePicture(item.image2):''}${!book?`<div class="life-links">${lifeLinks(item.links)}</div>`:''}</article>`;
}
function lifeEditor(item=null,{note=false}={}){
  const section=lifeSection,data=lifeData(),book=lifeDetail&&data[section].find(x=>x.id===lifeDetail);
  const collection=note?(book.entries??=[]):data[section],isBook=!note&&['ideas','learning'].includes(section),isMedia=section==='media';
  const fields=[{name:'title',label:isBook?(section==='learning'?'Название темы':'Название блокнота'):'Название',required:true,value:item?.title||''}];
  if(isMedia){
    fields.push({name:'kind',label:'Что это',type:'select',value:item?.kind||'book',options:[{value:'book',label:'Книга'},{value:'film',label:'Фильм'},{value:'series',label:'Сериал'},{value:'game',label:'Игра'}]},{name:'rating',label:'Оценка',type:'select',value:item?.rating||'',options:[{value:'',label:'Пока без оценки'},...Array.from({length:5},(_,i)=>({value:String(i+1),label:`${i+1} / 5`}))]});
  }else{
    fields.push({name:'text',label:isBook?'О задумке':'Заметка / описание',type:'textarea',value:item?.text||''},{name:'image',label:isBook?'Обложка':'Изображение',type:'file',accept:'image/*',preview:item?.image||''});
    if(section==='places')fields.push({name:'image2',label:'Вторая фотография',type:'file',accept:'image/*',preview:item?.image2||''});
    if(!isBook)fields.push({name:'links',label:'Ссылки — каждая с новой строки',type:'textarea',value:item?.links||'',help:'Адреса, начинающиеся с https:// или http://.'});
    if(section==='portfolio')fields.push({name:'status',label:'Статус',type:'select',value:item?.status||'idea',options:[{value:'idea',label:'Задумка'},{value:'done',label:'Готовая работа'}]});
    if(item?.image||item?.image2)fields.push({name:'removeImages',label:'Удалить прикреплённые изображения',type:'checkbox',value:false});
  }
  openModal(item?'Изменить запись':'Новая запись',fields,async values=>{
    if(!values.title.trim()){toast('Введи название');return;}
    if(values.links&&values.links.split('\n').some(line=>line.trim()&&!lifeUrl(line.trim()))){toast('Проверь ссылки: нужны полные адреса https:// или http://');return;}
    const next={...(item||{id:uid(),entries:[]}),title:values.title.trim()};
    for(const key of ['text','links','kind','rating','status'])if(values[key]!=null)next[key]=values[key];
    if(values.removeImages){delete next.image;delete next.image2;}
    for(const key of ['image','image2'])if(values[key])next[key]=await imageToDataUrl(values[key],1200);
    const before=cloneState(state);
    if(item)Object.assign(item,next);else collection.push(next);
    try{await commit();closeModal();}catch(error){state=before;renderAll();}
  },{extraAction:item?{label:'Удалить',handler:async()=>{
    if(!confirm(isBook?'Удалить блокнот со всеми материалами?':'Удалить запись?'))return;
    const before=cloneState(state);collection.splice(collection.indexOf(item),1);
    if(isBook)lifeDetail=null;
    try{await commit();closeModal();}catch(error){state=before;renderAll();}
  }}:null});
}
function lifePreparation(item=null){
  openModal('Доучить / купить',[{name:'title',label:'Что нужно сделать или приобрести',value:item?.title||'',required:true}],async v=>{
    if(!v.title.trim())return;
    if(item)item.title=v.title.trim();else lifeData().preparation.push({id:uid(),title:v.title.trim(),done:false});
    await commit();closeModal();
  },{extraAction:item?{label:'Удалить',handler:async()=>{if(!confirm('Удалить пункт?'))return;state.life.preparation=state.life.preparation.filter(x=>x.id!==item.id);await commit();closeModal();}}:null});
}
const LIFE_ACTIVITY_COLORS=['#537847','#b6547a','#526cad','#a2652b','#8254a6'];
function boardLayoutDialog(replaceWith=''){
  const {cards,menu,views}=boardState(),draft={cards:[...cards],menu:[...menu],views:{...views}};
  let group=replaceWith?'menu':'cards',swap=replaceWith,editing='';
  openModal('Настроить',[],async()=>{
    if(await saveBoard(b=>Object.assign(b,draft)))closeModal();
  },{submitLabel:'Готово'});
  const body=$('#modalBody');
  function render(){
    if(editing){
      const info=diaryDashboardSummary(),current=draft.views[editing]||0;
      body.innerHTML=`<div class="db-editor">
        ${boardButton('back',gardenLineIcon('chevronLeft',18)+' '+boardItems[editing][0],'db-back')}
        ${widgetViews[editing].map((name,index)=>`<div class="db-option">
          <div class="db-board" inert aria-hidden="true">${boardWidget(editing,info,index)}</div>
          ${boardButton('view:'+index,`<span>${name}</span><i></i>`,'db-select',`aria-pressed="${current===index}"`)}
        </div>`).join('')}</div>`;
      return;
    }
    const items=draft[group],isMenu=group==='menu',full=isMenu&&items.length===3;
    const available=boardOptions[group].filter(id=>!items.includes(id));
    const badge=id=>boardArt(boardItems[id][1])+`<b>${boardItems[id][0]}</b>`;
    const row=(id,j)=>{
      const label=boardItems[id][0];
      const actions=id==='finance'?'':j<0?dbIcon('add:'+id,full?'swap':'plus',(full?'Заменить вкладку на ':'Добавить · ')+label):
        (j>0?dbIcon('up:'+id,'arrowUp','Выше · '+label):'')+
        (j<items.length-1?dbIcon('down:'+id,'arrowDown','Ниже · '+label):'')+
        dbIcon('hide:'+id,'minus','Убрать · '+label);
      const title=isMenu||j===-1?badge(id):boardButton('choose:'+id,boardArt(boardItems[id][1])+`<span><b>${label}</b><small>${widgetViews[id][draft.views[id]||0]} ›</small></span>`,'db-view');
      return `<div class="db-arrange ${j===-1?'available':''}">${title}${actions}</div>`;
    };
    const tabs=[['cards','Главная'],['menu','Нижнее меню']].map(([id,title])=>boardButton('group:'+id,title,'',`aria-pressed="${group===id}"`)).join('');
    body.innerHTML=`<div class="db-editor">${swap?`<b>Вместо какой вкладки?</b>${items.map(id=>boardButton('swap:'+id,badge(id)+gardenLineIcon('chevronRight')+badge(swap),'db-swap')).join('')}${boardButton('group:menu','Назад','db-action')}`:
      `<div class="db-tabs">${tabs}</div>
      ${isMenu?`<div class="db-preview">${['dashboard','finance',...items].map(id=>`<div>${badge(id)}</div>`).join('')}</div>`:''}
      ${items.length||!isMenu?`<div class="db-arrlist">${isMenu?'':row('finance',-2)}${items.map(row).join('')}</div>`:''}
      ${available.length?`<small>${full?'Заменить вкладку':isMenu?'Добавить вкладку':'Добавить виджет'}</small><div class="db-arrlist">${available.map(id=>row(id,-1)).join('')}</div>`:''}`}</div>`;
    $('#modalSubmit').disabled=!!swap;
  }
  body.onclick=e=>{
    const action=e.target.closest('[data-board]')?.dataset.board;
    if(!action)return;
    const [cmd,id]=action.split(':'),items=draft[group],i=items.indexOf(id);
    if(cmd==='choose'){editing=id;body.scrollTop=0;}
    else if(cmd==='back'){editing='';}
    else if(cmd==='view'&&editing){draft.views[editing]=Number(id);editing='';}
    else if(cmd==='group'){group=id;swap='';}
    else if(cmd==='add'&&i<0){
      if(group==='menu'&&items.length===3)swap=id;
      else {items.push(id);if(group==='cards'){editing=id;body.scrollTop=0;}}
    }else if(cmd==='swap'&&i>=0&&swap){items[i]=swap;swap='';}
    else if(cmd==='hide'&&i>=0)items.splice(i,1);
    else if(cmd==='up'&&i>0)[items[i-1],items[i]]=[items[i],items[i-1]];
    else if(cmd==='down'&&i>=0&&i<items.length-1)[items[i+1],items[i]]=[items[i],items[i+1]];
    render();
  };
  render();
}
function boardSections(){
  openModal('Все разделы',[],closeModal,{submitLabel:'Готово'});
  $('#modalBody').innerHTML=`<div class="db-directory">${['finance','savings','wishlist','history','pet','activity','personal','menu','payments','gifts','purchases','monthPlanner','settings'].map(key=>{
    const [title,img]=boardItems[key]||({payments:['Платежи','card'],gifts:['Подарки','gift'],purchases:['Покупки','bag'],monthPlanner:['Ежедневник','book'],settings:['Настройки','settings']})[key];
    return boardButton('go:'+key,(img==='settings'?gardenLineIcon('settings'):boardArt(img))+title);
  }).join('')}</div>`;
}
function renderLifeActivity(){
  const data=lifeData(),dates=sportWeek(sportOffset);
  const rows=boardState().types.map((t,i)=>{
    const slots=sportDays.filter((_,j)=>Object.hasOwn(t.days,dates[j])).join(' · ');
    const count=t.frequency+([2,3,4].includes(t.frequency)?' раза':' раз')+' в неделю';
    return boardButton('edit:'+i,boardArt(t.icon)+`<span><b>${esc(t.title)}</b><small>${count}</small></span><small>${slots}</small>`+gardenLineIcon('edit',16),'db-type');
  }).join('');
  $('#lifeContent').innerHTML=`<div class="db-board db-sport"><h1>Активность</h1>
    <section class="db-calendar"><div class="db-weeknav">${dbIcon('previous','chevronLeft','Предыдущая неделя')}<b>${sportRange(dates)}</b>${dbIcon('next','chevronRight','Следующая неделя')}</div>${sportRibbon(dates)}</section>
    ${sportOffset?boardButton('current','Текущая неделя','db-link'):''}
    <h2>Мои занятия</h2><div>${rows}</div>
    ${boardButton('edit:new',gardenLineIcon('plus')+'Добавить занятие','db-action')}
    ${data.activities.length||data.weights.length?boardButton('archive','Архив занятий и замеров '+gardenLineIcon('chevronRight',15),'db-link'):''}</div>`;
}
function sportEditor(index){
  const item=boardState().types[index],id=item?.id||uid(),dates=sportWeek(sportOffset);
  openModal(item?'Занятие':'Новое занятие',[],async values=>{
    if(!values.title.trim()){toast('Название не заполнено');return;}
    if(boardState().types.some(t=>t.id!==id&&t.title.toLowerCase()===values.title.trim().toLowerCase())){toast('Такое занятие уже есть');return;}
    if(item&&dates.some((d,j)=>item.days[d]&&!values['day'+j])&&!confirm('Убрать занятие с отмеченных дней этой недели?'))return;
    if(await saveBoard(b=>upsertSport(b,id,values,dates)))closeModal();
  },{extraAction:item?{label:'Удалить занятие',handler:async()=>{
    if(confirm('Удалить занятие и все его отметки за все недели?')&&await saveBoard(b=>{b.types=b.types.filter(t=>t.id!==id);}))closeModal();
  }}:null});
  const body=$('#modalBody');
  const picker=Object.entries(sportIcons).map(([key,title])=>`<label title="${title}"><input type="radio" name="sportIcon" value="${key}" aria-label="${title}" ${(item?.icon||'shoe')===key?'checked':''}>${boardArt(key)}</label>`).join('');
  const days=dates.map((d,j)=>`<label><input type="checkbox" name="day${j}" aria-label="${sportDays[j]} ${d}" ${Object.hasOwn(item?.days||{},d)?'checked':''}><small>${sportDays[j]}</small><b>${Number(d.slice(-2))}</b></label>`).join('');
  body.insertAdjacentHTML('afterbegin',`<div class="db-editor">
    <label class="form-field"><span>Название</span><input name="title" maxlength="40" required value="${esc(item?.title||'')}"></label>
    <small>Иконка</small><div class="db-choices">${picker}</div>
    <div class="db-frequency"><span>Раз в неделю</span>${dbIcon('less','minus','Реже')}<output aria-live="polite">${item?.frequency||1}</output><input type="hidden" name="frequency" value="${item?.frequency||1}">${dbIcon('more','plus','Чаще')}</div>
    <small>Дни занятий · ${sportRange(dates)}</small><div class="db-choices db-pickdays">${days}</div></div>`);
  body.onclick=e=>{
    const cmd=e.target.closest('[data-board]')?.dataset.board;
    if(!['less','more'].includes(cmd))return;
    const input=body.querySelector('[name="frequency"]');
    input.value=Math.min(7,Math.max(1,Number(input.value)+(cmd==='less'?-1:1)));
    body.querySelector('output').textContent=input.value;
  };
}
function sportSettings(){
  openModal('Настройки активности',[],closeModal,{submitLabel:'Готово'});
  $('#modalBody').innerHTML=`<div class="db-editor"><small>${sportRange(sportWeek(sportOffset))}</small>${boardState().types.map((t,i)=>boardButton('edit:'+i,boardArt(t.icon)+`<span>${esc(t.title)}</span>`+gardenLineIcon('chevronRight',16),'db-type')).join('')}${boardButton('edit:new','Добавить занятие','db-action')}</div>`;
}
async function handleBoard(action){
  const [cmd,arg,date]=action.split(':');
  if(cmd==='sessions')sportDayDialog(arg);
  if(cmd==='layout')boardLayoutDialog();
  if(cmd==='sections')boardSections();
  if(cmd==='nutrition-settings')openMealPlanner(true);
  if(cmd==='go'){
    closeModal();
    if(arg==='settings')openOverlay('settings');
    else if(['payments','gifts','purchases'].includes(arg)){selectedPeriodKey=currentPeriod().key;if(arg==='purchases')purchaseTab='required';setScreen(arg);}
    else openGardenSection(arg);
  }
  if(cmd==='setup'){sportOffset=0;sportSettings();}
  if(cmd==='archive'){
    openModal('Архив',[],closeModal,{submitLabel:'Готово'});
    $('#modalBody').innerHTML=`<div class="db-editor">${[...lifeData().activities,...lifeData().weights].sort((a,b)=>b.date.localeCompare(a.date)).map(x=>`<div class="db-archive"><span>${esc(x.title??x.value+' кг')}</span><small>${esc(x.date)}</small></div>`).join('')}</div>`;
  }
  if(cmd==='edit')sportEditor(arg);
  if(['previous','next','current'].includes(cmd)){
    sportOffset=cmd==='current'?0:sportOffset+(cmd==='next'?1:-1);renderLifeActivity();
  }
  if(cmd==='mark'){
    await saveBoard(b=>{
      const days=b.types[arg]?.days;
      if(days&&Object.hasOwn(days,date))days[date]=!days[date];
    });
  }
}

function lifeActivityEditor(date,item=null){
  openModal('Активность',[{name:'date',label:'Дата',type:'date',required:true,value:item?.date||date},{name:'kind',label:'Тип',type:'select',value:item?.kind||'gym',options:[{value:'gym',label:'Зал'},{value:'steps',label:'План по шагам выполнен'},{value:'other',label:'Другая активность'}]},{name:'title',label:'Название другой активности',value:item?.kind==='other'?item.title:''},{name:'color',label:'Цвет другой активности',type:'palette',value:item?.color||LIFE_ACTIVITY_COLORS[2],options:LIFE_ACTIVITY_COLORS.map(value=>({value,label:value}))}],async v=>{
    if(!v.date||!['gym','steps','other'].includes(v.kind))return;
    const title=v.kind==='gym'?'Зал':v.kind==='steps'?'Шаги':v.title.trim();
    if(!title){toast('Укажи название активности');return;}
    const list=lifeData().activities;
    if(list.some(x=>x.id!==item?.id&&x.date===v.date&&x.title===title)){toast('Эта активность уже отмечена');return;}
    const row={id:item?.id||uid(),date:v.date,kind:v.kind,title,color:v.kind==='other'?safeHex(v.color,LIFE_ACTIVITY_COLORS[2]):LIFE_ACTIVITY_COLORS[v.kind==='gym'?0:1]};
    if(item)Object.assign(item,row);else list.push(row);await commit();closeModal();
  },{extraAction:item?{label:'Убрать отметку',handler:async()=>{state.life.activities=state.life.activities.filter(x=>x.id!==item.id);await commit();closeModal();}}:null});
}
function lifeWeightEditor(item=null){
  openModal('Запись веса',[{name:'date',label:'Дата',type:'date',required:true,value:item?.date||todayISO()},{name:'value',label:'Вес, кг',type:'money',required:true,value:item?.value||''}],async v=>{
    if(!v.date||!Number.isFinite(v.value)||v.value<=0){toast('Введи вес больше нуля');return;}
    const list=lifeData().weights,existing=item||list.find(x=>x.date===v.date);
    if(item&&list.some(x=>x.id!==item.id&&x.date===v.date)){toast('На эту дату уже есть запись');return;}
    if(existing)Object.assign(existing,{date:v.date,value:v.value});else list.push({id:uid(),date:v.date,value:v.value});
    await commit();closeModal();
  },{extraAction:item?{label:'Удалить запись',handler:async()=>{if(!confirm('Удалить запись веса?'))return;state.life.weights=state.life.weights.filter(x=>x.id!==item.id);await commit();closeModal();}}:null});
}
const plannerWeekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
let plannerMonth='';
function plannerCalendar(key){
  const first=parseISODate(key+'-01');
  return {first,offset:(first.getDay()+6)%7,days:new Date(first.getFullYear(),first.getMonth()+1,0).getDate()};
}
function newPlannerMonth(){
  return {focus:'',step:'',events:{},lists:[{title:'',items:[]},{title:'',items:[]},{title:'Остальные дела',items:[]}],habits:Array.from({length:3},()=>({title:'',days:[]}))};
}
function validPlannerMonths(months){
  if(months==null)return true;
  if(typeof months!=='object'||Array.isArray(months))return false;
  const isText=x=>typeof x==='string';
  return Object.entries(months).every(([key,p])=>{
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)||!p||!isText(p.focus)||!isText(p.step)||!p.events||typeof p.events!=='object'||Array.isArray(p.events))return false;
    const {days}=plannerCalendar(key);
    return Object.entries(p.events).every(([d,v])=>/^[1-9]\d?$/.test(d)&&Number(d)<=days&&isText(v))
      &&Array.isArray(p.lists)&&p.lists.length===3&&p.lists.every(l=>l&&isText(l.title)&&Array.isArray(l.items)&&l.items.every(t=>t&&isText(t.id)&&isText(t.title)&&typeof t.done==='boolean'))
      &&Array.isArray(p.habits)&&p.habits.length===3&&p.habits.every(h=>h&&isText(h.title)&&Array.isArray(h.days)&&h.days.every(d=>Number.isInteger(d)&&d>=1&&d<=days));
  });
}
function plannerPage(key,create=false){
  const data=lifeData();
  if(!create)return data.monthPlanner?.[key]||newPlannerMonth();
  return (data.monthPlanner??={})[key]??=newPlannerMonth();
}
function renderMonthPlanner(){
  plannerMonth||=todayISO().slice(0,7);
  const p=plannerPage(plannerMonth),{first,offset,days}=plannerCalendar(plannerMonth),today=todayISO();
  const dayButtons=Array.from({length:days},(_,i)=>{
    const d=i+1,text=p.events[d]||'',isToday=today===plannerMonth+'-'+String(d).padStart(2,'0');
    return `<button type="button" class="mp-day" data-mp-day="${d}" ${isToday?'aria-current="date"':''} aria-label="${esc(new Date(first.getFullYear(),first.getMonth(),d).toLocaleDateString('ru-RU',{day:'numeric',month:'long'})+(text?': '+text:''))}"><b>${d}</b>${text?`<span>${esc(text)}</span>`:''}</button>`;
  }).join('');
  const lists=p.lists.map((l,i)=>`<section class="mp-list"><div class="mp-row"><h3>${esc(l.title||'Категория '+(i+1))}</h3>${i===2?'':`<button type="button" class="mp-link" data-mp-list="${i}" aria-label="Переименовать категорию ${i+1}">Изменить</button>`}</div>${l.items.map(t=>`<div class="mp-task"><label><input type="checkbox" data-mp-check="${esc(t.id)}" data-mp-group="${i}" ${t.done?'checked':''}><span>${esc(t.title)}</span></label><button type="button" class="mp-link" data-mp-task="${esc(t.id)}" data-mp-group="${i}" aria-label="Изменить задачу: ${esc(t.title)}">···</button></div>`).join('')}<button type="button" class="mp-link" data-mp-add="${i}">+ Добавить дело</button></section>`).join('');
  const habits=p.habits.map((h,i)=>`<div class="mp-habit"><div class="mp-row"><button type="button" class="mp-link" data-mp-name="${i}">${esc(h.title||'Назвать привычку '+(i+1))}</button><small data-mp-count="${i}">${h.days.length} / ${days}</small></div><div class="mp-dots">${Array.from({length:days},(_,j)=>`<button type="button" data-mp-mark="${j+1}" data-mp-habit="${i}" aria-label="${esc(h.title||'Привычка '+(i+1))}: день ${j+1}" aria-pressed="${h.days.includes(j+1)}">${j+1}</button>`).join('')}</div></div>`).join('');
  $('#lifeContent').innerHTML=`<article class="mp"><header class="mp-intro"><small>ПЛАН НА МЕСЯЦ</small><h1>Ежедневник</h1></header>
   <div class="mp-month"><button type="button" data-mp-shift="-1" aria-label="Предыдущий месяц">‹</button><strong aria-live="polite">${esc(new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(first))}</strong><button type="button" data-mp-shift="1" aria-label="Следующий месяц">›</button></div>
   <section class="mp-card mp-focus"><div class="mp-row"><h2>Фокус месяца</h2><button type="button" class="mp-link" data-mp-focus>${p.focus||p.step?'Изменить':'Заполнить'}</button></div><p>${esc(p.focus||'Какое дело сейчас самое важное?')}</p>${p.step?`<small>Минимальный шаг: ${esc(p.step)}</small>`:''}</section>
   <section class="mp-card"><h2>Календарь</h2><small>Нажми на дату, чтобы записать событие.</small><div class="mp-grid">${plannerWeekdays.map(d=>`<small>${d}</small>`).join('')}${'<span aria-hidden="true"></span>'.repeat(offset)}${dayButtons}</div></section>
   <section class="mp-card"><h2>Дела по категориям</h2><div class="mp-lists">${lists}</div></section>
   <section class="mp-card"><h2>Трекер привычек</h2><small>Нажми на день, чтобы отметить привычку.</small>${habits}</section></article>`;
}
function bindMonthPlanner(){
  const root=$('#lifeContent');
  root.addEventListener('click',async e=>{
    const b=e.target.closest('button');
    if(lifeSection!=='monthPlanner'||!b||!b.closest('.mp'))return;
    const d=b.dataset,key=plannerMonth,p=plannerPage(key);
    const save=async change=>{change(plannerPage(key,true));await commit();closeModal();};
    if(d.mpShift){
      const step=Number(d.mpShift);plannerMonth=shiftPeriodKey(key,step);renderMonthPlanner();
      root.querySelector(`[data-mp-shift="${step}"]`)?.focus();return;
    }
    if(d.mpDay){
      const label=parseISODate(key+'-'+d.mpDay.padStart(2,'0')).toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
      openModal(label,[{name:'event',label:'Что запланировано',type:'textarea',value:p.events[d.mpDay]||''}],v=>save(page=>{const note=v.event.trim();if(note)page.events[d.mpDay]=note;else delete page.events[d.mpDay];}));return;
    }
    if(Object.hasOwn(d,'mpFocus')){
      openModal('Фокус месяца',[{name:'focus',label:'Главное дело',type:'textarea',value:p.focus},{name:'step',label:'Минимальный шаг',value:p.step}],v=>save(page=>{page.focus=v.focus.trim();page.step=v.step.trim();}));return;
    }
    if(d.mpList||d.mpName){
      const habit=d.mpName!==undefined,i=Number(habit?d.mpName:d.mpList),entry=(habit?p.habits:p.lists)[i];
      openModal(habit?'Название привычки':'Название категории',[{name:'title',label:'Название',value:entry.title}],v=>save(page=>{(habit?page.habits:page.lists)[i].title=v.title.trim();}));return;
    }
    if(d.mpAdd||d.mpTask){
      const i=Number(d.mpAdd??d.mpGroup),task=p.lists[i].items.find(t=>t.id===d.mpTask);
      openModal(task?'Изменить дело':'Добавить дело',[{name:'title',label:'Дело',required:true,value:task?.title||''}],v=>{
        const title=v.title.trim();if(!title)return;
        return save(page=>{const list=page.lists[i].items;if(task)list.find(t=>t.id===task.id).title=title;else list.push({id:uid(),title,done:false});});
      },{extraAction:task?{label:'Удалить дело',handler:()=>save(page=>{page.lists[i].items=page.lists[i].items.filter(t=>t.id!==task.id);})}:null});return;
    }
    if(d.mpMark){
      const i=Number(d.mpHabit),day=Number(d.mpMark),habit=plannerPage(key,true).habits[i],before=habit.days;
      const next=before.includes(day)?before.filter(x=>x!==day):[...before,day];habit.days=next;
      const refresh=()=>{b.setAttribute('aria-pressed',String(habit.days.includes(day)));root.querySelector(`[data-mp-count="${i}"]`).textContent=`${habit.days.length} / ${plannerCalendar(key).days}`;};
      refresh();try{await commit(false);}catch{if(habit.days===next){habit.days=before;if(b.isConnected)refresh();}}
    }
  });
  root.addEventListener('change',async e=>{
    const input=e.target.closest('[data-mp-check]');if(!input||lifeSection!=='monthPlanner')return;
    const item=plannerPage(plannerMonth,true).lists[Number(input.dataset.mpGroup)].items.find(t=>t.id===input.dataset.mpCheck);
    if(!item)return;
    const before=item.done,next=input.checked;item.done=next;
    try{await commit(false);}catch{if(item.done===next){item.done=before;input.checked=before;}}
  });
}

function bindLife(){
  const content=$('#lifeContent');
  content.addEventListener('submit',async event=>{
    if(!event.target.matches('.plan-entry'))return;
    event.preventDefault();
    const input=event.target.elements.title,title=input.value.trim();
    if(!title){input.focus();return;}
    input.value='';
    lifeData().plans.push({id:uid(),title,done:false});
    await commit();
    content.querySelector('.plan-entry input')?.focus();
  });
  content.addEventListener('change',async event=>{
    const input=event.target.closest('[data-plan-check]');
    if(!input)return;
    const plan=lifeData().plans.find(item=>item.id===input.dataset.planCheck);
    if(plan){plan.done=input.checked;await commit();}
  });
  document.addEventListener('click',e=>{
    const find=key=>e.target.closest('['+key+']');
    if(find('data-life-section')){switchLife(find('data-life-section').dataset.lifeSection);return;}
    if(activeScreen!=='life')return;
    const data=lifeData(),list=data[lifeSection],book=lifeDetail&&list?.find(x=>x.id===lifeDetail);
    if(find('data-life-add'))lifeEditor();
    if(find('data-life-edit'))lifeEditor(list.find(x=>x.id===find('data-life-edit').dataset.lifeEdit));
    if(find('data-life-open')){lifeDetail=find('data-life-open').dataset.lifeOpen;renderLife();window.scrollTo(0,0);}
    if(find('data-life-back')){lifeDetail=null;renderLife();}
    if(find('data-life-note-add'))lifeEditor(null,{note:true});
    if(find('data-life-note-edit'))lifeEditor(book.entries.find(x=>x.id===find('data-life-note-edit').dataset.lifeNoteEdit),{note:true});
    if(find('data-life-prep-add'))lifePreparation();
    if(find('data-life-prep-edit'))lifePreparation(data.preparation.find(x=>x.id===find('data-life-prep-edit').dataset.lifePrepEdit));
    if(find('data-life-month')){activityMonth=shiftPeriodKey(activityMonth,Number(find('data-life-month').dataset.lifeMonth));renderLifeActivity();}
    if(find('data-life-day'))lifeActivityEditor(find('data-life-day').dataset.lifeDay);
    if(find('data-life-activity'))lifeActivityEditor('',data.activities.find(x=>x.id===find('data-life-activity').dataset.lifeActivity));
    if(find('data-life-weight-add'))lifeWeightEditor();
    if(find('data-life-weight'))lifeWeightEditor(data.weights.find(x=>x.id===find('data-life-weight').dataset.lifeWeight));
  });
  document.addEventListener('change',async e=>{if(e.target.matches('[data-life-check]')){lifeData().preparation.find(x=>x.id===e.target.dataset.lifeCheck).done=e.target.checked;await commit();}});
}

let diaryQuery='',diaryDirty=false,diarySelection=null;
function cleanDiaryHtml(html){
  const doc=new DOMParser().parseFromString(String(html||''),'text/html');
  const allowed=new Set(['P','DIV','BR','B','STRONG','I','EM','U','S','STRIKE','H1','H2','H3','H4','UL','OL','LI','BLOCKQUOTE','PRE','CODE','A','IMG','TABLE','TBODY','THEAD','TR','TD','TH','HR','SPAN','FONT','INPUT']);
  const output=document.createElement('div');
  const copy=(node,parent)=>{
    if(node.nodeType===3){parent.append(document.createTextNode(node.textContent));return;}
    if(node.nodeType!==1||['SCRIPT','STYLE','IFRAME','OBJECT','SVG','MATH','FORM','BUTTON','VIDEO','AUDIO'].includes(node.tagName))return;
    if(!allowed.has(node.tagName)){for(const child of node.childNodes)copy(child,parent);return;}
    if(node.tagName==='INPUT'&&node.getAttribute('type')!=='checkbox')return;
    const el=document.createElement(node.tagName.toLowerCase());
    if(node.tagName==='A'){const href=lifeUrl(node.getAttribute('href'));if(href){el.setAttribute('href',href);el.setAttribute('target','_blank');el.setAttribute('rel','noopener noreferrer');}}
    if(node.tagName==='IMG'){const src=node.getAttribute('src')||'';if(!/^data:image\/(png|jpeg|webp);base64,/.test(src))return;el.setAttribute('src',src);el.setAttribute('alt',node.getAttribute('alt')||'');}
    if(node.tagName==='INPUT'){el.setAttribute('type','checkbox');if(node.hasAttribute('checked'))el.setAttribute('checked','');}
    if(node.tagName==='FONT'){
      const color=node.getAttribute('color');if(color&&/^#[0-9a-f]{3,8}$/i.test(color))el.setAttribute('color',color);
      const size=node.getAttribute('size');if(/^[1-7]$/.test(size||''))el.setAttribute('size',size);
    }
    const align=node.style.textAlign||node.getAttribute('align');
    if(['left','center','right','justify'].includes(align))el.style.textAlign=align;
    for(const prop of ['color','backgroundColor']){const color=node.style[prop];if(color&&/^(#[0-9a-f]{3,8}|rgba?\([\d\s,.%]+\))$/i.test(color))el.style[prop]=color;}
    if(['normal','bold','bolder','400','500','600','700','800','900'].includes(node.style.fontWeight))el.style.fontWeight=node.style.fontWeight;
    if(['normal','italic','oblique'].includes(node.style.fontStyle))el.style.fontStyle=node.style.fontStyle;
    if(['underline','line-through','underline line-through'].includes(node.style.textDecorationLine))el.style.textDecorationLine=node.style.textDecorationLine;
    if(/^(\d{1,2}(\.\d+)?)px$/.test(node.style.fontSize))el.style.fontSize=node.style.fontSize;
    for(const child of node.childNodes)copy(child,el);
    parent.append(el);
  };
  for(const node of doc.body.childNodes)copy(node,output);
  return output.innerHTML;
}
function diaryPlain(html){const doc=new DOMParser().parseFromString(String(html||''),'text/html');return doc.body.textContent||'';}
function renderDiary(){
  const rows=lifeData().diary.filter(item=>(item.title+' '+diaryPlain(item.html)).toLocaleLowerCase('ru').includes(diaryQuery.toLocaleLowerCase('ru'))).sort((a,b)=>b.date.localeCompare(a.date)||String(b.updatedAt).localeCompare(String(a.updatedAt)));
  $('#lifeContent').innerHTML=`<div class="section-row"><p class="section-hint">Мысли, события и личные записи.</p><button class="small-button" data-diary-add>+ Запись</button></div><label class="form-field diary-search"><span>Поиск по дневнику</span><input type="search" data-diary-search value="${esc(diaryQuery)}" placeholder="Название или текст"></label><div id="diaryList" class="life-stack">${diaryCards(rows)}</div>`;
}
function diaryCards(rows){return rows.map(item=>`<button class="diary-entry" data-diary-open="${esc(item.id)}"><small>${esc(dateLabel(item.date))}</small><b>${esc(item.title)}</b><span>${esc(diaryPlain(item.html).slice(0,160))||'Запись с изображением'}</span></button>`).join('')||'<p class="empty-state">Записей пока нет или ничего не найдено.</p>';}
function openDiary(item){
  $('#lifeContent').innerHTML=`<div class="section-row"><button class="text-button" data-diary-back>‹ Все записи</button><button class="small-button" data-diary-edit="${esc(item.id)}">Изменить</button></div><article class="diary-reading"><small>${esc(dateLabel(item.date))}</small><h2>${esc(item.title)}</h2><div class="diary-document">${cleanDiaryHtml(item.html)}</div></article>`;
  $('#lifeContent .diary-document').querySelectorAll('input').forEach(el=>el.disabled=true);
  window.scrollTo(0,0);
}
function diaryEditorField(html){
  const commands=[['bold','Жирный','<b>Ж</b>'],['italic','Курсив','<i>К</i>'],['underline','Подчёркивание','<u>Ч</u>'],['strikeThrough','Зачёркивание','<s>А</s>'],['insertUnorderedList','Маркированный список','• Список'],['insertOrderedList','Нумерованный список','1. Список'],['justifyLeft','По левому краю','Влево'],['justifyCenter','По центру','Центр'],['justifyRight','По правому краю','Вправо'],['indent','Увеличить отступ','→'],['outdent','Уменьшить отступ','←'],['undo','Отменить','↶'],['redo','Повторить','↷'],['removeFormat','Убрать оформление','Очистить стиль']];
  return `<div class="diary-editor-shell"><div class="diary-toolbar" role="toolbar" aria-label="Форматирование записи"><label class="diary-format-label">Стиль<select data-diary-format aria-label="Стиль текста"><option value="p">Обычный текст</option><option value="h1">Заголовок 1</option><option value="h2">Заголовок 2</option><option value="h3">Заголовок 3</option><option value="blockquote">Цитата</option></select></label><label class="diary-format-label">Размер<select data-diary-size aria-label="Размер текста"><option value="2">Мелкий</option><option value="3" selected>Обычный</option><option value="4">Крупный</option><option value="5">Очень крупный</option></select></label>${commands.map(([cmd,label,text])=>`<button type="button" data-diary-command="${cmd}" title="${label}" aria-label="${label}">${text}</button>`).join('')}<label class="diary-color">Текст<input type="color" data-diary-color="foreColor" value="#303030" aria-label="Цвет текста"></label><label class="diary-color">Маркер<input type="color" data-diary-color="hiliteColor" value="#f6e7a6" aria-label="Цвет выделения"></label><button type="button" data-diary-insert="check">☑ Чек-лист</button><button type="button" data-diary-insert="link">Ссылка</button><button type="button" data-diary-insert="table">Таблица</button><button type="button" data-diary-insert="image">Фото</button><input id="diaryImageFile" type="file" accept="image/*" hidden></div><div id="diaryEditor" class="diary-document diary-editable" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Текст записи" data-rich-editor="html" spellcheck="true">${cleanDiaryHtml(html)}</div><small id="diaryWordCount" class="field-help"></small><p class="field-help">Нажми «Сохранить», чтобы записать изменения. Фото сохраняются вместе с записью.</p></div>`;
}
function diaryEditor(item=null){
  diaryDirty=false;diarySelection=null;
  openModal(item?'Редактировать запись':'Новая запись дневника',[
    {name:'title',label:'Название',required:true,value:item?.title||''},
    {name:'date',label:'Дата',type:'date',required:true,value:item?.date||todayISO()},
    {name:'html',type:'diary',value:item?.html||''}
  ],async v=>{
    if(!v.title.trim()||!v.date)return;
    const before=cloneState(state),record={id:item?.id||uid(),title:v.title.trim(),date:v.date,html:cleanDiaryHtml(v.html),updatedAt:new Date().toISOString()};
    const existing=lifeData().diary.find(x=>x.id===record.id);if(existing)Object.assign(existing,record);else lifeData().diary.push(record);
    try{await commit();diaryDirty=false;closeModal();openDiary(record);}catch{state=before;renderAll();}
  },{extraAction:item?{label:'Удалить запись',handler:async()=>{
    if(!confirm('Удалить запись дневника?'))return;
    const before=cloneState(state);state.life.diary=lifeData().diary.filter(x=>x.id!==item.id);
    try{await commit();diaryDirty=false;closeModal();}catch{state=before;renderAll();}
  }}:null});
  $('#modalBackdrop').classList.add('diary-modal');diaryCount();
}
function diaryCount(){const el=$('#diaryEditor');if(!el)return;const text=el.innerText.trim();$('#diaryWordCount').textContent=`${text?text.split(/\s+/).length:0} слов · ${text.length} знаков`;}
function diaryRememberSelection(){
  const editor=$('#diaryEditor'),sel=window.getSelection();
  if(editor&&sel?.rangeCount&&editor.contains(sel.getRangeAt(0).commonAncestorContainer))diarySelection=sel.getRangeAt(0).cloneRange();
}
function diaryRestoreSelection(){
  const editor=$('#diaryEditor');if(!editor)return false;editor.focus();
  const sel=window.getSelection();sel.removeAllRanges();
  if(diarySelection&&editor.contains(diarySelection.commonAncestorContainer))sel.addRange(diarySelection);
  else{const range=document.createRange();range.selectNodeContents(editor);range.collapse(false);sel.addRange(range);}
  return true;
}
function diaryCommand(command,value=null){
  if(!diaryRestoreSelection())return;
  document.execCommand(command,false,value);diaryDirty=true;diaryRememberSelection();diaryCount();
}
function bindDiary(){
  document.addEventListener('selectionchange',diaryRememberSelection);
  document.addEventListener('pointerdown',e=>{if(e.target.closest('.diary-toolbar'))diaryRememberSelection();if(e.target.closest('[data-diary-command],[data-diary-insert]'))e.preventDefault();});
  document.addEventListener('click',e=>{
    const action=e.target.closest('[data-diary-add],[data-diary-edit],[data-diary-open],[data-diary-back]');
    if(action){
      if(action.hasAttribute('data-diary-add'))diaryEditor();
      else if(action.hasAttribute('data-diary-back'))renderDiary();
      else{const item=lifeData().diary.find(x=>x.id===(action.dataset.diaryEdit||action.dataset.diaryOpen));if(item)action.hasAttribute('data-diary-edit')?diaryEditor(item):openDiary(item);}
    }
    const cmd=e.target.closest('[data-diary-command]');if(cmd)diaryCommand(cmd.dataset.diaryCommand);
    const insert=e.target.closest('[data-diary-insert]');if(!insert)return;
    const kind=insert.dataset.diaryInsert;
    if(kind==='image')$('#diaryImageFile').click();
    if(kind==='check')diaryCommand('insertHTML','<p><input type="checkbox"> Пункт списка</p><p><br></p>');
    if(kind==='link'){const url=prompt('Адрес ссылки (https://...)');if(url){const safe=lifeUrl(url);if(safe)diaryCommand('createLink',safe);else toast('Введи полный адрес https:// или http://');}}
    if(kind==='table'){
      const answer=prompt('Строки × столбцы (например 3x2)','3x2');if(!answer)return;
      const match=answer.match(/^\s*(\d+)\s*[xх×*]\s*(\d+)\s*$/i);if(!match||+match[1]<1||+match[1]>20||+match[2]<1||+match[2]>6){toast('Укажи от 1 до 20 строк и от 1 до 6 столбцов');return;}
      diaryCommand('insertHTML',`<table><tbody>${Array.from({length:+match[1]},()=>`<tr>${'<td><br></td>'.repeat(+match[2])}</tr>`).join('')}</tbody></table><p><br></p>`);
    }
  });
  document.addEventListener('input',e=>{
    if(e.target.matches('[data-diary-search]')){
      diaryQuery=e.target.value;
      const rows=lifeData().diary.filter(item=>(item.title+' '+diaryPlain(item.html)).toLocaleLowerCase('ru').includes(diaryQuery.toLocaleLowerCase('ru'))).sort((a,b)=>b.date.localeCompare(a.date));
      $('#diaryList').innerHTML=diaryCards(rows);return;
    }
    if($('#diaryEditor')&&e.target.closest('#modalForm')){diaryDirty=true;diaryCount();}
  });
  document.addEventListener('change',async e=>{
    if(e.target.matches('[data-diary-format]'))diaryCommand('formatBlock',e.target.value);
    if(e.target.matches('[data-diary-size]'))diaryCommand('fontSize',e.target.value);
    if(e.target.matches('[data-diary-color]'))diaryCommand(e.target.dataset.diaryColor,e.target.value);
    if(e.target.matches('#diaryEditor input[type=checkbox]')){e.target.toggleAttribute('checked',e.target.checked);diaryDirty=true;}
    if(e.target.id==='diaryImageFile'&&e.target.files[0]){
      const editor=$('#diaryEditor');
      try{const src=await imageToDataUrl(e.target.files[0],1600);if(editor===$('#diaryEditor'))diaryCommand('insertHTML',`<p><img src="${src}" alt=""></p><p><br></p>`);}catch{toast('Не удалось открыть изображение');}
      e.target.value='';
    }
  });
  document.addEventListener('paste',e=>{
    if(!e.target.closest('#diaryEditor'))return;
    e.preventDefault();
    const html=e.clipboardData.getData('text/html'),plain=e.clipboardData.getData('text/plain');
    diaryCommand('insertHTML',html?cleanDiaryHtml(html):esc(plain).replace(/\n/g,'<br>'));
  });
  document.addEventListener('drop',e=>{if(e.target.closest('#diaryEditor'))e.preventDefault();});
  window.addEventListener('beforeunload',e=>{if(diaryDirty){e.preventDefault();e.returnValue='';}});
}

const SECTION_BLOCKS={notebooks:'Блокноты',notes:'Заметки',checklist:'Список дел',calendar:'Календарь',gallery:'Галерея',recipes:'Рецепты',links:'Ссылки'};
const SECTION_TEMPLATES={
 notebooks:{title:'Блокноты',description:'Отдельные задумки с заметками, фото и ссылками',blocks:['notebooks']},
 checklist:{title:'Список',description:'Дела, покупки или подготовка с отметками',blocks:['checklist']},
 calendar:{title:'Календарь отметок',description:'События и привычки с цветными отметками',blocks:['calendar']},
 gallery:{title:'Коллекция референсов',description:'Галерея изображений и заметки',blocks:['gallery','notes']},
 recipes:{title:'Рецепты и покупки',description:'Фото, ингредиенты, приготовление и список покупок',blocks:['recipes','checklist']},
 project:{title:'Личный проект',description:'Блокноты, задачи и даты в одном месте',blocks:['notebooks','checklist','calendar']},
 learning:{title:'Моя библиотека знаний',description:'Темы для изучения, полезные ссылки и список дел',blocks:['notebooks','links','checklist']},
 blank:{title:'Собрать самостоятельно',description:'Выбери нужные блоки и дай им свои названия',blocks:['notes']}
};
let sectionDrag=null,sectionSuppressUntil=0,sectionCalendarMonth=toISODate(new Date()).slice(0,7);
function customSections(){const data=lifeData();if(!Array.isArray(data.customSections))data.customSections=[];return data.customSections;}
function sectionCatalog(){
  const names=state.settings.appSectionNames||{};
  return [...Object.entries(LIFE_SECTIONS).map(([id,title])=>({id,title:names[id]||title,builtin:true})),...customSections()];
}
function visibleSections(){
  const all=sectionCatalog(),hidden=state.settings.hiddenAppSections||[],order=state.settings.appSectionOrder||[];
  return all.filter(s=>s.id==='home'||!hidden.includes(s.id)).sort((a,b)=>{
    const ai=order.indexOf(a.id),bi=order.indexOf(b.id);return (ai<0?order.length+all.indexOf(a):ai)-(bi<0?order.length+all.indexOf(b):bi);
  });
}
function sectionName(id){return sectionCatalog().find(s=>s.id===id)?.title||'Финанси';}
function sectionRename(id){
  const item=sectionCatalog().find(s=>s.id===id);if(!item)return;
  openModal('Название раздела',[{name:'title',label:'Название',required:true,value:item.title}],async v=>{
    if(!v.title.trim())return;
    if(item.builtin){state.settings.appSectionNames??={};state.settings.appSectionNames[id]=v.title.trim();}
    else item.title=v.title.trim();
    await commit();closeModal();renderSectionMenu();
  });
}
async function sectionRemove(id){
  if(id==='home')return;
  const item=sectionCatalog().find(s=>s.id===id);if(!item)return;
  if(!confirm(`Убрать «${item.title}» из меню? Записи сохранятся; раздел можно вернуть в настройках.`))return;
  state.settings.hiddenAppSections=[...new Set([...(state.settings.hiddenAppSections||[]),id])];
  if(lifeSection===id){lifeSection='home';if(activeScreen==='life')setScreen('home');}
  await commit();
}
function renderSectionSettings(){
  const root=$('#settingsAppSections');if(!root)return;
  const hidden=sectionCatalog().filter(s=>(state.settings.hiddenAppSections||[]).includes(s.id)&&s.id!=='home');
  root.innerHTML=`<button class="settings-row" data-section-new><span><b>Добавить раздел из шаблона</b><small>Блокноты, списки, календарь, рецепты и другие</small></span>${icon('plus',22)}</button><p class="section-menu-hint">Удерживай раздел, чтобы изменить порядок.</p><div class="settings-section-order">${visibleSections().map(s=>`<article class="settings-row" data-order-section="${s.id}"><span><b>${esc(s.title)}</b><small>${s.builtin?'Основной раздел':`${s.blocks.filter(b=>!b.hidden).length} блоков`}</small></span><span class="settings-actions"><button type="button" class="section-drag-handle" data-section-drag="${s.id}" aria-label="Перетащить ${esc(s.title)}; стрелки вверх и вниз меняют порядок">⠿</button><button class="mini-icon" data-section-config="${s.id}" aria-label="Настроить ${esc(s.title)}">${icon('edit',18)}</button>${s.id!=='home'?`<button class="mini-icon" data-section-remove="${s.id}" aria-label="Убрать раздел">${icon('close',18)}</button>`:''}</span></article>`).join('')}</div>${hidden.length?'<h3>Скрыты</h3>':''}${hidden.map(s=>`<button class="settings-row" data-section-restore="${s.id}"><span><b>${esc(s.title)}</b><small>Вернуть вместе с записями</small></span>${icon('plus',18)}</button>`).join('')}`;
}
function sectionTemplatePicker(){
  openModal('Новый раздел',[],()=>{}, {submitLabel:'Закрыть'});
  $('#modalBody').innerHTML=`<div class="template-grid">${Object.entries(SECTION_TEMPLATES).map(([id,t])=>`<button type="button" class="template-card" data-section-template="${id}"><b>${t.title}</b><small>${t.description}</small></button>`).join('')}</div>`;
  modalSubmitHandler=async()=>closeModal();
}
function sectionBuilder(section=null,templateId='blank'){
  const template=SECTION_TEMPLATES[templateId]||SECTION_TEMPLATES.blank;
  const fields=[{name:'title',label:'Название страницы',required:true,value:section?.title||template.title}];
  for(const [type,label] of Object.entries(SECTION_BLOCKS)){
    const block=section?.blocks.find(b=>b.type===type);
    fields.push({name:'name_'+type,label:`Название блока «${label}»`,value:block?.title||(templateId==='recipes'&&type==='checklist'?'Купить продукты':label)});
    fields.push({name:'use_'+type,label,type:'checkbox',value:section?!!block&&!block.hidden:template.blocks.includes(type)});
  }
  openModal(section?'Настроить раздел':'Собрать раздел',fields,async v=>{
    const enabled=Object.keys(SECTION_BLOCKS).filter(type=>v['use_'+type]);
    if(!v.title.trim()||!enabled.length){toast('Укажи название и выбери хотя бы один блок');return;}
    const target=section||{id:'section-'+uid(),title:'',blocks:[]};
    target.title=v.title.trim();
    for(const [type,label] of Object.entries(SECTION_BLOCKS)){
      let block=target.blocks.find(b=>b.type===type);
      if(!block&&enabled.includes(type)){block={id:uid(),type,title:label,items:[]};target.blocks.push(block);}
      if(block){block.hidden=!enabled.includes(type);block.title=v['name_'+type]?.trim()||label;}
    }
    if(!section)customSections().push(target);
    await commit();closeModal();
  });
}
function renderSectionMenu(){
  const menu=$('#sectionMenu');if(!menu||menu.hidden)return;
  const items=visibleSections();
  menu.innerHTML=`<div class="section-wheel" tabindex="0" aria-label="Разделы: прокручивай влево или вправо и нажми название"><div class="section-wheel-spacer"></div>${Array.from({length:items.length===1?1:5},(_,copy)=>items.map((s,index)=>`<button type="button" class="section-wheel-option ${s.id===lifeSection?'wheel-selected':''}" data-life-section="${s.id}" data-wheel-index="${copy*items.length+index}" ${items.length>1&&copy!==2?'tabindex="-1" aria-hidden="true"':''}>${esc(s.title)}</button>`).join('')).join('')}<div class="section-wheel-spacer"></div></div>`;
  const wheel=menu.querySelector('.section-wheel'),count=items.length;
  const index=Math.max(0,items.findIndex(s=>s.id===lifeSection));wheel.scrollLeft=(count===1?0:count*2+index)*116;
  let previous=count===1?0:count*2+index,recenterTimer;
  const update=()=>{
    const position=wheel.scrollLeft/116,nearest=Math.round(position);
    if(nearest!==previous){previous=nearest;}
    for(const button of wheel.querySelectorAll('[data-wheel-index]')){
      const distance=Math.abs(Number(button.dataset.wheelIndex)-position);
      button.style.opacity=String(button.classList.contains('wheel-selected')?1:Math.max(.2,.62-distance*.12));
      button.style.filter=distance>1.2?'blur(.7px)':'none';
      button.style.transform=`scale(${Math.max(.88,1-distance*.035)})`;
      button.classList.toggle('wheel-centered',distance<.5);
    }
    clearTimeout(recenterTimer);recenterTimer=setTimeout(()=>{
      if(!wheel.isConnected)return;
      const cycle=count*116;
      if(count>1&&(wheel.scrollLeft<cycle||wheel.scrollLeft>=cycle*4)){const next=cycle*2+((wheel.scrollLeft%cycle)+cycle)%cycle;previous=Math.round(next/116);wheel.scrollLeft=next;}
    },120);
  };
  wheel.addEventListener('scroll',update,{passive:true});
  wheel.addEventListener('wheel',e=>{
    if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();wheel.scrollLeft+=e.deltaY;}
  },{passive:false});
  update();
  wheel.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();wheel.scrollBy({left:e.key==='ArrowRight'?116:-116,behavior:'smooth'});}
    if(e.key==='Enter'&&e.target===wheel){e.preventDefault();switchLife(items[((Math.round(wheel.scrollLeft/116)%count)+count)%count].id);}
  });
}
function renderCustomSection(section){
  const block=lifeDetail&&section.blocks.find(b=>b.id===lifeDetail.block),book=block?.items.find(x=>x.id===lifeDetail.item);
  if(book){
    $('#lifeContent').innerHTML=`<div class="section-row"><button class="text-button" data-custom-back>‹ Все блокноты</button><button class="text-button" data-custom-edit="${book.id}" data-custom-block="${block.id}">Изменить</button></div><h2>${esc(book.title)}</h2><div class="section-row"><h2>Материалы</h2><button class="small-button" data-custom-add="${block.id}" data-custom-parent="${book.id}">+ Добавить</button></div><div class="life-stack">${(book.entries||[]).map(x=>customItemCard(x,block,book.id)).join('')||'<p class="empty-state">Заметки, картинки и ссылки этой задумки.</p>'}</div>`;return;
  }
  $('#lifeContent').innerHTML=`<div class="section-row"><p class="section-hint">Твоя страница</p><button class="text-button" data-section-config="${section.id}">Настроить блоки</button></div>${section.blocks.filter(b=>!b.hidden).map(block=>`<section class="custom-block"><div class="section-row"><h2>${esc(block.title)}</h2><button class="small-button" data-custom-add="${block.id}">+ Добавить</button></div>${block.type==='calendar'?customCalendar(block):''}<div class="${['gallery','recipes','notebooks'].includes(block.type)?'life-gallery':'life-stack'}">${block.items.filter(x=>block.type!=='calendar'||x.date?.startsWith(sectionCalendarMonth)).map(x=>customItemCard(x,block)).join('')||'<p class="empty-state">Добавь первую запись.</p>'}</div></section>`).join('')}`;
}
function customItemCard(item,block,parent=''){
  const attrs=`data-custom-block="${block.id}" data-custom-parent="${parent}"`;
  if(block.type==='checklist')return `<article class="life-check-row"><label><input type="checkbox" data-custom-check="${item.id}" ${attrs} ${item.done?'checked':''}><span class="${item.done?'life-done':''}">${esc(item.title)}</span></label><button class="mini-icon" data-custom-edit="${item.id}" ${attrs} aria-label="Изменить">${icon('edit',18)}</button></article>`;
  const opens=block.type==='notebooks'&&!parent;
  return `<article class="life-card"><button class="life-card-open" ${opens?'data-custom-open':'data-custom-edit'}="${item.id}" ${attrs}>${item.image?lifePicture(item.image):opens?'<span class="life-cover-placeholder">✦</span>':''}<span class="life-card-copy">${item.date?`<small>${esc(dateLabel(item.date))}</small>`:''}<b>${esc(item.title)}</b></span></button>${!opens&&item.text?`<p class="life-prose">${esc(item.text)}</p>`:''}${item.ingredients?`<p class="life-prose"><b>Ингредиенты</b>\n${esc(item.ingredients)}</p><p class="life-prose"><b>Приготовление</b>\n${esc(item.steps||'')}</p>`:''}<div class="life-links">${lifeLinks(item.links)}</div></article>`;
}
function customCalendar(block){
  const [year,month]=sectionCalendarMonth.split('-').map(Number),first=new Date(year,month-1,1),days=new Date(year,month,0).getDate(),offset=(first.getDay()+6)%7;
  return `<div class="month-switcher"><button data-custom-month="-1" aria-label="Предыдущий месяц">‹</button><strong>${first.toLocaleDateString('ru-RU',{month:'long',year:'numeric'})}</strong><button data-custom-month="1" aria-label="Следующий месяц">›</button></div><div class="life-calendar">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>`<small>${d}</small>`).join('')}${'<span></span>'.repeat(offset)}${Array.from({length:days},(_,i)=>{const date=`${sectionCalendarMonth}-${String(i+1).padStart(2,'0')}`;return `<button data-custom-date="${date}" data-custom-block="${block.id}">${i+1}<span class="activity-dots">${block.items.filter(x=>x.date===date).map(x=>`<i style="background:${safeHex(x.color,'#537847')}"></i>`).join('')}</span></button>`}).join('')}</div>`;
}
function customItemEditor(blockId,itemId='',parentId='',date=''){
  const section=customSections().find(s=>s.id===lifeSection),block=section?.blocks.find(b=>b.id===blockId);if(!block)return;
  const parent=parentId&&block.items.find(x=>x.id===parentId),list=parent?(parent.entries??=[]):block.items,item=list.find(x=>x.id===itemId);
  const fields=[{name:'title',label:'Название',required:true,value:item?.title||''}];
  if(block.type!=='checklist')fields.push({name:'text',label:'Заметка',type:'textarea',value:item?.text||''},{name:'links',label:'Ссылки, каждая с новой строки',type:'textarea',value:item?.links||''},{name:'image',label:'Изображение',type:'file',accept:'image/*',preview:item?.image||''});
  if(block.type==='recipes')fields.push({name:'ingredients',label:'Ингредиенты',type:'textarea',value:item?.ingredients||''},{name:'steps',label:'Приготовление',type:'textarea',value:item?.steps||''});
  if(block.type==='calendar')fields.push({name:'date',label:'Дата',type:'date',required:true,value:item?.date||date||todayISO()},{name:'color',label:'Цвет',type:'palette',value:item?.color||LIFE_ACTIVITY_COLORS[0],options:LIFE_ACTIVITY_COLORS.map(value=>({value,label:value}))});
  if(item?.image)fields.push({name:'removeImage',label:'Удалить изображение',type:'checkbox',value:false});
  openModal(item?'Изменить запись':'Добавить запись',fields,async v=>{
    if(!v.title.trim())return;
    if(v.links&&v.links.split('\n').some(l=>l.trim()&&!lifeUrl(l.trim()))){toast('Проверь адреса ссылок');return;}
    const record={...(item||{id:uid(),entries:[],done:false}),title:v.title.trim()};
    for(const key of ['text','links','ingredients','steps','date','color'])if(v[key]!=null)record[key]=v[key];
    if(v.removeImage)delete record.image;if(v.image)record.image=await imageToDataUrl(v.image,1200);
    const before=cloneState(state);if(item)Object.assign(item,record);else list.push(record);
    try{await commit();closeModal();}catch{state=before;renderAll();}
  },{extraAction:item?{label:'Удалить',handler:async()=>{if(!confirm(parent?'Удалить материал?':'Удалить запись и вложенные материалы?'))return;list.splice(list.indexOf(item),1);await commit();closeModal();}}:null});
}
function bindSectionManager(){
  let dragFrame=0;
  const scrollDrag=()=>{
    if(!sectionDrag)return;
    const y=sectionDrag.y;
    if(y<110)window.scrollBy(0,-12);else if(y>window.innerHeight-90)window.scrollBy(0,12);
    dragFrame=requestAnimationFrame(scrollDrag);
  };
  document.addEventListener('contextmenu',e=>{if(e.target.closest('#sectionMenu'))e.preventDefault();});
  document.addEventListener('pointerdown',e=>{
    const handle=e.target.closest('[data-section-drag]');
    if(handle){
      const row=handle.closest('[data-order-section]');sectionDrag={row,list:row.parentElement,y:e.clientY,id:e.pointerId};handle.setPointerCapture(e.pointerId);row.classList.add('section-dragging');dragFrame=requestAnimationFrame(scrollDrag);e.preventDefault();return;
    }

  });
  document.addEventListener('pointermove',e=>{
    if(!sectionDrag)return;
    e.preventDefault();sectionDrag.y=e.clientY;const {row,list}=sectionDrag;
    const rect=list.getBoundingClientRect();if(e.clientY<rect.top+35)list.scrollTop-=12;else if(e.clientY>rect.bottom-35)list.scrollTop+=12;
    const target=document.elementsFromPoint(e.clientX,e.clientY).map(el=>el.closest('[data-order-section]')).find(el=>el&&el!==row);
    if(target){const rows=[...list.children],down=rows.indexOf(row)<rows.indexOf(target);list.insertBefore(row,down?target.nextSibling:target);}
  },{passive:false});
  const end=async e=>{
    if(!sectionDrag)return;const drag=sectionDrag;sectionDrag=null;cancelAnimationFrame(dragFrame);sectionSuppressUntil=Date.now()+400;
    if(e.type==='pointercancel'){renderSectionSettings();return;}
    state.settings.appSectionOrder=[...drag.list.children].map(el=>el.dataset.orderSection);await commit();
  };
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
  document.addEventListener('click',e=>{
    if(Date.now()<sectionSuppressUntil&&e.target.closest('#settingsAppSections')){e.stopImmediatePropagation();e.preventDefault();}
  },true);
  document.addEventListener('click',async e=>{
    const el=e.target.closest('[data-section-new],[data-section-template],[data-section-config],[data-section-remove],[data-section-restore],[data-section-rename],[data-custom-add],[data-custom-edit],[data-custom-open],[data-custom-back],[data-custom-date],[data-custom-month]');
    if(!el)return;
    if(el.hasAttribute('data-section-new'))sectionTemplatePicker();
    if(el.dataset.sectionTemplate)sectionBuilder(null,el.dataset.sectionTemplate);
    if(el.dataset.sectionConfig){const item=sectionCatalog().find(s=>s.id===el.dataset.sectionConfig);if(item?.builtin)sectionRename(item.id);else if(item)sectionBuilder(item);}
    if(el.dataset.sectionRemove)await sectionRemove(el.dataset.sectionRemove);
    if(el.dataset.sectionRestore){state.settings.hiddenAppSections=(state.settings.hiddenAppSections||[]).filter(id=>id!==el.dataset.sectionRestore);await commit();}
    if(el.dataset.sectionRename)sectionRename(el.dataset.sectionRename);
    if(el.dataset.customAdd)customItemEditor(el.dataset.customAdd,'',el.dataset.customParent);
    if(el.dataset.customEdit)customItemEditor(el.dataset.customBlock,el.dataset.customEdit,el.dataset.customParent);
    if(el.dataset.customOpen){lifeDetail={block:el.dataset.customBlock,item:el.dataset.customOpen};renderLife();}
    if(el.hasAttribute('data-custom-back')){lifeDetail=null;renderLife();}
    if(el.dataset.customDate)customItemEditor(el.dataset.customBlock,'','',el.dataset.customDate);
    if(el.dataset.customMonth){sectionCalendarMonth=shiftPeriodKey(sectionCalendarMonth,Number(el.dataset.customMonth));renderLife();}
  });
  document.addEventListener('change',async e=>{
    if(e.target.matches('[data-custom-check]')){const section=customSections().find(s=>s.id===lifeSection),block=section.blocks.find(b=>b.id===e.target.dataset.customBlock);block.items.find(x=>x.id===e.target.dataset.customCheck).done=e.target.checked;await commit();}
  });
  document.addEventListener('keydown',async e=>{
    const handle=e.target.closest('[data-section-drag]');if(!handle||!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();const items=visibleSections().map(s=>s.id),i=items.indexOf(handle.dataset.sectionDrag),j=i+(e.key==='ArrowUp'?-1:1);if(j<0||j>=items.length)return;
    [items[i],items[j]]=[items[j],items[i]];state.settings.appSectionOrder=items;await commit();$('#settingsAppSections').querySelector(`[data-section-drag="${handle.dataset.sectionDrag}"]`)?.focus();
  });
}

function clearRetiredCloudSession(){try{localStorage.removeItem('finansi-cloud-meta-v1');}catch{}}


function bindPhonePetPreview(){
  if(!GARDEN_COMPANION_ENABLED)return;
  // Demo controls are exposed only inside this site's dedicated iPhone wrapper.
  if(window.parent===window||new URLSearchParams(location.search).get('phone-preview')!=='1')return;
  try{
    const wrapper=new URL('./iphone-17.html',location.href);
    if(window.parent.location.origin!==wrapper.origin||window.parent.location.pathname!==wrapper.pathname)return;
  }catch{return;}
  window.setDelishkiPhonePreviewPet=scene=>{
    if(scene!==''&&!Object.hasOwn(GARDEN_PET_SCENES,scene))return false;
    gardenPetPreviewScene=scene;
    if(activeScreen!=='dashboard')setScreen('dashboard');
    else{
      refreshGardenPetDay();
      window.scrollTo({top:0,behavior:'instant'});
    }
    return true;
  };
  window.parent.postMessage({type:'delishki-phone-pet-ready'},location.origin);
}

// Only a fresh profile can receive the setup plan. Replays never write answers.
function applyFirstPlan(d){
  const today=todayISO(),settings=state.settings;
  settings.profileName=d.name.trim()||settings.profileName;
  // A single expected payment does not establish a recurring payday.
  setSalarySchedule('manual',today.slice(0,7),today);
  const p=currentPeriod(),key=p.key;
  settings.carryoverStartPeriod=key;
  p.firstPlan={steady:d.steady===true,nextDate:d.date||'',nextAmountByn:Number.isFinite(d.expected)&&d.expected>=0?roundMoney(d.expected):null};
  if(d.cash){const opening=recordAccountDelta(d.cash,{periodKey:key,date:today});if(opening)opening.opening=true;}
  if(d.fromSavings)recordAccountDelta(d.fromSavings,{periodKey:key,date:today,note:'Из копилки на ближайшие платежи',type:'transfer_in'});
  if(d.saved)state.savings.push({id:uid(),type:'deposit',currency:'byn',amountUsd:0,
    amountByn:d.saved,accountAmountByn:0,periodKey:key,date:today,note:'Начальный остаток в копилке',opening:true});
  if(d.due){
    const c={id:uid(),name:'Ближайшие платежи',kind:'monthly',icon:'wallet',color:'#e5edf8',visible:true,order:state.categories.length};
    state.categories.push(c);
    p.firstPlan.paymentCategoryId=c.id;
    p.selectedCategoryIds=[...new Set([...(p.selectedCategoryIds||['food']),c.id])];
    setEnvelopeAllocation(p,c,d.due);
  }
  selectedPeriodKey=foodPeriodKey=observedCurrentPeriodKey=key;
}
function applyWelcomePlan(d){
  if(d.initial)return applyFirstPlan(d);

  const settings=state.settings;
  settings.profileName=d.name.trim()||settings.profileName;
  if(d.day===''){
    const key=todayISO().slice(0,7);
    setSalarySchedule('manual',key,key+'-01');
  }else setSalarySchedule(d.day||settings.salaryDay);
  const first=currentPeriod().key;
  settings.carryoverStartPeriod=first;
  const allocations=[];
  function include(id,label,amount){
    if(!num(amount))return;
    if(!id){
      id=uid();
      state.categories.push({id,name:label.trim(),kind:'monthly',icon:'wallet',color:'#e5edf8',visible:true,order:state.categories.length});
    }
    allocations.push({category:categoryById(id),amount:num(amount)});
  }
  d.items.slice(1).forEach(({label,v},i)=>include(['food','home'][i],label,v));
  include('leisure','',d.self);
  include('unexpected','',d.oops);
  for(const b of d.birth)changeBirthday(null,{name:b.who,day:b.day,month:b.m+1,amount:b.sum});
  if(d.debt?.total)settings.paymentPageTotalByn=d.debt.total;
  for(let offset=0;offset<12;offset++){
    const p=ensurePeriod(state,shiftPeriodKey(first,offset));
    const planned=d.debt?.payments[offset];
    if(planned){
      p.mandatory.sections.push('payment');
      state.payments.push({id:uid(),title:d.debtKind,periodKey:p.key,planned,paid:0,note:''});
    }
    // The existing period income already includes salary. No second ledger credit.
    p.salary=num(d.salary);
    p.mandatory.housingPlan=num(d.items[0].v);
    (p.envelopeAllocations??={}).housing=p.mandatory.housingPlan;
    p.selectedCategoryIds=['food'];
    for(const {category,amount} of allocations){
      if(category.id!=='food')p.selectedCategoryIds.push(category.id);
      setEnvelopeAllocation(p,category,amount);
    }
  }
  selectedPeriodKey=foodPeriodKey=observedCurrentPeriodKey=first;
}
function startWelcome(fresh=state.settings.welcomeDeferred===true,demoStep=null){
  if($('#welcome'))return;
  mountWelcome({readOnly:!fresh,demoStep,demoSample:DEMO_STAGE!==null&&DEMO_QUERY.get('sample')==='1',onTour:()=>{
    setScreen('dashboard');
    return [mandatoryLabel('housing'),...state.categories.map(categoryCaption),sectionLabel('payments')];
  },onBirthday:()=>new Promise(resolve=>{
    // The editor can switch to the annual list before the user closes it.
    const backdrop=$('#modalBackdrop');
    birthdayEditor();
    const observer=new MutationObserver(()=>{
      if(!backdrop.hidden)return;
      observer.disconnect();
      resolve();
    });
    observer.observe(backdrop,{attributes:true,attributeFilter:['hidden']});
  }),finish:async plan=>{
    if(!fresh)return;
    const before=cloneState(state);
    try{
      if(plan)applyWelcomePlan(plan);
      await commit(true,{undoable:false,deferWelcome:!plan});
    }catch(error){
      state=before;
      selectedPeriodKey=foodPeriodKey=observedCurrentPeriodKey=currentPeriod().key;
      renderAll();
      throw error;
    }
  }});
}
async function init(){
  if(DEMO_STAGE===null){
    clearRetiredCloudSession();
    window.addEventListener('storage',e=>{
      if(e.key!=='personal-budget-private-v1-state'||!e.newValue||deletingProfile)return;
      try{if(JSON.parse(e.newValue).__storageDeleted===true){
        if(hasActiveInput()){toast('Профиль удалён в другом окне. Не сохраняй старые данные.');return;}
        deletingProfile=true;restartWithoutProfile();
      }}catch{}
    });
  }
  const saved=await loadState();
  const migrated=!!saved&&Number(saved.version)!==VERSION;
  state=saved?migrateBackupState(saved):seedState(new Date());
  const monthlyBalancesMigrated=normalizeState();
  const iconsCentered=await centerStoredIconImages();
  if(saved&&(syncAllAutoClosedWeeks()||iconsCentered||migrated||monthlyBalancesMigrated))await saveState(state);
  selectedPeriodKey=periodKeyForDate(new Date(),state.settings);foodPeriodKey=selectedPeriodKey;observedCurrentPeriodKey=selectedPeriodKey;ensurePeriod(state,selectedPeriodKey);
  committedState=cloneState(state);
  bindStaticEvents();bindDelegatedEvents();bindOrderEditing();bindCategoryDragging();bindLife();bindMonthPlanner();personalUI().bind();bindDiary();bindSectionManager();renderAll();$('#loading').hidden=true;$('#app').hidden=false;setScreen('dashboard');
  if(DEMO_STAGE===null)registerServiceWorker();
  const route=new URLSearchParams(location.search).get('section');
  if(['activity','finance','monthPlanner','personal'].includes(route))openGardenSection(route);
  bindPhonePetPreview();
  if(DEMO_STAGE!==null){
    if(window.frameElement?.id!=='appPreview'){
      const controls=document.createElement('nav');
      controls.setAttribute('aria-label','Тестовый режим');
      controls.style.cssText='position:fixed;z-index:100001;left:50%;transform:translateX(-50%);bottom:max(2px,env(safe-area-inset-bottom));display:flex;gap:12px;padding:4px 10px;border-radius:20px;background:#fff2fb;font:600 11px system-ui;white-space:nowrap;box-shadow:0 1px 5px #27162f38';
      for(const [title,href] of [['Запустить сначала','./?demo=intro'],['К выбору шага','./test.html']]){
        const link=document.createElement('a');
        link.href=href;link.textContent=title;link.style.color='#562442';
        controls.append(link);
      }
      document.body.append(controls);
    }
    if(DEMO_STAGE!=='home')startWelcome(true,DEMO_STAGE==='intro'?null:DEMO_STAGE==='rollover'?'rollover':Number(DEMO_STAGE));
  }else if(!saved)startWelcome(true);
  if(route==='menu'||route==='nutrition')openMealPlanner(route==='nutrition');
  if(DEMO_STAGE===null)restoreStorageConflictDraft();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCurrentPeriod();});
  window.addEventListener('focus',()=>refreshCurrentPeriod());
  setInterval(()=>{if(!document.hidden&&(periodKeyForDate(new Date(),state.settings)!==observedCurrentPeriodKey||gardenPetLastDay!==todayISO()))refreshCurrentPeriod();},60000);
}
function hasActiveInput(){
  return pendingCommits>0||pendingStorageWrites>0||modalSubmitting||!!storageConflictDraft
    || !!$('#welcome')||!!$('#budgetRescue')||$('#modalBackdrop')?.hidden===false
    || $('#categoryLayer')?.hidden===false||!!document.querySelector('dialog[open]')
    || !!document.activeElement?.matches?.('input,textarea,select,[contenteditable="true"]');
}
function registerServiceWorker(){
  if(!('serviceWorker' in navigator))return;
  let reloading=false,refreshPending=false,refreshTimer=0,hadController=!!navigator.serviceWorker.controller;
  function refreshWhenIdle(){
    if(reloading||!refreshPending)return;
    if(document.hidden||hasActiveInput()){
      refreshTimer=setTimeout(refreshWhenIdle,350);
      return;
    }
    clearTimeout(refreshTimer);reloading=true;location.reload();
  }
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(!hadController){hadController=true;return;}
    if(reloading||refreshPending)return;
    refreshPending=true;
    refreshWhenIdle();
  });
  navigator.serviceWorker.register(`./sw.js?v=${APP_BUILD}`,{updateViaCache:'none'}).then(registration=>{
    const activate=worker=>worker?.postMessage?.({type:'SKIP_WAITING'});
    if(registration.waiting)activate(registration.waiting);
    registration.update().catch(()=>{});
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing;
      worker?.addEventListener('statechange',()=>{
        if(worker.state==='installed'&&navigator.serviceWorker.controller)activate(worker);
      });
    });
  }).catch(()=>{});
}
init().catch(()=>window.finansiStartupUnavailable?.('Не удалось открыть сохранённые данные. Они не были заменены. Попробуй открыть приложение снова.'));
