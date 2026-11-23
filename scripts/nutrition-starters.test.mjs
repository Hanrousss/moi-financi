import test from 'node:test';
import assert from 'node:assert/strict';
import {createNutrition,validateNutrition,nutritionRecipeTotals} from '../nutrition.js';
import {ensureNutritionStarters} from '../nutrition-starters.js';

test('fresh nutrition has selectable recipes for all meal types, no private goals or prefilled weeks',()=>{
 const data=createNutrition(),profile=structuredClone(data.profile);assert.equal(ensureNutritionStarters(data),true);assert.equal(data.recipes.length,20);
 assert.deepEqual(Object.fromEntries(['breakfast','lunch','dinner','drink','snack'].map(meal=>[meal,data.recipes.filter(r=>r.meal===meal).length])),{breakfast:6,lunch:6,dinner:6,drink:1,snack:1});
 assert.deepEqual(data.profile,profile);assert.deepEqual(data.weeks,{});assert.ok(data.products.every(p=>p.price.byn===null&&p.price.source===''&&p.price.date===''));assert.ok(validateNutrition(data));
 assert.ok(data.recipes.every(r=>nutritionRecipeTotals(data,r).kcal>0));
});
test('missing meal groups get templates while existing recipes, products and personal targets remain intact',()=>{
 const data=createNutrition();data.profile.targets.protein=80;const recipe={id:'mine',title:'Mine',meal:'breakfast'},product={id:'own',name:'Own'};data.recipes.push(recipe);data.products.push(product);const profile=structuredClone(data.profile);ensureNutritionStarters(data);
 assert.equal(data.recipes[0],recipe);assert.equal(data.products[0],product);assert.deepEqual(data.profile,profile);assert.equal(data.recipes.filter(r=>r.meal==='breakfast').length,1);assert.equal(data.recipes.filter(r=>r.meal==='lunch').length,6);assert.equal(data.recipes.filter(r=>r.meal==='dinner').length,6);
});
test('an existing library with all meal groups receives no duplicate templates',()=>{
 const data=createNutrition();ensureNutritionStarters(data);delete data.starterLibraryVersion;const before=JSON.stringify(data);assert.equal(ensureNutritionStarters(data),false);const expected=JSON.parse(before);expected.starterLibraryVersion=1;assert.deepEqual(data,expected);
});
test('deliberate deletion remains deleted and repeated setup does not duplicate recipes',()=>{
 const data=createNutrition();ensureNutritionStarters(data);ensureNutritionStarters(data);assert.equal(data.recipes.length,20);data.recipes=[];assert.equal(ensureNutritionStarters(data),false);assert.equal(data.recipes.length,0);
});
test('products with colliding IDs remain intact; recipe references use newly allocated IDs',()=>{
 const data=createNutrition(),mine={id:'starter-product-egg',name:'My own food',unit:'g',nutrition:{kcal:999,protein:0,fat:0,carbs:0},price:null};data.products.push(mine);ensureNutritionStarters(data);assert.equal(data.products[0],mine);const egg=data.products.find(p=>p.id==='starter-product-egg-2');assert.ok(egg);assert.ok(data.recipes[0].ingredients.some(i=>i.productId===egg.id));
});
