import test from 'node:test';
import assert from 'node:assert/strict';
import {createNutrition,createNutritionWeek,nutritionWeekKey,nutritionDate,nutritionRecipeTotals,nutritionDayTotals,nutritionShopping,validateNutrition} from '../nutrition.js';
function fixture(){const data=createNutrition();data.products=[{id:'rice',name:'Rice',unit:'g',nutrition:{kcal:350,protein:7,fat:1,carbs:78},price:{quantity:500,byn:4,status:'estimate',date:'',source:''}}];data.recipes=[{id:'bowl',title:'Bowl',meal:'lunch',portions:2,ingredients:[{productId:'rice',quantity:200}],instructions:'Cook',notes:'Dry weight',minutes:15,draft:false}];data.weeks['2026-11-23']=createNutritionWeek();return data;}
test('week dates are independent of salary dates and cross years safely',()=>{assert.equal(nutritionWeekKey('2027-01-03'),'2026-12-28');assert.equal(nutritionDate('2026-12-28',7),'2027-01-04');});
test('portions affect nutrition and ingredient needs, purchases round up to whole packs',()=>{const data=fixture(),week=data.weeks['2026-11-23'];week.days[0].lunch={recipeId:'bowl',servings:6};const total=nutritionDayTotals(data,week.days[0]);assert.equal(total.kcal,2100);assert.equal(total.cost,4.8);const shop=nutritionShopping(data,week);assert.equal(shop.rows[0].quantity,600);assert.equal(shop.rows[0].packs,2);assert.equal(shop.total,8);});
test('pantry changes purchases only; bought checkboxes do not erase meal nutrition',()=>{const data=fixture(),week=data.weeks['2026-11-23'];week.days[0].lunch={recipeId:'bowl',servings:6};const before=nutritionDayTotals(data,week.days[0]);week.pantry.rice=150;week.bought=['rice'];assert.equal(nutritionShopping(data,week).total,4);assert.deepEqual(nutritionDayTotals(data,week.days[0]),before);week.pantry.rice=1000;assert.equal(nutritionShopping(data,week).total,0);});
test('weight-based products use the purchase step and price basis separately',()=>{const data=fixture(),week=data.weeks['2026-11-23'];data.products[0].price={quantity:1000,purchaseStep:100,byn:8,status:'estimate',date:'',source:''};week.days[0].lunch={recipeId:'bowl',servings:6.5};const row=nutritionShopping(data,week).rows[0];assert.equal(row.quantity,650);assert.equal(row.purchased,700);assert.equal(row.cost,5.6);assert.equal(row.packaged,false);});
test('unknown nutrition and prices remain unknown rather than becoming zero',()=>{const data=fixture();data.products[0].nutrition.kcal=null;data.products[0].price=null;const total=nutritionRecipeTotals(data,data.recipes[0]);assert.equal(total.kcal,null);assert.equal(total.cost,null);assert.equal(total.protein,7);data.recipes[0].ingredients=[];assert.equal(nutritionRecipeTotals(data,data.recipes[0]).kcal,null);});
test('deleted and replaced meals recalculate without changing saved recipes',()=>{const data=fixture(),week=data.weeks['2026-11-23'];week.days[0].lunch={recipeId:'bowl',servings:1};assert.equal(nutritionShopping(data,week).rows[0].quantity,100);week.days[0].lunch=null;assert.equal(nutritionShopping(data,week).total,0);assert.equal(data.recipes[0].ingredients[0].quantity,200);});
test('nutrition survives JSON backups; damaged references, duplicate IDs and invalid dates are rejected',()=>{const data=fixture();assert.ok(validateNutrition(JSON.parse(JSON.stringify(data))));data.weeks['2026-11-23'].days[0].lunch={recipeId:'missing',servings:1};assert.equal(validateNutrition(data),false);const duplicate=fixture();duplicate.products.push({...duplicate.products[0]});assert.equal(validateNutrition(duplicate),false);const invalid=fixture();invalid.weeks['2026-02-30']=createNutritionWeek();assert.equal(validateNutrition(invalid),false);});

import {nutritionDayStatus,nutritionRecentLeftovers,nutritionRecommendations} from '../nutrition.js';
function recommendationFixture(){
 const data=createNutrition();data.profile.targets={kcal:350,protein:60,fat:6,carbs:0};
 data.products=[{id:'mince',name:'Фарш',unit:'g',nutrition:{kcal:100,protein:20,fat:2,carbs:0},price:{quantity:500,byn:10,status:'estimate',date:'',source:''}},{id:'rice',name:'Рис',unit:'g',nutrition:{kcal:100,protein:0,fat:0,carbs:20},price:{quantity:500,byn:3,status:'estimate',date:'',source:''}}];
 const recipe=(id,meal,productId)=>({id,title:id,meal,portions:1,ingredients:[{productId,quantity:100}],instructions:'',notes:'',minutes:10,draft:false});
 data.recipes=[recipe('breakfast','breakfast','mince'),recipe('dinner','dinner','mince'),recipe('meat','lunch','mince'),recipe('rice','lunch','rice')];
 const week=createNutritionWeek();return {data,week};
}
test('only recent opened-pack leftovers are suggested; future plans do not leak into the past',()=>{
 const {data,week}=recommendationFixture();week.days[0].lunch={recipeId:'meat',servings:2.5};
 assert.deepEqual(nutritionRecentLeftovers(data,week,0,'lunch'),[]);
 const tuesday=nutritionRecentLeftovers(data,week,1,'lunch');assert.equal(tuesday[0].quantity,250);assert.equal(tuesday[0].day,0);
 assert.equal(nutritionRecentLeftovers(data,week,2,'lunch')[0].quantity,250);
 assert.deepEqual(nutritionRecentLeftovers(data,week,3,'lunch'),[]);
});
test('earlier meals consume leftovers before another pack is opened',()=>{
 const {data,week}=recommendationFixture();week.days[0].lunch={recipeId:'meat',servings:2.5};week.days[1].breakfast={recipeId:'breakfast',servings:1};
 assert.equal(nutritionRecentLeftovers(data,week,1,'lunch')[0].quantity,150);
 week.pantry.mince=250;assert.deepEqual(nutritionRecentLeftovers(data,week,1,'breakfast'),[]);
});
test('protein floor is mandatory for a fitting recommendation, not merely a ranking preference',()=>{
 const {data,week}=recommendationFixture();week.days[1].breakfast={recipeId:'breakfast',servings:1};week.days[1].dinner={recipeId:'dinner',servings:1};
 const result=nutritionRecommendations(data,week,1,'lunch');assert.equal(result[0].recipe.id,'meat');assert.equal(result[0].feasible,true);assert.ok(result[0].totals.protein>=60);assert.ok(Math.abs(result[0].totals.kcal-350)<=100);assert.equal(result.find(r=>r.recipe.id==='rice').feasible,false);
});
test('fitting portions can be adjusted by hundredths and replace rather than double-count existing meals',()=>{
 const {data,week}=recommendationFixture();data.profile.targets={kcal:330,protein:66.1,fat:7,carbs:0};const day=week.days[1];day.breakfast={recipeId:'breakfast',servings:1};day.dinner={recipeId:'dinner',servings:1};day.lunch={recipeId:'rice',servings:1};
 const chosen=nutritionRecommendations(data,week,1,'lunch').find(r=>r.recipe.id==='meat');assert.equal(chosen.feasible,true);assert.ok(chosen.servings>=1.31);assert.equal(chosen.totals.carbs,0);assert.ok(chosen.totals.protein>=66.1);
});
test('incomplete-day recommendations include an explicit completion witness and do not mutate the plan',()=>{
 const {data,week}=recommendationFixture(),snapshot=JSON.stringify(week);const result=nutritionRecommendations(data,week,1,'lunch').find(r=>r.recipe.id==='meat');
 assert.equal(result.feasible,true);assert.equal(result.completion.length,2);assert.equal(JSON.stringify(week),snapshot);
 const day={...week.days[1],lunch:{recipeId:result.recipe.id,servings:result.servings}};for(const item of result.completion)day[item.meal]={recipeId:item.recipeId,servings:item.servings};assert.equal(nutritionDayStatus(data,day).fits,true);
});
test('coffee/extras count toward the day and unknown nutrients never qualify as a balanced day',()=>{
 const {data,week}=recommendationFixture();data.recipes.push({...data.recipes[3],id:'drink',meal:'drink'});const day=week.days[0];day.breakfast={recipeId:'breakfast',servings:1};day.dinner={recipeId:'dinner',servings:1};day.lunch={recipeId:'meat',servings:1};day.extras=[{recipeId:'drink',servings:2}];assert.equal(nutritionDayStatus(data,day).fits,false);
 data.products[0].nutrition.protein=null;assert.equal(nutritionRecommendations(data,week,0,'lunch').some(r=>r.feasible),false);assert.equal(nutritionDayStatus(data,day).known,false);
});
test('leftover meat gets reused when target constraints also fit',()=>{
 const {data,week}=recommendationFixture();data.profile.targets.protein=40;week.days[1].breakfast={recipeId:'breakfast',servings:1};week.days[1].dinner={recipeId:'dinner',servings:1};week.days[0].lunch={recipeId:'meat',servings:2.5};const result=nutritionRecommendations(data,week,1,'lunch');assert.equal(result[0].recipe.id,'meat');assert.equal(result[0].reuse[0].productId,'mince');assert.equal(result[0].reuse[0].day,0);
});
