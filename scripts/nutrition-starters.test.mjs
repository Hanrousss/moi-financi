import test from 'node:test';
import assert from 'node:assert/strict';
import {createNutrition,createNutritionWeek,validateNutrition,nutritionRecipeTotals} from '../nutrition.js';
import {ensureNutritionStarters} from '../nutrition-starters.js';

test('fresh nutrition has selectable recipes for all meal types, no private goals or prefilled weeks',()=>{
 const data=createNutrition(),profile=structuredClone(data.profile);assert.equal(ensureNutritionStarters(data),true);assert.equal(data.recipes.length,70);
 assert.deepEqual(Object.fromEntries(['breakfast','lunch','dinner','drink','snack'].map(meal=>[meal,data.recipes.filter(r=>r.meal===meal).length])),{breakfast:16,lunch:16,dinner:16,drink:11,snack:11});
 assert.deepEqual(data.profile,profile);assert.deepEqual(data.weeks,{});assert.ok(data.products.every(p=>p.price.byn===null&&p.price.source===''&&p.price.date===''));assert.ok(validateNutrition(data));
 assert.ok(data.recipes.every(r=>nutritionRecipeTotals(data,r).kcal>0));
});
test('missing meal groups get templates while existing recipes, products and personal targets remain intact',()=>{
 const data=createNutrition();data.profile.targets.protein=80;const recipe={id:'mine',title:'Mine',meal:'breakfast'},product={id:'own',name:'Own'};data.recipes.push(recipe);data.products.push(product);const profile=structuredClone(data.profile);ensureNutritionStarters(data);
 assert.equal(data.recipes[0],recipe);assert.equal(data.products[0],product);assert.deepEqual(data.profile,profile);assert.equal(data.recipes.filter(r=>r.meal==='breakfast').length,11);assert.equal(data.recipes.filter(r=>r.meal==='lunch').length,16);assert.equal(data.recipes.filter(r=>r.meal==='dinner').length,16);
});
test('an existing library with all meal groups receives no duplicate templates',()=>{
 const data=createNutrition();ensureNutritionStarters(data);delete data.starterLibraryVersion;const before=JSON.stringify(data);assert.equal(ensureNutritionStarters(data),false);const expected=JSON.parse(before);expected.starterLibraryVersion=2;assert.deepEqual(data,expected);
});
test('deliberate deletion remains deleted and repeated setup does not duplicate recipes',()=>{
 const data=createNutrition();ensureNutritionStarters(data);ensureNutritionStarters(data);assert.equal(data.recipes.length,70);data.recipes=[];assert.equal(ensureNutritionStarters(data),false);assert.equal(data.recipes.length,0);
});
test('products with colliding IDs remain intact; recipe references use newly allocated IDs',()=>{
 const data=createNutrition(),mine={id:'starter-product-egg',name:'My own food',unit:'g',nutrition:{kcal:999,protein:0,fat:0,carbs:0},price:null};data.products.push(mine);ensureNutritionStarters(data);assert.equal(data.products[0],mine);const egg=data.products.find(p=>p.id==='starter-product-egg-2');assert.ok(egg);assert.ok(data.recipes[0].ingredients.some(i=>i.productId===egg.id));
});

test('expansion adds ten recipes with four quick choices to each of five meal categories',()=>{
 const data=createNutrition();ensureNutritionStarters(data);
 for(const meal of ['breakfast','lunch','dinner','snack','drink']){
  const added=data.recipes.filter(r=>r.meal===meal&&(/^[bld](?:[7-9]|1[0-6])$|^[st](?:[2-9]|1[01])$/).test(r.libraryKey||''));
  assert.equal(added.length,10);assert.equal(added.filter(r=>r.quick).length,4);
  assert.ok(added.filter(r=>r.quick).every(r=>r.minutes>0&&r.minutes<=15));
  for(const r of added){const t=nutritionRecipeTotals(data,r);assert.ok(t.kcal>0&&t.protein>0);assert.ok(r.instructions.length>80);}
 }
});
test('version one upgrades add only new recipes and preserve personal edits and week plans',()=>{
 const data=createNutrition();ensureNutritionStarters(data);
 data.recipes=data.recipes.filter(r=>!/^starter-recipe-(?:[bld](?:[7-9]|1[0-6])|[st](?:[2-9]|1[01]))$/.test(r.id));data.starterLibraryVersion=1;
 data.products=data.products.filter(p=>!/^starter-product-(?:banana|peanut|cocoa|chickpeas|tea|pear|cinnamon|starch)$/.test(p.id));
 data.recipes[0].title='My edited breakfast';data.recipes[0].ingredients[0].quantity=123;
 data.products[0].price.byn=9;data.profile.targets.protein=87;
 data.weeks['2026-11-23']=createNutritionWeek();data.weeks['2026-11-23'].days[0].breakfast={recipeId:data.recipes[0].id,servings:1.25};
 const before=structuredClone(data),count=data.products.length;
 assert.equal(ensureNutritionStarters(data),true);assert.equal(data.recipes.length,70);assert.equal(data.products.length,count+8);
 assert.deepEqual(data.recipes.slice(0,20),before.recipes);assert.deepEqual(data.products.slice(0,count),before.products);assert.deepEqual(data.profile,before.profile);assert.deepEqual(data.weeks,before.weeks);assert.ok(validateNutrition(data));
 assert.equal(ensureNutritionStarters(data),false);
});
