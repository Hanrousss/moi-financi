// Nutrition planning is deliberately separate from financial envelopes.
const NUTRIENTS=['kcal','protein','fat','carbs'];
export const NUTRITION_MEALS={breakfast:'Завтрак',lunch:'Обед',dinner:'Ужин',snack:'Перекус',drink:'Напитки'};
export function createNutrition(){return {version:1,profile:{targets:{kcal:null,protein:null,fat:null,carbs:null},budget:null,people:1,allergies:'',preferences:'',shop:'',prepMinutes:null},products:[],recipes:[],weeks:{}};}
export function nutritionWeekKey(date=new Date()){
 const d=typeof date==='string'?new Date(date+'T12:00:00'):new Date(date);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
export function nutritionDate(key,offset=0){const d=new Date(key+'T12:00:00');d.setDate(d.getDate()+offset);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function createNutritionWeek(){return {days:Array.from({length:7},()=>({breakfast:null,lunch:null,dinner:null,extras:[]})),pantry:{},bought:[],prepared:[]};}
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
 const p=value.profile;if(!object(p.targets)||!NUTRIENTS.every(k=>nullable(p.targets[k]))||!nullable(p.budget)||!positive(p.people)||!nullable(p.prepMinutes)||!['allergies','preferences','shop'].every(k=>text(p[k])))return false;
 if(!value.products.every(p=>text(p.name)&&['g','ml'].includes(p.unit)&&object(p.nutrition)&&NUTRIENTS.every(k=>nullable(p.nutrition[k]))&&(p.price===null||object(p.price)&&positive(p.price.quantity)&&(p.price.purchaseStep==null||positive(p.price.purchaseStep))&&nullable(p.price.byn)&&['estimate','reference','confirmed'].includes(p.price.status)&&text(p.price.date)&&text(p.price.source))&&(p.note==null||text(p.note))))return false;
 const productIds=new Set(value.products.map(p=>p.id)),recipeIds=new Set(value.recipes.map(r=>r.id));
 if(!value.recipes.every(r=>text(r.title)&&Object.hasOwn(NUTRITION_MEALS,r.meal)&&positive(r.portions)&&Array.isArray(r.ingredients)&&r.ingredients.length<=200&&r.ingredients.every(i=>object(i)&&productIds.has(i.productId)&&positive(i.quantity))&&text(r.instructions)&&text(r.notes)&&nullable(r.minutes)&&typeof r.draft==='boolean'))return false;
 const entry=x=>x===null||object(x)&&recipeIds.has(x.recipeId)&&positive(x.servings);
 if(Object.keys(value.weeks).length>1000)return false;
 return Object.entries(value.weeks).every(([key,w])=>date(key)&&nutritionWeekKey(key)===key&&object(w)&&Array.isArray(w.days)&&w.days.length===7&&w.days.every(d=>object(d)&&['breakfast','lunch','dinner'].every(k=>entry(d[k]))&&Array.isArray(d.extras)&&d.extras.length<=30&&d.extras.every(x=>x!==null&&entry(x)))&&object(w.pantry)&&Object.entries(w.pantry).every(([id,n])=>productIds.has(id)&&finite(n))&&Array.isArray(w.bought)&&w.bought.every(id=>productIds.has(id))&&Array.isArray(w.prepared)&&w.prepared.every(id=>recipeIds.has(id)));
}

export function nutritionDayStatus(data,day){
 const totals=nutritionDayTotals(data,day),targets=data.profile.targets;
 const complete=['breakfast','lunch','dinner'].every(key=>!!day[key]);
 const calorieDelta=totals.kcal==null||!(targets.kcal>0)?null:nutritionRound(totals.kcal-targets.kcal);
 const proteinMissing=totals.protein==null||!(targets.protein>0)?null:nutritionRound(Math.max(0,targets.protein-totals.protein));
 const known=NUTRIENTS.every(key=>totals[key]!=null);
 return {totals,complete,calorieDelta,proteinMissing,known,fits:complete&&known&&calorieDelta!=null&&Math.abs(calorieDelta)<=100&&proteinMissing===0};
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
export function nutritionRecommendations(data,week,dayIndex,meal,extraIndex=null){
 const day=week.days[dayIndex],targets=data.profile.targets,base=nutritionReplaceMeal(day,meal,extraIndex,null);
 if(meal==='extra')base.extras=base.extras.filter(Boolean);
 const leftovers=nutritionRecentLeftovers(data,week,dayIndex,meal,extraIndex),baseRecipeTotals=new Map(data.recipes.map(r=>[r.id,nutritionRecipeTotals(data,r)]));
 const options=data.recipes.filter(r=>meal==='extra'?['snack','drink'].includes(r.meal):r.meal===meal);
 const empty=['breakfast','lunch','dinner'].filter(key=>key!==meal&&!base[key]);
 const multipliers=[.5,.75,1,1.25,1.5,2];
 const completionOptions=empty.map(key=>data.recipes.filter(r=>r.meal===key&&NUTRIENTS.every(k=>baseRecipeTotals.get(r.id)[k]!=null)).slice(0,8).flatMap(r=>multipliers.map(servings=>({recipeId:r.id,servings,meal:key}))));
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
   for(const servings of portions){
    const totals={};for(const k of Object.keys(other))totals[k]=other[k]==null||unit[k]==null?null:nutritionRound(other[k]+unit[k]*servings);
    const complete=empty.length===completion.length;
    const feasible=complete&&NUTRIENTS.every(k=>totals[k]!=null)&&targets.kcal>0&&targets.protein>0&&Math.abs(nutritionRound(totals.kcal-targets.kcal))<=100&&totals.protein>=targets.protein;
    const score=nutritionGoalScore(totals,targets)+Math.abs(servings-1)*.15;
    if(!best||Number(feasible)>Number(best.feasible)||feasible===best.feasible&&score<best.score)best={servings,totals,completion,feasible,score};
   }
  }
  const quantities=new Map();for(const i of recipe.ingredients)quantities.set(i.productId,(quantities.get(i.productId)||0)+i.quantity/recipe.portions*best.servings);
  const reuse=leftovers.filter(l=>quantities.has(l.productId)).map(l=>({...l,used:nutritionRound(Math.min(l.quantity,quantities.get(l.productId)))}));
  // Prioritise useful meal ingredients over tiny spice/dry-coffee leftovers.
  const reuseScore=reuse.reduce((n,l)=>n+(l.used>=10?Math.min(1,l.used/l.quantity)*( /фарш|мяс|куриц|говяд|индей|рыб|творог|сыр|гриб/i.test(l.product?.name||'')?3:1):0),0);
  return {recipe,...best,reuse,reuseScore};
 }).sort((a,b)=>Number(b.feasible)-Number(a.feasible)||(a.score-Math.min(1.5,a.reuseScore*.5))-(b.score-Math.min(1.5,b.reuseScore*.5))||a.recipe.title.localeCompare(b.recipe.title,'ru'));
}
