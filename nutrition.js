import { validateReceiptHistory } from './receipts.js';
import { validateGrocerySettings, validateGroceryProduct, validateGroceryCatalogStatus } from './groceries.js';
// Nutrition planning is deliberately separate from financial envelopes.
const NUTRIENTS=['kcal','protein','fat','carbs'];
export const NUTRITION_MEALS={breakfast:'Завтрак',lunch:'Обед',dinner:'Ужин',snack:'Перекус',drink:'Напитки'};
export function createNutrition(){return {version:1,profile:{targets:{kcal:null,protein:null,fat:null,carbs:null},budget:null,people:1,allergies:'',preferences:'',shop:'',prepMinutes:null},products:[],recipes:[],weeks:{},recipePreferences:{}};}
export function nutritionWeekKey(date=new Date()){
 const d=typeof date==='string'?new Date(date+'T12:00:00'):new Date(date);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
export function nutritionDate(key,offset=0){const d=new Date(key+'T12:00:00');d.setDate(d.getDate()+offset);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function createNutritionWeek(){return {days:Array.from({length:7},()=>({breakfast:null,lunch:null,dinner:null,extras:[]})),pantry:{},bought:[],prepared:[],preparedBases:[]};}
export function nutritionEntries(week){return week.days.flatMap(day=>[day.breakfast,day.lunch,day.dinner,...day.extras].filter(Boolean));}
function nutritionRound(value){return Math.round((value+Number.EPSILON)*100)/100;}
export function nutritionRecipeTotals(data,recipe,servings=1){
 const totals={kcal:0,protein:0,fat:0,carbs:0,cost:0};
 for(const ingredient of recipe.ingredients){
  const product=data.products.find(p=>p.id===ingredient.productId),quantity=ingredient.quantity*servings/recipe.portions;
  for(const key of NUTRIENTS){const value=product?.nutrition?.[key];if(value==null)totals[key]=null;else if(totals[key]!=null)totals[key]+=quantity/100*value;}
  if(!product?.price||product.price.byn==null)totals.cost=null;
  else if(totals.cost!=null)totals.cost+=quantity/product.price.quantity*product.price.byn;
 }
 // An empty ingredient list does not imply a calorie-free meal.
 if(!recipe.ingredients.length)for(const key of Object.keys(totals))totals[key]=null;
 return Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,v==null?null:nutritionRound(v)]));
}
export function nutritionDayTotals(data,day){
 const entries=[day.breakfast,day.lunch,day.dinner,...day.extras].filter(Boolean),total={kcal:0,protein:0,fat:0,carbs:0,cost:0};
 for(const entry of entries){const recipe=data.recipes.find(r=>r.id===entry.recipeId);const part=recipe?nutritionRecipeTotals(data,recipe,entry.servings):null;for(const k of Object.keys(total)){if(!part||part[k]==null)total[k]=null;else if(total[k]!=null)total[k]+=part[k];}}
 return Object.fromEntries(Object.entries(total).map(([k,v])=>[k,v==null?null:nutritionRound(v)]));
}
export function nutritionBatches(data,week){
 const grouped=new Map();for(const entry of nutritionEntries(week))grouped.set(entry.recipeId,(grouped.get(entry.recipeId)||0)+entry.servings);
 return [...grouped].map(([id,servings])=>({recipe:data.recipes.find(r=>r.id===id),servings})).filter(b=>b.recipe);
}
export function nutritionShopping(data,week){
 const needed=new Map();
 for(const {recipe,servings} of nutritionBatches(data,week))for(const ingredient of recipe.ingredients)needed.set(ingredient.productId,(needed.get(ingredient.productId)||0)+ingredient.quantity/recipe.portions*servings);
 const rows=[...needed].map(([id,quantity])=>{
  const product=data.products.find(p=>p.id===id);if(!product)return {id,missing:true,quantity:nutritionRound(quantity),cost:null};
  const have=Math.max(0,Number(week.pantry[id])||0),toBuy=nutritionRound(Math.max(0,quantity-have)),pack=product.price?.quantity;
  // Round quantities first so floating point noise cannot add a whole pack.
  const step=product.price?.purchaseStep||pack;
  const packs=step?Math.ceil(nutritionRound(toBuy)/step):null;
  return {id,product,quantity:nutritionRound(quantity),have,toBuy,packs,purchased:step?nutritionRound(packs*step):toBuy,packaged:step===pack,cost:toBuy===0?0:packs!=null&&product.price.byn!=null?nutritionRound(packs*step/pack*product.price.byn):null};
 });
 return {rows,total:rows.some(r=>r.cost==null)?null:nutritionRound(rows.reduce((n,r)=>n+r.cost,0))};
}
export function validateNutrition(value){
 const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x),text=x=>typeof x==='string'&&x.length<=20000;
 const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e9,positive=x=>finite(x)&&x>0,nullable=x=>x===null||finite(x);
 const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x)&&!['__proto__','prototype','constructor'].includes(x);
 const unique=rows=>Array.isArray(rows)&&rows.length<=2000&&rows.every(x=>object(x)&&id(x.id))&&new Set(rows.map(x=>x.id)).size===rows.length;
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&nutritionDate(x)===x;
 if(!object(value)||value.version!==1||!object(value.profile)||!unique(value.products)||!unique(value.recipes)||!object(value.weeks))return false;
 if(value.activeMenuKey!=null&&(typeof value.activeMenuKey!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.activeMenuKey)||Number.isNaN(Date.parse(value.activeMenuKey))||nutritionWeekKey(value.activeMenuKey)!==value.activeMenuKey||!Object.hasOwn(value.weeks,value.activeMenuKey)))return false;
 if(value.receiptImports!=null&&!validateReceiptHistory(value.receiptImports))return false;
 if(value.groceryCatalogStatus!=null&&!validateGroceryCatalogStatus(value.groceryCatalogStatus))return false;
 if(Object.values(value.weeks).some(w=>w&&w.planning!=null&&(!object(w.planning)||!['wishes','pantry'].includes(w.planning.mode)||!text(w.planning.wishes)||w.planning.wishes.length>500||!Number.isInteger(w.planning.startDay)||w.planning.startDay<0||w.planning.startDay>6||!Number.isInteger(w.planning.days)||w.planning.days<1||w.planning.startDay+w.planning.days>7||!nullable(w.planning.activeMinutes)||!Array.isArray(w.planning.avoidedProducts)||w.planning.avoidedProducts.some(id=>!value.products.some(p=>p.id===id)))))return false;
 if(value.grocery!=null&&!validateGrocerySettings(value.grocery)||!value.products.every(validateGroceryProduct))return false;
 const p=value.profile;if(!object(p.targets)||!NUTRIENTS.every(k=>nullable(p.targets[k]))||!nullable(p.budget)||!positive(p.people)||!nullable(p.prepMinutes)||!['allergies','preferences','shop'].every(k=>text(p[k])))return false;
 if(!value.products.every(p=>text(p.name)&&['g','ml'].includes(p.unit)&&object(p.nutrition)&&NUTRIENTS.every(k=>nullable(p.nutrition[k]))&&(p.price===null||object(p.price)&&positive(p.price.quantity)&&(p.price.purchaseStep==null||positive(p.price.purchaseStep))&&nullable(p.price.byn)&&['estimate','reference','confirmed'].includes(p.price.status)&&text(p.price.date)&&text(p.price.source))&&(p.note==null||text(p.note))))return false;
 const productIds=new Set(value.products.map(p=>p.id)),recipeIds=new Set(value.recipes.map(r=>r.id));
 if(!value.recipes.every(r=>text(r.title)&&Object.hasOwn(NUTRITION_MEALS,r.meal)&&positive(r.portions)&&Array.isArray(r.ingredients)&&r.ingredients.length<=200&&r.ingredients.every(i=>object(i)&&productIds.has(i.productId)&&positive(i.quantity))&&text(r.instructions)&&text(r.notes)&&nullable(r.minutes)&&typeof r.draft==='boolean'))return false;
 if(value.recipePreferences!=null&&(!object(value.recipePreferences)||Object.keys(value.recipePreferences).length>2000||!Object.entries(value.recipePreferences).every(([key,v])=>id(key)&&['liked','complex','hidden'].includes(v))))return false;
 if(value.recipes.some(r=>r.activeMinutes!=null&&!finite(r.activeMinutes)||r.prepBaseId!=null&&!NUTRITION_PREP_BASES.some(b=>b.id===r.prepBaseId)||r.sourceRecipeId!=null&&!id(r.sourceRecipeId)))return false;
 const entry=x=>x===null||object(x)&&recipeIds.has(x.recipeId)&&positive(x.servings);
 if(Object.keys(value.weeks).length>1000)return false;
 return Object.entries(value.weeks).every(([key,w])=>date(key)&&nutritionWeekKey(key)===key&&object(w)&&Array.isArray(w.days)&&w.days.length===7&&w.days.every(d=>object(d)&&['breakfast','lunch','dinner'].every(k=>entry(d[k]))&&Array.isArray(d.extras)&&d.extras.length<=30&&d.extras.every(x=>x!==null&&entry(x)))&&object(w.pantry)&&Object.entries(w.pantry).every(([id,n])=>productIds.has(id)&&finite(n))&&Array.isArray(w.bought)&&w.bought.every(id=>productIds.has(id))&&(w.preparedBases==null||Array.isArray(w.preparedBases)&&w.preparedBases.every(id=>NUTRITION_PREP_BASES.some(b=>b.id===id)))&&Array.isArray(w.prepared)&&w.prepared.every(id=>recipeIds.has(id)));
}

export function nutritionDayStatus(data,day){
 const totals=nutritionDayTotals(data,day),targets=data.profile.targets;
 const complete=['breakfast','lunch','dinner'].every(key=>!!day[key]);
 const calorieDelta=totals.kcal==null||!(targets.kcal>0)?null:nutritionRound(totals.kcal-targets.kcal);
 const proteinMissing=totals.protein==null||!(targets.protein>0)?null:nutritionRound(Math.max(0,targets.protein-totals.protein));
 const known=NUTRIENTS.every(key=>totals[key]!=null);
 return {totals,complete,calorieDelta,proteinMissing,known,fits:complete&&known&&nutritionMacroFit(totals,targets)};
}
function nutritionReplaceMeal(day,meal,extraIndex,entry){
 const copy={...day,extras:[...day.extras]};
 if(meal==='extra'){if(extraIndex==null)copy.extras.push(entry);else copy.extras[extraIndex]=entry;}else copy[meal]=entry;
 return copy;
}
// Simulate opened packs chronologically. Future meals cannot create leftovers
// in the past, and an earlier leftover is consumed before opening another pack.
export function nutritionRecentLeftovers(data,week,dayIndex,meal='breakfast',extraIndex=null){
 const products=new Map(data.products.map(p=>[p.id,p])),recipes=new Map(data.recipes.map(r=>[r.id,r]));
 const lots=new Map(Object.entries(week.pantry).map(([id,amount])=>[id,[{amount,opened:null}]]));
 const consume=(entry,day)=>{
  const recipe=recipes.get(entry?.recipeId);if(!recipe)return;
  for(const i of recipe.ingredients){
   let need=nutritionRound(i.quantity/recipe.portions*entry.servings);const stock=lots.get(i.productId)||[];
   for(const lot of stock){const used=Math.min(need,lot.amount);lot.amount=nutritionRound(lot.amount-used);need=nutritionRound(need-used);if(need<=0)break;}
   if(need>0){const product=products.get(i.productId),step=product?.price?.purchaseStep||product?.price?.quantity;
    if(step>0){const purchased=Math.ceil(need/step)*step;stock.push({amount:nutritionRound(purchased-need),opened:day});}}
   lots.set(i.productId,stock);
  }
 };
 for(let d=0;d<=dayIndex;d++){
  const day=week.days[d];for(const key of ['breakfast','lunch','dinner']){
   if(d===dayIndex&&key===meal)return recent();consume(day[key],d);
  }
  for(let j=0;j<day.extras.length;j++){if(d===dayIndex&&meal==='extra'&&j===extraIndex)return recent();consume(day.extras[j],d);}
 }
 return recent();
 function recent(){
  return [...lots].flatMap(([id,stock])=>stock.filter(l=>l.amount>0&&l.opened!=null&&dayIndex-l.opened>=1&&dayIndex-l.opened<=2).map(l=>({productId:id,quantity:l.amount,day:l.opened,product:products.get(id)})));
 }
}
function nutritionGoalScore(totals,targets){
 if(NUTRIENTS.some(key=>totals[key]==null))return 1e6;
 let score=0;
 if(targets.kcal>0)score+=Math.abs(totals.kcal-targets.kcal)/100;
 if(targets.protein>0)score+=Math.max(0,targets.protein-totals.protein)*10+Math.abs(totals.protein-targets.protein)/targets.protein;
 for(const key of ['fat','carbs'])if(targets[key]>0)score+=Math.abs(totals[key]-targets[key])/targets[key]*2;
 return score;
}
// A recommendation label means all configured macro targets fit, not just calories.
export function nutritionMacroFit(totals,targets){
 if(!(targets.kcal>0)||!(targets.protein>0)||!NUTRIENTS.every(k=>Number.isFinite(totals[k])))return false;
 return Math.abs(nutritionRound(totals.kcal-targets.kcal))<=100&&totals.protein>=targets.protein&&['fat','carbs'].every(k=>targets[k]==null||Math.abs(totals[k]-targets[k])<=Math.max(.1,targets[k]*.1)+1e-8);
}
function nutritionReadyAfter(data,week,recipe,dayIndex,meal,extraIndex){
 const slots=[];for(let d=dayIndex;d<7;d++){
  const day=week.days[d];for(const k of ['breakfast','lunch','dinner'])if(d>dayIndex||(meal!=='extra'&&['breakfast','lunch','dinner'].indexOf(k)>=['breakfast','lunch','dinner'].indexOf(meal)))slots.push(day[k]);
  day.extras.forEach((e,i)=>{if(d>dayIndex||meal!=='extra'||extraIndex!=null&&i>=extraIndex)slots.push(e);});
 }
 const scheduled=slots.some(e=>e?.recipeId===recipe.id);
 return {ready:scheduled&&week.prepared.includes(recipe.id),base:scheduled&&recipe.prepBaseId&&(week.preparedBases||[]).includes(recipe.prepBaseId)};
}
function nutritionStockReasons(data,week,recipe,quantities,reuse,dayIndex,meal,extraIndex){
 const pantry=[...quantities].flatMap(([id,need])=>{const product=data.products.find(p=>p.id===id),used=Math.min(need,Number(week.pantry[id])||0);return used>=10&&!/масло|сахар|чеснок|имбирь|корица|кофе|чай|соевый/i.test(product?.name||'')?[{productId:id,product,used:nutritionRound(used)}]:[];});
 const leftovers=reuse.filter(l=>week.bought.includes(l.productId)&&l.used>=10),prepared=nutritionReadyAfter(data,week,recipe,dayIndex,meal,extraIndex);
 const reasons=[];if(prepared.ready)reasons.push('Блюдо уже приготовлено');else if(prepared.base)reasons.push('Есть готовая заготовка');
 if(pantry.length)reasons.push('Есть дома: '+pantry.slice(0,3).map(p=>p.product.name.toLocaleLowerCase('ru')).join(', '));
 if(leftovers.length)reasons.push('Использует остатки купленных продуктов');
 return {pantry,prepared,leftovers,reasons};
}

export function nutritionRecommendations(data,week,dayIndex,meal,extraIndex=null,{recipeFilter=()=>true,completionFilter=recipeFilter}={}){
 const day=week.days[dayIndex],targets=data.profile.targets,base=nutritionReplaceMeal(day,meal,extraIndex,null);
 if(meal==='extra')base.extras=base.extras.filter(Boolean);
 const leftovers=nutritionRecentLeftovers(data,week,dayIndex,meal,extraIndex),baseRecipeTotals=new Map(data.recipes.map(r=>[r.id,nutritionRecipeTotals(data,r)]));
 const options=data.recipes.filter(r=>recipeFilter(r)&&nutritionRecipeAllowed(data,r)&&(meal==='extra'?['snack','drink'].includes(r.meal):r.meal===meal));
 const empty=['breakfast','lunch','dinner'].filter(key=>key!==meal&&!base[key]);
 const multipliers=[.5,.75,1,1.25,1.5,2];
 const completionOptions=empty.map(key=>data.recipes.filter(r=>r.meal===key&&completionFilter(r)&&nutritionRecipeAllowed(data,r)&&NUTRIENTS.every(k=>baseRecipeTotals.get(r.id)[k]!=null)).flatMap(r=>multipliers.map(servings=>({recipeId:r.id,servings,meal:key}))));
 const completions=[];
 function combine(index,items){if(index===empty.length){completions.push(items);return;}for(const entry of completionOptions[index])combine(index+1,[...items,entry]);}
 if(empty.length<=2)combine(0,[]);if(!completions.length)completions.push([]);
 const baseTotal=nutritionDayTotals(data,base);
 return options.map(recipe=>{
  const unit=baseRecipeTotals.get(recipe.id);let best=null;
  for(const completion of completions){
   const other={...baseTotal};
   for(const item of completion){const t=baseRecipeTotals.get(item.recipeId);for(const k of Object.keys(other)){if(t[k]==null||other[k]==null)other[k]=null;else other[k]+=t[k]*item.servings;}}
   // Find a practical portion that meets both the calorie band and protein floor.
   let lower=.5,upper=2;
   if(targets.kcal>0&&unit.kcal>0&&other.kcal!=null){lower=Math.max(lower,(targets.kcal-100-other.kcal)/unit.kcal);upper=Math.min(upper,(targets.kcal+100-other.kcal)/unit.kcal);}
   if(targets.protein>0&&unit.protein>0&&other.protein!=null)lower=Math.max(lower,(targets.protein-other.protein)/unit.protein);
   const desired=targets.kcal>0&&unit.kcal>0&&other.kcal!=null?(targets.kcal-other.kcal)/unit.kcal:1;
   const portions=new Set([1,...multipliers]);
   if(lower<=upper){const floor=Math.ceil((lower-1e-8)*100)/100,ceiling=Math.floor((upper+1e-8)*100)/100;if(floor<=ceiling)portions.add(nutritionRound(Math.max(floor,Math.min(ceiling,desired))));}
   let idealLower=lower,idealUpper=upper;
   for(const key of ['fat','carbs'])if(targets[key]!=null&&other[key]!=null){const tolerance=Math.max(.1,targets[key]*.1);if(unit[key]>0){idealLower=Math.max(idealLower,(targets[key]-tolerance-other[key])/unit[key]);idealUpper=Math.min(idealUpper,(targets[key]+tolerance-other[key])/unit[key]);}else if(Math.abs(other[key]-targets[key])>tolerance)idealUpper=-1;}
   if(idealLower<=idealUpper){const lo=Math.ceil((idealLower-1e-8)*100)/100,hi=Math.floor((idealUpper+1e-8)*100)/100;if(lo<=hi)portions.add(nutritionRound(Math.max(lo,Math.min(hi,desired))));}
   for(const servings of portions){
    const totals={};for(const k of Object.keys(other))totals[k]=other[k]==null||unit[k]==null?null:nutritionRound(other[k]+unit[k]*servings);
    const complete=empty.length===completion.length;
    const feasible=complete&&NUTRIENTS.every(k=>totals[k]!=null)&&targets.kcal>0&&targets.protein>0&&Math.abs(nutritionRound(totals.kcal-targets.kcal))<=100&&totals.protein>=targets.protein;
    const macroFit=feasible&&nutritionMacroFit(totals,targets);
    const taste=nutritionRecipePreference(data,recipe);
    const score=nutritionGoalScore(totals,targets)+Math.abs(servings-1)*.15+(taste==='complex'?3:taste==='liked'?-1:0);
    if(!best||Number(macroFit)>Number(best.macroFit)||macroFit===best.macroFit&&(Number(feasible)>Number(best.feasible)||feasible===best.feasible&&score<best.score))best={servings,totals,completion,feasible,macroFit,score};
   }
  }
  const quantities=new Map();for(const i of recipe.ingredients)quantities.set(i.productId,(quantities.get(i.productId)||0)+i.quantity/recipe.portions*best.servings);
  const reuse=leftovers.filter(l=>quantities.has(l.productId)).map(l=>({...l,used:nutritionRound(Math.min(l.quantity,quantities.get(l.productId)))}));
  // Prioritise useful meal ingredients over tiny spice/dry-coffee leftovers.
  const reuseScore=reuse.reduce((n,l)=>n+(l.used>=10?Math.min(1,l.used/l.quantity)*( /фарш|мяс|куриц|говяд|индей|рыб|творог|сыр|гриб/i.test(l.product?.name||'')?3:1):0),0);
  const stock=nutritionStockReasons(data,week,recipe,quantities,reuse,dayIndex,meal,extraIndex);
  const reasons=[...(best.macroFit?[best.completion.length?'Подходит по КБЖУ с дополнением дня':'Подходит по КБЖУ']:[]),...stock.reasons];
  return {recipe,...best,reuse,reuseScore,stock,reasons,recommended:reasons.length>0};
 }).sort((a,b)=>Number(b.recommended)-Number(a.recommended)||Number(b.macroFit)-Number(a.macroFit)||Number(b.feasible)-Number(a.feasible)||Number(b.stock.prepared.ready||b.stock.prepared.base)-Number(a.stock.prepared.ready||a.stock.prepared.base)||(a.score-Math.min(1.5,a.reuseScore*.5))-(b.score-Math.min(1.5,b.reuseScore*.5))||a.recipe.title.localeCompare(b.recipe.title,'ru'));
}

export function nutritionActiveMinutes(recipe){
 if(Number.isFinite(recipe.activeMinutes)&&recipe.activeMinutes>=0)return recipe.activeMinutes;
 const match=(recipe.notes||'').match(/Работа руками\s*[—–-]\s*(?:около\s*)?(\d+(?:[.,]\d+)?)\s*мин/i);
 return match?Number(match[1].replace(',','.')):recipe.minutes??null;
}
export function nutritionRecipePreference(data,recipe){return data.recipePreferences?.[recipe.id]??data.recipePreferences?.[recipe.sourceRecipeId]??'';}
export function nutritionSetPreference(data,recipeId,value){
 if(!data.recipes.some(r=>r.id===recipeId)||!['','liked','complex','hidden'].includes(value))throw new Error('Неизвестное блюдо или предпочтение');
 data.recipePreferences??={};if(value)data.recipePreferences[recipeId]=value;else delete data.recipePreferences[recipeId];
}
const NUTRITION_PRODUCT_ALIASES={картошка:'картоф',картошки:'картоф',картофель:'картоф',грибы:'шампин',грибами:'шампин',грибов:'шампин',шампиньоны:'шампин',яйца:'яйц',яйцо:'яйц',яиц:'яйц',курица:'курин',курицу:'курин',ветчина:'ветчин',сыр:'сыр',рис:'рис',макароны:'макарон',паста:'макарон',творог:'творог',овсянка:'овсян',молоко:'молок'};
function nutritionSearchText(value){return String(value||'').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();}
function nutritionTerms(value){return String(value||'').split(/[,;\s]+/).map(nutritionSearchText).filter(v=>v.length>1&&!['есть','дома','меня','хочу','что','без','люблю','нет'].includes(v));}
function nutritionProductMatches(product,term){const normalized=nutritionSearchText(term),needle=NUTRITION_PRODUCT_ALIASES[normalized]||normalized;return nutritionSearchText(product?.name).includes(needle);}
export function nutritionRecipeAllowed(data,recipe){
 if(nutritionRecipePreference(data,recipe)==='hidden')return false;
 const exclusions=nutritionTerms(data.profile.allergies);
 return !recipe.ingredients.some(i=>exclusions.some(term=>nutritionProductMatches(data.products.find(p=>p.id===i.productId),term)));
}
export function nutritionFindRecipes(data,week,{products='',maxActiveMinutes=null,meal='',limit=3}={}){
 const terms=nutritionTerms(products),stock=new Set(Object.entries(week?.pantry||{}).filter(([,n])=>n>0).map(([id])=>id));
 return data.recipes.filter(r=>nutritionRecipeAllowed(data,r)&&(!meal||r.meal===meal)).flatMap(recipe=>{
  const active=nutritionActiveMinutes(recipe);
  if(maxActiveMinutes!=null&&(active==null||active>maxActiveMinutes))return [];
  const ingredients=recipe.ingredients.map(i=>({...i,product:data.products.find(p=>p.id===i.productId)}));
  const matches=ingredients.filter(i=>terms.length?terms.some(term=>nutritionProductMatches(i.product,term)):stock.has(i.productId));
  if(terms.length&&!matches.length)return [];
  const preference=nutritionRecipePreference(data,recipe),liked=preference==='liked'?3:preference==='complex'?-4:0;
  const favorites=nutritionTerms(data.profile.preferences),taste=ingredients.filter(i=>favorites.some(term=>nutritionProductMatches(i.product,term))).length;
  const score=matches.length*10+liked+taste*.5-(active??120)/100;
  return [{recipe,active,matches,other:ingredients.filter(i=>!matches.includes(i)),score}];
 }).sort((a,b)=>b.score-a.score||a.recipe.title.localeCompare(b.recipe.title,'ru')).slice(0,Math.max(1,Math.min(50,limit)));
}
// Plan all requested meals atomically. Occupied slots need an explicit replacement choice.
export function nutritionPlanMeals(data,weekKey,requests,{replace=false,newRecipes=[],replaceWeekExtras=false}={}){
 if(nutritionWeekKey(weekKey)!==weekKey||!Array.isArray(requests)||!requests.length||requests.length>7*(3+30))return {ok:false,error:'Проверь неделю и список блюд'};
 const recipes=[...data.recipes,...newRecipes],known=new Map(recipes.map(r=>[r.id,r]));
 if(new Set(recipes.map(r=>r.id)).size!==recipes.length)return {ok:false,error:'Такой вариант блюда уже существует'};
 const before=data.weeks[weekKey]||createNutritionWeek(),next=structuredClone(before),conflicts=[],slots=new Set();
 if(replaceWeekExtras&&!replace&&before.days.some(day=>day.extras.some(Boolean)))return {ok:false,conflicts:[{meal:'extra'}],error:'В неделе уже есть перекусы. Для замены всего меню нужно разрешить замену.'};
 if(replaceWeekExtras)next.days.forEach(day=>{day.extras=[];});
 for(const item of requests){
  const {dayIndex,meal,recipeId,servings,extraIndex=null}=item;
  if(!Number.isInteger(dayIndex)||dayIndex<0||dayIndex>6||!['breakfast','lunch','dinner','extra'].includes(meal)||!known.has(recipeId)||!Number.isFinite(servings)||servings<=0)return {ok:false,error:'Проверь день, блюдо и число порций'};
  const day=next.days[dayIndex],entry={recipeId,servings};
  if(meal==='extra'){
   if(extraIndex!=null){if(!Number.isInteger(extraIndex)||extraIndex<0||extraIndex>=day.extras.length)return {ok:false,error:'Дополнительное блюдо не найдено'};const slot=dayIndex+':extra:'+extraIndex;if(slots.has(slot))return {ok:false,error:'Выбрана одна и та же дополнительная позиция'};slots.add(slot);conflicts.push({dayIndex,meal,extraIndex});day.extras[extraIndex]=entry;}
   else{if(day.extras.length>=30)return {ok:false,error:'В этом дне уже 30 дополнительных позиций'};day.extras.push(entry);}
  }else{
   const slot=dayIndex+':'+meal;
   if(slots.has(slot))return {ok:false,error:'Для одного приёма пищи выбрано несколько блюд'};
   slots.add(slot);
   if(day[meal])conflicts.push({dayIndex,meal});
   day[meal]=entry;
  }
 }
 if(conflicts.length&&!replace)return {ok:false,conflicts,error:'В выбранное время уже запланирована еда. Разреши замену или выбери другой день.'};
 const candidate={...data,recipes,weeks:{...data.weeks,[weekKey]:next}};
 if(!validateNutrition(candidate))return {ok:false,error:'Не удалось сохранить план. Проверь состав блюд.'};
 const oldShopping=nutritionShopping(data,before),shopping=nutritionShopping(candidate,next);
 next.bought=next.bought.filter(id=>(shopping.rows.find(r=>r.id===id)?.toBuy||0)<=(oldShopping.rows.find(r=>r.id===id)?.toBuy||0));
 const oldBatches=nutritionBatches(data,before),batches=nutritionBatches(candidate,next);
 next.prepared=next.prepared.filter(id=>(batches.find(b=>b.recipe.id===id)?.servings||0)<=(oldBatches.find(b=>b.recipe.id===id)?.servings||0));
 const oldShared=nutritionSharedPrep(data,before),shared=nutritionSharedPrep(candidate,next);
 next.preparedBases=(next.preparedBases||[]).filter(id=>(shared.find(g=>g.base.id===id)?.quantity||0)<=(oldShared.find(g=>g.base.id===id)?.quantity||0));
 if(newRecipes.length)data.recipes.push(...newRecipes);
 data.weeks[weekKey]=next;return {ok:true,shopping,conflicts};
}
export function nutritionSubstituteRecipe(data,recipe,{ingredientIndex,productId,quantity,id,instructions=recipe.instructions,minutes=recipe.minutes}){
 const target=data.products.find(p=>p.id===productId);
 if(!recipe.ingredients[ingredientIndex]||!target||!Number.isFinite(quantity)||quantity<=0||typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||['__proto__','prototype','constructor'].includes(id)||data.recipes.some(r=>r.id===id))throw new Error('Проверь ингредиент и его количество');
 const original=data.products.find(p=>p.id===recipe.ingredients[ingredientIndex].productId);
 const ingredients=recipe.ingredients.map((i,index)=>index===ingredientIndex?{productId,quantity}:{...i});
 const combined=new Map();for(const i of ingredients)combined.set(i.productId,nutritionRound((combined.get(i.productId)||0)+i.quantity));
 const variant={...structuredClone(recipe),id,title:recipe.title+' · '+target.name,sourceRecipeId:recipe.sourceRecipeId||recipe.id,ingredients:[...combined].map(([productId,quantity])=>({productId,quantity})),instructions,minutes,notes:`Замена: ${original?.name||'ингредиент'} → ${target.name}. Количество и приготовление проверены при сохранении варианта.\n`+recipe.notes};
 delete variant.libraryKey;delete variant.catalogRevision;delete variant.prepBaseId;
 return variant;
}
// The bases add no ingredients: shopping uses the full raw amounts in each recipe exactly once.
export const NUTRITION_PREP_BASES=[
  {
    "id": "mushrooms",
    "title": "Грибы на три блюда",
    "productKey": "mushrooms",
    "minutes": 30,
    "active": 10,
    "instructions": "Нарезать шампиньоны, разложить одним слоем на пергаменте без масла. Запекать при 200 °C 15–25 минут до готовности и испарения основной влаги. Разделить готовые грибы пропорционально сырому весу для каждого блюда. Масло из состава блюд использовать при завершении.",
    "dishes": [
      {
        "key": "b9",
        "minutes": 10,
        "active": 5,
        "instructions": "Прогреть свою порцию готовых грибов с маслом из состава. Разложить на хлебе, посыпать сыром и прогреть под крышкой 4–6 минут. Помидор нарезать перед подачей.",
        "composition": [
          {
            "name": "Хлеб для тостов",
            "unit": "g",
            "quantity": 60
          },
          {
            "name": "Шампиньоны",
            "unit": "g",
            "quantity": 120
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 35
          },
          {
            "name": "Помидоры",
            "unit": "g",
            "quantity": 100
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "breakfast"
      },
      {
        "key": "d9",
        "minutes": 15,
        "active": 8,
        "instructions": "Сварить макароны по упаковке. Пока они варятся, прогреть готовые грибы с маслом, ветчиной и чесноком. Муку размешать в холодном молоке, влить и готовить при слабом кипении 3–4 минуты. Добавить сыр и макароны, перемешать.",
        "composition": [
          {
            "name": "Макароны",
            "unit": "g",
            "quantity": 60
          },
          {
            "name": "Ветчина",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Шампиньоны",
            "unit": "g",
            "quantity": 150
          },
          {
            "name": "Молоко 2.5%",
            "unit": "ml",
            "quantity": 100
          },
          {
            "name": "Мука",
            "unit": "g",
            "quantity": 4
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 20
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          },
          {
            "name": "Чеснок",
            "unit": "g",
            "quantity": 3
          }
        ],
        "portions": 1,
        "meal": "dinner"
      },
      {
        "key": "d8",
        "minutes": 30,
        "active": 7,
        "instructions": "Разогреть духовку до 200 °C. В форму положить свою порцию готовых грибов и ветчину, добавить масло из состава. Муку размешать в холодном молоке с чесноком, залить форму и посыпать сыром. Запекать 15–20 минут до горячей середины. Подать с хлебом и огурцом.",
        "composition": [
          {
            "name": "Шампиньоны",
            "unit": "g",
            "quantity": 180
          },
          {
            "name": "Ветчина",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 25
          },
          {
            "name": "Молоко 2.5%",
            "unit": "ml",
            "quantity": 80
          },
          {
            "name": "Мука",
            "unit": "g",
            "quantity": 4
          },
          {
            "name": "Хлеб для тостов",
            "unit": "g",
            "quantity": 50
          },
          {
            "name": "Огурцы",
            "unit": "g",
            "quantity": 150
          },
          {
            "name": "Чеснок",
            "unit": "g",
            "quantity": 3
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "dinner"
      }
    ]
  },
  {
    "id": "potato",
    "title": "Картофель на три блюда",
    "productKey": "potato",
    "minutes": 30,
    "active": 10,
    "instructions": "Картофель нарезать кубиками около 1,5 см и отварить 12–18 минут до мягкости, слить воду. Разделить пропорционально сырому весу для каждого блюда. Масло, соусы и свежие овощи добавить при завершении.",
    "dishes": [
      {
        "key": "b6",
        "minutes": 15,
        "active": 7,
        "instructions": "Свою порцию готового картофеля прогреть на сковороде с маслом и ветчиной. Добавить яйца, посыпать сыром и довести под крышкой до полного схватывания белка и желтка. Подать с помидором.",
        "composition": [
          {
            "name": "Картофель",
            "unit": "g",
            "quantity": 180
          },
          {
            "name": "Ветчина",
            "unit": "g",
            "quantity": 50
          },
          {
            "name": "Яйца",
            "unit": "g",
            "quantity": 100
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 20
          },
          {
            "name": "Помидоры",
            "unit": "g",
            "quantity": 100
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "breakfast"
      },
      {
        "key": "b15",
        "minutes": 25,
        "active": 5,
        "instructions": "Разогреть духовку до 180 °C. Готовый картофель смешать с ветчиной в небольшой форме, посыпать сыром и прогреть 15 минут до горячей середины. Йогурт подать как соус, огурец нарезать отдельно.",
        "composition": [
          {
            "name": "Картофель",
            "unit": "g",
            "quantity": 250
          },
          {
            "name": "Ветчина",
            "unit": "g",
            "quantity": 100
          },
          {
            "name": "Йогурт натуральный 2%",
            "unit": "g",
            "quantity": 50
          },
          {
            "name": "Огурцы",
            "unit": "g",
            "quantity": 120
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 25
          }
        ],
        "portions": 1,
        "meal": "breakfast"
      },
      {
        "key": "d11",
        "minutes": 40,
        "active": 8,
        "instructions": "Разогреть духовку до 200 °C. Сырое филе нарезать кусочками 2–3 см, смешать с йогуртом и чесноком и запекать в небольшой форме 25–30 минут до 74 °C внутри. За 10 минут до конца добавить готовый картофель с маслом и прогреть вместе. Подать с огурцом.",
        "composition": [
          {
            "name": "Куриное филе",
            "unit": "g",
            "quantity": 180
          },
          {
            "name": "Йогурт натуральный 2%",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Чеснок",
            "unit": "g",
            "quantity": 5
          },
          {
            "name": "Картофель",
            "unit": "g",
            "quantity": 220
          },
          {
            "name": "Огурцы",
            "unit": "g",
            "quantity": 150
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "dinner"
      }
    ]
  },
  {
    "id": "chicken",
    "title": "Курица на три блюда",
    "productKey": "chicken",
    "minutes": 40,
    "active": 10,
    "instructions": "Филе нарезать кусочками 2–3 см, положить одним слоем в форму, добавить немного воды и накрыть фольгой. Запекать при 200 °C 25–30 минут до 74 °C внутри. Разделить пропорционально сырому весу. Соусы и масло из рецептов добавить при завершении.",
    "dishes": [
      {
        "key": "b4",
        "minutes": 30,
        "active": 8,
        "instructions": "Рис промыть и сварить по упаковке. На сковороде с маслом прогреть свою порцию готовой курицы, добавить рис и яйцо и готовить до полного схватывания яйца и горячей середины. Влить соевый соус. Подать с огурцом.",
        "composition": [
          {
            "name": "Рис",
            "unit": "g",
            "quantity": 40
          },
          {
            "name": "Яйца",
            "unit": "g",
            "quantity": 50
          },
          {
            "name": "Куриное филе",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Огурцы",
            "unit": "g",
            "quantity": 100
          },
          {
            "name": "Соевый соус SanBonsai классический",
            "unit": "g",
            "quantity": 10
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "breakfast"
      },
      {
        "key": "d1",
        "minutes": 15,
        "active": 10,
        "instructions": "Прогреть свою порцию готовой курицы с маслом до горячей середины. Нарезать капусту и огурец, смешать йогурт с чесноком. Подготовить достаточно большой кусок лаваша, положить курицу, овощи, соус и сыр. Свернуть, подвернув края, и подрумянить швом вниз.",
        "composition": [
          {
            "name": "Куриное филе",
            "unit": "g",
            "quantity": 130
          },
          {
            "name": "Лаваш тонкий",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Огурцы",
            "unit": "g",
            "quantity": 100
          },
          {
            "name": "Капуста белокочанная",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Йогурт натуральный 2%",
            "unit": "g",
            "quantity": 50
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 15
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          },
          {
            "name": "Чеснок",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "dinner"
      },
      {
        "key": "d6",
        "minutes": 30,
        "active": 10,
        "instructions": "Разогреть духовку до 200 °C. Грибы нарезать и готовить с маслом 8–10 минут до испарения жидкости. Лаваш положить на пергамент, смазать томатами. Добавить свою порцию готовой курицы, грибы и сыр. Запекать 5–8 минут до горячей середины, следить за краями лаваша.",
        "composition": [
          {
            "name": "Лаваш тонкий",
            "unit": "g",
            "quantity": 60
          },
          {
            "name": "Куриное филе",
            "unit": "g",
            "quantity": 150
          },
          {
            "name": "Шампиньоны",
            "unit": "g",
            "quantity": 80
          },
          {
            "name": "Томаты протёртые без масла",
            "unit": "g",
            "quantity": 70
          },
          {
            "name": "Сыр полутвёрдый",
            "unit": "g",
            "quantity": 25
          },
          {
            "name": "Масло растительное",
            "unit": "g",
            "quantity": 5
          }
        ],
        "portions": 1,
        "meal": "dinner"
      }
    ]
  }
];
export function nutritionPrepOptions(data,baseId){
 const base=NUTRITION_PREP_BASES.find(b=>b.id===baseId);if(!base)return [];
 return base.dishes.flatMap(finish=>{
  const recipe=data.recipes.find(r=>r.libraryKey===finish.key);
  // Shared cooking instructions apply only to the unchanged library composition.
  if(!recipe||!nutritionRecipeAllowed(data,recipe)||recipe.prepBaseId||recipe.portions!==finish.portions||recipe.meal!==finish.meal||recipe.ingredients.length!==finish.composition.length)return [];
  const expected=finish.composition.map(i=>i.name+'|'+i.unit+'|'+i.quantity).sort();
  const actual=recipe.ingredients.map(i=>{const p=data.products.find(p=>p.id===i.productId);return (p?.name||'')+'|'+p?.unit+'|'+i.quantity;}).sort();
  if(expected.some((v,i)=>actual[i]!==v))return [];
  return [{recipe,finish}];
 });
}
export function nutritionBuildPrepPlan(data,baseId,{dayIndex=0,servings=1,recipeIds=null,idPrefix='prep'}={}){
 const base=NUTRITION_PREP_BASES.find(b=>b.id===baseId);if(!base)throw new Error('Неизвестная заготовка');
 if(!Number.isInteger(dayIndex)||dayIndex<0||dayIndex>6||!Number.isFinite(servings)||servings<=0)throw new Error('Проверь день и количество порций');
 const options=nutritionPrepOptions(data,baseId).filter(x=>!recipeIds||recipeIds.includes(x.recipe.id));
 if(options.length<2)throw new Error('Выбери хотя бы два блюда');
 const recipes=[],requests=[],slots=new Set();
 for(const [index,{recipe,finish}] of options.entries()){
  let day=dayIndex+Math.floor(index/2);while(slots.has(day+':'+recipe.meal))day++;
  if(day>6)throw new Error('Для этих блюд не хватает дней в выбранной неделе');
  slots.add(day+':'+recipe.meal);
  const variant={...structuredClone(recipe),id:idPrefix+'-'+index,sourceRecipeId:recipe.id,prepBaseId:baseId,title:recipe.title+' · из заготовки',minutes:finish.minutes,activeMinutes:finish.active,instructions:finish.instructions,notes:'Основа: '+base.title+'. '+base.instructions+'\nРабота руками при завершении — около '+finish.active+' мин. Готовую основу разделить по небольшим контейнерам и убрать в холодильник (0–5 °C) в течение 1–2 часов. Использовать за 48 часов, оставшиеся порции заморозить после охлаждения. Размораживать в холодильнике. Разогревать только нужную порцию один раз до горячей середины. Рис готовить перед едой или охладить в течение часа и использовать за 24 часа. Количества в составе указаны до приготовления.'};
  delete variant.libraryKey;delete variant.catalogRevision;
  recipes.push(variant);requests.push({recipeId:variant.id,dayIndex:day,meal:recipe.meal,servings});
 }
 return {base,recipes,requests};
}
export function nutritionSharedPrep(data,week){
 return NUTRITION_PREP_BASES.flatMap(base=>{
  const batches=nutritionBatches(data,week).filter(b=>b.recipe.prepBaseId===base.id);
  if(!batches.length)return [];
  const used=new Set(batches.flatMap(b=>b.recipe.ingredients.map(i=>i.productId)));
  const product=data.products.filter(p=>used.has(p.id)).find(p=>nutritionProductMatches(p,base.productKey==='mushrooms'?'грибы':base.productKey==='chicken'?'курица':'картошка'));
  const dishes=batches.map(b=>({...b,quantity:nutritionRound(b.recipe.ingredients.filter(i=>i.productId===product?.id).reduce((n,i)=>n+i.quantity,0)/b.recipe.portions*b.servings)}));
  return [{base,product,dishes,quantity:nutritionRound(dishes.reduce((n,d)=>n+d.quantity,0)),prepared:(week.preparedBases||[]).includes(base.id)}];
 });
}
