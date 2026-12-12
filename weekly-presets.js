import {createNutritionWeek,nutritionWeekKey,nutritionRecipeAllowed,nutritionRecipePreference,nutritionActiveMinutes,nutritionRecipeTotals,nutritionDayTotals,nutritionPlanMeals,nutritionShopping} from './nutrition.js';

export const NUTRITION_WEEK_PRESETS=Object.freeze([
 {id:'simple',title:'Просто и вкусно',emoji:'🍝',description:'Лаваш, оладьи и простые домашние блюда',minutes:20,recipes:{breakfast:['b1','b2','b6','b8','b10','b12','b15'],lunch:['l1','l3','l6','l7','l9','l10','l14'],dinner:['d1','d3','d4','d9','d10','d11','d14']}},
 {id:'favorites',title:'Ветчина, сыр и грибы',emoji:'🧀',description:'Омлеты, сырные соусы и любимые сочетания',minutes:25,recipes:{breakfast:['b1','b3','b7','b9','b10','b11','b14','b15'],lunch:['l3','l6','l7','l10','l11','l14','l15'],dinner:['d2','d3','d6','d8','d9','d10','d16']}},
 {id:'batch',title:'Готовим на пару дней',emoji:'🥘',description:'Тефтели, запеканки и блюда на несколько порций',minutes:25,recipes:{breakfast:['b2','b6','b8','b11','b14','b15'],lunch:['l1','l2','l4','l5','l6','l11','l15'],dinner:['d2','d4','d5','d11','d13','d15','d16']}},
 {id:'oven',title:'Духовка и вкусные соусы',emoji:'🫕',description:'Курица в соусе, картофель и ленивые запеканки',minutes:25,recipes:{breakfast:['b2','b8','b11','b12','b14','b15'],lunch:['l1','l5','l10','l11','l14','l15'],dinner:['d2','d3','d4','d8','d11','d13','d15','d16']}},
 {id:'chicken',title:'Курица и любимые гарниры',emoji:'🍗',description:'Терияки, домашняя шаурма и сырные соусы',minutes:40,recipes:{breakfast:['b1','b2','b4','b6','b8','b10','b12','b14'],lunch:['l1','l3','l6','l13','l14'],dinner:['d1','d4','d6','d11','d13','d15']}},
 {id:'comfort',title:'Паста и домашняя классика',emoji:'🍲',description:'Лазанья, паста, мясные соусы и сытные завтраки',minutes:40,recipes:{breakfast:['b1','b2','b5','b8','b9','b11','b14','b15'],lunch:['l2','l3','l4','l8','l11','l13','l16'],dinner:['d1','d2','d5','d9','d12','d14','d16']}}
]);
const WEEK_MEALS=['breakfast','lunch','dinner'];
const WEEK_MACROS=['kcal','protein','fat','carbs'];
const presetRound=n=>Math.round((n+Number.EPSILON)*100)/100;
// Indicative BYN per kilogram or litre. Actual package prices take priority.
const planningRates={egg:7.2,chicken:15,beef:35.3,mince:13,ham:21,cheese:24,milk:2.45,cottage:12,yogurt:10,lavash:10,bread:6,rice:3.63,pasta:5,noodles:6,flour:2,sugar:3,oil:6,soy:19,passata:9,mushrooms:16.76,cucumber:7,tomato:9,cabbage:2,carrot:2,onion:2,potato:1.28,apple:4,berries:18,garlic:13,ginger:22,coffee:65,broccoli:13,banana:6,peanut:25,cocoa:48,chickpeas:12,tea:48,pear:7,cinnamon:65,starch:10};
export function presetShopping(data,week){
 const products=data.products.map(product=>{
  const offer=product.marketOffers?.[data.grocery?.store||'edostavka'];
  if(offer)return {...product,price:offer};
  if(product.price?.byn!=null)return product;
  const rate=planningRates[product.id.replace('starter-product-','')];
  if(!rate||!product.price?.quantity)return product;
  return {...product,price:{...product.price,byn:presetRound(rate*product.price.quantity/1000)}};
 });
 return nutritionShopping({...data,products},week);
}
export function nutritionPresetTargets(data){
 const goals=data.profile.targets;
 return goals.kcal||goals.protein||goals.fat||goals.carbs ? {...goals,kcal:goals.kcal||1620} : {kcal:1620,protein:124,fat:62,carbs:140};
}
function presetFits(totals,targets){
 return WEEK_MACROS.every(k=>Number.isFinite(totals[k]))&&Math.abs(presetRound(totals.kcal-targets.kcal))<=100&&(!(targets.protein>0)||totals.protein>=targets.protein)&&['fat','carbs'].every(k=>targets[k]==null||Math.abs(totals[k]-targets[k])<=Math.max(.1,targets[k]*.1)+1e-8);
}
function presetRecipeInfo(data,week,recipe,preset){
 if(recipe.draft&&!recipe.libraryKey||!nutritionRecipeAllowed(data,recipe)||nutritionRecipePreference(data,recipe)==='complex')return null;
 if(recipe.ingredients.some(i=>(week.planning?.avoidedProducts||[]).includes(i.productId)))return null;
 const totals=nutritionRecipeTotals(data,recipe),active=nutritionActiveMinutes(recipe);
 if(!WEEK_MACROS.every(k=>Number.isFinite(totals[k]))||!(totals.kcal>0)||active==null||active>preset.minutes)return null;
 const names=recipe.ingredients.map(i=>data.products.find(p=>p.id===i.productId)?.name||'').join(' ').toLocaleLowerCase('ru');
 if(/апельсин|мандарин|овсян/.test(names)||(/перец сладкий|сладкий перец|болгарский перец/.test(names)&&!/фарширован/i.test(recipe.title)))return null;
 if(/творог/.test(names)&&!/тесто|начинк|сырник|олад|блин|маффин/i.test(recipe.title+' '+recipe.instructions))return null;
 const favorite=Number(/ветчин/.test(names))+Number(/\bсыр\b|сыр полутв/i.test(names))+Number(/шампин|гриб/i.test(names));
 const batch=!!(recipe.batchRecommended||recipe.prepBaseId||/запек|в духовке/i.test(recipe.instructions));
 const liked=nutritionRecipePreference(data,recipe)==='liked';
 const rank=active*.18-(liked?4:0)-(preset.id==='favorites'?favorite*5:0)-(preset.id==='batch'&&batch?6:0);
 return {recipe,totals,rank,favorite,batch};
}
// Compute balanced day combinations once, then vary them across seven days.
// No generated recipes, inventory consumption, or profile edits happen here.
export function nutritionBuildWeekPreset(data,weekKey,presetId){
 if(typeof weekKey!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(weekKey)||Number.isNaN(Date.parse(weekKey))||nutritionWeekKey(weekKey)!==weekKey)return {ok:false,error:'Неделя не найдена'};
 const preset=NUTRITION_WEEK_PRESETS.find(p=>p.id===presetId);
 if(!preset)return {ok:false,error:'Меню не найдено'};
 const original=data.weeks[weekKey]||createNutritionWeek(),targets=nutritionPresetTargets(data);
 const coffee=data.recipes.find(r=>r.libraryKey==='coffee'&&nutritionRecipeAllowed(data,r)&&!r.ingredients.some(i=>original.planning?.avoidedProducts?.includes(i.productId)));
 const extras=coffee?[{recipeId:coffee.id,servings:3}]:[];
 const drinks=coffee?nutritionRecipeTotals(data,coffee,3):{kcal:0,protein:0,fat:0,carbs:0};
 const pools=WEEK_MEALS.map(meal=>data.recipes.filter(r=>r.meal===meal&&preset.recipes[meal].includes(r.libraryKey)).map(r=>presetRecipeInfo(data,original,r,preset)).filter(Boolean).sort((a,b)=>a.rank-b.rank||a.recipe.id.localeCompare(b.recipe.id)));
 if(pools.some(p=>!p.length))return {ok:false,error:'Для этого меню пока не хватает подходящих блюд в библиотеке.'};
 const options=[],multipliers=[.75,1,1.25,1.5];
 for(const breakfast of pools[0])for(const lunch of pools[1])for(const dinner of pools[2]){
  if(preset.id==='favorites'&&!(breakfast.favorite+lunch.favorite+dinner.favorite))continue;
  if(preset.id==='batch'&&!(lunch.batch||dinner.batch))continue;
  let best=null;
  for(const bs of multipliers)for(const ls of multipliers){
   const base=Object.fromEntries(WEEK_MACROS.map(k=>[k,drinks[k]+presetRound(breakfast.totals[k]*bs)+presetRound(lunch.totals[k]*ls)]));
   let lo=.5,hi=2;
   for(const k of WEEK_MACROS){
    let min,max;
    if(k==='kcal'){min=targets.kcal-100;max=targets.kcal+100;}
    else if(k==='protein'){if(!(targets.protein>0))continue;min=targets.protein;max=Infinity;}
    else{if(targets[k]==null)continue;const tolerance=Math.max(.1,targets[k]*.1);min=targets[k]-tolerance;max=targets[k]+tolerance;}
    if(dinner.totals[k]>0){lo=Math.max(lo,(min-base[k])/dinner.totals[k]);hi=Math.min(hi,(max-base[k])/dinner.totals[k]);}
    else if(base[k]<min||base[k]>max){hi=-1;break;}
   }
   if(lo>hi)continue;
   const portions=new Set([.5,.75,1,1.25,1.5,2]);
   const roundedLo=Math.ceil((lo-1e-8)*100)/100,roundedHi=Math.floor((hi+1e-8)*100)/100;
   if(roundedLo<=roundedHi){const ideal=Math.max(roundedLo,Math.min(roundedHi,(targets.kcal-base.kcal)/dinner.totals.kcal));portions.add(presetRound(ideal));}
   for(const ds of portions){
    if(ds<lo-1e-8||ds>hi+1e-8)continue;
    const totals=Object.fromEntries(WEEK_MACROS.map(k=>[k,presetRound(base[k]+presetRound(dinner.totals[k]*ds))]));
    if(!presetFits(totals,targets))continue;
    const awkwardPortion=Math.abs(ds*4-Math.round(ds*4))>1e-8?6:0;
    const score=Math.abs(totals.kcal-targets.kcal)/8+(targets.protein?Math.abs(totals.protein-targets.protein)*1.5:0)+(Math.abs(bs-1)+Math.abs(ls-1)+Math.abs(ds-1))*25+awkwardPortion+breakfast.rank+lunch.rank+dinner.rank;
    if(!best||score<best.score)best={score,totals,day:{breakfast:{recipeId:breakfast.recipe.id,servings:bs},lunch:{recipeId:lunch.recipe.id,servings:ls},dinner:{recipeId:dinner.recipe.id,servings:ds},extras}};
   }
  }
  if(best)options.push(best);
 }
 if(!options.length)return {ok:false,error:'Для этого меню не нашлась целая неделя в сохранённых целях КБЖУ. Можно посмотреть другой пресет.'};
 options.sort((a,b)=>a.score-b.score);
 const used=new Map(),days=[];
 for(let i=0;i<7;i++){
  const previous=days.at(-1),rank=option=>{
   let penalty=0;
   for(const meal of WEEK_MEALS){const id=option.day[meal].recipeId,count=used.get(id)||0;penalty+=count*(preset.id==='batch'?8:18)+Math.max(0,count-1)*25;if(previous?.[meal].recipeId===id){penalty+=preset.id==='batch'&&meal!=='breakfast'?-20:24;}}
   return option.score+penalty;
  };
  let best=options[0],bestScore=rank(best);for(const option of options){const score=rank(option);if(score<bestScore){best=option;bestScore=score;}}
  days.push(structuredClone(best.day));for(const meal of WEEK_MEALS){const id=best.day[meal].recipeId;used.set(id,(used.get(id)||0)+1);}
 }
 const candidateWeek={...structuredClone(original),days};
 if(days.some(day=>!presetFits(nutritionDayTotals(data,day),targets)))return {ok:false,error:'Не удалось точно проверить порции меню. Сохранённая неделя не изменена.'};
 // Reuse a balanced day when that saves a package and keeps the week within budget.
 const limit=data.profile.budget||200;
 let shopping=presetShopping(data,candidateWeek);
 while(shopping.total!=null&&shopping.total>limit){
  let swap=null;
  for(let i=0;i<days.length;i++)for(const alternate of days){
   if(days[i]===alternate||days.filter(d=>JSON.stringify(d)===JSON.stringify(alternate)).length>=3)continue;
   const candidateDays=days.slice();candidateDays[i]=alternate;
   const basket=presetShopping(data,{...candidateWeek,days:candidateDays});
   if(basket.total!=null&&basket.total<(swap?.basket.total??shopping.total))swap={i,alternate,basket};
  }
  if(!swap)break;
  days[swap.i]=structuredClone(swap.alternate);shopping=swap.basket;
 }
 const previousShopping=nutritionShopping(data,original);
 const bought=original.bought.filter(id=>(shopping.rows.find(r=>r.id===id)?.toBuy||0)<=(previousShopping.rows.find(r=>r.id===id)?.toBuy||0));
 return {ok:true,id:preset.id,title:preset.title,description:preset.description,emoji:preset.emoji,targets,days,totals:days.map(day=>nutritionDayTotals(data,day)),shopping,bought};
}

export function nutritionApplyWeekPreset(data,weekKey,presetId,{replace=false}={}){
 const preview=nutritionBuildWeekPreset(data,weekKey,presetId);if(!preview.ok)return preview;
 const requests=preview.days.flatMap((day,dayIndex)=>[...WEEK_MEALS.map(meal=>({dayIndex,meal,...day[meal]})),...day.extras.map(entry=>({dayIndex,meal:"extra",...entry}))]);
 const candidate=structuredClone(data);
 const before=candidate.weeks[weekKey];
 const occupied=before?.days.some(day=>WEEK_MEALS.some(meal=>day[meal])||day.extras.some(Boolean));
 if(occupied&&!replace)return {ok:false,error:'В этой неделе уже есть меню. Для замены нужно выбрать «Заменить меню недели».',conflicts:true};
 const result=nutritionPlanMeals(candidate,weekKey,requests,{replace,replaceWeekExtras:true});
 if(!result.ok)return result;
 const old=before?.planning;
 candidate.weeks[weekKey].planning={mode:'wishes',wishes:presetId==='favorites'?'Ветчина, сыр и грибы':'',startDay:0,days:7,activeMinutes:null,avoidedProducts:old?.avoidedProducts||[],presetId};
 // Only the chosen week changes; pantry and the shopping/preparation progress
 // are reconciled by nutritionPlanMeals against the complete previous menu.
 data.weeks[weekKey]=candidate.weeks[weekKey];
 data.activeMenuKey=weekKey;
 return {...result,preview};
}
