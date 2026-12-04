import test from 'node:test';
import assert from 'node:assert/strict';
import {createNutrition,createNutritionWeek,validateNutrition,nutritionActiveMinutes,nutritionRecipePreference,nutritionSetPreference,nutritionFindRecipes,nutritionRecommendations,nutritionPlanMeals,nutritionShopping,nutritionRecipeTotals,nutritionSubstituteRecipe,nutritionPrepOptions,nutritionBuildPrepPlan,nutritionSharedPrep,NUTRITION_PREP_BASES} from '../nutrition.js';
import {ensureNutritionStarters} from '../nutrition-starters.js';
function fixture(){const data=createNutrition();ensureNutritionStarters(data);const week=createNutritionWeek();data.weeks['2026-12-07']=week;return {data,week,key:'2026-12-07',recipe:key=>data.recipes.find(r=>r.libraryKey===key)};}

test('finder understands Russian ingredient names and aliases with a hands-on time limit',()=>{
 const {data,week}=fixture();const results=nutritionFindRecipes(data,week,{products:'картошка грибы сыр',maxActiveMinutes:10});
 assert.equal(results.length,3);assert.ok(results.every(x=>x.active<=10));
 assert.ok(results.some(x=>x.recipe.libraryKey==='l10'));assert.ok(results.every(x=>x.matches.length>=2));
 assert.deepEqual(nutritionFindRecipes(data,week,{products:'несуществующий продукт'}),[]);
 assert.equal(nutritionActiveMinutes({minutes:50,notes:'Работа руками — около 8 мин.'}),8);
 assert.equal(nutritionActiveMinutes({minutes:null,notes:''}),null);
 assert.equal(nutritionActiveMinutes({minutes:50,activeMinutes:4,notes:''}),4);
});
test('finder uses pantry and preference signals without changing stock or planning meals',()=>{
 const {data,week,recipe}=fixture();week.pantry['starter-product-mushrooms']=300;const before=structuredClone(week);
 nutritionSetPreference(data,recipe('b9').id,'liked');const results=nutritionFindRecipes(data,week,{meal:'breakfast',maxActiveMinutes:25});
 assert.equal(results[0].recipe.id,recipe('b9').id);assert.deepEqual(week,before);
 nutritionSetPreference(data,recipe('b9').id,'complex');assert.notEqual(nutritionFindRecipes(data,week,{meal:'breakfast',maxActiveMinutes:25})[0].recipe.id,recipe('b9').id);
});
test('hidden dishes and ingredient exclusions affect recommendations, preserving existing menu entries',()=>{
 const {data,week,recipe}=fixture();const r=recipe('d9');week.days[0].dinner={recipeId:r.id,servings:1};nutritionSetPreference(data,r.id,'hidden');
 assert.ok(!nutritionFindRecipes(data,week,{meal:'dinner',limit:50}).some(x=>x.recipe.id===r.id));
 assert.ok(!nutritionRecommendations(data,week,0,'dinner').some(x=>x.recipe.id===r.id));
 assert.equal(week.days[0].dinner.recipeId,r.id);nutritionSetPreference(data,r.id,'');assert.equal(nutritionRecipePreference(data,r),'');
 data.profile.allergies='грибы';assert.ok(nutritionFindRecipes(data,week,{limit:50}).every(x=>!x.recipe.ingredients.some(i=>i.productId==='starter-product-mushrooms')));
});
test('preferences and optional metadata survive old and new backups and reject invalid values',()=>{
 const {data,recipe}=fixture();delete data.recipePreferences;assert.ok(validateNutrition(data));
 nutritionSetPreference(data,recipe('d9').id,'liked');assert.ok(validateNutrition(JSON.parse(JSON.stringify(data))));
 const bad=structuredClone(data);bad.recipePreferences[recipe('d9').id]='maybe';assert.equal(validateNutrition(bad),false);
 assert.throws(()=>nutritionSetPreference(data,'missing','liked'));data.weeks['2026-12-07'].preparedBases=['unknown'];assert.equal(validateNutrition(data),false);
});
test('planning calculates missing food after pantry deduction and does not reserve financial money',()=>{
 const {data,week,key,recipe}=fixture();const r=recipe('d9');week.pantry['starter-product-mushrooms']=200;
 const result=nutritionPlanMeals(data,key,[{recipeId:r.id,dayIndex:1,meal:'dinner',servings:2}]);assert.ok(result.ok);
 const row=result.shopping.rows.find(r=>r.id==='starter-product-mushrooms');assert.equal(row.quantity,300);assert.equal(row.have,200);assert.equal(row.toBuy,100);
 assert.equal(data.weeks[key].days[1].dinner.servings,2);assert.equal(week.days[1].dinner,null);assert.ok(validateNutrition(data));
});
test('occupied meal slots and duplicate requests fail atomically, including new variant creation',()=>{
 const {data,week,key,recipe}=fixture();week.days[0].dinner={recipeId:recipe('d9').id,servings:1};const before=JSON.stringify(data),newRecipe={...structuredClone(recipe('d8')),id:'variant'};
 const blocked=nutritionPlanMeals(data,key,[{recipeId:'variant',dayIndex:0,meal:'dinner',servings:1}],{newRecipes:[newRecipe]});assert.equal(blocked.ok,false);assert.equal(blocked.conflicts.length,1);assert.equal(JSON.stringify(data),before);
 const duplicate=nutritionPlanMeals(data,key,[{recipeId:recipe('d8').id,dayIndex:1,meal:'dinner',servings:1},{recipeId:recipe('d9').id,dayIndex:1,meal:'dinner',servings:1}]);assert.equal(duplicate.ok,false);assert.equal(JSON.stringify(data),before);
 assert.ok(nutritionPlanMeals(data,key,[{recipeId:recipe('d8').id,dayIndex:0,meal:'dinner',servings:1}],{replace:true}).ok);
});
test('planning resets purchased and prepared marks only when a requirement grows',()=>{
 const {data,week,key,recipe}=fixture();const r=recipe('d9');week.days[0].dinner={recipeId:r.id,servings:1};week.bought=['starter-product-mushrooms'];week.prepared=[r.id];
 nutritionPlanMeals(data,key,[{recipeId:r.id,dayIndex:1,meal:'dinner',servings:1}]);assert.deepEqual(data.weeks[key].bought,[]);assert.deepEqual(data.weeks[key].prepared,[]);
 data.weeks[key].bought=['starter-product-mushrooms'];nutritionPlanMeals(data,key,[{recipeId:r.id,dayIndex:1,meal:'dinner',servings:1}],{replace:true});assert.deepEqual(data.weeks[key].bought,['starter-product-mushrooms']);
});
test('planning an edited extra replaces it instead of duplicating it',()=>{
 const {data,week,key,recipe}=fixture();week.days[0].extras=[{recipeId:recipe('s4').id,servings:1}];
 assert.ok(nutritionPlanMeals(data,key,[{recipeId:recipe('s2').id,dayIndex:0,meal:'extra',extraIndex:0,servings:2}],{replace:true}).ok);
 assert.equal(data.weeks[key].days[0].extras.length,1);assert.equal(data.weeks[key].days[0].extras[0].recipeId,recipe('s2').id);
 const before=JSON.stringify(data);assert.equal(nutritionPlanMeals(data,key,[{recipeId:recipe('s2').id,dayIndex:0,meal:'extra',extraIndex:1,servings:2}],{replace:true}).ok,false);assert.equal(JSON.stringify(data),before);
});
test('substitution creates an independent variant, merges duplicate products, and recalculates meals and shopping',()=>{
 const {data,week,key,recipe}=fixture();const r=recipe('d9'),before=structuredClone(r),index=r.ingredients.findIndex(i=>i.productId==='starter-product-ham');
 week.days[0].dinner={recipeId:r.id,servings:1};
 const variant=nutritionSubstituteRecipe(data,r,{ingredientIndex:index,productId:'starter-product-cheese',quantity:50,id:'variant',instructions:'Сварить макароны и приготовить сырный соус.',minutes:25});
 assert.equal(variant.ingredients.find(i=>i.productId==='starter-product-cheese').quantity,70);assert.ok(!variant.ingredients.some(i=>i.productId==='starter-product-ham'));assert.equal(variant.libraryKey,undefined);assert.deepEqual(r,before);
 assert.notEqual(nutritionRecipeTotals(data,variant).kcal,nutritionRecipeTotals(data,r).kcal);
 assert.ok(nutritionPlanMeals(data,key,[{recipeId:variant.id,dayIndex:1,meal:'dinner',servings:1}],{newRecipes:[variant]}).ok);
 assert.equal(data.weeks[key].days[0].dinner.recipeId,r.id);const cheese=nutritionShopping(data,data.weeks[key]).rows.find(r=>r.id==='starter-product-cheese');assert.equal(cheese.quantity,90);assert.ok(validateNutrition(data));
});
test('substitutions reject broken references and invalid amounts without mutating recipes',()=>{
 const {data,recipe}=fixture(),r=recipe('d9'),before=JSON.stringify(data);
 for(const quantity of [0,-1,NaN,Infinity])assert.throws(()=>nutritionSubstituteRecipe(data,r,{ingredientIndex:0,productId:'starter-product-cheese',quantity,id:'variant'}));
 assert.throws(()=>nutritionSubstituteRecipe(data,r,{ingredientIndex:999,productId:'missing',quantity:1,id:'variant'}));
 assert.throws(()=>nutritionSubstituteRecipe(data,r,{ingredientIndex:0,productId:'starter-product-cheese',quantity:1,id:'__proto__'}));assert.equal(JSON.stringify(data),before);
});
test('each shared base plans three different meals with raw quantities counted exactly once',()=>{
 for(const base of NUTRITION_PREP_BASES){const {data,key}=fixture(),before=JSON.stringify(data.recipes),plan=nutritionBuildPrepPlan(data,base.id,{dayIndex:0,servings:2,idPrefix:'batch'});
  assert.equal(plan.recipes.length,3);assert.equal(new Set(plan.requests.map(r=>r.dayIndex+':'+r.meal)).size,3);assert.ok(plan.requests.every(r=>r.dayIndex<=1));assert.equal(JSON.stringify(data.recipes),before);
  assert.ok(nutritionPlanMeals(data,key,plan.requests,{newRecipes:plan.recipes}).ok);const shared=nutritionSharedPrep(data,data.weeks[key]);assert.equal(shared.length,1);
  const row=nutritionShopping(data,data.weeks[key]).rows.find(r=>r.id===shared[0].product.id);assert.equal(row.quantity,shared[0].quantity);assert.ok(row.quantity>0);assert.ok(validateNutrition(data));
 }
 const {data,key}=fixture(),plan=nutritionBuildPrepPlan(data,'mushrooms',{servings:2});nutritionPlanMeals(data,key,plan.requests,{newRecipes:plan.recipes});assert.equal(nutritionSharedPrep(data,data.weeks[key])[0].quantity,900);
});
test('shared base preparation is separate from finished meals and resets if the base requirement grows',()=>{
 const {data,key}=fixture(),plan=nutritionBuildPrepPlan(data,'mushrooms');nutritionPlanMeals(data,key,plan.requests,{newRecipes:plan.recipes});data.weeks[key].preparedBases=['mushrooms'];
 assert.equal(nutritionSharedPrep(data,data.weeks[key])[0].prepared,true);assert.deepEqual(data.weeks[key].prepared,[]);
 nutritionPlanMeals(data,key,[{recipeId:plan.recipes[0].id,dayIndex:2,meal:'breakfast',servings:1}]);assert.deepEqual(data.weeks[key].preparedBases,[]);
});
test('shared base suggestions exclude hidden and personally changed compositions',()=>{
 const {data,recipe}=fixture();recipe('b9').ingredients[0].quantity=999;nutritionSetPreference(data,recipe('d9').id,'hidden');
 assert.equal(nutritionPrepOptions(data,'mushrooms').length,1);assert.throws(()=>nutritionBuildPrepPlan(data,'mushrooms'));
 assert.throws(()=>nutritionBuildPrepPlan(data,'potato',{dayIndex:6}));assert.throws(()=>nutritionBuildPrepPlan(data,'potato',{servings:0}));
});
test('shared base quantities resolve real product IDs when starter IDs collide',()=>{
 const data=createNutrition();data.products.push({id:'starter-product-mushrooms',name:'Другой продукт',unit:'g',nutrition:{kcal:10,protein:1,fat:0,carbs:1},price:null});ensureNutritionStarters(data);
 const plan=nutritionBuildPrepPlan(data,'mushrooms');assert.ok(nutritionPlanMeals(data,'2026-12-07',plan.requests,{newRecipes:plan.recipes}).ok);
 const group=nutritionSharedPrep(data,data.weeks['2026-12-07'])[0];assert.equal(group.product.id,'starter-product-mushrooms-2');assert.equal(group.quantity,450);
});
