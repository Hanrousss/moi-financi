import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { validateGroceryOffer } from '../groceries.js';
export const GROCERY_SOURCES=[
 {key:'mushrooms',store:'edostavka',url:'https://edostavka.by/product/2089423',sku:'2089423',heading:'Грибы шампиньоны, 250 г',unit:'g',quantity:250,purchaseStep:250},
 {key:'cheese',store:'green',url:'https://green-dostavka.by/product/syr-rossijskij-novyj-ekstra-ves-50percent-skidel-1056534/',sku:'1056534',heading:'Сыр Российский новый экстра вес 50% Скидель',unit:'g',quantity:1000,purchaseStep:400}
];
const clean=s=>s.replace(/[\s\u00a0\u202f]+/g,' ').trim();
export function parseGroceryPage(source,{heading,text},checkedAt){
 if(clean(heading)!==clean(source.heading))throw new Error('Название карточки изменилось');
 const body=clean(text),marker=source.store==='green'?clean(heading):'Артикул:';
 const index=source.store==='green'?body.lastIndexOf(marker):body.indexOf(marker);
 if(index<0)throw new Error('Не найдена карточка товара');
 const block=body.slice(index,index+1200);
 if(!block.includes(source.sku))throw new Error('Артикул изменился');
 let byn,cardByn;
 if(source.store==='green'){
  if(!/фасовка:\s*0,3-0,4\s*кг/.test(block)||!/[\/／]\s*кг/.test(block))throw new Error('Фасовка или единица цены изменились');
  const prices=[...block.matchAll(/\b(\d+[.,]\d{2})\b/g)].map(m=>Number(m[1].replace(',','.')));
  if(!prices.length)throw new Error('Нет цены');
  if(block.includes('без GREENкарты')){if(prices.length<2)throw new Error('Нет двух цен по карте');[cardByn,byn]=prices;}else byn=prices[0];
 }else{
  if(!clean(heading).includes('250 г'))throw new Error('Размер упаковки изменился');
  const price=block.match(/(\d+[.,]\d{2})\s*ƃ\s*\/\s*шт/);if(!price)throw new Error('Нет цены за упаковку');byn=Number(price[1].replace(',','.'));
 }
 const {sku,heading:expected,...base}=source;
 const offer={...base,title:heading,origin:'catalog',byn,checkedAt,...(cardByn!=null?{cardByn}:{})};
 if(!validateGroceryOffer(offer,source.store)||byn===0||cardByn===0)throw new Error('Неверные данные цены');
 return offer;
}
export async function collectGroceryPrices(){
 const {chromium}=await import('playwright');
 const target=new URL('../grocery-prices.json',import.meta.url),feed=JSON.parse(await fs.readFile(target,'utf8'));
 const browser=await chromium.launch({headless:true});let successes=0;const failures=[];
 try{for(const source of GROCERY_SOURCES){const page=await browser.newPage();try{
  await page.goto(source.url,{waitUntil:'domcontentloaded',timeout:45000});
  const heading=page.getByRole('heading',{level:1,exact:true,name:source.heading});await heading.waitFor({timeout:20000});
  // Wait for the real product control after hydration, not an initial disabled placeholder.
  await page.getByRole('button',{name:source.store==='green'?'В корзину':'Добавить в корзину',exact:true}).first().waitFor({timeout:20000});
  await page.waitForFunction(sku=>document.body.innerText.includes(sku),source.sku,{timeout:20000});
  const price=parseGroceryPage(source,{heading:await heading.innerText(),text:await page.locator('body').innerText()},new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Minsk',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()));
  feed.offers=feed.offers.filter(o=>!(o.key===price.key&&o.store===price.store));feed.offers.push(price);successes++;
 }catch(error){failures.push({store:source.store,key:source.key,error:String(error.message).slice(0,200)});}finally{await page.close();}}}
 finally{await browser.close();}
 feed.lastAttemptAt=new Date().toISOString();feed.failures=failures;
 await fs.writeFile(target,JSON.stringify(feed,null,2)+'\n');
 console.log(JSON.stringify({successes,failures}));
 // A failed fetch never advances checkedAt or removes the last successful price.
 if(!successes)process.exitCode=1;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await collectGroceryPrices();
