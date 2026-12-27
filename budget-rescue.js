import {formatByn, parseMoney} from './model.js';
import {nextPayDateForDay} from './first-plan.js';

const rescueIcon=(name,size=21)=>`<img class="rescue-icon" src="./assets/board/${name}.png" width="${size}" height="${size}" alt="">`;
const rescueSvg=(path,size=22)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const rescueEsc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const rescueDateLabel=date=>date?new Date(date+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'}):'Не указана';
// Empty is unanswered, not an instruction to zero out a balance.
export const rescueMoney=value=>{if(value==null||!String(value).trim())return null;const amount=parseMoney(value);return Number.isFinite(amount)&&amount>=0&&amount<=99999999?amount:null;};
export const rescueEntry=value=>{const v=String(value).replace('.',',').replace(/^,/,'0,').replace(/^0+(?=\d)/,'');return /^\d{0,8}(,\d{0,2})?$/.test(v)?v:null;};

export function mountBudgetRescue({cashEstimate,dueEstimate=null,savingsByn=0,nextDate='',onSave,onClose}){
 if(document.getElementById('budgetRescue'))return;
 const app=document.getElementById('app'),origin=document.activeElement,wasInert=app.inert;
 const host=document.createElement('section');host.id='budgetRescue';host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-labelledby','rescueHeading');
 const steps=['cash','due',...(savingsByn>0?['saved']:[]),...(!nextDate?['date']:[]),'review'];
 const data={cash:'',due:dueEstimate==null?'':String(dueEstimate).replace('.',','),saved:savingsByn>0?String(savingsByn).replace('.',','):null,date:nextDate||''};
 let step=0,editing=false,editOriginal=null,busy=false,error='';
 const close=()=>{if(busy)return;host.remove();app.inert=wasInert;document.body.classList.remove('rescue-open');origin?.focus?.({preventScroll:true});onClose?.();};
 const current=()=>steps[step];
 const valid=()=>current()==='date'||current()==='review'||rescueMoney(data[current()])!==null;
 const jump=value=>{const index=steps.indexOf(value);if(index>=0){editOriginal=data[value];step=index;editing=true;render();}};
 const move=()=>{if(!valid())return;step=editing?steps.length-1:Math.min(step+1,steps.length-1);editing=false;editOriginal=null;error='';render();};
 const button=(act,content,cl='',attrs='')=>`<button type="button" class="${cl}" data-rescue-act="${act}" ${attrs}>${content}</button>`;
 const keypad=()=>`<div class="rescue-pad">${[1,2,3,4,5,6,7,8,9,',',0,'erase'].map(k=>button('key:'+k,k==='erase'?rescueSvg('M4 5h16v14H4l-3-7 3-7m5 4 6 6m0-6-6 6',24):k,'',k==='erase'?'aria-label="Стереть"':'')).join('')}</div>`;
 const pig=pose=>`<div class="rescue-pose ${pose}" aria-hidden="true"></div>`;
 function questions(key){
  const copy={cash:['Сколько денег осталось?','Введи деньги на картах и наличными, без накоплений. Затем учтём платежи. История расходов сохранится.','rest'],due:['Что ещё нужно оплатить?','Укажи общую сумму обязательных платежей до следующей выплаты. Вычтем её из текущего остатка.','task'],saved:['Сколько осталось в копилке?','Уточним накопления в BYN. Они не будут добавлены к доступным на расходы деньгам.','saving']};
  const [title,hint,pose]=copy[key];
  const extra=key==='cash'?`<small>Сейчас в приложении: ${formatByn(cashEstimate)}</small>`:key==='saved'?`<small>Было в копилке: ${formatByn(savingsByn)}</small>`:'';
  return `<div class="rescue-flow"><span class="rescue-pill">${data.date?'План до '+rescueEsc(rescueDateLabel(data.date)):'План Б'}</span>${pig(pose)}<h1 id="rescueHeading">${title}</h1><p>${hint}</p>${extra}<label class="rescue-money"><span class="rescue-amount-field"><span class="rescue-amount-mirror" aria-hidden="true">${rescueEsc(data[key]||'0')}</span><input aria-label="${rescueEsc(title)}" inputmode="none" autocomplete="off" type="text" placeholder="0" value="${rescueEsc(data[key]??'')}"></span><b>BYN</b></label>${keypad()}</div><div class="rescue-buttons">${button('next','Дальше','rescue-primary',valid()?'':'disabled')}${key==='due'?button('zero','Обязательных платежей нет','rescue-text'):key==='saved'?button('unchanged','Оставить как есть','rescue-text'):''}</div>`;
 }
 function dateQuestion(){
  const day=data.date?Number(data.date.slice(-2)):0;
  return `<div class="rescue-flow">${pig('task')}<h1 id="rescueHeading">Какого числа следующая выплата?</h1><p>Если известно, выбери число месяца.</p><label class="rescue-select">Число месяца <select aria-label="Число следующей выплаты"><option disabled value="" ${!day?'selected':''}>Выбрать</option>${Array.from({length:31},(_,i)=>`<option value="${i+1}" ${day===i+1?'selected':''}>${i+1}</option>`).join('')}</select><small>${data.date?'Ближайшая выплата: '+rescueEsc(rescueDateLabel(data.date)):'Можно пропустить'}</small></label></div><div class="rescue-buttons">${button('next',data.date?'Дальше':'Пока не знаю','rescue-primary')}</div>`;
 }
 function review(){
  const cash=rescueMoney(data.cash)??0,due=rescueMoney(data.due)??0,saved=data.saved===null?null:rescueMoney(data.saved),free=Math.round((cash-due)*100)/100;
  const row=(key,name,icon,value)=>button('edit:'+key,`${rescueIcon(icon,26)}<span>${name}</span><b>${rescueEsc(value)}</b>${rescueSvg('m9 6 6 6-6 6',18)}`,'rescue-summary-row');
  return `<div class="rescue-review">${pig(free<0?'rest':'goal')}<h1 id="rescueHeading">Проверь новый план</h1><p>${data.date?'Новый план до '+rescueEsc(rescueDateLabel(data.date)):'Новый план'}</p><div class="rescue-total"><b>${free<0?'Не хватает на платежи':data.date?'Свободно до выплаты':'Доступно сейчас'}</b><strong class="${free<0?'rescue-deficit':''}">${formatByn(Math.abs(free))}</strong></div><div class="rescue-rows">${row('cash','Деньги сейчас','wallet',formatByn(cash))}${row('due','Обязательные платежи','book',formatByn(due))}${saved!==null?row('saved','В копилке отдельно','coin',formatByn(saved)):''}${steps.includes('date')?row('date','Дата выплаты','card',data.date?rescueDateLabel(data.date):'Не указана'):''}</div><div class="rescue-note"><b>История расходов и обычный план сохранятся.</b><br>Обновим указанные остатки и обязательные платежи.</div>${error?`<p class="rescue-error" role="alert">${rescueEsc(error)}</p>`:''}</div><div class="rescue-buttons">${button('save','Обновить план','rescue-primary',busy?'disabled':'')}</div>`;
 }
 function syncAmountDisplay(){
  const input=host.querySelector('input'),field=host.querySelector('.rescue-amount-field'),mirror=host.querySelector('.rescue-amount-mirror');
  if(!input||!field||!mirror)return;
  mirror.textContent=input.value||'0';field.dataset.length=String(Math.max(1,input.value.length));
  field.style.width=(mirror.offsetWidth+12)+'px';
 }
 function render(){
  const key=current();
  host.innerHTML=`<div class="rescue-shell"><div class="rescue-top">${step>0||editing?button('back',rescueSvg('m15 6-6 6 6 6',18)+'Назад','rescue-text'):'<span></span>'}<div class="rescue-progress" aria-label="Шаг ${step+1} из ${steps.length}">${steps.map((_,i)=>`<i class="${i<=step?'on':''}"></i>`).join('')}</div>${button('close',rescueSvg('M6 6l12 12M6 18 18 6'),'rescue-close','aria-label="Закрыть пересчёт"')}</div>${key==='review'?review():key==='date'?dateQuestion():questions(key)}</div>`;
  syncAmountDisplay();
 }
 function setValue(value){
  const key=current();if(!['cash','due','saved'].includes(key))return;
  const v=rescueEntry(value);if(v!==null)data[key]=v;
  // Reject invalid paste/keystrokes in both the displayed field and the saved value.
  const input=host.querySelector('input');if(input){input.value=data[key];syncAmountDisplay();}
  const next=host.querySelector('[data-rescue-act="next"]');if(next)next.disabled=!valid();
 }
 host.addEventListener('input',e=>{if(e.target.matches('input'))setValue(e.target.value);});
 host.addEventListener('change',e=>{if(e.target.matches('select')){data.date=nextPayDateForDay(e.target.value);render();}});
 host.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}});
 host.addEventListener('click',async e=>{
  const target=e.target.closest('button[data-rescue-act]');if(!target||target.disabled||busy)return;
  const [act,arg]=target.dataset.rescueAct.split(':');
  if(act==='close')close();
  else if(act==='back'){if(editing)data[current()]=editOriginal;step=editing?steps.length-1:Math.max(0,step-1);editing=false;editOriginal=null;render();}
  else if(act==='key'){const v=data[current()]??'';setValue(arg==='erase'?v.slice(0,-1):v+arg);}
  else if(act==='zero'){data.due='0';move();}
  else if(act==='unchanged'){data.saved=String(savingsByn);move();}
  else if(act==='next')move();
  else if(act==='edit')jump(arg);
  else if(act==='save'){
   const invalid=['cash','due',...(data.saved===null?[]:['saved'])].find(k=>rescueMoney(data[k])===null);
   if(invalid){jump(invalid);return;}
   busy=true;render();
   try{await onSave({cash:rescueMoney(data.cash),due:rescueMoney(data.due),savedByn:data.saved===null?null:rescueMoney(data.saved),nextDate:data.date});busy=false;close();}
   catch(e){busy=false;error=e?.message||'Не удалось сохранить план.';render();}
  }
 });
 app.inert=true;document.body.classList.add('rescue-open');document.body.append(host);render();host.querySelector('[data-rescue-act="close"]')?.focus({preventScroll:true});
 return close;
}
