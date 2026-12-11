// Personal collections are opt-in and stay in the existing local backup.
export function newPersonal(){
  return {plans:[],wishes:Array.from({length:9},(_,i)=>({id:`wish-${i}`,title:'',emoji:'🎀',done:false})),wins:[]};
}
export function validPersonal(value){
  if(value==null)return true;
  const obj=v=>v&&typeof v==='object'&&!Array.isArray(v),str=v=>typeof v==='string';
  const unique=list=>new Set(list.map(x=>x?.id)).size===list.length;
  const steps=list=>Array.isArray(list)&&unique(list)&&list.every(s=>obj(s)&&str(s.id)&&str(s.title)&&typeof s.done==='boolean');
  return obj(value)&&Array.isArray(value.plans)&&unique(value.plans)&&value.plans.every(p=>obj(p)&&str(p.id)&&str(p.title)&&typeof p.done==='boolean'&&steps(p.steps)&&(p.previousStepDone==null||obj(p.previousStepDone)&&Object.values(p.previousStepDone).every(x=>typeof x==='boolean')))&&Array.isArray(value.wishes)&&value.wishes.length===9&&unique(value.wishes)&&value.wishes.every(w=>obj(w)&&str(w.id)&&str(w.title)&&str(w.emoji)&&typeof w.done==='boolean'&&(!w.done||!!w.title.trim())&&(w.planId==null||str(w.planId)))&&Array.isArray(value.wins)&&unique(value.wins)&&value.wins.every(w=>obj(w)&&str(w.id)&&str(w.title)&&str(w.date)&&str(w.emoji));
}
export function personalWin(data,id,title,date,emoji='✨'){
  const old=data.wins.find(w=>w.id===id);
  if(old){old.title=title;return;}
  data.wins.unshift({id,title,date,emoji});
}
export function personalSteps(plan,text,makeId){
  const available=[...(plan.steps||[])];
  plan.steps=String(text||'').split('\n').map(s=>s.trim()).filter(Boolean).map(title=>{
    const index=available.findIndex(s=>s.title===title);
    return index>=0?available.splice(index,1)[0]:{id:makeId(),title,done:false};
  });
  if(plan.steps.length)plan.done=plan.steps.every(step=>step.done);
}
export function personalStepDone(data,plan,stepId,date){
  const step=plan.steps?.find(s=>s.id===stepId);if(!step||step.done)return;
  const previous=Object.fromEntries(plan.steps.map(s=>[s.id,!!s.done]));
  step.done=true;personalWin(data,`step:${plan.id}:${step.id}`,step.title,date,'🌷');
  if(plan.steps.every(s=>s.done)){
    plan.previousStepDone=previous;plan.done=true;
    const wish=data.wishes.find(w=>w.planId===plan.id);
    if(wish)wish.done=true;
    personalWin(data,`plan:${plan.id}`,plan.title,date,'🎀');
  }
}
export function personalWishToggle(data,wish,plans,date){
  if(!wish.title.trim())return;
  const plan=plans.find(p=>p.id===wish.planId);wish.done=!wish.done;
  if(wish.done){
    if(plan){plan.previousStepDone=Object.fromEntries((plan.steps||[]).map(s=>[s.id,!!s.done]));for(const s of plan.steps||[])s.done=true;plan.done=true;}
    personalWin(data,plan?`plan:${plan.id}`:`wish:${wish.id}`,wish.title,date,'🎀');
  }else{
    const id=plan?`plan:${plan.id}`:`wish:${wish.id}`;data.wins=data.wins.filter(w=>w.id!==id);
    if(plan){plan.done=false;for(const s of plan.steps||[]){s.done=!!plan.previousStepDone?.[s.id];if(!s.done)data.wins=data.wins.filter(w=>w.id!==`step:${plan.id}:${s.id}`);}}
  }
}

export function createPersonalController(api){
  const {esc,icon,uid,today,modal,closeModal,toast}=api;
  let tab='plans',detail='',expanded='',busy=false,timer=null,timerRemaining=300,timerRunning=false;
  const read=()=>api.state().life?.personal||newPersonal();
  const allPlans=()=>[...(api.state().life?.plans||[]),...read().plans];
  const planById=id=>allPlans().find(p=>p.id===id);
  const data=()=>{api.state().life??={};return api.state().life.personal??=newPersonal();};
  function stopTimer(){clearInterval(timer);timer=null;timerRunning=false;}
  function leave(){stopTimer();}
  async function change(action,message=''){
    if(busy)return false;busy=true;
    const before=structuredClone(api.state());
    try{action(data());await api.save();if(message)toast(message);return true;}
    catch(error){api.restore(before);api.render();return false;}
    finally{busy=false;}
  }
  const lineBingo=rows=>[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]].some(line=>line.every(i=>rows[i].done));
  function planEditor(plan=null,wishId=''){
    modal(plan?'Мой план':'Новый план',[{name:'title',label:'Что мне интересно',required:true,value:plan?.title||read().wishes.find(w=>w.id===wishId)?.title||''},{name:'steps',label:'Маленькие шаги — каждый с новой строки',type:'textarea',value:(plan?.steps||[]).map(s=>s.title).join('\n'),help:'Шаги можно добавить позже.'}],async values=>{
      const title=values.title.trim();if(!title)return;
      const id=plan?.id||uid();
      if(await change(p=>{
        const target=planById(id)||{id,title,done:false,steps:[]};
        target.title=title;personalSteps(target,values.steps,uid);
        if(!planById(id))p.plans.push(target);
        const wish=p.wishes.find(w=>w.id===wishId||w.planId===id);if(wish){wish.planId=id;wish.title=title;wish.done=!!target.done;}
        const win=p.wins.find(w=>w.id===`plan:${id}`);if(win)win.title=title;
      })){
        closeModal();detail=id;expanded=planById(id)?.steps?.[0]?.id||'';api.render();
      }
    });
  }
  function wishEditor(wish){
    modal('Моя хотелка',[{name:'title',label:'Чего хочется',required:true,value:wish.title},{name:'emoji',label:'Значок',value:wish.emoji||'🎀'}],async values=>{
      const title=values.title.trim();if(!title)return;
      if(await change(p=>{const w=p.wishes.find(x=>x.id===wish.id);w.title=title;w.emoji=values.emoji.trim().slice(0,12)||'🎀';const plan=planById(w.planId);if(plan)plan.title=title;const win=p.wins.find(x=>x.id===(plan?`plan:${plan.id}`:`wish:${w.id}`));if(win)win.title=title;}))closeModal();
    });
  }
  function wishOpen(wish){
    if(!wish.title){wishEditor(wish);return;}
    modal(wish.title,[],null);
    const box=document.querySelector('#modalBody');
    document.querySelector('#modalSubmit').hidden=true;
    box.innerHTML=`<div class="diary-wish-actions"><button type="button" class="primary-button" data-personal-toggle-wish="${esc(wish.id)}">${wish.done?'Снять отметку':'Это сбылось ♡'}</button><button type="button" class="secondary-button" data-personal-wish-plan="${esc(wish.id)}">${wish.planId?'Открыть мой план':'Создать мой план'}</button><button type="button" class="text-button" data-personal-edit-wish="${esc(wish.id)}">Изменить хотелку</button></div>`;
  }
  function addWin(){modal('Моя победа',[{name:'title',label:'Что получилось',required:true},{name:'date',label:'Дата',type:'date',value:today(),required:true}],async values=>{
    if(!values.title.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(values.date))return;
    if(await change(p=>personalWin(p,uid(),values.title.trim(),values.date),'В победах ♡'))closeModal();
  });}
  function smallerStep(plan,step){modal('Маленький шаг',[{name:'title',label:'Самый маленький вариант',required:true,value:step.title}],async values=>{
    const title=values.title.trim();if(!title)return;
    if(await change(()=>{const target=planById(plan.id)?.steps?.find(s=>s.id===step.id);if(target){target.originalTitle??=target.title;target.title=title;}}))closeModal();
  });}
  function timerStart(){stopTimer();if(timerRemaining<=0)timerRemaining=300;timerRunning=true;timer=setInterval(()=>{
    timerRemaining=Math.max(0,timerRemaining-1);const el=api.container()?.querySelector('[data-personal-clock]');if(el)el.textContent=clock();
    if(!el||timerRemaining===0){stopTimer();if(el){toast('Время таймера прошло');api.render();}}
  },1000);}
  const clock=()=>String(Math.floor(timerRemaining/60)).padStart(2,'0')+':'+String(timerRemaining%60).padStart(2,'0');
  function render(){
    const root=api.container();if(!root)return;
    root.classList.add('diary-personal');
    const p=read(),plan=planById(detail);
    if(plan){
      root.innerHTML=`<section class="diary-plan-detail"><div class="section-row"><button type="button" class="text-button" data-personal-back>‹ Мои планы</button><button type="button" class="mini-icon" data-personal-edit-plan="${esc(plan.id)}" aria-label="Изменить план">${icon('edit',18)}</button></div><h1>${esc(plan.title)}</h1><div class="diary-step-list">${(plan.steps||[]).map(s=>`<article class="diary-step"><button type="button" class="diary-step-toggle" data-personal-expand="${esc(s.id)}" aria-expanded="${expanded===s.id}"><span class="${s.done?'done':''}" aria-hidden="true">${s.done?'✓':'·'}</span><span>${esc(s.title)}</span>${icon(expanded===s.id?'arrowUp':'arrowDown',16)}</button>${expanded===s.id?`<div class="diary-step-body"><p>${esc(s.title)}</p>${s.done?'<p class="diary-step-saved">Готово ♡</p>':`<div class="diary-step-tools"><button type="button" data-personal-smaller="${esc(s.id)}">Сделать попроще</button><button type="button" data-personal-timer>${timer?'Убрать таймер':'Таймер на 5 минут'}</button></div>${timer?`<div class="diary-timer"><strong data-personal-clock>${clock()}</strong><button type="button" data-personal-pause aria-label="${timerRunning?'Пауза':'Продолжить'}">${icon(timerRunning?'minus':'plus',18)}</button></div>`:''}<button type="button" class="diary-step-done" data-personal-done="${esc(s.id)}">${icon('check',18)} Шаг готов</button>`}</div>`:''}</article>`).join('')}</div>${!plan.steps?.length?'<button type="button" class="secondary-button" data-personal-add-steps>Добавить маленький шаг</button>':''}${plan.done?'<p class="diary-step-saved">Уже получилось ♡</p>':'<button type="button" class="text-button" data-personal-plan-finished>Отметить план выполненным</button>'}</section>`;
      return;
    }
    const tabs=[['plans','Планы'],['bingo','Бинго'],['wins','Победы']];
    let body='';
    if(tab==='plans')body=`<div class="diary-plans-heading"><h2>Мои планы</h2><button type="button" class="mini-icon" data-personal-new-plan aria-label="Добавить мой план">${icon('plus',20)}</button></div>${allPlans().map(item=>`<button type="button" class="diary-plan-row" data-personal-plan="${esc(item.id)}"><span aria-hidden="true">🎀</span><span><b>${esc(item.title)}</b>${item.done?'<small>Уже получилось</small>':''}</span>${icon('chevronRight',15)}</button>`).join('')||'<p class="diary-empty">Здесь будут мои планы.</p>'}<button type="button" class="diary-plan-row diary-calendar-link" data-personal-calendar><span aria-hidden="true">📖</span><span><b>Ежедневник</b><small>Календарь и записи</small></span>${icon('chevronRight',15)}</button>`;
    if(tab==='bingo')body=`<div class="diary-plans-heading"><h2>Моё бинго</h2><span aria-hidden="true">🎀</span></div><div class="diary-bingo">${p.wishes.map(w=>`<button type="button" class="diary-wish ${w.done?'done':''} ${!w.title?'empty':''}" data-personal-wish="${esc(w.id)}" aria-label="${esc(w.title||'Добавить свою хотелку')}${w.done?' — сбылось':''}"><span aria-hidden="true">${w.title?esc(w.emoji):'+'}</span><span>${esc(w.title||'Своя хотелка')}</span></button>`).join('')}</div>${lineBingo(p.wishes)?'<p class="diary-bingo-celebration">🎀 Есть бинго!</p>':''}`;
    if(tab==='wins')body=`<div class="diary-plans-heading"><h2>Мои победы</h2><button type="button" class="mini-icon" data-personal-new-win aria-label="Записать победу">${icon('plus',20)}</button></div>${p.wins.map(w=>`<article class="diary-win-row"><span aria-hidden="true">${esc(w.emoji)}</span><div><b>${esc(w.title)}</b><small>${esc(w.date)}</small></div></article>`).join('')||'<p class="diary-empty">Моя коллекция маленьких побед.</p>'}`;
    root.innerHTML=`<header class="diary-personal-heading"><h1>Моё</h1></header><div class="diary-personal-layout"><nav class="diary-tabs" aria-label="Мои коллекции">${tabs.map(([id,label])=>`<button type="button" data-personal-tab="${id}" ${tab===id?'aria-current="page"':''}>${label}</button>`).join('')}</nav><div class="diary-personal-content">${body}</div></div>`;
  }
  function bind(){document.addEventListener('click',async event=>{
    const button=event.target.closest('button');if(!button||!api.active())return;
    if(button.hasAttribute('data-personal-new-plan')){planEditor();return;}
    if(button.hasAttribute('data-personal-new-win')){addWin();return;}
    if(button.hasAttribute('data-personal-calendar')){leave();api.calendar();return;}
    if(button.hasAttribute('data-personal-back')){leave();detail='';expanded='';api.render();return;}
    if(button.dataset.personalTab){leave();tab=button.dataset.personalTab;detail='';api.render();return;}
    if(button.dataset.personalPlan){leave();detail=button.dataset.personalPlan;expanded='';api.render();return;}
    if(button.dataset.personalExpand){leave();expanded=expanded===button.dataset.personalExpand?'':button.dataset.personalExpand;api.render();return;}
    const plan=planById(detail);
    if(button.dataset.personalEditPlan){planEditor(planById(button.dataset.personalEditPlan));return;}
    if(button.hasAttribute('data-personal-add-steps')){planEditor(plan);return;}
    if(button.dataset.personalSmaller&&plan){const step=plan.steps.find(s=>s.id===button.dataset.personalSmaller);if(step)smallerStep(plan,step);return;}
    if(button.dataset.personalDone&&plan){leave();await change(p=>personalStepDone(p,planById(plan.id),button.dataset.personalDone,today()),'В победах ♡');return;}
    if(button.hasAttribute('data-personal-plan-finished')&&plan){leave();await change(p=>{const target=planById(plan.id);target.previousStepDone=Object.fromEntries((target.steps||[]).map(s=>[s.id,!!s.done]));target.done=true;for(const s of target.steps||[])s.done=true;const wish=p.wishes.find(w=>w.planId===target.id);if(wish)wish.done=true;personalWin(p,`plan:${target.id}`,target.title,today(),'🎀');},'В победах ♡');return;}
    if(button.hasAttribute('data-personal-timer')){if(timer)stopTimer();else{timerRemaining=300;timerStart();}api.render();return;}
    if(button.hasAttribute('data-personal-pause')){if(timerRunning){clearInterval(timer);timerRunning=false;}else timerStart();api.render();return;}
    const wishId=button.dataset.personalWish||button.dataset.personalEditWish||button.dataset.personalWishPlan||button.dataset.personalToggleWish;
    if(wishId){const wish=read().wishes.find(w=>w.id===wishId);if(!wish)return;
      if(button.dataset.personalEditWish){wishEditor(wish);return;}
      if(button.dataset.personalWishPlan){if(wish.planId&&planById(wish.planId)){closeModal();detail=wish.planId;expanded='';api.render();}else planEditor(null,wish.id);return;}
      if(button.dataset.personalToggleWish){if(await change(p=>personalWishToggle(p,p.wishes.find(w=>w.id===wishId),allPlans(),today()),wish.done?'Отметка снята':'В победах ♡'))closeModal();return;}
      wishOpen(wish);
    }
  });}
  return {render,bind,leave};
}

export function diaryDashboardHtml(info,esc,icon){
  const {free,spent,remaining,periodTitle,date,savings,next}=info;
  return `<div class="diary-home"><div class="diary-home-heading"><h1>Главная</h1><span class="diary-bow" aria-hidden="true">🎀</span><small>${esc(date)}</small></div><article class="diary-budget" aria-label="Сводка финансов"><div class="diary-budget-top"><button type="button" data-garden-open="finance">${icon('wallet',17)} Мой бюджет ${icon('chevronRight',15)}</button><span>${esc(periodTitle)}</span></div><div class="diary-balance-row"><div><span>Свободно после планов</span><strong>${esc(free)}</strong></div><div class="diary-money-actions"><button type="button" data-expense-picker aria-label="Добавить расход">${icon('minus',19)}</button><button type="button" data-diary-income aria-label="Добавить доход">${icon('plus',19)}</button></div></div><div class="diary-budget-stats"><div><span>Потрачено за период</span><b>${esc(spent)}</b></div><div><span>Осталось в планах</span><b>${esc(remaining)}</b></div></div><button type="button" class="diary-next-payment" data-finance-screen="payments"><span aria-hidden="true">${icon('calendar',19)}</span><div><small>${next?'Ближайший платёж':'Платежи'}</small><b>${next?esc(next.title):'Нет запланированных'}</b>${next?`<small>${esc(next.date)}</small>`:''}</div><strong>${next?esc(next.amount):'—'}</strong></button><button type="button" class="diary-savings" data-finance-screen="savings"><span>${icon('piggy',18)} В копилке</span><b>${esc(savings)}</b></button></article><div class="diary-home-links"><button type="button" class="diary-module" data-garden-open="nutrition"><span aria-hidden="true">🍝</span><div><b>Питание</b><small>Меню и покупки</small></div>${icon('chevronRight',16)}</button><button type="button" class="diary-module" data-garden-open="activity"><span aria-hidden="true">🌷</span><div><b>Активность</b><small>Мои занятия</small></div>${icon('chevronRight',16)}</button></div></div>`;
}
