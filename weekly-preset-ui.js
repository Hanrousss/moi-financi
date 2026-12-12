const MENU_GROUPS=[
 {meal:'breakfast',label:'Завтраки'},
 {meal:'lunch',label:'Обеды'},
 {meal:'dinner',label:'Ужины'},
 {meal:'extras',label:'Дополнительно'}
];

const plural=(value,one,few,many)=>{
 if(!Number.isInteger(value))return few;
 const n=Math.abs(value),end=n%100;
 return end>=11&&end<=14?many:n%10===1?one:n%10>=2&&n%10<=4?few:many;
};

// Storage keeps internal combinations; the catalogue exposes dishes and total
// portions, with no dates or calendar slots in its markup.
function collectDishes(menu,recipes){
 const groups=MENU_GROUPS.map(group=>({...group,items:new Map()}));
 for(const combination of menu?.days||[]){
  for(const group of groups){
   const entries=group.meal==='extras'?combination?.extras||[]:[combination?.[group.meal]];
   for(const entry of entries){
    const recipe=recipes.get(entry?.recipeId);
    if(!recipe)continue;
    const servings=Number(entry.servings);
    if(!Number.isFinite(servings)||servings<=0)continue;
    const previous=group.items.get(recipe.id);
    if(previous)previous.servings=Math.round((previous.servings+servings)*100)/100;
    else group.items.set(recipe.id,{recipe,servings});
   }
  }
 }
 return groups.map(group=>({...group,items:[...group.items.values()]})).filter(group=>group.items.length);
}

function completeMenu(menu,recipes){
 const combinations=menu?.days;
 if(!Array.isArray(combinations)||combinations.length!==7)return false;
 const usable=entry=>recipes.has(entry?.recipeId)&&Number.isFinite(Number(entry.servings))&&Number(entry.servings)>0;
 return combinations.every(combination=>MENU_GROUPS.slice(0,3).every(group=>usable(combination?.[group.meal]))&&(combination?.extras||[]).filter(Boolean).every(usable));
}

function averageMacros(menu){
 if(!Array.isArray(menu?.totals)||menu.totals.length!==7)return null;
 const keys=['kcal','protein','fat','carbs'];
 if(menu.totals.some(total=>!total||keys.some(key=>!Number.isFinite(total[key]))))return null;
 return Object.fromEntries(keys.map(key=>[key,Math.round(menu.totals.reduce((sum,total)=>sum+total[key],0)/7*10)/10]));
}

export function nutritionPresetPanelHtml(data,week,{catalog=[],activePreview=null,preview,weekKey,esc,number,metrics,quantity,sketch,title}){
 const recipes=new Map((data.recipes||[]).map(recipe=>[recipe.id,recipe]));
 const label=recipe=>title(recipe)||recipe.title||'Блюдо';
 const groupsFor=menu=>collectDishes(menu,recipes);
 const uniqueFor=menu=>{
  const found=new Map(),groups=groupsFor(menu);
  // Interleave groups, so a cover shows more than just its breakfasts.
  for(let i=0;groups.some(group=>i<group.items.length);i++)for(const group of groups){
   const item=group.items[i];if(item&&!found.has(item.recipe.id))found.set(item.recipe.id,item.recipe);
  }
  return [...found.values()];
 };
 const budget=data.profile?.budget||200;
 const overview=menu=>{
  const averages=completeMenu(menu,recipes)?averageMacros(menu):null;
  if(menu.shopping?.total!=null&&averages)return `≈${number(menu.shopping.total,2)} BYN · ${number(Math.round(averages.kcal))} ккал/день${menu.shopping.total>budget?' · выше бюджета':''}`;
  return averages&&averages.kcal>0?`На неделю · ≈${number(Math.round(averages.kcal/10)*10)} ккал в день`:'Сохранённые блюда';
 };
 const cover=(menu,limit=6)=>`<span class="menu-catalog-cover" aria-hidden="true">${uniqueFor(menu).slice(0,limit).map(recipe=>`<span>${sketch(recipe)}</span>`).join('')}</span>`;
 const coverNames=menu=>uniqueFor(menu).slice(0,3).map(recipe=>esc(label(recipe))).join(' · ');
 const validPreview=preview&&(preview.active||!preview.weekKey||preview.weekKey===weekKey);

 if(!validPreview){
  const selected=activePreview?.ok&&groupsFor(activePreview).length?`<button type="button" class="menu-catalog-active" data-week-preset-active aria-label="Открыть выбранное меню"><span class="menu-catalog-active-copy"><small>Выбранное меню</small><b>${esc(activePreview.title||'Моё меню')}</b><span>Состав и покупки →</span></span>${cover(activePreview,3)}</button>`:'';
  const menus=catalog.filter(menu=>menu?.ok&&groupsFor(menu).length).sort((a,b)=>(a.shopping?.total??Infinity)-(b.shopping?.total??Infinity));
  return `<section class="nutrition-week-presets menu-catalog">${selected}<header class="menu-catalog-heading"><h2>Готовые меню</h2></header><div class="menu-catalog-grid">${menus.map(menu=>`<button type="button" class="menu-catalog-card" data-week-preset="${esc(menu.id)}" aria-label="${esc(menu.title)} — посмотреть состав"><span class="menu-catalog-card-heading"><b>${esc(menu.title)}</b><span aria-hidden="true">${esc(menu.emoji||'🍽️')}</span></span><small class="menu-catalog-meta">${esc(overview(menu))}</small>${cover(menu)}<span class="menu-catalog-names">${coverNames(menu)}</span></button>`).join('')}</div>${menus.length?'':'<p class="nutrition-meta" role="status">Меню пока не загрузились.</p>'}</section>`;
 }

 const back='<button type="button" class="text-button menu-catalog-back" data-week-preset-back>‹ Каталог меню</button>';
 if(!preview.ok)return `<section class="nutrition-week-presets menu-catalog">${back}<h2>Меню</h2><p class="nutrition-meta" role="status">${esc(preview.error||'Не удалось открыть состав меню.')}</p></section>`;

 const groups=groupsFor(preview),active=!!preview.active;
 const occupied=(week?.days||[]).some(combination=>MENU_GROUPS.slice(0,3).some(group=>combination?.[group.meal])||(combination?.extras||[]).some(Boolean));
 const bought=new Set(preview.bought||[]);
 const shopping=(preview.shopping?.rows||[]).filter(row=>Number(row.toBuy)>0&&!bought.has(row.id)&&row.product);
 const averages=completeMenu(preview,recipes)?averageMacros(preview):null;
 const action=active?'<button type="button" class="primary-button menu-catalog-apply" data-nutrition-view="shopping">Список покупок</button>':`<button type="button" class="primary-button menu-catalog-apply" data-week-preset-apply="${esc(preview.id)}">${occupied?'Заменить текущее меню':'Выбрать это меню'}</button>`;
 const replacement=!active&&occupied?'<p class="menu-catalog-replace-note">Заменит текущее меню вместе с перекусами и напитками. Запасы дома сохранятся.</p>':'';
 const groupHtml=groups.map(group=>`<section class="menu-catalog-group"><h3>${group.label}</h3><div class="menu-catalog-dishes">${group.items.map(({recipe,servings})=>`<button type="button" class="menu-catalog-dish" data-week-preset-recipe="${esc(recipe.id)}" data-servings="1" aria-label="${esc(recipe.title)} — ${number(servings,2)} ${plural(servings,'порция','порции','порций')} на весь набор. Открыть рецепт на одну порцию">${sketch(recipe)}<span><b>${esc(label(recipe))}</b><small>${number(servings,2)} ${plural(servings,'порция','порции','порций')}</small></span><span class="menu-catalog-dish-arrow" aria-hidden="true">›</span></button>`).join('')}</div></section>`).join('');
 const shoppingHtml=`<details class="menu-catalog-shopping"><summary>Что докупить${shopping.length?` · ${shopping.length} ${plural(shopping.length,'позиция','позиции','позиций')}`:''}</summary>${shopping.length?`<ul>${shopping.map(row=>`<li><span>${esc(row.product.name)}</span><b>${esc(quantity(row.purchased||row.toBuy,row.product))}</b></li>`).join('')}</ul>`:'<p>По сохранённым запасам всё есть.</p>'}</details>`;
 return `<section class="nutrition-week-presets menu-catalog menu-catalog-detail">${back}<header class="menu-catalog-detail-heading"><span aria-hidden="true">${esc(preview.emoji||'🍽️')}</span><div>${active?'<small>Моё меню</small>':''}<h2>${esc(preview.title||(active?'Моё меню':'Готовое меню'))}</h2><p>${esc(overview(preview))}</p></div></header>${action}${replacement}${averages?`<p class="menu-catalog-macros">В среднем: ${esc(metrics(averages))}</p>`:''}<div class="menu-catalog-composition-heading"><h3>Состав меню</h3><span>Порции на весь набор</span></div><div class="menu-catalog-composition">${groupHtml}</div>${shoppingHtml}${preview.days?.length&&averages?`<details class="menu-catalog-shopping"><summary>По дням · КБЖУ</summary>${preview.days.map((day,i)=>`<p><b>${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]}</b> · ${esc(metrics(preview.totals[i]))}<br>${[day.breakfast,day.lunch,day.dinner,...day.extras].filter(Boolean).map(e=>esc(label(recipes.get(e.recipeId)))+' × '+number(e.servings,2)).join(' · ')}</p>`).join('')}</details>`:''}</section>`;
}
