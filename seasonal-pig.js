const SEASONAL_PIG_SHEET='./assets/months/seasonal-pigs.webp';
const SEASONAL_PIG_CROPS=[[46,14,353,363],[401,66,701,362],[753,67,1062,364],[47,399,352,695],[398,400,706,696],[751,401,1062,696],[43,734,354,1033],[397,734,706,1033],[753,735,1063,1033],[40,1078,356,1384],[393,1076,721,1408],[747,1076,1063,1386]];
const SEASONAL_PIG_FRAGMENTS=[
  ['0,0 51,0 45,35 53,48 26,61 0,48',-43,-20,-62],
  ['51,0 100,0 100,48 67,39 53,48 45,35',36,-39,61],
  ['0,48 26,61 53,48 40,75 37,100 0,100',-40,25,-105],
  ['53,48 67,39 100,48 100,100 70,100 63,73',40,24,106],
  ['53,48 63,73 70,100 37,100 40,75',5,46,54]
];
export function seasonalPigHtml(month){
  const i=Math.max(0,Math.min(11,Math.floor(Number(month)||1)-1));
  const [x,y,right,bottom]=SEASONAL_PIG_CROPS[i], pad=4,w=right-x+2*pad,h=bottom-y+2*pad;
  const cropId='seasonalPigCrop'+i, picId='seasonalPigImage'+i;
  const fragments=SEASONAL_PIG_FRAGMENTS.map(([points],j)=>'<clipPath id="seasonalPigShard'+i+'-'+j+'"><polygon points="'+points+'"/></clipPath>').join('');
  const pieces=SEASONAL_PIG_FRAGMENTS.map(([,dx,dy,rot],j)=>'<g class="seasonal-pig-shard" style="--dx:'+dx+'px;--dy:'+dy+'px;--rot:'+rot+'deg"><g clip-path="url(#seasonalPigShard'+i+'-'+j+')"><use href="#'+picId+'"/></g></g>').join('');
  const coins=[[-43,-34,-75],[35,-43,80],[4,-42,54],[-34,28,-95],[32,29,100],[7,40,-45]].map(([dx,dy,rot],j)=>'<g class="seasonal-pig-coin" style="--dx:'+dx+'px;--dy:'+dy+'px;--rot:'+rot+'deg;--delay:'+j*12+'ms"><circle cx="50" cy="50" r="6" fill="url(#seasonalPigGold'+i+')" stroke="#edb75f" stroke-width=".6"/><circle cx="50" cy="50" r="4.3" fill="none" stroke="#fff1b1" stroke-width=".55"/><path d="M50 47v6m-2.5-3h5" stroke="#c48b37" stroke-width=".8" stroke-linecap="round"/></g>').join('');
  return '<button type="button" class="seasonal-pig" id="seasonalPigBtn" aria-label="Пересчитать бюджет"><svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="'+cropId+'" clipPathUnits="userSpaceOnUse"><rect x="'+(x-pad)+'" y="'+(y-pad)+'" width="'+w+'" height="'+h+'"/></clipPath><g id="'+picId+'"><svg x="0" y="0" width="100" height="100" viewBox="'+(x-pad)+' '+(y-pad)+' '+w+' '+h+'" overflow="hidden"><image href="'+SEASONAL_PIG_SHEET+'" width="1086" height="1448" clip-path="url(#'+cropId+')"/></svg></g>'+fragments+'<radialGradient id="seasonalPigGold'+i+'" cx="30%" cy="20%" r="80%"><stop stop-color="#fffad0"/><stop offset=".55" stop-color="#f8cb6a"/><stop offset="1" stop-color="#ba8133"/></radialGradient></defs><g class="seasonal-pig-whole"><use href="#'+picId+'"/></g><g class="seasonal-pig-burst">'+pieces+coins+'</g></svg></button>';
}

const seasonalPigBindings=new WeakMap();
function seasonalPigSfx(win){
  try{
    const Ctx=win.AudioContext||win.webkitAudioContext;if(!Ctx)return;
    const c=new Ctx(),t=c.currentTime;c.resume?.().catch(()=>{});
    const master=c.createGain();master.gain.value=.18;master.connect(c.destination);
    const tone=(when,f,d)=>{
      const o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.setValueAtTime(f,when);o.frequency.exponentialRampToValueAtTime(f*.64,when+d);g.gain.setValueAtTime(.32,when);g.gain.exponentialRampToValueAtTime(.001,when+d);o.connect(g);g.connect(master);o.start(when);o.stop(when+d);
    };
    tone(t+.015,310,.06);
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
  let timer=0,running=false,disposed=false;
  const finish=()=>{
    if(!running||disposed)return;
    running=false;timer=0;button.classList.remove('seasonal-pig-breaking');button.removeAttribute('aria-busy');
    if(button.isConnected!==false)onOpen();
  };
  const click=()=>{
    if(disposed||running)return;
    running=true;
    if(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches){finish();return;}
    button.setAttribute('aria-busy','true');button.classList.add('seasonal-pig-breaking');
    if(soundEnabled)seasonalPigSfx(win);
    timer=win.setTimeout(finish,1150);
  };
  button.addEventListener('click',click);
  const destroy=()=>{
    if(disposed)return;disposed=true;running=false;win.clearTimeout(timer);button.removeEventListener('click',click);
    button.classList.remove('seasonal-pig-breaking');button.removeAttribute('aria-busy');
    if(seasonalPigBindings.get(button)===destroy)seasonalPigBindings.delete(button);
  };
  seasonalPigBindings.set(button,destroy);return destroy;
}
