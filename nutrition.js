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
