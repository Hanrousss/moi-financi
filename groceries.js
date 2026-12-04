// Public catalogue estimates are independent of financial transactions and nutrition values.
import { nutritionShopping } from './nutrition.js';
export const GROCERY_STORES={edostavka:{name:'Е-доставка',home:'https://edostavka.by/'},green:{name:'Green',home:'https://green-dostavka.by/'}};
export const GROCERY_PRODUCT_NAMES={mushrooms:['шампиньоны'],cheese:['сыр полутвердый']};
const groceryName=s=>String(s).toLowerCase().replaceAll('ё','е').trim();
export function groceryUrl(value,store){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname===new URL(GROCERY_STORES[store].home).hostname&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/product\/[a-zA-Z0-9_%.-]+\/?$/.test(u.pathname)?u.href:null;}catch{return null;}}
export function validateGroceryOffer(o,store){return !!o&&typeof o==='object'&&groceryUrl(o.url,store)&&typeof o.title==='string'&&o.title.length>0&&o.title.length<500&&['g','ml'].includes(o.unit)&&['manual','catalog'].includes(o.origin)&&Number.isFinite(o.byn)&&o.byn>=0&&o.byn<1e6&&Number.isFinite(o.quantity)&&o.quantity>0&&o.quantity<1e7&&Number.isFinite(o.purchaseStep)&&o.purchaseStep>0&&o.purchaseStep<1e7&&(o.cardByn==null||Number.isFinite(o.cardByn)&&o.cardByn>=0&&o.cardByn<1e6)&&typeof o.checkedAt==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(o.checkedAt)&&Number.isFinite(Date.parse(o.checkedAt))&&new Date(o.checkedAt).toISOString().slice(0,10)===o.checkedAt;}
export function validateGrocerySettings(g){return !!g&&typeof g==='object'&&!Array.isArray(g)&&['','edostavka','green','compare'].includes(g.store)&&typeof g.address==='string'&&g.address.length<=300&&typeof g.greenCard==='boolean';}
export function validateGroceryProduct(p){return p.marketOffers==null||!!p.marketOffers&&typeof p.marketOffers==='object'&&!Array.isArray(p.marketOffers)&&Object.entries(p.marketOffers).every(([store,o])=>Object.hasOwn(GROCERY_STORES,store)&&validateGroceryOffer(o,store)&&o.unit===p.unit);}
export function validateGroceryCatalogStatus(s){return !!s&&typeof s==='object'&&typeof s.attemptAt==='string'&&s.attemptAt.length<40&&Number.isFinite(Date.parse(s.attemptAt))&&Array.isArray(s.failedStores)&&s.failedStores.length<=2&&s.failedStores.every(k=>Object.hasOwn(GROCERY_STORES,k));}
export function groceryApplyCatalog(data,feed){
 if(!feed||feed.version!==1||!Array.isArray(feed.offers)||feed.offers.length>500||!feed.offers.every(o=>Object.hasOwn(GROCERY_PRODUCT_NAMES,o.key)&&Object.hasOwn(GROCERY_STORES,o.store)&&validateGroceryOffer(o,o.store)&&o.origin==='catalog'))throw new Error('Некорректный каталог цен');
 if(feed.lastAttemptAt!=null){const status={attemptAt:feed.lastAttemptAt,failedStores:[...new Set((feed.failures||[]).map(f=>f.store).filter(k=>Object.hasOwn(GROCERY_STORES,k)))]};if(!validateGroceryCatalogStatus(status))throw new Error('Некорректная дата каталога');data.groceryCatalogStatus=status;}
 let count=0;
 for(const product of data.products){const key=Object.keys(GROCERY_PRODUCT_NAMES).find(k=>GROCERY_PRODUCT_NAMES[k].includes(groceryName(product.name)));if(!key)continue;
  for(const offer of feed.offers.filter(o=>o.key===key&&o.unit===product.unit)){
   const old=product.marketOffers?.[offer.store];if(old?.origin==='manual'||old&&old.checkedAt>offer.checkedAt)continue;
   product.marketOffers??={};product.marketOffers[offer.store]=structuredClone(offer);count++;
  }
 }
 return count;
}
export function groceryOffer(data,product,store){const o=product.marketOffers?.[store];if(!validateGroceryOffer(o,store)||o.unit!==product.unit)return null;return {...o,byn:store==='green'&&data.grocery?.greenCard&&o.cardByn!=null?o.cardByn:o.byn};}
export function groceryShopping(data,week,store){
 if(!store)return nutritionShopping(data,week);
 if(!Object.hasOwn(GROCERY_STORES,store))throw new Error('Выбери магазин');
 const products=data.products.map(p=>{const o=groceryOffer(data,p,store);return {...p,price:o?{quantity:o.quantity,purchaseStep:o.purchaseStep,byn:o.byn,status:'reference',date:o.checkedAt,source:GROCERY_STORES[store].name}:null};});
 const result=nutritionShopping({...data,products},week);
 result.rows=result.rows.map(row=>({...row,offer:row.product?groceryOffer(data,data.products.find(p=>p.id===row.id),store):null}));
 return {...result,knownTotal:Math.round(result.rows.reduce((sum,r)=>sum+(r.cost||0),0)*100)/100,missingCount:result.rows.filter(r=>r.cost==null).length,store};
}
export function groceryPriceAge(offer,now=new Date()){
 if(!offer)return 'Нет цены';const age=Math.floor((now-new Date(offer.checkedAt+'T00:00:00'))/86400000);
 return age>2?'Цена устарела · '+offer.checkedAt:age<0?'Проверь дату цены · '+offer.checkedAt:'Проверено '+offer.checkedAt;
}
