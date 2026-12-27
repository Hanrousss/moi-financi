import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seedState,periodKeyForDate,financialForecast,applyBudgetRescue,addAccountTransaction,savingsBalanceByn,rescueActualCash,validateState,monthlySavingsRows,savingsMonthPlan} from '../model.js';
const now=new Date(2026,11,27,12),key='2026-12';
const row=s=>financialForecast(s,key,key,now).at(-1);
function profile(){const s=seedState(now);const p=s.periods[key];p.salary=1000;p.mandatory.housingPlan=300;p.selectedCategoryIds=['food'];p.foodAllocated=20;s.savings.push({id:'s-1',currency:'byn',type:'deposit',amountByn:150,amountUsd:0,accountAmountByn:0,date:'2026-12-03',periodKey:key,opening:true});return s;}
test('rescue reconciles actual cash and uses exactly the new reserve without deleting the original plan',()=>{
 const s=profile(),before=structuredClone(s.periods[key].mandatory),beforeBudgets=structuredClone(s.periods[key].categoryBudgets);
 applyBudgetRescue(s,key,{cash:200,due:60,savedByn:150,nextDate:'2027-01-07'},now);
 assert.equal(row(s).rescueActive,true);assert.equal(rescueActualCash(s,s.periods[key],now),200);assert.equal(row(s).spendable,140);assert.equal(row(s).remaining,60);assert.equal(savingsBalanceByn(s),150);assert.deepEqual(s.periods[key].mandatory,before);assert.deepEqual(s.periods[key].categoryBudgets,beforeBudgets);assert.equal(row(s).received,1000);assert.equal(s.account.transactions.at(-1).type,'adjustment');assert.equal(validateState(s),true);
 const restored=JSON.parse(JSON.stringify(s));assert.equal(row(restored).spendable,140);
 // Repeating identical data is idempotent and adds no phantom adjustment.
 const count=s.account.transactions.length;applyBudgetRescue(s,key,{cash:200,due:60,savedByn:150,nextDate:'2027-01-07'},now);assert.equal(s.account.transactions.length,count);
 delete s.periods[key].rescuePlan;assert.equal(row(s).rescueActive,false);assert.equal(rescueActualCash(s,s.periods[key],now),200);assert.deepEqual(s.periods[key].mandatory,before);
});
test('subsequent ordinary expenses reduce available money and a recorded mandatory payment releases the reserve',()=>{
 const s=profile();applyBudgetRescue(s,key,{cash:200,due:60,savedByn:150,nextDate:'2027-01-07'},now);
 // Record real category expense in both its budget and ledger, as the UI does.
 s.periods[key].categoryBudgets.everyday.spent=20;addAccountTransaction(s,{deltaByn:-20,type:'expense',date:'2026-12-27',periodKey:key,categoryId:'everyday'});
 assert.equal(row(s).spendable,120);assert.equal(row(s).rescueDue,60);
 s.periods[key].mandatory.housingSpent=40;addAccountTransaction(s,{deltaByn:-40,type:'expense',date:'2026-12-27',periodKey:key,categoryId:'mandatory:housing'});
 assert.equal(row(s).rescueDue,20);assert.equal(row(s).spendable,120);
});
test('reconciled savings change only the savings balance, not cash or contributions',()=>{
 const s=profile();const depositsBefore=savingsMonthPlan(s,key).actualByn;
 applyBudgetRescue(s,key,{cash:200,due:60,savedByn:100,nextDate:''},now);
 assert.equal(savingsBalanceByn(s),100);assert.equal(row(s).spendable,140);assert.equal(savingsMonthPlan(s,key).actualByn,depositsBefore);assert.deepEqual(monthlySavingsRows(s),[]);
 assert.equal(s.savings.at(-1).accountAmountByn,0);assert.equal(s.savings.at(-1).reconciliation,true);
});
test('rescue never credits a future payout and cannot write to a historical month',()=>{
 const s=profile();const p=s.periods[key];p.extraIncome=900;addAccountTransaction(s,{deltaByn:900,type:'income',date:'2026-12-30',periodKey:key,linkedId:'income:'+key});s.account.transactions.at(-1).extraIncomeDelta=900;s.account.transactions.at(-1).extraIncomeDate='2026-12-30';
 applyBudgetRescue(s,key,{cash:200,due:250,nextDate:'2027-01-07'},now);
 assert.equal(row(s).spendable,-50);assert.equal(row(s).deficit,50);assert.equal(row(s).received,1000);assert.throws(()=>applyBudgetRescue(s,'2026-11',{cash:0,due:0},now));
 assert.throws(()=>applyBudgetRescue(s,key,{cash:-10,due:0},now));
});
