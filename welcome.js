import { mountFirstPlan } from './first-plan.js';
import { envelopeFilmDefs, envelopeFilmArt, paintEnvelopeBeat } from './envelope-film.js';
import { periodKeyForDate, toISODate } from './model.js';

// Preview and save use the same instalments. Only the next 12 months are planned.
// For a bank schedule both figures come from the user, including any interest.
export function welcomePayments(d,months){
  const total=d.debtKind?Number(d.debtTotal)||0:0;
  const room=Math.max(0,Math.min(...months.map(m=>m.delta)));
  const suggested=d.debtKind==='Долг'?Math.min(Math.ceil(total/12),Math.floor(room/2)):0;
  const amount=d.instalment?Number(d.instalment):suggested;
  let left=total;
  const payments=months.map(()=>{
    const value=Math.min(left,amount);
    left-=value;
    return value;
  });
  return {total,suggested,payments,left};
}

// Calculator and the silent dog reaction advance automatically; reading scenes wait for the user.
const WELCOME_AUTO_SCENES=new Set([6,10]);
const WELCOME_SCENES=[
 ['Ого, зарплата!','«Я весь месяц пахал. Надо себя наградить!»',3000,'Купить суши'],
 ['Суши на завтрак','«А что? Живём один раз!»',3000,'Купить новый айфон'],
 ['Новый айфон','«А как ещё красиво сфоткать суши?»',3000,'Купить шубу для пса'],
 ['И шуба для пса','«Он тоже работал. Грел мне ноги!»',3000,'Заглянуть в кошелёк'],
 ['Через два дня…','«Дружище, одолжишь до зарплаты?»',4000,'Собрать свой план'],
 ['Метод конвертов','У нас 150 монеток. Разложим их по конвертам для обязательных расходов. У меня это жильё, еда и уход за псом.',2000,'Посчитать расходы'],
 ['Считаем расходы','Считаем, сколько положить в каждый конверт на месяц.',3000,'Разложить монетки'],
 ['План готов!','В конвертах 149 монеток. Ещё одна осталась свободной.',3000,'Кто там?'],
 ['«А это мне?»','Кое-кто узнал свой конверт.',2000,'Купить вкусняшку'],
 ['Вкусняшка за 5','Было 50 монеток на пса. Осталось 45.',3000,'Угостить пса'],
 ['Хрум!','',1000,'Пёс просит ещё'],
 ['«А можно ещё?»','Дружок, давай не будем тратить весь конверт на вкусняшки. Тебе скоро на прививку, да и корм заканчивается. Если потом останутся монетки, купим ещё!',4000,'Открыть «Делишки»'],
 ['Теперь в телефон','В «Делишках» конверты станут карточками.',2000,'Перенести конверты'],
 ['План — ориентир','Можно потратить больше. «Делишки» покажут разницу.',3000,'Отложить монетку'],
 ['Свободный остаток','Монетку можно потратить или отложить. Пусть летит в Копилочку!',4000,'Заглянуть в будущее'],
 ['Сколько накопится?','В Копилочке видно, сколько монеток получится отложить за месяц или за год. Это ориентир. Меняешь план или записываешь траты — прогноз обновляется сам.',3000,'К моим расходам']
];
const WELCOME_STARTS=WELCOME_SCENES.map((_,i)=>WELCOME_SCENES.slice(0,i).reduce((t,line)=>t+line[2],0));
const WELCOME_TOTAL=WELCOME_STARTS.at(-1)+WELCOME_SCENES.at(-1)[2];
const WELCOME_BEATS=16;

// Keep the film, its artwork and the temporary form isolated from the app's input handlers.
export function mountWelcome({finish,readOnly=false,onTour,onBirthday,demoStep=null,demoSample=false}){
const host=document.createElement('div'),app=document.getElementById('app');
host.id='welcome';
host.style.cssText='position:fixed;inset:0;z-index:99999;overflow:auto;overscroll-behavior:contain;background:#19131f;color-scheme:light';
const shadow=host.attachShadow({mode:'open'});
const browserTheme=document.querySelector('meta[name="theme-color"]');
const originalTheme=browserTheme?.getAttribute('content');
const fullBleed=matchMedia('(max-width:640px)');
let currentPalette=null;
function previewEdges(top='#19131f',bottom=top,dark=false){
 if(window.parent!==window)window.parent.postMessage({type:'delishki-phone-edges',top,bottom,dark},location.protocol==='file:'?'*':location.origin);
}
function refreshBackdrop(){
 if(!currentPalette||!fullBleed.matches){
   host.removeAttribute('data-welcome-backdrop');
   previewEdges();
   if(browserTheme&&originalTheme!=null)browserTheme.setAttribute('content',originalTheme);
   return;
 }
 const [view,stop,endVar]=currentPalette, colors=getComputedStyle(view);
 const top=colors.getPropertyValue('--paper').trim(),bottom=colors.getPropertyValue(endVar).trim();
 if(!top||!bottom)return;
 previewEdges(top,bottom,true);
 host.style.setProperty('--welcome-bg','linear-gradient(180deg,'+top+','+bottom+' '+stop+'%)');
 host.setAttribute('data-welcome-backdrop','');
 browserTheme?.setAttribute('content',top);
}
function showBackdrop(view,stop,endVar){currentPalette=[view,stop,endVar];refreshBackdrop();}
function clearBackdrop(){currentPalette=null;refreshBackdrop();}
shadow.innerHTML=String.raw`<div id="deli-hello" lang="ru">
<style>
#deli-hello{padding:10px 0;--ink:#27162e;--cream:#fffbee}
#deli-hello *{box-sizing:border-box}
#deli-hello .dh-phone{container-type:inline-size;position:relative;width:min(100%,372px);margin:auto;border-radius:34px;overflow:hidden;font:500 16px/1.35 ui-rounded,"SF Pro Rounded",-apple-system,system-ui,sans-serif;letter-spacing:-.025em;color:var(--ink);box-shadow:0 6px 20px #260b3420;isolation:isolate;touch-action:pan-y}
#deli-hello [hidden]{display:none!important}
#deli-hello button{appearance:none;display:flex;align-items:center;justify-content:center;gap:7px;letter-spacing:inherit;font:inherit;color:inherit;border:0;background:none;padding:0;min-height:44px;touch-action:manipulation;transition:transform .18s,background .25s}
#deli-hello button:active{transform:scale(.965)}
#deli-hello svg{display:block;flex:none}
#deli-hello .dh-story{--paper:#ffb8d5;--base:#ffdfec;position:relative;display:flex;flex-direction:column;min-height:182cqw;background:linear-gradient(180deg,var(--paper),var(--base) 64%);padding:19px 0 23px}
#deli-hello .dh-story[data-part="1"]{--paper:#a2e3cd;--base:#d5f8e6}
#deli-hello .dh-story[data-part="2"]{--paper:#ffbd8f;--base:#ffe5c1}
#deli-hello .dh-story[data-part="3"]{--paper:#bdabff;--base:#e6deff}
#deli-hello .dh-bars{display:flex;gap:5px;margin:0 22px 4px;position:relative;z-index:2}
#deli-hello .dh-bars i{height:4px;flex:1;background:#31112d25;border-radius:6px}
#deli-hello .dh-bars .on{background:var(--ink)}
#deli-hello .dh-top{display:flex;align-items:center;position:relative;z-index:2;padding:1px 22px}
#deli-hello .dh-logo{font-size:23px;font-weight:950;letter-spacing:-1.35px;line-height:1;margin-right:auto}
#deli-hello .dh-skip{font-size:14px;font-weight:650}
#deli-hello .dh-sound{width:44px;margin-right:5px}
#deli-hello .dh-hero{position:relative;isolation:isolate}
#deli-hello .dh-hero:before,#deli-hello .dh-hero:after{content:"";position:absolute;inset:-15% 0 -6%;z-index:-1;opacity:var(--rays,1);background:repeating-conic-gradient(from -8deg at 50% 54%,#fff8df88 0 8deg,transparent 8deg 20deg);mask-image:radial-gradient(ellipse,#000 6%,transparent 81%);-webkit-mask-image:radial-gradient(ellipse,#000 6%,transparent 81%)}
#deli-hello .dh-hero:after{inset:0;background:radial-gradient(#9b356633 1px,transparent 1.2px) 0 0/5px 5px;mask-image:radial-gradient(ellipse,#000 30%,transparent 72%);-webkit-mask-image:radial-gradient(ellipse,#000 30%,transparent 72%)}
#deli-hello .dh-art{width:100%;height:auto;overflow:visible;stroke:var(--ink);stroke-linecap:round;stroke-linejoin:round;stroke-width:3.3;fill:none}
#deli-hello .dh-copy{position:relative;text-align:center;padding:1.6cqw 16px 5cqw;flex:1;display:flex;align-items:center;flex-direction:column;justify-content:center}
#deli-hello h2.dh-title{font:950 11.6cqw/.98 ui-rounded,"SF Pro Rounded",-apple-system,system-ui,sans-serif;letter-spacing:-.06em;margin:0;color:var(--ink);text-wrap:balance}
#deli-hello .dh-copy p{color:#40293e;font-size:clamp(15px,4.45cqw,17px);line-height:1.36;letter-spacing:-.018em;max-width:84cqw;margin:15px auto 0;text-wrap:pretty}
#deli-hello .dh-copy b{font-weight:800;white-space:nowrap;color:var(--ink)}
#deli-hello .dh-foot{display:flex;gap:11px;padding:0 21px;margin-top:8px}
#deli-hello .dh-next,#deli-hello .dh-back{font-weight:750;border-radius:30px;min-height:55px;gap:11px}
#deli-hello .dh-next{background:var(--ink);color:var(--cream);font-size:clamp(15px,4.55cqw,18px);flex:1}
#deli-hello .dh-back{width:55px;border:1.8px solid var(--ink)}
#deli-hello .dh-next:hover{background:#412245}
#deli-hello .dh-rise{animation:dpintro .48s cubic-bezier(.16,.95,.35,1.22) both;transform-origin:50% 70%}
#deli-hello .dh-read{animation:dpwords .32s ease-out both}
#deli-hello .dh-float,#deli-hello .dh-wave,#deli-hello .dh-money,#deli-hello .dh-blink,#deli-hello .dh-shine,#deli-hello .dh-slide{transform-box:fill-box;transform-origin:center}
#deli-hello .dh-float{animation:dphop 2.8s ease-in-out infinite}
#deli-hello .dh-wave{transform-origin:38% 92%;animation:dpwave 3.2s ease-in-out infinite}
#deli-hello .dh-money{animation:dpmoney 3s ease-in-out infinite alternate}
#deli-hello .dh-blink{animation:dpblink 4.1s linear infinite}
#deli-hello .dh-shine{animation:dptwinkle 2s ease-in-out infinite alternate}
#deli-hello .dh-slide{animation:dpdrop .78s ease-out both}
#deli-hello .dh-delay{animation-delay:-1.3s}
#deli-hello .dh-stop *{animation:none!important;transition:none!important}
@keyframes dpintro{from{transform:translateY(17px) scale(.95)}to{transform:none;opacity:1}}
@keyframes dpwords{from{transform:translateY(7px)}to{transform:none;opacity:1}}
@keyframes dphop{0%,100%{transform:translateY(2px) rotate(1deg)}50%{transform:translateY(-6px) rotate(-1deg)}}
@keyframes dpwave{0%,35%,100%{transform:rotate(0)}9%,26%{transform:rotate(14deg)}18%{transform:rotate(-9deg)}}
@keyframes dpmoney{to{transform:translateY(-9px) rotate(13deg)}}
@keyframes dpblink{0%,45%,49%,100%{transform:scaleY(1)}47%{transform:scaleY(.04)}}
@keyframes dptwinkle{to{transform:scale(.52) rotate(19deg);opacity:.55}}
@keyframes dpdrop{from{transform:translateY(-40px) rotate(-11deg)}to{transform:none;opacity:1}}
@media(prefers-reduced-motion:reduce){#deli-hello *{animation:none!important;transition:none!important}}
</style>
<style>
#deli-hello .dh-cost:has(.dh-why){grid-template-columns:1fr 32%}
#deli-hello .dh-cost .dh-why,#deli-hello .dh-pair .dh-why{width:100%;min-width:0;justify-content:flex-start;gap:8px;text-align:left;line-height:1.1}
#deli-hello .dh-why small{display:flex;align-items:center;justify-content:center;width:16px;height:16px;border:1.4px solid #40264390;color:#543251;border-radius:50%;font-weight:770;font-size:11px;flex-shrink:0}
#deli-hello .dh-info-layer{position:absolute;inset:0;background:#22143477;z-index:7;display:flex;flex-direction:column;justify-content:center;padding:0 12px}
#deli-hello .dh-info{position:relative;background:#fffbf5;border-radius:29px;padding:20px;box-shadow:0 12px 40px #2c09363b;overflow-wrap:anywhere;animation:dhintro .26s ease-out}
#deli-hello .dh-info .dh-head{display:flex;align-items:center;gap:11px}
#deli-hello .dh-info .dh-head svg{width:42px;height:42px;transform:rotate(-8deg)}
#deli-hello .dh-head h3{margin:0;color:var(--ink);font:900 23px/1.05 ui-rounded,system-ui,sans-serif;letter-spacing:-.04em}
#deli-hello .dh-head button{margin-left:auto;min-width:44px;font-weight:500;font-size:26px;margin-right:0}
#deli-hello .dh-info p{font-size:15px;line-height:1.32;margin:10px 0 0;color:#472942}
#deli-hello .dh-info .dh-qn{font-weight:800;font-size:18px;line-height:1.16;margin-top:16px;color:var(--ink)}
#deli-hello .dh-info label{font-size:14px;font-weight:700}
#deli-hello .dh-amount{display:flex;align-items:center;gap:10px;margin-top:7px}
#deli-hello .dh-amount input{appearance:none;min-width:0;flex:1;background:#fff;color:var(--ink);border:1.5px solid #54385270;padding:0 13px;border-radius:16px;height:50px;font:700 19px ui-rounded,system-ui,sans-serif}
#deli-hello .dh-info .dh-amount button{min-height:50px;font-size:16px;padding:0 21px;background:var(--ink);color:#fff7fc;border-radius:25px;font-weight:700}
#deli-hello .dh-info [role=alert]{margin-top:5px;font-size:13px}
#deli-hello .dh-info a{color:inherit;text-underline-offset:2px}
</style>
<div class="dh-phone" aria-label="Знакомство с Делишками">
<div class="dh-info-layer" hidden><section class="dh-info" role="dialog" aria-modal="true" aria-labelledby="dh-topic"></section></div>
<style>
#deli-hello .dh-film{--paper:#ffd24f;--film2:#ffe99b;display:flex;flex-direction:column;position:relative;min-height:max(630px,183cqw);padding:17px 0 22px;background:var(--film2);isolation:isolate}
#deli-hello .dh-film[data-scene="1"]{--paper:#ffad7d;--film2:#ffe0ae}
#deli-hello .dh-film[data-scene="2"]{--paper:#81d9ef;--film2:#cdf8f0}
#deli-hello .dh-film[data-scene="3"]{--paper:#f795bd;--film2:#ffdaec}
#deli-hello .dh-film[data-scene="4"]{--paper:#a594e5;--film2:#e1dbff}
#deli-hello .dh-film[data-envelopes]{--paper:#acddff;--film2:#e0f3ff}
#deli-hello .dh-film .dh-ledger-title{display:none}
#deli-hello .dh-film[data-envelopes][data-intro] .dh-ledger-title{display:block}
#deli-hello .dh-film[data-envelopes][data-intro] [data-take].dh-current{display:none}
#deli-hello .dh-film[data-envelopes="desk"] .dh-film-art{width:93%}
#deli-hello .dh-film[data-scene="6"] .dh-transport{flex-direction:row}
#deli-hello .dh-film[data-scene="6"] .dh-audio{order:-1}
#deli-hello .dh-captioning p:empty{display:none}
#deli-hello .dh-film[data-intro] .dh-captioning h2{font-size:8.5cqw;line-height:1.04;white-space:pre-line}
#deli-hello .dh-film[data-envelopes="desk"] [data-take="5"] [data-move^="paper"]>g{animation:dh-hover-paper 2.8s 2s ease-in-out infinite}
@keyframes dh-hover-paper{50%{transform:translateY(-5px)}}
#deli-hello .dh-film[data-envelopes="snack"]{--paper:#ffabb7;--film2:#ffead7}
#deli-hello .dh-film[data-envelopes="phone"]{--paper:#8ce2cc}
#deli-hello .dh-film[data-envelopes] .dh-film-art>ellipse,#deli-hello .dh-film[data-envelopes] .dh-film-art>.dh-shine{display:none}
#deli-hello .dh-film[data-envelopes] [data-take].dh-current{animation:none}
#deli-hello .dh-film[data-envelopes] .dh-captioning h2{font-size:8.6cqw}
#deli-hello .dh-tilt{transform-origin:186px 161px;animation:dhtilt 2.4s ease-in-out infinite}
#deli-hello .dh-ears{animation:dhears 1.15s ease-in-out infinite}
#deli-hello .dh-wag{transform-origin:250px 274px;animation:dhwag .57s ease-in-out infinite alternate}
@keyframes dhtilt{45%,68%{transform:translateY(4px) rotate(-8deg)}}
@keyframes dhears{45%{transform:translateY(5px)}}
@keyframes dhwag{from{transform:rotate(-14deg)}to{transform:rotate(12deg)}}
#deli-hello .dh-film:before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,var(--paper),transparent 80%);z-index:-3}
#deli-hello .dh-film .dh-top{padding:0 20px}
#deli-hello .dh-cut{display:flex;align-items:center;justify-content:center;position:relative;flex:1}
#deli-hello .dh-cut:after,#deli-hello .dh-cut:before{content:'';position:absolute;inset:-9% 0 -7%;z-index:-1;background:repeating-conic-gradient(from 6deg,#fffde3a6 0 9deg,transparent 9deg 22deg);mask-image:radial-gradient(ellipse,#000 6%,transparent 73%);-webkit-mask-image:radial-gradient(ellipse,#000 6%,transparent 73%);opacity:var(--rays)}
#deli-hello .dh-cut:after{background:radial-gradient(#75376e33 1px,transparent 1.15px) 0 0/5px 5px}
#deli-hello .dh-film svg.dh-film-art{width:100%;height:auto;fill:none;stroke:#29152e;stroke-linecap:round;stroke-linejoin:round;stroke-width:3.5;overflow:visible}
#deli-hello .dh-captioning{padding:5px 17px 12px;text-align:center;min-height:42cqw;display:flex;flex-direction:column;justify-content:center}
#deli-hello .dh-captioning h2{color:#28162f;font:950 10.1cqw/.98 ui-rounded,system-ui,sans-serif;letter-spacing:-.05em;text-wrap:balance;margin:0}
#deli-hello .dh-captioning p{font-size:clamp(15px,4.6cqw,18px);color:#39213d;font-weight:600;line-height:1.26;margin:11px 1px 0;text-wrap:balance}
#deli-hello .dh-film .dh-transport{display:flex;align-items:center;justify-content:space-between;flex-direction:row-reverse;padding:8px 26px 6px 21px}
#deli-hello .dh-film .dh-play{position:relative;width:72px;height:72px;border:3px solid var(--ink);border-radius:50%;background:#ff84bb;color:var(--ink);box-shadow:0 5px 0 var(--ink);isolation:isolate}
#deli-hello .dh-film[data-intro] .dh-play{animation:dh-pulse 1.65s ease-in-out infinite}
#deli-hello .dh-film[data-intro] .dh-play::before{content:'';position:absolute;inset:-3px;border-radius:inherit;border:3px solid #ca336e;pointer-events:none;animation:dh-ripple 1.65s ease-out infinite}
#deli-hello .dh-film[data-intro] .dh-play svg{animation:dh-nudge 1.65s ease-in-out infinite}
#deli-hello .dh-film .dh-play:active{animation:none;transform:translateY(4px);box-shadow:0 1px 0 var(--ink)}
#deli-hello .dh-film:not([data-intro]) .dh-transport{padding:10px 5cqw 9px;gap:2.2cqw;min-height:86px}
#deli-hello .dh-film:not([data-intro]) .dh-play{display:grid;place-items:center;flex:none;width:52px;height:52px;margin-inline-start:auto;padding:0}
#deli-hello .dh-film .dh-play[hidden]{display:none}
#deli-hello .dh-film .dh-prev{background:#fff9eb96;border-radius:50%;width:46px;height:46px}
#deli-hello .dh-film:not([data-intro]) .dh-audio{width:46px;height:46px}
#deli-hello .dh-play svg{flex:none}

#deli-hello .dh-film .dh-audio{width:50px;height:50px;background:#fff9eb96;border-radius:50%}
@keyframes dh-pulse{0%,55%,100%{transform:scale(1)}22%{transform:scale(1.09)}}
@keyframes dh-nudge{0%,52%,100%{transform:translateX(-1px)}24%{transform:translateX(4px)}}
@keyframes dh-ripple{0%{opacity:0;transform:scale(1)}15%{opacity:.6}65%,100%{opacity:0;transform:scale(1.44)}}
@media(prefers-reduced-motion:reduce){#deli-hello .dh-film[data-intro] .dh-play::before{display:none}}
@media(max-height:740px){#deli-hello .dh-film svg.dh-film-art{max-height:46svh}#deli-hello .dh-captioning{min-height:32cqw}}
#deli-hello .dh-film .dh-skipfilm{font-size:14px;font-weight:680}
#deli-hello .dh-film .dh-exitfilm,#deli-hello .dh-skip.dh-exit{width:44px;height:44px;min-height:44px;flex-shrink:0;border:1px solid currentColor;border-radius:50%;padding:0}
#deli-hello .dh-film .dh-exitfilm{margin-left:12px}
#deli-hello .dh-film[data-intro] [data-take="0"],#deli-hello .dh-film[data-intro] [data-take="0"] *{animation:none}
#deli-hello .dh-film[data-intro] [data-take="0"] :is(.dh-toss,.dh-fall,.dh-payday-alert){visibility:hidden}
#deli-hello .dh-payday-alert{transform-origin:98px 40px;animation:dh-payday-arrives .38s cubic-bezier(.15,.83,.3,1.25) both}
@keyframes dh-payday-arrives{from{transform:translateY(-13px) scale(.93)}to{transform:none}}
#deli-hello .dh-film .dh-top .dh-logo{font-size:24px}
#deli-hello .dh-film .dh-stripe{margin:0 20px 5px;display:flex;gap:5px}
#deli-hello .dh-stripe i{flex:1;border-radius:8px;height:4px;background:#2c133226;overflow:hidden}
#deli-hello .dh-stripe i:after{display:block;content:'';height:100%;background:#27162e;transform-origin:left;transform:scaleX(var(--part,0))}
#deli-hello .dh-cut [data-take]{display:none}
#deli-hello .dh-film [data-take].dh-current{display:block;transform-origin:190px 300px;animation:dhfilm-in .5s cubic-bezier(.15,.83,.3,1.28) both}
#deli-hello .dh-flap{transform-origin:78px 308px;animation:flapnotes 1.8s ease-in-out infinite}
#deli-hello .dh-laugh{transform-origin:195px 215px;animation:dhlaugh 2s ease-in-out infinite}
#deli-hello .dh-fall{animation:dhfall 3s linear infinite}
#deli-hello .dh-fly{transform-origin:55px 126px;animation:dhfly 1.65s ease-in-out infinite}
#deli-hello .dh-replay{width:44px;margin-right:1px}
#deli-hello .dh-film:not([data-scene="0"]) h2{font-size:8.7cqw}
#deli-hello .dh-toss{animation:dh-toss 2.2s ease-in-out var(--lag,0s) infinite}
#deli-hello .dh-spin{animation:dh-spin 2.2s ease-in-out var(--lag,0s) infinite;transform-origin:0 0}
#deli-hello .dh-lift{transform-origin:320px 55px;animation:dh-lift 2.65s ease-in-out infinite}
#deli-hello .dh-click{transform-origin:234px 169px;animation:dh-snap 3s ease-in-out both}
#deli-hello .dh-flash{animation:dh-flash 3s linear both}
@keyframes dh-toss{0%,100%{transform:translateY(7px) rotate(-8deg)}48%{transform:translateY(-21px) rotate(17deg)}}
@keyframes dh-spin{0%,20%,76%,100%{transform:scaleX(1)}34%,62%{transform:scaleX(.14)}48%{transform:scaleX(-1)}}
@keyframes dh-lift{0%,100%{transform:rotate(-14deg)}43%,68%{transform:rotate(5deg)}}
@keyframes dh-snap{0%{transform:translateY(30px) rotate(-7deg)}54%,100%{transform:none}68%{transform:scale(.97)}74%{transform:scale(1.04)}}
@keyframes dh-flash{0%,68%,78%,100%{opacity:0}69%{opacity:.94}}
@keyframes dhfly{0%,100%{transform:translate(4px,1px) rotate(5deg)}40%{transform:translate(22px,-21px) rotate(22deg)}75%{transform:translate(8px,-29px) rotate(-17deg)}}
@keyframes dhfilm-in{from{transform:translateY(45px) scale(.8) rotate(-5deg)}to{transform:none}}
#deli-hello .dh-reply{transform-origin:281px 123px;animation:dh-answer .22s .8s cubic-bezier(.14,.8,.42,1.3) both}
@keyframes dh-answer{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@keyframes flapnotes{0%,50%,100%{transform:rotate(0)}20%,62%{transform:rotate(-5deg)}36%,76%{transform:rotate(4deg)}}
@keyframes dhlaugh{0%,100%{transform:rotate(-2deg)}26%{transform:translateY(-5px) rotate(3deg)}37%{transform:rotate(1deg)}50%{transform:translateY(-6px) rotate(4deg)}}
@keyframes dhfall{0%{transform:translateY(-65px);opacity:0}14%,70%{opacity:1}92%,100%{transform:translateY(255px);opacity:0}}
</style>
<section class="dh-film" data-scene="0" data-intro aria-label="Мультик о зарплате">
<div class="dh-stripe" aria-hidden="true"></div>
<div class="dh-top"><span class="dh-logo">делишки</span><button class="dh-skipfilm" data-go="skipfilm">Сразу к вопросам ›</button><button class="dh-exitfilm" data-go="exitfilm" aria-label="Выйти из туториала" hidden><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg></button></div>
<div class="dh-cut">
<svg class="dh-film-art" viewBox="0 0 380 354" aria-hidden="true">
<defs>
<g id="dh-man">
<path fill="#f3a277" d="M149 151L147 215L191 244L214 209L205 149Z"/>
<path fill="#cb6743" stroke="none" d="M150 167V206L206 181L204 154Z"/>
<path fill="#392135" d="M113 136C80 113 69 67 106 54C92 21 142 6 160 26Q182 1 217 19C235 6 266 14 264 38C306 31 293 89 249 86L169 104Z"/>
<path d="M97 85Q84 65 116 62M115 53Q110 28 143 37M181 33Q201 15 215 36Q252 13 248 42" stroke="#73405a" stroke-width="6"/>
<path d="M122 114C89 80 77 131 103 146Q109 151 123 149Q137 193 197 192C239 193 259 157 248 108L238 74Q205 96 151 68Q145 90 132 108Z" fill="#ffb483" stroke-width="4"/>
<path d="M127 141Q151 197 222 184Q158 206 127 141" fill="#de764f" stroke="none"/>
<path d="M101 123q12-8 14 9M113 128l-4 5" stroke="#9b493e" stroke-width="3"/>
<circle cx="109" cy="147" r="6" fill="#ffdc60"/>
<path d="M167 167l2-4m6 11 2-4m8 7 2-3m9 8 1-4m-45-18 2-4m3 13 1-4" stroke-width="1.8"/>
<path fill="#f58a70" stroke="none" d="M148 131q-3-7 12-9t17 7q-2 7-14 8t-15-6Z"/>
</g>
<g id="dh-cheer">
<use href="#dh-man"/>
<path d="M151 90q14-18 28-8m33-2q12-8 22 3" stroke-width="7"/>
<g class="dh-blink">
<ellipse cx="176" cy="108" rx="18" ry="20" fill="#fffdf3"/>
<ellipse cx="223" cy="105" rx="17" ry="20" fill="#fffdf3"/>
<g fill="#29152e"><ellipse cx="170" cy="110" rx="7" ry="11"/><ellipse cx="217" cy="106" rx="7" ry="11"/></g>
<circle cx="172" cy="106" r="3" fill="white" stroke="none"/><circle cx="219" cy="102" r="3" fill="white" stroke="none"/>
</g>
<path d="M173 139Q208 144 237 130Q238 165 211 167Q187 168 173 139" fill="#5b2438"/>
<path d="M178 140Q208 143 236 131L233 142Q214 151 186 150Z" fill="#fffdf3" stroke-width="2.5"/>
<path d="M195 161Q210 151 222 163Q207 169 195 161" stroke="none" fill="#ff718e"/>
<path d="M201 107Q229 124 203 129L197 127" fill="#ffac76"/>
</g>
<g id="dh-plead">
<use href="#dh-man"/>
<path d="M157 26q-22-21-38-11m50 7Q162 7 172 4" stroke-width="5"/>
<path d="M162 135q11 6 22 0m31-4q14 6 23-5" stroke="#ad604e" stroke-width="3"/>
<path d="M149 151l3-6m5 8 3-5m6 11 2-6m13 13 3-5m24 13 2-5m10-1 1-6m9-7 1-6m6-4 2-6" stroke-width="2.4"/>
<path d="M151 90Q175 90 181 75M214 75q8 11 22 9" stroke-width="7"/>
<g class="dh-blink"><ellipse cx="174" cy="111" rx="20" ry="23" fill="white"/><ellipse cx="223" cy="108" rx="19" ry="23" fill="white"/>
<g fill="#281931"><ellipse cx="182" cy="107" rx="11" ry="15"/><ellipse cx="231" cy="103" rx="10" ry="14"/></g>
<g fill="white" stroke="none"><circle cx="186" cy="101" r="5"/><circle cx="234" cy="98" r="5"/><circle cx="178" cy="113" r="2"/><circle cx="227" cy="109" r="2"/></g></g>
<path d="M201 112Q229 127 202 132" fill="#ffa36c"/>
<ellipse cx="204" cy="151" rx="9" ry="10" fill="#6d3141"/>
<path d="M153 122C123 152 169 159 153 122Z" fill="#9aeefe" stroke-width="2.5"/>
</g>
<g id="dh-shirt">
<path d="M142 189L88 208Q49 226 49 313L95 319L96 345H281L288 305L334 288Q311 214 270 209L214 191L184 227Z" fill="#64d8be" stroke-width="4"/>
<path d="M141 183L115 199L147 239L178 222L202 237L237 200L214 182L182 214Z" fill="#b3f4db"/>
<path d="M179 217L163 230L174 250L154 330L181 351L201 333L186 250L196 229Z" fill="#fb6087"/>
<path d="M173 249H186M104 256L98 317M277 246l6 59"/>
<path d="M173 267l12 10m-18 14 21 13m-25 7 28 17" stroke="#ffc17a" stroke-width="7"/>
<path d="M219 252h44v26l-22 13-22-13Z" fill="#a2efce"/>
<path d="M220 259h42" stroke-width="2.5"/>
</g>
<g id="dh-watch" stroke-width="3">
<rect x="-24" y="-8" width="48" height="16" rx="4" fill="#ffb535"/>
<path d="M-19-6V6M19-6V6" stroke="#ba6226" stroke-width="2"/>
<circle r="15" fill="#ffd74a"/>
<circle r="10.6" fill="#fff5c3" stroke-width="2.1"/>
<path d="M-3-6L0 0L6-2" stroke-width="2.6"/>
<circle r="1.7" fill="#29152e" stroke="none"/>
<path d="M-11-6Q-8-12-3-12" stroke="white" stroke-width="2.3"/>
</g>
<g id="dh-cash-grip">
<path d="M79 284Q84 277 87 265L90 252Q92 244 99 245Q105 246 105 253L107 244Q109 234 117 235Q125 236 123 246L125 241C130 231 143 236 140 247L135 262L141 253C147 244 160 251 156 261L146 281Q142 290 127 295L111 311Z" fill="#ffb483" stroke-width="3.3"/>
<path d="M105 253L102 266M123 246L118 264M135 262L131 271" stroke-width="2.8"/>
<path d="M109 295Q134 292 144 279L153 265Q149 278 142 287Q136 293 124 296L113 306Z" fill="#e88a60" stroke="none"/>
<use href="#dh-watch" transform="translate(95 295) rotate(34)"/>
</g>
<g id="dh-ledger-chair"><path d="M37 249L34 168Q33 142 59 142H199Q227 142 227 165V249Z" fill="#9460bf"/>
<path d="M44 195V166Q44 153 58 153H80" stroke="#d7a3ff" stroke-width="5"/></g>
<g id="dh-ledger-face"><use href="#dh-man"/>
  <g fill="#fffdf3" stroke-width="2.6" class="dl-glance">
   <ellipse cx="172" cy="111" rx="18" ry="19"/><ellipse cx="226" cy="109" rx="17" ry="19"/>
   <g class="dl-pupils" stroke="none">
    <g fill="#2a1832"><ellipse cx="172" cy="110" rx="9" ry="10.5"/><ellipse cx="226" cy="108" rx="9" ry="10.5"/></g>
    <circle cx="175" cy="106" r="3"/><circle cx="229" cy="104" r="3"/>
   </g>
  </g>
  <path d="M148 81Q161 74 181 83" class="dl-brow" stroke-width="7"/>
  <path d="M214 82Q229 74 238 80" stroke-width="7"/>
  <path d="M198 108Q223 127 203 131L195 129" fill="#ffb483" stroke-width="3"/>
  <g stroke="#281832" stroke-width="6">
   <path d="M118 106L146 102M196 105Q200 100 203 104M249 99L254 98"/>
   <path d="M146 98Q146 89 155 89L186 88Q196 88 196 98L194 115C192 140 151 141 148 116ZM203 97Q203 88 212 87L241 86Q250 86 249 97L247 113C244 136 208 138 205 114Z" fill="#b9e8ff" fill-opacity=".08"/>
  </g>
  <path d="M153 104L161 95M235 95l-7 7" stroke="#fff" stroke-width="3" opacity=".8"/></g>
<g id="dh-ledger-desk"><g transform="translate(-9 2) scale(.83)" stroke-width="4"> <path d="M143 189L91 207Q54 215 42 277L105 290L108 314H272L280 284L322 263Q306 215 269 207L212 189L179 222Z" fill="#64d8be"/>
 <path d="M141 183L115 199L147 239L178 222L202 237L237 200L214 191L182 214Z" fill="#b3f4db"/>
 <path d="M179 217L163 230L174 250L154 330L181 351L201 333L186 250L196 229Z" fill="#fb6087"/>
 <path d="M173 249H186M104 255L105 289M269 244l11 40"/>
 <path d="M172 261l15 11m-20 11 22 15" stroke="#ffc17a" stroke-width="7"/>
 <path d="M219 252h40v26l-20 12-20-12Z" fill="#a2efce"/>
</g>
<path d="M13 254Q13 244 28 244H346Q356 244 360 254L374 302Q379 320 359 320H21Q1 320 6 302Z" fill="#ba79ba"/>
<path d="M15 248Q18 239 32 239H342Q356 239 358 248L373 296Q376 310 359 310H21Q4 310 8 296Z" fill="#e1c4ff"/>
<g fill="#9163a9" opacity=".34" stroke="none">
 <ellipse cx="310" cy="296" rx="48" ry="8"/><ellipse cx="133" cy="300" rx="104" ry="8"/><ellipse cx="75" cy="282" rx="58" ry="10"/>
</g>
<path d="M225 234L253 221Q274 258 251 271L215 284L204 259L232 252Z" fill="#ffb483"/></g>
<g id="dh-ledger-book"><g stroke-width="3">
 <path d="M93 254Q95 250 102 250H215Q221 250 223 256L238 297Q240 304 232 304H83Q77 303 79 296Z" fill="#fc648e"/>
 <path d="M101 254Q125 247 158 255Q183 246 216 254L230 295Q192 290 158 298Q126 290 86 296Z" fill="#fff8d9"/>
 <path d="M158 255V298" stroke="#ae789d" stroke-width="2"/>
 <path d="M111 264h35m-39 9h43m-45 10h45m18-19h32m-32 9h36m-36 10h45" stroke="#e9b6b8" stroke-width="1.7"/>
 <path d="M170 264l3-4 3 4 4-5m6 4h11m-27 10 4-4 3 4 4-5m6 4h14M114 273l6-3 5 3 6-4 2 3h7" stroke="#5c4563" stroke-width="2.3"/>
 <path d="M123 282l3-3 2 4 3-4 2 4 3-4 2 4 3-3 4 2" class="dl-ink" stroke="#5c4563" stroke-width="2"/>
 <path d="M154 261q4-5 8 0m-8 9q4-5 8 0m-8 9q4-5 8 0m-8 9q4-5 8 0" stroke-width="3.3"/>
</g></g>
<g id="dh-ledger-left"><path d="M242 247Q221 246 207 256Q194 272 205 276Q208 285 217 282Q223 289 230 282Q237 284 243 275L250 269" fill="#ffb483"/>
<path d="M205 275l6-7m6 13 4-8m9 8 4-7" stroke-width="2.6"/>
</g>
<g id="dh-ledger-bank"><use href="#dh-bank" transform="translate(310 254) scale(.68)"/></g>
<g id="dh-ledger-writing"><path d="M56 252L60 240L33 235Q23 247 21 265Q20 286 43 284L64 275L61 254" fill="#ffb483" stroke="none"/><path d="M56 252L60 240L33 235Q23 247 21 265Q20 286 43 284"/>
<g class="dl-stretch"><path d="M43 284L79 275L78 249L53 252" fill="#ffb483"/></g>
<g class="dl-pencil">
 <path d="M65 253L90 246L94 274L66 278Z" fill="#ffb483" stroke="none"/>
 <path d="M82 249Q99 225 109 248L116 263Q119 282 93 276L81 268" fill="#ffb483"/>
 <g transform="translate(123 282) rotate(-28)">
  <rect x="-5.5" y="-89" width="11" height="77" rx="3" fill="#ffcb37" stroke-width="2.7"/>
  <rect x="-6" y="-93" width="12" height="13" rx="4" fill="#ff729c" stroke-width="2.6"/>
  <path d="M-5-79H5" stroke-width="5"/>
  <path d="M-5-13L0 0L5-13Z" fill="#ffe1a3" stroke-width="2.4"/>
 </g>
 <path d="M82 251Q91 241 100 243L113 248Q122 251 118 258Q124 264 117 268Q118 277 107 276L96 274" fill="#ffb483"/>
 <path d="M118 258l-11-3m10 13-11-4" stroke-width="2.5"/>
 <use href="#dh-watch" transform="translate(69 266) rotate(79) scale(.86)"/>
</g></g>
<g id="dh-ledger">
 <use href="#dh-ledger-chair"/>
 <g transform="translate(-9 2) scale(.83)" stroke-width="4">
  <g class="dl-look"><use href="#dh-ledger-face"/><path d="M181 151Q193 146 207 149"/></g>
 </g>
 <use href="#dh-ledger-desk"/><use href="#dh-ledger-book"/>
 <use href="#dh-ledger-left"/><use href="#dh-ledger-bank"/><use href="#dh-ledger-writing"/>
</g>
${envelopeFilmDefs}
<g id="dh-maki">
<path d="M-33-8v23c0 26 66 26 66 0V-8" fill="#284247"/>
<path d="M-25 8v9m6-6v10M24 8v8" stroke="#52a28c" stroke-width="4"/>
<ellipse cy="-8" rx="33" ry="23" fill="#5ac4a3"/>
<ellipse cy="-8" rx="28" ry="18.5" fill="#fffae5" stroke-width="2.4"/>
<path d="M-17-12Q-10-24 7-16L4 2Q-10 5-17-3Z" fill="#ff8257" stroke-width="2.5"/>
<path d="M7-16Q20-13 16-3L4 2Z" fill="#b9e646" stroke-width="2.5"/>
<path d="M-11-12l10 6" stroke="#ffd296" stroke-width="3"/>
<path d="M-22-9l2-4m6 18 2 1m33-13-1 3" stroke="#d4aa80" stroke-width="2.2"/>
</g>
<g id="dh-nigiri">
<path d="M-47 3Q-51 26-30 27Q-22 32-16 29Q-3 34 8 30Q17 33 23 27Q50 29 44 1Z" fill="#fffbed"/>
<path d="M-35 15l4 4m9-3 1 4m11-4 4 2m12 4 3-4m16-4 3 2" stroke="#dda87f" stroke-width="3"/>
<path d="M-56 4Q-48-27-15-26Q44-29 54 4Q57 14 43 12Q7 6-37 12Q-60 19-56 4Z" fill="#ff6d49"/>
<path d="M-47 1Q-34-18-11-20Q22-23 42-7" stroke="#ff9d67" stroke-width="7"/>
<path d="M-30 9Q-25-10-7-23M-7 7Q-5-8 12-22M15 7Q15-6 28-17M34 9Q35 1 42-6" stroke="#ffdec0" stroke-width="5"/>
</g>
<g id="dh-platter">
<path d="M-155 0Q-140 82 0 82Q140 82 155 0" fill="#8774d6" stroke-width="4"/>
<ellipse rx="155" ry="72" fill="#fff9ee" stroke-width="4"/>
<ellipse rx="135" ry="57" fill="#ffeacb" stroke="#7054b2" stroke-width="3"/>
<path d="M-107 8Q-84 47-8 48Q94 54 118 12L74-28H-85Z" fill="#ce9d80" opacity=".5" stroke="none"/>
<use href="#dh-maki" transform="translate(-65 -26) rotate(-8)"/>
<use href="#dh-maki" transform="translate(-1 -37) rotate(7)"/>
<use href="#dh-nigiri" transform="translate(68 -20) rotate(16) scale(.93)"/>
<use href="#dh-nigiri" transform="translate(-61 11) rotate(-9)"/>
<use href="#dh-maki" transform="translate(25 13) rotate(7)"/>
<path d="M67 24Q57 15 71 8Q61-5 80 3Q93-5 97 6Q111 10 101 19Q104 28 88 30Z" fill="#b3df54"/>
<path d="M73 15q5-7 13-6" stroke="#f4ff99" stroke-width="4"/>
</g>
<g id="dh-rags">
<path d="M142 189L88 208Q49 226 49 313L61 306L68 319L79 309L95 319L96 345H281L288 305L301 301L306 287L318 296L321 281L334 288Q311 214 270 209L214 191L184 227Z" fill="#7eafa6" stroke-width="4"/>
<path d="M141 183L115 199L147 239L178 222L202 237L237 200L214 182L182 214Z" fill="#b6d2b8"/>
<path d="M179 217L163 230L174 250L143 331L154 325L157 343L168 333L176 345L186 250L196 229Z" fill="#d26977"/>
<path d="M173 249H186M104 256L98 317M277 246l6 59"/>
<path d="M171 266l10 9m-17 11 15 10m-21 6 16 11" stroke="#e9b978" stroke-width="6"/>
<path d="M216 297l37 9-9 33-37-9Z" fill="#f3c58a"/>
<path d="M219 292l-3 11m17-8-3 11m-2 23-3 11m16-9-3 11m-34-20 11 3m-7-16 11 3" stroke-width="2.5"/>
</g>
</defs>
<use href="#dh-spark" x="48" y="106" class="dh-shine"/>
<use href="#dh-spark" x="314" y="149" class="dh-shine dh-delay"/>
<use href="#dh-spark" x="67" y="54" class="dh-shine dh-delay"/>
<ellipse cx="187" cy="331" rx="136" ry="12" stroke="none" fill="#57364e" opacity=".17"/>
<g data-take="0">
<g transform="translate(321 53) rotate(17) scale(.8)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g transform="translate(52 173) rotate(-17) scale(.66)"><g class="dh-toss" style="--lag:-1.1s"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g class="dh-fall" style="animation-delay:-.65s"><use href="#dh-note" transform="translate(342 143) rotate(70) scale(.61)"/></g>
<g class="dh-fall" style="animation-delay:-1.9s"><use href="#dh-note" transform="translate(34 65) rotate(-42) scale(.51)"/></g>
<g transform="translate(14 12) scale(.92)"><g class="dh-laugh"><use href="#dh-cheer" transform="rotate(-6 180 179)"/></g>
<use href="#dh-shirt"/>
<g class="dh-flap">
<path d="M51 288Q43 318 63 331Q83 346 111 311L127 282L91 265L81 290Z" fill="#ffb483"/>
<path d="M52 305Q60 346 99 321Q75 347 55 321Z" fill="#e88a60" stroke="none"/>
<path d="M82 283C88 260 107 234 132 236Q161 237 157 262L129 282Z" fill="#ee9566"/>
<use href="#dh-note" transform="translate(87 230) rotate(38) scale(1.09)"/>
<use href="#dh-note" transform="translate(115 219) rotate(65) scale(1.12)"/>
<use href="#dh-note" transform="translate(146 216) rotate(94) scale(1.12)"/>
<use href="#dh-cash-grip"/>
</g>
<path d="M222 250L207 249Q186 221 199 214Q206 210 216 226L237 237Z" fill="#f3a277"/>
<g transform="translate(222 158) rotate(13)">
<rect width="68" height="115" rx="12" fill="#9163df" stroke-width="3.8"/>
<path d="M7 25V12Q7 6 13 6H49" stroke="#cea7ff" stroke-width="3"/>
<circle cx="18" cy="19" r="8" fill="#3c2954"/><circle cx="39" cy="19" r="6" fill="#3c2954"/>
<circle cx="16" cy="17" r="2" fill="#b798e8" stroke="none"/>
</g>
<path d="M308 284Q295 269 294 248Q293 226 277 220L250 209C238 204 232 215 242 222L262 232L232 222C219 218 215 231 226 236L254 247L230 241C218 238 216 251 225 255L249 264L234 261C224 259 222 271 231 275L245 282Q250 291 254 299L270 319C285 339 315 324 316 301L314 295" fill="#ffb483"/>
<path d="M308 284L314 295M262 232L271 236M254 247L263 251M249 264L257 267" stroke-width="3"/>
<path d="M250 282Q256 288 264 289" stroke="#db734b" stroke-width="2.8"/>
<path d="M277 320Q298 328 310 304Q304 331 282 323Z" fill="#ea885e" stroke="none"/>
<path d="M278 129l10-17m1 27 19-9" stroke-width="5"/>
</g>
<g class="dh-payday-alert">
 <rect x="16" y="12" width="172" height="48" rx="14" fill="#fffbed" stroke-width="3"/>
 <circle cx="41" cy="36" r="13" fill="#ffcf48" stroke-width="2.5"/>
 <path d="M35 36l4 4 7-8" stroke-width="2.7"/>
 <text x="60" y="41" fill="#29152e" stroke="none" style="font:800 13px/1 system-ui,sans-serif">Зарплата пришла!</text>
</g>
</g>
<g data-take="1">
<g transform="translate(63 159) rotate(-17) scale(.73)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<use href="#dh-platter" transform="translate(190 245)"/>
<g class="dh-lift">
<path d="M92 124L332 19Q339 19 339 30L95 131Z" fill="#ff5179"/>
<use href="#dh-maki" transform="translate(145 107) rotate(-19) scale(1.33)"/>
<path d="M109 145L355 55Q362 54 361 68L112 152Z" fill="#ff648b"/>
<path d="M291 41l2 5m8-10 2 6m14 31 2 6m9-10 2 6" stroke="#ffe073" stroke-width="5"/>
<path d="M90 73l-13-8m28-5-7-15m26 7-1-11" stroke-width="4.5"/>
</g>
<use href="#dh-spark" x="257" y="146" class="dh-shine"/>
</g>
<g data-take="2">
<g transform="translate(72 71) rotate(-15) scale(.76)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<use href="#dh-platter" transform="translate(137 239) rotate(-7) scale(.78)"/>
<g class="dh-click">
<g transform="translate(234 169) rotate(10)">
<rect x="-83" y="-141" width="172" height="297" rx="33" fill="#ec643a" stroke-width="4"/>
<rect x="-88" y="-148" width="171" height="298" rx="33" fill="#ff9454" stroke-width="4"/>
<rect x="-80" y="-140" width="155" height="282" rx="26" fill="#29152e"/>
<path d="M87-60v35m-178-56v17m0 12v23" stroke-width="6"/>
<rect x="-76" y="-136" width="147" height="274" rx="23" fill="#543653" stroke="none"/>
<rect x="-33" y="-131" width="60" height="14" rx="7" fill="#180f23" stroke="none"/>
<circle cx="18" cy="-124" r="3" fill="#9172e6" stroke="none"/>
<path fill="#ffdc99" d="M-76-97H71V85H-76Z"/>
<path fill="#f3b774" stroke="none" d="M-74 7L69-79V83H-74Z"/>
<g transform="translate(-2 -2) scale(.45)" stroke-width="5"><use href="#dh-platter"/></g>
<path d="M-60-61v-18h18m81 0h17v18m0 111v17H39m-81 0h-18V50" stroke="white" stroke-width="4"/>
<circle cx="-2" cy="111" r="20" stroke="#fff9ee"/><circle cx="-2" cy="111" r="15" stroke="none" fill="#fff9ee"/>
<rect x="-62" y="99" width="23" height="23" rx="5" fill="#99d9bd"/>
<path d="M36 110a10 10 0 0 1 19-4l-1-6m1 6-7-1m8 7a10 10 0 0 1-19 4l1 6m-1-6 7 1" stroke="#fff9ee" stroke-width="2.4"/>
<rect class="dh-flash" opacity="0" x="-76" y="-97" width="147" height="182" fill="white" stroke="none"/>
</g>
</g>
<path d="M138 85l-20-10m23-5-13-18m7 50-26-2" stroke-width="5"/>
<g transform="translate(336 57)"><use href="#dh-spark" class="dh-shine"/></g>
</g>
<g data-take="3">
<use href="#dh-coat" transform="translate(5 4)"/>
<g transform="translate(45 151) scale(.73)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g class="dh-fall" style="animation-delay:-1s"><use href="#dh-note" transform="translate(331 41) rotate(52) scale(.59)"/></g>
<g class="dh-fall" style="animation-delay:-2.1s"><use href="#dh-note" transform="translate(38 42) rotate(-35) scale(.56)"/></g>
<g transform="translate(304 58)"><use class="dh-shine" href="#dh-spark"/></g>
<path d="M40 266l10-8m-11 24 11-2M311 104l12-12m-5 25 15-3" stroke-width="5"/>
</g>
<g data-take="4">
<g transform="translate(167 129) scale(.59)"><use href="#dh-coat"/></g>
<g transform="translate(-28 68) scale(.76)">
<g class="dh-laugh"><use href="#dh-plead" transform="rotate(5 190 185)"/></g><use href="#dh-rags"/>
<path d="M303 276L323 284Q341 302 323 321Q303 334 279 321L250 298Q231 296 212 282L198 271C191 263 199 255 208 260L227 270L197 247C188 240 197 230 205 235L235 255L211 232C204 224 213 214 221 222L247 244L235 227C229 217 239 211 247 219L272 246Q278 252 279 246L277 231C276 220 288 218 293 230L301 256Q303 263 300 274Z" fill="#ffb483"/>
<path d="M227 270L238 275M235 255L243 261M247 244L255 252M278 251Q263 257 262 275" stroke-width="3"/>
<path d="M252 290Q269 299 288 314Q304 326 323 312Q313 331 292 324Q281 322 252 294Z" fill="#e88a60" stroke="none"/>
<path d="M53 287Q45 313 65 329Q85 345 111 311L133 271L100 247L76 287Z" fill="#ffb483"/>
<path d="M85 208L135 194L184 203L184 264L138 254L83 271Z" fill="#9d5a45"/>
<path d="M96 204L139 188L184 197V211L139 205L95 222Z" fill="#733d45"/>
<path d="M139 206V252M95 237L130 226M150 225L174 232M151 238L174 245"/>
<use href="#dh-cash-grip"/>
<path stroke-dasharray="4 7" d="M83 218Q29 209 58 173Q84 152 77 179Q61 192 53 130" stroke-width="2.5"/>
<g class="dh-fly"><ellipse cx="54" cy="126" rx="5" ry="7" fill="#29152e"/><path d="M54 122q-31-13-6-16l7 14q19-25 16-6Z" fill="white" stroke-width="2"/></g>
</g>
<g class="dh-reply"><g class="dh-float">
<path d="M223 18H324Q367 18 367 58Q367 100 324 100H302L281 123L280 100H223Q180 100 180 58Q180 18 223 18Z" fill="#fffbed"/>
<text x="274" y="46" text-anchor="middle" fill="#29152e" stroke="none" style="font:800 17px/1 system-ui,sans-serif">А что у вас<tspan x="274" dy="20">в залог?</tspan><tspan x="274" dy="20">Суши остались?</tspan></text>
</g></g>
</g>
${envelopeFilmArt()}
</svg></div>
<div class="dh-captioning" aria-live="polite"><h2></h2><p></p><span style="position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden"></span></div>
<div class="dh-transport"><button class="dh-play" data-go="playfilm"></button><button class="dh-prev" data-go="prevfilm" aria-label="Предыдущий кадр" hidden><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button><button class="dh-audio" data-go="music" aria-label="Музыка и звуки" aria-pressed="true"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="dh-notes" d="M16 9q3 3 0 6m3-9q6 6 0 12"/></svg></button></div>
</section>
<section class="dh-story" data-part="0" aria-label="Как устроен бюджет">
<div class="dh-bars" role="progressbar" aria-label="Сцена" aria-valuemin="1" aria-valuemax="6" aria-valuenow="1"><i class="on"></i><i></i><i></i><i></i><i></i><i></i></div>
<div class="dh-top"><span class="dh-logo">делишки</span>
<button class="dh-replay" data-go="replay" aria-label="Ещё раз посмотреть мультик"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4v6h6M3 10a9 9 0 1 1 2 8"/><path d="M11 9l5 3-5 3Z" fill="currentColor" stroke-width="1"/></svg></button>
<button class="dh-sound" aria-label="Звук в обучении" aria-pressed="true" data-go="sound"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="dh-waves" d="M16 10l5 5m0-5-5 5"/></svg></button>
<button class="dh-skip" data-go="skip">Позже</button></div>
<div class="dh-hero">
<svg class="dh-art" viewBox="0 0 380 342" aria-hidden="true">
<defs>
<g id="dh-friendly-pup" stroke-width="4">
 <g class="dh-wag">
  <path d="M248 275Q301 265 311 204C350 246 328 302 248 298Z" fill="#ff993e"/>
  <path d="M311 211Q327 229 326 248L315 239L304 244L311 233L303 232Q309 220 311 211Z" fill="#fff5d8" stroke="none"/>
 </g>
 <path d="M130 157Q122 206 112 238C78 245 81 305 120 305H253C298 304 294 245 264 238Q253 188 241 154Z" fill="#ffa848"/>
 <path d="M135 176Q129 205 147 234L135 230Q132 279 158 295Q180 307 211 295Q246 246 220 181Z" fill="#fff4d6" stroke="none"/>
 <path d="M102 261q22-2 23 25m149-25q-23-1-24 25" stroke="#bd5730" stroke-width="3"/>
 <use href="#dh-paw" transform="translate(115 294) scale(.94)"/>
 <use href="#dh-paw" transform="translate(263 294) scale(.83)"/>
 <path d="M192 236Q185 270 189 298L231 299Q244 254 234 230" fill="#ffa848"/>
 <use href="#dh-paw" transform="translate(209 301)"/>
 <path d="M119 160Q182 190 249 158L242 192Q187 212 129 193Z" fill="#57d8bc"/>
 <circle cx="185" cy="204" r="15" fill="#ffd34e"/>
 <path d="M179 200q1-4 6-4" stroke="#fffacc" stroke-width="4"/>
 <g class="dh-tilt"><use href="#dh-pup" y="2"/></g>
 <g class="dh-wave" style="transform-origin:84% 85%">
  <path fill="#ffa848" d="M146 220Q118 222 94 192L59 214Q98 280 146 258"/>
  <g transform="translate(71 191) rotate(-23)">
   <path fill="#fff5d8" d="M-31-2C-41-22-25-37-15-26C-13-49 10-49 13-27C28-40 41-19 31-4C41 14 23 35 4 33Q-34 34-31-2Z"/>
   <g fill="#f88597" stroke="none">
    <ellipse cx="-21" cy="-11" rx="6" ry="9"/><ellipse cy="-20" rx="7" ry="10"/><ellipse cx="22" cy="-11" rx="6" ry="9"/>
    <path d="M-17 11Q-2-12 13 3C27 20 15 25 3 21C-10 24-23 23-17 11Z"/>
   </g>
  </g>
 </g>
</g>
<path id="dh-spark" d="M0-19Q2-2 14 0Q2 2 0 19Q-2 2-14 0Q-2-2 0-19Z" fill="#fffbed" stroke-width="2.1"/>
<g id="dh-co">
<ellipse cy="3" rx="24" ry="28" fill="#e99321"/>
<ellipse cy="-2" rx="24" ry="28" fill="#ffdb4f"/>
<ellipse cy="-2" rx="17.5" ry="21" stroke="#dc821d" stroke-width="2.5"/>
<path d="M-19-10Q-16-20-8-23M7-23l3 2" stroke="#fff9bf" stroke-width="4"/>
<path d="M0-15Q3-5 11-2Q3 0 0 11Q-2 1-11-2Q-2-5 0-15" fill="#fff9bf" stroke-width="2.3"/>
<path d="M-11 24v3m8-1v3m8-3v3m8-6v3" stroke-width="1.8"/>
</g>
<g id="dh-note">
<rect x="-53" y="-25" width="106" height="54" rx="4" fill="#42ae7b"/>
<rect x="-53" y="-29" width="106" height="53" rx="4" fill="#92f3b4"/>
<path d="M-44-13q8 0 8-8h72q0 8 8 8V8q-8 0-8 8h-72q0-8-8-8Z" stroke="#2c885b" stroke-width="2.1"/>
<ellipse cy="-2" rx="16" ry="19" fill="#4ccb8b" stroke-width="2.3"/>
<path d="M-7-6Q-10-14 0-9Q10-14 7-6Q6-2 0 4Q-6-2-7-6Z" fill="#ebffbc" stroke-width="2" transform="translate(0 1)"/>
<circle cx="-30" r="3" fill="#287d58" stroke="none"/><circle cx="30" r="3" fill="#287d58" stroke="none"/>
</g>
<g id="dh-eye">
<path d="M-17 4C-19-8-13-24 0-24S18-12 17 2Q16 18 2 19Q-15 19-17 4Z" fill="#fffdf3"/>
<path d="M-17 3Q-19-20-32-24Q-20-23-15-19L-21-30L-10-23L-11-32L-5-25Q11-30 17-9Q7-25-6-19Q-16-15-17 3" stroke-width="1.8" fill="#27162e"/>
<ellipse cx="2" cy="-2" rx="11" ry="17" fill="#27162e" stroke="none"/>
<circle cx="5" cy="-10" r="4.3" fill="white" stroke="none"/>
<circle cx="-1" cy="1" r="2" fill="white" stroke="none"/>
</g>
<g id="dh-face">
<g class="dh-blink"><use href="#dh-eye" x="-25"/><use href="#dh-eye" transform="translate(25) scale(-1 1)"/></g>
<path d="M-43-36q6-8 17-5M26-41q10-3 17 5" stroke-width="3.5"/>
<g fill="#f43173" stroke="none" opacity=".8"><ellipse cx="-46" cy="22" rx="14" ry="7"/><ellipse cx="46" cy="22" rx="14" ry="7"/></g>
<path d="M-52 23l3-4m4 5 3-4m-1 0m84 3 3-4m4 5 3-4" stroke="#ffb5c3" stroke-width="2"/>
<g transform="translate(0 5)"><path d="M-22 20Q-1 29 22 17C17 47-12 49-22 20Z" fill="#30152e"/>
<path d="M-16 23Q0 27 17 21Q14 29-8 28Z" fill="#fffdf3" stroke="none"/>
<path d="M-11 34Q-3 27 9 35Q0 43-11 34Z" fill="#ff657f" stroke="none"/>
<path d="M-25 23q0-4 5-6m17 29h5" stroke-width="2.6"/></g>
</g>
<g id="dh-boot">
<path d="M-13-6L12-5Q11 4 22 9C44 11 47 30 34 32Q8 38-15 29Q-20 27-16 16Z" fill="#fff9f0"/>
<path d="M-15 24Q4 32 40 25L39 32Q22 40-16 32Z" fill="#b995ff"/>
<path d="M-13 22L-11 4L-4 5L-7 23Z" fill="#d2b1ff" stroke="none"/>
<path d="M10 15l6-8m1 11 6-7" stroke-width="2.5"/>
<rect x="-17" y="-12" width="33" height="12" rx="6" fill="#fff9f0"/>
<path d="M-9-5H8" stroke="#fe799c" stroke-width="3"/>
</g>
<g id="dh-hand">
<path d="M-13 3Q-26-10-25-28C-25-37-15-37-12-27L-10-20L-9-50C-9-62 2-63 3-51L4-31L13-58C17-68 27-63 24-53L17-27L29-43C37-51 44-42 38-33L26-15Q25 1 11 6Z" fill="#fffaf0"/>
<path d="M-10-20Q4-20 7-8M-5-16L2-26" stroke-width="2.4"/>
<path d="M19-8Q8 2-11-3L-9 4L12 6Z" fill="#d8b8ff" stroke="none"/>
<rect x="-16" y="-1" width="32" height="13" rx="6.5" transform="rotate(10)" fill="#fffaf0"/>
</g>
<g id="dh-bow" stroke-width="3">
<path d="M0 1C-35-28-39-15-32 6Q-30 23 0 3C28 25 36 20 34-8Q32-27 0 1Z" fill="#b499ff"/>
<path d="M-4 3L-23-4M3 3L22-5" stroke-width="2.6"/>
<path d="M-30-8L-29-3M22-12L26-13" stroke="#fff4ff" stroke-width="4"/>
<rect x="-8" y="-7" width="16" height="20" rx="6" fill="#d3baff"/>
</g>
<g id="dh-diva">
<path d="M158 220Q133 249 156 279M223 220Q233 256 268 250" stroke-width="11"/>
<use href="#dh-boot" transform="translate(155 276) rotate(-8)"/>
<use href="#dh-boot" transform="translate(266 249) rotate(-48)"/>
<path d="M115 154Q47 165 65 212M264 167Q308 174 314 117" stroke-width="10"/>
<g transform="translate(63 212) rotate(151) scale(.74)"><use href="#dh-hand"/></g>
<g transform="translate(313 117) rotate(-10)"><g class="dh-wave"><use href="#dh-hand"/></g></g>
<g transform="rotate(-7 190 155)">
<path d="M108 119Q119 58 196 60Q257 62 273 132Z" fill="#a82665"/>
<g class="dh-money"><use href="#dh-note" transform="translate(157 81) rotate(-51) scale(.91)"/><use href="#dh-note" transform="translate(221 77) rotate(-18) scale(.89)"/></g>
<path d="M121 98C107 133 77 163 89 208C103 251 162 231 188 235C246 242 292 234 293 190Q292 154 258 104Q190 73 121 98Z" fill="#ff75ad" stroke-width="4"/>
<path d="M100 217Q117 228 154 223C209 215 281 243 276 182Q274 151 254 112Q310 193 278 218C248 246 204 225 172 233Q118 239 100 217Z" stroke="none" fill="#e23677"/>
<path d="M97 201Q95 174 109 155M112 149l3-5" stroke="#ffc5d4" stroke-width="6"/>
<path d="M110 128C118 83 145 79 190 79Q261 79 270 128" stroke-width="17"/>
<path d="M110 128C118 83 145 79 190 79Q261 79 270 128" stroke="#ffcd3f" stroke-width="10"/>
<path d="M117 111Q126 80 165 80M208 78Q252 80 259 99" stroke="#fff6a0" stroke-width="3"/>
<path d="M188 79l-9-17m14 17 10-17" stroke-width="7"/>
<g fill="#ffd447"><circle cx="177" cy="60" r="12"/><circle cx="204" cy="60" r="12"/></g>
<path d="M171 59l3-4m24 3 3-4" stroke="#ffffc3" stroke-width="4"/>
<use href="#dh-bow" transform="translate(116 107) rotate(-25)"/>
<use href="#dh-face" transform="translate(192 161) scale(1.05)"/>
<use href="#dh-spark" transform="translate(264 197) scale(.6)"/>
</g></g>
</defs>
<g stroke="none" fill="#783052" opacity=".19"><ellipse cx="187" cy="312" rx="103" ry="9"/><ellipse cx="303" cy="312" rx="8" ry="3"/><ellipse cx="68" cy="311" rx="11" ry="3"/></g>
<g transform="translate(49 122)"><use href="#dh-spark" class="dh-shine"/></g>
<g transform="translate(290 38) scale(.71)"><use href="#dh-spark" class="dh-shine dh-delay"/></g>
<g transform="translate(323 248) scale(.84)"><use href="#dh-spark" class="dh-shine"/></g>
<g transform="translate(107 262) scale(.63)"><use href="#dh-spark" class="dh-shine dh-delay"/></g>
<path class="dh-accents" d="M92 57l-4-10m-3 15-11-6M333 186l10-9m-6 18 13-1M59 290l-12 5" stroke-width="3"/>
<g class="dh-shot">
 <g transform="translate(-8 15) scale(.83)" stroke-width="4">
  <g class="dh-laugh"><use href="#dh-cheer" transform="rotate(5 185 173)"/></g>
  <use href="#dh-shirt"/>
  <path d="M52 316Q40 361 76 354L142 350C153 361 190 362 197 351Q204 340 190 329Q186 309 164 307Q149 304 132 317L93 321L93 319" fill="#ffb483"/>
  <path d="M161 351q-2-12 7-16m14 18q-3-10 5-15" stroke-width="3"/>
  <use href="#dh-watch" transform="translate(112 336) rotate(85) scale(.92)"/>
 </g>
 <use href="#dh-friendly-pup" transform="translate(142 110) scale(.65)"/>
 <path d="M266 109l3-14m12 18 13-12m-5 24 12-3" stroke-width="4"/>
</g>
<g class="dh-shot" style="display:none">
<g transform="translate(315 101) rotate(28) scale(.91)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g transform="translate(60 209) rotate(-32) scale(.83)"><g class="dh-toss" style="--lag:-1.1s"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g class="dh-float">
<g transform="rotate(6 190 185)">
<path d="M74 144L177 56Q190 45 204 56L306 144V278H74Z" fill="#aa78e7"/>
<path d="M74 144H306" stroke-dasharray="6 6" stroke-width="2"/>
<g class="dh-slide">
<use href="#dh-note" transform="translate(157 131) rotate(-58) scale(1.47)"/>
<use href="#dh-note" transform="translate(217 116) rotate(-75) scale(1.56)"/>
<use href="#dh-note" transform="translate(251 145) rotate(-36) scale(1.36)"/>
</g>
<path d="M74 144L191 215L306 144V278Q306 290 294 290H86Q74 290 74 278Z" fill="#b895ff" stroke-width="4"/>
<path d="M74 278L169 206Q190 189 211 206L306 278Q306 290 294 290H86Q74 290 74 278Z" fill="#dfc5ff"/>
<path d="M84 278L162 218M220 218L294 277" stroke-width="1.7" stroke-dasharray="5 6"/>
<path d="M186 242C135 215 174 186 190 208C206 186 245 215 194 242Q190 245 186 242" fill="#fc6698"/>
<path d="M171 216q0-7 6-7" stroke="#ffdceb" stroke-width="4"/>
</g></g>
<use href="#dh-spark" x="125" y="69"/>
</g>
<g class="dh-shot" style="display:none">
<g transform="translate(56 242) rotate(-30) scale(.86)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g transform="translate(311 72) rotate(24) scale(.72)"><g class="dh-toss" style="--lag:-1.1s"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g class="dh-float"><g transform="rotate(-8 189 176)">
<path d="M151 51c18-16-18-19 1-39M185 54c20-18-19-24 0-46M219 45c14-12-13-16-1-30" stroke-width="7" stroke="#fffcf2"/>
<path d="M114 94L133 283Q134 295 192 295Q250 295 251 283L270 94Z" fill="#fffbed" stroke-width="4"/>
<path d="M227 110L213 292Q248 290 249 282L267 104Z" fill="#f3c083" stroke="none"/>
<path d="M113 144Q185 151 270 144L258 252Q190 261 124 252Z" fill="#ff84ae"/>
<path d="M226 149L216 253L256 250L267 147Z" fill="#f54b82" stroke="none"/>
<path d="M107 88L113 69Q120 61 192 61Q260 61 268 69L275 88Z" fill="#9875ff"/>
<rect x="98" y="85" width="187" height="24" rx="9" fill="#c6a9ff"/>
<path d="M112 93h30m8 0h8M124 72h21" stroke="#fff9fc" stroke-width="5"/>
<use href="#dh-bow" transform="translate(257 117) rotate(20) scale(.85)"/>
<use href="#dh-face" transform="translate(191 200) scale(.85)"/>
</g></g>
<g class="dh-check">
<circle cx="277" cy="251" r="37" fill="#8ef0ad"/>
<path d="M260 252l12 11 22-26" stroke-width="8" />
</g>
</g>
<g class="dh-shot" style="display:none">
<g transform="translate(49 62) rotate(33) scale(.68)"><use class="dh-money dh-delay" href="#dh-note"/></g>
<g transform="translate(327 191) rotate(-19) scale(.74)"><use class="dh-money" href="#dh-note"/></g>
<g transform="translate(380 0) scale(-1 1)"><g class="dh-float">
<use href="#dh-diva"/>
<g transform="rotate(-7 190 155) translate(192 157)">
<path d="M-65-17Q-36-26-6-15Q0-12 6-15Q36-26 65-17L64-9C51-7 62 22 31 22Q14 23 7 0Q1-11-7 0Q-14 23-31 22C-62 22-51-7-64-9Z" fill="#301732"/>
<path d="M-46 6l16-18m-6 22 12-14M20 6l16-18m-5 22 12-14" stroke-width="5" stroke="#bca0ff"/>
<use href="#dh-spark" transform="translate(48 -16) scale(.86)"/></g></g></g>
<path d="M94 21l8 13m7 271 9-6M280 69l7-9M33 176l-12 3" stroke="#ff4079" stroke-width="6"/>
<path d="M105 53l10-4m198 91 8 6M34 213l6-6M318 281l9-10" stroke="#fff4a8" stroke-width="7"/>
</g>
<g class="dh-shot" style="display:none">
<g transform="translate(48 70) rotate(-23)"><use href="#dh-bow" class="dh-money"/></g>
<g class="dh-float">
<g transform="rotate(-5 195 196)" stroke-width="4">
<ellipse cx="189" cy="271" rx="136" ry="25" fill="#9d7de9"/>
<ellipse cx="189" cy="263" rx="136" ry="25" fill="#eadbff"/>
<path d="M88 128H290V251C282 284 96 284 88 251Z" fill="#ffd578"/>
<path d="M88 209C105 237 274 237 290 209V231C274 258 105 258 88 231Z" fill="#ff6399" stroke-width="3"/>
<path d="M88 120C97 90 282 90 290 120V179Q274 202 262 172V160Q253 140 244 164V174C237 194 228 179 226 170C216 141 157 143 146 166Q139 184 131 166Q121 151 115 165V183Q102 211 88 185Z" fill="#fff5ec"/>
<ellipse cx="189" cy="119" rx="101" ry="25" fill="#ff91b6"/>
<path d="M118 117l6 3m16-13 6 3m86 14 7-5m18 2 6-4m-115 8 6 3" stroke="#fff9db" stroke-width="5"/>
<g fill="#98edcf"><rect x="181" y="58" width="17" height="65" rx="6"/><path d="M182 71l14-6m-14 22 14-6m-14 22 14-6" stroke-width="6" stroke="#fffcf2"/></g>
<path d="M189 57v-9"/><g class="dh-shine"><path d="M189 10C194 23 211 39 195 48Q182 53 177 41Q174 30 189 10Z" fill="#ff9952"/><path d="M190 27Q181 43 190 44T190 27" fill="#ffed6d" stroke="none"/></g>
<circle cx="134" cy="110" r="15" fill="#fb4265"/><path d="M134 98Q131 71 154 73"/><path d="M126 107l3-3" stroke="white" stroke-width="5"/>
<circle cx="238" cy="110" r="15" fill="#fb4265"/><path d="M238 98Q242 76 261 78"/><path d="M231 107l3-3" stroke="white" stroke-width="5"/>
<use href="#dh-face" transform="translate(188 192) scale(.8)"/>
</g></g>
<path d="M310 66l8-6M66 207l-12-5m234 81 6 9" stroke="#f54678" stroke-width="8"/>
<path d="M115 53l-9-9m215 113 8-7" stroke="#764fe0" stroke-width="7"/>
</g>
<g class="dh-shot" style="display:none">
<g transform="translate(64 186) rotate(-19) scale(.95)"><use class="dh-money" href="#dh-note"/></g>
<g transform="translate(316 106) rotate(28) scale(.88)"><g class="dh-toss" style="--lag:-1.1s"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
<g class="dh-float" stroke-width="4.3">
<g transform="rotate(6 188 178)">
<rect x="81" y="69" width="217" height="211" rx="33" fill="#9682fa"/>
<rect x="81" y="58" width="217" height="209" rx="33" fill="#fff8eb"/>
<path d="M81 118V90Q81 58 114 58H264Q298 58 298 90V118Z" fill="#ff73a8"/>
<g fill="#ffda54"><rect x="116" y="37" width="20" height="50" rx="10"/><rect x="245" y="37" width="20" height="50" rx="10"/></g>
<path d="M94 132v85Q93 251 125 253" stroke-width="6" stroke="#fedebc"/>
<use href="#dh-face" transform="translate(190 185) scale(1.15)"/>
<g transform="translate(269 244) rotate(-26) scale(1.48)"><g class="dh-toss"><rect x="-4" y="-28" width="8" height="57" rx="4" fill="#ffb132"/><use class="dh-spin" href="#dh-co"/></g></g>
</g></g></g>
<g class="dh-shot" data-notebook style="display:none"><use href="#dh-ledger"/></g>
</svg></div>
<div class="dh-copy" aria-live="polite" aria-atomic="true">
<h2 class="dh-title">Привет!<br>Как тебя зовут?</h2><p></p></div>
<style>

.dl-stretch,.dl-look,.dl-pupils,.dl-pencil,.dl-glance,.dl-ink,.dl-brow{animation-duration:5.8s;animation-timing-function:ease-in-out;animation-iteration-count:infinite;transform-box:view-box}
.dl-look{transform-origin:176px 181px;animation-name:dlLook}
.dl-pupils{animation-name:dlEyes}
.dl-glance{animation-name:dlBlink;transform-origin:197px 110px}
.dl-brow{animation-name:dlBrow}
.dl-pencil{transform-origin:46px 273px;animation-name:dlWrite}
.dl-ink{animation-name:dlLine;stroke-dasharray:34;stroke-dashoffset:34}
@keyframes dlLook{0%,47%,87%,100%{transform:translate(1px,1px) rotate(6deg)}55%,79%{transform:translate(-3px,-3px) rotate(-2deg)}}
@keyframes dlEyes{0%,45%,84%,100%{transform:translate(-1px,8px)}50%,78%{transform:translate(-5px,-2px)}}
@keyframes dlBlink{0%,23%,27%,46%,50%,79%,83%,100%{transform:scaleY(1)}25%,48%,81%{transform:scaleY(.04)}}
@keyframes dlBrow{0%,50%,81%,100%{transform:translateY(0)}56%,75%{transform:translateY(-5px)}}
.dl-stretch{animation-name:dlArm;transform-origin:43px 269px;animation-timing-function:linear}
@keyframes dlArm{0%,100%{transform:scaleX(1)}45%{transform:scaleX(1.63)}52%,79%{transform:rotate(-8deg) scaleX(1.55)}88%{transform:rotate(-5deg) scaleX(1.14)}}
@keyframes dlWrite{
0%,100%{transform:translate(0,0)}
4%{transform:translate(2px,0) rotate(-2deg)}
8%{transform:translate(4px,0) rotate(1deg)}
12%{transform:translate(6px,0) rotate(-1.5deg)}
16%{transform:translate(8px,0) rotate(1deg)}
20%{transform:translate(10px,0) rotate(-1.5deg)}
24%{transform:translate(12px,0) rotate(.6deg)}
28%{transform:translate(14px,0) rotate(-1.5deg)}
32%{transform:translate(16px,0) rotate(.4deg)}
36%{transform:translate(18px,0) rotate(-1.5deg)}
40%{transform:translate(20px,0) rotate(.3deg)}
45%{transform:translate(22px,0)}
52%,79%{transform:translate(20px,-3px) rotate(-5deg)}
88%{transform:translate(4px,0) rotate(-4deg)}}
@keyframes dlLine{0%{stroke-dashoffset:34}45%,83%{stroke-dashoffset:0;opacity:1}93%,100%{stroke-dashoffset:0;opacity:0}}
@media(prefers-reduced-motion:reduce){.dh-shot *{animation:none!important}}

.dh-bank-eyes{transform-origin:-12px -8px;animation:dlPigBlink 4.9s linear infinite}
.dh-bank-ear{transform-origin:42px -33px;animation:dlEar 5.8s ease-in-out infinite}
@keyframes dlPigBlink{0%,34%,39%,100%{transform:scaleY(1)}36.5%{transform:scaleY(.04)}}
@keyframes dlEar{0%,58%,68%,100%{transform:rotate(0)}61%{transform:rotate(10deg)}64%{transform:rotate(-5deg)}}
@media(prefers-reduced-motion:reduce){.dh-bank-eyes,.dh-bank-ear{animation:none!important}}
#deli-hello .dh-phone{width:min(100%,382px);font-variant-numeric:tabular-nums}
#deli-hello .dh-story{min-height:max(645px,185cqw);padding-bottom:18px}
#deli-hello .dh-story[data-part="4"]{--paper:#ffa6c4;--base:#ffe1ed}
#deli-hello .dh-story[data-part="5"]{--paper:#acddff;--base:#e0f3ff}
#deli-hello .dh-hero{display:flex;align-items:center;justify-content:center;flex:0 0 auto}
#deli-hello .dh-art{width:var(--art,80%);margin:auto}
#deli-hello .dh-story[data-step="0"] .dh-hero{flex:1}
#deli-hello .dh-story:is([data-step="0"],[data-step="1"]) .dh-accents{display:none}
#deli-hello .dh-copy{padding:7px 19px 13px;flex:none}
#deli-hello .dh-copy h2{font-size:clamp(26px,8.35cqw,35px);line-height:1.04;overflow-wrap:anywhere;letter-spacing:-.045em}
#deli-hello [data-step="0"] .dh-copy h2{font-size:10cqw}
#deli-hello .dh-copy p{font-size:clamp(14px,4.2cqw,16px);line-height:1.32;margin-top:9px;text-wrap:balance;max-width:90cqw}
#deli-hello [data-step="4"] .dh-copy{padding-bottom:8px}
#deli-hello [data-step="4"] .dh-fields{align-content:start;padding-top:4px}
#deli-hello [data-step="4"] .dh-fields>.dh-hint:first-child{font-size:clamp(14px,4.2cqw,16px);font-weight:650;margin-bottom:5px}
#deli-hello .dh-self-note{color:#52344b;margin:8px 0 0;text-wrap:pretty}
#deli-hello .dh-self-choice{display:flex;flex:1;gap:8px}
#deli-hello .dh-self-choice button{flex:1;padding:5px 8px;line-height:1.12;border:1.8px solid var(--ink);border-radius:28px;font-size:clamp(14px,3.8cqw,16px);font-weight:730}
#deli-hello .dh-self-choice button:last-child{background:var(--ink);color:var(--cream)}
#deli-hello .dh-fields{padding:0 21px;display:grid;align-content:center;gap:8px;position:relative;flex:1}
#deli-hello [data-step="0"] .dh-fields{flex:none;padding-bottom:4px}
#deli-hello .dh-fields input,#deli-hello .dh-fields select{box-sizing:border-box;min-width:0;width:100%;margin:0;border:1.5px solid #40223938;border-radius:15px;min-height:44px;background:#fffcf6;color:#24152f;font:680 16px/1.2 ui-rounded,system-ui,sans-serif;letter-spacing:-.02em;padding:8px 11px;box-shadow:none}
#deli-hello .dh-fields input::placeholder{font-weight:500;opacity:1;color:#755e77}
#deli-hello .dh-fields input:focus,#deli-hello .dh-fields select:focus{border-color:var(--ink);outline:2px solid #2c172f24}
#deli-hello .dh-fields input[data-key=name]{min-height:55px;font-size:19px;border-radius:27px;text-align:center;border:1.8px solid #27162e}
#deli-hello .dh-ghost{font-size:14px;font-weight:650;align-self:center;min-height:44px;padding:0 12px}
#deli-hello .dh-ghost:hover{text-decoration:underline}
#deli-hello .dh-foot{margin-top:14px}
#deli-hello .dh-flexrow{display:flex;gap:8px;align-items:center;min-width:0;justify-content:space-between}
#deli-hello .dh-demand{font-size:15px;font-weight:700;margin:3px 0 0}
#deli-hello .dh-caption{color:#51374f;font-weight:550;font-size:14px;line-height:1.35;text-align:center;margin:3px 0 0;text-wrap:balance}
#deli-hello .dh-fields select{appearance:none;-webkit-appearance:none;padding-right:25px;background-image:linear-gradient(45deg,transparent 50%,#33182d 50%),linear-gradient(135deg,#33182d 50%,transparent 50%);background-repeat:no-repeat;background-size:6px 6px;background-position:calc(100% - 17px) 50%,calc(100% - 11px) 50%}
#deli-hello .dh-fields .dh-big{font-size:23px;min-height:53px;font-weight:800}
#deli-hello .dh-fields select.dh-cur{font-size:17px;width:98px;min-height:53px;flex:none}
#deli-hello .dh-fields .dh-payday{flex:none;width:46%;font-size:16px}
#deli-hello .dh-cost{display:grid;grid-template-columns:29px 1fr 32%;align-items:center;gap:8px;font-size:15px;font-weight:680;min-width:0;line-height:1.14}
#deli-hello .dh-cost input[data-money]{text-align:right;padding:8px;font-size:16px}
@media(max-width:640px){#deli-hello .dh-fields input[data-money]:not(.dh-big){font-size:17px}}
#deli-hello .dh-cost svg{width:28px;height:28px}
#deli-hello .dh-cost .dh-extra{padding-left:0;background:transparent;border-radius:0;border-width:0 0 1px}
#deli-hello .dh-fields .dh-cost button{min-width:30px}
#deli-hello .dh-fields .dh-add{font-size:15px;font-weight:680;border:1.4px dashed #48243875;border-radius:18px;width:100%}
#deli-hello .dh-sum{padding:10px 0 1px;border-top:1.5px dashed #49234266;font-size:15px;line-height:1.25;display:grid;gap:5px}
#deli-hello .dh-sum b{font-size:17px;font-weight:810;letter-spacing:-.04em}
#deli-hello .dh-flexrow>*{min-width:0;overflow-wrap:anywhere}
#deli-hello .dh-sum b,#deli-hello .dh-line b{flex:none;max-width:62%;text-align:right}
#deli-hello .dh-line{font-size:15px;font-weight:600;line-height:1.32;text-align:left;width:100%;padding:0 1px}
#deli-hello .dh-fields button.dh-line{justify-content:space-between;min-height:44px;border-bottom:1px solid #50243e2b}
#deli-hello .dh-small{font-size:13px;font-weight:550;color:#523d54;line-height:1.25;display:block;margin-top:4px}
#deli-hello .dh-suggest{display:flex;gap:8px;align-items:center;justify-content:center}
#deli-hello .dh-suggest button{background:#fffcf68a;font-size:14px;font-weight:700;border-radius:25px;padding:0 13px;flex:1}
#deli-hello .dh-suggest button[aria-pressed=true]{background:var(--ink);color:var(--cream)}
#deli-hello .dh-error{font-size:14px;padding:7px 21px 0;text-align:center;font-weight:680}
#deli-hello .dh-tally{font-weight:900;font-size:clamp(24px,8.6cqw,34px);line-height:1.06;text-align:center;letter-spacing:-.055em;overflow-wrap:anywhere}
#deli-hello .dh-fields .dh-more{font-size:14px;min-height:44px;text-decoration:underline;text-underline-offset:3px}
#deli-hello .dh-forecast{display:grid;gap:9px;min-width:0}
#deli-hello .dh-forecast .dh-line{font-size:14px}
#deli-hello .dh-debt .dh-line span{text-wrap:balance}
#deli-hello [data-step="6"] .dh-fields{align-content:start;gap:12px}
#deli-hello [data-step="6"] .dh-copy h2{font-size:clamp(23px,7.3cqw,31px)}
#deli-hello .dh-month-result{display:grid;gap:6px;padding:12px 14px 15px;border-radius:22px;background:#fff9ed99;text-align:center}
#deli-hello .dh-month-result .dh-caption{margin-top:0;font-weight:650}
#deli-hello .dh-month-result .dh-tally{font-size:clamp(23px,7.6cqw,32px);font-variant-numeric:tabular-nums}
#deli-hello .dh-month-result .dh-hint{max-width:28ch;margin:auto}
#deli-hello .dh-annual{padding-top:12px;border-top:1.5px dashed #49234266;display:grid;gap:7px}
#deli-hello .dh-annual .dh-line{font-weight:690}
#deli-hello .dh-annual .dh-hint{text-align:left;font-size:13px;font-weight:500}
#deli-hello .dh-forecast .dh-line b{font-size:15px}
#deli-hello .dh-hint{margin:0;font-size:14px;font-weight:540;line-height:1.35;text-align:center;text-wrap:balance}
#deli-hello .dh-tip{background:#392942;border-radius:20px;padding:16px;margin:6px 0 12px;font-size:15px;line-height:1.4;color:#ebd9ed}
#deli-hello .dh-tip strong{color:#ffe7f5;font-weight:730;display:block;font-size:17px;margin-bottom:6px}
#deli-hello .dh-tip button{color:#ffb4db;font-weight:700;min-height:44px;margin-bottom:-7px}
#deli-hello .dh-nums{flex-wrap:wrap}
#deli-hello .dh-total strong,#deli-hello .dh-tip,#deli-hello .dh-sheet p{overflow-wrap:anywhere}
#deli-hello .dh-sheet p{white-space:pre-line}
#deli-hello .dh-empty{font-size:14px;font-weight:550;text-align:center;padding:13px 10px;color:#edcdec}
#deli-hello .dh-fields .dh-pair{display:grid;grid-template-columns:1fr 33%;gap:8px;align-items:center;font-size:16px;font-weight:750}
#deli-hello .dh-pair input{text-align:right}
#deli-hello .dh-story[data-step="2"] .dh-copy{padding-bottom:9px}
#deli-hello .dh-story[data-step="2"] .dh-fields{gap:5px}
#deli-hello .dh-story[data-step="2"] .dh-add{border:0;justify-content:flex-start}
#deli-hello .dh-story[data-step="2"] .dh-copy h2{font-size:6.7cqw;min-height:17cqw;display:flex;align-items:center;margin-left:19cqw}
#deli-hello .dh-story[data-step="2"] .dh-hero{position:absolute;top:76px;left:4cqw;width:21cqw}
#deli-hello .dh-story[data-step="2"] .dh-art{width:100%}
#deli-hello .dh-story[data-step="2"] .dh-copy p{font-size:clamp(14px,4cqw,15px);text-wrap:pretty;line-height:1.28}
#deli-hello .dh-story[data-step="2"] .dh-demand{margin:4px 0 6px;font-size:clamp(14px,4.35cqw,17px)}
#deli-hello .dh-miniart{width:74px;margin:0 auto 6px}
@container(max-width:350px){#deli-hello .dh-cost{font-size:14px;grid-template-columns:25px 1fr 32%}#deli-hello .dh-fields{padding:0 16px}#deli-hello .dh-foot{padding:0 16px;gap:8px}#deli-hello .dh-next,#deli-hello .dh-back{min-height:49px}#deli-hello .dh-back{width:49px}#deli-hello .dh-fields .dh-suggest button{padding:0 7px}}
</style>
<div class="dh-fields"></div><div role="alert" class="dh-error" hidden></div>
<div class="dh-foot"><button class="dh-back" data-go="back" aria-label="Назад" hidden><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>
<div class="dh-self-choice" hidden><button data-go="leaveEmpty">Пока без суммы</button><button data-go="chooseAmount">Выбрать сумму</button></div>
<button class="dh-next" data-go="next"><span>Собрать мой план</span><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h17m-7-7 7 7-7 7"/></svg></button></div>
</section>
</div></div>
<style>
#deli-hello{padding:0}
@media(max-width:640px){
 :host([data-welcome-backdrop]){background:var(--welcome-bg)!important}
 #deli-hello .dh-phone{box-shadow:none}
 #deli-hello .dh-film,#deli-hello .dh-film:before,#deli-hello .dh-story{background:none}
}
#deli-hello .dh-phone{border-radius:0;width:min(100%,430px);container-type:normal;overflow:clip;overflow-wrap:anywhere}
#deli-hello .dh-story,#deli-hello .dh-film{container-type:inline-size;min-height:calc(100vh / var(--app-ui-zoom,1));min-height:calc(100dvh / var(--app-ui-zoom,1));padding-top:calc(16px + env(safe-area-inset-top));padding-bottom:calc(20px + env(safe-area-inset-bottom))}
#deli-hello .dh-info-layer{position:fixed;overflow:auto;justify-content:flex-start;padding:24px 12px}
#deli-hello .dh-info{margin:auto;width:min(100%,390px)}
#deli-hello .dh-info label{display:block;margin-top:18px}
#deli-hello .dh-story[data-step="2"] .dh-hero{top:calc(76px + env(safe-area-inset-top))}
#deli-hello .dh-spot{position:fixed;box-shadow:0 0 0 6px #ffb7df29;outline:2px solid #ffc8e7;border-radius:20px}
#deli-hello .dh-tour{position:fixed;left:0;right:0;margin-inline:auto;width:min(92%,380px);padding:17px 19px 13px;border-radius:26px;background:linear-gradient(155deg,#ffe184,#fff1c8);color:#28162f;border:2px solid #28162f;box-shadow:0 5px 0 #28162f,0 12px 30px #110c2540;font:500 16px/1.35 ui-rounded,-apple-system,system-ui,sans-serif;letter-spacing:-.02em;overflow:auto;overscroll-behavior:contain}
#deli-hello .dh-tour .dh-art{width:88px;margin:0}
#deli-hello .dh-tour header{display:flex;align-items:center;gap:12px}
#deli-hello .dh-tour h2{margin:0;font-size:23px;line-height:1.04;letter-spacing:-.035em;font-weight:840}
#deli-hello .dh-tour p{margin:9px 0 12px;color:#39213d}
#deli-hello .dh-tour>p>span{display:grid;grid-template-columns:6em 1fr;gap:7px;align-items:baseline;margin-top:10px;font-size:15px}
#deli-hello .dh-tour>p>span b{color:#28162f;font-weight:850}
#deli-hello .dh-tour.dh-rollover{inset:0;height:fit-content;max-height:calc(100dvh / var(--app-ui-zoom,1) - 60px);margin:auto;padding:21px 22px 18px}
#deli-hello .dh-rollover h2{color:#28162f;font-size:21px}
#deli-hello .dh-rollover p{margin:8px 0 17px}
#deli-hello .dh-rollover .dh-on{width:100%;margin-top:3px}
#deli-hello .dh-rollover svg{display:block;width:100%;max-width:302px;max-height:20dvh;margin:0 auto 15px}
#deli-hello .dh-crossing{animation:dh-transfer 1.65s .22s ease-in-out both}
#deli-hello .dh-gain{animation:dh-gain .38s 1.75s ease-out both}
@keyframes dh-transfer{0%{transform:translate(59px,86px) scale(.5)}50%{transform:translate(153px,23px) scale(.64)}86%{opacity:1;transform:translate(241px,36px) scale(.5)}100%{opacity:0;transform:translate(241px,61px) scale(.1)}}
@keyframes dh-gain{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){#deli-hello .dh-crossing{display:none}}
#deli-hello .dh-tour footer{display:flex;justify-content:space-between;align-items:center;gap:8px}
#deli-hello .dh-tour footer button{font-weight:680;font-size:15px}
#deli-hello .dh-tour .dh-on{background:#ff84bb;color:#28162f;border:2px solid #28162f;box-shadow:0 3px 0 #28162f;padding:0 18px;border-radius:24px}
#deli-hello .dh-tour .dh-date-link{font:inherit;font-weight:750;margin:0 0 10px;color:#67244a}
#deli-hello .dh-tour summary{font-size:15px;color:#592050;padding:8px 0 14px;cursor:pointer}
#deli-hello .dh-tour details p{font-size:14px;overflow-wrap:anywhere;display:grid;grid-template-columns:1fr 1fr;gap:8px 12px}
@media(prefers-reduced-motion:reduce){#deli-hello *{animation:none!important;transition:none!important}}
</style>`;
for(const type of ['click','input','change','keydown'])host.addEventListener(type,e=>e.stopPropagation());
const events=new AbortController();
fullBleed.addEventListener('change',refreshBackdrop,{signal:events.signal});
let saving=false;
async function exit(plan){
 if(saving)return;
 if(readOnly){dispose();return;}
 saving=true;
 pausePlanMusic();
 try{
  await finish(readOnly?null:plan);
 }catch{
  saving=false;
  syncPlanMusic();
  msg('Не удалось сохранить план. Можно попробовать ещё раз.');
  return;
 }
 if(plan){
   try{showTour(onTour());return}catch{ /* The budget is already saved. */ }
 }
 dispose();
}
function dispose(){
 clearBackdrop();
 events.abort();
 cancelAnimationFrame(frame);
 quiet();
 track.removeAttribute('src');
 track.load();
 soundtracks.forEach(url=>URL.revokeObjectURL(url));
 URL.revokeObjectURL(titleTrack);
 if(planTrack){planTrack.removeAttribute('src');planTrack.load();URL.revokeObjectURL(planTrackUrl);}
 ac?.close().catch(()=>{});
 app.inert=false;
 host.remove();
}
const root=shadow.getElementById('deli-hello'),q=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)],story=q('.dh-story'),fields=q('.dh-fields'),next=q('.dh-next'),back=q('.dh-back'),err=q('.dh-error');
function showTour(categories,startAt='home'){
 sound=false;quiet();pausePlanMusic();ac?.close().catch(()=>{});ac=null;
 const slides=[
  ['#gardenHome .db-pay','notebook','На главной','Сверху видно, сколько денег свободно на этот месяц. Жильё, еда и другие обязательные расходы уже учтены. Остаток можно потратить или оставить в Копилочке.'],
  ['#gardenHome .db-heading',3,'Под рукой','Кнопка «Настроить» позволяет выбрать виджеты и поменять их местами.'],
  ['#gardenHome [data-garden-open="wishlist"]',3,'Мои желания','Это список того, что хочется купить. Если указать цену, «Делишки» покажут, хватает ли накоплений или сколько ещё нужно отложить. Расход появится, когда отметишь покупку.'],
  ['#settingsBtn',4,'Дни рождения','В настройках можно добавить день рождения и сумму на подарок. Каждый год «Делишки» сами включат её в план на месяц праздника.'],
  ['#primaryNav [data-garden-open="finance"]',1,'Вкладка «Финансы»','Здесь видны траты по категориям и план месяца. Через «+» рядом с категориями можно добавить конверты на хобби и спорт.']
 ].filter(([selector])=>document.querySelector(selector));
 if(!slides.length){dispose();return;}
 story.hidden=true;
 clearBackdrop();
 host.style.background='transparent';
 host.scrollTop=0;
 const spot=document.createElement('div'),card=document.createElement('section');
 spot.className='dh-spot';
 card.className='dh-tour';
 card.setAttribute('role','dialog');
 card.setAttribute('aria-modal','true');
 card.setAttribute('aria-labelledby','tourTitle');
 card.innerHTML='<header><h2 id="tourTitle"></h2></header><p></p><details><summary>Какие есть категории?</summary><p></p></details><footer><button>Закрыть</button><button class="dh-on"></button></footer>';
 // The art is reused after both the film and the form have been hidden.
 const symbols=document.createElementNS('http://www.w3.org/2000/svg','svg');
 symbols.setAttribute('width','0');symbols.setAttribute('height','0');symbols.setAttribute('aria-hidden','true');
 symbols.style.position='absolute';
 symbols.append(q('.dh-film-art defs'),q('.dh-art defs'));
 root.append(symbols);
 card.querySelector('header').prepend(q('.dh-art'));
 root.append(spot,card);
 card.querySelector('details p').innerHTML=categories.map(label=>'<span>'+clean(label)+'</span>').join('');
 const birthdaySlide=slides.findIndex(([selector])=>selector==='#settingsBtn');
 let step=startAt==='birthdays'?Math.max(0,birthdaySlide):0;
 const addDate=document.createElement('button');
 addDate.textContent='＋ Добавить дату';
 addDate.className='dh-date-link';
 card.querySelector('footer').before(addDate);
 addDate.onclick=async()=>{
   host.hidden=true;
   try{await onBirthday()}finally{host.hidden=false;position();button.focus({preventScroll:true})}
 };
 const last=slides.length-1,button=card.querySelector('.dh-on');
 function position(){
  if(spot.hidden)return;
  const target=document.querySelector(slides[step][0])||document.querySelector('#gardenHome .db-heading');
  const box=target.getBoundingClientRect();
  const top=box.top-4,bottom=box.bottom+4;
  Object.assign(spot.style,{top:top+'px',left:box.left-4+'px',width:box.width+8+'px',height:box.height+8+'px'});
  const above=top>innerHeight-bottom;
  const bound=above?innerHeight-top+16:bottom+16;
  Object.assign(card.style,{top:above?'auto':bound+'px',bottom:above?bound+'px':'auto',maxHeight:Math.max(145,innerHeight-bound-25)+'px'});
 }
 function show(){
  const [selector,shot,title,copy]=slides[step];
  const target=document.querySelector(selector);
  if(target&&!selector.startsWith('#primaryNav')&&(target.getBoundingClientRect().top<60||target.getBoundingClientRect().bottom>innerHeight-100))target.scrollIntoView({block:'center',behavior:'instant'});
  all('.dh-shot').forEach((el,i)=>{el.classList.remove('dh-rise');el.style.display=(shot==='notebook'?el.hasAttribute('data-notebook'):i===shot)?'':'none'});
  card.querySelector('h2').textContent=title;
  const description=card.querySelector('p');
  description.textContent=copy;
  if(selector==='#gardenHome .db-pay'){
    for(const [label,action] of [['− Расход','записать покупку'],['+ Доход','добавить деньги сверх зарплаты']]){
      const row=document.createElement('span'),name=document.createElement('b');
      name.textContent=label;row.append(name,action);description.append(row);
    }
  }
  addDate.hidden=step!==birthdaySlide||readOnly||!onBirthday;
  const details=card.querySelector('details');
  details.hidden=!selector.startsWith('#primaryNav')||step===birthdaySlide;
  button.textContent='Дальше →';
  card.classList.remove('dh-read');void card.offsetWidth;card.classList.add('dh-read');
  card.scrollTop=0;position();button.focus({preventScroll:true});
 }
 card.querySelector('footer button').onclick=dispose;
 function rollover(){
  spot.hidden=true;
  host.style.background='#19131f';
  card.removeAttribute('style');
  card.className='dh-tour dh-rollover dh-read';
  const startCopy=d.day?'Новый месяц начнётся автоматически в день зарплаты.':'Если зарплата приходит в разные дни, новый месяц можно начать кнопкой «Получил ЗП» на главной.';
  card.innerHTML=`<svg viewBox="0 0 300 145" fill="none" stroke="#29152e" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
   <path d="M7 79L48 49Q57 42 65 49L107 79V130H7Z" fill="#ec9942"/>
   <path d="M104 40Q152 3 202 29" stroke="#843863" stroke-width="2.5" stroke-dasharray="3 7"/>
   <g class="dh-crossing"><use href="#dh-co"/></g>
   <path d="M7 79Q7 72 15 75L57 93 98 75Q107 72 107 79V127Q107 136 98 136H16Q7 136 7 127Z" fill="#ffce60"/>
   <use href="#dh-meal" transform="translate(57 111) scale(.83)"/>
   <use href="#dh-bank" transform="translate(236 97) scale(.56)"/>
   <text class="dh-gain" x="241" y="46" text-anchor="middle" fill="#39213d" stroke="none" style="font:850 24px system-ui">+5</text>
  </svg>
  <h2 id="tourTitle">В конце месяца</h2>
  <p>В конверте на еду было 39 монеток. Потратили 34. Оставшиеся 5 перейдут в Копилочку, как и остатки из других конвертов.</p>
  <h2>В начале нового месяца</h2>
  <p>${startCopy}</p>
  <p>В «Финансах» можно подтвердить остаток. Эти 5 монеток уже в сумме переноса.</p>
  <footer><button class="dh-on">Понятно</button></footer>`;
  card.scrollTop=0;
  const done=card.querySelector('button');
  done.onclick=dispose;done.focus({preventScroll:true});
 }
 button.onclick=()=>{if(step===last)rollover();else{step++;show()}};
 window.addEventListener('resize',position,{signal:events.signal});
 card.onkeydown=e=>{if(e.key==='Escape')dispose()};
 if(startAt==='rollover')rollover();else show();
}
const fixed=['Жильё','Продукты','Всё для дома','Телефон','Интернет','Подписки'];
const icons=[
'<path fill="#ff7298" d="M4 13L16 3l12 10v15H4Z"/><path d="M2 14L16 2l14 12"/><path fill="#fff5c3" d="M13 28V18h7v10"/><path d="M23 7V4h3v6" fill="#ffdeb4"/>',
'<path d="M16 11C-6 0 3 35 16 28C28 35 38 1 16 11Z" fill="#ff6883"/><path d="M16 12L14 3M16 8Q18 0 27 3Q25 10 16 8Z" fill="#86d595"/><path stroke="#fff4e5" d="M9 15l-1 3"/>',
'<path d="M10 10h10v4q7 2 7 11v4H6V18q0-5 4-5Z" fill="#b895ff"/><path d="M10 10V6h9v4M8 5V2h17v4" fill="#fff6c1"/><path fill="#f3ceff" d="M6 17h12v8H6z"/>',
'<rect x="7" y="2" width="18" height="28" rx="5" fill="#81dbf5"/><path d="M13 5h6M14 26h4"/><path d="M11 16q-2-6 5-4 8-2 5 4l-5 5Z" fill="#ff80af"/>',
'<circle cx="16" cy="24" r="4" fill="#ffe266"/><path stroke-width="3" d="M3 11q13-12 26 0M7 16q9-8 18 0M12 20q4-4 8 0"/>',
'<rect x="2" y="5" width="28" height="22" rx="6" fill="#ffacdd"/><path d="M13 11l8 5-8 5Z" fill="#fff6c0"/>'
];
const labels=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
const gen=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
let start,year;
const cap=s=>s[0].toUpperCase()+s.slice(1);
const blank=()=>({name:'',salary:'',foreign:'',currency:'BYN',unit:'BYN',day:'',items:fixed.map(label=>({label,v:''})),birth:[],self:'',oops:'',debtKind:'',debtTotal:'',instalment:''});
// Step numbers are also shared preview links. Step 3 now opens the home tour.
const planSteps=[0,1,2,4,5,6];
let d=blank(),page=0,expanded=false,selfEmptyConfirmed=false;
if(demoSample){
 Object.assign(d,{name:'Тестовый профиль',salary:'3800',day:'5',self:'220',oops:'150',debtKind:'Рассрочка',debtTotal:'840',instalment:'140'});
 const costs=['1100','750','90','30','35','50'];d.items.forEach((it,i)=>it.v=costs[i]);
}
const num=v=>Number(v)||0,fmt=v=>String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g,' '),cash=v=>(v<0?'−':'')+fmt(v)+' '+d.unit;
const clean=v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function calc(){
const base=d.items.reduce((a,x)=>a+num(x.v),0),extra=num(d.self)+num(d.oops),pay=num(d.salary),regular=base+extra;
let yearFree=0;
const months=Array.from({length:12},(_,i)=>{
 const m=(start+i)%12,events=d.birth.filter(b=>b.m===m).map(b=>({...b,day:Math.min(b.day,new Date(year+Math.floor((start+i)/12),m+1,0).getDate())})).sort((a,b)=>a.day-b.day);
 const gifts=events.reduce((a,b)=>a+num(b.sum),0),delta=pay-regular-gifts;
 return {m,events,gifts,delta,y:year+Math.floor((start+i)/12)};
});
const debt=welcomePayments(d,months);
months.forEach((row,i)=>{
 row.payment=debt.payments[i];
 row.delta-=row.payment;
 yearFree+=row.delta;
 row.total=yearFree;
});
return {base,extra,pay,regular,months,debt,gifts:months[0].gifts,free:months[0].delta,yearFree,allGifts:months.reduce((a,x)=>a+x.gifts,0)};
}
let ac,sound=true;
function chirp(mode='pop'){
if(!sound)return;
try{
 ac=ac||new(window.AudioContext||window.webkitAudioContext)();
 if(ac.state==='suspended')ac.resume().catch(()=>{});
 const seq=mode==='pay'?[1175,1568]:mode==='back'?[660,440]:[480,720];
 seq.forEach((f,i)=>{
 const osc=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime+i*.082;
 osc.frequency.setValueAtTime(mode==='pop'?f*.51:f,t);osc.frequency.exponentialRampToValueAtTime(f,t+.055);
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.044,t+.013);gain.gain.exponentialRampToValueAtTime(.0001,t+.22);
 osc.connect(gain);gain.connect(ac.destination);osc.start(t);osc.stop(t+.23);
 });
}catch{ /* Sound availability does not change the user's preference. */ }
}
const btn=(a,t,c='dh-add',attrs='')=>'<button type="button" class="'+c+'" data-go="'+a+'" '+attrs+'>'+t+'</button>';
const input=(k,v,ph,label,number=true,cl='')=>'<input autocomplete="off" class="'+cl+'" data-key="'+k+'" '+(number?'data-money inputmode="numeric" maxlength="10"':'maxlength="24"')+' value="'+clean(v)+'" placeholder="'+clean(ph)+'" aria-label="'+clean(label)+'">';
const opt=(v,t,sel)=>'<option value="'+v+'" '+(String(v)===String(sel)?'selected':'')+'>'+t+'</option>';
const days=(val,n=31,suffix='')=>Array.from({length:n},(_,i)=>opt(i+1,i+1+suffix,val)).join('');
const line=(a,b)=>'<div class="dh-flexrow dh-line"><span>'+a+'</span><b>'+b+'</b></div>';
const hint=t=>'<p class="dh-hint">'+t+'</p>';
const emptyNotice=()=>d.salary===''?'Без суммы дохода пока видны только расходы.':'';
function msg(t=''){err.hidden=!t;err.textContent=t}
function header(title,desc,action){
q('.dh-title').innerHTML=title;
const p=q('.dh-copy p');p.innerHTML=desc;p.hidden=!desc;
q('.dh-next span').textContent=action;
}
function go(n){
const previous=page;
if(n===7){exit({...d,debt:calc().debt});return}
page=n;expanded=false;msg();story.hidden=false;host.scrollTop=0;syncPlanMusic();
[year,start]=(d.day?periodKeyForDate(new Date(),Number(d.day)):toISODate(new Date()).slice(0,7)).split('-').map(Number);
start--;
const palette=[0,5,1,4,2,5,3][n],size=[87,72,32,null,39,39,34][n];
const shot=n<2?q('[data-notebook]'):all('.dh-shot')[palette];
story.dataset.part=palette;story.dataset.step=n;story.style.setProperty('--art',size+'%');showBackdrop(story,64,'--base');
const progress=planSteps.indexOf(n);
q('.dh-bars').setAttribute('aria-valuenow',progress+1);
all('.dh-bars i').forEach((el,i)=>el.classList.toggle('on',i<=progress));
all('.dh-shot').forEach(el=>el.style.display=el===shot?'':'none');
q('.dh-check').style.display='none';
back.hidden=n===0;q('.dh-replay').hidden=n!==0&&n!==2;
q('.dh-replay').setAttribute('aria-label',n===2?'Ещё раз про конверты':'Ещё раз посмотреть мультик');
q('.dh-skip').hidden=!readOnly&&n===6;
q('.dh-skip').classList.toggle('dh-exit',readOnly);
if(readOnly){q('.dh-skip').innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg>';q('.dh-skip').setAttribute('aria-label','Выйти из туториала');}
else{q('.dh-skip').textContent=n>=2?'Выйти':'Позже';q('.dh-skip').removeAttribute('aria-label');}
const a=calc();
if(!n){
 const greeting='Давай сделаем так, чтобы на суши хватало даже за день до зарплаты.';
 header('Привет!<br>Как тебя зовут?',greeting+(readOnly?' Это знакомство без сохранения. Твой бюджет останется как есть.':''),'Собрать мой план');
 fields.innerHTML=input('name',d.name,'Имя или ник, если хочется','Как к тебе обращаться',false);
}else if(n===1){
 const who=d.name.trim().split(/\s+/)[0];
 header(who?clean(who)+', что по&nbsp;зарплате?':'Что по&nbsp;зарплате?','Примерной суммы хватит. Всё можно поменять позже.','К расходам');
 fields.innerHTML='<label class="dh-demand" for="dh-salary">Сколько приходит на руки за месяц?</label><div class="dh-flexrow">'+input(d.currency==='BYN'?'salary':'foreign',d.currency==='BYN'?d.salary:d.foreign,'Сумма','Доход за месяц',true,'dh-big').replace('<input','<input id="dh-salary"')+'<select aria-label="Валюта зарплаты" class="dh-cur" data-key="currency">'+['BYN','USD','EUR'].map(x=>opt(x,x,d.currency)).join('')+'</select></div>'+(d.currency==='BYN'?'':'<label class="dh-pair">Примерно в BYN'+input('salary',d.salary,'Сумма','Зарплата в BYN')+'</label>')+'<label class="dh-flexrow dh-demand">Обычно какого числа?<select class="dh-payday" data-key="day">'+opt('','По-разному',d.day)+days(d.day,31,'-го')+'</select></label><p class="dh-caption" id="dh-currency"></p>';
}else if(n===2){
 header('Твои конверты','','Дальше');
 fields.innerHTML='<div class="dh-demand">Сколько обычно уходит в месяц?</div>'+d.items.map((it,i)=>'<div class="dh-cost">'+(i<fixed.length?btn('explain',iconFor(i)+'<span>'+it.label+'</span><small aria-hidden="true">?</small>','dh-why','aria-haspopup="dialog" data-index="'+i+'"'):btn('remove','×','','data-index="'+i+'" aria-label="Убрать категорию"')+input('label'+i,it.label,'Название','Своя категория',false,'dh-extra'))+input('cost'+i,it.v,'0',it.label||'Сумма').replace('<input','<input id="dh-item-'+i+'"')+'</div>').join('')+btn('add','＋ Своя категория')+'<div class="dh-sum" aria-live="polite"></div>';
}else if(n===4){
 header('Деньги на себя','','Дальше');
 const pool=a.free+a.extra,base=200,ideas=[base,base*1.5].filter(x=>x<=pool);
 fields.innerHTML=hint('Сколько реально выделить на месяц, чтобы хватило на кофе, встречи с друзьями и что-нибудь для себя просто так?')+
   '<div class="dh-pair"><button class="dh-why" data-go="explain" data-index="6" aria-haspopup="dialog"><span>На себя</span><small aria-hidden="true">?</small></button>'+input('self',d.self,'0','На себя в месяц')+'</div>'+
   (ideas.length?'<div class="dh-suggest">'+ideas.map(x=>btn('suggest',cash(x),'','data-n="'+x+'" aria-pressed="false"')).join('')+'</div>':'')+
   '<div class="dh-pair"><button class="dh-why" data-go="explain" data-index="7" aria-haspopup="dialog"><span>На всякий случай</span><small aria-hidden="true">?</small></button>'+input('oops',d.oops,'0','Непредвиденные расходы в месяц')+'</div>'+
   '<div class="dh-sum dh-live" aria-live="polite"></div><p class="dh-hint dh-self-note" role="status" hidden></p>';
}else if(n===5){
 header('Есть долг, кредит или рассрочка?',d.debtKind==='Долг'?'Можно прикинуть, сколько возвращать каждый месяц.':d.debtKind?'Суммы из графика банка, с процентами. Первый платёж в этом месяце.':'Добавить долг можно и позже в разделе «Платежи».','Нет');
 const kinds=['Долг','Кредит','Рассрочка'];
 fields.innerHTML='<div class="dh-suggest">'+kinds.map((kind,i)=>btn('kind',kind,'','data-index="'+i+'" aria-pressed="'+(kind===d.debtKind)+'"')).join('')+'</div>';
 if(d.debtKind){
   fields.innerHTML+='<label class="dh-pair">Осталось вернуть, BYN'+input('debtTotal',d.debtTotal,'0','Осталось вернуть')+'</label>'+
     '<label class="dh-pair">'+(d.debtKind==='Долг'?'В месяц, BYN':'По графику в месяц, BYN')+input('instalment',d.instalment,'0','Платёж за месяц')+'</label>'+
     '<div class="dh-sum dh-debt" aria-live="polite"></div>'+btn('laterDebt','Нет','dh-more');
   q('.dh-next span').textContent='Посмотреть итог';
 }
}else if(n===6){
 header('План на '+labels[start],a.pay?'':'Доход можно добавить позже. Пока видны расходы.',readOnly?'К главной':'Сохранить план');
 summary();
}
refresh();
const copy=q('.dh-copy');
if(previous!==n||n===0){
 const sameDesk=previous>=0&&previous<2&&n<2;
 if(!sameDesk)shot.classList.remove('dh-rise');
 copy.classList.remove('dh-read');void story.offsetWidth;
 if(!sameDesk)shot.classList.add('dh-rise');
 copy.classList.add('dh-read');
}
fields.classList.remove('dh-read');void fields.offsetWidth;fields.classList.add('dh-read');
}
function refresh(){
 const a=calc();
 if(page===1){
   const note=q('#dh-currency');
   note.hidden=!d.day;
   note.textContent=d.day?'Все суммы в плане будут в BYN.':'';
 }
 if(page===5&&d.debtKind){
   const {suggested,payments,left,total}=a.debt;
   const simple=d.debtKind==='Долг';
   const field=q('[data-key=instalment]');
   field.placeholder=suggested?String(suggested):'0';
   let text=hint(simple?'По желанию можно указать свою сумму.':'Для разных платежей есть отдельный график в «Финансах».');
   if(total&&payments[0]){
     text=line(simple&&!d.instalment?'Предлагаю в месяц':'Первый платёж',cash(payments[0]));
     if(left)text+=line('Останется вернуть через год',cash(left));
     else{
       const end=a.months[payments.findLastIndex(value=>value>0)];
       text+=line('Последний платёж',cap(labels[end.m])+' '+end.y);
     }
     if(simple)text+=hint('Платёж можно изменить здесь или позже в «Финансах» → «Платежи».');
   }else if(total)text=hint('Пока без графика. Платёж можно указать здесь или позже в «Финансах».');
   q('.dh-debt').innerHTML=text;
 }
 const zero=page===4&&d.self!==''&&!num(d.self);
 const ask=zero&&!selfEmptyConfirmed;
 next.hidden=ask;
 q('.dh-self-choice').hidden=!ask;
 if(page===4){
   const note=q('.dh-self-note');
   note.hidden=!zero;
   note.textContent=!zero?'':ask?'Лучше не оставлять этот конверт пустым. Жёсткие ограничения могут привести к срывам и импульсивным покупкам.':'Если пока нет возможности выделить деньги на себя, ничего страшного. Вместе постараемся это изменить 💛';
 }
 if(page===2||page===4){
 const box=q(page===2?'.dh-sum':'.dh-live'),left=page===2?a.pay-a.base:a.free;
 const costs=page===2?line('Обязательные траты',cash(a.base)):a.gifts?line('Подарки · '+labels[start],cash(a.gifts)):'';
 box.innerHTML=costs+(d.salary!==''?line(left<0?'Сверх дохода':page===2?'После этих трат':'Свободно · '+labels[start],cash(Math.abs(left))):hint(emptyNotice()));
 all('[data-go=suggest]').forEach(el=>el.setAttribute('aria-pressed',String(d.self===el.dataset.n)));
 }
}
function summary(){
 const a=calc(),neg=a.months.find(x=>x.total<0);
 const payment=a.months[0].payment;
 let body='';
 if(a.pay){
   const label=a.free<0?'Не хватает в этом месяце':payment?'Останется после всех трат и платежа':'Останется после всех трат';
   const note=a.free<0?'Запланированные траты больше дохода.':a.free===0?'Весь доход распределён по плану.':'Эти деньги можно потратить или оставить в Копилочке.';
   body+='<div class="dh-month-result"><p class="dh-caption">'+label+'</p><div class="dh-tally">'+cash(Math.abs(a.free))+'</div>'+hint(note)+'</div>';
 }
 body+='<div class="dh-forecast">'+line('Доход за месяц',d.salary?cash(a.pay):'Пока без суммы')+line('Обязательные траты',cash(a.base))+
   (a.extra?line('На себя и на всякий случай',cash(a.extra)):'')+(a.gifts?line('Подарки',cash(a.gifts)):'')+
   (payment?line('Платёж · '+d.debtKind.toLowerCase(),cash(payment)):'')+'</div>';
 body+='<div class="dh-annual">';
 if(a.pay){
   body+=line(a.yearFree<0?'Не хватает за год':'В Копилочке через год',cash(Math.abs(a.yearFree)));
   if(a.yearFree>=0)body+=hint('Если каждый месяц оставлять свободные деньги в Копилочке.');
   if(neg&&neg!==a.months[0])body+=hint('Впервые не хватит '+cash(-neg.total)+' за '+labels[neg.m]+'.');
   if(neg)body+=btn('revise','Вернуться к расходам','dh-more');
 }else body+=line('Расходы за год',cash(a.regular*12+a.allGifts+a.debt.total-a.debt.left));
 body+='</div>';
 body+=btn('expand',expanded?'Свернуть месяцы ⌃':'По месяцам ⌄','dh-more','aria-expanded="'+expanded+'"');
 if(expanded){
 body+='<div class="dh-forecast dh-read">'+hint(a.pay?'Остаток к концу каждого месяца, начиная с нуля':'Планы по месяцам')+a.months.map(x=>line(cap(labels[x.m])+' '+x.y+x.events.map(b=>'<small class="dh-small">'+b.day+' '+gen[x.m]+' · '+clean(b.who)+(num(b.sum)?' · '+cash(num(b.sum)):'')+'</small>').join(''),cash(a.pay?x.total:a.regular+x.gifts+x.payment))).join('')+'</div>';
 }
 body+=hint(readOnly?'Это просмотр без сохранения.':'План можно менять в каждом месяце.');
 fields.innerHTML=body;
}
function change(e){
 const el=e.target,k=el.dataset.key;if(!k)return;
 let v=el.value;
 if(el.hasAttribute('data-money')){
 v=v.replace(/[  ]/g,'');
 if(!/^\d{0,8}$/.test(v)){
 el.value=el.dataset.last||'';msg('Здесь подойдут целые суммы до 8 цифр.');return
 }
 el.value=v;
 }
 msg();
 if(k==='currency'){d.currency=v;d.salary='';d.foreign='';go(1);return}
 if(k==='self')selfEmptyConfirmed=false;
 if(k.startsWith('cost'))d.items[+k.slice(4)].v=v;
 else if(k.startsWith('label'))d.items[+k.slice(5)].label=v;
 else d[k]=v;
 el.dataset.last=v;refresh();
}
fields.addEventListener('focusin',e=>{if(e.target.matches('input'))e.target.dataset.last=e.target.value});
fields.addEventListener('input',e=>{if(e.target.tagName==='INPUT')change(e)});
fields.addEventListener('change',e=>{if(e.target.tagName==='SELECT')change(e)});
const layer=q('.dh-info-layer'),info=q('.dh-info');
const topics=[
['Сколько в месяц уходит на жильё?','Твоя часть аренды или платежа за квартиру, плюс коммуналка. Если свет и вода уже в цене, второй раз их считать не нужно.'],
['Сколько обычно уходит на продукты за месяц?','Еда и напитки из магазина или с рынка. Кофе в городе и доставку готовых блюд можно считать отдельно.'],
['Сколько уходит на покупки для дома?','Порошок, губки, бумажные полотенца, мешки для мусора. Да, даже та самая губка, которая куда-то пропала.'],
['Сколько стоит твоя мобильная связь в месяц?','Тариф на телефоне, звонки, мобильный интернет и дополнительные пакеты. Домашний Wi-Fi идёт отдельно.'],
['Сколько стоит интернет дома?','Ежемесячный платёж провайдеру. Если интернет и ТВ приходят одним счётом, весь пакет можно записать сюда один раз.'],
['Сколько списывается за подписки каждый месяц?','YouTube Premium, Яндекс Музыка, PlayStation Plus, кинотеатры или облако. Если музыка и кино в одном пакете, он считается один раз.'],
['Сколько хочется оставить на себя?','Кофе с друзьями, кино, книги или хобби. Сюда удобно записать то, что хочется позволить себе без долгих раздумий.'],
['Сколько оставить на неожиданности?','Например, на срочный ремонт или незапланированную поездку.'],
];
let origin=null;
const iconFor=i=>'<svg viewBox="0 0 32 32" stroke="#29172f" stroke-width="2.1" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+(icons[i]||icons[5])+'</svg>';
function explain(trigger){
 const id=+trigger.dataset.index,key=id<6?'cost'+id:id===6?'self':'oops',name=fixed[id]||['На себя','На всякий случай'][id-6];
 const [ask,inside]=topics[id],target=q('[data-key='+key+']');
 origin=trigger;
 info.innerHTML='<div class="dh-head">'+iconFor(id)+'<h3 id="dh-topic">'+name+'</h3>'+btn('dismiss','×','','aria-label="Закрыть без изменений"')+'</div><p class="dh-qn">'+ask+'</p><p>'+inside+'</p><label for="dh-figure">Моя сумма в месяц, '+d.unit+'</label><div class="dh-amount"><input id="dh-figure" inputmode="numeric" autocomplete="off" placeholder="0" maxlength="10">'+btn('accept','Готово','')+'</div><div role="alert"></div>';
 const inp=q('#dh-figure');inp.value=target.value;
 layer.hidden=false;story.inert=true;
 q('[data-go=dismiss]').focus({preventScroll:true});
 inp.oninput=()=>{q('.dh-info [role=alert]').textContent=''};
 q('[data-go=accept]').onclick=()=>{
 const raw=inp.value.replace(/[  ]/g,'');
 if(!/^\d{0,8}$/.test(raw)){q('.dh-info [role=alert]').textContent='Здесь подойдёт целая сумма до 8 цифр.';return}
 if(raw!==target.value){target.value=raw;target.dispatchEvent(new Event('input',{bubbles:true}))}
 dismiss();
 };
 inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();q('[data-go=accept]').click()}};
}
function dismiss(){layer.hidden=true;story.inert=false;info.replaceChildren();if(origin)origin.focus({preventScroll:true});origin=null}
let shownEnvelopes=false;
function startFirstPlan(){
 if(shadow.querySelector('[data-first-plan]'))return;
 pausePlanMusic();clearBackdrop();story.hidden=true;
 const form=document.createElement('section');
 form.dataset.firstPlan='';
 shadow.append(form);
 host.scrollTop=0;
 const complete=async answers=>{
   await finish(readOnly?null:answers);
   dispose();
 };
 mountFirstPlan(form,{readOnly,
   accept:answers=>complete({...answers,name:d.name}),
   skip:()=>complete(null),
   backToName:()=>go(0)
 });
}
function advance(){
 if(page===0){startFirstPlan();return}

 if(page===4&&!num(d.self)&&!selfEmptyConfirmed){
   d.self='0';q('[data-key=self]').value='0';refresh();
   q('[data-go=chooseAmount]').focus();return;
 }
 if(page===1&&num(d.foreign)&&!num(d.salary)){msg('Для расчёта нужна примерная сумма в BYN.');return}
 if(page===1&&!shownEnvelopes){playChapter(true);return}
 if(page===5&&d.debtKind){
   if(!num(d.debtTotal)){msg('Нужна сумма долга или можно пропустить этот шаг.');return}
   if(num(d.instalment)>num(d.debtTotal)){msg('Платёж больше остатка долга.');return}
 }
 if(page===2)d.items.forEach((it,i)=>{if(i>=fixed.length&&num(it.v)&&!it.label.trim())it.label='Другое'});
 go(planSteps[planSteps.indexOf(page)+1]??7);if(page!==6)chirp(page===2?'pay':'pop');
}
root.addEventListener('click',ev=>{
 if(ev.target===layer){dismiss();return}
 const b=ev.target.closest('button[data-go]');if(!b)return;
 const i=+b.dataset.index;
 switch(b.dataset.go){
 case 'sound':sound=!sound;syncPlanMusic();chirp('pay');b.setAttribute('aria-pressed',String(sound));q('.dh-waves').setAttribute('d',sound?'M16 9q3 3 0 6m3-9q6 6 0 12':'M16 10l5 5m0-5-5 5');break;
 case 'replay':playChapter(page===2);break;
 case 'explain':explain(b);break;
 case 'dismiss':dismiss();break;
 case 'accept':break;
 case 'kind':{
   const kind=b.textContent;
   d.debtKind=d.debtKind===kind?'':kind;
   d.instalment='';go(5);chirp();break;
 }
 case 'laterDebt':d.debtKind='';d.debtTotal='';d.instalment='';go(6);break;
 case 'next':advance();break;
 case 'skip':exit(readOnly&&page===0?{}:null);break;
 case 'back':go(planSteps[planSteps.indexOf(page)-1]??0);chirp('back');break;
 case 'add':d.items.push({label:'',v:''});go(2);q('[data-key=label'+(d.items.length-1)+']').focus();chirp();break;
 case 'remove':d.items.splice(i,1);go(2);break;
 case 'leaveEmpty':
   selfEmptyConfirmed=true;refresh();next.focus();break;
 case 'chooseAmount':
   selfEmptyConfirmed=false;d.self='';q('[data-key=self]').value='';refresh();q('[data-key=self]').focus();break;
 case 'suggest':selfEmptyConfirmed=false;d.self=d.self===b.dataset.n?'':b.dataset.n;q('[data-key=self]').value=d.self;refresh();chirp();break;
 case 'revise':go(2);break;
 case 'expand':expanded=!expanded;summary();break;
 }
});
root.addEventListener('keydown',e=>{
 if(!layer.hidden){if(e.key==='Escape')dismiss();return}
 if(e.key!=='Enter'||e.target.tagName!=='INPUT')return;
 e.preventDefault();const inputs=all('.dh-fields input'),j=inputs.indexOf(e.target);if(j>=0&&j<inputs.length-1)inputs[j+1].focus();else advance();
});
const film=q('.dh-film'),play=q('.dh-play'),notes=q('.dh-notes');
const lines=WELCOME_SCENES;
const takes=all('[data-take]');
let firstScene=0,lastScene=4;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
let scene=-1,frame=0;
function drawFilm(ix){
 if(scene===ix)return;scene=ix;film.dataset.scene=ix;
 if(ix>=5)film.dataset.envelopes=ix<8?'desk':ix<12?'snack':'phone';
 else delete film.dataset.envelopes;
 film.toggleAttribute('data-intro',onTitle);
 showBackdrop(film,80,'--film2');
 takes.forEach(take=>take.classList.toggle('dh-current',Number(take.dataset.take)===ix));
 const box=q('.dh-captioning');box.classList.remove('dh-read');void box.offsetWidth;box.classList.add('dh-read');
 const intro=onTitle,second=firstScene===5;
 box.querySelector('h2').textContent=intro?(second?'День зарплаты с «Делишками»':'День зарплаты\n(до «Делишек»)'):lines[ix][0];
 box.querySelector('p').textContent=intro?(second?'Покажу, как работает метод конвертов.':''):lines[ix][1];
 const reply=q('.dh-current .dh-reply text');
 box.querySelector('span').textContent=reply?'Пёс отвечает. '+Array.from(reply.childNodes,n=>n.textContent).join(' '):'';
}
// The button reflects the user's choice. Autoplay may wait for a gesture.
const track=new Audio();
track.preload='auto';
const soundtracks=lines.map((_,ix)=>URL.createObjectURL(new Blob([welcomeSong(ix)],{type:'audio/wav'})));
const titleAudio=welcomeTitleSong();
const titleTrack=URL.createObjectURL(new Blob([titleAudio],{type:'audio/wav'}));
let playRequest=0,onTitle=true,waitingForGesture=false,titleLoop=null;
let planTrack=null,planTrackUrl=null;
function pausePlanMusic(){planTrack?.pause();}
function syncPlanMusic(){
 if(!sound||saving||document.hidden||story.hidden||!film.hidden||page<1){pausePlanMusic();return;}
 if(!planTrack){
  planTrack=new Audio();
  planTrackUrl=URL.createObjectURL(new Blob([welcomePlanSong()],{type:'audio/wav'}));
  planTrack.src=planTrackUrl;planTrack.loop=true;
 }
 if(planTrack.paused)planTrack.play().catch(()=>{});
}
function stopLoop(){
 if(titleLoop){titleLoop.stop();titleLoop.disconnect();titleLoop=null}
}
async function tryTitleLoop(request){
 // Some hosts allow Web Audio on entry even when media playback is unavailable.
 try{
   ac=ac||new(window.AudioContext||window.webkitAudioContext)();
   if(ac.state!=='running')return;
   const buffer=await ac.decodeAudioData(titleAudio.slice(0));
   if(request!==playRequest||ac.state!=='running')return;
   titleLoop=ac.createBufferSource();
   titleLoop.buffer=buffer;
   titleLoop.loop=true;
   titleLoop.connect(ac.destination);
   titleLoop.start();
   waitingForGesture=false;
 }catch{if(request===playRequest)stopLoop()}
}
function quiet(){
 playRequest++;
 waitingForGesture=false;
 stopLoop();
 track.pause();
}
function startMusic(restart=false){
 if(!sound||film.hidden||document.hidden)return;
 stopLoop();
 waitingForGesture=false;
 const request=++playRequest;
 const source=onTitle?titleTrack:soundtracks[scene];
 if(track.src!==source){
   track.pause();
   track.loop=onTitle;
   track.src=source;
 }else if(restart)track.currentTime=0;
 else if(track.ended)return;
 track.play().catch(()=>{
   if(request!==playRequest)return;
   waitingForGesture=true;
   if(onTitle)void tryTitleLoop(request);
 });
}
function updateSpeaker(){
 const speaker=q('.dh-audio'),enabled=sound;
 speaker.setAttribute('aria-pressed',String(enabled));
 speaker.setAttribute('aria-label',enabled?'Выключить музыку':'Включить музыку');
 notes.setAttribute('d',enabled?'M16 9q3 3 0 6m3-9q6 6 0 12':'M16 10l5 5m0-5-5 5');
}
function filmUI(){
 const label=onTitle?(firstScene===5?'Что такое метод конвертов?':'Начать мультик'):lines[scene][3];
 play.hidden=!onTitle&&WELCOME_AUTO_SCENES.has(scene);
 play.setAttribute('aria-label',label);
 play.innerHTML='<svg aria-hidden="true" width="'+(onTitle?42:28)+'" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 20h27m-12-12 12 12-12 12"/></svg>';
 q('.dh-prev').hidden=onTitle||scene===firstScene;
 q('.dh-skipfilm').hidden=scene===lastScene;
 q('.dh-exitfilm').hidden=!readOnly;
 bars.forEach((v,i)=>v.style.setProperty('--part',!onTitle&&i<=scene?1:0));
 updateSpeaker();
}
function stopFilm(){
 cancelAnimationFrame(frame);quiet();
 onTitle=false;film.removeAttribute('data-intro');film.hidden=true;go(firstScene===5?2:0);
 q('.dh-sound').setAttribute('aria-pressed',String(sound));q('.dh-waves').setAttribute('d',sound?'M16 9q3 3 0 6m3-9q6 6 0 12':'M16 10l5 5m0-5-5 5');
}
const bars=lines.map(()=>q('.dh-stripe').appendChild(document.createElement('i')));
function showChapter(second){
 firstScene=second?5:0;
 lastScene=second?lines.length-1:4;
 film.setAttribute('aria-label',second?'Метод конвертов':'Мультик о зарплате');
 q('.dh-skipfilm').textContent=second?'К расходам ›':'Сразу к вопросам ›';
 bars.forEach((v,i)=>{v.hidden=i<firstScene||i>lastScene});
}
function playChapter(second){
 if(second)shownEnvelopes=true;
 story.hidden=true;pausePlanMusic();film.hidden=false;host.scrollTop=0;
 showChapter(second);
 if(!second){showFrame(firstScene);return}
 onTitle=true;scene=-1;drawFilm(firstScene);filmUI();startMusic(true);
}
function showFrame(ix){
 cancelAnimationFrame(frame);
 if(ix>lastScene){stopFilm();return}
 if(ix<firstScene)return;
 if(onTitle){onTitle=false;scene=-1;}
 drawFilm(ix);filmUI();startMusic(true);
 if(ix<5)return;
 const start=performance.now(),duration=lines[ix][2],auto=WELCOME_AUTO_SCENES.has(ix);
 function animate(t){
   const elapsed=Math.min(duration,Math.max(0,t-start));
   paintEnvelopeBeat(takes[ix],ix,reduced.matches?duration:elapsed);
   if(elapsed<duration&&(auto||!reduced.matches))frame=requestAnimationFrame(animate);
   else if(auto&&!film.hidden&&scene===ix)showFrame(ix+1);
 }
 animate(start);
}
function retryAudio(e){
 if(!waitingForGesture||e.target.closest('button'))return;
 startMusic();
}
for(const event of ['pointerdown','touchend','keydown'])film.addEventListener(event,retryAudio,{passive:true});
film.addEventListener('click',e=>{
 const action=e.target.closest('button')?.dataset.go;
 if(!action){
   retryAudio(e);
   return;
 }
 e.stopPropagation();
 if(action==='exitfilm'&&readOnly){dispose();return}
 if(action==='skipfilm'){stopFilm();return}
 if(action==='music'){
   sound=!sound;
   if(sound)startMusic(track.ended);else quiet();
   updateSpeaker();return;
 }
 if(action==='prevfilm')showFrame(scene-1);
 else if(action==='playfilm'&&!play.hidden)showFrame(onTitle?firstScene:scene+1);
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
   pausePlanMusic();
   if(!film.hidden)quiet();
 }else if(!film.hidden)startMusic();
 else syncPlanMusic();
},{signal:events.signal});
document.body.append(host);
app.inert=true;
showChapter(false);story.hidden=true;drawFilm(0);filmUI();
if(demoStep==='rollover'||demoStep===3){
 onTitle=false;film.hidden=true;showTour(onTour(),demoStep===3?'birthdays':'rollover');
}else if(demoStep===1){
 onTitle=false;film.removeAttribute('data-intro');film.hidden=true;startFirstPlan();
}else if(Number.isInteger(demoStep)&&demoStep>=0&&demoStep<=6){
 onTitle=false;film.removeAttribute('data-intro');film.hidden=true;go(demoStep);
}else startMusic();
}

// Soft music-box loop for the opening screen. Mix at a lower
// level in the samples themselves so the user's device volume stays intact.
export function welcomeTitleSong(){
 const lead=[76,79,0,81,79,76,0,72, 74,77,0,79,77,74,0,0,
             72,76,0,79,81,79,0,76, 74,0,71,74,76,72,0,0];
 const chords=[[48,55,64],[45,52,60],[41,48,57],[43,50,59],
               [45,52,60],[41,48,57],[43,50,59],[48,55,64]];
 return welcomeAudio(32,(k,tone)=>{
   const [bass,fifth,third]=chords[Math.floor(k/4)];
   if(k%4===0)tone(bass,.69,.048);
   if(k%4===2){tone(fifth,.49,.024);tone(third,.49,.021,'sine',0,.045)}
   if(lead[k]){
     tone(lead[k],.52,.042);
     tone(lead[k]+12,.22,.009,'sine',0,.016);
   }
 },.3125);
}

// A slow, quiet variation on the title's music-box harmony, only for the plan form.
function welcomePlanSong(){
 const chords=[[48,55,64,67],[45,52,60,64],[41,48,57,64],[43,50,59,62],
               [48,55,64,67],[40,47,55,62],[41,48,57,60],[43,50,59,62]];
 const phrase=[76,0,79,0, 76,0,72,0, 74,0,72,0, 71,0,0,0,
               76,0,79,0, 74,0,71,0, 72,0,69,0, 71,0,0,0];
 return welcomeAudio(32,(k,tone)=>{
   const [root,fifth,third,upper]=chords[k>>2];
   if(k%4===0){tone(root,1.30,.025);tone(third,.98,.014,'sine',0,.085);}
   if(k%4===2){tone(fifth,1.27,.018);tone(upper,.86,.011,'sine',0,.065);}
   if(phrase[k]){tone(phrase[k],.70,.022);tone(phrase[k]+12,.35,.004,'sine',0,.025);}
 },60/76);
}

// An in-memory PCM track also works offline and needs no external requests.
export function welcomeSong(ix=0){
 const duration=WELCOME_SCENES[ix][2]/1000;
 if(ix<5)return welcomeAudio(WELCOME_BEATS,(k,tone)=>welcomeBeat(ix*WELCOME_BEATS+k,tone),3/WELCOME_BEATS,duration-3);
 const offset=(WELCOME_STARTS[ix]-WELCOME_STARTS[5])/250;
 return welcomeAudio(duration*4,(k,tone)=>envelopeBeat(offset+k,tone),.25);
}
function envelopeBeat(k,tone){
 const roots=[48,45,41,43,48,45,41,43,48,45,41,43,43,48,48];
 const tune=[76,79,0,81,79,0,76,72, 76,0,72,76,69,72,0,0,
             77,81,0,79,76,0,72,69, 71,74,0,76,79,74,0,0];
 const n=tune[k%32];
 if(k%4===0)tone(roots[k>>3],.65,.115,'triangle');
 if(k%4===2)tone(roots[k>>3]+7,.43,.075);
 if(n&&k<116)tone(n,.39,.084);
 if([10,13,16,19].includes(k))tone(68,.08,.096,'triangle',-9);
 if([22,25,28,31,102].includes(k)){
   tone(88,.27,.12);tone(95,.25,.07,'sine',0,.055);
 }
 if(k>=43&&k<=47)tone(85-(k-43)*2,.1,.065,'triangle',-3);
 if(k===54){tone(54,.13,.16,'triangle',-7);tone(62,.12,.12,'triangle',-9,.11)}
 if([82,85,89].includes(k))tone(74,.25,.068,'sine',10);
 if(k===104||k===116)[72,76,79,84].forEach((note,i)=>tone(note,.59,.074,'sine',0,i*.09));
}
function welcomeAudio(beats,score,step,tailSeconds=0){
 const rate=24000;
 const samples=new Float32Array(Math.round(rate*(beats*step+tailSeconds)));
 for(let k=0;k<beats;k++){
   score(k,(note,length,volume,kind='sine',slide=0,delay=0)=>{
     const start=Math.round((k*step+delay)*rate);
     const hz=440*2**((note-69)/12);
     let phase=0;
     for(let i=0;i<length*rate&&start+i<samples.length;i++){
       const t=i/rate;
       phase+=hz/rate*(slide?2**(slide*Math.min(1,t/(.85*length))/12):1);
       const wave=kind==='triangle'?1-4*Math.abs(phase-Math.floor(phase+.5)):Math.sin(2*Math.PI*phase);
       const envelope=Math.min(1,t/.009)*(1-t/length)**2;
       samples[start+i]+=wave*volume*envelope;
     }
   });
 }
 // Avoid a click if the last note extends past the end of a scene.
 for(let i=0;i<rate*.025;i++)samples[samples.length-1-i]*=i/(rate*.025);
 const data=new ArrayBuffer(44+samples.length*2),view=new DataView(data);
 function tag(offset,text){for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i))}
 tag(0,'RIFF');view.setUint32(4,data.byteLength-8,true);tag(8,'WAVEfmt ');
 view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
 view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);
 view.setUint16(32,2,true);view.setUint16(34,16,true);
 tag(36,'data');view.setUint32(40,samples.length*2,true);
 for(let i=0;i<samples.length;i++)view.setInt16(44+2*i,Math.round(27500*Math.tanh(4*samples[i])),true);
 return data;
}
function welcomeBeat(k,tone){
 const part=Math.floor(k/WELCOME_BEATS),j=k%WELCOME_BEATS;
 const song=[
 [76,0,79,81,0,79,76,0,72,76,0,79,83,0,84,0],
 [72,0,72,0,76,77,79,0,81,0,79,76,74,0,72,0],
 [76,79,84,0,83,79,74,0,76,0,79,0,0,0,79,0],
 [67,72,76,0,79,0,76,79,81,0,84,0,79,0,84,0],
 [67,0,0,0,65,0,0,0,62,0,0,0,0,0,0,0]
 ];
 const bass=[48,52,53,55,53,57,50,55,48,55,48,55,53,55,48,48,48,46,43,0][Math.floor(k/4)];
 if(j%4===0&&bass)tone(bass,.36,.15,'triangle',-1);
 if(part!==4&&j%4===2){tone(bass+12,.18,.045,'triangle');tone(bass+19,.21,.046,'triangle')}
 if(song[part][j])tone(song[part][j],part===4?.62:.28,.09,part===4?'triangle':'sine',part===4?-6:0);
 if(k===1){tone(91,.36,.055);tone(96,.35,.045,'sine',0,.08)}
 if(k===16)tone(53,.5,.13,'triangle',18);
 if(k===43){tone(91,.06,.085,'triangle',-22);tone(84,.09,.07,'triangle',-25,.09)}
 if(k===48)tone(63,.31,.08,'sine',17);
 if(k===62){tone(76,.36,.08);tone(72,.36,.08)}
 if(k===76){tone(78,.17,.1,'sine',4);tone(82,.42,.09,'sine',-9,.13)}
}
