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

// A numeric argument is the original fixed-payday API. With a variable
// payday only confirmed starts determine which month owns a dated entry.
function manualPaydays(schedule){
  return schedule?.salaryMode==='manual'?schedule.paydays:null;
}
export function periodKeyForDate(date = new Date(), salaryDay = 5) {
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
export function shiftPeriodKey(key, delta) {
  const [y,m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}
export function periodStart(key, salaryDay=5) {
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
export function defaultOrganizer() {
  return {cards:['wishlist'],menu:[],types:[]};
}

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

export function ensurePeriod(state,key) {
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
// One calculation for the receipt, the dashboard and the cash forecast.
// A closed envelope covers only the difference not already itemised.
function closeEnvelope(period,id,allocated,planned,spent,remaining){
  const closed=id!=='food'&&!!period.spentEnvelopeIds?.includes(id);
  const extra=closed?Math.max(0,remaining):0;
  return {allocated,planned,spent:roundMoney(spent+extra),remaining:closed?0:remaining,
    actualSpent:spent,extra,fullySpent:closed};
}
export function mandatoryBudget(state,period,kind){
  const payment=kind==='payment';
  const planned=payment?periodPaymentPlan(state,period.key):Number(period.mandatory.housingPlan||0);
  const allocated=Number(period.envelopeAllocations?.[kind]??planned);
  const spent=payment?periodPaymentsPaid(state,period.key):Number(period.mandatory.housingSpent||0);
  const left=payment&&allocated>=spent?periodPaymentDue(state,period):roundMoney(allocated-spent);
  return closeEnvelope(period,'mandatory:'+kind,allocated,planned,spent,left);
}
export function giftPeriod(state,t){
  return t.budgetPeriodKey||t.periodKey||(t.date?accountTransactionPeriodKey(state,t):state.settings.undatedGiftPeriod||periodKeyForDate(new Date(),state.settings));
}
// A recurring gift belongs to the named calendar month, even before payday.
// Occurrences are derived, never appended to the plan on render or import.
export function birthdayItems(state,period){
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
export function giftItems(state,period){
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
export function giftCredit(state){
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
export function categoryEnvelope(state,period,category,currentKey=periodKeyForDate(new Date(),state.settings)){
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
export function periodSpentTotal(state,period){return monthAmounts(state,period).debited;}
export function periodExpenses(state,period){return monthAmounts(state,period).spent;}
// A legacy safety transfer was booked under reserve; it really left the account.
// Ordinary reserve allocations stay physical cash and are never an expense.
function legacySafetyOutflow(state,period){
  return roundMoney((state.account?.transactions||[]).filter(t=>t.categoryId==='mandatory:reserve'&&String(t.linkedId||'').startsWith('safety:')&&accountTransactionPeriodKey(state,t)===period.key).reduce((sum,t)=>sum-Number(t.deltaByn||0),0));
}
export function savingsMonthPlan(state,key){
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
export function confirmPeriodCarryover(state,period,amount){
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
export function rescueRemainingDue(state,period){
  const plan=period?.rescuePlan;
  if(!plan||!Number.isFinite(plan.dueByn))return null;
  const prior=new Set(plan.priorMandatoryIds||[]);
  // Older rescue plans saved only the negative IDs; same-day positive entries
  // cannot be dated relative to that initial confirmation. Keep them unchanged
  // until the user explicitly confirms a fresh plan, whose baseline is complete.
  const paid=(state.account?.transactions||[]).filter(t=>accountTransactionPeriodKey(state,t)===period.key&&t.date>=plan.startedOn&&!prior.has(t.id)&&rescueMandatoryTransaction(t,period)&&(plan.signedMandatoryV1===true||Number(t.deltaByn)<0)).reduce((sum,t)=>sum-Number(t.deltaByn||0),0);
  return Math.max(0,roundMoney(plan.dueByn-paid));
}
export function rescueActualCash(state,period,now=new Date()){
  const row=financialForecast(state,period.key,period.key,now).at(-1);
  return roundMoney(row.availableNow-(row.income-row.received));
}
export function applyBudgetRescue(state,key,{cash,due,savedByn=null,nextDate=''},now=new Date()){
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
export function financialForecast(state,throughKey,fromKey=throughKey,now=new Date()){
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
export function financialMonthForecast(state,key){return financialForecast(state,key).at(-1);}
export function financialYearOverview(state,year,{now=new Date()}={}){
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

export function plannedFreeBalance(state,period){
  return financialMonthForecast(state,period.key).free;
}
export function accountBalanceAfterSpending(state,period,debited=periodSpentTotal(state,period)){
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
export function remainingPlannedOutflows(state,period){
  return financialMonthForecast(state,period.key).remaining;
}
export function liveFreeBalance(state,period){
  return financialMonthForecast(state,period.key).spendable;
}
export function reconcileFreeBalance(state,period,target,{date=toISODate(new Date()),note='Корректировка свободного остатка'}={}){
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

export function accountBalanceByn(state){return roundMoney(Number(state.account?.balanceByn||0))}
export function accountTransactionPeriodKey(state,transaction){
  return transaction.periodKey||periodKeyForDate(parseISODate(transaction.date),state.settings);
}
export function migrateMonthlyBalances(state){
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
export function validateState(v){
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
