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
  const ideas=[
    ['🎧','Собрать плейлист'],['🌷','Купить себе цветы'],['🍓','Сделать десерт'],
    ['🎞️','Кино в одиночку'],['🫧','Вечер без планов'],['📸','Фотопрогулка'],
    ['🧋','Новое кафе'],['🎨','Рисовать под музыку'],['🪩','Танцы на кухне'],
    ['🍒','Пикник в парке'],['🎤','Караоке дома'],['💌','Отправить открытку'],
    ['📚','Зайти в книжный'],['🎀','Попробовать новый образ'],['🌇','Встретить закат'],
    ['🧁','Испечь кексы'],['🪴','Завести растение'],['🧩','Собрать пазл']
  ];
  const prompts=[['🦋','Попробовала новое'],['🌱','Начала с малого'],['🫧','Выбрала отдых'],['💬','Попросила помощи'],['🪩','Сделала по-своему'],['💐','Позаботилась о себе']];
  let ideaPage=0;
  const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  function renderPlans(){
    const items=allPlans(),active=items.filter(x=>!x.done),archive=items.filter(x=>x.done);
    const row=item=>`<button type="button" class="diary-plan-row" data-personal-plan="${esc(item.id)}"><span aria-hidden="true">${item.done?'🌷':'🎀'}</span><span><b>${esc(item.title)}</b></span>${icon('chevronRight',15)}</button>`;
    return `<div class="diary-plans-heading"><h2>Мои планы</h2>${active.length?`<button type="button" class="mini-icon" data-personal-new-plan aria-label="Добавить мой план">${icon('plus',20)}</button>`:''}</div>
      ${active.map(row).join('')||'<button type="button" class="dp-first" data-personal-new-plan>＋ Новый план</button>'}
      <button type="button" class="diary-plan-row diary-calendar-link" data-personal-calendar><span aria-hidden="true">📖</span><span><b>Ежедневник</b><small>Календарь и записи</small></span>${icon('chevronRight',15)}</button>
      ${archive.length?`<details class="dp-basket"><summary><span aria-hidden="true">🧺</span>Архив <small>${archive.length}</small>${icon('chevronRight',16)}</summary>${archive.map(row).join('')}</details>`:''}`;
  }
  function renderBingo(p){
    const hits=new Set(lines.filter(line=>line.every(i=>p.wishes[i].done)).flat());
    const empty=p.wishes.some(w=>!w.title);
    const cells=p.wishes.map((w,i)=>{
      const suggestion=ideas[i+9*ideaPage];
      const [emoji,title]=w.title?[w.emoji,w.title]:suggestion||['＋','Своё желание'];
      const action=w.title?'data-personal-wish="'+esc(w.id)+'"':'data-personal-idea="'+i+'"';
      return `<button type="button" class="diary-wish ${w.done?'done':''} ${w.title?'':'empty'} ${hits.has(i)?'dp-hit':''}" ${action} aria-label="${esc((w.title?'':'Идея · ')+title+(w.done?' · Сбылось':''))}">
        <span aria-hidden="true">${esc(emoji)}</span><span>${esc(title)}</span>${!w.title&&suggestion?'<i aria-hidden="true">+</i>':''}</button>`;
    }).join('');
    return `<div class="dp-intro"><div><h2>${hits.size?'Есть бинго!':'Бинго желаний'}</h2><p>Три сбывшихся желания в линию — бинго! По диагонали тоже считается.</p></div><img src="./assets/months/12.png" alt=""></div>
      <div class="dp-tools">${empty?`<span>${ideaPage===2?'Свои желания':'Пунктир — идеи'}</span><button type="button" data-personal-shuffle>${ideaPage===2?'Показать идеи':'Другие идеи'}</button>`:'<span>В желании есть кнопка «Сбылось»</span>'}</div>
      <div class="diary-bingo">${cells}</div>
      ${empty?`<div class="dp-tools"><button type="button" data-personal-custom>＋ Своё желание</button>${ideaPage!==2?'<button type="button" data-personal-hide-ideas>Скрыть идеи</button>':''}</div>`:''}
      <p class="dp-hint">${empty?'В клетке можно выбрать идею или вписать своё. ':''}Отметка «Сбылось» добавляет победу.</p>`;
  }
  function renderWins(p){
    return `<div class="dp-intro"><div><h2>Мои победы</h2><p>Завершённые шаги и сбывшиеся желания попадают сюда сами. Можно записать и свою маленькую радость.</p></div><img src="./assets/months/5.png" alt=""></div>
      <button class="dp-add" type="button" data-personal-new-win>${icon('plus',18)} Записать победу</button>
      <div class="dp-tools"><span>Идеи для записи</span></div>
      <div class="dp-prompts">${prompts.map(([emoji,title],i)=>`<button type="button" data-personal-prompt="${i}"><span aria-hidden="true">${emoji}</span>${title}</button>`).join('')}</div>
      ${p.wins.length?'<h3 class="dp-collection">Моя коллекция</h3>':''}
      ${p.wins.map(w=>{const plan=w.id.startsWith('plan:')?planById(w.id.slice(5)):null;return `<article class="diary-win-row"><span aria-hidden="true">${esc(w.emoji)}</span><div><b>${esc(w.title)}</b><small>${esc(w.date)}${plan&&!plan.done?' · План снова в работе':''}</small></div></article>`}).join('')}`;
  }
  function reopenPlan(p,plan){
    const wish=p.wishes.find(w=>w.planId===plan.id);
    if(wish)wish.done=false;
    plan.done=false;
    p.wins=p.wins.filter(w=>w.id!=='plan:'+plan.id);
    for(const step of plan.steps||[]){
      if(plan.previousStepDone)step.done=!!plan.previousStepDone[step.id];
      if(!step.done)p.wins=p.wins.filter(w=>w.id!=='step:'+plan.id+':'+step.id);
    }
    delete plan.previousStepDone;
  }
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
  function wishEditor(wish,idea){
    modal('Моя хотелка',[{name:'title',label:'Чего хочется',required:true,value:idea?.[1]||wish.title},{name:'emoji',label:'Значок',value:idea?.[0]||wish.emoji||'🎀'}],async values=>{
      const title=values.title.trim();if(!title)return;
      if(await change(p=>{const w=p.wishes.find(x=>x.id===wish.id);w.title=title;w.emoji=values.emoji.trim().slice(0,12)||'🎀';const plan=planById(w.planId);if(plan)plan.title=title;const win=p.wins.find(x=>x.id===(plan?`plan:${plan.id}`:`wish:${w.id}`));if(win)win.title=title;}))closeModal();
    });
  }
  function wishOpen(wish){
    if(!wish.title){wishEditor(wish);return;}
    modal(wish.title,[],null);
    const box=document.querySelector('#modalBody');
    document.querySelector('#modalSubmit').hidden=true;
    box.innerHTML=`<div class="diary-wish-actions"><button type="button" class="primary-button" data-personal-toggle-wish="${esc(wish.id)}">${wish.done?'Снять отметку':'Сбылось'}</button><button type="button" class="secondary-button" data-personal-wish-plan="${esc(wish.id)}">${wish.planId?'Открыть мой план':'Создать мой план'}</button><button type="button" class="text-button" data-personal-edit-wish="${esc(wish.id)}">Изменить хотелку</button></div>`;
  }
  function addWin(idea){modal('Моя победа',[{name:'title',label:'Что получилось',value:idea?.[1]||'',required:true},{name:'emoji',label:'Значок',value:idea?.[0]||'✨'},{name:'date',label:'Дата',type:'date',value:today(),required:true}],async values=>{
    if(!values.title.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(values.date))return;
    if(await change(p=>personalWin(p,uid(),values.title.trim(),values.date,values.emoji?.trim().slice(0,12)||'✨'),'В победах ♡'))closeModal();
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
      root.innerHTML=`<section class="diary-plan-detail"><div class="section-row"><button type="button" class="text-button" data-personal-back>‹ Мои планы</button><button type="button" class="mini-icon" data-personal-edit-plan="${esc(plan.id)}" aria-label="Изменить план">${icon('edit',18)}</button></div><h1>${esc(plan.title)}</h1><div class="diary-step-list">${(plan.steps||[]).map(s=>`<article class="diary-step"><button type="button" class="diary-step-toggle" data-personal-expand="${esc(s.id)}" aria-expanded="${expanded===s.id}"><span class="${s.done?'done':''}" aria-hidden="true">${s.done?'✓':'·'}</span><span>${esc(s.title)}</span>${icon(expanded===s.id?'arrowUp':'arrowDown',16)}</button>${expanded===s.id?`<div class="diary-step-body"><p>${esc(s.title)}</p>${s.done?'<p class="diary-step-saved">Готово ♡</p>':`<div class="diary-step-tools"><button type="button" data-personal-smaller="${esc(s.id)}">Сделать попроще</button><button type="button" data-personal-timer>${timer?'Убрать таймер':'Таймер на 5 минут'}</button></div>${timer?`<div class="diary-timer"><strong data-personal-clock>${clock()}</strong><button type="button" data-personal-pause aria-label="${timerRunning?'Пауза':'Продолжить'}">${icon(timerRunning?'minus':'plus',18)}</button></div>`:''}<button type="button" class="diary-step-done" data-personal-done="${esc(s.id)}">${icon('check',18)} Шаг готов</button>`}</div>`:''}</article>`).join('')}</div>${!plan.steps?.length?'<button type="button" class="secondary-button" data-personal-add-steps>Добавить маленький шаг</button>':''}${plan.done?'<button type="button" class="dp-first" data-personal-reopen>Вернуть в планы</button>':'<button type="button" class="text-button" data-personal-plan-finished>Отметить план выполненным</button>'}</section>`;
      return;
    }
    const tabs=[['plans','Планы'],['bingo','Бинго'],['wins','Победы']];
    const body=tab==='plans'?renderPlans():tab==='bingo'?renderBingo(p):renderWins(p);
    root.innerHTML=`<header class="diary-personal-heading"><h1>Моё</h1><button type="button" class="dp-directory" data-board="sections">Все разделы</button></header><div class="diary-personal-layout"><nav class="diary-tabs" aria-label="Мои коллекции">${tabs.map(([id,label])=>`<button type="button" data-personal-tab="${id}" ${tab===id?'aria-current="page"':''}>${label}</button>`).join('')}</nav><div class="diary-personal-content">${body}</div></div>`;
  }
  function bind(){document.addEventListener('click',async event=>{
    const button=event.target.closest('button');if(!button||!api.active())return;
    if(button.hasAttribute('data-personal-shuffle')){ideaPage=ideaPage===0?1:0;api.render();return;}
    if(button.hasAttribute('data-personal-hide-ideas')){ideaPage=2;api.render();return;}
    if(button.hasAttribute('data-personal-custom')){const w=read().wishes.find(x=>!x.title);if(w)wishEditor(w);return;}
    if(button.dataset.personalIdea!=null){
      const index=Number(button.dataset.personalIdea),wish=read().wishes[index];
      if(wish&&!wish.title)wishEditor(wish,ideas[index+9*ideaPage]);return;
    }
    if(button.dataset.personalPrompt!=null){addWin(prompts[Number(button.dataset.personalPrompt)]);return;}
    if(button.hasAttribute('data-personal-new-plan')){planEditor();return;}
    if(button.hasAttribute('data-personal-new-win')){addWin();return;}
    if(button.hasAttribute('data-personal-calendar')){leave();api.calendar();return;}
    if(button.hasAttribute('data-personal-back')){leave();detail='';expanded='';api.render();return;}
    if(button.dataset.personalTab){leave();tab=button.dataset.personalTab;detail='';api.render();return;}
    if(button.dataset.personalPlan){leave();detail=button.dataset.personalPlan;expanded='';api.render();return;}
    if(button.dataset.personalExpand){leave();expanded=expanded===button.dataset.personalExpand?'':button.dataset.personalExpand;api.render();return;}
    const plan=planById(detail);
    if(button.hasAttribute('data-personal-reopen')&&plan?.done){
      if(await change(p=>reopenPlan(p,plan))){leave();detail='';tab='plans';api.render();}return;
    }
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
