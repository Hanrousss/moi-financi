import { nutritionRecommendations, nutritionRecipeAllowed, nutritionActiveMinutes, nutritionDayStatus, nutritionPlanMeals } from './nutrition.js';

// Weekly wishes affect ranking. They never change the user's permanent tastes.
export function nutritionWishProducts(data,text=''){
 let normalized=String(text).toLocaleLowerCase('ru').replaceAll('ё','е');
 const excluded=[];normalized=normalized.replace(/(?:без|не хочу|не люблю)\s+([^,;.]+)/g,(_,phrase)=>{excluded.push(phrase);return '';});
 const words=normalized.match(/[а-яa-z]{3,}/g)||[];
 const stop=new Set(['блюда','блюд','блюдами','продукты','продуктами','хочу','хочется','очень','этой','неделе','неделю','поесть','есть','что','чего','нибудь','например','вот','мне','меня','может','чтобы','тоже','будет','было','пожалуйста']);
 const roots={сыр:'сыр',ветч:'ветчин',лосос:'лосос',яйц:'яйц',яйка:'яйц',гриб:'шампин',картош:'картоф',семг:'лосос',рыб:'лосос',паст:'макарон',яиц:'яйц',куриц:'курин'};
 const matches=[],unknown=[];
 for(const word of words){if(stop.has(word))continue;const root=Object.entries(roots).find(([key])=>word.startsWith(key))?.[1]||word.slice(0,Math.max(3,Math.min(4,word.length)));
  const products=data.products.filter(p=>{const name=p.name.toLocaleLowerCase('ru').replaceAll('ё','е');return root==='сыр'?(name.match(/[а-яa-z]+/g)||[]).includes('сыр'):name.includes(root);});
  if(products.length)matches.push(...products);else unknown.push(word);
 }
 const avoided=excluded.flatMap(phrase=>nutritionWishProducts(data,phrase).products);
 return {products:[...new Map(matches.map(p=>[p.id,p])).values()],unknown:[...new Set(unknown)],avoided:[...new Map(avoided.map(p=>[p.id,p])).values()]};
}
export function nutritionPlanningOptions(data,week,dayIndex,meal,extraIndex=null,{avoidProductId='',strict=true}={}){
 const settings=week.planning||{},avoided=new Set([...(settings.avoidedProducts||[]),...nutritionWishProducts(data,settings.wishes).avoided.map(p=>p.id),avoidProductId].filter(Boolean));
 const allowed=r=>!r.ingredients.some(i=>avoided.has(i.productId))&&(settings.activeMinutes==null||nutritionActiveMinutes(r)!=null&&nutritionActiveMinutes(r)<=settings.activeMinutes);
 const planningWeek=structuredClone(week),fixed={};
 for(const key of ['breakfast','lunch','dinner'])if(key!==meal&&week.days[dayIndex][key]){fixed[key]=week.days[dayIndex][key].recipeId;planningWeek.days[dayIndex][key]=null;}
 const completionFilter=r=>fixed[r.meal]?r.id===fixed[r.meal]:allowed(r);
 const desired=new Set(nutritionWishProducts(data,settings.wishes).products.map(p=>p.id));
 const ready=data.profile.targets.kcal>0&&data.profile.targets.protein>0;
 return nutritionRecommendations(data,planningWeek,dayIndex,meal,extraIndex,{recipeFilter:allowed,completionFilter}).filter(r=>!strict||!ready||r.macroFit).map(r=>{
  const wishes=r.recipe.ingredients.filter(i=>desired.has(i.productId)).map(i=>data.products.find(p=>p.id===i.productId).name);
  const priority=settings.mode==='pantry'?r.stock.pantry.length+Number(r.stock.prepared.ready||r.stock.prepared.base)*3:wishes.length;
  return {...r,planningPriority:priority,reasons:[...r.reasons,...(wishes.length?['По пожеланиям: '+wishes.join(', ')]:[])],recommended:r.recommended||wishes.length>0};
 }).sort((a,b)=>b.planningPriority-a.planningPriority||Number(b.recommended)-Number(a.recommended)||a.score-b.score);
}
export function nutritionApplyBalancedChoice(data,weekKey,{dayIndex,meal,extraIndex=null,recipeId,servings,newRecipes=[],avoidProductId=''}={}){
 const week=data.weeks[weekKey];if(!week)return {ok:false,error:'Неделя не найдена'};
 const candidate={...data,recipes:[...data.recipes,...newRecipes],weeks:{...data.weeks,[weekKey]:structuredClone(week)}};
 const options=nutritionPlanningOptions(candidate,candidate.weeks[weekKey],dayIndex,meal,extraIndex,{avoidProductId});
 const option=options.find(r=>r.recipe.id===recipeId);if(!option)return {ok:false,error:'Для этого блюда пока не найден день в заданных КБЖУ. Можно выбрать другой вариант или уточнить цели.'};
 const portion=servings??option.servings;
 const requests=[{dayIndex,meal,extraIndex,recipeId,servings:portion},...(data.profile.targets.kcal>0&&data.profile.targets.protein>0?option.completion.map(r=>({...r,dayIndex})):[])];
 const result=nutritionPlanMeals(candidate,weekKey,requests,{replace:true});if(!result.ok)return result;
 const targets=data.profile.targets;
 if(targets.kcal>0&&targets.protein>0&&!nutritionDayStatus(candidate,candidate.weeks[weekKey].days[dayIndex]).fits)return {ok:false,error:'Эта порция выводит день за заданные КБЖУ. Подойдёт '+option.servings+' порции или другое блюдо.'};
 const final=nutritionPlanMeals(data,weekKey,requests,{replace:true,newRecipes});return {...final,completion:option.completion};
}
export function nutritionIngredientUses(week,productId,recipes){
 const byId=new Map(recipes.map(r=>[r.id,r])),uses=[];
 week.days.forEach((day,dayIndex)=>{for(const [meal,entry,extraIndex] of [...['breakfast','lunch','dinner'].map(meal=>[meal,day[meal],null]),...day.extras.map((entry,i)=>['extra',entry,i])]){
  const recipe=byId.get(entry?.recipeId);const ingredientIndex=recipe?.ingredients.findIndex(i=>i.productId===productId)??-1;
  if(ingredientIndex>=0)uses.push({dayIndex,meal,extraIndex,recipe,entry,ingredientIndex});
 }});return uses;
}
// Alternatives are candidates for the same culinary role; preparation is reviewed before saving.
export function nutritionIngredientAlternatives(data,recipe,ingredientIndex){
 const source=data.products.find(p=>p.id===recipe.ingredients[ingredientIndex]?.productId);if(!source)return [];
 const groups=[/рис|макарон|лапша/i,/курин.*филе|говядин|фарш птиц/i,/огурц|помидор/i,/молоко|йогурт/i,/капуста белокочан|брокколи/i];
 const group=groups.find(g=>g.test(source.name));if(!group)return [];
 return data.products.filter(p=>p.id!==source.id&&p.unit===source.unit&&group.test(p.name)).filter(p=>nutritionRecipeAllowed(data,{...recipe,ingredients:recipe.ingredients.map((i,n)=>n===ingredientIndex?{...i,productId:p.id}:i)}));
}
export function ensureNutritionPlanningRecipes(data){
 if(!data.products.length||data.planningCatalogVersion===1)return;
 const productId='planner-salmon';
 if(!data.products.some(p=>p.id===productId))data.products.push({id:productId,name:'Лосось, сырое филе',unit:'g',nutrition:{kcal:208,protein:20.42,fat:13.42,carbs:0},price:null,note:'Справочные значения USDA для атлантического выращенного лосося. Уточнить по упаковке: https://www.purdue.edu/hhs/nutr/fish4health/HealthBenefits/salmon(Atlantic).pdf'});
 const byName=term=>data.products.find(p=>p.name===term)?.id;
 data.planningCatalogVersion=1;
 for(const [meal,carb,amount,title] of [['lunch','Рис',50,'Лосось с рисом и брокколи'],['dinner','Картофель',220,'Лосось с картофелем и брокколи']]){
  const id='planner-salmon-'+meal;if(data.recipes.some(r=>r.id===id))continue;
  const ingredients=[[productId,150],[byName(carb),amount],[byName('Брокколи замороженная'),150],[byName('Йогурт натуральный 2%'),60],[byName('Масло растительное'),5]];if(ingredients.some(([id])=>!id))continue;
  data.recipes.push({id,title,meal,portions:1,ingredients:ingredients.map(([productId,quantity])=>({productId,quantity})),minutes:meal==='lunch'?35:50,activeMinutes:15,draft:false,instructions:(meal==='lunch'?'Рис отварить отдельно по инструкции на упаковке. ':'Картофель нарезать дольками, перемешать с маслом и запекать при 200 °C 20 минут. ')+(meal==='lunch'?'Лосось и брокколи разложить в форме, смазать маслом и запекать при 200 °C примерно 15–20 минут до готовности рыбы. ':'К картофелю добавить лосось и брокколи, запекать ещё 15–20 минут до готовности. ')+'Йогурт посолить по вкусу и подать холодным соусом к готовому блюду.',notes:'Одна порция. Время зависит от толщины филе. Соль и перец по вкусу.'});
 }
}
