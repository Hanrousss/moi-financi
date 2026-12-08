import { periodKeyForDate, periodStart, periodSavingsDepositedByn, periodSavingsDepositedUsd, liveFreeBalance, toISODate } from './model.js';
import { nutritionDate } from './nutrition.js';

const mascotNum=value=>Number(value)||0;
const mascotCurrentPeriod=(data,day)=>periodKeyForDate(new Date(day+'T12:00:00'),data.settings?.salaryDay||5);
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
export function mascotSavedReaction(before,after,today){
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
export function mascotDayScene(data,period,free,today){
 const rows=mascotIncomeRows(data,today);
 const salaryDay=period?.key&&mascotNum(period.salary)>0&&toISODate(periodStart(period.key,data.settings?.salaryDay||5))===today;
 if(rows.length?mascotNetIncome(rows)>0:salaryDay)return 'income';
 if(free<0)return 'low';
 if((data.life?.activities||[]).some(row=>row.kind==='gym'&&row.date===today))return 'gym';
 return 'rest';
}

// Rotate in three-day blocks based on the user's local calendar date.
export function mascotRoomForDay(day){
 const ordinal=(Date.parse(day+'T00:00:00Z')-Date.UTC(2026,11,8))/86400000;
 return Number.isFinite(ordinal)&&Math.abs(Math.floor(ordinal/3)%2)===1?'garden':'morning';
}
