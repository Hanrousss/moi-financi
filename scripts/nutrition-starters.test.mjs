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

test('expanded recipes have truthful quick flags and complete instructions',()=>{
 const data=createNutrition();ensureNutritionStarters(data);
 for(const meal of ['breakfast','lunch','dinner','snack','drink']){
  const added=data.recipes.filter(r=>r.meal===meal&&(/^[bld](?:[7-9]|1[0-6])$|^[st](?:[2-9]|1[01])$/).test(r.libraryKey||''));
  assert.equal(added.length,10);assert.ok(added.every(r=>r.quick===(r.minutes>0&&r.minutes<=15)));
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

test('only the six approved cottage dishes remain in the library',()=>{
 const data=createNutrition();ensureNutritionStarters(data);
 const cottage=new Set(data.products.filter(p=>/творог/i.test(p.name)).map(p=>p.id));
 const keys=data.recipes.filter(r=>r.ingredients.some(i=>cottage.has(i.productId))).map(r=>r.libraryKey).sort();
 assert.deepEqual(keys,['b5','b8','b13','s6','s8','s10'].sort());
});
test('saved cottage recipes are replaced once while menu links and approved dishes survive',()=>{
 const data=createNutrition();ensureNutritionStarters(data);
 const recipe=data.recipes.find(r=>r.libraryKey==='l9');
 delete recipe.catalogRevision;
 recipe.title='Творожный боул с яйцом и овощами';
 recipe.ingredients=[{productId:data.products.find(p=>/творог/i.test(p.name)).id,quantity:180}];
 data.products=data.products.filter(p=>!p.name.includes('Нут'));
 const approved=structuredClone(data.recipes.find(r=>r.libraryKey==='b5'));
 const week=createNutritionWeek();week.days[0].lunch={recipeId:recipe.id,servings:2};data.weeks['2026-11-23']=week;
 assert.equal(ensureNutritionStarters(data),true);
 assert.equal(recipe.title,'Боул с нутом, яйцом и овощами');
 assert.equal(week.days[0].lunch.recipeId,recipe.id);
 assert.deepEqual(data.recipes.find(r=>r.libraryKey==='b5'),approved);
 assert.ok(validateNutrition(data));assert.ok(nutritionRecipeTotals(data,recipe).protein>0);
 assert.equal(ensureNutritionStarters(data),false);
});

test('practical catalog uses whole eggs, explicit raw weights, and recipe-specific batch guidance',()=>{
 const data=createNutrition();ensureNutritionStarters(data);
 const egg=data.products.find(p=>p.name==='Яйца');
 for(const recipe of data.recipes){
  for(const i of recipe.ingredients.filter(i=>i.productId===egg.id))assert.equal(i.quantity%50,0,recipe.title);
  assert.ok(recipe.instructions.length>80,recipe.title);
  assert.ok(recipe.notes.includes('до приготовления'),recipe.title);
  assert.equal(typeof recipe.batchRecommended,'boolean');
 }
 assert.ok(data.recipes.find(r=>r.libraryKey==='b4').minutes>=30);
 assert.ok(data.recipes.find(r=>r.libraryKey==='d5').minutes>=120);
 assert.ok(data.recipes.find(r=>r.libraryKey==='b11').instructions.includes('выпарить влагу'));
 assert.ok(data.recipes.find(r=>r.libraryKey==='s6').instructions.includes('рядом'));
});
test('practical catalog upgrade preserves IDs, menus, prices, and renamed personal recipes',()=>{
 const data=createNutrition();ensureNutritionStarters(data);
 const recipe=data.recipes.find(r=>r.libraryKey==='b4');delete recipe.catalogRevision;recipe.minutes=10;recipe.instructions='Готовые рис и курицу прогреть с яйцом.';
 const custom=data.recipes.find(r=>r.libraryKey==='b6');delete custom.catalogRevision;custom.title='Мой картофель';custom.ingredients[0].quantity=123;
 const personal=structuredClone(custom);data.products[0].price.byn=10;
 data.weeks['2026-11-23']=createNutritionWeek();data.weeks['2026-11-23'].days[0].breakfast={recipeId:recipe.id,servings:1.5};
 const week=structuredClone(data.weeks),products=structuredClone(data.products);
 assert.equal(ensureNutritionStarters(data),true);
 assert.ok(recipe.minutes>=30);assert.ok(recipe.instructions.includes('Рис промыть'));
 assert.deepEqual(data.weeks,week);assert.deepEqual(data.products,products);assert.deepEqual(custom,personal);
 assert.equal(ensureNutritionStarters(data),false);assert.ok(validateNutrition(data));
});
