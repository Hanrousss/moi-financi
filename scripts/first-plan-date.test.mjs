import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nextPayDateForDay} from '../first-plan.js';
test('pick just a day number and resolve it to the nearest date',()=>{
 const now=new Date(2026,11,27,12);
 assert.equal(nextPayDateForDay(7,now),'2027-01-07');
 assert.equal(nextPayDateForDay(29,now),'2026-12-29');
 assert.equal(nextPayDateForDay(27,now),'2026-12-27');
 assert.equal(nextPayDateForDay('',now),'');
 assert.equal(nextPayDateForDay(32,now),'');
 assert.equal(nextPayDateForDay(31,new Date(2027,1,1,12)),'2027-03-31');
});
