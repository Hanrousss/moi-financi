import test from 'node:test';
import assert from 'node:assert/strict';
import {createNutrition,createNutritionWeek,nutritionDayStatus,nutritionShopping,validateNutrition,nutritionPlanMeals} from '../nutrition.js';
import {ensureNutritionStarters} from '../nutrition-starters.js';
import {ensureNutritionPlanningRecipes} from '../meal-planner.js';
import {NUTRITION_WEEK_PRESETS,nutritionBuildWeekPreset,nutritionApplyWeekPreset} from '../weekly-presets.js';
const key='2026-12-14';
function fixture(){const data=createNutrition();ensureNutritionStarters(data);ensureNutritionPlanningRecipes(data);data.profile.targets={kcal:1600,protein:100,fat:55,carbs:175};data.weeks[key]=createNutritionWeek();return data;}

test('all weekly presets contain seven complete balanced days and do not mutate saved data',()=>{
 const data=fixture(),before=structuredClone(data),signatures=[];
 for(const preset of NUTRITION_WEEK_PRESETS){const result=nutritionBuildWeekPreset(data,key,preset.id);assert.equal(result.ok,true,result.error);assert.equal(result.days.length,7);assert(result.days.every(day=>['breakfast','lunch','dinner'].every(k=>day[k])&&nutritionDayStatus(data,day).fits));assert(result.days.every(day=>day.extras.length===1&&day.extras[0].servings===3));assert.deepEqual(data,before);signatures.push(JSON.stringify(result.days));}
 assert.equal(new Set(signatures).size,6);
});
test('default 1620 menu uses saved goals when present and never overwrites the profile',()=>{
 const data=fixture();data.profile.targets={kcal:null,protein:null,fat:null,carbs:null};const before=structuredClone(data.profile);const plan=nutritionBuildWeekPreset(data,key,'simple');assert(plan.ok);assert(plan.totals.every(t=>Math.abs(t.kcal-1620)<=100));assert.deepEqual(data.profile,before);data.profile.targets={kcal:1800,protein:100,fat:null,carbs:null};const other=nutritionBuildWeekPreset(data,key,'simple');assert(other.ok);assert(other.totals.every(t=>Math.abs(t.kcal-1800)<=100&&t.protein>=100));
});
test('presets respect allergies, hidden recipes, complex flags and weekly excluded products',()=>{
 const data=fixture();data.profile.targets.fat=null;data.profile.targets.carbs=null;data.profile.allergies='ветчина';const hidden=data.recipes.find(r=>r.meal==='lunch');data.recipePreferences[hidden.id]='hidden';const complex=data.recipes.find(r=>r.meal==='breakfast');data.recipePreferences[complex.id]='complex';const plan=nutritionBuildWeekPreset(data,key,'simple');assert(plan.ok,plan.error);for(const day of plan.days)for(const meal of ['breakfast','lunch','dinner']){const r=data.recipes.find(r=>r.id===day[meal].recipeId);assert.notEqual(r.id,hidden.id);assert.notEqual(r.id,complex.id);assert(!r.ingredients.some(i=>/ветчин/i.test(data.products.find(p=>p.id===i.productId).name)));}
});
test('weekly application is explicit, clears replaced extras and preserves stock, receipts and other weeks',()=>{
 const data=fixture(),week=data.weeks[key];const recipe=data.recipes.find(r=>r.meal==='breakfast'),extra=data.recipes.find(r=>r.meal==='snack'),product=recipe.ingredients[0].productId;week.days[0].breakfast={recipeId:recipe.id,servings:1};week.days[0].extras=[{recipeId:extra.id,servings:1}];week.pantry[product]=10000;week.bought=[product];week.prepared=[recipe.id];week.preparedBases=['mushrooms'];week.planning={mode:'pantry',wishes:'',startDay:2,days:2,activeMinutes:25,avoidedProducts:[]};data.weeks['2026-12-07']=structuredClone(week);data.receiptImports=[];const before=structuredClone(data);assert.equal(nutritionApplyWeekPreset(data,key,'batch').ok,false);assert.deepEqual(data,before);assert.equal(nutritionApplyWeekPreset(data,key,'batch',{replace:true}).ok,true);assert(data.weeks[key].days.every(day=>day.breakfast&&day.lunch&&day.dinner&&day.extras.length===1&&day.extras[0].servings===3));assert.deepEqual(data.weeks[key].pantry,before.weeks[key].pantry);assert.deepEqual(data.weeks['2026-12-07'],before.weeks['2026-12-07']);assert.deepEqual(data.profile,before.profile);assert.deepEqual(data.receiptImports,before.receiptImports);assert.equal(data.weeks[key].planning.presetId,'batch');assert.equal(validateNutrition(JSON.parse(JSON.stringify(data))),true);assert(data.weeks[key].bought.includes(product));assert.equal(nutritionShopping(data,data.weeks[key]).rows.find(r=>r.id===product)?.toBuy||0,0);
});
test('a preview preserves already bought positions and impossible goals fail without changing data',()=>{
 const data=fixture();assert(nutritionApplyWeekPreset(data,key,'simple').ok);const row=nutritionShopping(data,data.weeks[key]).rows.find(r=>r.toBuy>0);data.weeks[key].bought.push(row.id);const preview=nutritionBuildWeekPreset(data,key,'simple');assert(preview.bought.includes(row.id));const before=structuredClone(data);assert(nutritionApplyWeekPreset(data,key,'simple',{replace:true}).ok);assert(data.weeks[key].bought.includes(row.id));data.profile.targets.protein=10000;const impossible=structuredClone(data);assert.equal(nutritionApplyWeekPreset(data,key,'simple',{replace:true}).ok,false);assert.deepEqual(data,impossible);assert.equal(nutritionBuildWeekPreset(before,'__proto__','simple').ok,false);
});
test('whole-week extras cannot be erased by the lower-level planner without explicit replacement',()=>{
 const data=fixture(),week=data.weeks[key],extra=data.recipes.find(r=>r.meal==='snack'),r=data.recipes.find(r=>r.meal==='breakfast');week.days[0].extras=[{recipeId:extra.id,servings:1}];const before=structuredClone(data);assert.equal(nutritionPlanMeals(data,key,[{recipeId:r.id,meal:'breakfast',dayIndex:0,servings:1}],{replaceWeekExtras:true}).ok,false);assert.deepEqual(data,before);
});
test('six curated menu compositions stay stable when only pantry quantities change',()=>{
 const data=fixture(),before=NUTRITION_WEEK_PRESETS.map(p=>nutritionBuildWeekPreset(data,key,p.id));data.weeks[key].pantry[data.products[0].id]=10000;const after=NUTRITION_WEEK_PRESETS.map(p=>nutritionBuildWeekPreset(data,key,p.id));assert.equal(before.length,6);for(let i=0;i<6;i++){assert(before[i].ok);assert(after[i].ok);assert.deepEqual(after[i].days,before[i].days);assert(before[i].description);}
});
test('the active menu pointer survives export and rejects missing or invalid calendar keys',()=>{
 const data=fixture();assert(nutritionApplyWeekPreset(data,key,'simple').ok);assert.equal(data.activeMenuKey,key);assert(validateNutrition(JSON.parse(JSON.stringify(data))));for(const bad of ['__proto__','2026-12-15','2026-12-21',{},42])assert.equal(validateNutrition({...data,activeMenuKey:bad}),false);
});
