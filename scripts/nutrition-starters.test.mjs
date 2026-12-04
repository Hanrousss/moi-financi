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
 assert.ok(data.recipes.find(r=>r.libraryKey==='b11').instructions.includes('небольшую силиконовую форму'));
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

const SIMPLE_CATALOG_V3={"b8":{"key":"b8","title":"Творожная миска с йогуртом и ягодами","meal":"breakfast","minutes":10,"quick":true,"catalogVersion":2,"ingredients":[{"productKey":"cottage","quantity":180},{"productKey":"yogurt","quantity":80},{"productKey":"berries","quantity":100},{"productKey":"apple","quantity":100}],"instructions":"Ягоды разморозить заранее в холодильнике или короткими импульсами в микроволновке, остудить. Яблоко нарезать мелкими кусочками. Смешать творог с йогуртом, сверху выложить яблоко и ягоды. Если на упаковке ягод требуется нагрев, выполнить её указания и затем остудить ягоды.","catalogRevision":3,"batchRecommended":false,"notes":"Вес мяса, картофеля и овощей указан до приготовления и без несъедобных частей; крупы, хлопья и макароны — сухие. Яйцо в составе: 50 г без скорлупы ≈ 1 среднее яйцо. Соль, специи и вода — по вкусу. Время ориентировочное, для приготовления с нуля, включая подготовку и разогрев духовки."},"d15":{"key":"d15","title":"Куриные котлеты с овсянкой и салатом","meal":"dinner","minutes":35,"quick":false,"catalogVersion":2,"ingredients":[{"productKey":"mince","quantity":170},{"productKey":"oats","quantity":25},{"productKey":"egg","quantity":50},{"productKey":"onion","quantity":40},{"productKey":"cabbage","quantity":160},{"productKey":"carrot","quantity":60},{"productKey":"yogurt","quantity":60},{"productKey":"oil","quantity":5}],"instructions":"Смешать фарш, овсяные хлопья, одно яйцо и мелко нарезанный лук, оставить на 10 минут. Сформировать 3–4 плоские котлеты толщиной до 1,5 см. На антипригарной сковороде с 5 г масла обжарить по 3–4 минуты с каждой стороны, затем добавить 2–3 ложки воды и довести под крышкой до 74 °C в центре. Капусту и морковь нашинковать, заправить йогуртом.","catalogRevision":3,"batchRecommended":true,"notes":"Вес мяса, картофеля и овощей указан до приготовления и без несъедобных частей; крупы, хлопья и макароны — сухие. Яйцо в составе: 50 г без скорлупы ≈ 1 среднее яйцо. Соль, специи и вода — по вкусу. Время ориентировочное, для приготовления с нуля, включая подготовку и разогрев духовки. 5 г растительного масла — примерно 1 чайная ложка. Используй антипригарную сковороду; дополнительное масло нужно учитывать в составе. Можно готовить несколько порций: умножь состав на их количество. Время не умножается линейно; при большой партии готовь в несколько заходов. Готовность птицы проверяй термометром: 74 °C в центре."},"l14":{"key":"l14","title":"Куриные рулетики с сыром и салатом","meal":"lunch","minutes":45,"quick":false,"catalogVersion":2,"ingredients":[{"productKey":"chicken","quantity":180},{"productKey":"cheese","quantity":25},{"productKey":"cabbage","quantity":160},{"productKey":"carrot","quantity":60},{"productKey":"yogurt","quantity":60},{"productKey":"bread","quantity":35},{"productKey":"oil","quantity":5}],"instructions":"Включить духовку на 190 °C. Филе разрезать вдоль на 2–3 тонких пласта, отбить до толщины около 5 мм. Разложить сыр, свернуть рулетиками, закрепить зубочистками и смазать 5 г масла. Запекать 25–30 минут, до 74 °C внутри. Удалить зубочистки. Капусту и морковь нашинковать, заправить йогуртом. Подать с хлебом.","catalogRevision":3,"batchRecommended":true,"notes":"Вес мяса, картофеля и овощей указан до приготовления и без несъедобных частей; крупы, хлопья и макароны — сухие. Яйцо в составе: 50 г без скорлупы ≈ 1 среднее яйцо. Соль, специи и вода — по вкусу. Время ориентировочное, для приготовления с нуля, включая подготовку и разогрев духовки. 5 г растительного масла — примерно 1 чайная ложка. Используй антипригарную сковороду; дополнительное масло нужно учитывать в составе. Можно готовить несколько порций: умножь состав на их количество. Время не умножается линейно; при большой партии готовь в несколько заходов. Готовность птицы проверяй термометром: 74 °C в центре."},"s7":{"key":"s7","title":"Банановое овсяное печенье","meal":"snack","minutes":35,"quick":false,"catalogVersion":2,"ingredients":[{"productKey":"banana","quantity":100},{"productKey":"oats","quantity":45},{"productKey":"peanut","quantity":15},{"productKey":"cinnamon","quantity":1}],"instructions":"Включить духовку на 180 °C. Спелый банан размять, смешать с овсяными хлопьями, арахисовой пастой и корицей, оставить на 5–10 минут. На пергамент выложить 4 плоских печенья толщиной около 5 мм. Выпекать 18–22 минуты, затем остудить 5 минут. Печенье останется мягким внутри.","catalogRevision":3,"batchRecommended":true,"notes":"Вес мяса, картофеля и овощей указан до приготовления и без несъедобных частей; крупы, хлопья и макароны — сухие. Яйцо в составе: 50 г без скорлупы ≈ 1 среднее яйцо. Соль, специи и вода — по вкусу. Время ориентировочное, для приготовления с нуля, включая подготовку и разогрев духовки. Можно готовить несколько порций: умножь состав на их количество. Время не умножается линейно; при большой партии готовь в несколько заходов."},"b15":{"key":"b15","title":"Картофель с ветчиной и сыром","meal":"breakfast","minutes":55,"quick":false,"catalogVersion":2,"ingredients":[{"productKey":"potato","quantity":250},{"productKey":"ham","quantity":100},{"productKey":"yogurt","quantity":50},{"productKey":"cucumber","quantity":120},{"productKey":"cheese","quantity":25}],"instructions":"Включить духовку на 200 °C. Картофель разрезать вдоль на половинки и положить срезом вниз на пергамент. Запекать 35–45 минут до мягкости. Ложкой размять середину, смешать её с ветчиной и йогуртом, вернуть в половинки и посыпать сыром. Запекать ещё 5 минут, подать с огурцом.","catalogRevision":3,"batchRecommended":true,"notes":"Вес мяса, картофеля и овощей указан до приготовления и без несъедобных частей; крупы, хлопья и макароны — сухие. Яйцо в составе: 50 г без скорлупы ≈ 1 среднее яйцо. Соль, специи и вода — по вкусу. Время ориентировочное, для приготовления с нуля, включая подготовку и разогрев духовки. Можно готовить несколько порций: умножь состав на их количество. Время не умножается линейно; при большой партии готовь в несколько заходов."},"b11":{"key":"b11","title":"Яичные маффины с ветчиной и грибами","meal":"breakfast","minutes":40,"quick":false,"catalogVersion":2,"ingredients":[{"productKey":"egg","quantity":100},{"productKey":"ham","quantity":50},{"productKey":"mushrooms","quantity":100},{"productKey":"cheese","quantity":20},{"productKey":"milk","quantity":30},{"productKey":"bread","quantity":40},{"productKey":"tomato","quantity":100}],"instructions":"Включить духовку на 180 °C. Грибы мелко нарезать и прогреть на сухой антипригарной сковороде 6–8 минут, чтобы выпарить влагу; остудить. Смешать два яйца, молоко, нарезанную ветчину, грибы и сыр. Разлить в 3–4 силиконовые формочки, заполнив не выше двух третей. Запекать 20–25 минут до полностью схватившейся середины. Подать с хлебом и помидором.","catalogRevision":3,"batchRecommended":true,"notes":"Вес мяса, картофеля и овощей указан до приготовления и без несъедобных частей; крупы, хлопья и макароны — сухие. Яйцо в составе: 50 г без скорлупы ≈ 1 среднее яйцо. Соль, специи и вода — по вкусу. Время ориентировочное, для приготовления с нуля, включая подготовку и разогрев духовки. Можно готовить несколько порций: умножь состав на их количество. Время не умножается линейно; при большой партии готовь в несколько заходов."}};
test('simplified catalog removes oats while keeping cottage in fillings and baked dishes',()=>{
 const data=createNutrition();ensureNutritionStarters(data);
 const oats=data.products.find(p=>p.name==='Хлопья овсяные');
 assert.ok(data.recipes.every(r=>!r.ingredients.some(i=>i.productId===oats?.id)));
 assert.equal(data.recipes.filter(r=>r.catalogRevision>=4).length,38);
 for(const r of data.recipes.filter(r=>r.catalogRevision>=4)){
  assert.ok(r.notes.includes('Работа руками'),r.title);
  assert.equal(r.quick,r.minutes<=15);
  if(r.batchRecommended){assert.match(r.notes,/перед едой/i,r.title);assert.ok(r.notes.includes('холодильник'),r.title);}
  const totals=nutritionRecipeTotals(data,r);assert.ok(Number.isFinite(totals.kcal)&&totals.kcal>0,r.title);
 }
 assert.equal(ensureNutritionStarters(data),false);
});
test('revision three catalog upgrades in place and preserves menu, prices and personal edits',()=>{
 const data=createNutrition();ensureNutritionStarters(data);
 const current=new Map(data.recipes.map(r=>[r.libraryKey,structuredClone(r)]));
 data.products.push({...structuredClone(data.products.find(p=>p.id==='starter-product-flour')),id:'starter-product-oats',name:'Хлопья овсяные',nutrition:{kcal:370,protein:13,fat:7,carbs:62}});
 for(const [key,old] of Object.entries(SIMPLE_CATALOG_V3)){
  const r=data.recipes.find(r=>r.libraryKey===key);
  const {key:templateKey,catalogVersion,...fields}=structuredClone(old);
  Object.assign(r,fields,{ingredients:old.ingredients.map(i=>({productId:'starter-product-'+i.productKey,quantity:i.quantity}))});
 }
 const custom=data.recipes.find(r=>r.libraryKey==='b15');custom.ingredients[0].quantity=333;
 const renamed=data.recipes.find(r=>r.libraryKey==='b11');renamed.title='Мой любимый омлет';
 const personal=[structuredClone(custom),structuredClone(renamed)];
 const oldTotals=nutritionRecipeTotals(data,data.recipes.find(r=>r.libraryKey==='s7'));
 data.weeks['2026-12-07']=createNutritionWeek();data.weeks['2026-12-07'].days[0].breakfast={recipeId:current.get('b8').id,servings:1.5};
 data.products[0].price.byn=9;data.profile.targets.protein=87;
 const keep={weeks:structuredClone(data.weeks),products:structuredClone(data.products),profile:structuredClone(data.profile)};
 assert.equal(ensureNutritionStarters(data),true);
 for(const key of ['b8','d15','l14','s7'])assert.deepEqual(data.recipes.find(r=>r.libraryKey===key),current.get(key));
 assert.deepEqual(custom,personal[0]);assert.deepEqual(renamed,personal[1]);
 assert.deepEqual(data.weeks,keep.weeks);assert.deepEqual(data.products,keep.products);assert.deepEqual(data.profile,keep.profile);
 assert.notEqual(nutritionRecipeTotals(data,data.recipes.find(r=>r.libraryKey==='s7')).kcal,oldTotals.kcal);
 assert.ok(validateNutrition(data));assert.equal(data.recipes.length,70);assert.equal(ensureNutritionStarters(data),false);
});

const FAVORITE_CATALOG_OLD={"b6":{"key":"b6","title":"Картофельная сковородка с яйцами и сыром","meal":"breakfast","ingredients":[{"productKey":"potato","quantity":150},{"productKey":"egg","quantity":100},{"productKey":"cheese","quantity":20},{"productKey":"tomato","quantity":150},{"productKey":"oil","quantity":5}],"instructions":"Картофель очистить, нарезать кубиками около 1,5 см и отварить 10–12 минут до мягкости. Слить воду, обсушить и подрумянить на сковороде с 5 г масла. Добавить два яйца, посыпать сыром и готовить под крышкой до полного схватывания белка и желтка. Подать с помидором.","minutes":30,"quick":false,"catalogRevision":4,"batchRecommended":true,"notes":"Все количества — на одну порцию. Вес мяса, картофеля и овощей указан до приготовления, без несъедобных частей; рис, мука и макароны — в сухом виде. 50 г яйца без скорлупы — примерно одно среднее яйцо. Соль и специи — по вкусу. Время ориентировочное, включает подготовку и разогрев духовки. Работа руками — около 10 мин. Можно сделать заготовки. На 3 порции умножить каждый ингредиент на 3; для большой партии может понадобиться больше времени, форму или сковороду не переполнять. Картофель отварить и нарезать заранее. Перед едой подрумянить его на отмеренном масле, добавить яйца и сыр и довести под крышкой до готовности, около 10 минут. Готовую основу разделить по небольшим контейнерам и убрать в холодильник (0–5 °C) в течение 1–2 часов. Использовать за 48 часов, лишние порции заморозить. Разогревать только нужную порцию один раз, до горячей середины. Свежие овощи и соус хранить отдельно. "},"b9":{"key":"b9","title":"Горячие тосты с сыром и помидором","meal":"breakfast","minutes":15,"quick":true,"catalogVersion":2,"ingredients":[{"productKey":"bread","quantity":60},{"productKey":"cheese","quantity":40},{"productKey":"tomato","quantity":150}],"instructions":"На два ломтика хлеба разложить тонко нарезанный помидор и сыр. Прогреть на сухой сковороде под крышкой на слабом огне 5–7 минут, пока сыр не расплавится. Либо запечь в разогретой до 180 °C духовке 7–10 минут.","catalogRevision":3,"batchRecommended":false,"notes":"Вес мяса, картофеля и овощей указан до приготовления и без несъедобных частей; крупы, хлопья и макароны — сухие. Яйцо в составе: 50 г без скорлупы ≈ 1 среднее яйцо. Соль, специи и вода — по вкусу. Время ориентировочное, для приготовления с нуля, включая подготовку и разогрев духовки."},"l10":{"key":"l10","title":"Сковорода из яиц, брокколи и ветчины","meal":"lunch","minutes":20,"quick":false,"catalogVersion":2,"ingredients":[{"productKey":"egg","quantity":100},{"productKey":"broccoli","quantity":180},{"productKey":"ham","quantity":70},{"productKey":"cheese","quantity":20},{"productKey":"bread","quantity":40},{"productKey":"oil","quantity":5}],"instructions":"Брокколи приготовить по упаковке до мягкости и слить воду. На сковороде с 5 г масла прогреть нарезанную ветчину, добавить брокколи и два яйца. Готовить под крышкой на слабом огне до полного схватывания яиц, посыпать сыром. Подать с хлебом.","catalogRevision":3,"batchRecommended":false,"notes":"Вес мяса, картофеля и овощей указан до приготовления и без несъедобных частей; крупы, хлопья и макароны — сухие. Яйцо в составе: 50 г без скорлупы ≈ 1 среднее яйцо. Соль, специи и вода — по вкусу. Время ориентировочное, для приготовления с нуля, включая подготовку и разогрев духовки. 5 г растительного масла — примерно 1 чайная ложка. Используй антипригарную сковороду; дополнительное масло нужно учитывать в составе."},"d3":{"key":"d3","title":"Запеканка с фаршем и грибами","meal":"dinner","ingredients":[{"productKey":"potato","quantity":220},{"productKey":"mince","quantity":140},{"productKey":"mushrooms","quantity":80},{"productKey":"cheese","quantity":15},{"productKey":"onion","quantity":20},{"productKey":"passata","quantity":120},{"productKey":"oil","quantity":5}],"instructions":"Включить духовку на 190 °C. Картофель нарезать очень тонкими пластинками 1–2 мм, грибы — тонкими ломтиками, лук — мелко. Смазать небольшую форму маслом. Разложить половину картофеля, затем фарш небольшими плоскими кусочками с луком и грибами и оставшийся картофель; общая толщина слоя — до 4 см. Томаты смешать со 120 мл горячей воды и залить форму. Плотно закрыть фольгой и запекать 50–55 минут, до мягкости картофеля и 74 °C в центре мясного слоя. Посыпать сыром и запекать без фольги ещё 5 минут.","minutes":75,"quick":false,"catalogRevision":4,"batchRecommended":true,"notes":"Все количества — на одну порцию. Вес мяса, картофеля и овощей указан до приготовления, без несъедобных частей; рис, мука и макароны — в сухом виде. 50 г яйца без скорлупы — примерно одно среднее яйцо. Соль и специи — по вкусу. Время ориентировочное, включает подготовку и разогрев духовки. Работа руками — около 12 мин. Можно сделать заготовки. На 3 порции умножить каждый ингредиент на 3; для большой партии может понадобиться больше времени, форму или сковороду не переполнять. Запечь целиком несколько порций в широкой форме, сохраняя слой до 4 см. Разделить после охлаждения. Перед едой прогреть порцию под крышкой с ложкой воды до горячей середины. Готовую основу разделить по небольшим контейнерам и убрать в холодильник (0–5 °C) в течение 1–2 часов. Использовать за 48 часов, лишние порции заморозить. Разогревать только нужную порцию один раз, до горячей середины. Свежие овощи и соус хранить отдельно. "},"d8":{"key":"d8","title":"Тёплый салат с грибами и ветчиной","meal":"dinner","minutes":20,"quick":false,"catalogVersion":2,"ingredients":[{"productKey":"mushrooms","quantity":180},{"productKey":"ham","quantity":100},{"productKey":"cucumber","quantity":150},{"productKey":"cheese","quantity":20},{"productKey":"yogurt","quantity":60},{"productKey":"bread","quantity":40},{"productKey":"oil","quantity":5}],"instructions":"Грибы нарезать и готовить на 5 г масла 7–10 минут, пока испарится жидкость. Добавить нарезанную ветчину и прогреть 2 минуты. Снять с огня, дать немного остыть. Соединить с огурцом, сыром и йогуртом, подать тёплым с хлебом.","catalogRevision":3,"batchRecommended":false,"notes":"Вес мяса, картофеля и овощей указан до приготовления и без несъедобных частей; крупы, хлопья и макароны — сухие. Яйцо в составе: 50 г без скорлупы ≈ 1 среднее яйцо. Соль, специи и вода — по вкусу. Время ориентировочное, для приготовления с нуля, включая подготовку и разогрев духовки. 5 г растительного масла — примерно 1 чайная ложка. Используй антипригарную сковороду; дополнительное масло нужно учитывать в составе."},"d9":{"key":"d9","title":"Паста с томатами и сыром","meal":"dinner","minutes":25,"quick":false,"catalogVersion":2,"ingredients":[{"productKey":"pasta","quantity":60},{"productKey":"tomato","quantity":180},{"productKey":"cheese","quantity":40},{"productKey":"yogurt","quantity":60},{"productKey":"garlic","quantity":3}],"instructions":"Макароны отварить по упаковке, сохранить немного воды. Помидоры нарезать, чеснок измельчить. Прогреть их на антипригарной сковороде с 2–3 ложками воды 5–7 минут. Добавить макароны и сыр, перемешать до расплавления. Снять с огня, дать перестать кипеть и вмешать йогурт.","catalogRevision":3,"batchRecommended":false,"notes":"Вес мяса, картофеля и овощей указан до приготовления и без несъедобных частей; крупы, хлопья и макароны — сухие. Яйцо в составе: 50 г без скорлупы ≈ 1 среднее яйцо. Соль, специи и вода — по вкусу. Время ориентировочное, для приготовления с нуля, включая подготовку и разогрев духовки."}};
test('favorite dishes use requested combinations with complete prep and recomputed nutrition',()=>{
 const data=createNutrition();ensureNutritionStarters(data);
 const favorites=new Set(['starter-product-ham','starter-product-cheese','starter-product-mushrooms','starter-product-potato','starter-product-egg']);
 const changed=data.recipes.filter(r=>r.catalogRevision===5);assert.equal(changed.length,6);
 for(const r of changed){
  assert.ok(r.ingredients.filter(i=>favorites.has(i.productId)).length>=2,r.title);
  assert.match(r.notes,/Работа руками/);assert.match(r.notes,/Перед едой/);assert.ok(r.batchRecommended);
  assert.ok(nutritionRecipeTotals(data,r).kcal>0);assert.equal(r.quick,false);
 }
 assert.equal(data.recipes.length,70);assert.ok(validateNutrition(data));
});
test('favorite upgrade preserves saved menu links, product prices and unchanged personal recipe titles',()=>{
 const data=createNutrition();ensureNutritionStarters(data);
 const current=new Map(data.recipes.map(r=>[r.libraryKey,structuredClone(r)]));
 for(const [key,old] of Object.entries(FAVORITE_CATALOG_OLD)){
  const {key:templateKey,catalogVersion,...fields}=structuredClone(old);
  Object.assign(data.recipes.find(r=>r.libraryKey===key),fields,{ingredients:old.ingredients.map(i=>({productId:'starter-product-'+i.productKey,quantity:i.quantity}))});
 }
 const custom=data.recipes.find(r=>r.libraryKey==='d3');custom.ingredients[0].quantity=333;
 const ownNotes=data.recipes.find(r=>r.libraryKey==='b9');ownNotes.notes+=' Моя заметка.';
 const personal=[structuredClone(custom),structuredClone(ownNotes)];
 const oldTotals=nutritionRecipeTotals(data,data.recipes.find(r=>r.libraryKey==='d9'));
 data.weeks['2026-12-07']=createNutritionWeek();data.weeks['2026-12-07'].days[0].lunch={recipeId:current.get('l10').id,servings:2};data.products[0].price.byn=7;
 const keep={weeks:structuredClone(data.weeks),products:structuredClone(data.products),profile:structuredClone(data.profile)};
 assert.equal(ensureNutritionStarters(data),true);
 for(const key of ['b6','l10','d8','d9'])assert.deepEqual(data.recipes.find(r=>r.libraryKey===key),current.get(key));
 assert.deepEqual(custom,personal[0]);assert.deepEqual(ownNotes,personal[1]);
 assert.deepEqual(data.weeks,keep.weeks);assert.deepEqual(data.products,keep.products);assert.deepEqual(data.profile,keep.profile);
 assert.notEqual(nutritionRecipeTotals(data,data.recipes.find(r=>r.libraryKey==='d9')).kcal,oldTotals.kcal);
 assert.equal(ensureNutritionStarters(data),false);assert.ok(validateNutrition(data));
});
