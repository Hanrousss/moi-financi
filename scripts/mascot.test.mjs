import test from 'node:test';
import assert from 'node:assert/strict';
import { seedState, ensurePeriod } from '../model.js';
import { createNutritionWeek } from '../nutrition.js';
import { mascotSavedReaction, mascotDayScene, mascotRoomForDay } from '../mascot.js';

const day='2026-12-08',key='2026-12';
function pair(){const before=seedState(new Date(day+'T12:00:00'));ensurePeriod(before,key);before.life={};return [before,structuredClone(before)];}
const cases={
 saving:after=>after.savings.push({id:'s',type:'deposit',amountByn:30,date:day,periodKey:key}),
 goal:after=>{after.safety.goalUsd=100;after.safety.amountUsd=105;},
 income:after=>after.account.transactions.push({id:'income',type:'income',date:'2026-12-04',deltaByn:120,extraIncomeDate:day,extraIncomeDelta:120}),
 gym:after=>after.life.activities=[{id:'gym',kind:'gym',date:day}],
 habit:after=>after.life.monthPlanner={[key]:{habits:[{days:[8]}]}},
 task:after=>after.life.monthPlanner={[key]:{lists:[{items:[{id:'task',done:true}]}]}},
 menu:after=>{const week=createNutritionWeek();week.days.forEach(d=>d.lunch={recipeId:'soup',servings:1});after.life.nutrition={weeks:{'2026-12-07':week}};},
 low:after=>{after.periods[key].accountOpeningAdjustmentByn=-10;}
};
for(const [scene,change] of Object.entries(cases)){
 test('a successful relevant edit triggers '+scene,()=>{const [before,after]=pair();change(after);assert.equal(mascotSavedReaction(before,after,day),scene);});
}
test('income props are restricted to the income date; gym, shortfall and rest remain available',()=>{
 const [,after]=pair(),p=after.periods[key];
 assert.equal(mascotDayScene(after,p,0,day),'rest');
 assert.equal(mascotDayScene(after,p,-1,day),'low');
 cases.gym(after);assert.equal(mascotDayScene(after,p,20,day),'gym');
 cases.income(after);assert.equal(mascotDayScene(after,p,-1,day),'income');
 assert.equal(mascotDayScene(after,p,20,'2026-12-09'),'rest');
 p.salary=1000;assert.equal(mascotDayScene(after,p,20,'2026-12-04'),'rest'); // this synthetic row is entirely extra income
 after.account.transactions=[];assert.equal(mascotDayScene(after,p,20,'2026-12-04'),'income');
});
test('editing a preference, deleting a mark, moving money or lowering a goal does not fabricate a reaction',()=>{
 let [before,after]=pair();cases.habit(before);cases.task(before);
 after.safety.goalUsd=50;before.safety.amountUsd=after.safety.amountUsd=55;
 after.savings.push({id:'swap',type:'deposit',currency:'usd',amountUsd:20,exchangeId:'one',date:day,periodKey:key});
 assert.equal(mascotSavedReaction(before,after,day),'');
 [before,after]=pair();cases.menu(before);after=structuredClone(before);
 after.life.nutrition.weeks['2026-12-07'].planning={startDay:1,days:2};
 assert.equal(mascotSavedReaction(before,after,day),'');
});
test('empty menu, future gym and partial payment do not celebrate a completed action',()=>{
 const [before,after]=pair();
 before.periods[key].accountOpeningAdjustmentByn=after.periods[key].accountOpeningAdjustmentByn=200;
 const week=createNutritionWeek();week.planning={startDay:0,days:2};
 week.days[0].lunch={recipeId:'soup',servings:1};
 after.life.nutrition={weeks:{'2026-12-07':week}};
 after.life.activities=[{id:'gym',kind:'gym',date:'2026-12-09'}];
 after.payments.push({id:'pay',periodKey:key,planned:20,paid:10});
 assert.equal(mascotSavedReaction(before,after,day),'');
});
test('new savings that meet the monthly USD target take priority over a deposit',()=>{
 const [before,after]=pair();
 after.periods[key].mandatory.savingsPlanUsd=15;
 after.savings.push({id:'deposit',type:'deposit',currency:'usd',amountUsd:15,periodKey:key,date:day});
 assert.equal(mascotSavedReaction(before,after,day),'goal');
});

test('paying in full or closing a payment envelope does not trigger a payment reaction',()=>{
 const [before,after]=pair();
 before.periods[key].accountOpeningAdjustmentByn=after.periods[key].accountOpeningAdjustmentByn=200;
 before.payments.push({id:'pay',periodKey:key,planned:20,paid:10});
 after.payments.push({id:'pay',periodKey:key,planned:20,paid:20});
 assert.equal(mascotSavedReaction(before,after,day),'');
 after.periods[key].spentEnvelopeIds=['mandatory:payment'];
 assert.equal(mascotSavedReaction(before,after,day),'');
});

test('room alternates in stable calendar blocks, including across month and year boundaries',()=>{
 const samples={
  '2026-12-07':'garden','2026-12-08':'morning','2026-12-09':'morning','2026-12-10':'morning',
  '2026-12-11':'garden','2026-12-12':'garden','2026-12-13':'garden','2026-12-14':'morning',
  '2026-12-31':'garden','2027-01-01':'morning','2027-01-02':'morning','2027-01-04':'garden'
 };
 for(const [date,room] of Object.entries(samples))assert.equal(mascotRoomForDay(date),room,date);
 assert.equal(mascotRoomForDay('not-a-date'),'morning');
});
