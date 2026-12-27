import { mountWelcome } from './welcome.js';
import { seasonalPigHtml, bindSeasonalPig, openSeasonalPigTutorial } from './seasonal-pig.js';
import { mountBudgetRescue } from './budget-rescue.js';
import {
  financialForecast, financialMonthForecast, applyBudgetRescue, rescueActualCash, savingsMonthPlan, setSavingsMonthPlan, categoryEnvelope, mandatoryBudget, giftPeriod, giftItems, birthdayItems, DEFAULT_CATEGORIES, giftCredit, periodExpenses, confirmPeriodCarryover,
  VERSION, MONTHS_RU, uid, roundMoney, parseMoney, formatByn, formatUsd,
  periodKeyForDate, shiftPeriodKey, periodTitle, formatPeriodRange,
  periodStart, periodEnd, currentWeekIndex, daysToNextSalary,
  seedState, defaultOrganizer, createPeriod, ensurePeriod, foodBudget, distributeFoodPlan, rebalanceFoodPlan, categoryBudget, periodIncome,
  periodPayment, wholePayment, paymentDue, periodPaymentPlan, periodPaymentDue, savingsBalanceUsd, savingsBalanceByn, petBalanceByn, paymentsPaidTotal, periodPaymentsPaid,
  debtRemaining, liveFreeBalance, reconcileFreeBalance, savingsTransactionPeriodKey,
  accountBalanceAfterSpending, accountTransactionPeriodKey, addAccountTransaction, deleteAccountTransaction, migrateLegacyAccount, migrateMonthlyBalances, remainingPlannedOutflows,
  periodSavingsDepositedByn, periodSpentTotal, purchaseAvailable, monthlySavingsRows, validateState, toISODate
} from './model.js';
import { validateNutrition } from './nutrition.js';
import { loadState as loadPersistentState, saveState as savePersistentState, clearState as clearPersistentState } from './storage.js';
import { validPersonal, createPersonalController } from './personal.js';
import { mascotSavedReaction, mascotDayScene, mascotRoomForDay } from './mascot.js';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const num = value => Number(String(value ?? '').replace(',', '.')) || 0;
const APP_BUILD='1.12.12';
const DEMO_QUERY=new URLSearchParams(location.search);
const DEMO_STEP_VALUE=DEMO_QUERY.get('demo');
const DEMO_STAGE=DEMO_STEP_VALUE!==null&&/^(intro|home|rollover|[0-6])$/.test(DEMO_STEP_VALUE)?DEMO_STEP_VALUE:null;
function loadState(){return DEMO_STAGE===null?loadPersistentState():Promise.resolve(null);}
let pendingStorageWrites=0;
async function saveState(value){
  if(deletingProfile)throw new Error('Profile cleared');
  if(storageConflictDraft)throw Object.assign(new Error('Сначала открой свежую версию.'),{code:'storage-conflict'});
  pendingStorageWrites++;
  try{return DEMO_STAGE===null?await savePersistentState(value):undefined;}
  finally{pendingStorageWrites--;}
}
function clearState(){return DEMO_STAGE===null?clearPersistentState():Promise.resolve();}
const RECEIPT_IMPORT_ENABLED=true;
const ICON_CENTER_VERSION=2;
function alphaBounds(img){
  const canvas=document.createElement('canvas');
  canvas.width=img.width;canvas.height=img.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0);
  const data=ctx.getImageData(0,0,img.width,img.height).data;
  let minX=img.width,minY=img.height,maxX=-1,maxY=-1;
  for(let y=0;y<img.height;y++)for(let x=0;x<img.width;x++){
    if(data[(y*img.width+x)*4+3]>12){
      if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
    }
  }
  return maxX>=0?{minX,minY,maxX,maxY}:null;
}
const loadImage = src => new Promise((resolve,reject)=>{
  const img=new Image();
  img.onload=()=>resolve(img);
  img.onerror=()=>reject(new Error('image'));
  img.src=src;
});
function centeredIconCanvas(img,maxSize=256){
  const bounds=alphaBounds(img);
  if(!bounds)return null;
  const squareLimit=Math.min(img.width,img.height);
  const cropSize=Math.min(Math.max(bounds.maxX-bounds.minX+1,bounds.maxY-bounds.minY+1)*1.16,squareLimit);
  const centerX=(bounds.minX+bounds.maxX+1)/2,centerY=(bounds.minY+bounds.maxY+1)/2;
  const sx=Math.max(0,Math.min(img.width-cropSize,centerX-cropSize/2));
  const sy=Math.max(0,Math.min(img.height-cropSize,centerY-cropSize/2));
  const scale=Math.min(1,maxSize/cropSize);
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(cropSize*scale));
  canvas.height=Math.max(1,Math.round(cropSize*scale));
  canvas.getContext('2d').drawImage(img,sx,sy,cropSize,cropSize,0,0,canvas.width,canvas.height);
  return canvas;
}
async function centeredIconDataUrl(src,maxSize=256){
  if(!String(src||'').startsWith('data:image/'))return src;
  try{
    const canvas=centeredIconCanvas(await loadImage(src),maxSize);
    return canvas?canvas.toDataURL('image/png'):src;
  }catch{return src;}
}
const imageToDataUrl = (file,maxSize=900,{cropSquare=false,zoom=1,offsetX=0,offsetY=0}={}) => new Promise((resolve,reject)=>{
  if(!file){resolve('');return;}
  const reader=new FileReader();
  reader.onerror=()=>reject(reader.error);
  reader.onload=()=>{
    const img=new Image();
    img.onerror=()=>reject(new Error('image'));
    img.onload=()=>{
      const transparentSource=file.type==='image/png'||file.type==='image/webp'||file.name?.toLowerCase().endsWith('.png');
      const bounds=cropSquare&&transparentSource?alphaBounds(img):null;
      const squareLimit=Math.min(img.width,img.height);
      const baseSize=bounds?Math.min(Math.max(bounds.maxX-bounds.minX+1,bounds.maxY-bounds.minY+1)*1.16,squareLimit):squareLimit;
      const zoomValue=cropSquare?Math.max(1,Math.min(4,num(zoom)||1)):1;
      const cropSize=baseSize/zoomValue;
      const scale=Math.min(1,maxSize/(cropSquare?cropSize:Math.max(img.width,img.height)));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round((cropSquare?cropSize:img.width)*scale));
      canvas.height=Math.max(1,Math.round((cropSquare?cropSize:img.height)*scale));
      const ctx=canvas.getContext('2d');
      if(cropSquare){
        const centerX=bounds?(bounds.minX+bounds.maxX+1)/2:img.width/2;
        const centerY=bounds?(bounds.minY+bounds.maxY+1)/2:img.height/2;
        const maxShiftX=Math.max(0,(img.width-cropSize)/2),maxShiftY=Math.max(0,(img.height-cropSize)/2);
        const sx=Math.max(0,Math.min(img.width-cropSize,centerX-cropSize/2+(num(offsetX)||0)/100*maxShiftX));
        const sy=Math.max(0,Math.min(img.height-cropSize,centerY-cropSize/2+(num(offsetY)||0)/100*maxShiftY));
        ctx.drawImage(img,sx,sy,cropSize,cropSize,0,0,canvas.width,canvas.height);
      }else ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const format=transparentSource?(file.type==='image/webp'?'image/webp':'image/png'):'image/jpeg';
      resolve(format==='image/png'?canvas.toDataURL(format):canvas.toDataURL(format,.82));
    };
    img.src=reader.result;
  };
  reader.readAsDataURL(file);
});
function cropOptions(values,name){
  return {cropSquare:true,zoom:num(values[`${name}Zoom`])||1,offsetX:num(values[`${name}X`])||0,offsetY:num(values[`${name}Y`])||0};
}
const todayISO = () => toISODate(new Date());
const dateLabel = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'}) : '';
const shortDate = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit'}) : '';
const pluralDays = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'день' : [2,3,4].includes(n % 10) && ![12,13,14].includes(n % 100) ? 'дня' : 'дней'}`;

const PACK_NAV={"month": "./icons/universal/01-navigation/month.png", "settings": "./icons/universal/01-navigation/settings.png", "home": "./icons/universal/01-navigation/home.png", "savings": "./icons/universal/01-navigation/savings.png", "food": "./icons/universal/01-navigation/food.png", "payments": "./icons/universal/01-navigation/payments.png", "pet": "./icons/universal/01-navigation/pet.png", "purchases": "./icons/universal/01-navigation/purchases.png"};
const PACK_CATEGORIES={"pet": "./icons/universal/02-categories/04-pet.png", "hobby": "./icons/universal/02-categories/11-hobby.png", "unexpected": "./icons/universal/02-categories/12-unexpected.png", "beauty": "./icons/universal/02-categories/05-beauty.png", "home": "./icons/universal/02-categories/10-home.png", "health": "./icons/universal/02-categories/06-health.png", "leisure": "./icons/universal/02-categories/09-leisure.png", "everyday": "./icons/universal/02-categories/02-everyday.png", "sport": "./icons/universal/02-categories/03-sport.png", "clothing": "./icons/universal/02-categories/07-clothing.png", "gifts": "./icons/universal/02-categories/08-gifts.png", "food": "./icons/universal/02-categories/01-food.png"};
const PACK_ICONS={"home": "./icons/universal/01-navigation/home.png", "calendar": "./icons/universal/01-navigation/month.png", "piggy": "./icons/universal/01-navigation/savings.png", "paw": "./icons/universal/01-navigation/pet.png", "bag": "./icons/universal/01-navigation/purchases.png", "settings": "./icons/universal/01-navigation/settings.png", "money": "./icons/universal/01-navigation/payments.png", "utensils": "./icons/universal/01-navigation/food.png", "shield": "./icons/universal/03-safety/safety.png", "wallet": "./icons/universal/02-categories/02-everyday.png", "dumbbell": "./icons/universal/02-categories/03-sport.png", "sparkles": "./icons/universal/02-categories/05-beauty.png", "heart": "./icons/universal/02-categories/06-health.png", "shirt": "./icons/universal/02-categories/07-clothing.png", "gift": "./icons/universal/02-categories/08-gifts.png", "ticket": "./icons/universal/02-categories/09-leisure.png", "palette": "./icons/universal/02-categories/11-hobby.png"};
const iconPaths = {
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  sliders:'<path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  swap:'<path d="M3 7h18l-4-4M21 17H3l4 4"/>',
  home:'<path d="M3 11.5 12 4l9 7.5v8a2 2 0 0 1-2 2h-5v-6h-4v6H5a2 2 0 0 1-2-2z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  piggy:'<path d="M19 10a7 7 0 0 0-13.7-2H3v4l2 1.5V17a3 3 0 0 0 3 3h1v2h3v-2h4v2h3v-3.2A6 6 0 0 0 19 10Z"/><path d="M16 8h.01M8 6c.8-1.2 2.1-2 3.7-2"/>',
  paw:'<circle cx="7.2" cy="8" r="2"/><circle cx="16.8" cy="8" r="2"/><circle cx="5" cy="13" r="1.8"/><circle cx="19" cy="13" r="1.8"/><path d="M12 11c-3 0-5.2 2.2-5.2 5 0 2.2 1.6 4 3.7 4 .7 0 1.1-.4 1.5-.4s.8.4 1.5.4c2.1 0 3.7-1.8 3.7-4 0-2.8-2.2-5-5.2-5Z"/>',
  bag:'<path d="M6 8h12l1 13H5L6 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.8 1.8 0 0 0 .4 2l.1.1-2.8 2.8-.1-.1a1.8 1.8 0 0 0-2-.4 1.8 1.8 0 0 0-1 1.6v.2h-4V21a1.8 1.8 0 0 0-1-1.6 1.8 1.8 0 0 0-2 .4l-.1.1-2.8-2.8.1-.1a1.8 1.8 0 0 0 .4-2A1.8 1.8 0 0 0 3 14H2.8v-4H3a1.8 1.8 0 0 0 1.6-1 1.8 1.8 0 0 0-.4-2l-.1-.1 2.8-2.8.1.1a1.8 1.8 0 0 0 2 .4A1.8 1.8 0 0 0 10 3V2.8h4V3a1.8 1.8 0 0 0 1 1.6 1.8 1.8 0 0 0 2-.4l.1-.1 2.8 2.8-.1.1a1.8 1.8 0 0 0-.4 2A1.8 1.8 0 0 0 21 10h.2v4H21a1.8 1.8 0 0 0-1.6 1Z"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  chevronLeft:'<path d="m15 18-6-6 6-6"/>', chevronRight:'<path d="m9 18 6-6-6-6"/>',
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
  wallet:'<path d="M4 6h14a2 2 0 0 1 2 2v11H4a2 2 0 0 1-2-2V6a3 3 0 0 1 3-3h12v3"/><path d="M16 12h4"/>',
  utensils:'<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M16 3v18M16 3c3 2 4 5 4 8h-4"/>',
  dumbbell:'<path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12"/>',
  sparkles:'<path d="m12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2ZM5 14l.8 2.2L8 17l-2.2.8L5 20l-.8-2.2L2 17l2.2-.8ZM19 14l.8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8Z"/>',
  heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z"/>',
  shirt:'<path d="m8 4-5 3 3 5 2-1v10h8V11l2 1 3-5-5-3a4 4 0 0 1-8 0Z"/>',
  gift:'<rect x="3" y="8" width="18" height="13" rx="1"/><path d="M12 8v13M3 12h18M7.5 8C5 8 4 6.8 4 5.5S5 3 6.5 3C9 3 12 8 12 8M16.5 8C19 8 20 6.8 20 5.5S19 3 17.5 3C15 3 12 8 12 8"/>',
  ticket:'<path d="M2 9a3 3 0 0 0 0 6v4h20v-4a3 3 0 0 0 0-6V5H2Z"/><path d="M13 5v2M13 11v2M13 17v2"/>',
  palette:'<path d="M12 3a9 9 0 0 0 0 18h1.5a1.5 1.5 0 0 0 0-3H12a2 2 0 0 1 0-4h4a5 5 0 0 0 5-5c0-3.3-4-6-9-6Z"/><circle cx="7.5" cy="9" r="1"/><circle cx="10.5" cy="6.5" r="1"/><circle cx="15" cy="7" r="1"/>',
  shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
  money:'<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 9H5v1M18 15h1v-1"/>',
  bookmark:'<path d="M6 3h12v18l-6-4-6 4V3Z"/>',
  arrowUp:'<path d="m18 15-6-6-6 6"/>', arrowDown:'<path d="m6 9 6 6 6-6"/>',
  download:'<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>', upload:'<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  undo:'<path d="M3 7v6h6"/><path d="M5.5 17.5A8 8 0 1 0 5 8l-2 5"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'
};
function icon(name,size=22){if(PACK_ICONS[name])return `<img class="pack-icon" src="${PACK_ICONS[name]}" width="${size}" height="${size}" alt="" aria-hidden="true">`;return `<svg class="icon pixel-action" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]||iconPaths.wallet}</svg>`}
function petAvatar(){return `<button class="pet-avatar-button" data-edit-pet-avatar aria-label="Изменить аватар питомца"><img src="${esc(state.pet?.avatarImage||'./icons/universal/04-avatar/pet-avatar.png')}" alt="Питомец" loading="lazy"></button>`}
function migrateUniversalIcons(){
  if(state.settings.universalIconPackVersion===1)return false;
  state.settings.navIcons=state.settings.navIcons||{};
  for(const [id,image] of Object.entries(PACK_NAV))state.settings.navIcons[id]={...(state.settings.navIcons[id]||{}),image};
  for(const category of state.categories||[])if(PACK_CATEGORIES[category.id])category.iconImage=PACK_CATEGORIES[category.id];
  state.safety.iconImage=PACK_ICONS.shield;
  state.pet.avatarImage=state.pet.avatarImage||'./icons/universal/04-avatar/pet-avatar.png';
  state.settings.universalIconPackVersion=1;
  return true;
}
function standardizePetEnvelope(){
  if(state.settings.petEnvelopeStandardized)return false;
  // Existing balances, history and needs belong to the backup being restored.
  // Mark the migration complete without deleting or rebooking those amounts.
  state.settings.petEnvelopeStandardized=true;
  return true;
}

function normalizeState(){
  if(!state.settings.optionalEnvelopesIntroduced){
    for(const period of Object.values(state.periods)){
      const hasPayment=state.payments.some(item=>item.periodKey===period.key&&(num(item.planned)>0||num(item.paid)>0))||num(period.envelopeAllocations?.payment)>0;
      const hasReserve=num(period.mandatory.reservePlan)>0||num(period.mandatory.reserveAllocated)>0||num(period.envelopeAllocations?.reserve)>0;
      period.mandatory.sections=(period.mandatory.sections||[]).filter(id=>id==='payment'?hasPayment:id==='reserve'?hasReserve:false);
    }
    state.settings.optionalEnvelopesIntroduced=true;
  }
  if(!state.settings.plansSectionIntroduced){
    state.settings.hiddenAppSections=[...new Set([...(state.settings.hiddenAppSections||[]),'diary'])];
    state.settings.plansSectionIntroduced=true;
  }
  state.settings.navItems=Array.isArray(state.settings.navItems)?state.settings.navItems:['home','month','savings','pet','purchases'];
  for(const id of ['home'])if(!state.settings.navItems.includes(id))state.settings.navItems.unshift(id);
  state.settings.navItems=state.settings.navItems.filter((id,index,arr)=>navDefaults.some(item=>item.id===id)&&arr.indexOf(id)===index);
  state.settings.sectionLabels=state.settings.sectionLabels&&typeof state.settings.sectionLabels==='object'?state.settings.sectionLabels:{};
  for(const id of ['food','pet']){
    const category=state.categories?.find(c=>c.id===id), item=navDefaults.find(x=>x.id===id);
    if(category&&item&&category.name!==item.label&&!state.settings.sectionLabels[id])state.settings.sectionLabels[id]=category.name;
  }
  const foodCategory=state.categories?.find(c=>c.id==='food');
  if(foodCategory)foodCategory.visible=true;
  const activePeriod=ensurePeriod(state,periodKeyForDate(new Date(),state.settings));
  migrateLegacyAccount(state,activePeriod);
  const monthlyBalancesMigrated=migrateMonthlyBalances(state);
  state.account.transactions=Array.isArray(state.account.transactions)?state.account.transactions:[];
  let savingsPeriodsPinned=false;
  for(const transaction of state.savings){
    if(!transaction.periodKey){transaction.periodKey=savingsTransactionPeriodKey(state,transaction);savingsPeriodsPinned=true;}
  }
  Object.values(state.periods||{}).forEach(period=>{delete period.balanceNow;delete period.balanceSnapshot;});
  state.pet=state.pet||{transactions:[],needs:[]};
  if(!Number.isFinite(Number(state.pet.balanceByn)))state.pet.balanceByn=petBalanceByn(state);
  state.pet.avatarImage=state.pet.avatarImage||'';
  state.safety=state.safety&&typeof state.safety==='object'?state.safety:{};
  state.safety.amountUsd=num(state.safety.amountUsd);
  state.safety.goalUsd=num(state.safety.goalUsd);
  state.safety.icon=state.safety.icon||'shield';
  state.safety.iconImage=state.safety.iconImage||'';
  state.safety.transactions=Array.isArray(state.safety.transactions)?state.safety.transactions:[];
  state.gifts=state.gifts&&typeof state.gifts==='object'?state.gifts:{};
  state.gifts.balanceByn=num(state.gifts.balanceByn);
  state.gifts.transactions=Array.isArray(state.gifts.transactions)?state.gifts.transactions:[];
  state.gifts.plans=Array.isArray(state.gifts.plans)?state.gifts.plans:[];
  state.gifts.recipients=Array.isArray(state.gifts.recipients)&&state.gifts.recipients.length?state.gifts.recipients:['Близким','Семье','Другому'];
  const pinGifts=!state.settings.undatedGiftPeriod&&(state.gifts.plans.some(g=>!g.periodKey&&!g.completed)||state.gifts.transactions.some(t=>!t.periodKey&&!t.date));
  if(pinGifts)state.settings.undatedGiftPeriod=activePeriod.key;
  const giftsCategory=state.categories?.find(c=>c.id==='gifts');
  if(giftsCategory)giftsCategory.kind='gift';
  const iconsMigrated=migrateUniversalIcons();
  let manualFoodMigrated=false;
  for(const period of Object.values(state.periods)){
    if(period.foodManualWeeksVersion!==1){
      for(const week of period.foodWeeks)week.closed=!!week.manualClosed;
      period.foodManualWeeksVersion=1;
      if(period.key===periodKeyForDate(new Date(),state.settings)&&period.foodAllocated!=null)rebalanceFoodPlan(period);
      manualFoodMigrated=true;
    }
  }
  const petStandardized=standardizePetEnvelope();
  let resetPlansRepaired=false;
  for(const p of Object.values(state.periods)){
    const wasEmptyReset=p.carryoverConfirmed&&Array.isArray(p.selectedCategoryIds)&&p.selectedCategoryIds.length===0&&p.foodAllocated===0&&p.envelopeAllocations&&Object.values(p.envelopeAllocations).every(v=>num(v)===0)&&num(p.salary)===0&&num(p.extraIncome)===0&&num(p.mandatory.housingPlan)===0&&num(p.mandatory.housingSpent)===0&&num(p.mandatory.reservePlan)===0&&num(p.mandatory.reserveAllocated)===0&&Object.values(p.categoryBudgets).every(b=>num(b.plan)===0&&num(b.spent)===0)&&p.foodWeeks.every(w=>num(w.plan)===0&&num(w.spent)===0)&&!state.payments.some(item=>item.periodKey===p.key);
    if(wasEmptyReset&&!p.resetPlansRepaired){
      p.excludedPetNeedIds=[...new Set([...(p.excludedPetNeedIds||[]),...state.pet.needs.filter(item=>!item.periodKey).map(item=>item.id)])];
      p.excludedGiftPlanIds=[...new Set([...(p.excludedGiftPlanIds||[]),...state.gifts.plans.filter(item=>!item.periodKey).map(item=>item.id)])];
      p.resetPlansRepaired=true;resetPlansRepaired=true;
    }
  }
  return reconcileCheckpointBudgets()||pinGifts||monthlyBalancesMigrated||savingsPeriodsPinned||iconsMigrated||resetPlansRepaired||petStandardized||manualFoodMigrated;
}

async function centerStoredIconImages(){
  state.settings.iconCenterVersion=num(state.settings.iconCenterVersion);
  if(state.settings.iconCenterVersion>=ICON_CENTER_VERSION)return false;
  let changed=false;
  const updateImage=async(owner,key,maxSize=256)=>{
    if(!owner?.[key])return;
    const centered=await centeredIconDataUrl(owner[key],maxSize);
    if(centered&&centered!==owner[key]){owner[key]=centered;changed=true;}
  };
  for(const category of state.categories||[])await updateImage(category,'iconImage',256);
  const icons=navIconSettings();
  for(const item of Object.values(icons))await updateImage(item,'image',160);
  await updateImage(state.safety,'iconImage',256);
  state.settings.iconCenterVersion=ICON_CENTER_VERSION;
  return changed;
}

let state;
let activeScreen='home';
let selectedPeriodKey=periodKeyForDate(new Date(),5);
let foodPeriodKey=selectedPeriodKey;
let observedCurrentPeriodKey='';
let purchaseTab='required';
let saveQueue=Promise.resolve(),pendingCommits=0;
let storageConflictDraft=null;
const CONFLICT_DRAFT_KEY='delishki-conflict-draft-v1';
let committedState=null;
let undoState=null;
let undoing=false;

const cloneState = value => JSON.parse(JSON.stringify(value));

function currentPeriod(){const p=ensurePeriod(state,periodKeyForDate(new Date(),state.settings));syncPeriodAutoClosedWeeks(p);return p;}
function refreshCurrentPeriodSelection(){
  const key=periodKeyForDate(new Date(),state.settings);
  if(key===observedCurrentPeriodKey)return false;
  if(categoryLayer||$('#modalBackdrop')?.hidden===false)return false;
  const previous=observedCurrentPeriodKey;
  observedCurrentPeriodKey=key;
  if(!previous||selectedPeriodKey===previous)selectedPeriodKey=key;
  if(!previous||foodPeriodKey===previous)foodPeriodKey=key;
  ensurePeriod(state,key);
  return true;
}
async function refreshCurrentPeriod(){
  const changed=refreshCurrentPeriodSelection();
  if(syncAllAutoClosedWeeks())await commit(true,{undoable:false});else if(changed)renderAll();
  if(todayISO()!==gardenPetLastDay){
    gardenPetLastDay=todayISO();
    if(activeScreen==='dashboard')renderGardenShell();
    if(activeScreen==='home'&&state.settings.salaryMode==='manual')renderHome();
    if(activeScreen==='life'&&lifeSection==='activity')renderLifeActivity();
  }
  if(activeScreen==='home'&&lifeSection==='home')await maybeAskCarryover();
}

function selectedPeriod(){const p=ensurePeriod(state,selectedPeriodKey);syncPeriodAutoClosedWeeks(p);return p;}
// A price suffix belongs to the underlying record, not the compact category label.
function categoryCaption(category){
  const name=String(category?.name||'');
  const trimPrice=value=>value.replace(/\s+·\s*\$\s*\d+(?:[.,]\d+)?\s*$/u,'').trim();
  const short=trimPrice(name);
  if(!short||short===name)return name;
  return state.categories.some(other=>other.id!==category.id&&trimPrice(String(other.name||''))===short)?name:short;
}
function categoryById(id){return state.categories.find(c=>c.id===id);}
function periodSavingsDeposited(key){return roundMoney(state.savings.filter(t=>t.type==='deposit'&&savingsTransactionPeriodKey(state,t)===key).reduce((s,t)=>s+num(t.amountUsd),0));}
function syncPeriodAutoClosedWeeks(){return false;}
function syncAllAutoClosedWeeks(){return false;}
function setFoodWeekSpent(period,index,amount){
  const week=period.foodWeeks[index],value=parseMoney(amount);
  if(!week||!Number.isFinite(value)||value<0)throw new Error('Некорректная сумма недели');
  const difference=roundMoney(value-num(week.spent));
  if(!difference)return;
  week.spent=value;
  const transaction=recordAccountDelta(-difference,{type:'expense',date:week.start,periodKey:period.key,categoryId:'food',note:`Еда · неделя ${index+1}`});
  if(transaction)transaction.foodChanges=[{weekId:week.id,start:week.start,deltaSpent:difference}];
  rebalanceFoodPlan(period);
}
function categoryAvailable(period,category){const b=categoryBudget(period,category);return roundMoney(num(b.plan)-num(b.spent));}
function accountPeriodKey(date=todayISO()){return periodKeyForDate(new Date(`${date}T12:00:00`),state.settings);}
function recordAccountDelta(deltaByn,{type='adjustment',date=todayISO(),periodKey='',categoryId='',note='',linkedId=''}={}){
  return addAccountTransaction(state,{deltaByn,type,date,periodKey:periodKey||accountPeriodKey(date),categoryId,note,linkedId});
}
function periodOperationDate(period){
  return accountPeriodKey()===period.key?todayISO():toISODate(periodStart(period.key,state.settings));
}
function setCategorySpent(period,category,targetSpent){
  const target=Math.max(0,roundMoney(targetSpent)), current=num(categoryBudget(period,category).spent), difference=roundMoney(target-current);
  if(!difference)return null;
  const date=periodOperationDate(period);
  const foodBefore=category.kind==='food'?period.foodWeeks.map(week=>num(week.spent)):null;
  if(category.kind==='food'){
    if(difference>0){
      const index=currentWeekIndex(period.key,new Date(`${date}T12:00:00`),state.settings),week=period.foodWeeks[index]||period.foodWeeks[0];
      if(week)week.spent=roundMoney(num(week.spent)+difference);
    }else{
      let amountToRemove=-difference;
      for(let index=period.foodWeeks.length-1;index>=0&&amountToRemove>0;index--){
        const week=period.foodWeeks[index], removed=Math.min(num(week.spent),amountToRemove);
        week.spent=roundMoney(num(week.spent)-removed);amountToRemove=roundMoney(amountToRemove-removed);
      }
    }
  }else{
    period.categoryBudgets[category.id]=period.categoryBudgets[category.id]||{plan:0,spent:0};
    period.categoryBudgets[category.id].spent=target;
  }
  if(category.kind==='food')rebalanceFoodPlan(period);
  const transaction=recordAccountDelta(-difference,{type:'expense',date,periodKey:period.key,categoryId:category.id,note:`Корректировка расходов · ${category.name}`});
  if(transaction&&foodBefore)transaction.foodChanges=period.foodWeeks.map((week,index)=>({weekId:week.id,start:week.start,deltaSpent:roundMoney(num(week.spent)-foodBefore[index])})).filter(change=>change.deltaSpent!==0);
  return transaction;
}
function rollbackAccountCategory(transaction){
  const period=state.periods?.[accountTransactionPeriodKey(state,transaction)];
  if(!period||!transaction.categoryId)return true;
  const delta=num(transaction.deltaByn);
  const changes=[];
  const add=(target,key,amount)=>{if(target)changes.push({target,key,value:roundMoney(num(target[key])+amount)});};
  if(transaction.categoryId==='mandatory:housing')add(period.mandatory,'housingSpent',delta);
  else if(transaction.categoryId==='mandatory:reserve')add(period.mandatory,'reserveAllocated',delta);
  else if(transaction.categoryId==='mandatory:payment'){
    const paymentId=String(transaction.linkedId||'').startsWith('payment:')?transaction.linkedId.slice(8):'';
    const payment=paymentId?state.payments.find(item=>item.id===paymentId):periodPayment(state,period.key);
    add(payment,'paid',delta);
  }
  else if(categoryById(transaction.categoryId)?.kind==='food'){
    if(transaction.foodChanges){
      for(const change of transaction.foodChanges){
        const week=period.foodWeeks.find(w=>w.id===change.weekId)||period.foodWeeks.find(w=>change.start>=w.start&&change.start<=w.end)||period.foodWeeks[0];
        add(week,'spent',-num(change.deltaSpent));
      }
    }else{
      const index=currentWeekIndex(period.key,new Date(`${transaction.date}T12:00:00`),state.settings),week=period.foodWeeks[index]||period.foodWeeks[0];
      add(week,'spent',delta);
    }
  }else{
    period.categoryBudgets[transaction.categoryId]=period.categoryBudgets[transaction.categoryId]||{plan:0,spent:0};
    add(period.categoryBudgets[transaction.categoryId],'spent',delta);
  }
  // An older expense can have a later manual reduction that depends on it.
  // Silently clamping its inverse to zero would make history and totals disagree.
  if(changes.some(change=>change.value<0)){toast('Сначала удали более позднюю корректировку расходов этой категории или платежа.');return false;}
  if(changes.some(change=>change.key==='spent'&&Array.isArray(change.target.checkpoints)&&change.value<checkpointTotal(change.target.checkpoints,true))){toast('Оплата связана со списком трат. Сначала сними галочку у соответствующей траты в конверте.');return false;}
  for(const change of changes)change.target[change.key]=change.value;
  if(categoryById(transaction.categoryId)?.kind==='food')rebalanceFoodPlan(period);
  return true;
}
function deleteAccountOperation(id){
  const transaction=state.account.transactions.find(item=>item.id===id);
  if(!transaction)return false;
  const [owner,linkedId]=String(transaction.linkedId||'').split(':');
  if(transaction.checkpointId){
    const period=state.periods[accountTransactionPeriodKey(state,transaction)],budget=period?.categoryBudgets?.[transaction.categoryId];
    const row=budget?.checkpoints?.find(row=>row.id===transaction.checkpointId);
    const linked=state.account.transactions.filter(t=>t.checkpointId===transaction.checkpointId&&t.categoryId===transaction.categoryId&&accountTransactionPeriodKey(state,t)===period?.key);
    const paid=roundMoney(-linked.reduce((sum,t)=>sum+num(t.deltaByn),0));
    if(row&&roundMoney(row.paid?num(row.amount):0)!==paid){toast('Эта операция связана со старой оплатой. Измени её через список трат в конверте.');return false;}
    if(budget&&roundMoney(num(budget.spent)-paid)<0){toast('Сначала отмени более позднюю корректировку расходов.');return false;}
    if(budget)budget.spent=roundMoney(num(budget.spent)-paid);
    if(row){row.paid=false;row.bookedSpent=0;}
    for(const item of linked)deleteAccountTransaction(state,item.id);
    return true;
  }
  if(owner==='savings'&&!canRemoveSavings([linkedId]))return false;
  if(owner==='pet'){
    const item=state.pet.transactions.find(t=>t.id===linkedId);
    if(item?.type==='topup'&&num(item.amountByn)>petBalanceByn(state)){toast('Это пополнение уже потрачено. Сначала отмени связанные траты питомца.');return false;}
  }
  if(owner==='gifts'){
    const item=state.gifts.transactions.find(t=>t.id===linkedId);
    if(item?.type==='topup'&&num(item.amountByn)>giftBalanceByn()){toast('Это пополнение уже потрачено. Сначала отмени связанные траты подарков.');return false;}
  }
  if(owner==='safety'){
    const item=state.safety.transactions.find(tx=>tx.id===linkedId);
    if(item?.type==='topup'&&roundMoney(num(state.safety.amountUsd)-num(item.amountUsd))<0){toast('Сначала отмени более поздние траты или возвраты из подушки безопасности.');return false;}
  }
  if(!rollbackAccountCategory(transaction))return false;
  if(owner==='savings')state.savings=state.savings.filter(item=>item.id!==linkedId);
  if(owner==='pet'){
    const item=state.pet.transactions.find(tx=>tx.id===linkedId);
    if(item)state.pet.balanceByn=roundMoney(petBalanceByn(state)+(item.type==='topup'?-num(item.amountByn):num(item.amountByn)));
    state.pet.transactions=state.pet.transactions.filter(tx=>tx.id!==linkedId);
  }
  if(owner==='gifts')state.gifts.transactions=state.gifts.transactions.filter(item=>item.id!==linkedId);
  if(owner==='safety'){
    const item=state.safety.transactions.find(tx=>tx.id===linkedId);
    if(item)state.safety.amountUsd=Math.max(0,roundMoney(num(state.safety.amountUsd)+(item.type==='topup'?-num(item.amountUsd):num(item.amountUsd))));
    state.safety.transactions=state.safety.transactions.filter(tx=>tx.id!==linkedId);
  }
  if(owner==='income'){
    const period=state.periods?.[linkedId];
    if(period&&Number.isFinite(Number(transaction.previousSalary))){
      // Freeze the deltas of all legacy entries before removing any snapshot.
      // Otherwise a later deletion would derive its delta from an altered total.
      const entries=state.account.transactions.filter(t=>t.linkedId===transaction.linkedId&&t.previousSalary!=null);
      entries.forEach((entry,index)=>{
        const next=entries[index+1];
        entry.salaryDelta??=roundMoney(num(next?.previousSalary??period.salary)-num(entry.previousSalary));
        entry.extraIncomeDelta??=roundMoney(num(next?.previousExtraIncome??period.extraIncome)-num(entry.previousExtraIncome));
      });
      period.salary=roundMoney(num(period.salary)-transaction.salaryDelta);period.extraIncome=roundMoney(num(period.extraIncome)-transaction.extraIncomeDelta);
    }
  }
  if(owner==='purchase'){
    const purchase=state.purchases.find(item=>item.id===linkedId);
    if(purchase){purchase.completed=false;delete purchase.completedAt;delete purchase.paidFrom;}
  }
  deleteAccountTransaction(state,id);
  if(transaction.type==='carryover'){const period=state.periods[accountTransactionPeriodKey(state,transaction)];if(period)period.carryoverAmountByn=roundMoney(state.account.transactions.filter(t=>t.type==='carryover'&&accountTransactionPeriodKey(state,t)===period.key).reduce((sum,t)=>sum+num(t.deltaByn),0));}
  return true;
}
// The original expense stays in its own ledger. These rows are projections,
// never a second account debit. Old flags without dates do not invent history.
function isFirstPlanOpening(t){
  return t.type==='adjustment'&&(t.opening===true||(!t.linkedId&&t.note==='Остаток на день первого запуска'));
}
function monthOperations(period){
  const rows=state.account.transactions.filter(t=>!isFirstPlanOpening(t)&&accountTransactionPeriodKey(state,t)===period.key);
  for(const t of state.gifts.transactions){
    if(t.type!=='spend'||giftPeriod(state,t)!==period.key||rows.some(r=>t.accountTransactionId&&r.id===t.accountTransactionId||r.linkedId==='gifts:'+t.id))continue;
    rows.push({id:t.id,date:t.date,periodKey:period.key,deltaByn:-num(t.amountByn),note:t.note||'Подарки',gift:true});
  }
  for(const id of period.spentEnvelopeIds||[]){
    const date=period.envelopeClosedOn?.[id];
    if(!date)continue;
    const c=categoryById(id),kind=id==='mandatory:housing'?'housing':id==='mandatory:payment'?'payment':'';
    const e=kind?mandatoryBudget(state,period,kind):c?categoryEnvelope(state,period,c):null;
    if(!e?.extra)continue;
    const label=kind==='payment'?sectionLabel('payments'):kind?mandatoryLabel(kind):categoryCaption(c);
    rows.push({id,date,periodKey:period.key,deltaByn:-e.extra,note:label+' · Потрачено',closure:true});
  }
  return rows.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
function historyDeleteAttribute(t){
  if(t.closure)return 'data-undo-closure="'+esc(t.id)+'"';
  if(t.gift)return 'data-delete-gift-tx="'+esc(t.id)+'"';
  return 'data-delete-account-tx="'+esc(t.id)+'"';
}
function accountTransactionTitle(transaction){
  if(transaction.note)return transaction.note;
  return ({income:'Доход',expense:'Расход',transfer_out:'Перевод в конверт',transfer_in:'Возврат из конверта',adjustment:'Корректировка счета'}[transaction.type]||'Операция');
}
function visibleCategories(){return [...state.categories].filter(c=>c.visible).sort((a,b)=>a.order-b.order);}
function mandatorySections(period){
  return (period.mandatory.sections??['payment']).filter(id=>id==='payment');
}
function mandatoryCategoryIds(period){
  period.mandatory.categoryIds=Array.isArray(period.mandatory.categoryIds)?period.mandatory.categoryIds:['food'];
  if(!period.mandatory.categoryIds.includes('food'))period.mandatory.categoryIds.unshift('food');
  period.mandatory.categoryIds=period.mandatory.categoryIds.filter((id,index,arr)=>state.categories.some(c=>c.id===id)&&arr.indexOf(id)===index);
  return period.mandatory.categoryIds;
}
function mandatoryCategories(period){
  const ids=mandatoryCategoryIds(period);
  return ids.map(id=>categoryById(id)).filter(c=>c&&(c.visible||c.id==='food')).sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));
}
function optionalCategories(period){
  const ids=mandatoryCategoryIds(period);
  return visibleCategories().filter(c=>!ids.includes(c.id));
}
function totalOpenNeeds(){return envelopePlanItems(petViewPeriod(),'pet').filter(n=>!n.completed).reduce((s,n)=>s+num(n.costByn),0);}
function txSavingCurrency(t){return t.currency||'usd';}
function savingTxUsd(t){return txSavingCurrency(t)==='byn'?0:num(t.amountUsd);}
function savingTxByn(t){return txSavingCurrency(t)==='byn'?num(t.amountByn):0;}
function formatSavingsTotal(usd,byn){return num(byn)!==0?`${formatUsd(usd)} + ${formatByn(byn)}`:formatUsd(usd);}
function formatSavingTx(t){return txSavingCurrency(t)==='byn'?formatByn(savingTxByn(t)):formatUsd(savingTxUsd(t));}
function purchaseCostUsd(item){return num(item?.costUsd ?? item?.costByn);}
function safetyIconHtml(size=25){return state.safety.iconImage?`<span class="safe-icon-art"><img class="custom-category-icon" src="${esc(state.safety.iconImage)}" alt=""></span>`:icon(state.safety.icon||'shield',size);}
function safetyProgressText(){return num(state.safety.amountUsd)>=num(state.safety.goalUsd)?formatUsd(state.safety.amountUsd):`${formatUsd(state.safety.amountUsd)} / ${formatUsd(state.safety.goalUsd)}`;}
function giftBalanceByn(){return giftCredit(state);}
function giftPinnedRank(item){return (state.gifts.recipients||[]).indexOf(item.recipient)===0?0:(state.gifts.recipients||[]).indexOf(item.recipient)===1?1:2;}
const dashboardDefaults=['savings','payments','pet','purchases'];
const navDefaults=[
  {id:'home',icon:'home',label:'Главная'},
  {id:'month',icon:'calendar',label:'Месяц'},
  {id:'food',icon:'utensils',label:'Еда'},
  {id:'savings',icon:'piggy',label:'Накопления'},
  {id:'payments',icon:'money',label:'Платежи'},
  {id:'pet',icon:'paw',label:'Питомец'},
  {id:'purchases',icon:'bag',label:'Покупки'}
];
const settingsControlDefault={id:'settings',icon:'settings',label:'Настройки'};
function menuIconItem(id){
  return id==='settings'?settingsControlDefault:navDefaults.find(x=>x.id===id);
}
function sectionLabels(){
  state.settings.sectionLabels=state.settings.sectionLabels&&typeof state.settings.sectionLabels==='object'?state.settings.sectionLabels:{};
  return state.settings.sectionLabels;
}
function sectionLabel(id){
  const item=navDefaults.find(x=>x.id===id);
  return sectionLabels()[id]||item?.label||id;
}
function setSectionLabel(id,name){
  const item=navDefaults.find(x=>x.id===id), value=String(name||'').trim();
  if(!item||!value)return;
  if(value===item.label)delete sectionLabels()[id];else sectionLabels()[id]=value;
  const linkedCategory=state.categories?.find(c=>c.id===id&&['food','pet'].includes(c.kind));
  if(linkedCategory)linkedCategory.name=value;
}
function mandatoryLabels(){
  state.settings.mandatoryLabels=state.settings.mandatoryLabels&&typeof state.settings.mandatoryLabels==='object'?state.settings.mandatoryLabels:{};
  return state.settings.mandatoryLabels;
}
function mandatoryLabel(id){
  return mandatoryLabels()[id]||({housing:'Квартира'}[id]||id);
}
function setMandatoryLabel(id,name){
  const value=String(name||'').trim(), defaults={housing:'Квартира'};
  if(!value)return;
  if(value===defaults[id])delete mandatoryLabels()[id];else mandatoryLabels()[id]=value;
}
function dashboardCards(){
  state.settings.dashboardCards=Array.isArray(state.settings.dashboardCards)?state.settings.dashboardCards:[...dashboardDefaults];
  state.settings.dashboardCards=state.settings.dashboardCards.filter((id,index,arr)=>isDashboardCardAvailable(id)&&arr.indexOf(id)===index);
  return state.settings.dashboardCards;
}
function dashboardCategoryKey(id){return `cat:${id}`;}
function dashboardCategoryId(key){return String(key||'').startsWith('cat:')?String(key).slice(4):'';}
function isDashboardCardAvailable(id){
  if(dashboardDefaults.includes(id))return true;
  const categoryId=dashboardCategoryId(id);
  return !!categoryId&&!!state.categories?.some(c=>c.id===categoryId&&c.visible);
}
function navIconSettings(){
  state.settings.navIcons=state.settings.navIcons&&typeof state.settings.navIcons==='object'?state.settings.navIcons:{};
  return state.settings.navIcons;
}
function navItems(){
  state.settings.navItems=Array.isArray(state.settings.navItems)?state.settings.navItems:['home','month','savings','pet','purchases'];
  for(const id of ['home'])if(!state.settings.navItems.includes(id))state.settings.navItems.unshift(id);
  return state.settings.navItems.filter(id=>navDefaults.some(item=>item.id===id));
}
function showNavLabels(){
  if(typeof state.settings.navLabels!=='boolean')state.settings.navLabels=true;
  return state.settings.navLabels;
}
function appearanceSettings(){
  state.settings.appearance=state.settings.appearance&&typeof state.settings.appearance==='object'?state.settings.appearance:{};
  return state.settings.appearance;
}
function safeHex(value,fallback){return /^#[0-9a-f]{6}$/i.test(String(value||''))?value:fallback;}
const THEME_PRESETS = {
  lime:{label:'Лайм',description:'Как в референсе',accent:'#c5ec63',bg:'#f0f6e7',card:'#ffffff',ink:'#20251f',muted:'#66705f',dark:'#202820',onDark:'#f6faee',line:'#dfe6d5',soft:'#e5eddb',success:'#426221',red:'#b6323d',redSoft:'#fce7e9',warning:'#845314',warningSoft:'#fff0d5'},
  mint:{label:'Мята',description:'Свежая и спокойная',accent:'#9de3c3',bg:'#edf6f0',card:'#ffffff',ink:'#20312c',muted:'#5b7167',dark:'#1c3029',onDark:'#f1fbf6',line:'#d5e6dc',soft:'#deeee5',success:'#286348',red:'#af3544',redSoft:'#fce7ec',warning:'#80591c',warningSoft:'#fcf0d9'},
  lilac:{label:'Лаванда',description:'Мягкий фиолетовый',accent:'#d0b9f5',bg:'#f3eff9',card:'#ffffff',ink:'#2e273c',muted:'#71667f',dark:'#2c2438',onDark:'#faf5ff',line:'#e4dcec',soft:'#ebe2f4',success:'#4d6360',red:'#b02e4f',redSoft:'#fbe5ed',warning:'#80541b',warningSoft:'#fff0d9'},
  peach:{label:'Персик',description:'Тёплая палитра',accent:'#ffc69a',bg:'#fbf2e9',card:'#fffdf9',ink:'#382b23',muted:'#796959',dark:'#332a24',onDark:'#fff7ee',line:'#ebdfd3',soft:'#f4e6d8',success:'#526638',red:'#af3434',redSoft:'#fbe5e1',warning:'#805517',warningSoft:'#fff0cf'},
  sky:{label:'Небо',description:'Прохладный голубой',accent:'#b0d8ff',bg:'#edf3fa',card:'#ffffff',ink:'#243141',muted:'#60738a',dark:'#202d3d',onDark:'#f1f7ff',line:'#dce5ef',soft:'#e0ebf6',success:'#326953',red:'#b3324c',redSoft:'#fce5ed',warning:'#805618',warningSoft:'#fff0d7'},
  sand:{label:'Песок',description:'Сдержанная и нейтральная',accent:'#ded4b5',bg:'#f4f2eb',card:'#fffefa',ink:'#302f29',muted:'#706e61',dark:'#2d2e28',onDark:'#faf9f0',line:'#e3dfd2',soft:'#eae6da',success:'#526039',red:'#aa3740',redSoft:'#f8e6e5',warning:'#795821',warningSoft:'#f8edda'}
};
Object.assign(THEME_PRESETS,{
  sage:{...THEME_PRESETS.sand,label:'Тёплый шалфей',description:'Олива, сливки и тёплый зелёный',accent:'#c5d4a5',bg:'#f4f3e9',card:'#fffef8',ink:'#30392b',muted:'#66705d',dark:'#344232',line:'#dfe3d3',soft:'#e7ebdb',success:'#4f6738'},
  rose:{...THEME_PRESETS.peach,label:'Роза и олива',description:'Пудровый розовый с зеленью',accent:'#eab9c4',bg:'#faf0f1',card:'#fffafb',ink:'#3d3035',muted:'#78636b',dark:'#354336',line:'#ebdce0',soft:'#f1e1e6',success:'#4c643b'},
  stone:{...THEME_PRESETS.sand,label:'Серый кашемир',description:'Тёплый серый и фисташка',accent:'#c6d7ad',bg:'#f0efec',card:'#fcfbf8',ink:'#343733',muted:'#696e66',dark:'#353a36',line:'#dddfd8',soft:'#e5e8df',success:'#50633f'},
  butter:{...THEME_PRESETS.sand,label:'Матча и сливки',description:'Масляный жёлтый и матча',accent:'#f1dc97',bg:'#f7f5e9',card:'#fffef7',ink:'#37432e',muted:'#6b735d',dark:'#3d4c32',line:'#e2e5cf',soft:'#e9eedb',success:'#53672f'},
  cherry:{...THEME_PRESETS.peach,label:'Вишнёвое молоко',description:'Вишня, молочный и розовый',accent:'#f0b7c4',bg:'#fcf1ee',card:'#fffaf6',ink:'#492c35',muted:'#80656d',dark:'#592536',line:'#eedce0',soft:'#f4e0e6',success:'#596946'},
  plum:{...THEME_PRESETS.lilac,label:'Нефрит и слива',description:'Приглушённая зелень и слива',accent:'#b4d1bd',bg:'#eff4ef',card:'#fbfdf9',ink:'#39313d',muted:'#6c706b',dark:'#392b40',line:'#dce6dc',soft:'#e1ebe1',success:'#3d6551'},
  checkerRed:{...THEME_PRESETS.sand,label:'Шахматы · красный',description:'Чёрно-белый и вишнёвый',accent:'#b92d45',onAccent:'#ffffff',bg:'#f4f1ed',card:'#fffefa',ink:'#262422',muted:'#706964',dark:'#242322',onDark:'#fffaf5',line:'#e2dcd6',soft:'#eee7e0',success:'#47633e',checker:true},
  checkerPink:{...THEME_PRESETS.lilac,label:'Шахматы · розовый',description:'Чёрно-белый и bubblegum',accent:'#f2a8ce',bg:'#fbf1f7',card:'#fffafd',ink:'#302730',muted:'#796675',dark:'#29252b',onDark:'#fff7fc',line:'#eadce6',soft:'#f3e1ed',success:'#45644c',checker:true}
});
const APPROVED_THEME={label:'Светлый ежедневник',accent:'#eed9e1',bg:'#fffaf4',card:'#fffefb',ink:'#54404a',muted:'#7b6873',dark:'#845969',onDark:'#fffafb',line:'#e9dedc',soft:'#f9edf1',success:'#845969',red:'#975263',redSoft:'#f9e9ee',warning:'#845969',warningSoft:'#f9edf1'};
function selectedTheme(){return APPROVED_THEME;}
function applyAppearance(){
  if(!state?.settings)return;
  const a=appearanceSettings(),t=selectedTheme(),root=document.documentElement;
  const tokens={bg:t.bg,card:t.card,text:t.ink,heading:t.ink,muted:t.muted,subtle:t.muted,line:t.line,'line-strong':t.line,
    green:t.accent,'green-dark':t.success,'green-soft':t.soft,'green-tint':t.bg,blue:t.ink,'blue-soft':t.soft,'blue-line':t.line,
    lavender:t.soft,peach:t.soft,orange:t.warning,'orange-soft':t.warningSoft,'orange-line':t.warning,
    red:t.red,'red-soft':t.redSoft,'red-line':t.red,grey:t.muted,'grey-soft':t.soft,
    'icon-frame':t.soft,'icon-frame-line':t.line,dark:t.dark,'on-dark':t.onDark,'on-accent':t.onAccent||t.ink,'surface-soft':t.soft};
  Object.entries(tokens).forEach(([key,value])=>root.style.setProperty(`--${key}`,value));
  root.dataset.theme='receipt';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content','#19131f');
  document.querySelector('link[rel="icon"]')?.setAttribute('href',a.appIcon||'./icons/lifie-pig-32.png');
  document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href',a.appIcon||'./icons/lifie-pig-180.png');
}
function navItemIconHtml(item,size=21){
  const custom=navIconSettings()[item.id]||{};
  if(custom.image)return `<img class="custom-nav-icon" src="${esc(custom.image)}" alt="">`;
  return icon(custom.icon||item.icon,size);
}
const quickActionOptions=[
  {value:'expense',label:'Расход'},{value:'month',label:'Бюджет'},
  {value:'savings',label:'Отложить'},{value:'gifts',label:'Подарки'},
  {value:'payments',label:'Платежи'},{value:'pet',label:'Питомец'},
  {value:'purchases',label:'Покупки'},{value:'food',label:'Еда'}
];
function quickActionIds(){
  const defaults=['expense','month','savings','gifts'];
  return defaults.map((fallback,index)=>quickActionOptions.some(o=>o.value===state.settings.quickActions?.[index])?state.settings.quickActions[index]:fallback);
}
function freeAfterPlans(period){
  return liveFreeBalance(state,period);
}

function moneyActionTone(period){const free=freeAfterPlans(period);return free<0?'negative':free>0?'positive':'zero';}
function reconcileSpendable(period,target,options){
  return reconcileFreeBalance(state,period,target,options);
}
function renderQuickActions(){
  $('#homeQuickActions').innerHTML='';
  $('#editQuickActionsBtn').hidden=true;
  const button=$('#navExpenseBtn'),tone=moneyActionTone(currentPeriod());
  button.dataset.tone=tone;
  button.setAttribute('aria-label','Записать расход или отложить деньги. '+({positive:'Есть свободные деньги',zero:'Всё запланировано',negative:'По планам не хватает денег'}[tone]));
  button.innerHTML='<span class="nav-symbol" aria-hidden="true"><span class="money-minus"></span></span>'+(showNavLabels()?'<small>Деньги</small>':'');
}
function expensePickerModal(){
  const period=currentPeriod(),categories=orderedMonthCategories(period);
  openModal('Деньги',[],null);
  $('#modalBackdrop').classList.add('expense-picker-modal');
  const mandatory=[{id:'housing',name:mandatoryLabel('housing')}];
  if(mandatorySections(period).includes('payment'))mandatory.push({id:'payment',name:sectionLabel('payments')});
  $('#modalBody').innerHTML=`<button type="button" class="money-menu-button save-money-choice" data-picker-save><span>Отложить</span></button><h3 class="expense-picker-label">− Траты</h3><div class="expense-picker-list" role="group" aria-label="Категории трат">${mandatory.map(c=>`<button type="button" class="money-menu-button" data-picker-mandatory="${c.id}">${esc(c.name)}</button>`).join('')}${categories.map(c=>`<button type="button" class="money-menu-button" data-picker-category="${esc(c.id)}">${categoryIconHtml(c,22)}<span>${esc(categoryCaption(c))}</span></button>`).join('')}</div>`;
  $('#modalBody').onclick=e=>{
    if(e.target.closest('[data-picker-save]')){savingsModal('deposit');return;}
    const category=e.target.closest('[data-picker-category]');if(category){quickExpenseModal(category.dataset.pickerCategory);return;}
    const mandatory=e.target.closest('[data-picker-mandatory]');if(mandatory)mandatoryExpenseModal(mandatory.dataset.pickerMandatory);
  };
  $('#modalBody [data-picker-save]').focus();
}
function mandatoryExpenseModal(kind){
  if(!['housing','payment'].includes(kind))return;
  const period=currentPeriod(),name=kind==='payment'?sectionLabel('payments'):mandatoryLabel(kind);
  openModal('Трата · '+name,[{name:'amount',label:'Сумма, BYN',type:'money',whole:kind==='payment',min:0.01,required:true}],async values=>{
    const amount=kind==='payment'?wholePayment(values.amount):roundMoney(num(values.amount));if(amount<=0){toast('Введи сумму расхода');return;}
    let linkedId='';
    if(kind==='housing')period.mandatory.housingSpent=roundMoney(num(period.mandatory.housingSpent)+amount);
    else{let payment=state.payments.find(item=>item.periodKey===period.key&&num(item.paid)<num(item.planned))||state.payments.find(item=>item.periodKey===period.key);if(!payment){payment={id:uid(),periodKey:period.key,planned:0,paid:0};state.payments.push(payment);}payment.paid=roundMoney(num(payment.paid)+amount);linkedId='payment:'+payment.id;}
    recordAccountDelta(-amount,{type:'expense',date:todayISO(),periodKey:period.key,categoryId:'mandatory:'+kind,linkedId,note:name});
    await commit();closeModal();
  },{submitLabel:'Учесть расход'});
}
function quickActionsModal(){
  const ids=quickActionIds();
  openModal('Кружки на главной',ids.map((id,index)=>({name:'slot'+index,label:`Кружок ${index+1}`,type:'select',value:id,options:quickActionOptions})),async values=>{
    const selected=ids.map((_,index)=>values['slot'+index]);
    if(selected.some(id=>!quickActionOptions.some(o=>o.value===id)))return;
    if(new Set(selected).size!==selected.length){toast('Выбери разные действия для кружков');return;}
    state.settings.quickActions=selected;await commit();closeModal();
  });
}

function sharedSectionIconHtml(id,size=22){
  const linkedCategory=state.categories?.find(category=>category.id===id);
  if(linkedCategory)return categoryIconHtml(linkedCategory,size);
  const item=navDefaults.find(x=>x.id===id);
  return item?navItemIconHtml(item,size):icon(id,size);
}

async function commit(render=true,{undoable=true,petReaction=undoable,deferWelcome=false}={}){
  // A skipped first setup can be resumed until the first manual save.
  if(deferWelcome)state.settings.welcomeDeferred=true;
  else delete state.settings.welcomeDeferred;
  const snapshot=cloneState(state);
  pendingCommits++;
  const pending=saveQueue.then(async()=>{
    await saveState(snapshot);
    const previous=committedState;
    if(undoable&&previous)undoState=cloneState(previous);
    committedState=snapshot;
    if(render)renderAll();
    // Feedback is cosmetic and must never fail or retry a successful save.
    if(petReaction&&typeof document!=='undefined'){
      try{
        const cue=$('#petCue');
        if(cue?.replaceChildren){const scene=mascotSavedReaction(previous,snapshot,todayISO());if(scene)playGardenPet(scene);}
      }catch{}
    }
  });
  saveQueue=pending.catch(()=>{});
  try{await pending;}catch(error){
    if(error?.code==='storage-conflict'&&!storageConflictDraft)showStorageConflict(snapshot,error.message);
    else if(error?.code==='storage-conflict')showStorageConflict(snapshot);
    else toast('Не удалось сохранить изменения. Скачай резервную копию в настройках.');
    throw error;
  }finally{pendingCommits--;}
}
async function undoLastAction(){
  if(undoing)return;
  undoing=true;
  try{
    await saveQueue;
    if(!undoState){toast('Пока нечего отменять');return;}
    state=cloneState(undoState);
    normalizeState();
    const restoredKey=periodKeyForDate(new Date(),state.settings);
    if(restoredKey!==observedCurrentPeriodKey)selectedPeriodKey=foodPeriodKey=observedCurrentPeriodKey=restoredKey;
    ensurePeriod(state,restoredKey);
    await commit(true,{undoable:false});
    undoState=null;
    renderAll();toast('Последнее действие отменено');
  }finally{undoing=false;}
}
function toast(message){const el=$('#toast');el.textContent=message;el.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>{el.hidden=true},2600);}
function warnUnsavedConflict(event){
  if(storageConflictDraft){event.preventDefault();event.returnValue='';}
}
function showStorageConflict(snapshot,reason='Данные изменились в другом окне.'){
  storageConflictDraft=cloneState(snapshot);
  try{
    sessionStorage.setItem(CONFLICT_DRAFT_KEY,JSON.stringify(storageConflictDraft));
    window.removeEventListener('beforeunload',warnUnsavedConflict);
  }catch{if(typeof window!=='undefined')window.addEventListener('beforeunload',warnUnsavedConflict);}

  if(typeof document==='undefined'||typeof document.createElement!=='function')return;
  let dialog=$('#storageConflictDialog');
  if(!dialog){
    dialog=document.createElement('dialog');dialog.id='storageConflictDialog';
    dialog.style.cssText='max-width:min(90vw,360px);padding:20px;border-radius:20px;border:1px solid #55415e;background:#2c2334;color:#fff4fb;margin:auto';
    dialog.setAttribute('aria-labelledby','storageConflictTitle');
    dialog.innerHTML='<h2 id="storageConflictTitle">Данные изменились в другом окне</h2><p>Несохранённые изменения не перезаписали новые данные. Скачай их отдельным файлом перед открытием свежей версии.</p><div style="display:grid;gap:8px"><button type="button" class="primary-button" data-conflict-download>Скачать черновик</button><button type="button" class="secondary-button" data-conflict-reload>Открыть свежую версию</button></div><p style="font-size:13px">Черновик нужен для сравнения; он не заменяет свежую копию.</p>';
    dialog.dataset.downloaded='false';
    dialog.addEventListener('cancel',event=>event.preventDefault());
    dialog.querySelector('[data-conflict-download]').addEventListener('click',()=>{
      const payload=cloneState(storageConflictDraft),blob=new Blob([JSON.stringify({kind:'delishki-conflict-draft',exportedAt:new Date().toISOString(),payload},null,2)],{type:'application/json'});
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='delishki-unsaved-draft-'+todayISO()+'.json';a.click();URL.revokeObjectURL(url);
      dialog.dataset.downloaded='true';
    });
    dialog.querySelector('[data-conflict-reload]').addEventListener('click',()=>{
      // Keep local draft until user explicitly chooses to proceed. No merge or
      // replacing the newer profile is performed in this window.
      if(dialog.dataset.downloaded!=='true'&&!confirm('Открыть свежую версию без скачивания черновика?'))return;
      try{sessionStorage.removeItem(CONFLICT_DRAFT_KEY);}catch{}
      storageConflictDraft=null;
      window.removeEventListener('beforeunload',warnUnsavedConflict);
      location.reload();
    });
    document.body.append(dialog);
  }
  dialog.dataset.downloaded='false';
  dialog.querySelector('#storageConflictTitle').textContent=reason;
  if(!dialog.open)dialog.showModal();
}
function restoreStorageConflictDraft(){
  try{
    const draft=JSON.parse(sessionStorage.getItem(CONFLICT_DRAFT_KEY)||'null');
    if(draft)showStorageConflict(draft);
  }catch{}
}


let paymentViewPeriod='';
let gardenReturnScreen='dashboard';
function setScreen(id){
  personalController?.leave();
  document.querySelector('.order-done')?.click();
  if(id==='month')id='home';
  if(!['life','settings'].includes(id))lifeSection='home';
  activeScreen=id;
  if(id==='dashboard'&&$('#petCue'))$('#petCue').hidden=true;
  $$('.screen').forEach(el=>el.classList.toggle('active',el.id===id));
  $$('.bottom-nav button').forEach(el=>el.classList.toggle('active',el.dataset.nav===id));
  const overlay=['food','gifts','payments','settings'].includes(id);
  $('#settingsBtn').hidden=overlay;
  $('#settingsBtn').setAttribute('aria-label',activeScreen==='life'&&lifeSection==='activity'?'Настройки активности':'Настройки');
  $('#closeOverlayBtn').hidden=!overlay;
  const titles={home:sectionLabel('home'),month:sectionLabel('month'),savings:sectionLabel('savings'),pet:sectionLabel('pet'),purchases:sectionLabel('purchases'),food:sectionLabel('food'),gifts:'Подарки',payments:sectionLabel('payments'),settings:'Настройки'};
  $('#screenTitle').textContent=titles[id]||'';
  renderAll();
  window.scrollTo({top:0,behavior:'instant'});
}
function openOverlay(id){if(id==='settings')gardenReturnScreen=activeScreen;setScreen(id);}
function closeOverlay(){setScreen(activeScreen==='settings'?gardenReturnScreen:lifeSection==='home'?'home':'life');}

const GARDEN_COMPANION_ENABLED=false;
const GARDEN_SECTIONS=[{id:'dashboard',title:'Главная',icon:'home'},{id:'finance',title:'Финансы',icon:'wallet'},{id:'activity',title:'Активность',icon:'dumbbell'},{id:'personal',title:'Моё',icon:'bookmark'}];
const GARDEN_FINANCE_SCREENS=['home','food','savings','payments','purchases','pet','gifts'];
function gardenLineIcon(name,size=20){return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]||iconPaths.wallet}</svg>`;}
function gardenCompanionState(free,hasActivity=true){
 if(free<0)return {mood:'sleepy',tag:'Расходы выше бюджета',title:'Проверь остаток.',copy:'На запланированные расходы не хватает денег.',note:'Проверь обязательные платежи и уточни остаток.'};
 if(!hasActivity)return {mood:'happy',tag:'Бюджет ещё не настроен',title:'Настрой финансы.',copy:'Укажи доходы и обязательные платежи.',note:'После настройки появится свободный остаток.'};
 return {mood:'happy',tag:'Бюджет на месяц',title:'Свободный остаток.',copy:'Деньги на запланированные расходы учтены.',note:'Остаток обновляется после новых операций.'};
}
const GARDEN_PET_SCENES=Object.freeze({
 saving:{tag:'Звенит копилка!',copy:'Копилочка радуется новому пополнению.',effect:'●'},
 income:{tag:'День дохода',copy:'Копилочка достала купюры.',effect:'✦'},
 low:{tag:'Копилочке нужна забота',copy:'На все планы пока не хватает денег. Копилочка заглянула в копилку.',effect:'…'},
 gym:{tag:'Копилочка тоже в зале',copy:'Два подъёма гантелей. И ещё один!',effect:'✦'},
 goal:{tag:'Цель накоплений достигнута',copy:'Флажок в копилке и конфетти!',effect:'✦'},
 habit:{tag:'Плюс звёздочка',copy:'Копилочка отметила привычку в ежедневнике.',effect:'★'},
 task:{tag:'Дело сделано',copy:'Копилочка отметила дело стрелочкой в блокноте.',effect:'✓'},
 menu:{tag:'Меню готово',copy:'Копилочка надела фартук и пробует с ложки.',effect:'﹏'},
 rest:{tag:'Чайная пауза',copy:'Копилочка греет копытца о чашку чая.',effect:'﹏'}
});
let gardenPetReaction='',gardenPetReactionUntil=0,gardenPetReactionTimer,gardenPetCueTimer,gardenPetLastDay='',gardenPetPreviewScene='';
function gardenPetStatus(period,free){
 const day=todayISO();
 gardenPetLastDay=day;
 const scene=gardenPetPreviewScene||(Date.now()<gardenPetReactionUntil&&gardenPetReaction?gardenPetReaction:mascotDayScene(state,period,free,day));
 const base=gardenCompanionState(free,periodIncome(period)!==0||free!==0||periodSpentTotal(state,period)>0);
 const info=GARDEN_PET_SCENES[scene];
 return {note:base.note,scene,mood:scene==='low'?'sleepy':'happy',tag:info.tag,copy:info.copy};
}
function refreshGardenPetDay(){
 const root=$('#gardenHome'),hero=root?.querySelector?.('.fg-hero');
 if(!hero)return;
 const period=currentPeriod(),status=gardenPetStatus(period,freeAfterPlans(period));
 root.dataset.room=mascotRoomForDay(gardenPetLastDay);
 if(hero.dataset.petScene===status.scene)return;
 hero.dataset.petScene=status.scene;root.dataset.mood=status.mood;
 hero.querySelector('.fg-pig-art').dataset.pigPose=status.scene;
 hero.querySelector('.fg-scene-effect').textContent=GARDEN_PET_SCENES[status.scene].effect;
 hero.querySelector('[data-pet-state]').textContent=status.tag+' '+status.copy;
}
function playGardenPet(scene){
 if(!GARDEN_COMPANION_ENABLED)return;
 if(!Object.hasOwn(GARDEN_PET_SCENES,scene))return;
 gardenPetReaction=scene;gardenPetReactionUntil=Date.now()+9500;
 clearTimeout(gardenPetReactionTimer);
 gardenPetReactionTimer=setTimeout(()=>{gardenPetReaction='';if(activeScreen==='dashboard')refreshGardenPetDay();},9600);
 const cue=$('#petCue');
 clearTimeout(gardenPetCueTimer);
 if(activeScreen==='dashboard'){cue.hidden=true;refreshGardenPetDay();return;}
 const art=document.createElement('span'),message=document.createElement('span');
 art.className='fg-pig-art fg-pet-cue-art';art.dataset.pigPose=scene;art.setAttribute('aria-hidden','true');
 message.textContent=GARDEN_PET_SCENES[scene].tag;
 cue.replaceChildren(art,message);cue.dataset.petScene=scene;cue.hidden=false;
 gardenPetCueTimer=setTimeout(()=>{cue.hidden=true;},3950);
}

function gardenMainSection(){
 const screen=activeScreen==='settings'?gardenReturnScreen:activeScreen;
 return screen==='life'?(['personal','monthPlanner'].includes(lifeSection)?'personal':lifeSection):GARDEN_FINANCE_SCREENS.includes(screen)?'finance':'dashboard';
}
const boardItems={
  menu:['Меню','meal'],
  dashboard:['Главная','home'],finance:['Финансы','wallet'],activity:['Активность','dumbbell'],
  personal:['Моё','book'],pet:['Питомец','paw'],wishlist:['Вишлист','bag'],savings:['Накопления','coin'],history:['Операции','card']
};
const boardOptions={cards:['activity','wishlist','pet','savings','history'],menu:['activity','pet','personal','wishlist','savings','history','menu']};
const widgetViews={
  finance:['Обзор месяца','Только баланс'],activity:['Неделя','Список занятий'],
  wishlist:['Первое желание','Три желания'],pet:['В конверте','Бюджет месяца'],
  savings:['Общая сумма','За месяц'],history:['Последняя операция','Три операции']
};
const sportIcons={
  pulse:'Пульс',heartbeat:'Сердце с пульсом',heartline:'Контур сердца',rings:'Кольца активности',bolt:'Молния',flame:'Огонёк',
  shoe:'Кроссовок',dumbbell:'Гантель',flower:'Цветок',clover:'Клевер',moon:'Месяц',butterfly:'Бабочка'
};
const sportDays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
function boardState(){
  return state.life?.organizer??defaultOrganizer();
}
function validOrganizer(data){
  if(data==null)return true;
  if(data.views!=null&&(typeof data.views!=='object'||Array.isArray(data.views)||
    !Object.entries(data.views).every(([id,index])=>Object.hasOwn(widgetViews,id)&&Number.isInteger(index)&&index>=0&&index<widgetViews[id].length)))return false;
  const unique=list=>Array.isArray(list)&&new Set(list).size===list.length;
  if(!Object.entries(boardOptions).every(([key,allowed])=>unique(data[key])&&data[key].every(x=>allowed.includes(x)))||data.menu.length>3)return false;
  return Array.isArray(data.types)&&unique(data.types.map(t=>t?.id))&&data.types.every(t=>
    t&&typeof t.id==='string'&&!!t.id&&typeof t.title==='string'&&t.title.trim()&&typeof t.icon==='string'&&Object.hasOwn(sportIcons,t.icon)&&
    Number.isInteger(t.frequency)&&t.frequency>=1&&t.frequency<=7&&t.days&&typeof t.days==='object'&&!Array.isArray(t.days)&&
    Object.entries(t.days).every(([date,on])=>/^\d{4}-\d\d-\d\d$/.test(date)&&typeof on==='boolean'&&toISODate(new Date(date+'T12:00:00'))===date));
}
let boardBusy=false,sportOffset=0;
async function saveBoard(change){
  if(boardBusy)return false;
  const next=structuredClone(boardState());
  change(next);
  if(!validOrganizer(next))return false;
  boardBusy=true;
  const life=lifeData(),previous=life.organizer;
  life.organizer=next;
  try{await commit(true,{petReaction:false});return true;}
  catch{if(previous)life.organizer=previous;else delete life.organizer;renderAll();return false;}
  finally{boardBusy=false;}
}
function calendarVisible(board){
  return board.menu.includes('activity')||board.cards.includes('activity');
}
function toggleMenuTab(id){
  const menu=boardState().menu;
  if(!menu.includes(id)&&menu.length>=3){
    boardLayoutDialog(id);
    return;
  }
  return saveBoard(b=>{
    if(b.menu.includes(id))b.menu=b.menu.filter(item=>item!==id);
    else b.menu.push(id);
  });
}
function toggleCalendar(){
  return saveBoard(b=>{
    if(calendarVisible(b)){
      b.menu=b.menu.filter(id=>id!=='activity');
      b.cards=b.cards.filter(id=>id!=='activity');
    }else{
      if(b.menu.length<3)b.menu.push('activity');
      b.cards.push('activity');
    }
  });
}
function sportWeek(offset=0,now=new Date()){
  const start=new Date(now.getFullYear(),now.getMonth(),now.getDate()-(now.getDay()+6)%7+7*offset,12);
  return sportDays.map((_,j)=>{const d=new Date(start);d.setDate(d.getDate()+j);return toISODate(d);});
}
function sportRange(dates){
  const first=new Date(dates[0]+'T12:00:00'),last=new Date(dates[6]+'T12:00:00');
  const label=d=>d.toLocaleDateString('ru-RU',{month:'long',day:'numeric'});
  return (first.getMonth()===last.getMonth()?first.getDate():label(first))+'–'+label(last);
}
function upsertSport(board,id,values,dates){
  const old=board.types.find(t=>t.id===id);
  const title=values.title.trim();
  if(!title||board.types.some(t=>t.id!==id&&t.title.toLowerCase()===title.toLowerCase()))return false;
  const entry={id,title,icon:values.sportIcon,frequency:Number(values.frequency),days:{...old?.days}};
  dates.forEach((d,j)=>{
    if(values['day'+j])entry.days[d]??=false;
    else delete entry.days[d];
  });
  if(old)Object.assign(old,entry);else board.types.push(entry);
  return true;
}
function boardArt(key){
  if(key==='meal')return '<img class="db-art" src="./icons/universal/01-navigation/food.png" alt="">';
  const month={flower:3,clover:4,moon:11,butterfly:5}[key];
  if(month)return `<img class="db-art" src="./assets/months/${month}.png" alt="">`;
  return `<img class="db-art" src="./assets/board/${key}.png" alt="">`;
}
function boardButton(action,content,cls='',attrs=''){
  return `<button type="button" class="${cls}" data-board="${esc(action)}" ${attrs}>${content}</button>`;
}
function dbIcon(action,key,label){
  return boardButton(action,gardenLineIcon(key,19),'db-icon',`aria-label="${esc(label)}"`);
}
function sportSessions(d){
  return boardState().types.flatMap((t,i)=>Object.hasOwn(t.days,d)?[{t,i}]:[]);
}
function sportRibbon(dates){
  const today=todayISO();
  return `<div class="db-days">${dates.map((d,j)=>{
    const sessions=sportSessions(d),count=sessions.length;
    const attr=d===today?'aria-current="date"':'';
    const date=`<small>${sportDays[j]}</small><b>${Number(d.slice(-2))}</b>`;
    if(!count)return `<div class="db-day" ${attr}>${date}<i aria-hidden="true"></i></div>`;
    const {t,i}=sessions.find(({t})=>t.days[d])||sessions[0];
    const label=new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
    const content=date+boardArt(t.icon);
    if(count===1)return boardButton(`mark:${i}:${d}`,content,'db-day db-mark',
      `${attr} aria-pressed="${t.days[d]}" aria-label="${esc(t.title)}, ${label}"`);
    const status=sessions.every(({t})=>t.days[d])?'done':sessions.some(({t})=>t.days[d])?'partial':'open';
    return boardButton('sessions:'+d,content+`<span aria-hidden="true">${count}</span>`,'db-day db-mark',
      `${attr} data-status="${status}" aria-haspopup="dialog" aria-label="${label}, занятий: ${count}. ${esc(sessions.map(({t})=>t.title+(t.days[d]?' ✓':'')).join(', '))}"`);
  }).join('')}</div>`;
}
function sportDayDialog(date){
  const title=new Date(date+'T12:00:00').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
  const sessions=sportSessions(date);
  const draft=new Map(sessions.map(({t})=>[t.id,t.days[date]]));
  openModal(title[0].toUpperCase()+title.slice(1),[],async()=>{
    if(sessions.every(({t})=>draft.get(t.id)===t.days[date]))return closeModal();
    if(await saveBoard(b=>{
      for(const t of b.types)if(draft.has(t.id)&&Object.hasOwn(t.days,date))t.days[date]=draft.get(t.id);
    }))closeModal();
  },{submitLabel:'Готово'});
  const body=$('#modalBody');
  body.innerHTML=`<div class="db-editor db-daily">${sessions.map(({t},i)=>boardButton(
    'session:'+i,boardArt(t.icon)+`<span>${esc(t.title)}</span>`+gardenLineIcon('check',18),
    'db-mark db-type',`aria-pressed="${t.days[date]}"`
  )).join('')}</div>`;
  body.onclick=event=>{
    const button=event.target.closest('.db-daily [data-board]');
    if(!button)return;
    event.stopPropagation();
    const {t}=sessions[button.dataset.board.split(':')[1]];
    draft.set(t.id,!draft.get(t.id));
    button.setAttribute('aria-pressed',String(draft.get(t.id)));
  };
}
function boardTicket(id,title,detail){
  return `<button type="button" class="db-pass" data-garden-open="${id}"><span><small>${boardItems[id][0]}</small><strong>${esc(title)}</strong>${detail?`<span>${esc(detail)}</span>`:''}</span><span>${boardArt(boardItems[id][1])}</span></button>`;
}
function boardList(id,rows,empty){
  return `<button type="button" class="db-listcard" data-garden-open="${id}">
    <span class="db-listhead">${boardArt(boardItems[id][1])}<b>${boardItems[id][0]}</b>${gardenLineIcon('chevronRight',15)}</span>
    ${rows.length?rows.map(([name,value])=>`<span class="db-listrow"><span>${esc(name)}</span><b>${esc(value)}</b></span>`).join(''):`<small>${empty}</small>`}
  </button>`;
}
function sportList(dates){
  const entries=dates.flatMap((date,j)=>boardState().types.map((t,i)=>!Object.hasOwn(t.days,date)?'':boardButton(
    'mark:'+i+':'+date,boardArt(t.icon)+`<b>${esc(t.title)}</b><small>${sportDays[j]}, ${Number(date.slice(-2))}</small>`,
    'db-mark db-session',`aria-pressed="${t.days[date]}"`
  )).filter(Boolean));
  return entries.join('')||'<small class="db-quiet">На этой неделе свободно</small>';
}
function boardWidget(id,info,variant=boardState().views?.[id]||0){
  const period=currentPeriod();
  if(id==='finance'){
    const month=Number(period.key.slice(5,7));
    const loc=['январе','феврале','марте','апреле','мае','июне','июле','августе','сентябре','октябре','ноябре','декабре'][month-1];
    return `<button class="db-wallet ${variant?'db-compact':''}" type="button" data-garden-open="finance" aria-label="Финансы · ${MONTHS_RU[month-1]} · ${esc(info.free)}">
      <span><small>${info.rescueActive?'Свободно до выплаты':'Свободно в '+loc}</small><strong class="${info.freeNegative?'negative-number':''}">${esc(info.free)}</strong></span><img src="./assets/months/${month}.png" alt="">
    </button>
    ${info.firstPlanNote?`<small style="display:block;text-align:center;padding:6px 0">${esc(info.firstPlanNote)}</small>`:''}
    ${info.shortfall||''}<div class="db-pay"><button type="button" data-expense-picker>${gardenLineIcon('minus')}Расход</button><button type="button" data-diary-income>${gardenLineIcon('plus')}Доход</button></div>
    ${variant?'':`<div class="db-stats">${[[info.spent,'Потрачено'],[info.remaining,info.rescueActive?'Обязательные платежи':'Ещё по плану'],[info.income,'Доходы']].map(([value,label])=>`<div><b>${esc(value)}</b><small>${label}</small></div>`).join('')}</div>`}`;
  }
  if(id==='activity'){
    const dates=sportWeek();
    return `<section class="db-calendar"><button type="button" data-garden-open="activity"><b>Активность</b><span>${sportRange(dates)}</span>${gardenLineIcon('chevronRight',15)}</button>${variant?sportList(dates):sportRibbon(dates)}</section>`;
  }
  if(id==='wishlist'){
    const wishes=state.purchases.filter(p=>p.priority==='wish'&&!p.completed),wish=wishes[0];
    if(variant)return boardList(id,wishes.slice(0,3).map(w=>[w.name,formatUsd(purchaseCostUsd(w))]),'Здесь появятся первые три желания');
    return boardTicket(id,wish?.name||'Мои желания',wish?formatUsd(purchaseCostUsd(wish)):'');
  }
  if(id==='pet'){
    const category=categoryById('pet'),e=category&&envelopeSummary(period,category);
    if(variant)return boardList(id,e?[['Выделено',formatByn(e.allocated)],['Потрачено',formatByn(e.spent)],['Осталось',formatByn(e.remaining)]]:[],'Конверт пока пуст');
    return boardTicket(id,e?formatByn(e.remaining):'Питомец',e?'В конверте':'');
  }
  if(id==='savings'){
    if(!variant)return boardTicket(id,info.savings,'В копилке');
    const s=savingsMonthPlan(state,period.key),fmt=s.currency==='usd'?formatUsd:formatByn;
    return boardList(id,[['План на месяц',fmt(s.plan)],['Внесено',fmt(s.actual)]],'');
  }
  const entries=monthOperations(period);
  const label=t=>t.note||categoryById(t.categoryId)?.name||dateLabel(t.date)||'Операция';
  if(variant)return boardList(id,entries.slice(0,3).map(t=>[label(t),formatByn(t.deltaByn)]),'В этом месяце операций пока нет');
  return boardTicket(id,entries.length?label(entries[0]):'История операций',entries.length?formatByn(entries[0].deltaByn):'');
}
function diaryDashboardHtml(info){
  return `<div class="db-board">
    ${boardWidget('finance',info)}${paydayButton()}
    <div class="db-heading"><h2>Под рукой</h2>${boardButton('layout','Настроить '+gardenLineIcon('sliders',16))}</div>
    ${boardState().cards.map(id=>boardWidget(id,info)).join('')}
  </div>`;
}
function boardNav(){
  const tabs=['dashboard','finance',...boardState().menu];
  const screen=activeScreen==='settings'?gardenReturnScreen:activeScreen;
  const selected=screen==='purchases'&&purchaseTab==='wish'?'wishlist':screen==='home'&&$('.account-history-disclosure')?.open?'history':screen;
  const current=tabs.includes(selected)?selected:gardenMainSection();
  return tabs.map(key=>`<button type="button" data-garden-open="${key}" ${key===current?'aria-current="page"':''}>${boardArt(boardItems[key][1])}<small>${boardItems[key][0]}</small></button>`).join('');
}
function openGardenSection(section){
  if(section==='menu'){openMealPlanner();return;}
  if(section==='monthPlanner'){switchLife('monthPlanner');return;}
  if(section==='activity')sportOffset=0;
  if(['activity','personal'].includes(section)){switchLife(section);return;}
  if(section==='dashboard'){setScreen('dashboard');return;}
  if(!['finance','pet','savings','wishlist','history'].includes(section))return;
  selectedPeriodKey=currentPeriod().key;
  if(section==='wishlist'){purchaseTab='wish';setScreen('purchases');return;}
  if(section==='pet'||section==='savings'){setScreen(section);return;}
  const history=$('.account-history-disclosure');
  history.open=section==='history';
  setScreen('home');
  if(history.open)requestAnimationFrame(()=>history.scrollIntoView({block:'start'}));
  else void maybeAskCarryover();
}
function renderGardenShell(){
  document.body.classList.add('garden-interface');
  $('#primaryNav').innerHTML=boardNav();
  const finance=$('#financeSectionNav');finance.hidden=activeScreen==='pet'||!GARDEN_FINANCE_SCREENS.includes(activeScreen);
  if(finance.hidden)finance.innerHTML='';
  if(!finance.hidden)finance.innerHTML=[['home','Обзор'],['savings','Копилка'],['purchases','Покупки'],['payments','Платежи'],['pet',sectionLabel('pet')],['gifts','Подарки']].map(([id,title])=>`<button type="button" data-finance-screen="${id}" ${activeScreen===id?'aria-current="page"':''}>${esc(title)}</button>`).join('');
  const board=boardState(),showCalendar=calendarVisible(board);
  for(const id of ['pet','personal']){
    $('#'+id+'Switch').setAttribute('aria-checked',String(board.menu.includes(id)));
  }
  $('#calendarSwitch').setAttribute('aria-checked',String(showCalendar));
  $('#interfaceSoundSwitch')?.setAttribute('aria-checked',String(interfaceSoundEnabled()));
  $('#calendarSetup').hidden=!showCalendar;
  const directory=$('#settingsDirectory');
  if(directory)directory.hidden=board.menu.includes('personal');
  const date=$('#boardDate');
  if(date){date.hidden=activeScreen!=='dashboard';date.textContent=new Date().toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'long'});}
  const tab=finance.querySelector?.('[aria-current]');
  if(tab)finance.scrollLeft=Math.max(0,tab.offsetLeft-finance.offsetLeft+tab.offsetWidth-finance.clientWidth+6);
  if(activeScreen==='dashboard')$('#gardenHome').innerHTML=diaryDashboardHtml(diaryDashboardSummary());
}

let seasonalPigCleanup=null,seasonalPigMonth=0,seasonalPigSound=false,seasonalPigHintDismissed=false;
const seasonalPigHintKey='delishki-pig-rescue-hint-v1';
function hideSeasonalPigHint(){
 seasonalPigHintDismissed=true;
 if(DEMO_STAGE===null)try{localStorage.setItem(seasonalPigHintKey,'1')}catch{}
 const hint=$('#seasonalPigHint');if(hint)hint.hidden=true;
}
function renderSeasonalPigHint(){
 const hint=$('#seasonalPigHint');if(!hint)return;
 let learned=seasonalPigHintDismissed;
 if(DEMO_STAGE===null)try{learned=learned||localStorage.getItem(seasonalPigHintKey)==='1'}catch{}
 hint.hidden=activeScreen!=='home'||learned;
 const close=hint.querySelector?.('button');if(close)close.onclick=hideSeasonalPigHint;
}
const interfaceSoundKey='delishki-interface-sound-v1';
function interfaceSoundEnabled(){try{return localStorage.getItem(interfaceSoundKey)==='1';}catch{return false;}}
function setInterfaceSound(enabled){try{localStorage.setItem(interfaceSoundKey,enabled?'1':'0');}catch{} $('#interfaceSoundSwitch')?.setAttribute('aria-checked',String(enabled));}
let interfaceAudio=null;
const interfaceAnimations=new WeakMap();
function interfaceBounce(button){
 if(!button?.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||button.classList?.contains('seasonal-pig'))return;
 try{
  interfaceAnimations.get(button)?.cancel();
  const animation=button.animate([
   {scale:'0.92',offset:0},
   {scale:'1.045',offset:.43},
   {scale:'0.985',offset:.72},
   {scale:'1',offset:1}
  ],{duration:320,easing:'cubic-bezier(.22,.75,.3,1)'});
  interfaceAnimations.set(button,animation);
 }catch{}
}
function playInterfaceTap(button){
 if(!interfaceSoundEnabled())return;
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  interfaceAudio=interfaceAudio||new Audio();const ctx=interfaceAudio;ctx.resume?.().catch(()=>{});
  const t=ctx.currentTime;
  const key=button?.dataset?.rescueAct?.startsWith('key:'),close=button?.getAttribute?.('aria-label')?.toLowerCase().includes('закрыть');
  const tone=(frequency,end,dur,volume,delay=0,type='sine')=>{
   const start=t+delay,o=ctx.createOscillator(),g=ctx.createGain();o.type=type;
   o.frequency.setValueAtTime(frequency,start);o.frequency.exponentialRampToValueAtTime(end,start+dur);
   g.gain.setValueAtTime(.001,start);g.gain.exponentialRampToValueAtTime(volume,start+.007);g.gain.exponentialRampToValueAtTime(.001,start+dur);
   o.connect(g);g.connect(ctx.destination);o.start(start);o.stop(start+dur+.01);
  };
  if(key){tone(680,330,.065,.044);tone(1350,660,.037,.014,.006);}
  else if(close){tone(440,205,.105,.055);tone(760,360,.065,.018,.009);}
  else{tone(530,245,.13,.075);tone(920,540,.065,.026,.008);tone(660,970,.09,.028,.055);}
 }catch{}
}
function nextRescueDate(period){
 const today=todayISO(),saved=period.rescuePlan?.nextDate||period.firstPlan?.nextDate;
 if(saved&&saved>=today)return saved;
 if(state.settings.salaryMode==='manual')return '';
 const date=toISODate(periodStart(shiftPeriodKey(period.key,1),state.settings));return date>=today?date:'';
}
function openBudgetRescue(){
 if(document.getElementById('budgetRescue'))return;
 const period=currentPeriod(),key=period.key,forecast=financialMonthForecast(state,key);
 if(activeScreen==='home'&&selectedPeriodKey!==key){selectedPeriodKey=key;renderAll();}
 mountBudgetRescue({cashEstimate:rescueActualCash(state,period),dueEstimate:forecast.rescueActive?forecast.rescueDue:null,savingsByn:Math.max(0,savingsBalanceByn(state)),nextDate:nextRescueDate(period),onSave:async answers=>{
  const before=cloneState(state);
  try{applyBudgetRescue(state,key,answers);await commit(true,{petReaction:false,deferWelcome:!!state.settings.welcomeDeferred});toast('План обновлён');}
  catch(error){state=before;renderAll();throw error;}
 }});
}
async function stopBudgetRescue(){
 const period=currentPeriod();if(!period.rescuePlan)return;
 if(!confirm('Вернуться к обычному плану? Уточнённые остатки и история останутся.'))return;
 const before=cloneState(state);delete period.rescuePlan;
 try{await commit(true,{petReaction:false,deferWelcome:!!state.settings.welcomeDeferred});}
 catch(error){state=before;renderAll();throw error;}
}
function renderSeasonalPig(cover,month){
 if(!cover?.querySelector||!cover.insertAdjacentHTML)return;
 renderSeasonalPigHint();
 const existing=cover.querySelector('#seasonalPigBtn'),sound=interfaceSoundEnabled();
 if(activeScreen!=='home'){seasonalPigCleanup?.();seasonalPigCleanup=null;existing?.remove();seasonalPigMonth=0;return;}
 if(existing&&seasonalPigMonth===month&&seasonalPigSound===sound)return;
 seasonalPigCleanup?.();existing?.remove();cover.insertAdjacentHTML('beforeend',seasonalPigHtml(month));
 seasonalPigMonth=month;seasonalPigSound=sound;
 seasonalPigCleanup=bindSeasonalPig(cover.querySelector('#seasonalPigBtn'),()=>{hideSeasonalPigHint();openBudgetRescue();},{soundEnabled:sound});
}
function renderRescueSummary(period){
 const panel=$('#budgetRescueSummary'),home=$('#home');if(!panel?.classList||!home?.classList)return;
 const row=financialMonthForecast(state,period.key),active=!!row.rescueActive;
 home.classList.toggle('rescue-active',active);panel.hidden=!active;
 if(!active){panel.innerHTML='';return;}
 if($('#weekCard'))$('#weekCard').hidden=true;
 const date=period.rescuePlan.nextDate,when=date?'До '+dateLabel(date):'До следующей выплаты';
 panel.innerHTML=`<div class="rescue-summary-head"><b>План Б</b><span>${esc(when)}</span></div><strong>${row.spendable<0?'Не хватает '+formatByn(-row.spendable):formatByn(row.spendable)+' свободно'}</strong><small>Деньги сейчас ${formatByn(rescueActualCash(state,period))} · обязательные платежи ${formatByn(row.rescueDue)}</small><div class="rescue-summary-actions"><button type="button" data-rescue-edit>Уточнить план</button><button type="button" data-rescue-stop>Вернуться к обычному плану</button></div>`;
 panel.querySelector('[data-rescue-edit]').onclick=openBudgetRescue;
 panel.querySelector('[data-rescue-stop]').onclick=stopBudgetRescue;
}

function firstPlanNote(period){
 const date=period.firstPlan?.nextDate,amount=period.firstPlan?.nextAmountByn;
 const upcoming=!!date&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&date>=todayISO();
 const parts=[];
 if(upcoming)parts.push('Следующая выплата '+parseISODate(date).toLocaleDateString('ru-RU',{day:'numeric',month:'long'}));
 if((upcoming||!date)&&Number.isFinite(amount)&&amount>0)parts.push('Ожидается '+formatByn(amount)+' · не в балансе');
 return parts.join(' · ');
}
function diaryDashboardSummary(){
 const period=currentPeriod(),next=state.payments.filter(p=>p.periodKey>=period.key&&num(p.planned)>num(p.paid)).sort((a,b)=>a.periodKey.localeCompare(b.periodKey)||String(a.dueDate||'').localeCompare(String(b.dueDate||'')))[0];
 const spent=periodExpenses(state,period),forecast=financialMonthForecast(state,period.key);
 const usd=savingsBalanceUsd(state),byn=savingsBalanceByn(state);
 return {rescueActive:forecast.rescueActive,firstPlanNote:forecast.rescueActive?'План Б · '+(period.rescuePlan.nextDate?'до '+dateLabel(period.rescuePlan.nextDate):'до выплаты'):firstPlanNote(period),income:formatByn(forecast.received),free:formatByn(forecast.spendable),freeNegative:forecast.spendable<0,spent:formatByn(spent),remaining:formatByn(forecast.remaining),shortfall:forecast.rescueActive?'':shortfallHtml(forecast),periodTitle:periodTitle(period.key),date:new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long'}),savings:usd?`${formatByn(byn)} · ${formatUsd(usd)}`:formatByn(byn),next:next?{title:next.title||'Платёж',date:next.dueDate?dateLabel(next.dueDate):periodTitle(next.periodKey),amount:formatByn(paymentDue(next))}:null};
}
function diaryIncomeModal(){
 openModal('Новый доход',[{name:'amount',label:'Сумма, BYN',type:'money',min:0.01,required:true},{name:'date',label:'Дата',type:'date',required:true,value:todayISO()},{name:'note',label:'Комментарий'}],async v=>{
  if(!Number.isFinite(v.amount)||v.amount<=0||!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||Number.isNaN(Date.parse(v.date)))return;
  const before=cloneState(state),period=ensurePeriod(state,accountPeriodKey(v.date)),oldExtra=num(period.extraIncome);
  period.extraIncome=roundMoney(oldExtra+v.amount);
  const tx=recordAccountDelta(v.amount,{type:'income',date:v.date,periodKey:period.key,note:v.note?.trim()||'Доход',linkedId:`income:${period.key}`});
  if(tx)Object.assign(tx,{previousSalary:num(period.salary),previousExtraIncome:oldExtra,salaryDelta:0,extraIncomeDelta:v.amount,extraIncomeDate:v.date});
  try{await commit();closeModal();}catch(error){state=before;renderAll();throw error;}
 });
}

function gardenHeroHtml(status){
 return `<section class="fg-hero" data-pet-scene="${status.scene}" aria-label="Домик финансового питомца">
      <div class="fg-room">
        <div class="fg-window" aria-hidden="true"><span></span></div><div class="fg-light" aria-hidden="true"></div><div class="fg-wall-line" aria-hidden="true"></div>
        <div class="fg-pot" aria-hidden="true"><span></span><i></i><b></b></div><div class="fg-picture" aria-hidden="true">☼</div>
        <div class="fg-floor" aria-hidden="true"></div><div class="fg-rug" aria-hidden="true"></div><div class="fg-shadow" aria-hidden="true"></div>
        <div class="fg-spark fg-spark-one" aria-hidden="true">✦</div><div class="fg-spark fg-spark-two" aria-hidden="true">✧</div><div class="fg-spark fg-spark-three" aria-hidden="true">✦</div>
        <div class="fg-pig-position"><button type="button" class="fg-pig" data-garden-pig aria-label="Погладить Копилочку">
          <span class="fg-pig-motion"><span class="fg-pig-art" data-pig-pose="${status.scene}" aria-hidden="true"></span>
          <span class="fg-pig-glint" aria-hidden="true">✧</span></span>
          <span class="fg-scene-effect" aria-hidden="true">${GARDEN_PET_SCENES[status.scene].effect}</span>
          <span class="fg-tap-fx" aria-hidden="true"></span>
        </button></div>
        <span class="fg-pig-status" role="status" data-pig-reply></span>
      </div>
      <span class="fg-pet-sr" role="status" data-pet-state>${esc(status.tag)} ${esc(status.copy)}</span>
    </section>`;
}

const gardenPigTimers=new WeakMap();
// Each tuple gives the glyph, origin (%) within the pose, travel (px),
// and delay. The press layer is separate from the idle art and its loops.
const GARDEN_TAP_HEARTS=[
 ['heart','♥',26,48,-46,-46,0],['heart','♥',74,42,43,-35,55],['heart','♥',60,28,21,-40,110]
];
const GARDEN_TAP_EFFECTS={
 rest:GARDEN_TAP_HEARTS,
 gym:GARDEN_TAP_HEARTS,
 menu:GARDEN_TAP_HEARTS,
 saving:[GARDEN_TAP_HEARTS[0],['star','★',72,61,44,-49,55],GARDEN_TAP_HEARTS[2],['star','★',28,67,-36,-15,125]],
 income:[['dollar','$',34,60,-53,-13,0],['dollar','$',64,60,55,-38,30],
  ['dollar','$',49,60,-32,-69,50],['dollar','$',40,62,-60,-47,105],['dollar','$',57,65,56,1,118]],
 low:[['tear','',39,49,0,20,0],['tear','',56,47,1,19,125],
  ['tear','',39,49,-1,23,330],['tear','',56,47,1,23,445]],
 goal:[['confetti','',36,32,-50,37,0],['confetti','',78,30,44,52,28],['confetti','',44,22,-33,41,38],
  ['confetti','',65,24,46,16,75],['confetti','',46,33,-16,48,90],['confetti','',75,28,56,33,125],
  ['confetti','',49,22,18,53,145],['confetti','',32,34,-35,50,175],['confetti','',60,26,34,40,142]],
 habit:[['star','★',61,69,55,-45,15],['star','★',63,70,42,-10,75],
  ['star','★',42,68,-49,-38,80],['star','★',55,67,-29,-57,155]],
 task:[['formula','x² + y²',25,43,-43,-35,0],['formula','√x',75,39,42,-36,65],
  ['formula','πr²',57,22,12,-42,110],['formula','∑',23,60,-54,-16,140],
  ['formula','a + b = c',76,59,45,-8,160]]
};
function greetGardenPig(button){
 const home=button.closest('#gardenHome');
 const scene=button.closest('[data-pet-scene]')?.dataset.petScene||'rest';
 const reply=home?.querySelector('[data-pig-reply]');
 const layer=button.querySelector('.fg-tap-fx');
 if(!layer)return;
 const fragments=document.createDocumentFragment();
 const particles=Object.hasOwn(GARDEN_TAP_EFFECTS,scene)?GARDEN_TAP_EFFECTS[scene]:GARDEN_TAP_HEARTS;
 particles.forEach(([kind,glyph,x,y,dx,dy,delay],i)=>{
  const particle=document.createElement('span');
  particle.className='fg-tap-particle';
  particle.dataset.kind=kind;
  particle.textContent=glyph;
  for(const [name,value] of Object.entries({
   '--x':x+'%','--y':y+'%','--dx':dx+'px','--dy':dy+'px','--lag':delay+'ms',
   '--turn':(i%2?-1:1)*(kind==='confetti'?135:10)+'deg',
   '--size':(kind==='formula'?14+(i%3)*2:14+(i%3)*3)+'px'
  }))particle.style.setProperty(name,value);
  fragments.append(particle);
 });
 clearTimeout(gardenPigTimers.get(button));
 layer.replaceChildren(fragments);
 // For tears keep the sad pose still enough that the drops track the face.
 // The existing idle animation otherwise runs continuously under the tap effect.
 button.classList.toggle('fg-pig-cry',scene==='low');
 button.classList.remove('fg-pig-greet');
 if(scene==='income'){void button.offsetWidth;button.classList.add('fg-pig-greet');}
 gardenPigTimers.set(button,setTimeout(()=>{
  layer.replaceChildren();
  button.classList.remove('fg-pig-cry','fg-pig-greet');
  gardenPigTimers.delete(button);
 },1450));
 if(reply)reply.textContent=scene==='low'?'Копилочка рада, что ты рядом!':'Хрю! Копилочка рада тебя видеть.';
}

function statusClass(value){return value<0?'negative':value===0?'neutral':'positive';}
function budgetToneClass(plan,available){return available<0?'card-negative':num(plan)>0&&available<=num(plan)*0.2?'card-warning':'';}
function budgetValueClass(plan,available){return available<0?'negative-number':num(plan)>0&&available<=num(plan)*0.2?'warning-number':'';}
function periodSpentDigest(period){
  const rows=[];
  const add=(name,spent)=>{const value=roundMoney(num(spent));if(value>0)rows.push({name,spent:value});};
  add(mandatoryLabel('housing'),mandatoryEnvelope(period,'housing',num(period.mandatory.housingPlan),num(period.mandatory.housingSpent)).spent);
  add(sectionLabel('payments'),mandatoryEnvelope(period,'payment',periodPaymentPlan(state,period.key),periodPaymentsPaid(state,period.key)).spent);
  state.categories.forEach(category=>{
    add(categoryCaption(category),envelopeSummary(period,category).spent);
  });
  Object.entries(period.categoryBudgets).filter(([id])=>!categoryById(id)).forEach(([,budget])=>add(budget.archivedName||'Удаленная категория',num(budget.spent)+num(budget.archivedExtra)));
  rows.sort((a,b)=>b.spent-a.spent);
  const total=roundMoney(rows.reduce((sum,row)=>sum+row.spent,0));
  return rows.length?`Потрачено сейчас: ${formatByn(total)} · ${rows.map(row=>`${row.name} ${formatByn(row.spent)}`).join(' · ')}`:'Потрачено сейчас: 0 BYN · пока без расходов по категориям';
}
function renderHome(){
  const p=selectedPeriod(),isCurrent=p.key===currentPeriod().key;
  const foodCategory=state.categories.find(c=>c.kind==='food');
  const weekPlan=envelopeSummary(p,foodCategory).remaining;
  $('#dailyActions').hidden=!isCurrent;
  const salaryNote=$('#receiptSalaryNote'),manual=state.settings.salaryMode==='manual';
  salaryNote.hidden=!isCurrent||(manual&&!canStartSalaryMonth());
  if(manual)salaryNote.innerHTML=isCurrent?paydayButton():'';
  else salaryNote.textContent='До зарплаты — '+pluralDays(daysToNextSalary(new Date(),state.settings));
  $('#dailySummary').hidden=!isCurrent;
  $('#carryoverBtn').hidden=!(isCurrent&&state.settings.carryoverStartPeriod&&p.key>state.settings.carryoverStartPeriod&&!p.carryoverConfirmed);
  $('#weekPlan').textContent=formatByn(weekPlan);
  $('#weekCard span').textContent=`${sectionLabel('food')} · осталось на месяц`;
  $('#weekCard').classList.toggle('card-negative',weekPlan<0);
  renderHomeInfo(p);
  const digestText=periodSpentDigest(p), digestTrack=$('#spendDigest');
  digestTrack.innerHTML='<span></span>';
  digestTrack.querySelector('span').textContent=digestText;
  digestTrack.querySelector('span').dataset.repeat=digestText;
  $('#weekCard').hidden=activeScreen!=='home'||!isCurrent||!monthCategoryIds(p).includes(foodCategory.id);
}

function metric(label,value,fieldHtml=''){return `<div class="metric"><span>${label}</span>${fieldHtml||`<strong>${value}</strong>`}</div>`;}
function categoryColorStyle(color){
  const hex=safeHex(color,selectedTheme().soft);
  const rgb=[1,3,5].map(offset=>parseInt(hex.slice(offset,offset+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const luminance=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
  return `background:${hex};color:${luminance<.25?'var(--on-dark)':'var(--text)'}`;
}
function categoryIconHtml(category,size=22){return category.iconImage?`<img class="custom-category-icon" src="${category.iconImage}" alt="">`:icon(category.icon,size);}
const envelopePin = '<span class="envelope-pin" role="img" aria-label="Закреплено"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m15 3 6 6-3 1-4 5v3l-8-8h3l5-4zM9 15l-6 6"/></svg></span>';
function receiptNumbers(plan,spent,remaining){
  return [plan,spent,remaining].map(value=>`<span class="receipt-number ${value<0?'negative-number':''}">${num(value).toLocaleString('ru-RU',{maximumFractionDigits:2})}</span>`).join('');
}
function isEnvelopeFullySpent(period,id){return (period.spentEnvelopeIds||[]).includes(id);}
function setEnvelopeFullySpent(period,id,checked){
  const ids=period.spentEnvelopeIds||[];
  if(checked===ids.includes(id))return;
  period.spentEnvelopeIds=checked?[...ids,id]:ids.filter(value=>value!==id);
  if(checked)(period.envelopeClosedOn??={})[id]=periodOperationDate(period);
  else if(period.envelopeClosedOn)delete period.envelopeClosedOn[id];
}
function envelopeSpentToggle(period,id){
  if(categoryById(id)?.kind==='food')return '<span>Потрачено</span>';
  return `<label class="envelope-spent-toggle"><input type="checkbox" data-envelope-full-spent="${esc(id)}" data-envelope-period="${esc(period.key)}" ${isEnvelopeFullySpent(period,id)?'checked':''} aria-label="Вся сумма конверта потрачена"><span>Потрачено</span></label>`;
}
function displayedPeriodSpent(period){return periodExpenses(state,period);}
function envelopeView(e){
  const result={allocated:e.allocated,planned:e.planned,spent:e.spent,remaining:e.remaining};
  if(e.fullySpent)Object.assign(result,{fullySpent:true,actualSpent:e.actualSpent});
  return result;
}
function mandatoryEnvelope(period,kind){
  const view=envelopeView(mandatoryBudget(state,period,kind));
  if(kind==='payment'){
    for(const field of ['allocated','planned','spent'])view[field]=wholePayment(view[field]);
    if(view.remaining<0)view.remaining=-wholePayment(-view.remaining);
  }
  return view;
}
function shortfallHtml(row){
  const notes=[];
  if(row.paymentShortfall)notes.push('Не выделено на платежи '+formatByn(row.paymentShortfall));
  if(row.savingsShortfall)notes.push('До плана накоплений '+formatByn(row.savingsShortfall));
  if(row.goalShortfall)notes.push('До цели Копилочки '+formatByn(row.goalShortfall));
  return notes.length?`<small class="goal-gap">${notes.join(' · ')}</small>`:'';
}
function monthFreePath(data,currentKey,selectedKey){
  const first=selectedKey<currentKey?selectedKey:currentKey;
  const rows=financialForecast(data,selectedKey,first);
  const start=rows.findIndex(row=>row.key===first);
  const opening=selectedKey<currentKey?rows[start].carry:rows[start].spendable;
  const steps=rows.slice(start).map((row,i)=>({
    key:row.key,change:roundMoney(row.free-(i?rows[start+i-1].free:opening))
  }));
  const final=rows.at(-1).free;
  return {opening,final,change:roundMoney(final-opening),steps};
}

function freeTimelineHtml(period,currentKey){
  const {opening,final,change,steps}=monthFreePath(state,currentKey,period.key);
  const count=steps.length,past=period.key<currentKey;
  const amount=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2});
  const signed=n=>(n>0?'+':'')+amount(n);
  const month=MONTHS_RU[Number(period.key.slice(5))-1].toLowerCase();
  const plural={one:'месяц',few:'месяца',many:'месяцев'}[new Intl.PluralRules('ru').select(count)];
  const label=count===1?'за '+month:'за '+count+' '+plural;
  const note=shortfallHtml(financialMonthForecast(state,period.key));
  const summary=`<span class="point"><b class="${opening<0?'deficit':''}">${amount(opening)}</b>${past?'В начале':'Сейчас'}</span>
    <span class="increase"><b>${signed(change)}</b><i aria-hidden="true"></i><span>${label}${count>1?'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>':''}</span></span>
    <span class="point goal"><b class="${final<0?'deficit':''}">${amount(final)}</b>${past?'Итог':'Прогноз'}</span>`;
  if(count===1)return `<div class="free-line">${summary}</div>${note}`;
  const ticks=steps.map(({key,change})=>`<span class="month-tick" aria-label="${periodTitle(key)} ${signed(change)} BYN"><b>${signed(change)}</b>${MONTHS_RU[Number(key.slice(5))-1].slice(0,3).toLowerCase()}</span>`).join('');
  return `<details class="free-path"><summary class="free-line">${summary}</summary>
    <div class="step-scroll"><div class="month-steps" aria-label="Изменения по месяцам">${ticks}</div></div></details>${note}`;
}

function pinnedMandatory(period){
  return Array.isArray(period.mandatory.pins)?period.mandatory.pins:['housing'];
}

function changePin(ids,id,pinned){
  const remaining=ids.filter(item=>item!==id);
  return pinned?[...remaining,id]:remaining;
}

function openCategoryPins(){
  const period=selectedPeriod(), mandatory=[
    {id:'housing',name:mandatoryLabel('housing')},
    ...(mandatorySections(period).includes('payment')?[{id:'payment',name:sectionLabel('payments')}]:[])
  ];
  const categories=orderedMonthCategories(period);
  const fields=[
    ...mandatory.map(({id,name})=>({name:'mandatory:'+id,label:name,type:'checkbox',value:pinnedMandatory(period).includes(id)})),
    ...categories.map(c=>({name:'category:'+c.id,label:categoryCaption(c),type:'checkbox',value:period.pinnedCategoryIds.includes(c.id)}))
  ];
  openModal('Закрепление · '+periodTitle(period.key),fields,async values=>{
    for(const {id} of mandatory)period.mandatory.pins=changePin(pinnedMandatory(period),id,values['mandatory:'+id]);
    for(const {id} of categories)period.pinnedCategoryIds=changePin(period.pinnedCategoryIds,id,values['category:'+id]);
    await commit(true,{petReaction:false});closeModal();
  });
}

function categoryPin(id,name,pinned,mandatory=false){
  return `<button type="button" class="month-pin" ${mandatory?'data-pin-mandatory':'data-pin-category'}="${esc(id)}" aria-pressed="${pinned}" aria-label="${pinned?'Открепить':'Закрепить'} категорию «${esc(name)}»">${pinned?envelopePin:''}</button>`;
}

function monthRows(period,sections){
  const pins=pinnedMandatory(period);
  const fixed=[['housing',mandatoryLabel('housing'),period.mandatory.housingPlan,period.mandatory.housingSpent]];
  if(sections.includes('payment')){
    const plan=periodPaymentPlan(state,period.key);
    fixed.push(['payment',sectionLabel('payments'),roundMoney(plan),periodPaymentsPaid(state,period.key)]);
  }
  const categories=orderedMonthCategories(period);
  return [true,false].flatMap(pinned=>[
    ...fixed.filter(([id])=>pins.includes(id)===pinned).map(([id,name,plan,spent])=>renderMandatoryCard(name,num(plan),num(spent),id)),
    ...categories.filter(c=>period.pinnedCategoryIds.includes(c.id)===pinned).map(c=>renderCategorySummary(c,period))
  ]).join('');
}


function renderMandatoryCard(name,plan,spent,kind){
  const pin=categoryPin(kind,name,pinnedMandatory(selectedPeriod()).includes(kind),true);
  const action=kind==='payment'?'data-payment-card':`data-edit-mandatory="${kind}"`,e=mandatoryEnvelope(selectedPeriod(),kind,plan,spent);
  return `<article class="receipt-item"><div class="receipt-row">${pin}<button class="receipt-name text-button" ${action}><b class="${e.allocated>0&&e.remaining<=0?'paid-in-ink':''}">${esc(name)}</b></button><span class="receipt-number"><input class="receipt-allocation" data-mandatory-allocation="${kind}" ${moneyInputAttributes(0,kind==='payment')} value="${e.allocated||''}" placeholder="${plan||'0'}" aria-label="Отложено: ${esc(name)}">${allocationRecommendation(selectedPeriod(),'mandatory:'+kind,e.allocated)}</span><span class="receipt-number ${e.remaining<0?'negative-number':''}">${e.remaining.toLocaleString('ru-RU')}</span></div></article>`;
}
function renderUtilityEnvelope(period){
  const utility=period.passThroughs?.[0];
  return `<article class="utility-receipt-action"><label class="utility-envelope"><input type="checkbox" aria-label="Коммунальные оплачены" data-utility-paid="${period.key}" ${utility?.paid?'checked':''}><span class="receipt-name"><span class="${utility?.paid?'paid-in-ink':''}">Коммунальные</span></span></label></article>`;
}
function monthCategoryIds(period){
  const food=state.categories.find(c=>c.kind==='food');
  const defaultPins=!Array.isArray(period.pinnedCategoryIds);
  if(defaultPins)period.pinnedCategoryIds=food?[food.id]:[];
  if(!Array.isArray(period.selectedCategoryIds)){
    period.selectedCategoryIds=[...state.categories].sort((a,b)=>a.order-b.order).filter(c=>{const b=categoryEnvelope(state,period,c);return b.allocated>0||b.spent>0;}).map(c=>c.id);
  }
  if(defaultPins&&food&&!period.selectedCategoryIds.includes(food.id))period.selectedCategoryIds.unshift(food.id);
  period.selectedCategoryIds=period.selectedCategoryIds.filter((id,index,ids)=>categoryById(id)&&ids.indexOf(id)===index);
  if(categoryById('gifts')&&!period.selectedCategoryIds.includes('gifts')&&birthdayItems(state,period).length)
    return [...period.selectedCategoryIds,'gifts'];
  return period.selectedCategoryIds;
}
function categoryFinished(period,category){const e=envelopeSummary(period,category);return e.allocated>0&&e.remaining<=0;}
function orderedMonthCategories(period){return monthCategoryIds(period).map(categoryById).sort((a,b)=>Number((period.pinnedCategoryIds||[]).includes(b.id))-Number((period.pinnedCategoryIds||[]).includes(a.id)));}
function moveMonthCategory(period,id,targetId){
  const ids=monthCategoryIds(period),from=ids.indexOf(id),to=ids.indexOf(targetId);
  if(from<0||to<0||from===to||(period.pinnedCategoryIds||[]).includes(id)!==(period.pinnedCategoryIds||[]).includes(targetId))return false;
  ids.splice(from,1);ids.splice(to,0,id);period.selectedCategoryIds=ids;return true;
}
function categoryDragHandle(id){
  const pinned=(selectedPeriod().pinnedCategoryIds||[]).includes(id);
  return `<div class="row-edit-tools"><button type="button" class="text-button" data-pin-category="${esc(id)}">${pinned?'Открепить':'Закрепить'}</button><button type="button" class="text-button" data-rename-budget-category="${esc(id)}">Переименовать</button><button type="button" class="category-drag-handle" data-drag-category="${esc(id)}" aria-label="Перетащить категорию; стрелки вверх и вниз меняют порядок">⠿</button></div>`;
}
function recommendedAllocation(period,id){
  const counts=new Map();
  for(let offset=1;offset<=6;offset++){
    const previous=state.periods[shiftPeriodKey(period.key,-offset)];
    if(!previous)continue;
    let amount;
    if(id.startsWith('mandatory:')){
      const kind=id.slice(10);
      const fallback=kind==='housing'?previous.mandatory.housingPlan:periodPaymentPlan(state,previous.key);
      amount=previous.envelopeAllocations?.[kind]??fallback;
      if(kind==='payment')amount=wholePayment(amount);
    }else{
      const category=categoryById(id);
      amount=category?.kind==='food'?previous.foodAllocated??foodBudget(previous).plan:previous.categoryBudgets[id]?.plan;
    }
    amount=roundMoney(num(amount));
    if(amount>0)counts.set(amount,(counts.get(amount)||0)+1);
  }
  let recommended=0,frequency=1;
  for(const [amount,count] of counts)if(count>frequency){recommended=amount;frequency=count;}
  return recommended;
}
function allocationRecommendation(period,id,allocated){
  const amount=recommendedAllocation(period,id);
  if(!amount||roundMoney(allocated)===amount)return '';
  return `<button type="button" class="allocation-recommendation" data-recommend-allocation="${esc(id)}" data-recommend-period="${esc(period.key)}" aria-label="Рекомендуется распределить ${esc(formatByn(amount))}">Рекомендуется ${formatByn(amount)}</button>`;
}
async function deleteBudgetCategory(id){
  const category=categoryById(id);
  if(!category||['food','pet'].includes(category.kind))return false;
  if(!confirm(`Удалить «${category.name}» из списка категорий во всех месяцах? История расходов сохранится.`))return false;
  if(categoryLayer?.category?.id===id)dismissCategoryLayer();
  const closed=new Map();
  for(const p of Object.values(state.periods)){
    if(isEnvelopeFullySpent(p,id)||category.kind==='gift')closed.set(p.key,categoryEnvelope(state,p,category));
  }
  state.categories=state.categories.filter(c=>c.id!==id);
  for(const period of Object.values(state.periods)){
    const budget=period.categoryBudgets[id];
    const frozen=closed.get(period.key);
    if(budget){
      if(frozen){budget.archivedExtra=roundMoney(frozen.spent-num(budget.spent));budget.archivedDebitExtra=roundMoney((frozen.budgetSpent??frozen.spent)-num(budget.spent));}
      budget.plan=0;budget.archivedName=category.name;
    }
    for(const field of ['selectedCategoryIds','pinnedCategoryIds','spentEnvelopeIds'])if(Array.isArray(period[field]))period[field]=period[field].filter(value=>value!==id);
    if(period.mandatory?.categoryIds)period.mandatory.categoryIds=period.mandatory.categoryIds.filter(value=>value!==id);
  }
  await commit();
  return true;
}
function monthCategoryPicker(draft=null){
  const period=selectedPeriod(),selected=monthCategoryIds(period),sections=mandatorySections(period);
  const categories=state.categories.filter(c=>c.kind!=='food').sort((a,b)=>a.order-b.order);
  const fields=[{name:'pinned-payment',label:sectionLabel('payments'),type:'checkbox',value:draft?.['pinned-payment']??sections.includes('payment')}];
  fields.push(...categories.map(c=>{
    const recommendation=recommendedAllocation(period,c.id);
    return {name:c.id,label:categoryCaption(c),type:'checkbox',value:draft?.[c.id]??selected.includes(c.id),help:recommendation?`Рекомендуется ${formatByn(recommendation)}`:'',deleteCategoryId:['food','pet'].includes(c.kind)?'':c.id};
  }));
  openModal('Категории месяца',fields,async values=>{
    const showPayments=values['pinned-payment']??sections.includes('payment');
    period.mandatory.sections=sections.filter(id=>id!=='payment');
    if(showPayments)period.mandatory.sections.unshift('payment');
    const retained=selected.filter(id=>categoryById(id)?.kind==='food'||(values[id]??true));
    for(const category of categories){
      const included=values[category.id]??selected.includes(category.id);
      if(included&&!retained.includes(category.id))retained.push(category.id);
      if(!included&&selected.includes(category.id)){
        setEnvelopeAllocation(period,category,0);
        setEnvelopeFullySpent(period,category.id,false);
      }
    }
    period.selectedCategoryIds=retained;
    period.pinnedCategoryIds=(period.pinnedCategoryIds||[]).filter(id=>retained.includes(id));
    await commit();closeModal();
  });
}

const homeInfoOptions=[{value:'salary',label:'Дни до зарплаты'},{value:'free',label:'Можно потратить'},{value:'planned',label:'Запланированные траты'},{value:'spent',label:'Потрачено за месяц'}];
function renderHomeInfo(period){
  const mode=state.settings.homeInfo||'salary';
  const rows={
    salary:state.settings.salaryMode==='manual'?['Финансовый месяц',periodTitle(period.key),'Зарплата в разные дни']:['До зарплаты',pluralDays(daysToNextSalary(new Date(),state.settings)),`Новый период с ${state.settings.salaryDay}-го числа`],
    free:['Можно потратить',formatByn(freeAfterPlans(period)),'После запланированных расходов'],
    planned:['Запланированные траты',formatByn(remainingPlannedOutflows(state,period)),'Ещё предстоит потратить'],
    spent:['Потрачено за месяц',formatByn(displayedPeriodSpent(period)),'По всем категориям']
  };
  const [title,value,description]=rows[mode]||rows.salary;
  $('#homeInfoEditIcon').innerHTML=icon('edit',18);$('#homeInfoTitle').textContent=title;$('#daysToSalary').textContent=value;$('#salaryMeta').textContent=description;
}
function homeInfoModal(){
  openModal('Информация на главной',[{name:'mode',label:'Что показывать в карточке',type:'select',value:state.settings.homeInfo||'salary',options:homeInfoOptions}],async values=>{
    if(!homeInfoOptions.some(option=>option.value===values.mode))return;
    state.settings.homeInfo=values.mode;await commit();closeModal();
  });
}
// The shopping list is shared across months. Only items moved into a
// period become budget checkpoints. No transfer or payment is booked.
function petShoppingHtml(period,rows){
  const month=periodTitle(period.key),closed=isEnvelopeFullySpent(period,'pet');
  const items=state.pet.shoppingList||[];
  const move=(item,back)=>`<button type="button" class="pet-move" data-pet-${back?'return':'plan'}="${esc(item.id)}" aria-label="${back?'Вернуть в список покупок':'Добавить в план · '+month} · ${esc(item.title)}">${gardenLineIcon(back?'minus':'plus',19)}</button>`;
  const name=(item,planned)=>`<button type="button" class="pet-entry" ${planned?'data-check-edit':'data-pet-edit'}="${esc(item.id)}"><span>${esc(item.title)}</span><b>${item.amount?formatByn(item.amount):''}</b></button>`;
  return `<section class="pet-shopping" data-pet-period="${period.key}" data-checkpoints="pet">
    <div class="pet-shopping-head"><h3>Список покупок</h3><button type="button" data-pet-new>Добавить</button></div>
    ${items.map(item=>`<div class="pet-shopping-row">${name(item,false)}${move(item,false)}</div>`).join('')}
    ${rows.length?`<h3>План · ${month}</h3>${rows.map(item=>`<div class="pet-shopping-row">
      <label><input type="checkbox" data-check-paid="${esc(item.id)}" aria-label="Оплачено · ${esc(item.title)}" ${item.paid?'checked':''}></label>
      ${name(item,true)}${item.paid?'':move(item,true)}</div>`).join('')}`:
      items.length?`<small>Плюс добавит покупку в план · ${month}</small>`:''}
  </section>`;
}
function planPetItem(period,id,price){
  const item=state.pet.shoppingList?.find(x=>x.id===id);
  if(!item||isEnvelopeFullySpent(period,'pet'))return false;
  const amount=price??item.amount;
  if(!Number.isFinite(amount)||amount<=0)return false;
  const budget=period.categoryBudgets.pet??={plan:0,spent:0};
  if(budget.checkpoints?.some(x=>x.id===id))return false;
  changeCheckpoint(period,categoryById('pet'),null,{id,title:item.title,amount,paid:false});
  state.pet.shoppingList=state.pet.shoppingList.filter(x=>x.id!==id);
  const ids=monthCategoryIds(period);
  if(!ids.includes('pet'))period.selectedCategoryIds.push('pet');
  return true;
}
function returnPetItem(period,id){
  const row=period.categoryBudgets.pet?.checkpoints?.find(x=>x.id===id);
  if(!row||row.paid||isEnvelopeFullySpent(period,'pet'))return false;
  const list=state.pet.shoppingList??=[];
  list.push({id:list.some(x=>x.id===id)?uid():id,title:row.title,amount:num(row.amount)});
  changeCheckpoint(period,categoryById('pet'),row,null);
  return true;
}
async function savePetShopping(change){
  const before=cloneState(state);
  if(!change())return false;
  try{await commit();return true;}
  catch{state=before;renderAll();return false;}
}
function petShoppingEditor(item){
  openModal(item?'Изменить покупку':'В список покупок',[
    {name:'title',label:'Что купить',required:true,value:item?.title||''},
    {name:'amount',label:'Стоимость, BYN',type:'money',whole:true,min:1,allowEmpty:true,placeholder:'Необязательно',value:item?.amount??''}
  ],async values=>{
    const title=values.title.trim(),amount=values.amount??null;
    if(!title||amount!==null&&(!Number.isFinite(amount)||amount<=0))return;
    if(await savePetShopping(()=>{
      const list=state.pet.shoppingList??=[];
      if(!item)list.push({id:uid(),title,amount});
      else{
        const entry=list.find(x=>x.id===item.id);
        if(!entry)return false;
        Object.assign(entry,{title,amount});
      }
      return true;
    }))closeModal();
  },{extraAction:item?{label:'Удалить из списка',handler:async()=>{
    if(!confirm('Удалить покупку из списка?'))return;
    if(await savePetShopping(()=>{
      state.pet.shoppingList=state.pet.shoppingList.filter(x=>x.id!==item.id);
      return true;
    }))closeModal();
  }}:null});
}
async function handlePetShopping(button){
  const key=button.closest('[data-pet-period]').dataset.petPeriod;
  const period=state.periods[key];
  if(!period)return;
  if(button.hasAttribute('data-pet-new'))return petShoppingEditor();
  const {petEdit,petPlan,petReturn}=button.dataset;
  const item=state.pet.shoppingList?.find(x=>x.id===(petEdit??petPlan));
  if(petEdit)return item&&petShoppingEditor(item);
  if(isEnvelopeFullySpent(period,'pet'))return toast('Конверт закрыт отметкой «Потрачено»');
  if(petReturn)return savePetShopping(()=>returnPetItem(period,petReturn));
  if(!item)return;
  const add=price=>savePetShopping(()=>planPetItem(state.periods[key],item.id,price));
  if(item.amount)return add();
  openModal(item.title,[{name:'amount',label:'Стоимость, BYN',type:'money',whole:true,min:1,required:true}],
    async values=>{if(await add(values.amount))closeModal();},{submitLabel:'В план · '+periodTitle(key)});
}
function checkpointList(period,category){
  if(!['monthly','pet'].includes(category.kind))return '';
  const rows=period.categoryBudgets[category.id]?.checkpoints||[];
  if(category.kind==='pet')return petShoppingHtml(period,rows);
  const rowHtml=r=>`<div class="checkpoint-row"><input type="checkbox" aria-label="Оплачено: ${esc(r.title)}" data-check-paid="${esc(r.id)}" ${r.paid?'checked':''}><button type="button" class="text-button checkpoint-title" data-check-edit="${esc(r.id)}">${esc(r.title)}</button><label class="inline-money-input"><input class="number-field compact" data-check-amount="${esc(r.id)}" ${moneyInputAttributes(0.01)} value="${r.amount}" aria-label="Стоимость: ${esc(r.title)}"><span>BYN</span></label></div>`;
  if(category.id==='health'){
    const planned=rows.filter(r=>!r.paid),paid=rows.filter(r=>r.paid);
    const operations=state.account.transactions.filter(t=>t.categoryId===category.id&&!t.checkpointId&&accountTransactionPeriodKey(state,t)===period.key).slice().sort((a,b)=>b.date.localeCompare(a.date));
    const spent=num(categoryBudget(period,category).spent);
    const earlier=roundMoney(spent-checkpointTotal(paid)-operations.reduce((sum,t)=>sum-num(t.deltaByn),0));
    return `<section class="health-purchases" data-checkpoints="${esc(category.id)}"><h3>Запланированные покупки · ${formatByn(checkpointTotal(planned))}</h3>${planned.map(rowHtml).join('')||'<p class="empty-state">Покупок в планах пока нет</p>'}<button type="button" data-check-add class="text-button">+ Запланировать покупку</button><h3>Оплаченные расходы · ${formatByn(spent)}</h3>${paid.map(rowHtml).join('')}${operations.map(t=>`<div class="health-expense"><span>${esc(t.note||'Расход')}<small>${dateLabel(t.date)}</small></span><b>${t.deltaByn>0?'−':''}${formatByn(Math.abs(t.deltaByn))}</b></div>`).join('')}${earlier>0?`<div class="health-expense"><span>Ранее учтённые расходы</span><b>${formatByn(earlier)}</b></div>`:''}${!paid.length&&!operations.length&&earlier<=0?'<p class="empty-state">Оплаченных расходов пока нет</p>':''}</section>`;
  }
  return `<details class="checkpoint-list" data-checkpoints="${esc(category.id)}"><summary>Список трат${rows.length?'':' · добавить'}</summary>${rows.map(rowHtml).join('')}<button type="button" data-check-add class="text-button">+ Добавить трату</button></details>`;
}
let categoryLayer=null;
function showCategoryLayer(category,period){
  if(!category)return;
  showPeriodLayer(period,{category,panel:{food:'food',gift:'gifts'}[category.kind]});
}
function showPeriodLayer(period,{category,panel}){
  if(categoryLayer)return;
  const layer=$('#categoryLayer'),body=$('#categoryLayerBody');
  const payments=panel==='payments';
  if(payments)paymentViewPeriod=period.key;
  categoryLayer={category,previous:selectedPeriodKey,food:foodPeriodKey,focus:document.activeElement};
  selectedPeriodKey=period.key;foodPeriodKey=period.key;
  $('#categoryLayerTitle').textContent=payments?sectionLabel('payments'):categoryCaption(category);
  layer.hidden=false;document.body.classList.add('category-layer-open');$('#app').inert=true;
  if(panel){const node=$('#'+panel),marker=document.createComment('category');node.before(marker);categoryLayer.marker=marker;categoryLayer.node=node;body.append(node);if(panel==='food')renderFood();}
  if(payments)renderPayments();
  if(panel==='gifts')renderGifts();
  renderCategoryLayer();
  $('#categoryLayerClose').focus({preventScroll:true});
}
function renderPaymentEnvelopeCard(period){
  const planned=periodPaymentPlan(state,period.key);
  const e=mandatoryEnvelope(period,'payment',planned,periodPaymentsPaid(state,period.key));
  return `<article class="category-card payment-envelope-card ${e.fullySpent?'spent-all-card':''}"><div class="category-budget-fields"><div class="category-budget-field"><span>Потратить в этом месяце</span><label class="inline-money-input"><input class="number-field compact" data-mandatory-allocation="payment" ${moneyInputAttributes(0,true)} value="${e.allocated||''}" placeholder="${e.planned||'0'}" aria-label="Потратить в этом месяце"><span>BYN</span></label>${allocationRecommendation(period,'mandatory:payment',e.allocated)}</div></div><div class="category-remaining"><span>Осталось</span><strong class="${e.remaining<0?'negative-number':''}">${formatByn(e.remaining)}</strong></div><div class="category-remaining">${envelopeSpentToggle(period,'mandatory:payment')}<strong>${formatByn(e.spent)}</strong></div></article>`;
}
function renderCategoryLayer(){
  if(!categoryLayer)return;
  const payments=categoryLayer.node?.id==='payments';
  const body=$('#categoryLayerBody'),category=categoryLayer.category;
  if(!payments&&!category)return;
  $('#categoryLayerTitle').textContent=payments?sectionLabel('payments'):categoryCaption(category);
  let fields=body.querySelector('[data-layer-fields]');
  if(['food','gift'].includes(category?.kind)){if(fields)fields.remove();return;}
  if(!fields){fields=document.createElement('div');fields.dataset.layerFields='';body.prepend(fields);}
  fields.innerHTML=payments?renderPaymentEnvelopeCard(selectedPeriod()):renderCategoryCard(category,selectedPeriod());
  const details=fields.querySelector('details');if(details)details.open=true;
}
function dismissCategoryLayer(){
  if(!categoryLayer)return;
  const {previous,food,node,marker,focus}=categoryLayer;categoryLayer=null;
  if(node)marker.replaceWith(node);
  $('#categoryLayerBody').replaceChildren();$('#categoryLayer').hidden=true;$('#app').inert=false;
  document.body.classList.remove('category-layer-open');selectedPeriodKey=previous;foodPeriodKey=food;
  if(node?.id==='payments'){paymentViewPeriod='';renderPayments();}else renderMonth();
  if(focus?.isConnected)focus.focus({preventScroll:true});
}
function bindCategoryLayer(){
  bindCheckpoints($('#categoryLayerBody'));
  $('#categoryLayerClose').onclick=dismissCategoryLayer;
  $('#categoryLayer').onclick=e=>{if(e.target===e.currentTarget)dismissCategoryLayer();};
  $('#categoryLayer').addEventListener('keydown',e=>{if(e.key==='Escape'&&categoryLayer&&$('#modalBackdrop').hidden){e.preventDefault();dismissCategoryLayer();}});
}
function checkpointTotal(rows,paidOnly=false){
  return roundMoney(rows.reduce((sum,row)=>sum+(!paidOnly||row.paid?num(row.amount):0),0));
}
function reconcileCheckpointBudgets(){
  let changed=false;
  for(const p of Object.values(state.periods)){
    if(p.foodAllocated==null){p.foodAllocated=foodBudget(p).plan;changed=true;}
    if(!p.envelopeAllocations){p.envelopeAllocations={housing:num(p.mandatory.housingPlan)};changed=true;}
  }
  return changed;
}
function envelopePlanItems(period,kind){
  if(kind==='gift')return giftItems(state,period);
  const pet=kind==='pet',items=state.pet.needs;
  const excluded=period[pet?'excludedPetNeedIds':'excludedGiftPlanIds']||[];
  return items.filter(item=>!excluded.includes(item.id)&&(!item.periodKey||item.periodKey===period.key));
}
function resetEnvelopePlans(period){
  for(const [kind,field] of [['pet','excludedPetNeedIds'],['gift','excludedGiftPlanIds']]){
    period[field]=[...new Set([...(period[field]||[]),...envelopePlanItems(period,kind).map(item=>item.id)])];
  }
}
function petViewPeriod(){return categoryLayer?.category?.kind==='pet'?selectedPeriod():currentPeriod();}
function envelopeSummary(period,category){
  return envelopeView(categoryEnvelope(state,period,category));
}
function setEnvelopeAllocation(period,category,amount){
  if(category.kind==='food'){period.foodAllocated=amount;period.foodAllocationEntered=true;rebalanceFoodPlan(period);}
  else if(category.kind==='gift'){const b=period.categoryBudgets[category.id]??={plan:0,spent:0};b.envelopeAllocated=amount;b.plan=amount;}
  else (period.categoryBudgets[category.id]??={plan:0,spent:0}).plan=amount;
}
function changeCheckpoint(period,category,row,next){
  const b=period.categoryBudgets[category.id];
  const oldPlan=num(row?.amount), newPlan=num(next?.amount);
  const oldSpent=row?.paid?oldPlan:0, newSpent=next?.paid?newPlan:0;
  if(category.kind==='food'){
    const date=row?.foodDate||periodOperationDate(period);
    const week=period.foodWeeks[currentWeekIndex(period.key,new Date(date+'T12:00:00'),state.settings)]||period.foodWeeks[0];

    const before=num(week.spent);
    week.spent=Math.max(0,roundMoney(before+newSpent-oldSpent));
    const delta=roundMoney(week.spent-before);
    if(delta){
      const transaction=recordAccountDelta(-delta,{type:'expense',date,periodKey:period.key,categoryId:category.id,note:next?.title||row.title});
      if(transaction)transaction.foodChanges=[{weekId:week.id,start:week.start,deltaSpent:delta}];
    }
    if(next)next.foodDate=date;
  }else{

    if(newSpent!==oldSpent){
      const transaction=setCategorySpent(period,category,roundMoney(num(b.spent)+newSpent-oldSpent));
      if(transaction){transaction.checkpointId=next?.id||row.id;transaction.note=next?.title||row.title;}
    }
  }
  if(next){
    const updated={...next,bookedPlan:newPlan,bookedSpent:newSpent};
    if(row)Object.assign(row,updated);
    else (b.checkpoints??=[]).push(updated);
  }else b.checkpoints=b.checkpoints.filter(r=>r.id!==row.id);
}
function bindCheckpoints(list=$('#categoryList')){
  function change(el,row,next){changeCheckpoint(selectedPeriod(),categoryById(el.closest('[data-checkpoints]').dataset.checkpoints),row,next);}
  function context(el){const id=el.closest('[data-checkpoints]').dataset.checkpoints;return selectedPeriod().categoryBudgets[id]??={plan:0,spent:0};}
  async function save(el){const id=el.closest('[data-checkpoints]').dataset.checkpoints;await commit();const d=[...list.querySelectorAll('[data-checkpoints]')].find(x=>x.dataset.checkpoints===id);if(d)d.open=true;}
  list.addEventListener('change',async e=>{const el=e.target.closest('[data-check-amount]');if(!el)return;const row=context(el)?.checkpoints?.find(r=>r.id===el.dataset.checkAmount);if(!row)return;if(!validateMoneyInput(el)){el.value=row.amount;el.setCustomValidity('');toast('Введи положительную сумму с точностью до копеек');return;}change(el,row,{...row,amount:parseMoney(el.value)});await save(el);});
  list.addEventListener('change',async e=>{const el=e.target.closest('[data-check-paid]');if(!el)return;const row=context(el)?.checkpoints?.find(r=>r.id===el.dataset.checkPaid);if(row){change(el,row,{...row,paid:el.checked});await save(el);}});
  list.addEventListener('click',e=>{
    const button=e.target.closest('[data-pet-new],[data-pet-edit],[data-pet-plan],[data-pet-return]');
    if(button){void handlePetShopping(button);return;}
    const el=e.target.closest('[data-check-add],[data-check-edit]');if(!el)return;const b=context(el);if(!b)return;
    const row=b.checkpoints?.find(r=>r.id===el.dataset.checkEdit);
    openModal(row?'Изменить трату':'Добавить трату',[{name:'title',label:'Что оплатить',required:true,value:row?.title||''},{name:'amount',label:'Стоимость, BYN',type:'money',min:0.01,required:true,value:row?.amount??''}],async v=>{
      if(!v.title.trim()||!Number.isFinite(v.amount)||v.amount<=0){toast('Введи название и стоимость больше нуля');return;}
      change(el,row,{...(row||{id:uid(),paid:false}),title:v.title.trim(),amount:v.amount});
      await save(el);closeModal();
    },{extraAction:row?{label:'Удалить пункт',handler:async()=>{if(!confirm('Удалить этот пункт списка трат?'))return;change(el,row,null);await save(el);closeModal();}}:null});
  });
}

function renderCategorySummary(category,period){
  const caption=categoryCaption(category),id=esc(category.id),e=envelopeSummary(period,category),pinned=(period.pinnedCategoryIds||[]).includes(category.id);
  const allocated=`<input class="receipt-allocation" data-category-plan="${id}" ${moneyInputAttributes(0)} value="${e.allocated||''}" placeholder="${e.planned||'0'}" aria-label="Всего распределено: ${esc(caption)}">`;
  return `<article class="receipt-item" data-month-category="${id}" data-category="${id}"><div class="receipt-row">${categoryPin(category.id,caption,pinned)}<button type="button" class="receipt-name text-button" data-layer-title><b class="${e.allocated>0&&e.remaining<=0?'paid-in-ink':''}">${esc(caption)}</b></button><span class="receipt-number">${allocated}${allocationRecommendation(period,category.id,e.allocated)}</span>${[e.remaining].map(v=>`<span class="receipt-number ${v<0?'negative-number':''}">${num(v).toLocaleString('ru-RU',{maximumFractionDigits:2})}</span>`).join('')}</div>${categoryDragHandle(category.id)}</article>`;
}
function renderCategoryCard(category,period){
  const e=envelopeSummary(period,category),manual=category.kind==='food'?e.allocated:num(period.categoryBudgets[category.id]?.plan);
  return `<article class="category-card ${e.fullySpent?'spent-all-card':''}">${category.id==='pet'?`<div class="pet-envelope-avatar">${petAvatar()}</div>`:''}<div class="category-budget-fields"><div class="category-budget-field"><span>Потратить в этом месяце</span><label class="inline-money-input"><input class="number-field compact" data-category-plan="${esc(category.id)}" data-envelope-period="${esc(period.key)}" ${moneyInputAttributes(0)} value="${manual||''}" placeholder="${e.planned||'0'}" aria-label="Потратить в этом месяце"><span>BYN</span></label>${manual<e.allocated?`<small>По списку ${formatByn(e.allocated)}</small>`:allocationRecommendation(period,category.id,e.allocated)}</div></div><div class="category-remaining"><span>Осталось</span><strong class="${e.remaining<0?'negative-number':''}">${formatByn(e.remaining)}</strong></div><div class="category-remaining">${envelopeSpentToggle(period,category.id)}<strong>${formatByn(e.spent)}</strong></div>${checkpointList(period,category)}</article>`;
}
let savingsViewYear=0;
function renderSavingsPlanning(){
  const el=$('#savingsPlanning');if(!el)return;
  const year=savingsViewYear||Number(selectedPeriod().key.slice(0,4)),goal=state.savingsPlanning;
  const currency=goal?.currency||'byn',format=value=>currency==='usd'?formatUsd(value):formatByn(value),actual=currency==='usd'?savingsBalanceUsd(state):savingsBalanceByn(state);
  el.innerHTML=`<div class="section-row"><h2>План накоплений</h2><button class="text-button" type="button" data-edit-savings-goal>${goal?'Изменить цель':'Добавить цель'}</button></div>${goal?`<p>${format(actual)} / ${format(goal.targetAmount)}${goal.targetDate?` · к ${dateLabel(goal.targetDate)}`:''}</p>`:''}<div class="planning-year"><button class="mini-icon" type="button" data-savings-year-shift="-1" aria-label="Предыдущий год плана">‹</button><b>${year}</b><button class="mini-icon" type="button" data-savings-year-shift="1" aria-label="Следующий год плана">›</button></div><div class="planning-table-scroll" tabindex="0" aria-label="План и факт накоплений"><table class="planning-table"><thead><tr><th>Месяц</th><th>План</th><th>Факт</th><th>Осталось</th></tr></thead><tbody>${Array.from({length:12},(_,i)=>{const key=`${year}-${String(i+1).padStart(2,'0')}`,r=savingsMonthPlan(state,key),fmt=value=>r.currency==='usd'?formatUsd(value):formatByn(value);return `<tr><th scope="row"><button type="button" class="text-button" data-edit-savings-plan="${key}" aria-label="План накоплений: ${esc(periodTitle(key))}">${esc(MONTHS_RU[i])}</button></th><td>${fmt(r.plan)}</td><td>${fmt(r.actual)}</td><td>${fmt(r.remaining)}${r.missingRate?'<small>Нужен бюджет USD</small>':''}</td></tr>`;}).join('')}</tbody></table></div>`;
}
function savingsGoalModal(){
  const g=state.savingsPlanning||{};
  openModal('Цель накоплений',[
    {name:'target',label:'Целевая сумма',type:'money',min:0,required:true,value:g.targetAmount||0},
    {name:'currency',label:'Валюта цели',type:'select',value:g.currency||'byn',options:[{value:'byn',label:'BYN'},{value:'usd',label:'USD'}]},
    {name:'date',label:'Целевая дата',type:'date',value:g.targetDate||''}
  ],async v=>{const target=parseMoney(v.target);if(!Number.isFinite(target)||target<0)throw new Error('Некорректная цель');state.savingsPlanning={...g,targetAmount:target,currency:v.currency==='usd'?'usd':'byn',targetDate:v.date||'',monthly:g.monthly||{}};await commit();closeModal();});
}
function savingsPlanModal(key){
  const r=savingsMonthPlan(state,key),stored=state.savingsPlanning?.monthly?.[key];
  openModal(`Пополнение · ${periodTitle(key)}`,[
    {name:'amount',label:'Запланировать пополнение',type:'money',min:0,required:true,value:r.plan},
    {name:'currency',label:'Валюта',type:'select',value:r.currency,options:[{value:'byn',label:'BYN'},{value:'usd',label:'USD'}]},
    {name:'budget',label:'Бюджет покупки USD, BYN',type:'money',min:0,value:stored?.budgetByn??'',help:'Только для USD. Сколько BYN планируется потратить на обмен. Сохраняет расчёт без условного курса. Это план, не совершённый перевод.'}
  ],async v=>{if(v.currency==='usd'&&num(v.amount)>0&&!(num(v.budget)>0)){toast('Для USD нужен положительный бюджет обмена в BYN');return;}setSavingsMonthPlan(state,key,{amount:v.amount,currency:v.currency,budgetByn:v.currency==='usd'?v.budget:undefined});await commit();closeModal();});
}

function renderMonth(){
  const opened=[...document.querySelectorAll('[data-receipt-category][open]')].map(el=>el.dataset.receiptCategory);
  const p=selectedPeriod();
  reconcileCheckpointBudgets();
  const sections=mandatorySections(p);
  const [year,month]=p.key.split('-').map(Number);
  const cover=$('#monthCover');
  cover.hidden=activeScreen!=='home';
  cover.setAttribute?.('data-month',String(month));
  $('#monthTitle').innerHTML=MONTHS_RU[month-1]+' <small>'+year+'</small>';
  renderSeasonalPig(cover,month);renderRescueSummary(p);
  $('#categoryList').innerHTML=monthRows(p,sections);
  // Quick utility-payment checkbox is temporarily hidden. The monthly plan and its saved payment data remain unchanged.
  $('#utilityAction').innerHTML='';
  const timeline=$('#freeTimeline');
  const keepOpen=timeline.getAttribute?.('data-period')===p.key&&timeline.querySelector('details[open]');
  timeline.setAttribute?.('data-period',p.key);
  timeline.innerHTML=freeTimelineHtml(p,currentPeriod().key);
  const path=timeline.querySelector('details');
  if(path){
    path.ontoggle=()=>{
      if(!path.open)return;
      const scroll=path.querySelector('.step-scroll');
      scroll.scrollLeft=scroll.scrollWidth;
    };
    if(keepOpen)path.open=true;
  }
  for(const el of document.querySelectorAll('[data-receipt-category]'))if(opened.includes(el.dataset.receiptCategory))el.open=true;
  const accountRows=monthOperations(p);
  $('#accountHistory').innerHTML=accountRows.length?accountRows.map(transaction=>`<article class="history-row"><span class="history-icon ${num(transaction.deltaByn)>=0?'green':'red'}">${icon(num(transaction.deltaByn)>=0?'arrowDown':'arrowUp',18)}</span><div><b class="${num(transaction.deltaByn)<0?'negative-number':''}">${num(transaction.deltaByn)>=0?'+':'−'} ${formatByn(Math.abs(num(transaction.deltaByn)))}</b><small>${esc(accountTransactionTitle(transaction))} · ${dateLabel(transaction.date)}</small></div><button class="mini-icon" ${historyDeleteAttribute(transaction)} aria-label="Удалить операцию">${icon('trash',17)}</button></article>`).join(''):'<div class="empty-state">В этом периоде пока нет новых операций по счету</div>';
}

function addFoodExpense(amount,date){
 const category=state.categories.find(c=>c.kind==='food');
 const period=ensurePeriod(state,accountPeriodKey(date));
 const week=period.foodWeeks[currentWeekIndex(period.key,new Date(date+'T12:00:00'),state.settings)]||period.foodWeeks[0];
 week.spent=roundMoney(num(week.spent)+amount);
 const transaction=recordAccountDelta(-amount,{type:'expense',date,periodKey:period.key,categoryId:category.id,note:category.name});
 transaction.foodChanges=[{weekId:week.id,start:week.start,deltaSpent:amount}];
 rebalanceFoodPlan(period);
 return transaction;
}
function foodExpenseModal(id=null,periodKey=foodPeriodKey){
 const transaction=id?state.account.transactions.find(t=>t.id===id):null;
 const category=state.categories.find(c=>c.kind==='food');
 if(id&&(!transaction||transaction.categoryId!==category.id||transaction.deltaByn>=0||transaction.checkpointId||transaction.linkedId))return;
 const period=ensurePeriod(state,periodKey);
 openModal(id?'Изменить трату на еду':'Трата на еду',[
  {name:'amount',label:'Сумма, BYN',type:'money',min:0.01,required:true,value:transaction?-transaction.deltaByn:''},
  {name:'date',label:'Дата',type:'date',required:true,value:transaction?.date||periodOperationDate(period)}
 ],async values=>{
  const amount=roundMoney(num(values.amount)),date=String(values.date||'');
  if(!Number.isFinite(amount)||amount<=0||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date){toast('Проверь сумму и дату');return;}
  const before=cloneState(state);
  if(transaction&&!deleteAccountOperation(transaction.id))return;
  const added=addFoodExpense(amount,date);
  if(transaction)added.id=transaction.id;
  try{await commit();}catch{state=before;renderAll();return;}
  closeModal();
 },{submitLabel:id?'Сохранить':'Учесть расход'});
}
function renderFood(){
 const period=ensurePeriod(state,foodPeriodKey),category=state.categories.find(c=>c.kind==='food');
 const summary=envelopeSummary(period,category);
 $('#foodMonthTitle').textContent=periodTitle(period.key);
 $('#foodMonthRange').textContent=state.settings.salaryMode==='manual'?periodTitle(period.key):formatPeriodRange(period.key,state.settings);
 const status=summary.remaining<0?'Перерасход — '+formatByn(-summary.remaining):summary.remaining===0&&summary.spent>0?'Бюджет израсходован':'';
 $('#foodTotal').innerHTML=renderCategoryCard(category,period)+(status?`<p class="food-budget-status" role="status">${esc(status)}</p>`:'')+`<button type="button" class="primary-button food-add-expense" data-food-expense>− Добавить трату</button>`;
 const rows=state.account.transactions.filter(t=>t.categoryId===category.id&&accountTransactionPeriodKey(state,t)===period.key).slice().sort((a,b)=>b.date.localeCompare(a.date));
 $('#foodHistory').innerHTML='<h3>Траты за месяц</h3>'+(rows.map(t=>`<article class="food-expense-row"><div><b>${t.deltaByn>0?'+':'−'} ${formatByn(Math.abs(t.deltaByn))}</b><small>${dateLabel(t.date)}</small></div><div class="settings-actions">${t.deltaByn<0&&!t.checkpointId&&!t.linkedId?`<button type="button" class="mini-icon" data-food-expense="${esc(t.id)}" aria-label="Изменить трату от ${esc(dateLabel(t.date))}">${icon('edit',17)}</button>`:''}<button type="button" class="mini-icon" data-delete-account-tx="${esc(t.id)}" aria-label="Удалить трату от ${esc(dateLabel(t.date))}">${icon('trash',17)}</button></div></article>`).join('')||'<p class="empty-state">Пока нет отдельных трат за этот месяц</p>');
}

function renderSavings(){
  const balance=savingsBalanceUsd(state), balanceByn=savingsBalanceByn(state);
  $('#savingsBalance').textContent=formatSavingsTotal(balance,balanceByn);
  $('#savingsEquivalent').innerHTML=balanceByn>0?`<button class="savings-alert" data-exchange-savings-byn>Обменять ${formatByn(balanceByn)} в USD</button>`:'Все накопления в USD';
  $('#safetyCard').innerHTML=`<button class="safe-icon" data-edit-safety aria-label="Изменить подушку безопасности">${safetyIconHtml()}</button><div><span>Подушка безопасности</span><strong>${safetyProgressText()}</strong><small>Отдельно от Копилочки и накоплений</small></div><button class="mini-icon" data-edit-safety aria-label="Изменить подушку безопасности">${icon('edit',16)}</button>`;
  renderSavingsPlanning();
  const rows=monthlySavingsRows(state);
  $('#monthlySavings').innerHTML=rows.length?rows.map(row=>{const net=roundMoney(row.deposited-row.withdrawn), netByn=roundMoney(row.depositedByn-row.withdrawnByn);return `<article class="monthly-row"><div><b>${periodTitle(row.period)}</b><small>${row.notes.slice(0,2).map(esc).join(' · ')||'Без комментария'}</small></div><div><span>Отложила ${formatSavingsTotal(row.deposited,row.depositedByn)}</span><span>Взяла ${formatSavingsTotal(row.withdrawn,row.withdrawnByn)}</span><strong class="${net<0||netByn<0?'negative-number':''}">${formatSavingsTotal(net,netByn)}</strong>${row.exchangedByn||row.exchangedUsd?'<small>Обменено '+formatByn(row.exchangedByn)+' → '+formatUsd(row.exchangedUsd)+'</small>':''}</div></article>`}).join(''):'<div class="empty-state">В этом разделе пока нет данных</div>';
  const visibleSavings=state.savings.filter(t=>t.opening!==true);
  $('#savingsHistory').innerHTML=visibleSavings.length?[...visibleSavings].sort((a,b)=>b.date.localeCompare(a.date)).map(t=>`<article class="history-row"><span class="history-icon ${t.type==='deposit'?'green':'red'}">${icon(t.type==='deposit'?'arrowDown':'arrowUp',18)}</span><div><b class="${t.type==='withdraw'?'negative-number':''}">${t.type==='deposit'?'+':'−'} ${formatSavingTx(t)}</b><small>${esc(t.note||'Без комментария')} · ${dateLabel(t.date)} · бюджет ${esc(periodTitle(savingsTransactionPeriodKey(state,t)))}${num(t.exchangeRate)>0&&txSavingCurrency(t)==='usd'?` · курс ${num(t.exchangeRate).toLocaleString('ru-RU')} BYN`:''}</small></div>${t.accountTransactionId||state.account.transactions.some(entry=>entry.linkedId===`savings:${t.id}`)?`<button class="mini-icon" data-saving-period="${esc(t.id)}" aria-label="Изменить месяц перевода">${icon('edit',17)}</button>`:''}<button class="mini-icon" data-delete-saving="${t.id}" aria-label="Удалить">${icon('trash',17)}</button></article>`).join(''):'<div class="empty-state">История пока пустая</div>';
}

function renderPet(){
  $('#petLegacyContent').hidden=true;
  const category=categoryById('pet');
  $('#petEnvelopeContent').innerHTML=category?renderCategoryCard(category,selectedPeriod()):'<div class="empty-state">Категория питомца не добавлена</div>';
}

function activeBirthdays(){
  return (state.gifts.birthdays||[]).filter(b=>!b.untilKey);
}
function changeBirthday(id,values){
  const fromKey=currentPeriod().key;
  const list=state.gifts.birthdays??=[];
  if(id){
    const old=list.find(b=>b.id===id&&!b.untilKey);
    if(!old)return;
    // Keep past months and their purchase links intact when the schedule changes.
    if(old.fromKey<fromKey)old.untilKey=fromKey;
    else list.splice(list.indexOf(old),1);
  }
  if(!values)return;
  if(!categoryById('gifts'))state.categories.push({...DEFAULT_CATEGORIES.find(c=>c.id==='gifts'),order:state.categories.length});
  list.push({id:id||uid(),fromKey,name:values.name.trim(),day:Number(values.day),month:Number(values.month),amountByn:num(values.amount)});
}
function birthdayList(){
  const dates=activeBirthdays().sort((a,b)=>a.month-b.month||a.day-b.day);
  openModal('Дни рождения',[],null);
  $('#modalSubmit').hidden=true;
  const body=$('#modalBody');
  body.innerHTML='<p class="field-help">Каждый год в месяце праздника появится план в «Подарках». Сумму можно указать позже.</p>'+
    dates.map(b=>{
      const text=new Date(2000,b.month-1,b.day).toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
      return '<button type="button" class="settings-row" data-birthday="'+esc(b.id)+'"><span><b>'+esc(b.name)+'</b><small>'+text+(b.amountByn?' · '+formatByn(b.amountByn):'')+'</small></span>'+icon('edit',18)+'</button>';
    }).join('')+'<button type="button" class="primary-button" data-birthday="">＋ Добавить день рождения</button>';
  body.onclick=e=>{
    const row=e.target.closest('[data-birthday]');
    if(row)birthdayEditor(row.dataset.birthday);
  };
}
function birthdayEditor(id){
  const entry=activeBirthdays().find(b=>b.id===id);
  if(id&&!entry){birthdayList();return;}
  const month=entry?.month||Number(selectedPeriod().key.slice(5));
  const days=m=>Array.from({length:new Date(2000,m,0).getDate()},(_,i)=>({value:i+1,label:i+1}));
  async function save(values){
    const before=cloneState(state);
    changeBirthday(id,values);
    try{await commit();}catch(e){state=before;renderAll();throw e;}
    birthdayList();
  }
  openModal('День рождения',[
    {name:'name',label:'У кого',value:entry?.name||'',required:true},
    {name:'month',label:'Месяц',type:'select',value:month,options:MONTHS_RU.map((label,i)=>({label,value:i+1}))},
    {name:'day',label:'День',type:'select',value:entry?.day||1,options:days(month)},
    {name:'amount',label:'На подарок, BYN',type:'money',whole:true,min:0,allowEmpty:true,placeholder:'Необязательно',value:entry?.amountByn||'',help:'Повторяется каждый год. Покупка отмечается отдельно.'}
  ],async values=>{
    if(!values.name.trim()){toast('Нужно имя или короткая подпись');return;}
    if(values.amount!=null&&(!Number.isSafeInteger(values.amount)||values.amount<0)){toast('Нужна целая сумма');return;}
    await save(values);
  },{extraAction:entry?{label:'Удалить дату',handler:async()=>{
    if(confirm('Удалить дату и будущие планы? Уже внесённые расходы сохранятся.'))await save(null);
  }}:null});
  $('#field-month').onchange=e=>{
    const day=$('#field-day'),options=days(Number(e.target.value)),value=Math.min(day.value,options.length);
    day.replaceChildren(...options.map(o=>new Option(o.label,o.value,false,o.value===value)));
  };
}
function renderGifts(){
  const period=selectedPeriod(),category=state.categories.find(c=>c.kind==='gift');
  const balance=category?envelopeSummary(period,category).remaining:0,open=envelopePlanItems(period,'gift').filter(g=>!g.completed);
  $('#giftEnvelopeContent').innerHTML=category?renderCategoryCard(category,period):'';
  $('#giftBalance').textContent=formatByn(balance);
  $('#giftSummary').textContent=isEnvelopeFullySpent(period,'gifts')?'Конверт закрыт · учтено в расходах':open.length?`Запланировано ${open.length} · нужно ${formatByn(open.reduce((s,g)=>s+num(g.costByn),0))}`:'Планов подарков пока нет';
  $('#giftPlans').innerHTML=open.length?[...open].sort((a,b)=>giftPinnedRank(a)-giftPinnedRank(b)||a.name.localeCompare(b.name)).map(g=>{
    const color=g.color||'#e4edf0', enough=balance>=num(g.costByn);
    return `<article class="gift-card ${enough?'affordable':''}" style="--gift-color:${esc(color)}">${g.imageDataUrl?`<img class="purchase-thumb" src="${g.imageDataUrl}" alt="">`:`<span class="gift-envelope" style="${categoryColorStyle(g.color)}">${icon('gift',40)}</span>`}<div><b>${esc(g.name)}</b><small>${esc(g.recipient||'Другому')}${g.note?` · ${esc(g.note)}`:''}</small>${g.link?`<a href="${esc(g.link)}" target="_blank" rel="noreferrer">Ссылка на подарок</a>`:''}</div><div class="purchase-cost"><b>${formatByn(g.costByn)}</b><small class="${enough?'success-text':'negative-number'}">${enough?'Конверт позволяет':`Не хватает ${formatByn(num(g.costByn)-balance)}`}</small><div><button class="mini-icon" data-complete-gift="${g.id}">${icon('check',16)}</button><button class="mini-icon" data-edit-gift="${g.id}">${icon('edit',16)}</button></div></div></article>`;
  }).join(''):'<div class="empty-state">Добавь подарок, ссылку или идею</div>';
  $('#giftHistory').innerHTML=state.gifts.transactions.length?[...state.gifts.transactions].sort((a,b)=>b.date.localeCompare(a.date)).map(t=>`<article class="history-row"><span class="history-icon ${t.type==='topup'?'green':'red'}">${icon(t.type==='topup'?'arrowDown':'arrowUp',18)}</span><div><b class="${t.type==='spend'?'negative-number':''}">${t.type==='topup'?'+':'−'} ${formatByn(t.amountByn)}</b><small>${esc(t.note||'Без комментария')} · ${dateLabel(t.date)}</small></div><button class="mini-icon" data-delete-gift-tx="${t.id}">${icon('trash',17)}</button></article>`).join(''):'<div class="empty-state">История конверта пока пустая</div>';
}

const purchaseTitles={required:'Обязательные',desired:'Желательные',wish:'Вишлист'};
function movePurchase(id,direction){
  if(![-1,1].includes(direction))return false;
  const item=state.purchases.find(p=>p.id===id);
  if(!item)return false;
  const group=state.purchases.filter(p=>p.priority===item.priority&&!!p.completed===!!item.completed);
  const index=group.indexOf(item),other=group[index+direction];
  if(!other)return false;
  const from=state.purchases.indexOf(item),to=state.purchases.indexOf(other);
  [state.purchases[from],state.purchases[to]]=[state.purchases[to],state.purchases[from]];
  return true;
}
function deletePurchase(id){
  const item=state.purchases.find(p=>p.id===id);
  if(!item||rollbackCompletedPurchase(item)===false)return false;
  state.purchases=state.purchases.filter(p=>p.id!==id);
  return true;
}
function renderPurchases(){
  const savings=savingsBalanceUsd(state), byn=savingsBalanceByn(state);
  $('#purchaseSavingsByn').textContent=formatByn(byn);$('#purchaseSavingsUsd').textContent=formatUsd(savings);
  $$('#purchaseTabs button').forEach(b=>b.classList.toggle('active',b.dataset.purchaseTab===purchaseTab));$('#purchaseTitle').textContent=purchaseTitles[purchaseTab];
  const items=state.purchases.filter(p=>p.priority===purchaseTab).sort((a,b)=>Number(a.completed)-Number(b.completed));
  const sourceLabels={savings:'накоплений',safety:'подушки',account:'обычного счета'};
  $('#purchaseList').innerHTML=items.length?items.map(p=>{const group=items.filter(other=>!!other.completed===!!p.completed),position=group.indexOf(p);const cost=purchaseCostUsd(p), enough=purchaseAvailable(state,cost), missing=Math.max(0,cost-savings),status=p.completed?`Куплено из ${sourceLabels[p.paidFrom]||'выбранного источника'}`:enough?'Накоплений хватает':`Не хватает ${formatUsd(missing)}`;return `<article class="purchase-card ${p.completed||enough?'affordable':''}">${p.imageDataUrl?`<img class="purchase-thumb" src="${p.imageDataUrl}" alt="">`:''}<div><b>${esc(p.name)}</b>${p.note?`<small>${esc(p.note)}</small>`:''}</div><div class="purchase-cost"><b>${formatUsd(cost)}</b><small class="${p.completed||enough?'success-text':'negative-number'}">${esc(status)}</small><div>${p.completed?'':`<button class="mini-icon" data-complete-purchase="${p.id}" aria-label="Отметить купленной">${icon('check',16)}</button>`}<button class="mini-icon" data-edit-purchase="${esc(p.id)}" aria-label="Изменить покупку">${icon('edit',16)}</button></div></div><div class="purchase-order-actions"><button type="button" class="mini-icon" data-move-purchase="${esc(p.id)}" data-direction="-1" aria-label="Поднять желание: ${esc(p.name)}" ${position===0?'disabled':''}>${icon('arrowUp',18)}</button><button type="button" class="mini-icon" data-move-purchase="${esc(p.id)}" data-direction="1" aria-label="Опустить желание: ${esc(p.name)}" ${position===group.length-1?'disabled':''}>${icon('arrowDown',18)}</button><button type="button" class="mini-icon" data-delete-purchase="${esc(p.id)}" aria-label="Удалить желание: ${esc(p.name)}">${icon('trash',17)}</button></div></article>`}).join(''):'<div class="empty-state">В этом разделе пока нет покупок</div>';
}

function paymentPageSummary(){
  const paid=paymentsPaidTotal(state);
  const target=state.settings.paymentPageTotalByn??(num(state.settings.debtInitial)||null);
  const scheduled=state.payments.reduce((sum,p)=>sum+paymentDue(p),0);
  const excess=state.payments.reduce((sum,p)=>sum+Math.max(0,num(p.paid)-num(p.planned)),0);
  const remaining=wholePayment(Math.max(0,target==null?scheduled-excess:target-paid));
  const total=target==null?roundMoney(paid+remaining):target;
  return {total,paid,remaining,scheduled,unallocated:Math.max(0,remaining-scheduled),overallocated:Math.max(0,scheduled-remaining)};
}
function editedPayment(value,original){
  const next=wholePayment(value);
  return next===wholePayment(original)?num(original):next;
}
function paymentRemainingModal(){
  openModal('Осталось закрыть',[
    {name:'remaining',label:'Оставшаяся сумма, BYN',type:'money',whole:true,required:true,value:paymentPageSummary().remaining,help:'Только для страницы «Платежи» и подсказки при добавлении платежа. Бюджет не изменится. По мере оплаты платежей эта сумма уменьшается.'}
  ],async values=>{
    const amount=parseMoney(values.remaining);
    if(!Number.isFinite(amount)||amount<0){toast('Введи сумму не меньше нуля');return;}
    if(state.settings.paymentPageTotalByn!=null&&wholePayment(amount)===paymentPageSummary().remaining){closeModal();return;}
    state.settings.paymentPageTotalByn=roundMoney(wholePayment(amount)+paymentsPaidTotal(state));
    await commit();closeModal();
  });
}
function renderPayments(){
  const {paid,total:initial,remaining,scheduled,unallocated,overallocated}=paymentPageSummary(),progress=initial?Math.min(100,paid/initial*100):0;
  $('#debtRemaining').textContent=formatByn(remaining);$('#debtProgress').style.width=`${progress}%`;$('#debtMeta').textContent=`В графике осталось ${formatByn(scheduled)} · ${overallocated?`Сверх оставшейся суммы ${formatByn(overallocated)}`:`Не распределено ${formatByn(unallocated)}`}`;
  $('#paymentScheduleTitle').textContent=paymentViewPeriod?'График · '+periodTitle(paymentViewPeriod):'График';
  const sorted=state.payments.filter(p=>!paymentViewPeriod||p.periodKey===paymentViewPeriod).sort((a,b)=>a.periodKey.localeCompare(b.periodKey));
  $('#paymentsList').innerHTML=sorted.map(p=>{
    const left=paymentDue(p),title=p.title?.trim()||periodTitle(p.periodKey);
    const paidLabel=(num(p.paid)!==wholePayment(p.paid)?'&lt; ':'')+formatByn(wholePayment(p.paid));
    return `<article class="payment-row ${p.planned>0&&p.paid<=0?'planned':''}"><div><b>${esc(title)}</b><small>${p.note?esc(p.note):p.title?.trim()?periodTitle(p.periodKey):left===0&&p.planned>0?'Оплачено':'Плановый платеж'}</small></div><div><span>План ${formatByn(wholePayment(p.planned))}</span><span>Оплачено ${paidLabel}</span><strong>${left?`Осталось ${formatByn(left)}`:'Закрыто'}</strong><button type="button" class="payment-edit-button" data-edit-payment="${esc(p.id)}" aria-label="Изменить платёж: ${esc(title)}">${icon('edit',18)}<span>Изменить</span></button></div></article>`}).join('')||(paymentViewPeriod?'<div class="empty-state">На этот месяц платежей пока нет</div>':'');
}

function renderSettings(){
  $('#editAppearanceBtn').hidden=true;
  $('#editAppIconBtn').innerHTML=`<span><img class="settings-avatar" src="${esc(appearanceSettings().appIcon||'./icons/lifie-pig-180.png')}" alt=""><span><b>Иконка приложения</b><small>Выбрать изображение или вернуть свинку</small></span></span>${icon('chevronRight',18)}`;
  $('#editProfileAvatarBtn').innerHTML=`<span><img class="settings-avatar" src="${esc(profileAvatarSource())}" alt=""><span><b>Моя аватарка</b><small>Выбрать фото и настроить кадр</small></span></span>${icon('chevronRight',18)}`;
  $('#editGeneralBtn').innerHTML=`<span><b>Профиль и расчеты</b><small>${esc(state.settings.profileName)} · зарплата ${state.settings.salaryMode==='manual'?'в разные дни':state.settings.salaryDay+' числа'}</small></span>${icon('chevronRight',18)}`;
  $('#editAppearanceBtn').innerHTML=`<span><span class="theme-preview-dot" aria-hidden="true"></span><span><b>Цветовая тема</b><small>${esc(selectedTheme().label)} · ${Object.keys(THEME_PRESETS).length} готовых палитр</small></span></span>${icon('chevronRight',18)}`;
  const settingsIconRow=`<article class="settings-row dashboard-setting"><span><span class="nav-icon-preview">${navItemIconHtml(settingsControlDefault,20)}</span><span><b>Кнопка настроек</b><small>Верхняя кнопка справа</small></span></span><span class="settings-actions"><button class="mini-icon" data-edit-nav-icon="settings" aria-label="Изменить иконку настроек">${icon('edit',16)}</button></span></article>`;
  $('#settingsNavIcons').innerHTML=`<label class="toggle-field"><input type="checkbox" data-nav-labels ${showNavLabels()?'checked':''}><span><b>Показывать названия</b><small>Если выключить, нижнее меню останется только с крупными иконками.</small></span></label>`+settingsIconRow+navDefaults.filter(item=>item.id!=='month').map(item=>`<article class="settings-row dashboard-setting"><span><span class="nav-icon-preview">${navItemIconHtml(item,20)}</span><span><b>${esc(sectionLabel(item.id))}</b><small>${['home'].includes(item.id)?'Обязательный раздел':navItems().includes(item.id)?'Показывается':'Скрыт'}</small></span></span><span class="settings-actions"><label class="mini-toggle"><input type="checkbox" data-nav-item="${item.id}" ${navItems().includes(item.id)?'checked':''} ${['home'].includes(item.id)?'disabled':''}><span></span></label><button class="mini-icon" data-edit-nav-icon="${item.id}" aria-label="Изменить раздел">${icon('edit',16)}</button></span></article>`).join('');
  const cardLabels={savings:sectionLabel('savings'),payments:sectionLabel('payments'),pet:sectionLabel('pet'),purchases:sectionLabel('purchases')};
  const dashboardLabel=id=>cardLabels[id]||categoryCaption(categoryById(dashboardCategoryId(id)))||id;
  $('#settingsCategories').innerHTML=[...state.categories].sort((a,b)=>a.order-b.order).map(c=>`<button class="settings-row" data-settings-category="${c.id}"><span><span class="category-icon" style="${categoryColorStyle(c.color)}">${categoryIconHtml(c,20)}</span><span><b>${esc(categoryCaption(c))}</b><small>${c.visible?'Показывается':'Скрыта'} · ${c.kind==='food'?'по месяцу':['pet','gift'].includes(c.kind)?'расширенная':'обычная'}</small></span></span>${icon('chevronRight',18)}</button>`).join('');
  $('#exportBtn').innerHTML=`<span>${icon('download',20)}<b>Скачать полную резервную копию</b></span>${icon('chevronRight',18)}`;
  $('#importContent').innerHTML=`<span>${icon('upload',20)}<b>Загрузить меню или полную копию</b></span>${icon('chevronRight',18)}`;
  $('#resetBtn').innerHTML=`<span>${icon('trash',20)}<b>Удалить профиль</b></span>${icon('chevronRight',18)}`;
}

function profileAvatarSource(){return state.settings.profileAvatarImage||'./icons/icon-192.png';}
function renderNav(){
  const avatar=$('#profileAvatar');if(avatar.getAttribute('src')!==profileAvatarSource())avatar.setAttribute('src',profileAvatarSource());
  const nav=$('.bottom-nav'), labels=showNavLabels();
  const visible=navItems().filter(id=>id!=='month');
  nav.style.setProperty('--nav-count',visible.length+1);
  $('#navExpenseBtn').style.order=String(Math.ceil(visible.length/2)*2-1);
  nav.classList.toggle('icons-only',!labels);
  $$('.bottom-nav button[data-nav]').forEach(button=>{const item=navDefaults.find(item=>item.id===button.dataset.nav),shown=visible.includes(item.id);button.style.order=String(visible.indexOf(item.id)*2);button.hidden=!shown;button.setAttribute('aria-label',sectionLabel(item.id));button.setAttribute('aria-current',activeScreen===item.id?'page':'false');button.innerHTML=`<span class="nav-symbol">${navItemIconHtml(item,29)}</span>${labels?`<small>${esc(sectionLabel(item.id))}</small>`:''}`;button.classList.toggle('active',activeScreen===item.id);});
  const settingsIcon=navIconSettings().settings;
  const defaultGear=(!settingsIcon?.image||settingsIcon.image===PACK_NAV.settings)&&(!settingsIcon?.icon||settingsIcon.icon==='settings');
  $('#settingsBtn').innerHTML=defaultGear?gardenLineIcon('settings',21):navItemIconHtml(settingsControlDefault,21);
  $('#closeOverlayBtn').innerHTML=icon('close',21);
  $('#prevMonth').innerHTML=icon('chevronLeft');$('#nextMonth').innerHTML=icon('chevronRight');$('#foodPrevMonth').innerHTML=icon('chevronLeft');$('#foodNextMonth').innerHTML=icon('chevronRight');
  renderQuickActions();
  $('#editQuickActionsBtn').innerHTML=icon('edit',16);$('#addCategoryBtn').innerHTML=icon('plus',17);$('#addCategoryBtn').setAttribute('aria-label','Добавить или удалить категории месяца');$('#depositSavings').innerHTML=`${icon('plus',18)} Отложить`;$('#withdrawSavings').innerHTML=`${icon('minus',18)} Взять`;$('#topupPet').innerHTML=`${icon('plus',18)} Пополнить`;$('#spendPet').innerHTML=`${icon('minus',18)} Вычесть`;$('#topupGifts').innerHTML=`${icon('plus',18)} Пополнить`;$('#spendGifts').innerHTML=`${icon('minus',18)} Вычесть`;$('#addPetNeed').innerHTML=`${icon('plus',17)} Добавить`;$('#addGiftPlan').innerHTML=`${icon('plus',17)} Добавить`;$('#addPurchaseBtn').innerHTML=`${icon('plus',17)} Добавить`;$('#addPaymentBtn').innerHTML=`${icon('plus',17)} Добавить`;$('#settingsAddCategory').innerHTML=`${icon('plus',17)} Добавить`;$('#modalClose').innerHTML=icon('close',19);
}
function fitReceiptAmounts(){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  for(const el of document.querySelectorAll('.receipt-number,.free-line b')){
    const input=el.matches('input')?el:el.querySelector('input'),target=input||el;
    target.style.fontSize='';
    const style=getComputedStyle(target),text=input?input.value:el.textContent;
    let size=parseFloat(style.fontSize),width=target.clientWidth;
    if(!width)continue;
    ctx.font=style.font;
    const measured=ctx.measureText(text).width+3;
    if(measured>width)target.style.fontSize=Math.max(8,size*width/measured)+'px';
  }
}
function renderAll(){applyAppearance();renderNav();renderHome();renderMonth();renderSavings();renderPet();renderGifts();renderPurchases();renderFood();renderPayments();renderSettings();renderLife();renderGardenShell();renderCategoryLayer();requestAnimationFrame(fitReceiptAmounts);}
if(typeof window!=='undefined')window.addEventListener('resize',()=>requestAnimationFrame(fitReceiptAmounts));

function moneyInputAttributes(min=0,whole=false){
  return `type="text" inputmode="${whole?'numeric':'decimal'}" ${whole?'data-whole-payment':''} data-money ${min!=null?`data-money-min="${min}"`:''}`;
}
function validateMoneyInput(input){
  if(input.hasAttribute('data-money-optional')&&!input.value.trim()){input.setCustomValidity('');return true;}
  const amount=parseMoney(input.value), min=input.dataset.moneyMin;
  const message=!Number.isFinite(amount)
    ?(input.hasAttribute('data-whole-payment')?'Нужна сумма в целых рублях':'Введи сумму с точностью до двух знаков: 37,56 или 37.56')
    :min!=null&&amount<Number(min)?`Минимальная сумма: ${min}`:'';
  input.setCustomValidity(message);
  return input.checkValidity();
}
function fieldHtml(field){
  const id=`field-${field.name}`;const value=field.value??'';const common=`id="${id}" name="${field.name}" ${field.required?'required':''}`;
  if(field.type==='diary')return diaryEditorField(value);
  if(field.type==='money')return `<label class="form-field"><span>${esc(field.label)}</span><input ${common} ${moneyInputAttributes(field.min,field.whole)} ${field.allowEmpty?'data-money-optional':''} value="${esc(value)}" placeholder="${esc(field.placeholder||'')}">${field.help?`<small>${esc(field.help)}</small>`:''}</label>`;
  if(field.type==='theme')return `<fieldset class="theme-picker"><legend>${esc(field.label)}</legend><div class="theme-grid">${Object.entries(THEME_PRESETS).map(([key,t])=>`<label class="theme-option"><input type="radio" name="${esc(field.name)}" value="${key}" ${value===key?'checked':''}><span class="theme-tile ${t.checker?'theme-checkered':''}" style="--preview-bg:${t.bg};--preview-ink:${t.ink};--preview-muted:${t.muted};--preview-card:${t.card};--preview-accent:${t.accent};--preview-dark:${t.dark}"><span class="theme-miniature" aria-hidden="true"><i></i><i></i><i></i></span><b>${t.label}<span class="theme-check">✓</span></b><small>${t.description}</small></span></label>`).join('')}</div><p class="field-help">${esc(field.help)}</p></fieldset>`;
  if(field.type==='palette'){
    const hasMatch=field.options.some(o=>String(o.value).toLowerCase()===String(value).toLowerCase());
    const options=!hasMatch&&/^#[0-9a-f]{6}$/i.test(String(value))?[{label:'Текущий',value},...field.options]:field.options;
    return `<fieldset class="form-field palette-field"><legend>${esc(field.label)}</legend><div class="color-palette">${options.map((o,i)=>`<label class="color-dot" title="${esc(o.label)}"><input type="radio" name="${esc(field.name)}" value="${esc(o.value)}" ${String(o.value).toLowerCase()===String(value).toLowerCase()||(!hasMatch&&i===0)?'checked':''}><span style="background:${esc(o.value)}"></span></label>`).join('')}</div>${field.help?`<small>${esc(field.help)}</small>`:''}</fieldset>`;
  }
  if(field.type==='select')return `<label class="form-field"><span>${esc(field.label)}</span><select ${common}>${field.options.map(o=>`<option value="${esc(o.value)}" ${String(o.value)===String(value)?'selected':''}>${esc(o.label)}</option>`).join('')}</select>${field.help?`<small>${esc(field.help)}</small>`:''}</label>`;
  if(field.type==='textarea')return `<label class="form-field"><span>${esc(field.label)}</span><textarea ${common} rows="3" placeholder="${esc(field.placeholder||'')}">${esc(value)}</textarea>${field.help?`<small>${esc(field.help)}</small>`:''}</label>`;
  if(field.type==='checkbox'){
    const label=`<label class="toggle-field"><input type="checkbox" ${common} ${value?'checked':''}><span><b>${esc(field.label)}</b>${field.help?`<small>${esc(field.help)}</small>`:''}</span></label>`;
    return field.deleteCategoryId?`<div class="category-picker-row">${label}<button type="button" class="mini-icon" data-picker-delete-category="${esc(field.deleteCategoryId)}" aria-label="Удалить категорию «${esc(field.label)}»">${icon('trash',17)}</button></div>`:label;
  }
  if(field.type==='file'){
    if(field.crop)return `<label class="form-field file-picker crop-picker" data-crop-field="${esc(field.name)}"><span>${esc(field.label)}</span><div class="crop-preview" data-crop-preview="${esc(field.name)}" ${field.preview?`style="background-image:url('${esc(field.preview)}')"`:''}></div><input ${common} type="file" accept="${esc(field.accept||'image/*')}" data-crop-input="${esc(field.name)}"><div class="crop-controls" data-crop-controls="${esc(field.name)}" hidden><label><span>Масштаб</span><input name="${esc(field.name)}Zoom" type="range" min="1" max="3" step="0.05" value="1" data-crop-slider="${esc(field.name)}"></label><label><span>Горизонталь</span><input name="${esc(field.name)}X" type="range" min="-100" max="100" step="1" value="0" data-crop-slider="${esc(field.name)}"></label><label><span>Вертикаль</span><input name="${esc(field.name)}Y" type="range" min="-100" max="100" step="1" value="0" data-crop-slider="${esc(field.name)}"></label></div>${field.help?`<small>${esc(field.help)}</small>`:''}</label>`;
    return `<label class="form-field file-picker"><span>${esc(field.label)}</span>${field.preview?`<img src="${esc(field.preview)}" alt="">`:''}<input ${common} type="file" accept="${esc(field.accept||'image/*')}">${field.help?`<small>${esc(field.help)}</small>`:''}</label>`;
  }
  return `<label class="form-field"><span>${esc(field.label)}</span><input ${common} type="${field.type||'text'}" value="${esc(value)}" placeholder="${esc(field.placeholder||'')}" ${field.min!=null?`min="${field.min}"`:''} ${field.step!=null?`step="${field.step}"`:''} ${field.inputmode?`inputmode="${field.inputmode}"`:''}>${field.help?`<small>${esc(field.help)}</small>`:''}</label>`;
}
let modalSubmitHandler=null, modalExtraHandler=null, modalSubmitting=false;
let modalFocusSession=null,modalFocusTimer=null;
const MODAL_FOCUS_SELECTOR='button, input, select, textarea, a[href], summary, [contenteditable="true"], [tabindex]';
function modalDeepActive(){
  let target=document.activeElement;
  while(target?.shadowRoot?.activeElement)target=target.shadowRoot.activeElement;
  return target;
}
function modalCanFocus(target){
  if(!target?.isConnected||typeof target.focus!=='function'||target.disabled||target.matches?.(':disabled')||!target.getClientRects().length)return false;
  // contenteditable is a native tab stop even when its DOM tabIndex is -1.
  if(target.tabIndex<0&&!(target.isContentEditable&&!target.hasAttribute?.('tabindex')))return false;
  for(let parent=target;parent;parent=parent.parentElement||parent.getRootNode()?.host){
    if(parent.hidden||parent.inert)return false;
  }
  const visibility=target.ownerDocument.defaultView.getComputedStyle(target).visibility;
  return visibility!=='hidden'&&visibility!=='collapse';
}
function modalTabStops(){
  return [...$('#modalBackdrop').querySelectorAll(MODAL_FOCUS_SELECTOR)].filter(modalCanFocus);
}
function focusInModal(target){
  if(modalCanFocus(target))target.focus({preventScroll:true});
  else modalTabStops()[0]?.focus({preventScroll:true});
}
function captureModalFocus(){
  if(modalFocusSession)return;
  const target=modalDeepActive(),id=target?.id||'';
  const data=[...(target?.attributes||[])].filter(a=>a.name.startsWith('data-')).map(a=>[a.name,a.value]);
  const backgrounds=['#app','#categoryLayer','#welcome'].map(sel=>$(sel)).filter(Boolean).map(el=>[el,el.inert]);
  modalFocusSession={target,id,data,backgrounds};
  for(const [el] of backgrounds)el.inert=true;
}
function restoreModalFocus(){
  const session=modalFocusSession;modalFocusSession=null;
  if(!session)return;
  for(const [el,previous] of session.backgrounds)if(el.isConnected)el.inert=previous;
  function restore(){
    if(!$('#modalBackdrop').hidden)return;
    const candidate=modalCanFocus(session.target)?session.target:session.id&&document.getElementById(session.id);
    if(modalCanFocus(candidate)){candidate.focus({preventScroll:true});return;}
    // Many successful saves replace the opener DOM. Find the same visible
    // action by its data attributes, without moving to any hidden duplicate.
    if(session.data.length){
      const replacement=[...document.querySelectorAll(MODAL_FOCUS_SELECTOR)].find(el=>session.data.every(([name,value])=>el.getAttribute(name)===value)&&modalCanFocus(el));
      if(replacement){replacement.focus({preventScroll:true});return;}
    }
    const fallback=[$('#categoryLayerClose'),$('#closeOverlayBtn'),$('#primaryNav [aria-current="page"]'),$('#settingsBtn')].find(modalCanFocus);
    fallback?.focus({preventScroll:true});
  }
  restore();
  // A caller can synchronously navigate/rerender immediately after closing.
  // Don't steal a deliberately moved focus or reopen a now-hidden modal.
  requestAnimationFrame(()=>{if(!modalCanFocus(modalDeepActive()))restore();});
}
function bindModalKeyboard(){
  document.addEventListener?.('keydown',e=>{
    if($('#modalBackdrop').hidden)return;
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();
      if(!modalSubmitting)closeModal();
      return;
    }
    if(e.key!=='Tab')return;
    const stops=modalTabStops(),active=modalDeepActive(),first=stops[0],last=stops.at(-1);
    if(!first){e.preventDefault();return;}
    if(!stops.includes(active)||(!e.shiftKey&&active===last)||(e.shiftKey&&active===first)){
      e.preventDefault();focusInModal(e.shiftKey?last:first);
    }
  },true);
  document.addEventListener?.('focusin',e=>{
    const backdrop=$('#modalBackdrop');
    if(!backdrop.hidden&&!backdrop.contains(e.target))focusInModal();
  },true);
}
function openModal(title,fields,onSubmit,{submitLabel='Сохранить',extraAction=null}={}){
  captureModalFocus();
  $('#modalBackdrop').classList.remove('expense-picker-modal');$('#modalBody').onclick=null;$('#modalBody').onchange=null;$('#modalBody').oninput=null;$('#modalSubmit').hidden=false;$('#modalSubmit').disabled=false;
  $('#modalTitle').textContent=title;$('#modalBody').innerHTML=fields.map(fieldHtml).join('')+(extraAction?`<button type="button" id="modalExtra" class="danger-button">${esc(extraAction.label)}</button>`:'');$('#modalSubmit').textContent=submitLabel;$('#modalBackdrop').hidden=false;document.body.classList.add('modal-open');modalSubmitHandler=onSubmit;modalExtraHandler=extraAction?.handler||null;
  clearTimeout(modalFocusTimer);
  // Retain forms' existing initial input focus; a modal with no first field
  // still needs a keyboard entry point. Explicit focus by callers wins.
  modalFocusTimer=setTimeout(()=>{
    const backdrop=$('#modalBackdrop');
    if(backdrop.hidden||backdrop.contains(modalDeepActive()))return;
    focusInModal(backdrop.classList.contains('nutrition-picker-modal')?null:$('#modalBody input:not([type="checkbox"]), #modalBody select'));
  },40);
}
function closeModal(){
  if(diaryDirty&&!confirm('Закрыть запись без сохранения изменений?'))return;
  clearTimeout(modalFocusTimer);diaryDirty=false;$('#modalBackdrop').classList.remove('diary-modal','expense-picker-modal');$('#modalBackdrop').hidden=true;document.body.classList.remove('modal-open');modalSubmitHandler=null;modalExtraHandler=null;
  restoreModalFocus();
}
function formValues(form){const result={};form.querySelectorAll('[name]').forEach(el=>{if(el.type==='radio'){if(el.checked)result[el.name]=el.value;return;}result[el.name]=el.hasAttribute('data-money-optional')&&!el.value.trim()?null:el.hasAttribute('data-money')?parseMoney(el.value):el.type==='checkbox'?el.checked:el.type==='file'?el.files?.[0]||null:el.value;});form.querySelectorAll('[data-rich-editor]').forEach(el=>{result[el.dataset.richEditor]=cleanDiaryHtml(el.innerHTML);});return result;}
async function updateCropPreview(root,name){
  const preview=root.querySelector(`[data-crop-preview="${name}"]`);
  const input=root.querySelector(`[data-crop-input="${name}"]`);
  const controls=root.querySelector(`[data-crop-controls="${name}"]`);
  if(!preview)return;
  const file=input?.files?.[0];
  const zoom=Math.max(1,num(root.querySelector(`[name="${name}Zoom"]`)?.value)||1);
  const x=num(root.querySelector(`[name="${name}X"]`)?.value)||0;
  const y=num(root.querySelector(`[name="${name}Y"]`)?.value)||0;
  if(file){
    if(controls)controls.hidden=false;
    const dataUrl=await imageToDataUrl(file,176,{cropSquare:true,zoom,offsetX:x,offsetY:y});
    preview.style.backgroundImage=`url("${dataUrl}")`;
  }
  preview.style.backgroundSize='cover';
  preview.style.backgroundPosition='center';
}

function openMonthCalendar(){
  if(state.settings.salaryMode==='manual')return generalModal();
  const key=selectedPeriod().key;
  let startDay=state.settings.salaryDay;
  openModal('Даты периода · '+periodTitle(key),[],async ()=>{
    state.settings.salaryDay=startDay;
    await commit();closeModal();
  });
  const body=$('#modalBody');
  function draw(){
    const first=new Date(key+'-01T12:00:00');
    const offset=(first.getDay()+6)%7;
    const days=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
    body.innerHTML=`<p class="period-calendar-label">Начало каждого бюджетного месяца</p><div class="period-calendar">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(day=>`<small>${day}</small>`).join('')}${'<span></span>'.repeat(offset)}${Array.from({length:days},(_,i)=>`<button type="button" data-period-day="${i+1}" aria-pressed="${i+1===startDay}">${i+1}</button>`).join('')}</div><p aria-live="polite">${formatPeriodRange(key,startDay)}</p>`;
    body.querySelector('.period-calendar').onclick=event=>{
      const button=event.target.closest('[data-period-day]');
      if(!button||button.disabled)return;
      startDay=Number(button.dataset.periodDay);draw();
      body.querySelector('[aria-pressed="true"]').focus();
    };
  }
  draw();
}
function openPeriodEditor(){const p=selectedPeriod(),saving=savingsMonthPlan(state,p.key),explicitSaving=state.savingsPlanning?.monthly?.[p.key], utility=p.passThroughs?.[0]||{amount:120};openModal(`Параметры · ${periodTitle(p.key)}`,[
  {name:'salary',label:'Зарплата, BYN',type:'money',value:p.salary},
  {name:'extra',label:'Дополнительный доход, BYN',type:'money',value:p.extraIncome},
  {name:'cash',label:'Отдельно отложено / наличные, BYN',type:'money',value:p.cashNow},
  {name:'housingPlan',label:`${mandatoryLabel('housing')} — план, BYN`,type:'money',value:p.envelopeAllocations?.housing??p.mandatory.housingPlan},
  {name:'housingSpent',label:`${mandatoryLabel('housing')} — оплачено, BYN`,type:'money',value:p.mandatory.housingSpent},
  {name:'piggyGoal',label:'Цель прироста Копилочки за месяц, BYN',type:'money',min:0,value:p.piggyGoalByn||'',placeholder:'Необязательно',help:'Цель для сравнения с прогнозом. Деньги остаются свободными.'},
  {name:'savingsUsd',label:`${sectionLabel('savings')} — план, $`,type:'money',value:explicitSaving&&saving.currency==='usd'?saving.plan:p.mandatory.savingsPlanUsd},
  {name:'savingsByn',label:`${sectionLabel('savings')} — план, BYN`,type:'money',value:explicitSaving?saving.budgetByn:p.mandatory.savingsPlanByn??0,help:'Бюджет пополнения в BYN. Для плана USD — бюджет обмена, без второго списания.'},
  {name:'utilities',label:'Коммунальные из аванса, BYN',type:'money',value:utility.amount},
  {name:'utilitiesPaid',label:'Коммунальные оплачены',type:'checkbox',value:!!utility.paid},
  {name:'note',label:'Комментарий',type:'textarea',value:p.note}
],async v=>{
  if(explicitSaving)setSavingsMonthPlan(state,p.key,{currency:saving.currency,amount:saving.currency==='usd'?v.savingsUsd:v.savingsByn,budgetByn:saving.currency==='usd'?v.savingsByn:undefined});
  const oldSalary=num(p.salary),oldExtraIncome=num(p.extraIncome),oldIncome=periodIncome(p), oldHousing=num(p.mandatory.housingSpent);
  p.salary=num(v.salary);p.extraIncome=num(v.extra);p.cashNow=num(v.cash);p.mandatory.housingPlan=num(v.housingPlan);if(num(v.housingPlan)>0)p.housingHidden=false;(p.envelopeAllocations??={}).housing=num(v.housingPlan);p.mandatory.housingSpent=num(v.housingSpent);
  if(v.piggyGoal!=null)p.piggyGoalByn=Math.max(0,wholePayment(v.piggyGoal));
  p.mandatory.savingsPlanUsd=num(v.savingsUsd);p.mandatory.savingsPlanByn=num(v.savingsByn);p.passThroughs=[{...(p.passThroughs?.[0]||{id:`${p.key}-utilities`,name:'Коммунальные',dueDay:25}),amount:num(v.utilities),paid:v.utilitiesPaid,note:'Аванс приходит и сразу уходит'}];p.note=v.note;
  const operationDate=toISODate(periodStart(p.key,state.settings));
  const incomeTransaction=recordAccountDelta(periodIncome(p)-oldIncome,{type:'income',date:operationDate,periodKey:p.key,note:`Доход · ${periodTitle(p.key)}`,linkedId:`income:${p.key}`});
  if(incomeTransaction){incomeTransaction.previousSalary=oldSalary;incomeTransaction.previousExtraIncome=oldExtraIncome;incomeTransaction.salaryDelta=roundMoney(p.salary-oldSalary);incomeTransaction.extraIncomeDelta=roundMoney(p.extraIncome-oldExtraIncome);if(incomeTransaction.extraIncomeDelta&&p.key===accountPeriodKey())incomeTransaction.extraIncomeDate=todayISO();}
  recordAccountDelta(-(num(p.mandatory.housingSpent)-oldHousing),{type:'expense',date:todayISO(),periodKey:p.key,categoryId:'mandatory:housing',note:mandatoryLabel('housing')});
  await commit();closeModal();
});}
function saveCarryover(period,amount){
  return confirmPeriodCarryover(state,period,amount);
}

async function maybeAskCarryover({force=false}={}){
  const period=currentPeriod();
  if(!state.settings.carryoverStartPeriod){
    state.settings.carryoverStartPeriod=period.key;
    await commit(false,{undoable:false});
    return;
  }
  if(period.key<=state.settings.carryoverStartPeriod||period.carryoverConfirmed||(!force&&period.carryoverPrompted)||!$('#modalBackdrop').hidden)return;
  const firstPrompt=!period.carryoverPrompted;
  period.carryoverPrompted=true;
  const forecast=financialMonthForecast(state,period.key);
  const fields=[{name:'amount',label:'Остаток на счетах, BYN',type:'money',min:0,value:Math.max(0,forecast.carry),required:true,
    help:'Копилочка уже учтена. Накопления и подушка считаются отдельно.'}];
  openModal('Сколько перенести с прошлого месяца?',fields,async values=>{
    saveCarryover(period,values.amount);
    await commit();closeModal();
  },{submitLabel:'Начать период'});
  if(firstPrompt)try{await commit(false,{undoable:false});}catch{/* Keep the prompt dismissed for this session if storage is unavailable. */}
}

function openBalanceEditor(){
  const p=selectedPeriod();
  openModal('Копилочка · '+periodTitle(p.key),[
    {name:'balance',label:'Свободный остаток, BYN',type:'money',min:null,required:true,value:freeAfterPlans(p),help:'Разница сохранится в истории как корректировка.'},
    {name:'cash',label:'Отдельно отложено / наличные, BYN',type:'money',value:p.cashNow},
    {name:'note',label:'Комментарий',value:'Сверка свободного остатка'}
  ],async v=>{syncPeriodAutoClosedWeeks(p);p.cashNow=num(v.cash);reconcileSpendable(p,v.balance,{date:periodOperationDate(p),note:v.note.trim()||'Корректировка свободного остатка'});await commit();closeModal();});
}
function quickExpenseModal(categoryId=null){
  if(categoryById(categoryId)?.kind==='food'){foodExpenseModal(null,currentPeriod().key);return;}
  const categories=[...state.categories].sort((a,b)=>a.order-b.order);
  if(!categories.length){toast('Сначала добавь категорию');return;}
  openModal(categoryId?'Трата · '+(categoryCaption(categoryById(categoryId))||'Категория'):'Новый расход',[
    {name:'amount',label:'Сумма, BYN',type:'money',min:0.01,required:true},
    {name:'category',label:'Категория',type:'select',value:categoryId||categories[0].id,options:categories.map(category=>({value:category.id,label:category.kind==='pet'||category.kind==='gift'?`${categoryCaption(category)} — из конверта`:categoryCaption(category)}))}
  ],async values=>{
    const amount=roundMoney(num(values.amount));
    const category=categoryById(values.category);
    if(amount<=0){toast('Введи сумму расхода');return;}
    if(!category){toast('Выбери категорию');return;}
    const period=currentPeriod();
    if(category.kind==='gift'){
      state.gifts.transactions.push({id:uid(),type:'spend',amountByn:amount,date:todayISO(),periodKey:period.key,note:'Быстрый расход'});
      await commit();closeModal();toast(`${formatByn(amount)} · ${categoryCaption(category)}`);return;
    }
    if(category.kind==='food')addFoodExpense(amount,todayISO());
    else{
      period.categoryBudgets[category.id]=period.categoryBudgets[category.id]||{plan:0,spent:0};
      period.categoryBudgets[category.id].spent=roundMoney(num(period.categoryBudgets[category.id].spent)+amount);
      recordAccountDelta(-amount,{type:'expense',date:todayISO(),periodKey:period.key,categoryId:category.id,note:category.name});
    }
    await commit();
    closeModal();
    toast(`${formatByn(amount)} · ${categoryCaption(category)}`);
  },{submitLabel:'Учесть расход'});
}
function openMandatoryEditor(kind){if(!['housing','payment'].includes(kind))return;const p=selectedPeriod();if(kind==='payment'&&state.payments.filter(item=>item.periodKey===p.key).length>1){showPeriodLayer(p,{panel:'payments'});return;}const pay=state.payments.find(item=>item.periodKey===p.key)||{id:uid(),periodKey:p.key,title:'',planned:0,paid:0,note:''};const config={housing:{title:mandatoryLabel('housing'),plan:mandatoryEnvelope(p,'housing',num(p.mandatory.housingPlan),num(p.mandatory.housingSpent)).allocated,spent:p.mandatory.housingSpent},payment:{title:sectionLabel('payments'),plan:pay.planned,spent:pay.paid}}[kind];let detailedSpent=num(config.spent);openModal(config.title,[{name:'name',label:'Название',value:config.title},{name:'plan',label:'Потратить в этом месяце, BYN',type:'money',whole:kind==='payment',value:kind==='payment'?wholePayment(config.plan):config.plan},{name:'spent',label:'Потрачено, BYN',type:'money',whole:kind==='payment',value:kind==='payment'?wholePayment(config.spent):config.spent},{name:'fullSpent',label:'Вся сумма потрачена',type:'checkbox',value:isEnvelopeFullySpent(p,'mandatory:'+kind)}],async v=>{const oldSpent=num(config.spent),newActual=v.fullSpent?detailedSpent:num(v.spent);setEnvelopeFullySpent(p,'mandatory:'+kind,!!v.fullSpent);if(kind!=='payment')(p.envelopeAllocations??={})[kind]=num(v.plan);if(kind==='payment')setSectionLabel('payments',v.name);else setMandatoryLabel(kind,v.name);if(kind==='housing'){p.mandatory.housingPlan=num(v.plan);p.mandatory.housingSpent=newActual}else if(kind==='payment'){if(!state.payments.includes(pay))state.payments.push(pay);pay.planned=editedPayment(v.plan,pay.planned);pay.paid=editedPayment(newActual,oldSpent)}const newSpent=kind==='housing'?num(p.mandatory.housingSpent):num(pay.paid);recordAccountDelta(-(newSpent-oldSpent),{type:'expense',date:todayISO(),periodKey:p.key,categoryId:`mandatory:${kind}`,linkedId:kind==='payment'?`payment:${pay.id}`:'',note:v.name.trim()||config.title});await commit();closeModal();});
  if(typeof document!=='undefined'){
    const body=$('#modalBody'),amount=body.querySelector('[name=spent]'),all=body.querySelector('[name=fullSpent]'),plan=body.querySelector('[name=plan]');
    const update=()=>{if(!amount||!all)return;if(all.checked){if(!amount.readOnly)detailedSpent=num(amount.value);amount.value=plan.value;amount.readOnly=true;}else{if(amount.readOnly)amount.value=detailedSpent;amount.readOnly=false;}};
    update();body.onchange=e=>{if(e.target===all||e.target===plan)update();};
  }
}

const iconOptions=['wallet','home','calendar','piggy','paw','bag','money','utensils','dumbbell','sparkles','heart','shirt','gift','ticket','palette','shield'].map(i=>({label:i,value:i}));
const colorOptions=[
  ['Молочный','#ffffff'],['Графит','#202820'],['Лайм','#c5ec63'],['Мята','#9de3c3'],
  ['Лаванда','#d0b9f5'],['Персик','#ffc69a'],['Небо','#b0d8ff'],['Песок','#ded4b5'],
  ['Роза','#f3bdcd'],['Шалфей','#b2d0b5'],['Лимон','#f3df91'],['Облако','#e1e6eb']
].map(([label,value])=>({label,value}));
function navIconModal(id){
  const item=menuIconItem(id);if(!item)return;
  const isSettings=id==='settings';
  const settings=navIconSettings(), current=settings[id]||{};
  const fields=[...(isSettings?[]:[{name:'name',label:'Название',value:sectionLabel(item.id)}]),{name:'icon',label:'Стандартная иконка',type:'select',value:current.icon||item.icon,options:iconOptions},{name:'image',label:'Своя картинка',type:'file',crop:true,preview:current.image||'',accept:'image/png,image/jpeg,image/webp,image/*',help:'PNG с прозрачным фоном сохранится вместе с альфа-каналом. После выбора файла можно вручную настроить кроп.'}];
  openModal(isSettings?'Кнопка настроек':`Раздел: ${sectionLabel(item.id)}`,fields,async v=>{
    if(!isSettings)setSectionLabel(id,v.name);
    const image=v.image?await imageToDataUrl(v.image,160,cropOptions(v,'image')):current.image||'';
    settings[id]={icon:v.icon||item.icon,image};
    if(settings[id].icon===item.icon&&!settings[id].image)delete settings[id];
    const linkedCategory=state.categories?.find(c=>c.id===id&&['food','pet'].includes(c.kind));
    if(linkedCategory){linkedCategory.icon=v.icon||linkedCategory.icon;linkedCategory.iconImage=image||'';}
    await commit();closeModal();
  },{extraAction:current.icon||current.image?{label:'Сбросить иконку',handler:async()=>{delete settings[id];await commit();closeModal();}}:null});
}
function petAvatarModal(){
  openModal('Аватар питомца',[{name:'avatar',label:'Картинка питомца',type:'file',crop:true,preview:state.pet.avatarImage||'./icons/universal/04-avatar/pet-avatar.png',accept:'image/png,image/jpeg,image/webp,image/*',help:'Можно загрузить новую картинку, настроить кроп или сбросить к стандартной.'}],async v=>{if(v.avatar)state.pet.avatarImage=await imageToDataUrl(v.avatar,512,cropOptions(v,'avatar'));await commit();closeModal();},{extraAction:state.pet.avatarImage?{label:'Вернуть стандартную картинку',handler:async()=>{state.pet.avatarImage='';await commit();closeModal();}}:null});
}
function openCategoryEditor(id){
  const c=categoryById(id), p=selectedPeriod(), b=categoryBudget(p,c);const deletable=!['food','pet'].includes(c.kind);
  const fields=[{name:'name',label:'Название',value:c.name},{name:'plan',label:'Отложено в конверт, BYN',type:'money',value:envelopeSummary(p,c).allocated},{name:'icon',label:'Иконка',type:'select',value:c.icon,options:iconOptions},{name:'iconImage',label:'Своя иконка',type:'file',crop:true,preview:c.iconImage||'',help:'Загруженная картинка заменит выбранную иконку. После выбора файла можно вручную настроить кроп.'},{name:'color',label:'Цвет',type:'palette',value:c.color,options:colorOptions},{name:'visible',label:'Показывать категорию',type:'checkbox',value:c.visible}];
  openModal('Категория',fields,async v=>{
    c.name=v.name.trim()||c.name;
    if(['food','pet'].includes(c.kind))setSectionLabel(c.id,c.name);
    c.icon=v.icon;c.color=v.color;c.visible=v.visible;
    if(v.iconImage)c.iconImage=await imageToDataUrl(v.iconImage,256,cropOptions(v,'iconImage'));
    if(['food','pet'].includes(c.kind)){
      const item=navDefaults.find(x=>x.id===c.id);
      navIconSettings()[c.id]={icon:c.icon||item?.icon,image:c.iconImage||''};
      if(navIconSettings()[c.id].icon===item?.icon&&!navIconSettings()[c.id].image)delete navIconSettings()[c.id];
    }
    const plan=num(v.plan);
    setEnvelopeAllocation(p,c,plan);
    await commit();closeModal();
  },{extraAction:deletable?{label:'Удалить категорию',handler:async()=>{if(await deleteBudgetCategory(id))closeModal();}}:null});
}

function openNewCategory(){openModal('Новая категория',[{name:'name',label:'Название',required:true},{name:'plan',label:'Отложено в конверт, BYN',type:'money',value:0},{name:'icon',label:'Иконка',type:'select',value:'wallet',options:iconOptions},{name:'iconImage',label:'Своя иконка',type:'file',crop:true,help:'Можно загрузить свою картинку и вручную настроить кроп.'},{name:'color',label:'Цвет',type:'palette',value:'#C8E4E8',options:colorOptions}],async v=>{const id=`category-${uid()}`;const order=Math.max(0,...state.categories.map(c=>c.order))+1;state.categories.push({id,name:v.name.trim()||'Новая категория',icon:v.icon,iconImage:v.iconImage?await imageToDataUrl(v.iconImage,256,cropOptions(v,'iconImage')):'',color:v.color,kind:'monthly',order,visible:true});Object.values(state.periods).forEach(period=>{period.categoryBudgets[id]={plan:period.key===selectedPeriodKey?num(v.plan):0,spent:0}});if(num(v.plan)>0){const ids=monthCategoryIds(selectedPeriod());if(!ids.includes(id))ids.push(id);}await commit();closeModal();});}

function savingsModal(type){
 const period=selectedPeriod();
 openModal(type==='deposit'?'Перевести в накопления':'Вернуть из накоплений',[
  {name:'currency',label:'Валюта накоплений',type:'select',value:'usd',options:[{value:'usd',label:'USD'},{value:'byn',label:'BYN'}]},
  {name:'amount',label:'Сумма в выбранной валюте',type:'money',min:0,required:true},
  {name:'accountByn',label:type==='deposit'?'Списать с обычного счета, BYN':'Вернуть на обычный счет, BYN',type:'money',min:0,help:'Для BYN приложение возьмет ту же сумму. Для USD укажи реальную сумму обмена в BYN.'},
  {name:'period',label:'Месяц бюджета',type:'month',required:true,value:period.key,help:'Перевод и запись в истории относятся к этому месяцу.'},
  {name:'date',label:'Дата',type:'date',value:todayISO()},
  {name:'note',label:'Комментарий',value:''}
 ],async v=>{
  const currency=v.currency==='byn'?'byn':'usd',amount=num(v.amount),accountAmount=currency==='byn'?amount:num(v.accountByn);
  if(amount<=0){toast('Введи сумму');return;}
  if(accountAmount<=0){toast('Введи изменение обычного счета в BYN');return;}
  if(type==='withdraw'){
    const available=currency==='byn'?savingsBalanceByn(state):savingsBalanceUsd(state);
    if(amount>available){toast('В накоплениях доступно '+(currency==='byn'?formatByn(Math.max(0,available)):formatUsd(Math.max(0,available)))+'. Введи меньшую сумму.');return;}
  }
  const key=v.period??period.key;
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)){toast('Выбери месяц бюджета');return;}
  ensurePeriod(state,key);
  const date=v.date||todayISO(),note=v.note.trim()||`${type==='deposit'?'В накопления':'Из накоплений'} ${currency.toUpperCase()}`;
  const transaction={id:uid(),type,currency,amountUsd:currency==='usd'?amount:0,amountByn:currency==='byn'?amount:0,accountAmountByn:accountAmount,exchangeRate:currency==='usd'?roundMoney(accountAmount/amount):1,date,note,periodKey:key};
  const accountTransaction=recordAccountDelta(type==='deposit'?-accountAmount:accountAmount,{type:type==='deposit'?'transfer_out':'transfer_in',date,periodKey:key,note,linkedId:`savings:${transaction.id}`});
  transaction.accountTransactionId=accountTransaction.id;
  state.savings.push(transaction);
  await commit();closeModal();
 });
}
function savingsPeriodModal(id){
 const transaction=state.savings.find(t=>t.id===id);
 if(!transaction)return;
 const linked=state.account.transactions.filter(t=>t.id===transaction.accountTransactionId||t.linkedId===`savings:${id}`);
 if(!linked.length){toast('У этой записи нет связанного перевода бюджета');return;}
 openModal('Месяц перевода',[
  {name:'period',label:'Месяц бюджета',type:'month',required:true,value:savingsTransactionPeriodKey(state,transaction),help:'Перенос сохраняет сумму, дату и баланс накоплений. Списание и история переходят в выбранный месяц.'}
 ],async v=>{
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(v.period)){toast('Выбери месяц бюджета');return;}
  ensurePeriod(state,v.period);
  transaction.periodKey=v.period;
  for(const entry of linked)entry.periodKey=v.period;
  await commit();closeModal();
 });
}

function safetyModal(){openModal('Подушка безопасности',[
  {name:'amount',label:'Сумма в сейфе, USD',type:'money',min:0,value:state.safety.amountUsd},
  {name:'accountByn',label:'Изменение обычного счета, BYN',type:'money',min:0,help:'Укажи реальные BYN перевода. Подушка учитывается отдельно от Копилочки.'},
  {name:'goal',label:'Цель, USD',type:'money',min:0,value:state.safety.goalUsd||0},
  {name:'icon',label:'Иконка',type:'select',value:state.safety.icon||'shield',options:iconOptions},
  {name:'iconImage',label:'Своя иконка сейфа',type:'file',crop:true,preview:state.safety.iconImage||'',help:'Картинка будет обрезана в квадрат без потери прозрачности, кроп можно настроить вручную.'}
],async v=>{
  const oldAmount=num(state.safety.amountUsd),newAmount=num(v.amount),difference=roundMoney(newAmount-oldAmount),accountAmount=num(v.accountByn);
  if(difference!==0&&accountAmount<=0){toast('Введи изменение обычного счета в BYN');return;}
  state.safety.amountUsd=newAmount;state.safety.goalUsd=num(v.goal);state.safety.icon=v.icon||'shield';
  if(v.iconImage)state.safety.iconImage=await imageToDataUrl(v.iconImage,256,cropOptions(v,'iconImage'));
  if(difference!==0){
    const transaction={id:uid(),type:difference>0?'topup':'spend',amountUsd:Math.abs(difference),accountAmountByn:accountAmount,date:todayISO(),note:'Подушка безопасности'};
    const key=accountPeriodKey(transaction.date),period=ensurePeriod(state,key);
    const accountTransaction=recordAccountDelta(difference>0?-accountAmount:accountAmount,{type:difference>0?'transfer_out':'transfer_in',date:transaction.date,periodKey:key,categoryId:'',note:transaction.note,linkedId:`safety:${transaction.id}`});
    transaction.accountTransactionId=accountTransaction?.id||'';state.safety.transactions.push(transaction);
  }
  await commit();closeModal();
},{extraAction:state.safety.iconImage?{label:'Сбросить свою иконку',handler:async()=>{state.safety.iconImage='';await commit();closeModal();}}:null});}
function exchangeSavingsBynModal(){
  const byn=savingsBalanceByn(state);
  if(byn<=0)return;
  openModal('Обмен BYN в USD',[{name:'usd',label:'Сколько USD куплено',type:'money',min:0,required:true},{name:'date',label:'Дата',type:'date',value:todayISO()},{name:'note',label:'Комментарий',value:'Обмен накоплений BYN в USD'}],async v=>{
    const usd=num(v.usd), date=v.date||todayISO(), note=v.note.trim()||'Обмен накоплений BYN в USD';
    if(usd<=0){toast('Введи сумму USD');return;}
    const exchangeRate=byn/usd, exchangeId=uid(), periodKey=accountPeriodKey(date);
    state.savings.push({id:uid(),type:'withdraw',currency:'byn',amountUsd:0,amountByn:byn,accountAmountByn:0,exchangeRate,exchangeId,periodKey,date,note});
    state.savings.push({id:uid(),type:'deposit',currency:'usd',amountUsd:usd,amountByn:0,accountAmountByn:0,exchangeRate,exchangeId,periodKey,date,note});
    await commit();closeModal();toast('BYN обменяны в USD');
  });
}
function canRemoveSavings(ids){
  const candidate={...state,savings:state.savings.filter(t=>!ids.includes(t.id))};
  if(savingsBalanceUsd(candidate)<Math.min(0,savingsBalanceUsd(state))||savingsBalanceByn(candidate)<Math.min(0,savingsBalanceByn(state))){toast('Эти накопления уже потрачены или обменены. Сначала отмени связанные траты или обмен.');return false;}
  return true;
}
function deleteSavingsOperation(id){
  const transaction=state.savings.find(t=>t.id===id);
  if(!transaction)return false;
  const ids=state.savings.filter(t=>transaction.exchangeId?t.exchangeId===transaction.exchangeId:t.id===id).map(t=>t.id);
  if(!canRemoveSavings(ids))return false;
  if(transaction.accountTransactionId){if(!deleteAccountOperation(transaction.accountTransactionId))return false;}
  else state.savings=state.savings.filter(t=>!ids.includes(t.id));
  if(transaction.purchaseId){const purchase=state.purchases.find(item=>item.id===transaction.purchaseId);if(purchase){purchase.completed=false;delete purchase.completedAt;delete purchase.paidFrom;}}
  return true;
}
function petTransactionModal(type){openModal(type==='topup'?'Перевести питомцу':'Потратить из баланса питомца',[{name:'amount',label:'Сумма, BYN',type:'money',min:0,required:true},{name:'date',label:'Дата',type:'date',value:todayISO()},{name:'note',label:'Комментарий',value:''}],async v=>{const amount=num(v.amount),date=v.date||todayISO();if(amount<=0){toast('Введи сумму');return;}const tx={id:uid(),type,amountByn:amount,date,periodKey:accountPeriodKey(date),note:v.note.trim()};state.pet.balanceByn=roundMoney(petBalanceByn(state)+(type==='topup'?amount:-amount));if(type==='topup'){const key=accountPeriodKey(date),p=ensurePeriod(state,key);p.categoryBudgets.pet=p.categoryBudgets.pet||{plan:0,spent:0};p.categoryBudgets.pet.spent=roundMoney(num(p.categoryBudgets.pet.spent)+amount);tx.budgetPeriodKey=key;const accountTransaction=recordAccountDelta(-amount,{type:'transfer_out',date,periodKey:key,categoryId:'pet',note:tx.note||sectionLabel('pet'),linkedId:`pet:${tx.id}`});tx.accountTransactionId=accountTransaction?.id||'';}state.pet.transactions.push(tx);await commit();closeModal();});}
function rollbackCompletedNeed(item){
  const transactions=state.pet.transactions.filter(t=>t.needId===item.id);
  state.pet.balanceByn=roundMoney(petBalanceByn(state)+transactions.reduce((sum,t)=>sum+num(t.amountByn),0));
  state.pet.transactions=state.pet.transactions.filter(t=>t.needId!==item.id);
  item.completed=false;
}
function needModal(item=null){openModal(item?'План питомца':'Добавить для питомца',[{name:'name',label:'Что нужно',value:item?.name||'',required:true},{name:'cost',label:'Стоимость, BYN',type:'money',value:item?.costByn||0},{name:'due',label:'Срок',type:'date',value:item?.dueDate||''},{name:'note',label:'Комментарий',value:item?.note||''}],async v=>{if(item){if(item.completed&&num(v.cost)!==num(item.costByn))rollbackCompletedNeed(item);item.name=v.name;item.costByn=num(v.cost);item.dueDate=v.due;item.note=v.note}else state.pet.needs.push({id:uid(),periodKey:petViewPeriod().key,name:v.name,costByn:num(v.cost),dueDate:v.due,note:v.note,completed:false});await commit();closeModal();},{extraAction:item?{label:'Удалить',handler:async()=>{rollbackCompletedNeed(item);state.pet.needs=state.pet.needs.filter(n=>n.id!==item.id);await commit();closeModal();}}:null});}
function giftTransactionModal(type){openModal(type==='topup'?'Перевести в конверт подарков':'Потратить из конверта подарков',[{name:'amount',label:'Сумма, BYN',type:'money',min:0,required:true},{name:'date',label:'Дата',type:'date',value:todayISO()},{name:'note',label:'Комментарий',value:''}],async v=>{const amount=num(v.amount),date=v.date||todayISO();if(amount<=0){toast('Введи сумму');return;}const transaction={id:uid(),type,amountByn:amount,date,periodKey:accountPeriodKey(date),note:v.note.trim()};if(type==='topup'){const key=accountPeriodKey(date),period=ensurePeriod(state,key);period.categoryBudgets.gifts=period.categoryBudgets.gifts||{plan:0,spent:0};period.categoryBudgets.gifts.spent=roundMoney(num(period.categoryBudgets.gifts.spent)+amount);transaction.budgetPeriodKey=key;const accountTransaction=recordAccountDelta(-amount,{type:'transfer_out',date,periodKey:key,categoryId:'gifts',note:transaction.note||'Конверт подарков',linkedId:`gifts:${transaction.id}`});transaction.accountTransactionId=accountTransaction?.id||'';}state.gifts.transactions.push(transaction);await commit();closeModal();});}
function rollbackCompletedGift(item){
  state.gifts.transactions=state.gifts.transactions.filter(t=>t.giftPlanId!==item.id);
  item.completed=false;
}
function giftModal(item=null){const recipients=[...new Set([...(state.gifts.recipients||[]),'Близким','Семье','Другому'])];openModal(item?'Подарок':'Новый подарок',[{name:'name',label:'Название',value:item?.name||'',required:true},{name:'recipient',label:'Кому',type:'select',value:item?.recipient||recipients[0],options:recipients.map(r=>({value:r,label:r}))},{name:'recipientCustom',label:'Другой получатель',value:'',help:'Заполни, если нужно добавить новый пресет.'},{name:'cost',label:'Стоимость, BYN',type:'money',value:item?.costByn||0},{name:'color',label:'Цвет карточки',type:'palette',value:item?.color||'#FBC9AE',options:colorOptions},{name:'link',label:'Ссылка',value:item?.link||''},{name:'image',label:'Изображение',type:'file',preview:item?.imageDataUrl||'',help:'Можно прикрепить фото или скрин подарка.'},{name:'note',label:'Комментарий',value:item?.note||''}],async v=>{const recipient=(v.recipientCustom||'').trim()||v.recipient;if(!state.gifts.recipients.includes(recipient))state.gifts.recipients.push(recipient);const imageDataUrl=v.image?await imageToDataUrl(v.image):item?.imageDataUrl||'';if(item){if(item.completed&&num(v.cost)!==num(item.costByn))rollbackCompletedGift(item);item.name=v.name;item.recipient=recipient;item.costByn=num(v.cost);item.color=v.color;item.link=v.link;item.note=v.note;item.imageDataUrl=imageDataUrl}else state.gifts.plans.push({id:uid(),periodKey:selectedPeriod().key,name:v.name,recipient,costByn:num(v.cost),color:v.color,link:v.link,note:v.note,imageDataUrl,completed:false});await commit();closeModal();},{extraAction:item?{label:'Удалить подарок',handler:async()=>{rollbackCompletedGift(item);state.gifts.plans=state.gifts.plans.filter(g=>g.id!==item.id);await commit();closeModal();}}:null});}
function rollbackCompletedPurchase(item){
  if(!item?.completed)return;
  if(item.paidFrom==='account'){
    const accountIds=state.account.transactions.filter(transaction=>transaction.linkedId===`purchase:${item.id}`).map(transaction=>transaction.id);
    for(const id of accountIds.reverse())if(!deleteAccountOperation(id))return false;
  }else if(item.paidFrom==='savings'){
    state.savings=state.savings.filter(transaction=>transaction.purchaseId!==item.id);
  }else if(item.paidFrom==='safety'){
    const transactions=state.safety.transactions.filter(transaction=>transaction.purchaseId===item.id);
    state.safety.amountUsd=roundMoney(num(state.safety.amountUsd)+transactions.reduce((sum,transaction)=>sum+num(transaction.amountUsd),0));
    state.safety.transactions=state.safety.transactions.filter(transaction=>transaction.purchaseId!==item.id);
  }
  item.completed=false;delete item.completedAt;delete item.paidFrom;
}
function purchaseModal(item=null){
  openModal(item?'Покупка':'Новая покупка',[
    {name:'name',label:'Название',value:item?.name||'',required:true},
    {name:'priority',label:'Раздел',type:'select',value:item?.priority||purchaseTab,options:Object.entries(purchaseTitles).map(([value,label])=>({value,label}))},
    {name:'cost',label:'Стоимость, USD',type:'money',value:purchaseCostUsd(item)},
    {name:'image',label:'Изображение',type:'file',preview:item?.imageDataUrl||'',help:'Можно добавить фото товара или скрин.'},
    {name:'note',label:'Комментарий',value:item?.note||''}
  ],async v=>{
    const imageDataUrl=v.image?await imageToDataUrl(v.image):item?.imageDataUrl||'';
    if(item){
      if(item.completed&&num(v.cost)!==purchaseCostUsd(item)&&rollbackCompletedPurchase(item)===false)return;
      item.name=v.name;item.priority=v.priority;item.costUsd=num(v.cost);delete item.costByn;item.note=v.note;item.imageDataUrl=imageDataUrl;
    }else state.purchases.push({id:uid(),name:v.name,priority:v.priority,costUsd:num(v.cost),note:v.note,imageDataUrl,completed:false});
    purchaseTab=v.priority;await commit();closeModal();
  },{extraAction:item?{label:'Удалить',handler:async()=>{if(!deletePurchase(item.id))return;await commit();closeModal();}}:null});
}
function completePurchaseModal(item){
  const categories=visibleCategories();
  openModal(`Купить · ${item.name}`,[
    {name:'source',label:'Откуда списать',type:'select',value:'savings',options:[{value:'savings',label:'Накопления USD'},{value:'safety',label:'Подушка безопасности USD'},{value:'account',label:'Обычный счет BYN'}]},
    {name:'accountByn',label:'Сумма с обычного счета, BYN',type:'money',min:0,help:'Нужно заполнить только при оплате с обычного счета.'},
    {name:'category',label:'Категория для обычного счета',type:'select',value:categories[0]?.id||'',options:categories.map(category=>({value:category.id,label:categoryCaption(category)}))},
    {name:'date',label:'Дата',type:'date',value:todayISO()}
  ],async v=>{
    const cost=purchaseCostUsd(item),date=v.date||todayISO();
    if(v.source==='savings'){
      if(savingsBalanceUsd(state)<cost){toast('В накоплениях недостаточно USD');return;}
      state.savings.push({id:uid(),type:'withdraw',currency:'usd',amountUsd:cost,amountByn:0,accountAmountByn:0,date,note:`Покупка: ${item.name}`,purchaseId:item.id});
    }else if(v.source==='safety'){
      if(num(state.safety.amountUsd)<cost){toast('В подушке недостаточно USD');return;}
      state.safety.amountUsd=roundMoney(num(state.safety.amountUsd)-cost);
      state.safety.transactions.push({id:uid(),type:'spend',amountUsd:cost,accountAmountByn:0,date,note:`Покупка: ${item.name}`,purchaseId:item.id});
    }else{
      const amount=num(v.accountByn),category=categoryById(v.category);
      if(amount<=0){toast('Введи сумму списания в BYN');return;}
      if(!category){toast('Выбери категорию');return;}
      const period=ensurePeriod(state,accountPeriodKey(date));
      if(category.kind==='food'){
        const index=currentWeekIndex(period.key,new Date(`${date}T12:00:00`),state.settings),week=period.foodWeeks[index]||period.foodWeeks[0];
        if(week)week.spent=roundMoney(num(week.spent)+amount);
      }else{
        period.categoryBudgets[category.id]=period.categoryBudgets[category.id]||{plan:0,spent:0};
        period.categoryBudgets[category.id].spent=roundMoney(num(period.categoryBudgets[category.id].spent)+amount);
      }
      const transaction=recordAccountDelta(-amount,{type:'expense',date,periodKey:period.key,categoryId:category.id,note:`Покупка: ${item.name}`,linkedId:`purchase:${item.id}`});
      if(category.kind==='food')rebalanceFoodPlan(period);
    if(category.kind==='food'&&transaction){const week=period.foodWeeks[currentWeekIndex(period.key,new Date(`${date}T12:00:00`),state.settings)]||period.foodWeeks[0];transaction.foodChanges=[{weekId:week.id,start:week.start,deltaSpent:amount}];}
    }
    item.completed=true;item.completedAt=date;item.paidFrom=v.source;await commit();closeModal();
  },{submitLabel:'Подтвердить покупку'});
}
async function resetSelectedMonth(){
  const key=selectedPeriodKey;
  if(!confirm(`Полностью сбросить ${periodTitle(key)}?

Будут удалены доходы, перенос остатка, планы, расходы, выбранные категории и платежи этого месяца. Переводы и траты в накоплениях и конвертах за этот месяц тоже будут отменены. Другие месяцы и настройки сохранятся.

После сброса можно отменить действие кнопкой отмены на главной.`))return;
  const before=cloneState(state);
  const belongs=tx=>{
    const linked=state.account.transactions.find(a=>a.id===tx.accountTransactionId);
    return (tx.periodKey||tx.budgetPeriodKey||(linked?accountTransactionPeriodKey(state,linked):tx.date?accountPeriodKey(tx.date):''))===key;
  };
  const removedAccount=state.account.transactions.filter(t=>accountTransactionPeriodKey(state,t)===key);
  const purchaseIds=new Set(removedAccount.filter(t=>String(t.linkedId||'').startsWith('purchase:')).map(t=>t.linkedId.slice(9)));
  const removedSavings=state.savings.filter(t=>savingsTransactionPeriodKey(state,t)===key);
  const removedSavingsIds=new Set(removedSavings.map(t=>t.id));
  const removedExchangeIds=new Set(removedSavings.filter(t=>t.exchangeId).map(t=>t.exchangeId));
  if(state.savings.some(t=>t.exchangeId&&removedExchangeIds.has(t.exchangeId)&&!removedSavingsIds.has(t.id))){
    toast('Сброс невозможен: часть связанного обмена находится в другом месяце. Сначала отмени обмен.');return;
  }
  if(!canRemoveSavings([...removedSavingsIds]))return;
  removedSavings.forEach(t=>{if(t.purchaseId)purchaseIds.add(t.purchaseId);});
  state.savings=state.savings.filter(t=>!removedSavings.includes(t));
  for(const owner of ['pet','gifts','safety']){
    const bucket=state[owner];if(!bucket?.transactions)continue;
    const removed=bucket.transactions.filter(belongs);
    for(const tx of removed){
      if(owner==='pet')bucket.balanceByn=roundMoney(num(bucket.balanceByn)+(tx.type==='topup'?-1:1)*num(tx.amountByn));
      if(owner==='safety')bucket.amountUsd=roundMoney(num(bucket.amountUsd)+(tx.type==='topup'?-1:1)*num(tx.amountUsd));
      if(tx.purchaseId)purchaseIds.add(tx.purchaseId);
      if(tx.needId){const item=state.pet.needs.find(x=>x.id===tx.needId);if(item)item.completed=false;}
      if(tx.giftPlanId){const item=state.gifts.plans.find(x=>x.id===tx.giftPlanId);if(item)item.completed=false;}
    }
    bucket.transactions=bucket.transactions.filter(t=>!removed.includes(t));
  }
  if(num(state.safety?.amountUsd)<0||num(state.pet?.balanceByn)<0){
    state=before;toast('Сброс невозможен: переводы этого месяца уже потрачены в другом месяце. Сначала отмени связанные траты.');return;
  }
  state.purchases.forEach(item=>{if(purchaseIds.has(item.id)){item.completed=false;delete item.completedAt;delete item.paidFrom;}});
  state.account.balanceByn=roundMoney(num(state.account.balanceByn)-removedAccount.filter(t=>t.affectsAccountBalance!==false).reduce((sum,t)=>sum+num(t.deltaByn),0));
  state.account.transactions=state.account.transactions.filter(t=>!removedAccount.includes(t));
  state.payments=state.payments.filter(p=>p.periodKey!==key);
  const clearedPlans={...state.periods[key]};resetEnvelopePlans(clearedPlans);
  state.periods[key]=createPeriod(key);
  state.periods[key].excludedPetNeedIds=clearedPlans.excludedPetNeedIds;
  state.periods[key].excludedGiftPlanIds=clearedPlans.excludedGiftPlanIds;
  state.periods[key].resetAt=new Date().toISOString();
  state.periods[key].selectedCategoryIds=[];
  state.periods[key].foodAllocated=0;
  // No payment allocation is necessary when the schedule is empty. A new
  // payment added later will reserve its own scheduled amount by default.
  state.periods[key].envelopeAllocations={housing:0};
  state.periods[key].carryoverConfirmed=true;
  ensurePeriod(state,key);
  try{await commit();toast('Месяц полностью сброшен. Действие можно отменить на главной.');}
  catch(error){state=before;renderAll();throw error;}
}

function paymentModal(item=null){
  openModal(item?'Платеж':'Новый платеж',[
    {name:'title',label:'Название',value:item?.title||''},
    {name:'period',label:'Месяц',type:'month',required:true,value:item?.periodKey||selectedPeriodKey},
    {name:'planned',label:'План, BYN',type:'money',whole:true,required:true,value:item?wholePayment(item.planned):'',placeholder:item?'':String(paymentPageSummary().unallocated).replace('.',','),help:item?'':`Рекомендуется ${formatByn(paymentPageSummary().unallocated)} — ещё не распределено по графику. Это подсказка; введи нужную сумму.`},
    {name:'paid',label:'Оплачено, BYN',type:'money',whole:true,value:wholePayment(item?.paid)},
    ...(item&&num(item.paid)!==wholePayment(item.paid)?[{name:'bookRounded',type:'checkbox',label:'Заменить точную оплату округлённой суммой',value:false}]:[]),
    {name:'note',label:'Комментарий',value:item?.note||''}
  ],async v=>{
    const target=item||{id:uid(),title:'',periodKey:v.period,planned:0,paid:0,note:''},oldPaid=num(target.paid);
    if(target.periodKey!==v.period){
      state.account.transactions.filter(t=>t.linkedId===`payment:${target.id}`).forEach(t=>{t.periodKey=v.period;});
    }
    target.title=v.title.trim();target.periodKey=v.period;target.planned=editedPayment(v.planned,target.planned);target.paid=v.bookRounded?wholePayment(v.paid):editedPayment(v.paid,oldPaid);target.note=v.note;
    if(!item)state.payments.push(target);
    recordAccountDelta(-(target.paid-oldPaid),{type:'expense',date:todayISO(),periodKey:target.periodKey,categoryId:'mandatory:payment',note:target.title||sectionLabel('payments'),linkedId:`payment:${target.id}`});
    await commit();closeModal();
  },{extraAction:item?{label:'Удалить',handler:async()=>{
    const accountIds=state.account.transactions.filter(transaction=>transaction.linkedId===`payment:${item.id}`).map(transaction=>transaction.id);
    for(const id of accountIds.reverse())if(!deleteAccountOperation(id))return;
    state.payments=state.payments.filter(p=>p.id!==item.id);await commit();closeModal();
  }}:null});
}
function profileAvatarModal(){
  openModal('Моя аватарка',[
    {name:'avatar',label:'Фото профиля',type:'file',crop:true,preview:profileAvatarSource(),accept:'image/*',help:'Выбери фото. Масштаб и положение помогут настроить кадр для круглой аватарки.'}
  ],async values=>{
    if(values.avatar)state.settings.profileAvatarImage=await imageToDataUrl(values.avatar,512,cropOptions(values,'avatar'));
    await commit();closeModal();
  },{extraAction:state.settings.profileAvatarImage?{label:'Вернуть исходное фото',handler:async()=>{delete state.settings.profileAvatarImage;await commit();closeModal();}}:null});
}
function setSalarySchedule(day,key,date){
  const settings=state.settings;
  if(day==='manual'){
    if(settings.salaryMode==='manual')return;
    settings.salaryMode='manual';
    settings.paydays=[{key,date}];
  }else{
    settings.salaryDay=Math.max(1,Math.min(31,Math.trunc(num(day))||5));
    delete settings.salaryMode;
    delete settings.paydays;
  }
}
function generalModal(){
  const manual=state.settings.salaryMode==='manual';
  openModal('Общие настройки',[
    {name:'name',label:'Имя',value:state.settings.profileName},
    {name:'salaryDay',label:'День зарплаты',type:'select',value:manual?'manual':state.settings.salaryDay,
     options:[{value:'manual',label:'По-разному'},...Array.from({length:31},(_,i)=>({value:i+1,label:(i+1)+'-го'}))]}
  ],async v=>{
    const key=currentPeriod().key;
    state.settings.profileName=v.name.trim()||'Пользователь';
    setSalarySchedule(v.salaryDay,key,toISODate(periodStart(key,state.settings)));
    selectedPeriodKey=foodPeriodKey=observedCurrentPeriodKey=currentPeriod().key;
    await commit();closeModal();
  });
}
function canStartSalaryMonth(){
  return state.settings.salaryMode==='manual'&&state.settings.paydays.at(-1).date<todayISO();
}
function paydayButton(){
  return canStartSalaryMonth()?'<button type="button" class="payday-button" data-payday>Получил ЗП</button>':'';
}
function confirmSalaryMonth(){
  if(!canStartSalaryMonth())return;
  const previous=currentPeriod().key,next=shiftPeriodKey(previous,1);
  openModal('Начать новый финансовый месяц?',[],async()=>{
    if(!canStartSalaryMonth()||previous!==currentPeriod().key)return;
    const before=cloneState(state),selection=[selectedPeriodKey,foodPeriodKey,observedCurrentPeriodKey];
    // The target plan already includes salary. Never post another income.
    state.settings.paydays.push({key:next,date:todayISO()});
    state.settings.carryoverStartPeriod??=previous;
    selectedPeriodKey=foodPeriodKey=observedCurrentPeriodKey=next;
    ensurePeriod(state,next);
    try{await commit();}
    catch(error){
      state=before;
      [selectedPeriodKey,foodPeriodKey,observedCurrentPeriodKey]=selection;
      renderAll();throw error;
    }
    closeModal();
    if(activeScreen==='home')await maybeAskCarryover();
  },{submitLabel:'Начать · '+periodTitle(next)});
}
function appIconModal(){
  const a=appearanceSettings();
  openModal('Иконка приложения',[{name:'appIcon',label:'Изображение иконки',type:'file',crop:true,preview:a.appIcon||'./icons/lifie-pig-180.png',accept:'image/*',help:'На iPhone сохранённый значок может не обновиться автоматически. Для нового значка открой приложение в Safari и добавь его на экран Домой заново. Не очищай данные сайта.'}],async v=>{
    if(v.appIcon)a.appIcon=await imageToDataUrl(v.appIcon,512,cropOptions(v,'appIcon'));
    await commit();closeModal();
  },{extraAction:a.appIcon?{label:'Вернуть свинку',handler:async()=>{delete a.appIcon;await commit();closeModal();}}:null});
}
function appearanceModal(){return APPROVED_THEME;}

const BACKUP_KIND='moi-dengi-full-backup';
const BACKUP_VERSION=2;
function backupSummaryForState(data){
  const periods=Object.keys(data.periods||{}).sort();
  const dataUrlCount=(JSON.stringify(data).match(/data:image\//g)||[]).length;
  return {
    profileName:data.settings?.profileName||'',
    periods:periods.length,
    periodFrom:periods[0]||'',
    periodTo:periods.at(-1)||'',
    categories:Array.isArray(data.categories)?data.categories.length:0,
    payments:Array.isArray(data.payments)?data.payments.length:0,
    savings:Array.isArray(data.savings)?data.savings.length:0,
    purchases:Array.isArray(data.purchases)?data.purchases.length:0,
    accountTransactions:Array.isArray(data.account?.transactions)?data.account.transactions.length:0,
    petTransactions:Array.isArray(data.pet?.transactions)?data.pet.transactions.length:0,
    giftPlans:Array.isArray(data.gifts?.plans)?data.gifts.plans.length:0,
    lifeRecords:Object.values(data.life||{}).filter(Array.isArray).reduce((sum,list)=>sum+list.length+list.reduce((n,item)=>n+(item.entries?.length||0),0),0)+Object.keys(data.life?.monthPlanner||{}).length,
    images:dataUrlCount,
    hasAppearance:!!(data.settings?.appearance?.backgroundImage||data.settings?.appearance?.appIcon)
  };
}
function backupSummaryText(summary){
  return [
    `Профиль: ${summary.profileName||'без имени'}`,
    `Месяцы: ${summary.periods}${summary.periodFrom&&summary.periodTo?` (${summary.periodFrom} — ${summary.periodTo})`:''}`,
    `Категории: ${summary.categories}`,
    `Платежи: ${summary.payments}`,
    `Сбережения: ${summary.savings}`,
    `Покупки: ${summary.purchases}`,
    `Операции счета: ${summary.accountTransactions}`,
    `Операции питомца: ${summary.petTransactions}`,
    `Подарки: ${summary.giftPlans}`,
    `Личные разделы: ${summary.lifeRecords||0} записей`,
    `Картинки/иконки/фон: ${summary.images}`,
    `Внешний вид: ${summary.hasAppearance?'есть':'стандартный'}`
  ].join('\n');
}
async function textChecksum(text){
  if(globalThis.crypto?.subtle){
    const hash=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
    return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');
  }
  let hash=0;for(let i=0;i<text.length;i++)hash=(hash*31+text.charCodeAt(i))>>>0;
  return `fallback-${hash.toString(16)}`;
}
function migrateBackupState(input){
  if(!input||typeof input!=='object')throw new Error('format');
  if(Number(input.version)>VERSION)throw new Error('newer-version');
  if(!Number.isInteger(Number(input.version))||Number(input.version)<1||!input.settings||!input.periods||!Array.isArray(input.categories)||!Array.isArray(input.payments)||!Array.isArray(input.savings)||!Array.isArray(input.purchases))throw new Error('format');
  const restored=structuredClone(input);
  restored.version=VERSION;
  restored.settings=restored.settings&&typeof restored.settings==='object'?restored.settings:{};
  restored.settings.salaryDay??=5;
  restored.settings.navIcons=restored.settings.navIcons&&typeof restored.settings.navIcons==='object'?restored.settings.navIcons:{};
  restored.settings.sectionLabels=restored.settings.sectionLabels&&typeof restored.settings.sectionLabels==='object'?restored.settings.sectionLabels:{};
  restored.settings.mandatoryLabels=restored.settings.mandatoryLabels&&typeof restored.settings.mandatoryLabels==='object'?restored.settings.mandatoryLabels:{};
  restored.categories=Array.isArray(restored.categories)?restored.categories:[];
  restored.periods=restored.periods&&typeof restored.periods==='object'?restored.periods:{};
  restored.payments=Array.isArray(restored.payments)?restored.payments:[];
  restored.savings=Array.isArray(restored.savings)?restored.savings:[];
  restored.purchases=Array.isArray(restored.purchases)?restored.purchases:[];
  for(const [key,period] of Object.entries(restored.periods)){
    if(!period||typeof period!=='object'||Array.isArray(period)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(key))throw new Error('format');
    const defaults=createPeriod(key);
    restored.periods[key]={...defaults,...period,key,mandatory:{...defaults.mandatory,...period.mandatory},categoryBudgets:period.categoryBudgets||defaults.categoryBudgets,foodWeeks:Array.isArray(period.foodWeeks)?period.foodWeeks:defaults.foodWeeks};
  }
  const activePeriod=ensurePeriod(restored,periodKeyForDate(new Date(),restored.settings));
  migrateLegacyAccount(restored,activePeriod);
  restored.pet=restored.pet&&typeof restored.pet==='object'?restored.pet:{balanceByn:0,avatarImage:'',transactions:[],needs:[]};
  restored.pet.transactions=Array.isArray(restored.pet.transactions)?restored.pet.transactions:[];
  restored.pet.needs=Array.isArray(restored.pet.needs)?restored.pet.needs:[];
  restored.safety=restored.safety&&typeof restored.safety==='object'?restored.safety:{amountUsd:0,goalUsd:0,icon:'shield',iconImage:''};
  restored.safety.transactions=Array.isArray(restored.safety.transactions)?restored.safety.transactions:[];
  restored.gifts=restored.gifts&&typeof restored.gifts==='object'?restored.gifts:{balanceByn:0,transactions:[],plans:[],recipients:['Близким','Семье','Другому']};
  restored.gifts.transactions=Array.isArray(restored.gifts.transactions)?restored.gifts.transactions:[];
  restored.gifts.plans=Array.isArray(restored.gifts.plans)?restored.gifts.plans:[];
  restored.gifts.recipients=Array.isArray(restored.gifts.recipients)&&restored.gifts.recipients.length?restored.gifts.recipients:['Близким','Семье','Другому'];
  if(!validateState(restored)||!validLifeData(restored.life))throw new Error('format');
  return restored;
}
async function exportBackup(){
  const payload=structuredClone(state);
  const payloadJson=JSON.stringify(payload);
  const backup={kind:BACKUP_KIND,backupVersion:BACKUP_VERSION,exportedAt:new Date().toISOString(),appStateVersion:VERSION,summary:backupSummaryForState(payload),checksum:await textChecksum(payloadJson),payload};
  const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url;a.download=`moi-dengi-full-backup-${todayISO()}.json`;a.click();URL.revokeObjectURL(url);
  toast('Полная резервная копия сохранена');
}
async function importBackup(file){
  if(DEMO_STAGE!==null){toast('Импорт отключён в тестовом режиме.');return;}
  try{
    const text=await file.text(), parsed=JSON.parse(text.replace(/^\uFEFF/,''));
    if(parsed?.kind==='delishki-menu-profile'){
      if(!validPlannerProfile(parsed)||!parsed.week){
        toast('Некорректный файл меню. Данные не изменены.');
        return;
      }
      openMealPlanner(false,parsed);
      return;
    }
    const isFullBackup=parsed?.kind===BACKUP_KIND;
    const payload=isFullBackup?parsed.payload:parsed;
    if(isFullBackup&&parsed.checksum){
      const actual=await textChecksum(JSON.stringify(payload));
      if(actual!==parsed.checksum)throw new Error('checksum');
    }
    const restored=migrateBackupState(payload), summary=backupSummaryForState(restored);
    const exportedAt=isFullBackup&&parsed.exportedAt?`\nДата копии: ${new Date(parsed.exportedAt).toLocaleString('ru-RU')}`:'';
    if(!confirm(`Восстановить эту резервную копию?${exportedAt}\n\n${backupSummaryText(summary)}\n\nТекущие данные на этом устройстве будут заменены.`))return;
    await saveQueue;
    state=restored;normalizeState();await centerStoredIconImages();
    await commit(true,{petReaction:false});toast('Данные полностью восстановлены');setScreen('home');
  }catch(error){
    if(error?.code==='storage-conflict')return;
    toast(error?.message==='checksum'?'Резервная копия повреждена':error?.message==='newer-version'?'Обнови приложение перед восстановлением':'Не удалось прочитать резервную копию');
  }
}

let deletingProfile=false;
function restartWithoutProfile(){
 const url=new URL(location.href);
 url.searchParams.delete('section');
 url.hash='';
 location.replace(url.href);
}
async function deleteLocalProfile(){
 if(deletingProfile||DEMO_STAGE!==null)return;
 deletingProfile=true;
 try{
   await saveQueue;
   await clearState();
 }catch(error){
   deletingProfile=false;
   if(error?.code==='storage-conflict')showStorageConflict(state,error.message);
   else toast('Не удалось удалить профиль. Попробуй ещё раз.');
   return;
 }
 undoState=null;
 committedState=null;
 restartWithoutProfile();
}
function askDeleteProfile(){
 if(DEMO_STAGE!==null){toast('Тест не меняет твой профиль.');return}
 openModal('Удалить профиль?',[],deleteLocalProfile,{submitLabel:'Удалить профиль'});
 $('#modalBody').innerHTML='<p>С этого устройства удалятся все записи, накопления, меню и настройки. Приложение запустится с нуля.</p><p>Восстановить профиль можно только из сохранённой копии. Скачанные файлы останутся у тебя.</p><button class="text-button" type="button" id="backupBeforeDelete">Скачать копию данных</button>';
 $('#backupBeforeDelete').onclick=exportBackup;
}
function bindOrderEditing(){
  let pending=null,heldRow=null;
  const container=row=>row.closest('#categoryList,#settingsAppSections');
  const stop=()=>{if(pending)clearTimeout(pending.timer);pending=null;};
  function start(row){
    const list=container(row);
    if(!list)return;
    list.classList.add('editing-order');
    if(!list.previousElementSibling?.hasAttribute('data-finish-order')){
      const done=document.createElement('button');
      done.type='button';done.className='order-done';done.dataset.finishOrder='';done.textContent='Готово';
      list.before(done);
      done.onclick=()=>{list.classList.remove('editing-order');done.remove();};
    }
  }
  document.addEventListener('pointerdown',e=>{
    stop();heldRow=null;
    if(!e.isPrimary||e.button!==0)return;
    const row=e.target.closest('[data-month-category],[data-order-section]');
    if(!row||container(row)?.classList.contains('editing-order'))return;
    if(row.hasAttribute('data-month-category')&&!e.target.closest('.receipt-row'))return;
    if(e.target.closest('.settings-actions,.month-pin'))return;
    pending={x:e.clientX,y:e.clientY,id:e.pointerId,timer:setTimeout(()=>{
      start(row);heldRow=row;stop();
    },1500)};
  });
  document.addEventListener('pointermove',e=>{
    if(pending&&(Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>8||e.pointerId!==pending.id))stop();
  },{passive:true});
  for(const type of ['pointerup','pointercancel','scroll'])document.addEventListener(type,stop,true);
  document.addEventListener('contextmenu',e=>{if(pending||heldRow)e.preventDefault();});
  document.addEventListener('click',e=>{
    if(heldRow?.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();heldRow=null;return;}
    const fixedPin=e.target.closest('[data-pin-mandatory]');
    if(fixedPin){
      e.preventDefault();e.stopImmediatePropagation();
      const p=selectedPeriod(),id=fixedPin.dataset.pinMandatory,ids=pinnedMandatory(p);
      p.mandatory.pins=changePin(ids,id,!ids.includes(id));
      commit();return;
    }
    const pin=e.target.closest('[data-pin-category]');
    if(pin){e.preventDefault();e.stopImmediatePropagation();const p=selectedPeriod(),id=pin.dataset.pinCategory,ids=p.pinnedCategoryIds||[];p.pinnedCategoryIds=changePin(ids,id,!ids.includes(id));commit();return;}
    const rename=e.target.closest('[data-rename-budget-category]');
    if(rename){
      const category=categoryById(rename.dataset.renameBudgetCategory);
      openModal('Название категории',[{name:'name',label:'Название',required:true,value:category.name}],async values=>{
        const name=values.name.trim();
        if(!name)return;
        category.name=name;
        if(['food','pet'].includes(category.kind))setSectionLabel(category.id,name);
        await commit();closeModal();
      });
    }
  },true);
  document.addEventListener('keydown',e=>{
    const row=e.target.closest('[data-month-category],[data-order-section]');
    if(row&&e.key==='F2'){e.preventDefault();start(row);}
    if(e.key==='Escape'&&$('#modalBackdrop').hidden)document.querySelector('.order-done')?.click();
  });
}
function bindCategoryDragging(){
  let drag=null,frame=0;
  const scroll=()=>{if(!drag)return;const y=drag.y;let step=y<110?-12:y>window.innerHeight-125?12:0;if(step)window.scrollBy(0,step);frame=requestAnimationFrame(scroll);};
  document.addEventListener('pointerdown',event=>{
    const handle=event.target.closest('[data-drag-category]')||(!event.target.closest('input,.row-edit-tools,.month-pin')&&event.target.closest('#categoryList.editing-order [data-month-category]'));if(!handle||event.button!==0)return;
    const card=handle.closest('[data-month-category]'),list=card.parentElement;
    drag={handle,card,list,id:card.dataset.monthCategory,period:selectedPeriod(),y:event.clientY,changed:false};
    handle.setPointerCapture(event.pointerId);card.classList.add('category-dragging');event.preventDefault();frame=requestAnimationFrame(scroll);
  });
  document.addEventListener('pointermove',event=>{
    if(!drag)return;event.preventDefault();drag.y=event.clientY;
    const target=document.elementsFromPoint(event.clientX,event.clientY).map(el=>el.closest('[data-month-category]')).find(el=>el&&el!==drag.card&&el.parentElement===drag.list);
    if(!target||(drag.period.pinnedCategoryIds||[]).includes(drag.id)!==(drag.period.pinnedCategoryIds||[]).includes(target.dataset.monthCategory))return;
    const cards=[...drag.list.children],down=cards.indexOf(drag.card)<cards.indexOf(target);
    drag.list.insertBefore(drag.card,down?target.nextSibling:target);drag.changed=true;
  },{passive:false});
  const finish=async(event)=>{
    if(!drag)return;const current=drag;drag=null;cancelAnimationFrame(frame);current.card.classList.remove('category-dragging');
    if(event.type==='pointercancel'){renderAll();return;}
    if(current.changed){current.period.selectedCategoryIds=[...current.list.querySelectorAll('[data-month-category]')].map(el=>el.dataset.monthCategory);await commit();}
  };
  document.addEventListener('pointerup',finish);document.addEventListener('pointercancel',finish);
  document.addEventListener('click',event=>{if(event.target.closest('[data-drag-category],#categoryList.editing-order .receipt-row')){event.stopImmediatePropagation();event.preventDefault();}},true);
  document.addEventListener('keydown',async event=>{
    const handle=event.target.closest('[data-drag-category]');if(!handle||!['ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();
    const list=handle.closest('[data-month-category]').parentElement,period=selectedPeriod(),rows=orderedMonthCategories(period),index=rows.findIndex(c=>c.id===handle.dataset.dragCategory),target=rows[index+(event.key==='ArrowUp'?-1:1)];
    if(target&&moveMonthCategory(period,handle.dataset.dragCategory,target.id)){await commit();list.querySelector(`[data-drag-category="${handle.dataset.dragCategory}"]`)?.focus();}
  });
}

function bindStaticEvents(){
  $('#gardenBrand').addEventListener('click',()=>openGardenSection('dashboard'));
  bindCheckpoints();bindCheckpoints($('#petEnvelopeContent'));bindCategoryLayer();
  $('#editPaymentRemainingBtn').addEventListener('click',paymentRemainingModal);
  $('#editAppIconBtn').addEventListener('click',appIconModal);
  $('#profileAvatarBtn').addEventListener('click',profileAvatarModal);$('#editProfileAvatarBtn').addEventListener('click',profileAvatarModal);
  $$('.bottom-nav button[data-nav]').forEach(b=>b.addEventListener('click',()=>setScreen(b.dataset.nav)));
  $('#settingsBtn').addEventListener('click',()=>activeScreen==='life'&&lifeSection==='activity'?sportSettings():openOverlay('settings'));$('#closeOverlayBtn').addEventListener('click',closeOverlay);
  $('#editHomeInfoBtn').addEventListener('click',homeInfoModal);$('#editQuickActionsBtn').addEventListener('click',quickActionsModal);
  $('#carryoverBtn').addEventListener('click',()=>maybeAskCarryover({force:true}));
  $('#editBalanceBtn').addEventListener('click',openBalanceEditor);$('#weekCard').addEventListener('click',()=>showCategoryLayer(state.categories.find(c=>c.kind==='food'),selectedPeriod()));
  $('#monthTitle').addEventListener('click',openMonthCalendar);$('#prevMonth').addEventListener('click',()=>{selectedPeriodKey=shiftPeriodKey(selectedPeriodKey,-1);ensurePeriod(state,selectedPeriodKey);renderAll()});$('#nextMonth').addEventListener('click',()=>{selectedPeriodKey=shiftPeriodKey(selectedPeriodKey,1);ensurePeriod(state,selectedPeriodKey);renderAll()});
  $('#foodPrevMonth').addEventListener('click',()=>{foodPeriodKey=shiftPeriodKey(foodPeriodKey,-1);ensurePeriod(state,foodPeriodKey);renderFood()});$('#foodNextMonth').addEventListener('click',()=>{foodPeriodKey=shiftPeriodKey(foodPeriodKey,1);ensurePeriod(state,foodPeriodKey);renderFood()});
  $('#resetMonthBtn').addEventListener('click',resetSelectedMonth);$('#editPeriodBtn').addEventListener('click',openPeriodEditor);$('#addCategoryBtn').addEventListener('click',()=>monthCategoryPicker());$('#settingsAddCategory').addEventListener('click',openNewCategory);
  $('#depositSavings').addEventListener('click',()=>savingsModal('deposit'));$('#withdrawSavings').addEventListener('click',()=>savingsModal('withdraw'));
  $('#topupPet').addEventListener('click',()=>petTransactionModal('topup'));$('#spendPet').addEventListener('click',()=>petTransactionModal('spend'));$('#addPetNeed').addEventListener('click',()=>needModal());
  $('#calendarSwitch').addEventListener('click',toggleCalendar);
  for(const id of ['pet','personal'])$('#'+id+'Switch').addEventListener('click',()=>toggleMenuTab(id));
  $('#openWelcome').addEventListener('click',()=>startWelcome(false));
  $('#openPigTutorial')?.addEventListener('click',()=>openSeasonalPigTutorial($('#pigTutorialDialog'),new Date().getMonth()+1));
  $('#interfaceSoundSwitch')?.addEventListener('click',()=>setInterfaceSound(!interfaceSoundEnabled()));
  document.addEventListener?.('click',e=>{const b=e.target.closest?.('button');if(!b||b.disabled||b.classList?.contains('seasonal-pig')||b.closest('[data-silent]'))return;interfaceBounce(b);if(b.id!=='interfaceSoundSwitch')playInterfaceTap(b);},true);
  $$('[data-birthdays]').forEach(button=>button.addEventListener('click',birthdayList));
  $('#topupGifts').addEventListener('click',()=>giftTransactionModal('topup'));$('#spendGifts').addEventListener('click',()=>giftTransactionModal('spend'));$('#addGiftPlan').addEventListener('click',()=>giftModal());
  $('#addPurchaseBtn').addEventListener('click',()=>purchaseModal());$('#addPaymentBtn').addEventListener('click',()=>paymentModal());$('#editGeneralBtn').addEventListener('click',generalModal);$('#editAppearanceBtn').addEventListener('click',appearanceModal);
  $('#exportBtn').addEventListener('click',exportBackup);$('#importInput').addEventListener('change',async e=>{const input=e.target,file=input.files?.[0];try{if(file)await importBackup(file);}finally{input.value='';}});$('#resetBtn').addEventListener('click',askDeleteProfile);
  bindModalKeyboard();
  const closeFromUser=()=>{if(!modalSubmitting)closeModal();};
  $('#modalClose').addEventListener('click',closeFromUser);$('#modalCancel').addEventListener('click',closeFromUser);$('#modalBackdrop').addEventListener('click',e=>{if(e.target===e.currentTarget)closeFromUser()});
  $('#modalForm').addEventListener('submit',async e=>{
    e.preventDefault();if(modalSubmitting)return;
    const invalid=[...e.currentTarget.querySelectorAll('[data-money]')].find(input=>!validateMoneyInput(input));
    if(invalid){invalid.reportValidity();return;}
    if(!modalSubmitHandler)return;
    const handler=modalSubmitHandler,values=formValues(e.currentTarget);
    modalSubmitting=true;$('#modalSubmit').disabled=true;
    try{await handler(values);}catch(error){if(error?.code!=='storage-conflict')closeModal();}finally{modalSubmitting=false;if(modalSubmitHandler===handler)$('#modalSubmit').disabled=false;}
  });
  $('#modalBody').addEventListener('click',async e=>{if(e.target.closest('#modalExtra')&&modalExtraHandler)await modalExtraHandler()});
  $('#modalBody').addEventListener('input',e=>{if(e.target.matches('[data-crop-slider]'))updateCropPreview($('#modalBody'),e.target.dataset.cropSlider)});
  $('#modalBody').addEventListener('change',e=>{if(e.target.matches('[data-crop-input]'))updateCropPreview($('#modalBody'),e.target.dataset.cropInput)});
  $('#purchaseTabs').addEventListener('click',e=>{const b=e.target.closest('[data-purchase-tab]');if(!b)return;purchaseTab=b.dataset.purchaseTab;renderPurchases();renderGardenShell()});
}
function bindDelegatedEvents(){
  document.addEventListener('click',e=>{
    const board=e.target.closest('[data-board]');
    if(board){void handleBoard(board.dataset.board);return;}
    if(e.target.closest('[data-payday]')){confirmSalaryMonth();return;}
    if(e.target.closest('[data-diary-income]')){diaryIncomeModal();return;}
    const pig=e.target.closest('[data-garden-pig]');
    if(pig){greetGardenPig(pig);return;}
    const section=e.target.closest('[data-garden-open]');
    if(section){openGardenSection(section.dataset.gardenOpen);return;}
    const finance=e.target.closest('[data-finance-screen]');
    if(finance){setScreen(finance.dataset.financeScreen);return;}
  });
  document.addEventListener('click',async e=>{
    const removeCategory=e.target.closest('[data-picker-delete-category]');
    if(removeCategory){
      const draft=formValues($('#modalForm'));
      if(await deleteBudgetCategory(removeCategory.dataset.pickerDeleteCategory))monthCategoryPicker(draft);
      return;
    }
    const recommendation=e.target.closest('[data-recommend-allocation]');
    if(recommendation){
      const period=ensurePeriod(state,recommendation.dataset.recommendPeriod),id=recommendation.dataset.recommendAllocation;
      const amount=recommendedAllocation(period,id);
      if(!amount)return;
      if(id.startsWith('mandatory:'))(period.envelopeAllocations??={})[id.slice(10)]=amount;
      else{const category=categoryById(id);if(!category)return;setEnvelopeAllocation(period,category,amount);}
      await commit();return;
    }
    if(e.target.closest('[data-expense-picker]')){expensePickerModal();return;}
    const shortcut=e.target.closest('[data-shortcut]');if(shortcut){if(shortcut.dataset.shortcut==='expense')quickExpenseModal();else if(shortcut.dataset.shortcut==='savings')savingsModal('deposit');else if(shortcut.dataset.shortcut==='month')openPeriodEditor();else{if(shortcut.dataset.shortcut==='food')foodPeriodKey=currentPeriod().key;setScreen(shortcut.dataset.shortcut);}return;}
    const dashboard=e.target.closest('[data-dashboard]');if(dashboard){const id=dashboard.dataset.dashboard,category=categoryById(dashboardCategoryId(id));if(category){showCategoryLayer(category,currentPeriod());return;}if(id==='payments')openOverlay('payments');else setScreen(id);return;}
    const nav=e.target.closest('[data-nav-to]');if(nav){setScreen(nav.dataset.navTo);return;}
    if(e.target.closest('[data-open-food]')){foodPeriodKey=selectedPeriodKey;openOverlay('food');return;}
    const detail=e.target.closest('#categoryList [data-category]');if(detail&&(e.target.closest('[data-layer-title]')||!e.target.closest('button,input,label,details,.settings-actions'))){showCategoryLayer(categoryById(detail.dataset.category),selectedPeriod());return;}
    const removeMandatorySection=e.target.closest('[data-remove-mandatory-section]');if(removeMandatorySection){const p=selectedPeriod(),id=removeMandatorySection.dataset.removeMandatorySection;if(id==='payment')p.mandatory.sections=mandatorySections(p).filter(x=>x!==id);await commit();return;}
    const addMandatoryCategory=e.target.closest('[data-add-mandatory-category]');if(addMandatoryCategory){const p=selectedPeriod(),ids=mandatoryCategoryIds(p),id=addMandatoryCategory.dataset.addMandatoryCategory;if(!ids.includes(id))ids.push(id);await commit();return;}
    const removeMandatoryCategory=e.target.closest('[data-remove-mandatory-category]');if(removeMandatoryCategory){const p=selectedPeriod(),id=removeMandatoryCategory.dataset.removeMandatoryCategory;if(id!=='food')p.mandatory.categoryIds=mandatoryCategoryIds(p).filter(x=>x!==id);await commit();return;}
    if(e.target.closest('[data-payment-card]')&&!e.target.closest('.settings-actions')){showPeriodLayer(selectedPeriod(),{panel:'payments'});return;}
    const mandatory=e.target.closest('[data-edit-mandatory]');if(mandatory){openMandatoryEditor(mandatory.dataset.editMandatory);return;}
    const editCategory=e.target.closest('[data-edit-category]');if(editCategory){openCategoryEditor(editCategory.dataset.editCategory);return;}
    if(e.target.closest('[data-settings-category-pins]')){openCategoryPins();return;}
    const settingsCategory=e.target.closest('[data-settings-category]');if(settingsCategory){openCategoryEditor(settingsCategory.dataset.settingsCategory);return;}
    const navIcon=e.target.closest('[data-edit-nav-icon]');if(navIcon){navIconModal(navIcon.dataset.editNavIcon);return;}
    const foodExpense=e.target.closest('[data-food-expense]');if(foodExpense){foodExpenseModal(foodExpense.dataset.foodExpense||null);return;}
    const closure=e.target.closest('[data-undo-closure]');
    if(closure){
      if(confirm('Снять отметку «Потрачено»? Отдельные расходы сохранятся.')){
        setEnvelopeFullySpent(selectedPeriod(),closure.dataset.undoClosure,false);await commit();
      }
      return;
    }
    const accountDelete=e.target.closest('[data-delete-account-tx]');if(accountDelete){if(!confirm('Удалить операцию и отменить ее влияние на деньги?'))return;deleteAccountOperation(accountDelete.dataset.deleteAccountTx);await commit();return;}
    const savingPeriod=e.target.closest('[data-saving-period]');if(savingPeriod){savingsPeriodModal(savingPeriod.dataset.savingPeriod);return;}
    const savingDelete=e.target.closest('[data-delete-saving]');if(savingDelete){if(!confirm('Удалить операцию и отменить перевод или обмен?'))return;deleteSavingsOperation(savingDelete.dataset.deleteSaving);await commit();return;}
    const petDelete=e.target.closest('[data-delete-pet-tx]');if(petDelete){if(!confirm('Удалить операцию и отменить ее влияние на баланс?'))return;const transaction=state.pet.transactions.find(t=>t.id===petDelete.dataset.deletePetTx);if(transaction?.needId){const need=state.pet.needs.find(item=>item.id===transaction.needId);if(need)need.completed=false;}if(transaction?.accountTransactionId)deleteAccountOperation(transaction.accountTransactionId);else if(transaction){if(transaction.type==='topup'&&num(transaction.amountByn)>petBalanceByn(state)){toast('Сначала отмени связанные траты питомца.');return;}state.pet.balanceByn=roundMoney(petBalanceByn(state)+(transaction.type==='topup'?-num(transaction.amountByn):num(transaction.amountByn)));state.pet.transactions=state.pet.transactions.filter(t=>t.id!==transaction.id)}await commit();return;}
    if(e.target.closest('[data-edit-safety]')){safetyModal();return;}
    const completeNeed=e.target.closest('[data-complete-need]');if(completeNeed){const n=state.pet.needs.find(x=>x.id===completeNeed.dataset.completeNeed);if(n&&!n.completed){n.completed=true;const amount=num(n.costByn);if(amount>0){state.pet.balanceByn=roundMoney(petBalanceByn(state)-amount);state.pet.transactions.push({id:uid(),type:'spend',amountByn:amount,date:todayISO(),periodKey:currentPeriod().key,note:`Покупка: ${n.name}`,needId:n.id})}await commit()}return;}
    if(e.target.closest('[data-edit-pet-avatar]')){petAvatarModal();return;}
    const editNeed=e.target.closest('[data-edit-need]');if(editNeed){needModal(state.pet.needs.find(n=>n.id===editNeed.dataset.editNeed));return;}
    const completePurchase=e.target.closest('[data-complete-purchase]');if(completePurchase){const p=state.purchases.find(x=>x.id===completePurchase.dataset.completePurchase);if(p)completePurchaseModal(p);return;}
    const moveWish=e.target.closest('[data-move-purchase]');if(moveWish){if(movePurchase(moveWish.dataset.movePurchase,Number(moveWish.dataset.direction)))await commit();return;}
    const deleteWish=e.target.closest('[data-delete-purchase]');if(deleteWish){const item=state.purchases.find(p=>p.id===deleteWish.dataset.deletePurchase);if(!item)return;if(!confirm(item.completed?'Удалить покупку и отменить связанное списание денег?':'Удалить желание «'+item.name+'»?'))return;if(deletePurchase(item.id))await commit();return;}
    const editPurchase=e.target.closest('[data-edit-purchase]');if(editPurchase){purchaseModal(state.purchases.find(p=>p.id===editPurchase.dataset.editPurchase));return;}
    const completeGift=e.target.closest('[data-complete-gift]');if(completeGift){const g=giftItems(state,selectedPeriod()).find(x=>x.id===completeGift.dataset.completeGift);if(g&&!g.completed){if(g.birthdayId&&!g.costByn){birthdayEditor(g.birthdayId);return;}g.completed=true;const amount=num(g.costByn);if(amount>0)state.gifts.transactions.push({id:uid(),type:'spend',amountByn:amount,date:periodOperationDate(selectedPeriod()),periodKey:selectedPeriod().key,note:`Подарок: ${g.name}`,giftPlanId:g.id});await commit()}return;}
    const editGift=e.target.closest('[data-edit-gift]');if(editGift){const g=giftItems(state,selectedPeriod()).find(x=>x.id===editGift.dataset.editGift);if(g?.birthdayId)birthdayEditor(g.birthdayId);else if(g)giftModal(g);return;}
    const giftDelete=e.target.closest('[data-delete-gift-tx]');if(giftDelete){if(!confirm('Удалить операцию и отменить ее влияние на баланс?'))return;const transaction=state.gifts.transactions.find(t=>t.id===giftDelete.dataset.deleteGiftTx);if(transaction?.giftPlanId){const gift=state.gifts.plans.find(item=>item.id===transaction.giftPlanId);if(gift)gift.completed=false;}if(transaction?.accountTransactionId)deleteAccountOperation(transaction.accountTransactionId);else{if(transaction?.type==='topup'&&num(transaction.amountByn)>giftBalanceByn()){toast('Сначала отмени связанные траты подарков.');return;}state.gifts.transactions=state.gifts.transactions.filter(t=>t.id!==giftDelete.dataset.deleteGiftTx);}await commit();return;}
    const editPayment=e.target.closest('[data-edit-payment]');if(editPayment){const payment=state.payments.find(p=>String(p.id)===editPayment.dataset.editPayment);if(payment)paymentModal(payment);return;}
    if(e.target.closest('[data-edit-savings-goal]')){savingsGoalModal();return;}
    const savingPlan=e.target.closest('[data-edit-savings-plan]');if(savingPlan){savingsPlanModal(savingPlan.dataset.editSavingsPlan);return;}
    const savingYearShift=e.target.closest('[data-savings-year-shift]');if(savingYearShift){savingsViewYear=Math.max(1900,Math.min(9998,(savingsViewYear||Number(selectedPeriod().key.slice(0,4)))+Number(savingYearShift.dataset.savingsYearShift)));renderSavingsPlanning();return;}
    if(e.target.closest('[data-exchange-savings-byn]')){exchangeSavingsBynModal();return;}
  });
  document.addEventListener('change',async e=>{
    if(e.target.matches('[data-money]')&&!validateMoneyInput(e.target)){e.target.reportValidity();return;}
    if(e.target.matches('[data-whole-payment]')&&e.target.value.trim())e.target.value=wholePayment(e.target.value);
    if(e.target.matches('[data-envelope-full-spent]')){const p=ensurePeriod(state,e.target.dataset.envelopePeriod);setEnvelopeFullySpent(p,e.target.dataset.envelopeFullSpent,e.target.checked);await commit();return;}
    if(e.target.matches('[data-mandatory-allocation]')){const p=selectedPeriod();(p.envelopeAllocations??={})[e.target.dataset.mandatoryAllocation]=Math.max(0,parseMoney(e.target.value));await commit();return;}
    if(e.target.matches('[data-category-plan]')){const p=e.target.dataset.envelopePeriod?ensurePeriod(state,e.target.dataset.envelopePeriod):selectedPeriod(),c=categoryById(e.target.dataset.categoryPlan);if(c){const amount=Math.max(0,parseMoney(e.target.value));setEnvelopeAllocation(p,c,amount);await commit()}return;}
    if(e.target.matches('[data-category-spent]')){const p=selectedPeriod(),c=categoryById(e.target.dataset.categorySpent);if(c){const minimum=checkpointTotal(p.categoryBudgets[c.id]?.checkpoints||[],true);if(parseMoney(e.target.value)<minimum){e.target.value=categoryBudget(p,c).spent;toast('Минимальная сумма по списку трат — '+formatByn(minimum));return;}setCategorySpent(p,c,parseMoney(e.target.value));await commit()}return;}
    if(e.target.matches('[data-food-total-plan]')){const p=ensurePeriod(state,foodPeriodKey);setEnvelopeAllocation(p,state.categories.find(c=>c.kind==='food'),Math.max(0,parseMoney(e.target.value)));await commit();return;}
    if(e.target.matches('[data-week-plan]')){const p=ensurePeriod(state,foodPeriodKey),week=p.foodWeeks[num(e.target.dataset.weekPlan)];week.plan=Math.max(0,parseMoney(e.target.value));week.planPinned=e.target.value.trim()!=='';rebalanceFoodPlan(p);await commit();return;}
    if(e.target.matches('[data-week-spent]')){const p=ensurePeriod(state,foodPeriodKey);setFoodWeekSpent(p,num(e.target.dataset.weekSpent),e.target.value);await commit();return;}
    if(e.target.matches('[data-week-closed]')){const p=ensurePeriod(state,foodPeriodKey),week=p.foodWeeks[num(e.target.dataset.weekClosed)];week.closed=e.target.checked;week.manualClosed=e.target.checked;rebalanceFoodPlan(p);await commit();return;}
    if(e.target.matches('[data-utility-paid]')){const p=ensurePeriod(state,e.target.dataset.utilityPaid);p.passThroughs=p.passThroughs?.length?p.passThroughs:[{id:`${p.key}-utilities`,name:'Коммунальные',dueDay:25,amount:120}];p.passThroughs[0].paid=e.target.checked;await commit();return;}
    if(e.target.matches('[data-nav-labels]')){state.settings.navLabels=e.target.checked;await commit();return;}
    if(e.target.matches('[data-nav-item]')){const id=e.target.dataset.navItem;if(['home'].includes(id))return;const list=navItems().filter(x=>!['home'].includes(x));state.settings.navItems=['home',...(e.target.checked?[...list,id]:list.filter(x=>x!==id))];await commit();return;}
  });
  document.addEventListener('input',e=>{if(e.target.matches('[data-money]'))validateMoneyInput(e.target)});
  document.addEventListener('focusin',e=>{if(e.target.matches('input[type="number"],input[data-money]'))e.target.select()});
}

// Personal sections keep their records together in the existing full backup.
const LIFE_SECTIONS={home:'Финанси',plans:'Планы',personal:'Моё',ideas:'Для дома',activity:'Активность',learning:'Изучение',media:'Книги, кино и игры',places:'Места',blog:'Блог',portfolio:'Портфолио',diary:'Дневник',monthPlanner:'Ежедневник'};
let lifeSection='home',lifeDetail=null,activityMonth=toISODate(new Date()).slice(0,7);
let personalController;
function personalUI(){
 return personalController??=createPersonalController({state:()=>state,restore:value=>{state=value;},save:()=>commit(true,{petReaction:false}),render:()=>renderAll(),container:()=>$('#lifeContent'),active:()=>activeScreen==='life'&&lifeSection==='personal',calendar:()=>switchLife('monthPlanner'),esc,icon:gardenLineIcon,uid,today:todayISO,modal:openModal,closeModal,toast});
}
// Separate from legacy nutrition records. Only plain validated data goes into backups.
const plannerKeys=new Set('b2 b3 b5 l3 d1 d6 snack b8 b9 b13 b16 l9 l12 l13 l16 d11 d12 d13 d14 d15 s2 s5 s6'.split(' '));
function plannerRowKey(key,i){
  return plannerKeys.has(key)&&['b','ld','ld','s'][i].includes(key[0]);
}
function validPlannerProfile(p){
  const vector=(a,n,test)=>Array.isArray(a)&&a.length===n&&a.every(test);
  return !!p&&vector(p.targets,4,v=>Number.isInteger(v)&&v>=0&&v<=9999)
    &&vector(p.count,12,v=>typeof v==='boolean')&&typeof p.bigger==='boolean'&&typeof p.show==='boolean'
    &&(p.week===null||vector(p.week,7,row=>typeof row==='string'&&vector(row.split(' '),4,plannerRowKey)));
}
function validMealWeek(p){
  const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
  const map=(v,check)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,x])=>/^[a-z][a-z0-9]*$/i.test(k)&&check(x));
  const portion=(x,i)=>x&&plannerRowKey(x.k,i)&&int(x.n,1,8)&&int(x.w,70,150)
    &&['pro','rich','side','veg'].every(k=>x[k]===undefined||Number.isFinite(x[k])&&x[k]>0&&x[k]<=3)
    &&['fixed','more'].every(k=>x[k]===undefined||typeof x[k]==='boolean')&&(x.extraEgg===undefined||int(x.extraEgg,0,1));
  return !!p&&(p.week===null||Array.isArray(p.week)&&p.week.length===7&&p.week.every(row=>typeof row==='string'&&row.split(' ').length===4&&row.split(' ').every(plannerRowKey)))
    &&int(p.current,0,p.week?3:2)
    &&Array.isArray(p.days)&&p.days.length>0&&p.days.every((d,i)=>int(d,0,6)&&(!i||d>p.days[i-1]))
    &&Array.isArray(p.meals)&&p.meals.length===7&&p.meals.every(row=>Array.isArray(row)&&row.length===4&&row.every(portion))
    &&map(p.bought,n=>int(n,0,1000000))&&map(p.skipped,x=>typeof x==='boolean')&&map(p.moved,d=>int(d,-2,6));
}
function validMealMonday(value){
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d$/.test(value))return false;
  const date=new Date(value+'T12:00:00');
  return date.getDay()===1&&toISODate(date)===value;
}
function validMealPlan(p){
  if(!validPlannerProfile(p)||!validMealWeek(p)||!validMealMonday(p.monday))return false;
  if(!p.home||typeof p.home!=='object'||Array.isArray(p.home)||!Object.entries(p.home).every(([k,n])=>/^[a-z][a-z0-9]*$/i.test(k)&&Number.isInteger(n)&&n>=0&&n<=1000000))return false;
  return p.weeks===undefined||(!!p.weeks&&typeof p.weeks==='object'&&!Array.isArray(p.weeks)&&Object.entries(p.weeks).every(([monday,week])=>validMealMonday(monday)&&validMealWeek(week)));
}
function openMealPlanner(preferences=false,importedProfile=null){
  if(document.getElementById('mealWindow'))return;
  const dialog=document.createElement('dialog'),frame=document.createElement('iframe');
  dialog.id='mealWindow';
  dialog.setAttribute('aria-label','Меню');
  dialog.style.cssText='background:#19131f;color:#fff;border:0;padding:0;width:100%;height:100%;max-width:none;max-height:none;overflow:hidden';
  frame.title='Меню по дням';
  frame.style.cssText='border:0;width:100%;height:100%;display:block';
  frame.mealAPI={
    preferences,importedProfile,
    read:()=>cloneState(state.life?.mealPlanner??null),
    validProfile:validPlannerProfile,
    async write(plan){
      if(!validMealPlan(plan))throw Error('Invalid menu');
      const life=lifeData(),old=life.mealPlanner;
      const next=cloneState(plan);
      life.mealPlanner=next;
      try{await commit(false,{petReaction:false,deferWelcome:!!state.settings.welcomeDeferred});}
      catch(e){if(life.mealPlanner===next)life.mealPlanner=old;throw e;}
    },
    close:()=>dialog.close()
  };
  frame.src='./menu.html?v='+APP_BUILD;
  const overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  dialog.addEventListener('close',()=>{
    document.body.style.overflow=overflow;
    dialog.remove();
    if(['menu','nutrition'].includes(new URLSearchParams(location.search).get('section'))){
      const url=new URL(location.href);
      url.searchParams.delete('section');
      history.replaceState(history.state,'',url);
    }
  },{once:true});
  dialog.append(frame);
  document.body.append(dialog);
  dialog.showModal();
}

function validLifeData(data){
  if(data?.mealPlanner!=null&&!validMealPlan(data.mealPlanner))return false;
  if(data==null)return true;
  if(typeof data!=='object'||Array.isArray(data))return false;
  if(!validOrganizer(data.organizer))return false;
  if(!validPersonal(data.personal))return false;
  if(!validPlannerMonths(data.monthPlanner))return false;
  if(data.nutrition!=null&&!validateNutrition(data.nutrition))return false;
  const record=x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&['text','links','image','image2'].every(k=>x[k]==null||typeof x[k]==='string')&&(x.entries==null||Array.isArray(x.entries)&&x.entries.every(record));
  for(const key of ['ideas','learning','media','places','blog','portfolio','preparation'])if(data[key]!=null&&(!Array.isArray(data[key])||!data[key].every(record)))return false;
  const dated=x=>x&&typeof x.id==='string'&&typeof x.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&!Number.isNaN(Date.parse(x.date));
  if(data.activities!=null&&(!Array.isArray(data.activities)||!data.activities.every(x=>dated(x)&&typeof x.title==='string'&&['gym','steps','other'].includes(x.kind))))return false;
  if(data.diary!=null&&(!Array.isArray(data.diary)||!data.diary.every(x=>dated(x)&&typeof x.title==='string'&&typeof x.html==='string')))return false;
  if(data.customSections!=null&&(!Array.isArray(data.customSections)||!data.customSections.every(s=>s&&typeof s.id==='string'&&s.id.startsWith('section-')&&typeof s.title==='string'&&Array.isArray(s.blocks)&&s.blocks.every(b=>b&&typeof b.id==='string'&&Object.hasOwn(SECTION_BLOCKS,b.type)&&typeof b.title==='string'&&Array.isArray(b.items)&&b.items.every(record)))))return false;
  if(data.weights!=null&&(!Array.isArray(data.weights)||!data.weights.every(x=>dated(x)&&Number.isFinite(x.value)&&x.value>0)))return false;
  return true;
}
function lifeData(){
  state.life??={};
  for(const key of ['ideas','learning','media','places','blog','portfolio','preparation','activities','weights','diary','plans'])if(!Array.isArray(state.life[key]))state.life[key]=[];
  return state.life;
}
function lifeUrl(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:'';}catch{return '';}}
function lifeLinks(text){return String(text||'').split('\n').map(line=>{const url=lifeUrl(line.trim());return url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(new URL(url).hostname)} ↗</a>`:''}).join('');}
function lifePicture(src){return typeof src==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(src)?`<img src="${esc(src)}" alt="" loading="lazy">`:'';}
function switchLife(section){
  if(!['home','activity','monthPlanner','personal'].includes(section)&&!visibleSections().some(s=>s.id===section))return;
  lifeSection=section;lifeDetail=null;
  setScreen(section==='home'?'home':'life');
}
function renderLife(){
  if(!$('#lifeContent'))return;
  const isLife=activeScreen==='life';
  $('#lifeContent').classList.toggle('diary-personal',lifeSection==='personal');
  $('#lifeContent').classList.toggle('life-monochrome',!['monthPlanner','personal','activity'].includes(lifeSection));
  $('#screenTitle').textContent=sectionName(lifeSection);
  $('.bottom-nav').hidden=isLife||lifeSection!=='home';
  renderSectionMenu();renderSectionSettings();
  if(!isLife)return;
  const data=lifeData();
  const custom=customSections().find(s=>s.id===lifeSection);if(custom){renderCustomSection(custom);return;}
  if(lifeSection==='personal'){personalUI().render();return;}
  if(lifeSection==='monthPlanner'){renderMonthPlanner();return;}
  if(lifeSection==='plans'){
    $('#lifeContent').innerHTML=`<form class="plan-entry"><input name="title" required aria-label="Новый план" placeholder="Что запланировать?" autocomplete="off"><button class="mini-icon" type="submit" aria-label="Добавить план">${icon('plus',20)}</button></form><div class="life-stack">${data.plans.map(plan=>`<div class="life-check-row"><label><input type="checkbox" data-plan-check="${esc(plan.id)}" ${plan.done?'checked':''}><span class="${plan.done?'life-done':''}">${esc(plan.title)}</span></label></div>`).join('')}</div>`;
    return;
  }
  if(lifeSection==='diary'){renderDiary();return;}
  if(lifeSection==='activity'){renderLifeActivity();return;}
  const container=$('#lifeContent'),collection=data[lifeSection];
  const book=lifeDetail&&collection.find(item=>item.id===lifeDetail);
  if(book){
    container.innerHTML=`<div class="section-row"><button class="text-button" data-life-back>‹ Все ${lifeSection==='learning'?'темы':'блокноты'}</button><button class="text-button" data-life-edit="${book.id}">Изменить</button></div><h2>${esc(book.title)}</h2>${book.text?`<p class="life-prose">${esc(book.text)}</p>`:''}<div class="section-row"><h2>Материалы</h2><button class="small-button" data-life-note-add>+ Добавить</button></div><div class="life-stack">${(book.entries||[]).map(item=>lifeCard(item,true)).join('')||'<p class="empty-state">Добавь заметку, картинку или ссылку.</p>'}</div>`;
    return;
  }
  const hint={ideas:'Одна задумка — один блокнот.',learning:'Собирай материалы в собственные темы.',media:'То, что хочется прочитать, посмотреть или пройти.',places:'Места, в которых хочется побывать.',blog:'Идеи для TikTok и блога.',portfolio:'Твои работы и будущие задумки.'}[lifeSection];
  container.innerHTML=`<div class="section-row"><p class="section-hint">${hint}</p><button class="small-button" data-life-add>+ Добавить</button></div><div class="${lifeSection==='media'?'life-stack':'life-gallery'}">${collection.map(item=>lifeCard(item)).join('')||'<p class="empty-state">Здесь пока пусто. Добавь первую запись.</p>'}</div>${lifeSection==='blog'?`<div class="section-row"><h2>Доучить / купить</h2><button class="text-button" data-life-prep-add>+ Добавить</button></div><div class="life-stack">${data.preparation.map(item=>`<div class="life-check-row"><label><input type="checkbox" data-life-check="${item.id}" ${item.done?'checked':''}><span class="${item.done?'life-done':''}">${esc(item.title)}</span></label><button class="mini-icon" data-life-prep-edit="${item.id}" aria-label="Изменить пункт">${icon('edit',18)}</button></div>`).join('')||'<p class="empty-state">Общий список подготовки ко всем идеям.</p>'}</div>`:''}`;
}
function lifeCard(item,note=false){
  const book=!note&&['ideas','learning'].includes(lifeSection);
  const badge=lifeSection==='portfolio'?(item.status==='done'?'Готовая работа':'Задумка'):lifeSection==='media'?({book:'Книга',film:'Фильм',series:'Сериал',game:'Игра'}[item.kind]||''):'';
  return `<article class="life-card ${lifeSection==='portfolio'?'portfolio-card':''}"><button class="life-card-open" ${book?'data-life-open':note?'data-life-note-edit':'data-life-edit'}="${esc(item.id)}">${item.image?lifePicture(item.image):lifeSection!=='media'?`<span class="life-cover-placeholder">${icon(book?'book':'sparkles',32)}</span>`:''}<span class="life-card-copy">${badge?`<small class="life-badge ${item.status==='done'?'done':''}">${badge}</small>`:''}<b>${esc(item.title)}</b>${lifeSection==='media'?`<small>${item.rating?`Оценка ${esc(item.rating)} / 5`:'Без оценки'}</small>`:''}</span></button>${!book&&item.text?`<p class="life-prose">${esc(item.text)}</p>`:''}${!book&&item.image2?lifePicture(item.image2):''}${!book?`<div class="life-links">${lifeLinks(item.links)}</div>`:''}</article>`;
}
function lifeEditor(item=null,{note=false}={}){
  const section=lifeSection,data=lifeData(),book=lifeDetail&&data[section].find(x=>x.id===lifeDetail);
  const collection=note?(book.entries??=[]):data[section],isBook=!note&&['ideas','learning'].includes(section),isMedia=section==='media';
  const fields=[{name:'title',label:isBook?(section==='learning'?'Название темы':'Название блокнота'):'Название',required:true,value:item?.title||''}];
  if(isMedia){
    fields.push({name:'kind',label:'Что это',type:'select',value:item?.kind||'book',options:[{value:'book',label:'Книга'},{value:'film',label:'Фильм'},{value:'series',label:'Сериал'},{value:'game',label:'Игра'}]},{name:'rating',label:'Оценка',type:'select',value:item?.rating||'',options:[{value:'',label:'Пока без оценки'},...Array.from({length:5},(_,i)=>({value:String(i+1),label:`${i+1} / 5`}))]});
  }else{
    fields.push({name:'text',label:isBook?'О задумке':'Заметка / описание',type:'textarea',value:item?.text||''},{name:'image',label:isBook?'Обложка':'Изображение',type:'file',accept:'image/*',preview:item?.image||''});
    if(section==='places')fields.push({name:'image2',label:'Вторая фотография',type:'file',accept:'image/*',preview:item?.image2||''});
    if(!isBook)fields.push({name:'links',label:'Ссылки — каждая с новой строки',type:'textarea',value:item?.links||'',help:'Адреса, начинающиеся с https:// или http://.'});
    if(section==='portfolio')fields.push({name:'status',label:'Статус',type:'select',value:item?.status||'idea',options:[{value:'idea',label:'Задумка'},{value:'done',label:'Готовая работа'}]});
    if(item?.image||item?.image2)fields.push({name:'removeImages',label:'Удалить прикреплённые изображения',type:'checkbox',value:false});
  }
  openModal(item?'Изменить запись':'Новая запись',fields,async values=>{
    if(!values.title.trim()){toast('Введи название');return;}
    if(values.links&&values.links.split('\n').some(line=>line.trim()&&!lifeUrl(line.trim()))){toast('Проверь ссылки: нужны полные адреса https:// или http://');return;}
    const next={...(item||{id:uid(),entries:[]}),title:values.title.trim()};
    for(const key of ['text','links','kind','rating','status'])if(values[key]!=null)next[key]=values[key];
    if(values.removeImages){delete next.image;delete next.image2;}
    for(const key of ['image','image2'])if(values[key])next[key]=await imageToDataUrl(values[key],1200);
    const before=cloneState(state);
    if(item)Object.assign(item,next);else collection.push(next);
    try{await commit();closeModal();}catch(error){state=before;renderAll();}
  },{extraAction:item?{label:'Удалить',handler:async()=>{
    if(!confirm(isBook?'Удалить блокнот со всеми материалами?':'Удалить запись?'))return;
    const before=cloneState(state);collection.splice(collection.indexOf(item),1);
    if(isBook)lifeDetail=null;
    try{await commit();closeModal();}catch(error){state=before;renderAll();}
  }}:null});
}
function lifePreparation(item=null){
  openModal('Доучить / купить',[{name:'title',label:'Что нужно сделать или приобрести',value:item?.title||'',required:true}],async v=>{
    if(!v.title.trim())return;
    if(item)item.title=v.title.trim();else lifeData().preparation.push({id:uid(),title:v.title.trim(),done:false});
    await commit();closeModal();
  },{extraAction:item?{label:'Удалить',handler:async()=>{if(!confirm('Удалить пункт?'))return;state.life.preparation=state.life.preparation.filter(x=>x.id!==item.id);await commit();closeModal();}}:null});
}
const LIFE_ACTIVITY_COLORS=['#537847','#b6547a','#526cad','#a2652b','#8254a6'];
function boardLayoutDialog(replaceWith=''){
  const {cards,menu,views}=boardState(),draft={cards:[...cards],menu:[...menu],views:{...views}};
  let group=replaceWith?'menu':'cards',swap=replaceWith,editing='';
  openModal('Настроить',[],async()=>{
    if(await saveBoard(b=>Object.assign(b,draft)))closeModal();
  },{submitLabel:'Готово'});
  const body=$('#modalBody');
  function render(){
    if(editing){
      const info=diaryDashboardSummary(),current=draft.views[editing]||0;
      body.innerHTML=`<div class="db-editor">
        ${boardButton('back',gardenLineIcon('chevronLeft',18)+' '+boardItems[editing][0],'db-back')}
        ${widgetViews[editing].map((name,index)=>`<div class="db-option">
          <div class="db-board" inert aria-hidden="true">${boardWidget(editing,info,index)}</div>
          ${boardButton('view:'+index,`<span>${name}</span><i></i>`,'db-select',`aria-pressed="${current===index}"`)}
        </div>`).join('')}</div>`;
      return;
    }
    const items=draft[group],isMenu=group==='menu',full=isMenu&&items.length===3;
    const available=boardOptions[group].filter(id=>!items.includes(id));
    const badge=id=>boardArt(boardItems[id][1])+`<b>${boardItems[id][0]}</b>`;
    const row=(id,j)=>{
      const label=boardItems[id][0];
      const actions=id==='finance'?'':j<0?dbIcon('add:'+id,full?'swap':'plus',(full?'Заменить вкладку на ':'Добавить · ')+label):
        (j>0?dbIcon('up:'+id,'arrowUp','Выше · '+label):'')+
        (j<items.length-1?dbIcon('down:'+id,'arrowDown','Ниже · '+label):'')+
        dbIcon('hide:'+id,'minus','Убрать · '+label);
      const title=isMenu||j===-1?badge(id):boardButton('choose:'+id,boardArt(boardItems[id][1])+`<span><b>${label}</b><small>${widgetViews[id][draft.views[id]||0]} ›</small></span>`,'db-view');
      return `<div class="db-arrange ${j===-1?'available':''}">${title}${actions}</div>`;
    };
    const tabs=[['cards','Главная'],['menu','Нижнее меню']].map(([id,title])=>boardButton('group:'+id,title,'',`aria-pressed="${group===id}"`)).join('');
    body.innerHTML=`<div class="db-editor">${swap?`<b>Вместо какой вкладки?</b>${items.map(id=>boardButton('swap:'+id,badge(id)+gardenLineIcon('chevronRight')+badge(swap),'db-swap')).join('')}${boardButton('group:menu','Назад','db-action')}`:
      `<div class="db-tabs">${tabs}</div>
      ${isMenu?`<div class="db-preview">${['dashboard','finance',...items].map(id=>`<div>${badge(id)}</div>`).join('')}</div>`:''}
      ${items.length||!isMenu?`<div class="db-arrlist">${isMenu?'':row('finance',-2)}${items.map(row).join('')}</div>`:''}
      ${available.length?`<small>${full?'Заменить вкладку':isMenu?'Добавить вкладку':'Добавить виджет'}</small><div class="db-arrlist">${available.map(id=>row(id,-1)).join('')}</div>`:''}`}</div>`;
    $('#modalSubmit').disabled=!!swap;
  }
  body.onclick=e=>{
    const action=e.target.closest('[data-board]')?.dataset.board;
    if(!action)return;
    const [cmd,id]=action.split(':'),items=draft[group],i=items.indexOf(id);
    if(cmd==='choose'){editing=id;body.scrollTop=0;}
    else if(cmd==='back'){editing='';}
    else if(cmd==='view'&&editing){draft.views[editing]=Number(id);editing='';}
    else if(cmd==='group'){group=id;swap='';}
    else if(cmd==='add'&&i<0){
      if(group==='menu'&&items.length===3)swap=id;
      else {items.push(id);if(group==='cards'){editing=id;body.scrollTop=0;}}
    }else if(cmd==='swap'&&i>=0&&swap){items[i]=swap;swap='';}
    else if(cmd==='hide'&&i>=0)items.splice(i,1);
    else if(cmd==='up'&&i>0)[items[i-1],items[i]]=[items[i],items[i-1]];
    else if(cmd==='down'&&i>=0&&i<items.length-1)[items[i+1],items[i]]=[items[i],items[i+1]];
    render();
  };
  render();
}
function boardSections(){
  openModal('Все разделы',[],closeModal,{submitLabel:'Готово'});
  $('#modalBody').innerHTML=`<div class="db-directory">${['finance','savings','wishlist','history','pet','activity','personal','menu','payments','gifts','purchases','monthPlanner','settings'].map(key=>{
    const [title,img]=boardItems[key]||({payments:['Платежи','card'],gifts:['Подарки','gift'],purchases:['Покупки','bag'],monthPlanner:['Ежедневник','book'],settings:['Настройки','settings']})[key];
    return boardButton('go:'+key,(img==='settings'?gardenLineIcon('settings'):boardArt(img))+title);
  }).join('')}</div>`;
}
function renderLifeActivity(){
  const data=lifeData(),dates=sportWeek(sportOffset);
  const rows=boardState().types.map((t,i)=>{
    const slots=sportDays.filter((_,j)=>Object.hasOwn(t.days,dates[j])).join(' · ');
    const count=t.frequency+([2,3,4].includes(t.frequency)?' раза':' раз')+' в неделю';
    return boardButton('edit:'+i,boardArt(t.icon)+`<span><b>${esc(t.title)}</b><small>${count}</small></span><small>${slots}</small>`+gardenLineIcon('edit',16),'db-type');
  }).join('');
  $('#lifeContent').innerHTML=`<div class="db-board db-sport"><h1>Активность</h1>
    <section class="db-calendar"><div class="db-weeknav">${dbIcon('previous','chevronLeft','Предыдущая неделя')}<b>${sportRange(dates)}</b>${dbIcon('next','chevronRight','Следующая неделя')}</div>${sportRibbon(dates)}</section>
    ${sportOffset?boardButton('current','Текущая неделя','db-link'):''}
    <h2>Мои занятия</h2><div>${rows}</div>
    ${boardButton('edit:new',gardenLineIcon('plus')+'Добавить занятие','db-action')}
    ${data.activities.length||data.weights.length?boardButton('archive','Архив занятий и замеров '+gardenLineIcon('chevronRight',15),'db-link'):''}</div>`;
}
function sportEditor(index){
  const item=boardState().types[index],id=item?.id||uid(),dates=sportWeek(sportOffset);
  openModal(item?'Занятие':'Новое занятие',[],async values=>{
    if(!values.title.trim()){toast('Название не заполнено');return;}
    if(boardState().types.some(t=>t.id!==id&&t.title.toLowerCase()===values.title.trim().toLowerCase())){toast('Такое занятие уже есть');return;}
    if(item&&dates.some((d,j)=>item.days[d]&&!values['day'+j])&&!confirm('Убрать занятие с отмеченных дней этой недели?'))return;
    if(await saveBoard(b=>upsertSport(b,id,values,dates)))closeModal();
  },{extraAction:item?{label:'Удалить занятие',handler:async()=>{
    if(confirm('Удалить занятие и все его отметки за все недели?')&&await saveBoard(b=>{b.types=b.types.filter(t=>t.id!==id);}))closeModal();
  }}:null});
  const body=$('#modalBody');
  const picker=Object.entries(sportIcons).map(([key,title])=>`<label title="${title}"><input type="radio" name="sportIcon" value="${key}" aria-label="${title}" ${(item?.icon||'shoe')===key?'checked':''}>${boardArt(key)}</label>`).join('');
  const days=dates.map((d,j)=>`<label><input type="checkbox" name="day${j}" aria-label="${sportDays[j]} ${d}" ${Object.hasOwn(item?.days||{},d)?'checked':''}><small>${sportDays[j]}</small><b>${Number(d.slice(-2))}</b></label>`).join('');
  body.insertAdjacentHTML('afterbegin',`<div class="db-editor">
    <label class="form-field"><span>Название</span><input name="title" maxlength="40" required value="${esc(item?.title||'')}"></label>
    <small>Иконка</small><div class="db-choices">${picker}</div>
    <div class="db-frequency"><span>Раз в неделю</span>${dbIcon('less','minus','Реже')}<output aria-live="polite">${item?.frequency||1}</output><input type="hidden" name="frequency" value="${item?.frequency||1}">${dbIcon('more','plus','Чаще')}</div>
    <small>Дни занятий · ${sportRange(dates)}</small><div class="db-choices db-pickdays">${days}</div></div>`);
  body.onclick=e=>{
    const cmd=e.target.closest('[data-board]')?.dataset.board;
    if(!['less','more'].includes(cmd))return;
    const input=body.querySelector('[name="frequency"]');
    input.value=Math.min(7,Math.max(1,Number(input.value)+(cmd==='less'?-1:1)));
    body.querySelector('output').textContent=input.value;
  };
}
function sportSettings(){
  openModal('Настройки активности',[],closeModal,{submitLabel:'Готово'});
  $('#modalBody').innerHTML=`<div class="db-editor"><small>${sportRange(sportWeek(sportOffset))}</small>${boardState().types.map((t,i)=>boardButton('edit:'+i,boardArt(t.icon)+`<span>${esc(t.title)}</span>`+gardenLineIcon('chevronRight',16),'db-type')).join('')}${boardButton('edit:new','Добавить занятие','db-action')}</div>`;
}
async function handleBoard(action){
  const [cmd,arg,date]=action.split(':');
  if(cmd==='sessions')sportDayDialog(arg);
  if(cmd==='layout')boardLayoutDialog();
  if(cmd==='sections')boardSections();
  if(cmd==='nutrition-settings')openMealPlanner(true);
  if(cmd==='go'){
    closeModal();
    if(arg==='settings')openOverlay('settings');
    else if(['payments','gifts','purchases'].includes(arg)){selectedPeriodKey=currentPeriod().key;if(arg==='purchases')purchaseTab='required';setScreen(arg);}
    else openGardenSection(arg);
  }
  if(cmd==='setup'){sportOffset=0;sportSettings();}
  if(cmd==='archive'){
    openModal('Архив',[],closeModal,{submitLabel:'Готово'});
    $('#modalBody').innerHTML=`<div class="db-editor">${[...lifeData().activities,...lifeData().weights].sort((a,b)=>b.date.localeCompare(a.date)).map(x=>`<div class="db-archive"><span>${esc(x.title??x.value+' кг')}</span><small>${esc(x.date)}</small></div>`).join('')}</div>`;
  }
  if(cmd==='edit')sportEditor(arg);
  if(['previous','next','current'].includes(cmd)){
    sportOffset=cmd==='current'?0:sportOffset+(cmd==='next'?1:-1);renderLifeActivity();
  }
  if(cmd==='mark'){
    await saveBoard(b=>{
      const days=b.types[arg]?.days;
      if(days&&Object.hasOwn(days,date))days[date]=!days[date];
    });
  }
}

function lifeActivityEditor(date,item=null){
  openModal('Активность',[{name:'date',label:'Дата',type:'date',required:true,value:item?.date||date},{name:'kind',label:'Тип',type:'select',value:item?.kind||'gym',options:[{value:'gym',label:'Зал'},{value:'steps',label:'План по шагам выполнен'},{value:'other',label:'Другая активность'}]},{name:'title',label:'Название другой активности',value:item?.kind==='other'?item.title:''},{name:'color',label:'Цвет другой активности',type:'palette',value:item?.color||LIFE_ACTIVITY_COLORS[2],options:LIFE_ACTIVITY_COLORS.map(value=>({value,label:value}))}],async v=>{
    if(!v.date||!['gym','steps','other'].includes(v.kind))return;
    const title=v.kind==='gym'?'Зал':v.kind==='steps'?'Шаги':v.title.trim();
    if(!title){toast('Укажи название активности');return;}
    const list=lifeData().activities;
    if(list.some(x=>x.id!==item?.id&&x.date===v.date&&x.title===title)){toast('Эта активность уже отмечена');return;}
    const row={id:item?.id||uid(),date:v.date,kind:v.kind,title,color:v.kind==='other'?safeHex(v.color,LIFE_ACTIVITY_COLORS[2]):LIFE_ACTIVITY_COLORS[v.kind==='gym'?0:1]};
    if(item)Object.assign(item,row);else list.push(row);await commit();closeModal();
  },{extraAction:item?{label:'Убрать отметку',handler:async()=>{state.life.activities=state.life.activities.filter(x=>x.id!==item.id);await commit();closeModal();}}:null});
}
function lifeWeightEditor(item=null){
  openModal('Запись веса',[{name:'date',label:'Дата',type:'date',required:true,value:item?.date||todayISO()},{name:'value',label:'Вес, кг',type:'money',required:true,value:item?.value||''}],async v=>{
    if(!v.date||!Number.isFinite(v.value)||v.value<=0){toast('Введи вес больше нуля');return;}
    const list=lifeData().weights,existing=item||list.find(x=>x.date===v.date);
    if(item&&list.some(x=>x.id!==item.id&&x.date===v.date)){toast('На эту дату уже есть запись');return;}
    if(existing)Object.assign(existing,{date:v.date,value:v.value});else list.push({id:uid(),date:v.date,value:v.value});
    await commit();closeModal();
  },{extraAction:item?{label:'Удалить запись',handler:async()=>{if(!confirm('Удалить запись веса?'))return;state.life.weights=state.life.weights.filter(x=>x.id!==item.id);await commit();closeModal();}}:null});
}
const plannerWeekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
let plannerMonth='';
function plannerCalendar(key){
  const first=parseISODate(key+'-01');
  return {first,offset:(first.getDay()+6)%7,days:new Date(first.getFullYear(),first.getMonth()+1,0).getDate()};
}
function newPlannerMonth(){
  return {focus:'',step:'',events:{},lists:[{title:'',items:[]},{title:'',items:[]},{title:'Остальные дела',items:[]}],habits:Array.from({length:3},()=>({title:'',days:[]}))};
}
function validPlannerMonths(months){
  if(months==null)return true;
  if(typeof months!=='object'||Array.isArray(months))return false;
  const isText=x=>typeof x==='string';
  return Object.entries(months).every(([key,p])=>{
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)||!p||!isText(p.focus)||!isText(p.step)||!p.events||typeof p.events!=='object'||Array.isArray(p.events))return false;
    const {days}=plannerCalendar(key);
    return Object.entries(p.events).every(([d,v])=>/^[1-9]\d?$/.test(d)&&Number(d)<=days&&isText(v))
      &&Array.isArray(p.lists)&&p.lists.length===3&&p.lists.every(l=>l&&isText(l.title)&&Array.isArray(l.items)&&l.items.every(t=>t&&isText(t.id)&&isText(t.title)&&typeof t.done==='boolean'))
      &&Array.isArray(p.habits)&&p.habits.length===3&&p.habits.every(h=>h&&isText(h.title)&&Array.isArray(h.days)&&h.days.every(d=>Number.isInteger(d)&&d>=1&&d<=days));
  });
}
function plannerPage(key,create=false){
  const data=lifeData();
  if(!create)return data.monthPlanner?.[key]||newPlannerMonth();
  return (data.monthPlanner??={})[key]??=newPlannerMonth();
}
function renderMonthPlanner(){
  plannerMonth||=todayISO().slice(0,7);
  const p=plannerPage(plannerMonth),{first,offset,days}=plannerCalendar(plannerMonth),today=todayISO();
  const dayButtons=Array.from({length:days},(_,i)=>{
    const d=i+1,text=p.events[d]||'',isToday=today===plannerMonth+'-'+String(d).padStart(2,'0');
    return `<button type="button" class="mp-day" data-mp-day="${d}" ${isToday?'aria-current="date"':''} aria-label="${esc(new Date(first.getFullYear(),first.getMonth(),d).toLocaleDateString('ru-RU',{day:'numeric',month:'long'})+(text?': '+text:''))}"><b>${d}</b>${text?`<span>${esc(text)}</span>`:''}</button>`;
  }).join('');
  const lists=p.lists.map((l,i)=>`<section class="mp-list"><div class="mp-row"><h3>${esc(l.title||'Категория '+(i+1))}</h3>${i===2?'':`<button type="button" class="mp-link" data-mp-list="${i}" aria-label="Переименовать категорию ${i+1}">Изменить</button>`}</div>${l.items.map(t=>`<div class="mp-task"><label><input type="checkbox" data-mp-check="${esc(t.id)}" data-mp-group="${i}" ${t.done?'checked':''}><span>${esc(t.title)}</span></label><button type="button" class="mp-link" data-mp-task="${esc(t.id)}" data-mp-group="${i}" aria-label="Изменить задачу: ${esc(t.title)}">···</button></div>`).join('')}<button type="button" class="mp-link" data-mp-add="${i}">+ Добавить дело</button></section>`).join('');
  const habits=p.habits.map((h,i)=>`<div class="mp-habit"><div class="mp-row"><button type="button" class="mp-link" data-mp-name="${i}">${esc(h.title||'Назвать привычку '+(i+1))}</button><small data-mp-count="${i}">${h.days.length} / ${days}</small></div><div class="mp-dots">${Array.from({length:days},(_,j)=>`<button type="button" data-mp-mark="${j+1}" data-mp-habit="${i}" aria-label="${esc(h.title||'Привычка '+(i+1))}: день ${j+1}" aria-pressed="${h.days.includes(j+1)}">${j+1}</button>`).join('')}</div></div>`).join('');
  $('#lifeContent').innerHTML=`<article class="mp"><header class="mp-intro"><small>ПЛАН НА МЕСЯЦ</small><h1>Ежедневник</h1></header>
   <div class="mp-month"><button type="button" data-mp-shift="-1" aria-label="Предыдущий месяц">‹</button><strong aria-live="polite">${esc(new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(first))}</strong><button type="button" data-mp-shift="1" aria-label="Следующий месяц">›</button></div>
   <section class="mp-card mp-focus"><div class="mp-row"><h2>Фокус месяца</h2><button type="button" class="mp-link" data-mp-focus>${p.focus||p.step?'Изменить':'Заполнить'}</button></div><p>${esc(p.focus||'Какое дело сейчас самое важное?')}</p>${p.step?`<small>Минимальный шаг: ${esc(p.step)}</small>`:''}</section>
   <section class="mp-card"><h2>Календарь</h2><small>Нажми на дату, чтобы записать событие.</small><div class="mp-grid">${plannerWeekdays.map(d=>`<small>${d}</small>`).join('')}${'<span aria-hidden="true"></span>'.repeat(offset)}${dayButtons}</div></section>
   <section class="mp-card"><h2>Дела по категориям</h2><div class="mp-lists">${lists}</div></section>
   <section class="mp-card"><h2>Трекер привычек</h2><small>Нажми на день, чтобы отметить привычку.</small>${habits}</section></article>`;
}
function bindMonthPlanner(){
  const root=$('#lifeContent');
  root.addEventListener('click',async e=>{
    const b=e.target.closest('button');
    if(lifeSection!=='monthPlanner'||!b||!b.closest('.mp'))return;
    const d=b.dataset,key=plannerMonth,p=plannerPage(key);
    const save=async change=>{change(plannerPage(key,true));await commit();closeModal();};
    if(d.mpShift){
      const step=Number(d.mpShift);plannerMonth=shiftPeriodKey(key,step);renderMonthPlanner();
      root.querySelector(`[data-mp-shift="${step}"]`)?.focus();return;
    }
    if(d.mpDay){
      const label=parseISODate(key+'-'+d.mpDay.padStart(2,'0')).toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
      openModal(label,[{name:'event',label:'Что запланировано',type:'textarea',value:p.events[d.mpDay]||''}],v=>save(page=>{const note=v.event.trim();if(note)page.events[d.mpDay]=note;else delete page.events[d.mpDay];}));return;
    }
    if(Object.hasOwn(d,'mpFocus')){
      openModal('Фокус месяца',[{name:'focus',label:'Главное дело',type:'textarea',value:p.focus},{name:'step',label:'Минимальный шаг',value:p.step}],v=>save(page=>{page.focus=v.focus.trim();page.step=v.step.trim();}));return;
    }
    if(d.mpList||d.mpName){
      const habit=d.mpName!==undefined,i=Number(habit?d.mpName:d.mpList),entry=(habit?p.habits:p.lists)[i];
      openModal(habit?'Название привычки':'Название категории',[{name:'title',label:'Название',value:entry.title}],v=>save(page=>{(habit?page.habits:page.lists)[i].title=v.title.trim();}));return;
    }
    if(d.mpAdd||d.mpTask){
      const i=Number(d.mpAdd??d.mpGroup),task=p.lists[i].items.find(t=>t.id===d.mpTask);
      openModal(task?'Изменить дело':'Добавить дело',[{name:'title',label:'Дело',required:true,value:task?.title||''}],v=>{
        const title=v.title.trim();if(!title)return;
        return save(page=>{const list=page.lists[i].items;if(task)list.find(t=>t.id===task.id).title=title;else list.push({id:uid(),title,done:false});});
      },{extraAction:task?{label:'Удалить дело',handler:()=>save(page=>{page.lists[i].items=page.lists[i].items.filter(t=>t.id!==task.id);})}:null});return;
    }
    if(d.mpMark){
      const i=Number(d.mpHabit),day=Number(d.mpMark),habit=plannerPage(key,true).habits[i],before=habit.days;
      const next=before.includes(day)?before.filter(x=>x!==day):[...before,day];habit.days=next;
      const refresh=()=>{b.setAttribute('aria-pressed',String(habit.days.includes(day)));root.querySelector(`[data-mp-count="${i}"]`).textContent=`${habit.days.length} / ${plannerCalendar(key).days}`;};
      refresh();try{await commit(false);}catch{if(habit.days===next){habit.days=before;if(b.isConnected)refresh();}}
    }
  });
  root.addEventListener('change',async e=>{
    const input=e.target.closest('[data-mp-check]');if(!input||lifeSection!=='monthPlanner')return;
    const item=plannerPage(plannerMonth,true).lists[Number(input.dataset.mpGroup)].items.find(t=>t.id===input.dataset.mpCheck);
    if(!item)return;
    const before=item.done,next=input.checked;item.done=next;
    try{await commit(false);}catch{if(item.done===next){item.done=before;input.checked=before;}}
  });
}

function bindLife(){
  const content=$('#lifeContent');
  content.addEventListener('submit',async event=>{
    if(!event.target.matches('.plan-entry'))return;
    event.preventDefault();
    const input=event.target.elements.title,title=input.value.trim();
    if(!title){input.focus();return;}
    input.value='';
    lifeData().plans.push({id:uid(),title,done:false});
    await commit();
    content.querySelector('.plan-entry input')?.focus();
  });
  content.addEventListener('change',async event=>{
    const input=event.target.closest('[data-plan-check]');
    if(!input)return;
    const plan=lifeData().plans.find(item=>item.id===input.dataset.planCheck);
    if(plan){plan.done=input.checked;await commit();}
  });
  document.addEventListener('click',e=>{
    const find=key=>e.target.closest('['+key+']');
    if(find('data-life-section')){switchLife(find('data-life-section').dataset.lifeSection);return;}
    if(activeScreen!=='life')return;
    const data=lifeData(),list=data[lifeSection],book=lifeDetail&&list?.find(x=>x.id===lifeDetail);
    if(find('data-life-add'))lifeEditor();
    if(find('data-life-edit'))lifeEditor(list.find(x=>x.id===find('data-life-edit').dataset.lifeEdit));
    if(find('data-life-open')){lifeDetail=find('data-life-open').dataset.lifeOpen;renderLife();window.scrollTo(0,0);}
    if(find('data-life-back')){lifeDetail=null;renderLife();}
    if(find('data-life-note-add'))lifeEditor(null,{note:true});
    if(find('data-life-note-edit'))lifeEditor(book.entries.find(x=>x.id===find('data-life-note-edit').dataset.lifeNoteEdit),{note:true});
    if(find('data-life-prep-add'))lifePreparation();
    if(find('data-life-prep-edit'))lifePreparation(data.preparation.find(x=>x.id===find('data-life-prep-edit').dataset.lifePrepEdit));
    if(find('data-life-month')){activityMonth=shiftPeriodKey(activityMonth,Number(find('data-life-month').dataset.lifeMonth));renderLifeActivity();}
    if(find('data-life-day'))lifeActivityEditor(find('data-life-day').dataset.lifeDay);
    if(find('data-life-activity'))lifeActivityEditor('',data.activities.find(x=>x.id===find('data-life-activity').dataset.lifeActivity));
    if(find('data-life-weight-add'))lifeWeightEditor();
    if(find('data-life-weight'))lifeWeightEditor(data.weights.find(x=>x.id===find('data-life-weight').dataset.lifeWeight));
  });
  document.addEventListener('change',async e=>{if(e.target.matches('[data-life-check]')){lifeData().preparation.find(x=>x.id===e.target.dataset.lifeCheck).done=e.target.checked;await commit();}});
}

let diaryQuery='',diaryDirty=false,diarySelection=null;
function cleanDiaryHtml(html){
  const doc=new DOMParser().parseFromString(String(html||''),'text/html');
  const allowed=new Set(['P','DIV','BR','B','STRONG','I','EM','U','S','STRIKE','H1','H2','H3','H4','UL','OL','LI','BLOCKQUOTE','PRE','CODE','A','IMG','TABLE','TBODY','THEAD','TR','TD','TH','HR','SPAN','FONT','INPUT']);
  const output=document.createElement('div');
  const copy=(node,parent)=>{
    if(node.nodeType===3){parent.append(document.createTextNode(node.textContent));return;}
    if(node.nodeType!==1||['SCRIPT','STYLE','IFRAME','OBJECT','SVG','MATH','FORM','BUTTON','VIDEO','AUDIO'].includes(node.tagName))return;
    if(!allowed.has(node.tagName)){for(const child of node.childNodes)copy(child,parent);return;}
    if(node.tagName==='INPUT'&&node.getAttribute('type')!=='checkbox')return;
    const el=document.createElement(node.tagName.toLowerCase());
    if(node.tagName==='A'){const href=lifeUrl(node.getAttribute('href'));if(href){el.setAttribute('href',href);el.setAttribute('target','_blank');el.setAttribute('rel','noopener noreferrer');}}
    if(node.tagName==='IMG'){const src=node.getAttribute('src')||'';if(!/^data:image\/(png|jpeg|webp);base64,/.test(src))return;el.setAttribute('src',src);el.setAttribute('alt',node.getAttribute('alt')||'');}
    if(node.tagName==='INPUT'){el.setAttribute('type','checkbox');if(node.hasAttribute('checked'))el.setAttribute('checked','');}
    if(node.tagName==='FONT'){
      const color=node.getAttribute('color');if(color&&/^#[0-9a-f]{3,8}$/i.test(color))el.setAttribute('color',color);
      const size=node.getAttribute('size');if(/^[1-7]$/.test(size||''))el.setAttribute('size',size);
    }
    const align=node.style.textAlign||node.getAttribute('align');
    if(['left','center','right','justify'].includes(align))el.style.textAlign=align;
    for(const prop of ['color','backgroundColor']){const color=node.style[prop];if(color&&/^(#[0-9a-f]{3,8}|rgba?\([\d\s,.%]+\))$/i.test(color))el.style[prop]=color;}
    if(['normal','bold','bolder','400','500','600','700','800','900'].includes(node.style.fontWeight))el.style.fontWeight=node.style.fontWeight;
    if(['normal','italic','oblique'].includes(node.style.fontStyle))el.style.fontStyle=node.style.fontStyle;
    if(['underline','line-through','underline line-through'].includes(node.style.textDecorationLine))el.style.textDecorationLine=node.style.textDecorationLine;
    if(/^(\d{1,2}(\.\d+)?)px$/.test(node.style.fontSize))el.style.fontSize=node.style.fontSize;
    for(const child of node.childNodes)copy(child,el);
    parent.append(el);
  };
  for(const node of doc.body.childNodes)copy(node,output);
  return output.innerHTML;
}
function diaryPlain(html){const doc=new DOMParser().parseFromString(String(html||''),'text/html');return doc.body.textContent||'';}
function renderDiary(){
  const rows=lifeData().diary.filter(item=>(item.title+' '+diaryPlain(item.html)).toLocaleLowerCase('ru').includes(diaryQuery.toLocaleLowerCase('ru'))).sort((a,b)=>b.date.localeCompare(a.date)||String(b.updatedAt).localeCompare(String(a.updatedAt)));
  $('#lifeContent').innerHTML=`<div class="section-row"><p class="section-hint">Мысли, события и личные записи.</p><button class="small-button" data-diary-add>+ Запись</button></div><label class="form-field diary-search"><span>Поиск по дневнику</span><input type="search" data-diary-search value="${esc(diaryQuery)}" placeholder="Название или текст"></label><div id="diaryList" class="life-stack">${diaryCards(rows)}</div>`;
}
function diaryCards(rows){return rows.map(item=>`<button class="diary-entry" data-diary-open="${esc(item.id)}"><small>${esc(dateLabel(item.date))}</small><b>${esc(item.title)}</b><span>${esc(diaryPlain(item.html).slice(0,160))||'Запись с изображением'}</span></button>`).join('')||'<p class="empty-state">Записей пока нет или ничего не найдено.</p>';}
function openDiary(item){
  $('#lifeContent').innerHTML=`<div class="section-row"><button class="text-button" data-diary-back>‹ Все записи</button><button class="small-button" data-diary-edit="${esc(item.id)}">Изменить</button></div><article class="diary-reading"><small>${esc(dateLabel(item.date))}</small><h2>${esc(item.title)}</h2><div class="diary-document">${cleanDiaryHtml(item.html)}</div></article>`;
  $('#lifeContent .diary-document').querySelectorAll('input').forEach(el=>el.disabled=true);
  window.scrollTo(0,0);
}
function diaryEditorField(html){
  const commands=[['bold','Жирный','<b>Ж</b>'],['italic','Курсив','<i>К</i>'],['underline','Подчёркивание','<u>Ч</u>'],['strikeThrough','Зачёркивание','<s>А</s>'],['insertUnorderedList','Маркированный список','• Список'],['insertOrderedList','Нумерованный список','1. Список'],['justifyLeft','По левому краю','Влево'],['justifyCenter','По центру','Центр'],['justifyRight','По правому краю','Вправо'],['indent','Увеличить отступ','→'],['outdent','Уменьшить отступ','←'],['undo','Отменить','↶'],['redo','Повторить','↷'],['removeFormat','Убрать оформление','Очистить стиль']];
  return `<div class="diary-editor-shell"><div class="diary-toolbar" role="toolbar" aria-label="Форматирование записи"><label class="diary-format-label">Стиль<select data-diary-format aria-label="Стиль текста"><option value="p">Обычный текст</option><option value="h1">Заголовок 1</option><option value="h2">Заголовок 2</option><option value="h3">Заголовок 3</option><option value="blockquote">Цитата</option></select></label><label class="diary-format-label">Размер<select data-diary-size aria-label="Размер текста"><option value="2">Мелкий</option><option value="3" selected>Обычный</option><option value="4">Крупный</option><option value="5">Очень крупный</option></select></label>${commands.map(([cmd,label,text])=>`<button type="button" data-diary-command="${cmd}" title="${label}" aria-label="${label}">${text}</button>`).join('')}<label class="diary-color">Текст<input type="color" data-diary-color="foreColor" value="#303030" aria-label="Цвет текста"></label><label class="diary-color">Маркер<input type="color" data-diary-color="hiliteColor" value="#f6e7a6" aria-label="Цвет выделения"></label><button type="button" data-diary-insert="check">☑ Чек-лист</button><button type="button" data-diary-insert="link">Ссылка</button><button type="button" data-diary-insert="table">Таблица</button><button type="button" data-diary-insert="image">Фото</button><input id="diaryImageFile" type="file" accept="image/*" hidden></div><div id="diaryEditor" class="diary-document diary-editable" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Текст записи" data-rich-editor="html" spellcheck="true">${cleanDiaryHtml(html)}</div><small id="diaryWordCount" class="field-help"></small><p class="field-help">Нажми «Сохранить», чтобы записать изменения. Фото сохраняются вместе с записью.</p></div>`;
}
function diaryEditor(item=null){
  diaryDirty=false;diarySelection=null;
  openModal(item?'Редактировать запись':'Новая запись дневника',[
    {name:'title',label:'Название',required:true,value:item?.title||''},
    {name:'date',label:'Дата',type:'date',required:true,value:item?.date||todayISO()},
    {name:'html',type:'diary',value:item?.html||''}
  ],async v=>{
    if(!v.title.trim()||!v.date)return;
    const before=cloneState(state),record={id:item?.id||uid(),title:v.title.trim(),date:v.date,html:cleanDiaryHtml(v.html),updatedAt:new Date().toISOString()};
    const existing=lifeData().diary.find(x=>x.id===record.id);if(existing)Object.assign(existing,record);else lifeData().diary.push(record);
    try{await commit();diaryDirty=false;closeModal();openDiary(record);}catch{state=before;renderAll();}
  },{extraAction:item?{label:'Удалить запись',handler:async()=>{
    if(!confirm('Удалить запись дневника?'))return;
    const before=cloneState(state);state.life.diary=lifeData().diary.filter(x=>x.id!==item.id);
    try{await commit();diaryDirty=false;closeModal();}catch{state=before;renderAll();}
  }}:null});
  $('#modalBackdrop').classList.add('diary-modal');diaryCount();
}
function diaryCount(){const el=$('#diaryEditor');if(!el)return;const text=el.innerText.trim();$('#diaryWordCount').textContent=`${text?text.split(/\s+/).length:0} слов · ${text.length} знаков`;}
function diaryRememberSelection(){
  const editor=$('#diaryEditor'),sel=window.getSelection();
  if(editor&&sel?.rangeCount&&editor.contains(sel.getRangeAt(0).commonAncestorContainer))diarySelection=sel.getRangeAt(0).cloneRange();
}
function diaryRestoreSelection(){
  const editor=$('#diaryEditor');if(!editor)return false;editor.focus();
  const sel=window.getSelection();sel.removeAllRanges();
  if(diarySelection&&editor.contains(diarySelection.commonAncestorContainer))sel.addRange(diarySelection);
  else{const range=document.createRange();range.selectNodeContents(editor);range.collapse(false);sel.addRange(range);}
  return true;
}
function diaryCommand(command,value=null){
  if(!diaryRestoreSelection())return;
  document.execCommand(command,false,value);diaryDirty=true;diaryRememberSelection();diaryCount();
}
function bindDiary(){
  document.addEventListener('selectionchange',diaryRememberSelection);
  document.addEventListener('pointerdown',e=>{if(e.target.closest('.diary-toolbar'))diaryRememberSelection();if(e.target.closest('[data-diary-command],[data-diary-insert]'))e.preventDefault();});
  document.addEventListener('click',e=>{
    const action=e.target.closest('[data-diary-add],[data-diary-edit],[data-diary-open],[data-diary-back]');
    if(action){
      if(action.hasAttribute('data-diary-add'))diaryEditor();
      else if(action.hasAttribute('data-diary-back'))renderDiary();
      else{const item=lifeData().diary.find(x=>x.id===(action.dataset.diaryEdit||action.dataset.diaryOpen));if(item)action.hasAttribute('data-diary-edit')?diaryEditor(item):openDiary(item);}
    }
    const cmd=e.target.closest('[data-diary-command]');if(cmd)diaryCommand(cmd.dataset.diaryCommand);
    const insert=e.target.closest('[data-diary-insert]');if(!insert)return;
    const kind=insert.dataset.diaryInsert;
    if(kind==='image')$('#diaryImageFile').click();
    if(kind==='check')diaryCommand('insertHTML','<p><input type="checkbox"> Пункт списка</p><p><br></p>');
    if(kind==='link'){const url=prompt('Адрес ссылки (https://...)');if(url){const safe=lifeUrl(url);if(safe)diaryCommand('createLink',safe);else toast('Введи полный адрес https:// или http://');}}
    if(kind==='table'){
      const answer=prompt('Строки × столбцы (например 3x2)','3x2');if(!answer)return;
      const match=answer.match(/^\s*(\d+)\s*[xх×*]\s*(\d+)\s*$/i);if(!match||+match[1]<1||+match[1]>20||+match[2]<1||+match[2]>6){toast('Укажи от 1 до 20 строк и от 1 до 6 столбцов');return;}
      diaryCommand('insertHTML',`<table><tbody>${Array.from({length:+match[1]},()=>`<tr>${'<td><br></td>'.repeat(+match[2])}</tr>`).join('')}</tbody></table><p><br></p>`);
    }
  });
  document.addEventListener('input',e=>{
    if(e.target.matches('[data-diary-search]')){
      diaryQuery=e.target.value;
      const rows=lifeData().diary.filter(item=>(item.title+' '+diaryPlain(item.html)).toLocaleLowerCase('ru').includes(diaryQuery.toLocaleLowerCase('ru'))).sort((a,b)=>b.date.localeCompare(a.date));
      $('#diaryList').innerHTML=diaryCards(rows);return;
    }
    if($('#diaryEditor')&&e.target.closest('#modalForm')){diaryDirty=true;diaryCount();}
  });
  document.addEventListener('change',async e=>{
    if(e.target.matches('[data-diary-format]'))diaryCommand('formatBlock',e.target.value);
    if(e.target.matches('[data-diary-size]'))diaryCommand('fontSize',e.target.value);
    if(e.target.matches('[data-diary-color]'))diaryCommand(e.target.dataset.diaryColor,e.target.value);
    if(e.target.matches('#diaryEditor input[type=checkbox]')){e.target.toggleAttribute('checked',e.target.checked);diaryDirty=true;}
    if(e.target.id==='diaryImageFile'&&e.target.files[0]){
      const editor=$('#diaryEditor');
      try{const src=await imageToDataUrl(e.target.files[0],1600);if(editor===$('#diaryEditor'))diaryCommand('insertHTML',`<p><img src="${src}" alt=""></p><p><br></p>`);}catch{toast('Не удалось открыть изображение');}
      e.target.value='';
    }
  });
  document.addEventListener('paste',e=>{
    if(!e.target.closest('#diaryEditor'))return;
    e.preventDefault();
    const html=e.clipboardData.getData('text/html'),plain=e.clipboardData.getData('text/plain');
    diaryCommand('insertHTML',html?cleanDiaryHtml(html):esc(plain).replace(/\n/g,'<br>'));
  });
  document.addEventListener('drop',e=>{if(e.target.closest('#diaryEditor'))e.preventDefault();});
  window.addEventListener('beforeunload',e=>{if(diaryDirty){e.preventDefault();e.returnValue='';}});
}

const SECTION_BLOCKS={notebooks:'Блокноты',notes:'Заметки',checklist:'Список дел',calendar:'Календарь',gallery:'Галерея',recipes:'Рецепты',links:'Ссылки'};
const SECTION_TEMPLATES={
 notebooks:{title:'Блокноты',description:'Отдельные задумки с заметками, фото и ссылками',blocks:['notebooks']},
 checklist:{title:'Список',description:'Дела, покупки или подготовка с отметками',blocks:['checklist']},
 calendar:{title:'Календарь отметок',description:'События и привычки с цветными отметками',blocks:['calendar']},
 gallery:{title:'Коллекция референсов',description:'Галерея изображений и заметки',blocks:['gallery','notes']},
 recipes:{title:'Рецепты и покупки',description:'Фото, ингредиенты, приготовление и список покупок',blocks:['recipes','checklist']},
 project:{title:'Личный проект',description:'Блокноты, задачи и даты в одном месте',blocks:['notebooks','checklist','calendar']},
 learning:{title:'Моя библиотека знаний',description:'Темы для изучения, полезные ссылки и список дел',blocks:['notebooks','links','checklist']},
 blank:{title:'Собрать самостоятельно',description:'Выбери нужные блоки и дай им свои названия',blocks:['notes']}
};
let sectionDrag=null,sectionSuppressUntil=0,sectionCalendarMonth=toISODate(new Date()).slice(0,7);
function customSections(){const data=lifeData();if(!Array.isArray(data.customSections))data.customSections=[];return data.customSections;}
function sectionCatalog(){
  const names=state.settings.appSectionNames||{};
  return [...Object.entries(LIFE_SECTIONS).map(([id,title])=>({id,title:names[id]||title,builtin:true})),...customSections()];
}
function visibleSections(){
  const all=sectionCatalog(),hidden=state.settings.hiddenAppSections||[],order=state.settings.appSectionOrder||[];
  return all.filter(s=>s.id==='home'||!hidden.includes(s.id)).sort((a,b)=>{
    const ai=order.indexOf(a.id),bi=order.indexOf(b.id);return (ai<0?order.length+all.indexOf(a):ai)-(bi<0?order.length+all.indexOf(b):bi);
  });
}
function sectionName(id){return sectionCatalog().find(s=>s.id===id)?.title||'Финанси';}
function sectionRename(id){
  const item=sectionCatalog().find(s=>s.id===id);if(!item)return;
  openModal('Название раздела',[{name:'title',label:'Название',required:true,value:item.title}],async v=>{
    if(!v.title.trim())return;
    if(item.builtin){state.settings.appSectionNames??={};state.settings.appSectionNames[id]=v.title.trim();}
    else item.title=v.title.trim();
    await commit();closeModal();renderSectionMenu();
  });
}
async function sectionRemove(id){
  if(id==='home')return;
  const item=sectionCatalog().find(s=>s.id===id);if(!item)return;
  if(!confirm(`Убрать «${item.title}» из меню? Записи сохранятся; раздел можно вернуть в настройках.`))return;
  state.settings.hiddenAppSections=[...new Set([...(state.settings.hiddenAppSections||[]),id])];
  if(lifeSection===id){lifeSection='home';if(activeScreen==='life')setScreen('home');}
  await commit();
}
function renderSectionSettings(){
  const root=$('#settingsAppSections');if(!root)return;
  const hidden=sectionCatalog().filter(s=>(state.settings.hiddenAppSections||[]).includes(s.id)&&s.id!=='home');
  root.innerHTML=`<button class="settings-row" data-section-new><span><b>Добавить раздел из шаблона</b><small>Блокноты, списки, календарь, рецепты и другие</small></span>${icon('plus',22)}</button><p class="section-menu-hint">Удерживай раздел, чтобы изменить порядок.</p><div class="settings-section-order">${visibleSections().map(s=>`<article class="settings-row" data-order-section="${s.id}"><span><b>${esc(s.title)}</b><small>${s.builtin?'Основной раздел':`${s.blocks.filter(b=>!b.hidden).length} блоков`}</small></span><span class="settings-actions"><button type="button" class="section-drag-handle" data-section-drag="${s.id}" aria-label="Перетащить ${esc(s.title)}; стрелки вверх и вниз меняют порядок">⠿</button><button class="mini-icon" data-section-config="${s.id}" aria-label="Настроить ${esc(s.title)}">${icon('edit',18)}</button>${s.id!=='home'?`<button class="mini-icon" data-section-remove="${s.id}" aria-label="Убрать раздел">${icon('close',18)}</button>`:''}</span></article>`).join('')}</div>${hidden.length?'<h3>Скрыты</h3>':''}${hidden.map(s=>`<button class="settings-row" data-section-restore="${s.id}"><span><b>${esc(s.title)}</b><small>Вернуть вместе с записями</small></span>${icon('plus',18)}</button>`).join('')}`;
}
function sectionTemplatePicker(){
  openModal('Новый раздел',[],()=>{}, {submitLabel:'Закрыть'});
  $('#modalBody').innerHTML=`<div class="template-grid">${Object.entries(SECTION_TEMPLATES).map(([id,t])=>`<button type="button" class="template-card" data-section-template="${id}"><b>${t.title}</b><small>${t.description}</small></button>`).join('')}</div>`;
  modalSubmitHandler=async()=>closeModal();
}
function sectionBuilder(section=null,templateId='blank'){
  const template=SECTION_TEMPLATES[templateId]||SECTION_TEMPLATES.blank;
  const fields=[{name:'title',label:'Название страницы',required:true,value:section?.title||template.title}];
  for(const [type,label] of Object.entries(SECTION_BLOCKS)){
    const block=section?.blocks.find(b=>b.type===type);
    fields.push({name:'name_'+type,label:`Название блока «${label}»`,value:block?.title||(templateId==='recipes'&&type==='checklist'?'Купить продукты':label)});
    fields.push({name:'use_'+type,label,type:'checkbox',value:section?!!block&&!block.hidden:template.blocks.includes(type)});
  }
  openModal(section?'Настроить раздел':'Собрать раздел',fields,async v=>{
    const enabled=Object.keys(SECTION_BLOCKS).filter(type=>v['use_'+type]);
    if(!v.title.trim()||!enabled.length){toast('Укажи название и выбери хотя бы один блок');return;}
    const target=section||{id:'section-'+uid(),title:'',blocks:[]};
    target.title=v.title.trim();
    for(const [type,label] of Object.entries(SECTION_BLOCKS)){
      let block=target.blocks.find(b=>b.type===type);
      if(!block&&enabled.includes(type)){block={id:uid(),type,title:label,items:[]};target.blocks.push(block);}
      if(block){block.hidden=!enabled.includes(type);block.title=v['name_'+type]?.trim()||label;}
    }
    if(!section)customSections().push(target);
    await commit();closeModal();
  });
}
function renderSectionMenu(){
  const menu=$('#sectionMenu');if(!menu||menu.hidden)return;
  const items=visibleSections();
  menu.innerHTML=`<div class="section-wheel" tabindex="0" aria-label="Разделы: прокручивай влево или вправо и нажми название"><div class="section-wheel-spacer"></div>${Array.from({length:items.length===1?1:5},(_,copy)=>items.map((s,index)=>`<button type="button" class="section-wheel-option ${s.id===lifeSection?'wheel-selected':''}" data-life-section="${s.id}" data-wheel-index="${copy*items.length+index}" ${items.length>1&&copy!==2?'tabindex="-1" aria-hidden="true"':''}>${esc(s.title)}</button>`).join('')).join('')}<div class="section-wheel-spacer"></div></div>`;
  const wheel=menu.querySelector('.section-wheel'),count=items.length;
  const index=Math.max(0,items.findIndex(s=>s.id===lifeSection));wheel.scrollLeft=(count===1?0:count*2+index)*116;
  let previous=count===1?0:count*2+index,recenterTimer;
  const update=()=>{
    const position=wheel.scrollLeft/116,nearest=Math.round(position);
    if(nearest!==previous){previous=nearest;}
    for(const button of wheel.querySelectorAll('[data-wheel-index]')){
      const distance=Math.abs(Number(button.dataset.wheelIndex)-position);
      button.style.opacity=String(button.classList.contains('wheel-selected')?1:Math.max(.2,.62-distance*.12));
      button.style.filter=distance>1.2?'blur(.7px)':'none';
      button.style.transform=`scale(${Math.max(.88,1-distance*.035)})`;
      button.classList.toggle('wheel-centered',distance<.5);
    }
    clearTimeout(recenterTimer);recenterTimer=setTimeout(()=>{
      if(!wheel.isConnected)return;
      const cycle=count*116;
      if(count>1&&(wheel.scrollLeft<cycle||wheel.scrollLeft>=cycle*4)){const next=cycle*2+((wheel.scrollLeft%cycle)+cycle)%cycle;previous=Math.round(next/116);wheel.scrollLeft=next;}
    },120);
  };
  wheel.addEventListener('scroll',update,{passive:true});
  wheel.addEventListener('wheel',e=>{
    if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();wheel.scrollLeft+=e.deltaY;}
  },{passive:false});
  update();
  wheel.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();wheel.scrollBy({left:e.key==='ArrowRight'?116:-116,behavior:'smooth'});}
    if(e.key==='Enter'&&e.target===wheel){e.preventDefault();switchLife(items[((Math.round(wheel.scrollLeft/116)%count)+count)%count].id);}
  });
}
function renderCustomSection(section){
  const block=lifeDetail&&section.blocks.find(b=>b.id===lifeDetail.block),book=block?.items.find(x=>x.id===lifeDetail.item);
  if(book){
    $('#lifeContent').innerHTML=`<div class="section-row"><button class="text-button" data-custom-back>‹ Все блокноты</button><button class="text-button" data-custom-edit="${book.id}" data-custom-block="${block.id}">Изменить</button></div><h2>${esc(book.title)}</h2><div class="section-row"><h2>Материалы</h2><button class="small-button" data-custom-add="${block.id}" data-custom-parent="${book.id}">+ Добавить</button></div><div class="life-stack">${(book.entries||[]).map(x=>customItemCard(x,block,book.id)).join('')||'<p class="empty-state">Заметки, картинки и ссылки этой задумки.</p>'}</div>`;return;
  }
  $('#lifeContent').innerHTML=`<div class="section-row"><p class="section-hint">Твоя страница</p><button class="text-button" data-section-config="${section.id}">Настроить блоки</button></div>${section.blocks.filter(b=>!b.hidden).map(block=>`<section class="custom-block"><div class="section-row"><h2>${esc(block.title)}</h2><button class="small-button" data-custom-add="${block.id}">+ Добавить</button></div>${block.type==='calendar'?customCalendar(block):''}<div class="${['gallery','recipes','notebooks'].includes(block.type)?'life-gallery':'life-stack'}">${block.items.filter(x=>block.type!=='calendar'||x.date?.startsWith(sectionCalendarMonth)).map(x=>customItemCard(x,block)).join('')||'<p class="empty-state">Добавь первую запись.</p>'}</div></section>`).join('')}`;
}
function customItemCard(item,block,parent=''){
  const attrs=`data-custom-block="${block.id}" data-custom-parent="${parent}"`;
  if(block.type==='checklist')return `<article class="life-check-row"><label><input type="checkbox" data-custom-check="${item.id}" ${attrs} ${item.done?'checked':''}><span class="${item.done?'life-done':''}">${esc(item.title)}</span></label><button class="mini-icon" data-custom-edit="${item.id}" ${attrs} aria-label="Изменить">${icon('edit',18)}</button></article>`;
  const opens=block.type==='notebooks'&&!parent;
  return `<article class="life-card"><button class="life-card-open" ${opens?'data-custom-open':'data-custom-edit'}="${item.id}" ${attrs}>${item.image?lifePicture(item.image):opens?'<span class="life-cover-placeholder">✦</span>':''}<span class="life-card-copy">${item.date?`<small>${esc(dateLabel(item.date))}</small>`:''}<b>${esc(item.title)}</b></span></button>${!opens&&item.text?`<p class="life-prose">${esc(item.text)}</p>`:''}${item.ingredients?`<p class="life-prose"><b>Ингредиенты</b>\n${esc(item.ingredients)}</p><p class="life-prose"><b>Приготовление</b>\n${esc(item.steps||'')}</p>`:''}<div class="life-links">${lifeLinks(item.links)}</div></article>`;
}
function customCalendar(block){
  const [year,month]=sectionCalendarMonth.split('-').map(Number),first=new Date(year,month-1,1),days=new Date(year,month,0).getDate(),offset=(first.getDay()+6)%7;
  return `<div class="month-switcher"><button data-custom-month="-1" aria-label="Предыдущий месяц">‹</button><strong>${first.toLocaleDateString('ru-RU',{month:'long',year:'numeric'})}</strong><button data-custom-month="1" aria-label="Следующий месяц">›</button></div><div class="life-calendar">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>`<small>${d}</small>`).join('')}${'<span></span>'.repeat(offset)}${Array.from({length:days},(_,i)=>{const date=`${sectionCalendarMonth}-${String(i+1).padStart(2,'0')}`;return `<button data-custom-date="${date}" data-custom-block="${block.id}">${i+1}<span class="activity-dots">${block.items.filter(x=>x.date===date).map(x=>`<i style="background:${safeHex(x.color,'#537847')}"></i>`).join('')}</span></button>`}).join('')}</div>`;
}
function customItemEditor(blockId,itemId='',parentId='',date=''){
  const section=customSections().find(s=>s.id===lifeSection),block=section?.blocks.find(b=>b.id===blockId);if(!block)return;
  const parent=parentId&&block.items.find(x=>x.id===parentId),list=parent?(parent.entries??=[]):block.items,item=list.find(x=>x.id===itemId);
  const fields=[{name:'title',label:'Название',required:true,value:item?.title||''}];
  if(block.type!=='checklist')fields.push({name:'text',label:'Заметка',type:'textarea',value:item?.text||''},{name:'links',label:'Ссылки, каждая с новой строки',type:'textarea',value:item?.links||''},{name:'image',label:'Изображение',type:'file',accept:'image/*',preview:item?.image||''});
  if(block.type==='recipes')fields.push({name:'ingredients',label:'Ингредиенты',type:'textarea',value:item?.ingredients||''},{name:'steps',label:'Приготовление',type:'textarea',value:item?.steps||''});
  if(block.type==='calendar')fields.push({name:'date',label:'Дата',type:'date',required:true,value:item?.date||date||todayISO()},{name:'color',label:'Цвет',type:'palette',value:item?.color||LIFE_ACTIVITY_COLORS[0],options:LIFE_ACTIVITY_COLORS.map(value=>({value,label:value}))});
  if(item?.image)fields.push({name:'removeImage',label:'Удалить изображение',type:'checkbox',value:false});
  openModal(item?'Изменить запись':'Добавить запись',fields,async v=>{
    if(!v.title.trim())return;
    if(v.links&&v.links.split('\n').some(l=>l.trim()&&!lifeUrl(l.trim()))){toast('Проверь адреса ссылок');return;}
    const record={...(item||{id:uid(),entries:[],done:false}),title:v.title.trim()};
    for(const key of ['text','links','ingredients','steps','date','color'])if(v[key]!=null)record[key]=v[key];
    if(v.removeImage)delete record.image;if(v.image)record.image=await imageToDataUrl(v.image,1200);
    const before=cloneState(state);if(item)Object.assign(item,record);else list.push(record);
    try{await commit();closeModal();}catch{state=before;renderAll();}
  },{extraAction:item?{label:'Удалить',handler:async()=>{if(!confirm(parent?'Удалить материал?':'Удалить запись и вложенные материалы?'))return;list.splice(list.indexOf(item),1);await commit();closeModal();}}:null});
}
function bindSectionManager(){
  let dragFrame=0;
  const scrollDrag=()=>{
    if(!sectionDrag)return;
    const y=sectionDrag.y;
    if(y<110)window.scrollBy(0,-12);else if(y>window.innerHeight-90)window.scrollBy(0,12);
    dragFrame=requestAnimationFrame(scrollDrag);
  };
  document.addEventListener('contextmenu',e=>{if(e.target.closest('#sectionMenu'))e.preventDefault();});
  document.addEventListener('pointerdown',e=>{
    const handle=e.target.closest('[data-section-drag]');
    if(handle){
      const row=handle.closest('[data-order-section]');sectionDrag={row,list:row.parentElement,y:e.clientY,id:e.pointerId};handle.setPointerCapture(e.pointerId);row.classList.add('section-dragging');dragFrame=requestAnimationFrame(scrollDrag);e.preventDefault();return;
    }

  });
  document.addEventListener('pointermove',e=>{
    if(!sectionDrag)return;
    e.preventDefault();sectionDrag.y=e.clientY;const {row,list}=sectionDrag;
    const rect=list.getBoundingClientRect();if(e.clientY<rect.top+35)list.scrollTop-=12;else if(e.clientY>rect.bottom-35)list.scrollTop+=12;
    const target=document.elementsFromPoint(e.clientX,e.clientY).map(el=>el.closest('[data-order-section]')).find(el=>el&&el!==row);
    if(target){const rows=[...list.children],down=rows.indexOf(row)<rows.indexOf(target);list.insertBefore(row,down?target.nextSibling:target);}
  },{passive:false});
  const end=async e=>{
    if(!sectionDrag)return;const drag=sectionDrag;sectionDrag=null;cancelAnimationFrame(dragFrame);sectionSuppressUntil=Date.now()+400;
    if(e.type==='pointercancel'){renderSectionSettings();return;}
    state.settings.appSectionOrder=[...drag.list.children].map(el=>el.dataset.orderSection);await commit();
  };
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
  document.addEventListener('click',e=>{
    if(Date.now()<sectionSuppressUntil&&e.target.closest('#settingsAppSections')){e.stopImmediatePropagation();e.preventDefault();}
  },true);
  document.addEventListener('click',async e=>{
    const el=e.target.closest('[data-section-new],[data-section-template],[data-section-config],[data-section-remove],[data-section-restore],[data-section-rename],[data-custom-add],[data-custom-edit],[data-custom-open],[data-custom-back],[data-custom-date],[data-custom-month]');
    if(!el)return;
    if(el.hasAttribute('data-section-new'))sectionTemplatePicker();
    if(el.dataset.sectionTemplate)sectionBuilder(null,el.dataset.sectionTemplate);
    if(el.dataset.sectionConfig){const item=sectionCatalog().find(s=>s.id===el.dataset.sectionConfig);if(item?.builtin)sectionRename(item.id);else if(item)sectionBuilder(item);}
    if(el.dataset.sectionRemove)await sectionRemove(el.dataset.sectionRemove);
    if(el.dataset.sectionRestore){state.settings.hiddenAppSections=(state.settings.hiddenAppSections||[]).filter(id=>id!==el.dataset.sectionRestore);await commit();}
    if(el.dataset.sectionRename)sectionRename(el.dataset.sectionRename);
    if(el.dataset.customAdd)customItemEditor(el.dataset.customAdd,'',el.dataset.customParent);
    if(el.dataset.customEdit)customItemEditor(el.dataset.customBlock,el.dataset.customEdit,el.dataset.customParent);
    if(el.dataset.customOpen){lifeDetail={block:el.dataset.customBlock,item:el.dataset.customOpen};renderLife();}
    if(el.hasAttribute('data-custom-back')){lifeDetail=null;renderLife();}
    if(el.dataset.customDate)customItemEditor(el.dataset.customBlock,'','',el.dataset.customDate);
    if(el.dataset.customMonth){sectionCalendarMonth=shiftPeriodKey(sectionCalendarMonth,Number(el.dataset.customMonth));renderLife();}
  });
  document.addEventListener('change',async e=>{
    if(e.target.matches('[data-custom-check]')){const section=customSections().find(s=>s.id===lifeSection),block=section.blocks.find(b=>b.id===e.target.dataset.customBlock);block.items.find(x=>x.id===e.target.dataset.customCheck).done=e.target.checked;await commit();}
  });
  document.addEventListener('keydown',async e=>{
    const handle=e.target.closest('[data-section-drag]');if(!handle||!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();const items=visibleSections().map(s=>s.id),i=items.indexOf(handle.dataset.sectionDrag),j=i+(e.key==='ArrowUp'?-1:1);if(j<0||j>=items.length)return;
    [items[i],items[j]]=[items[j],items[i]];state.settings.appSectionOrder=items;await commit();$('#settingsAppSections').querySelector(`[data-section-drag="${handle.dataset.sectionDrag}"]`)?.focus();
  });
}

function clearRetiredCloudSession(){try{localStorage.removeItem('finansi-cloud-meta-v1');}catch{}}


function bindPhonePetPreview(){
  if(!GARDEN_COMPANION_ENABLED)return;
  // Demo controls are exposed only inside this site's dedicated iPhone wrapper.
  if(window.parent===window||new URLSearchParams(location.search).get('phone-preview')!=='1')return;
  try{
    const wrapper=new URL('./iphone-17.html',location.href);
    if(window.parent.location.origin!==wrapper.origin||window.parent.location.pathname!==wrapper.pathname)return;
  }catch{return;}
  window.setDelishkiPhonePreviewPet=scene=>{
    if(scene!==''&&!Object.hasOwn(GARDEN_PET_SCENES,scene))return false;
    gardenPetPreviewScene=scene;
    if(activeScreen!=='dashboard')setScreen('dashboard');
    else{
      refreshGardenPetDay();
      window.scrollTo({top:0,behavior:'instant'});
    }
    return true;
  };
  window.parent.postMessage({type:'delishki-phone-pet-ready'},location.origin);
}

// Only a fresh profile can receive the setup plan. Replays never write answers.
function applyFirstPlan(d){
  const today=todayISO(),settings=state.settings;
  settings.profileName=d.name.trim()||settings.profileName;
  // A single expected payment does not establish a recurring payday.
  setSalarySchedule('manual',today.slice(0,7),today);
  const p=currentPeriod(),key=p.key;
  settings.carryoverStartPeriod=key;
  p.firstPlan={steady:d.steady===true,nextDate:d.date||'',nextAmountByn:Number.isFinite(d.expected)&&d.expected>=0?roundMoney(d.expected):null};
  if(d.cash){const opening=recordAccountDelta(d.cash,{periodKey:key,date:today});if(opening)opening.opening=true;}
  if(d.fromSavings)recordAccountDelta(d.fromSavings,{periodKey:key,date:today,note:'Из копилки на ближайшие платежи',type:'transfer_in'});
  if(d.saved)state.savings.push({id:uid(),type:'deposit',currency:'byn',amountUsd:0,
    amountByn:d.saved,accountAmountByn:0,periodKey:key,date:today,note:'Начальный остаток в копилке',opening:true});
  if(d.due){
    const c={id:uid(),name:'Ближайшие платежи',kind:'monthly',icon:'wallet',color:'#e5edf8',visible:true,order:state.categories.length};
    state.categories.push(c);
    p.firstPlan.paymentCategoryId=c.id;
    p.selectedCategoryIds=[...new Set([...(p.selectedCategoryIds||['food']),c.id])];
    setEnvelopeAllocation(p,c,d.due);
  }
  selectedPeriodKey=foodPeriodKey=observedCurrentPeriodKey=key;
}
function applyWelcomePlan(d){
  if(d.initial)return applyFirstPlan(d);

  const settings=state.settings;
  settings.profileName=d.name.trim()||settings.profileName;
  if(d.day===''){
    const key=todayISO().slice(0,7);
    setSalarySchedule('manual',key,key+'-01');
  }else setSalarySchedule(d.day||settings.salaryDay);
  const first=currentPeriod().key;
  settings.carryoverStartPeriod=first;
  const allocations=[];
  function include(id,label,amount){
    if(!num(amount))return;
    if(!id){
      id=uid();
      state.categories.push({id,name:label.trim(),kind:'monthly',icon:'wallet',color:'#e5edf8',visible:true,order:state.categories.length});
    }
    allocations.push({category:categoryById(id),amount:num(amount)});
  }
  d.items.slice(1).forEach(({label,v},i)=>include(['food','home'][i],label,v));
  include('leisure','',d.self);
  include('unexpected','',d.oops);
  for(const b of d.birth)changeBirthday(null,{name:b.who,day:b.day,month:b.m+1,amount:b.sum});
  if(d.debt?.total)settings.paymentPageTotalByn=d.debt.total;
  for(let offset=0;offset<12;offset++){
    const p=ensurePeriod(state,shiftPeriodKey(first,offset));
    const planned=d.debt?.payments[offset];
    if(planned){
      p.mandatory.sections.push('payment');
      state.payments.push({id:uid(),title:d.debtKind,periodKey:p.key,planned,paid:0,note:''});
    }
    // The existing period income already includes salary. No second ledger credit.
    p.salary=num(d.salary);
    p.mandatory.housingPlan=num(d.items[0].v);
    (p.envelopeAllocations??={}).housing=p.mandatory.housingPlan;
    p.selectedCategoryIds=['food'];
    for(const {category,amount} of allocations){
      if(category.id!=='food')p.selectedCategoryIds.push(category.id);
      setEnvelopeAllocation(p,category,amount);
    }
  }
  selectedPeriodKey=foodPeriodKey=observedCurrentPeriodKey=first;
}
function startWelcome(fresh=state.settings.welcomeDeferred===true,demoStep=null){
  if($('#welcome'))return;
  mountWelcome({readOnly:!fresh,demoStep,demoSample:DEMO_STAGE!==null&&DEMO_QUERY.get('sample')==='1',onTour:()=>{
    setScreen('dashboard');
    return [mandatoryLabel('housing'),...state.categories.map(categoryCaption),sectionLabel('payments')];
  },onBirthday:()=>new Promise(resolve=>{
    // The editor can switch to the annual list before the user closes it.
    const backdrop=$('#modalBackdrop');
    birthdayEditor();
    const observer=new MutationObserver(()=>{
      if(!backdrop.hidden)return;
      observer.disconnect();
      resolve();
    });
    observer.observe(backdrop,{attributes:true,attributeFilter:['hidden']});
  }),finish:async plan=>{
    if(!fresh)return;
    const before=cloneState(state);
    try{
      if(plan)applyWelcomePlan(plan);
      await commit(true,{undoable:false,deferWelcome:!plan});
    }catch(error){
      state=before;
      selectedPeriodKey=foodPeriodKey=observedCurrentPeriodKey=currentPeriod().key;
      renderAll();
      throw error;
    }
  }});
}
async function init(){
  if(DEMO_STAGE===null){
    clearRetiredCloudSession();
    window.addEventListener('storage',e=>{
      if(e.key!=='personal-budget-private-v1-state'||!e.newValue||deletingProfile)return;
      try{if(JSON.parse(e.newValue).__storageDeleted===true){
        if(hasActiveInput()){toast('Профиль удалён в другом окне. Не сохраняй старые данные.');return;}
        deletingProfile=true;restartWithoutProfile();
      }}catch{}
    });
  }
  const saved=await loadState();
  const migrated=!!saved&&Number(saved.version)!==VERSION;
  state=saved?migrateBackupState(saved):seedState(new Date());
  const monthlyBalancesMigrated=normalizeState();
  const iconsCentered=await centerStoredIconImages();
  if(saved&&(syncAllAutoClosedWeeks()||iconsCentered||migrated||monthlyBalancesMigrated))await saveState(state);
  selectedPeriodKey=periodKeyForDate(new Date(),state.settings);foodPeriodKey=selectedPeriodKey;observedCurrentPeriodKey=selectedPeriodKey;ensurePeriod(state,selectedPeriodKey);
  committedState=cloneState(state);
  bindStaticEvents();bindDelegatedEvents();bindOrderEditing();bindCategoryDragging();bindLife();bindMonthPlanner();personalUI().bind();bindDiary();bindSectionManager();renderAll();$('#loading').hidden=true;$('#app').hidden=false;setScreen('dashboard');
  if(DEMO_STAGE===null)registerServiceWorker();
  const route=new URLSearchParams(location.search).get('section');
  if(['activity','finance','monthPlanner','personal'].includes(route))openGardenSection(route);
  bindPhonePetPreview();
  if(DEMO_STAGE!==null){
    if(window.frameElement?.id!=='appPreview'){
      const controls=document.createElement('nav');
      controls.setAttribute('aria-label','Тестовый режим');
      controls.style.cssText='position:fixed;z-index:100001;left:50%;transform:translateX(-50%);bottom:max(2px,env(safe-area-inset-bottom));display:flex;gap:12px;padding:4px 10px;border-radius:20px;background:#fff2fb;font:600 11px system-ui;white-space:nowrap;box-shadow:0 1px 5px #27162f38';
      for(const [title,href] of [['Запустить сначала','./?demo=intro'],['К выбору шага','./test.html']]){
        const link=document.createElement('a');
        link.href=href;link.textContent=title;link.style.color='#562442';
        controls.append(link);
      }
      document.body.append(controls);
    }
    if(DEMO_STAGE!=='home')startWelcome(true,DEMO_STAGE==='intro'?null:DEMO_STAGE==='rollover'?'rollover':Number(DEMO_STAGE));
  }else if(!saved)startWelcome(true);
  if(route==='menu'||route==='nutrition')openMealPlanner(route==='nutrition');
  if(DEMO_STAGE===null)restoreStorageConflictDraft();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCurrentPeriod();});
  window.addEventListener('focus',()=>refreshCurrentPeriod());
  setInterval(()=>{if(!document.hidden&&(periodKeyForDate(new Date(),state.settings)!==observedCurrentPeriodKey||gardenPetLastDay!==todayISO()))refreshCurrentPeriod();},60000);
}
function hasActiveInput(){
  return pendingCommits>0||pendingStorageWrites>0||modalSubmitting||!!storageConflictDraft
    || !!$('#welcome')||!!$('#budgetRescue')||$('#modalBackdrop')?.hidden===false
    || $('#categoryLayer')?.hidden===false||!!document.querySelector('dialog[open]')
    || !!document.activeElement?.matches?.('input,textarea,select,[contenteditable="true"]');
}
function registerServiceWorker(){
  if(!('serviceWorker' in navigator))return;
  let reloading=false,refreshPending=false,refreshTimer=0,hadController=!!navigator.serviceWorker.controller;
  function refreshWhenIdle(){
    if(reloading||!refreshPending)return;
    if(document.hidden||hasActiveInput()){
      refreshTimer=setTimeout(refreshWhenIdle,350);
      return;
    }
    clearTimeout(refreshTimer);reloading=true;location.reload();
  }
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(!hadController){hadController=true;return;}
    if(reloading||refreshPending)return;
    refreshPending=true;
    refreshWhenIdle();
  });
  navigator.serviceWorker.register(`./sw.js?v=${APP_BUILD}`,{updateViaCache:'none'}).then(registration=>{
    const activate=worker=>worker?.postMessage?.({type:'SKIP_WAITING'});
    if(registration.waiting)activate(registration.waiting);
    registration.update().catch(()=>{});
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing;
      worker?.addEventListener('statechange',()=>{
        if(worker.state==='installed'&&navigator.serviceWorker.controller)activate(worker);
      });
    });
  }).catch(()=>{});
}
init().catch(()=>window.finansiStartupUnavailable?.('Не удалось открыть сохранённые данные. Они не были заменены. Попробуй открыть приложение снова.'));
