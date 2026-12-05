import test from 'node:test';
import assert from 'node:assert/strict';
import {createNutrition,createNutritionWeek,nutritionDayStatus,nutritionShopping,validateNutrition} from '../nutrition.js';
import {ensureNutritionStarters} from '../nutrition-starters.js';
import {nutritionWishProducts,nutritionPlanningOptions,nutritionApplyBalancedChoice,nutritionIngredientUses,nutritionIngredientAlternatives,ensureNutritionPlanningRecipes} from '../meal-planner.js';
const key='2026-12-07';
function fixture(){
 const data=createNutrition();
 data.profile.targets={kcal:300,protein:60,fat:6,carbs:0};
 data.products=[{id:'ham',name:'Ветчина',unit:'g',nutrition:{kcal:100,protein:20,fat:2,carbs:0},price:null},{id:'chicken',name:'Куриное филе',unit:'g',nutrition:{kcal:100,protein:20,fat:2,carbs:0},price:null}];
 const recipe=(id,meal,p)=>({id,title:id,meal,portions:1,ingredients:[{productId:p,quantity:100}],minutes:20,activeMinutes:10,instructions:'Приготовить',notes:'',draft:false});
 data.recipes=[recipe('breakfast','breakfast','chicken'),recipe('ham-lunch','lunch','ham'),recipe('chicken-lunch','lunch','chicken'),recipe('dinner','dinner','chicken')];
 const week=data.weeks[key]=createNutritionWeek();week.planning={mode:'wishes',wishes:'Хочу ветчины',startDay:0,days:7,activeMinutes:25,avoidedProducts:[]};return {data,week};
}
test('wishes understand inflections and distinguish exclusions and unknown requests',()=>{
 const {data}=fixture();data.products.push({id:'cheese',name:'Сыр полутвёрдый'});
 const found=nutritionWishProducts(data,'Хочу ветчины с сыром, без курицы, ананас');
 assert.deepEqual(found.products.map(p=>p.id),['ham','cheese']);assert.deepEqual(found.avoided.map(p=>p.id),['chicken']);assert.deepEqual(found.unknown,['ананас']);
});
test('both planning modes rank matched meals first without changing stock or menu',()=>{
 const {data,week}=fixture(),before=structuredClone(data);const wishes=nutritionPlanningOptions(data,week,0,'lunch');assert.equal(wishes[0].recipe.id,'ham-lunch');assert.ok(wishes.every(r=>r.macroFit));assert.deepEqual(data,before);
 week.planning.mode='pantry';week.pantry.chicken=300;assert.equal(nutritionPlanningOptions(data,week,0,'lunch')[0].recipe.id,'chicken-lunch');
});
test('every offered choice completes the day within configured macros and preserves other days',()=>{
 const {data,week}=fixture();week.days[1].lunch={recipeId:'ham-lunch',servings:1};week.pantry.ham=10;week.bought=['chicken'];
 for(const option of nutritionPlanningOptions(data,week,0,'lunch')){const copy=structuredClone(data),before=structuredClone(copy.weeks[key].days[1]);const result=nutritionApplyBalancedChoice(copy,key,{dayIndex:0,meal:'lunch',recipeId:option.recipe.id});assert.equal(result.ok,true);assert.equal(nutritionDayStatus(copy,copy.weeks[key].days[0]).fits,true);assert.deepEqual(copy.weeks[key].days[1],before);assert.deepEqual(copy.weeks[key].pantry,week.pantry);assert.equal(validateNutrition(copy),true);}
});
test('replacing one meal retains the other recipe choices while recalculating portions',()=>{
 const {data,week}=fixture();for(const meal of ['breakfast','dinner'])week.days[0][meal]={recipeId:meal,servings:2};
 const result=nutritionApplyBalancedChoice(data,key,{dayIndex:0,meal:'lunch',recipeId:'ham-lunch'});assert.equal(result.ok,true);assert.equal(week.days[0].breakfast.recipeId,'breakfast');assert.equal(data.weeks[key].days[0].dinner.recipeId,'dinner');assert.equal(nutritionDayStatus(data,data.weeks[key].days[0]).fits,true);
});
test('unwanted ingredients are omitted from alternatives; shopping changes only after confirmation',()=>{
 const {data,week}=fixture();week.days[0].lunch={recipeId:'ham-lunch',servings:1};week.days[1].lunch={recipeId:'ham-lunch',servings:1};const before=structuredClone(data);
 const choices=nutritionPlanningOptions(data,week,0,'lunch',null,{avoidProductId:'ham'});assert.ok(choices.every(r=>r.recipe.id!=='ham-lunch'));assert.deepEqual(data,before);
 assert.equal(nutritionApplyBalancedChoice(data,key,{dayIndex:0,meal:'lunch',recipeId:'chicken-lunch',avoidProductId:'ham'}).ok,true);assert.equal(nutritionShopping(data,data.weeks[key]).rows.find(r=>r.id==='ham').quantity,100);assert.equal(data.weeks[key].days[1].lunch.recipeId,'ham-lunch');
});
test('invalid portion or impossible macro targets fail atomically without adding a variant',()=>{
 const {data}=fixture(),before=structuredClone(data);assert.equal(nutritionApplyBalancedChoice(data,key,{dayIndex:0,meal:'lunch',recipeId:'ham-lunch',servings:100}).ok,false);assert.deepEqual(data,before);
 data.profile.targets.fat=100;const b=structuredClone(data);const variant={...structuredClone(data.recipes[1]),id:'variant'};assert.equal(nutritionApplyBalancedChoice(data,key,{dayIndex:0,meal:'lunch',recipeId:'variant',newRecipes:[variant]}).ok,false);assert.deepEqual(data,b);
});
test('ingredient uses retain exact day, slot and ingredient for multiple occurrences',()=>{
 const {data,week}=fixture();week.days[0].lunch={recipeId:'ham-lunch',servings:1};week.days[4].extras=[{recipeId:'ham-lunch',servings:.5}];const uses=nutritionIngredientUses(week,'ham',data.recipes);assert.deepEqual(uses.map(x=>[x.dayIndex,x.meal,x.extraIndex,x.ingredientIndex]),[[0,'lunch',null,0],[4,'extra',0,0]]);
});
test('planner settings validate after backup reload and reject malformed periods',()=>{
 const {data,week}=fixture();assert.equal(validateNutrition(JSON.parse(JSON.stringify(data))),true);week.planning.startDay=5;week.planning.days=7;assert.equal(validateNutrition(data),false);week.planning.days=2;assert.equal(validateNutrition(data),true);week.planning.avoidedProducts=['missing'];assert.equal(validateNutrition(data),false);
});
test('salmon recipes use ordinary catalog ingredients and are installed once',()=>{
 const data=createNutrition();ensureNutritionStarters(data);ensureNutritionPlanningRecipes(data);assert.equal(validateNutrition(data),true);assert.ok(data.recipes.some(r=>r.id==='planner-salmon-dinner'));const before=structuredClone(data);ensureNutritionPlanningRecipes(data);assert.deepEqual(data,before);
 const recipe=data.recipes.find(r=>r.id==='starter-b3');if(recipe)assert.ok(Array.isArray(nutritionIngredientAlternatives(data,recipe,0)));
});

test('natural ham cheese and mushroom wishes do not treat raw fish as cheese or filler as food',()=>{
 const data=createNutrition();ensureNutritionStarters(data);ensureNutritionPlanningRecipes(data);
 const result=nutritionWishProducts(data,'Хочу блюда с ветчиной, сыром и грибами');
 assert.deepEqual(result.products.map(p=>p.name),['Ветчина','Сыр полутвёрдый','Шампиньоны']);assert.deepEqual(result.unknown,[]);
});
