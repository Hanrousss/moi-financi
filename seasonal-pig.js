const SEASONAL_PIG_CRACKS=[
  'M54 43l-6 10 5 5-7 11 3 12m-1-28-8 4-5 8',
  'M47 24l-4 9 5 8-7 9m2-17-10 4-6-3',
  'M82 42l-12 9 3 9-9 5 4 15m5-20 9 4',
  'M53 58l12-5 5-9 9-4m-33 29-8 1-7 12m37-2-3 9'
];
const SEASONAL_PIG_TAPS=5,SEASONAL_PIG_RECOVER_MS=7000;
const SEASONAL_PIG_SHEET='./assets/months/seasonal-pigs.webp';
const SEASONAL_PIG_CROPS=[[46,14,353,363],[401,66,701,362],[753,67,1062,364],[47,399,352,695],[398,400,706,696],[751,401,1062,696],[43,734,354,1033],[397,734,706,1033],[753,735,1063,1033],[40,1078,356,1384],[393,1076,721,1408],[747,1076,1063,1386]];
const SEASONAL_PIG_FRAGMENTS=[
  ['0,0 51,0 45,35 53,48 26,61 0,48',-43,-20,-62],
  ['51,0 100,0 100,48 67,39 53,48 45,35',36,-39,61],
  ['0,48 26,61 53,48 40,75 37,100 0,100',-40,25,-105],
  ['53,48 67,39 100,48 100,100 70,100 63,73',40,24,106],
  ['53,48 63,73 70,100 37,100 40,75',5,46,54]
];
export function seasonalPigHtml(month,{tutorial=false}={}){
  const i=Math.max(0,Math.min(11,Math.floor(Number(month)||1)-1));
  const [x,y,right,bottom]=SEASONAL_PIG_CROPS[i], pad=4,w=right-x+2*pad,h=bottom-y+2*pad;
  const prefix=tutorial?'tutorialPig':'seasonalPig';
  const cropId=prefix+'Crop'+i, picId=prefix+'Image'+i;
  const fragments=SEASONAL_PIG_FRAGMENTS.map(([points],j)=>'<clipPath id="'+prefix+'Shard'+i+'-'+j+'"><polygon points="'+points+'"/></clipPath>').join('');
  const pieces=SEASONAL_PIG_FRAGMENTS.map(([,dx,dy,rot],j)=>'<g class="seasonal-pig-shard" style="--dx:'+dx+'px;--dy:'+dy+'px;--rot:'+rot+'deg"><g clip-path="url(#'+prefix+'Shard'+i+'-'+j+')"><use href="#'+picId+'"/></g></g>').join('');
  const crackMask=prefix+'CrackMask'+i;
  const cracks=SEASONAL_PIG_CRACKS.map((d,j)=>'<g class="seasonal-pig-crack" data-crack="'+(j+1)+'"><path d="'+d+'" stroke="#ffcad9" stroke-width="2.4" transform="translate(.35 .55)"/><path d="'+d+'" stroke="#8f3755" stroke-width="1.25"/></g>').join('');
  const coins=[[-43,-34,-75],[35,-43,80],[4,-42,54],[-34,28,-95],[32,29,100],[7,40,-45]].map(([dx,dy,rot],j)=>'<g class="seasonal-pig-coin" style="--dx:'+dx+'px;--dy:'+dy+'px;--rot:'+rot+'deg;--delay:'+j*12+'ms"><circle cx="50" cy="50" r="6" fill="url(#'+prefix+'Gold'+i+')" stroke="#edb75f" stroke-width=".6"/><circle cx="50" cy="50" r="4.3" fill="none" stroke="#fff1b1" stroke-width=".55"/><path d="M50 47v6m-2.5-3h5" stroke="#c48b37" stroke-width=".8" stroke-linecap="round"/></g>').join('');
  return '<button type="button" class="seasonal-pig" id="'+(tutorial?'tutorialPigBtn':'seasonalPigBtn')+'" aria-label="Разбить копилочку и пересчитать бюджет"><svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="'+cropId+'" clipPathUnits="userSpaceOnUse"><rect x="'+(x-pad)+'" y="'+(y-pad)+'" width="'+w+'" height="'+h+'"/></clipPath><g id="'+picId+'"><svg x="0" y="0" width="100" height="100" viewBox="'+(x-pad)+' '+(y-pad)+' '+w+' '+h+'" overflow="hidden"><image href="'+SEASONAL_PIG_SHEET+'" width="1086" height="1448" clip-path="url(#'+cropId+')"/></svg></g>'+fragments+'<mask id="'+crackMask+'" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" style="mask-type:alpha"><use href="#'+picId+'"/></mask><radialGradient id="'+prefix+'Gold'+i+'" cx="30%" cy="20%" r="80%"><stop stop-color="#fffad0"/><stop offset=".55" stop-color="#f8cb6a"/><stop offset="1" stop-color="#ba8133"/></radialGradient></defs><g class="seasonal-pig-whole"><use href="#'+picId+'"/><g mask="url(#'+crackMask+')" fill="none" stroke-linecap="round" stroke-linejoin="round">'+cracks+'</g></g><g class="seasonal-pig-burst">'+pieces+coins+'</g></svg></button>';
}

const seasonalPigBindings=new WeakMap();
function seasonalPigSfx(win,stage=SEASONAL_PIG_TAPS){
  try{
    const Ctx=win.AudioContext||win.webkitAudioContext;if(!Ctx)return;
    const c=new Ctx(),t=c.currentTime;c.resume?.().catch(()=>{});
    const master=c.createGain();master.gain.value=.18;master.connect(c.destination);
    const tone=(when,f,d)=>{
      const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.setValueAtTime(f,when);o.frequency.exponentialRampToValueAtTime(f*.64,when+d);g.gain.setValueAtTime(.32,when);g.gain.exponentialRampToValueAtTime(.001,when+d);o.connect(g);g.connect(master);o.start(when);o.stop(when+d);
    };
    tone(t+.015,380-stage*30,.085);
    if(stage<SEASONAL_PIG_TAPS){if(stage>1)tone(t+.045,670+stage*70,.05);win.setTimeout(()=>{c.close().catch(()=>{})},260);return;}
    const burst=t+.6,len=Math.floor(c.sampleRate*.13),buf=c.createBuffer(1,len,c.sampleRate),samples=buf.getChannelData(0);
    for(let i=0;i<len;i++)samples[i]=(Math.random()*2-1)*Math.pow(1-i/len,3);
    const n=c.createBufferSource(),bp=c.createBiquadFilter(),ng=c.createGain();n.buffer=buf;bp.type='bandpass';bp.frequency.value=1850;bp.Q.value=1.5;ng.gain.value=.45;n.connect(bp);bp.connect(ng);ng.connect(master);n.start(burst);
    [970,1460,1840].forEach((f,i)=>tone(burst+.045+i*.055,f,.13));
    win.setTimeout(()=>{c.close().catch(()=>{})},1600);
  }catch{} // sound is optional; cannot block reset UI
}
export function bindSeasonalPig(button,onOpen,{soundEnabled=false}={}){
  if(!button||typeof onOpen!=='function')return ()=>{};
  seasonalPigBindings.get(button)?.();
  const win=button.ownerDocument?.defaultView||globalThis;
  let timer=0,running=false,disposed=false,stage=0,lastTap=0;
  const clearTimer=()=>{win.clearTimeout(timer);timer=0;};
  const reset=()=>{
    clearTimer();stage=0;lastTap=0;
    button.classList.remove('seasonal-pig-breaking','seasonal-pig-hit');
    button.removeAttribute('data-pig-stage');button.removeAttribute('aria-busy');
    button.setAttribute('aria-label','Разбить копилочку и пересчитать бюджет');
  };
  const finish=()=>{
    if(!running||disposed)return;
    running=false;reset();
    if(button.isConnected!==false)onOpen();
  };
  const click=()=>{
    if(disposed||running)return;
    if(stage&&Date.now()-lastTap>=SEASONAL_PIG_RECOVER_MS)reset();
    clearTimer();lastTap=Date.now();stage++;
    button.setAttribute('data-pig-stage',String(stage));
    if(soundEnabled)seasonalPigSfx(win,stage);
    if(stage===SEASONAL_PIG_TAPS){
      running=true;button.classList.remove('seasonal-pig-hit');
      button.setAttribute('aria-busy','true');
      if(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches){finish();return;}
      button.classList.add('seasonal-pig-breaking');timer=win.setTimeout(finish,1150);return;
    }
    button.setAttribute('aria-label','Копилочка треснула. Нажми ещё '+(SEASONAL_PIG_TAPS-stage));
    button.classList.remove('seasonal-pig-hit');
    void button.offsetWidth;
    button.classList.add('seasonal-pig-hit');
    timer=win.setTimeout(reset,SEASONAL_PIG_RECOVER_MS);
  };
  button.addEventListener('click',click);
  const destroy=()=>{
    if(disposed)return;disposed=true;running=false;reset();button.removeEventListener('click',click);
    if(seasonalPigBindings.get(button)===destroy)seasonalPigBindings.delete(button);
  };
  seasonalPigBindings.set(button,destroy);return destroy;
}

const PIG_TUTORIAL_QUESTION='Не следил за финансами и запутался в расчётах?';
const PIG_TUTORIAL_SOLUTION='Разбей копилочку, чтобы пересчитать бюджет без сброса месяца.';
export function openSeasonalPigTutorial(dialog,month){
  if(!dialog||dialog.open)return;
  const win=dialog.ownerDocument.defaultView;
  let timers=[],disposePig=()=>{},step=0,finished=false;
  const clear=()=>{timers.forEach(id=>win.clearTimeout(id));timers=[];disposePig();disposePig=()=>{};};
  const later=(fn,ms)=>timers.push(win.setTimeout(fn,ms));
  const close=()=>{clear();dialog.close();};
  const button=(act,copy,cls='')=>'<button type="button" class="'+cls+'" data-pig-tutorial="'+act+'">'+copy+'</button>';
  const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function render(){
    clear();finished=false;
    const story=step===0
      ? '<div class="pig-tutorial-receipt" aria-hidden="true"><div class="pig-tutorial-receipt-head">Бюджет месяца</div><div class="pig-tutorial-row"><span>По плану</span><strong>600 BYN</strong></div><div class="pig-tutorial-row"><span>Деньги сейчас</span><strong>200 BYN</strong></div><div class="pig-tutorial-confused">?</div></div>'
      : '<div class="pig-tutorial-demo"><div class="pig-tutorial-demo-pig">'+seasonalPigHtml(month,{tutorial:true})+'<span class="pig-tutorial-pulse" aria-hidden="true"></span></div><div class="pig-tutorial-result" hidden><b>План Б</b><div class="pig-tutorial-row"><span>Деньги сейчас</span><strong>200 BYN</strong></div><div class="pig-tutorial-row"><span>Обязательные платежи</span><strong>60 BYN</strong></div><div class="pig-tutorial-row pig-tutorial-free"><span>Свободно</span><strong>140 BYN</strong></div><small>История расходов сохранена</small></div></div>';
    dialog.innerHTML='<header class="pig-tutorial-header"><small>Знакомство с Делишками · '+(step+1)+'/2</small><button type="button" data-pig-tutorial="close" aria-label="Закрыть туториал">×</button></header><div class="pig-tutorial-progress" aria-hidden="true"><i></i><i class="'+(step===1?'on':'')+'"></i></div><h2 id="pigTutorialTitle">'+(step===0?PIG_TUTORIAL_QUESTION:PIG_TUTORIAL_SOLUTION)+'</h2>'+story+'<small class="pig-tutorial-caption">Пример · твои данные не меняются</small><footer>'+ (step===0?button('next','Дальше','pig-tutorial-primary'):button('back','Назад')+button('replay','Повторить')+button('close','Готово','pig-tutorial-primary'))+'</footer>';
    if(step===1){
      const demo=dialog.querySelector('#tutorialPigBtn'),pulse=dialog.querySelector('.pig-tutorial-pulse');
      const complete=()=>{if(finished)return;finished=true;timers.forEach(id=>win.clearTimeout(id));timers=[];dialog.querySelector('.pig-tutorial-demo-pig').hidden=true;dialog.querySelector('.pig-tutorial-result').hidden=false;};
      disposePig=bindSeasonalPig(demo,complete);
      function strike(){if(finished||!dialog.open)return;demo.click();pulse.classList.remove('on');void pulse.offsetWidth;pulse.classList.add('on');}
      if(reduced){for(let i=0;i<5;i++)strike();}
      else for(let i=0;i<5;i++)later(strike,650+i*450);
    }
    dialog.querySelector('[data-pig-tutorial="close"]')?.focus({preventScroll:true});
  }
  const action=e=>{
    const act=e.target.closest('[data-pig-tutorial]')?.dataset.pigTutorial;
    if(act==='close')close();else if(act==='next'){step=1;render();}else if(act==='back'){step=0;render();}else if(act==='replay')render();
  };
  const cleanClose=()=>{clear();dialog.removeEventListener('click',action);dialog.removeEventListener('close',cleanClose);};
  dialog.addEventListener('click',action);dialog.addEventListener('close',cleanClose);
  dialog.showModal();render();
}
