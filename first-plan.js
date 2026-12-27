// Resolve a chosen day to the nearest actual date, without guessing a month or
// inventing a day that does not exist in a short month.
export function nextPayDateForDay(day,now=new Date()){
  const n=Number(day);
  if(!Number.isInteger(n)||n<1||n>31)return '';
  for(let offset=0;offset<3;offset++){
    const month=new Date(now.getFullYear(),now.getMonth()+offset,1,12);
    const date=new Date(month.getFullYear(),month.getMonth(),n,12);
    if(date.getMonth()!==month.getMonth()||date<new Date(now.getFullYear(),now.getMonth(),now.getDate(),0))continue;
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }
  return '';
}
// Zero cash is not evidence that there are no bills. Keep the question
// sequence stable so every first-run plan explicitly considers payments.
const FIRST_PLAN_ORDER=Object.freeze([6,2,5,0,3,1]);
export function firstPlanStepAfter(step,editing=false){
  return editing||!FIRST_PLAN_ORDER.includes(step)?4:FIRST_PLAN_ORDER[FIRST_PLAN_ORDER.indexOf(step)+1]??4;
}
export function firstPlanStepBefore(step,editing=false){
  return editing?4:step===4?FIRST_PLAN_ORDER.at(-1):FIRST_PLAN_ORDER[FIRST_PLAN_ORDER.indexOf(step)-1];
}
export function fitFirstPlanAmount(el){
  const field=el.closest('.first-amount-field'),mirror=field?.querySelector('.first-amount-mirror');
  if(!field||!mirror)return;
  mirror.textContent=el.value||'0';
  field.dataset.length=String(Math.max(1,el.value.length));
  field.style.width=(mirror.offsetWidth+12)+'px';
}
// First-run questions are temporary. Only the final confirmation writes the plan.
export function mountFirstPlan(container,{accept,backToName,skip,readOnly}){
const root=container.attachShadow({mode:'open'});
const style=document.createElement('style');
style.textContent=`*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
:host{--pink:#ffb6de;--txt:#fff8ff;--muted:#c9bdd0;--card:#2d2436;--edge:#48384f;--bg:#19131f;--green:#a4e7ca;--gold:#ffdb91;--dark:#391f33}
main{margin:0;color:#362739;background:#f4eff4;font:16px/1.26 ui-rounded,"SF Pro Rounded",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:-.25px;height:calc(100dvh / var(--app-ui-zoom,1));background-image:radial-gradient(#e2dce4 .8px,transparent 1px);background-size:18px 18px}
button,input{color:inherit;letter-spacing:inherit;font:inherit;border:0;background:none;margin:0;padding:0;min-width:0}
button{cursor:pointer;transition:filter .15s,transform .15s;display:flex;align-items:center;justify-content:center;gap:7px}
button:hover{filter:brightness(1.09)}button:active{transform:scale(.975)}
button:focus-visible,input:focus-visible{outline:2px solid #bc87ee;outline-offset:1px}
.nav button{color:#73657a;font-size:13px;border-radius:24px;padding:5px 12px}.nav .active{background:#f8d3e6;color:#702c51}
svg,img{flex-shrink:0;vertical-align:middle;pointer-events:none}svg{display:block}
.top{display:flex;align-items:center;justify-content:space-between;height:44px;margin:0 21px;flex-shrink:0;position:relative}
.top .step{margin:auto;position:absolute;inset:0;width:114px;height:5px;display:flex;gap:5px}
.step i{background:#403449;flex:1;border-radius:10px}.step i.on{background:var(--pink)}
.text{font-size:16px;color:var(--pink);font-weight:600;gap:3px}.back{color:var(--pink);gap:1px;margin-left:-6px;font-weight:580}
.content{padding:0 20px 10px;overflow:auto;flex:1;scrollbar-width:none;overscroll-behavior:contain}
.content::-webkit-scrollbar{display:none}.foot{padding:10px 20px 33px;flex-shrink:0}
h1,h2,h3,p{margin:0}h1{font-size:32px;line-height:1.08;letter-spacing:-1.1px;font-weight:780;margin:17px 0 11px}h2{font-size:21px;letter-spacing:-.5px;margin:23px 0 12px;font-weight:725}h3{font-size:18px;line-height:1.16;font-weight:680;letter-spacing:-.3px}
p,small,.muted{color:var(--muted)}p{font-size:16px;line-height:1.36}small{font-size:14px;font-weight:460;display:block;line-height:1.25;margin-top:4px}
.row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;justify-content:flex-start}.grow{flex:1;min-width:0}.between{display:flex;align-items:center;justify-content:space-between;gap:6px}
.primary,.secondary{width:100%;height:57px;background:var(--pink);color:var(--dark);border-radius:21px;font-weight:720;font-size:18px}.secondary{background:#453048;color:var(--pink)}
.hero{display:grid;place-items:center;position:relative;height:clamp(85px,calc(var(--height) - 687px),173px);isolation:isolate}
.hero:before{content:'';position:absolute;inset:-40% -8%;background:radial-gradient(closest-side,#75375a88,transparent);z-index:-1}
.hero .mascot{height:100%;position:absolute;bottom:0;filter:drop-shadow(0 6px 6px #0e051035)}
.hero .coin{position:absolute;height:34%;top:14%;left:17%;transform:rotate(-25deg)}.hero .coin.right{height:27%;left:auto;top:58%;right:18%;transform:rotate(21deg)}
.spark{position:absolute;color:var(--gold);font-size:24px}.s1{top:5%;right:21%}.s2{bottom:8%;left:21%;color:var(--pink);font-size:16px}
.intro{text-align:center}.intro h1{margin:8px 0}.choices{display:grid;gap:10px;margin-top:22px}
.choice{padding:14px 15px 14px 12px;min-height:80px;background:var(--card);border-radius:23px;border:1.6px solid transparent;text-align:left;gap:12px}
.choice.sel{border-color:var(--pink);background:#462b43}.choice img{width:49px;height:49px;object-fit:contain}.choice h3{font-size:17.5px}
.radio,.check{width:24px;height:24px;border:2px solid #796987;border-radius:100%;display:grid;place-items:center;flex-shrink:0}.sel .radio,.check.on{background:var(--pink);color:var(--dark);border-color:var(--pink)}
.pane{background:var(--card);border-radius:24px;padding:0 17px;margin:12px 0}
.pane>.row{min-height:67px}.pane>.row+.row{border-top:1px solid var(--edge)}
.money{background:linear-gradient(112deg,#4b3149,#392941);padding:19px;border-radius:25px;margin:22px 0 17px;position:relative;overflow:hidden}
.money>img{position:absolute;width:82px;right:8px;top:9px;transform:rotate(8deg)}
.money .amount{font-size:42px;width:100%;max-width:225px;field-sizing:content;min-width:38px;letter-spacing:-1.6px;line-height:1.24;font-weight:750;color:#fff}
.money label{display:flex;align-items:baseline;color:var(--pink);font-weight:650;gap:7px;font-size:20px;margin-top:8px}
.pink{color:var(--pink)}.grn{color:var(--green)}.gold{color:var(--gold)}
.money small{margin-top:8px}.ico{width:38px;height:38px;object-fit:contain}.value{width:100px;color:var(--pink);font-weight:670;text-align:right;font-size:18px}
.line{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:12px 0;font-size:16px}
.sum{padding:18px;background:#412c43;border-radius:24px;margin-top:20px}
.big{font-size:38px;letter-spacing:-1.2px;font-weight:750;margin:4px 0}.sum .big{font-size:34px}
.check{border-radius:8px;width:23px;height:23px}.listrow{display:flex;align-items:center;gap:14px;min-height:62px}.listrow+.listrow{border-top:1px solid var(--edge)}
.listrow button{justify-content:flex-start;text-align:left;gap:12px;font-weight:620;min-height:48px}
.listrow .edit{font-weight:560;font-size:16px;color:var(--muted);gap:5px}
.add{justify-content:flex-start;color:var(--pink);font-weight:620;gap:10px;min-height:50px;width:100%}
.scale{display:flex;gap:4px;height:8px;border-radius:12px;overflow:hidden;margin:12px 0 14px}.scale i{background:var(--pink);border-radius:8px}.scale i+i{background:var(--gold)}
.veil{position:absolute;inset:0;background:#100713ad;z-index:5;display:flex;align-items:flex-end}
.sheet{width:100%;background:#302638;border-radius:34px 34px 0 0;padding:12px 20px 38px;max-height:92%;overflow:auto;animation:up .19s ease-out}
.sheet:before{content:'';display:block;width:45px;height:5px;border-radius:8px;background:#786a82;margin:0 auto 15px}
.sheet h2{margin:8px 0 12px;font-size:25px}.sheet p{margin-bottom:20px}.sheet .pane,.sheet .field{background:#43354d}.field{width:100%;padding:16px;margin:8px 0;border-radius:18px;font-size:18px;color-scheme:dark}.sheet .primary{margin-top:18px}
.close{width:34px;height:34px;border-radius:100%;background:#493c51}
@keyframes up{from{transform:translateY(25px);opacity:.2}}
.compact .status{height:50px}.compact .island{top:9px;height:32px}.compact h1{margin-top:9px;font-size:30px}
.compact .choices{margin-top:16px;gap:8px}.compact .choice{min-height:69px;padding:9px 12px}.compact .choice img{width:45px;height:45px}
.compact .foot{padding:8px 20px 29px}.compact .primary{height:53px}.compact .money{margin:14px 0 11px;padding:15px}
.compact h2{margin:16px 0 9px}.compact .pane>.row{min-height:60px}.compact .sum{margin-top:14px;padding:14px 16px}.compact .listrow{min-height:55px}.compact .line{margin:8px 0}
@media(min-width:950px){header{padding:16px 0;flex-direction:row}.bar button{padding:10px 25px}.nav{display:none}}
@media(max-height:700px){header{gap:4px;padding:6px 0}.bar button{padding:6px 14px}.nav button{padding:4px 10px}main{padding-bottom:5px}}
@media(max-width:365px){.bar button{padding-inline:10px}.nav button{padding-inline:8px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
.money .amount{width:3ch;max-width:175px}
.money .amount::placeholder,.value::placeholder{color:#e2c9de;opacity:.85}
.money label{gap:5px}.money>img{width:76px;right:13px;top:10px}
.hero:before{inset:-10% 1%;background:radial-gradient(closest-side,#ae51714a,transparent)}
.hero .mascot{filter:drop-shadow(0 6px 6px #0e051035)}
.compact .hero{height:clamp(94px,calc(var(--height) - 591px),160px)}
.compact .sum .big{font-size:32px}
.compact .scale{margin:8px 0 9px}
.compact .sum p,.compact .content>p{font-size:15.5px}
.compact .listrow{min-height:51px}
.compact .money{padding:14px 16px}
.compact .money small{margin-top:5px}
.compact .pane>.row{min-height:57px}
.compact .pane{margin:10px 0}
.compact .sum{margin-top:10px}
.compact .content{padding-bottom:4px}
.compact .listrow button{min-height:43px;overflow-wrap:anywhere}
.listrow .edit{white-space:nowrap;flex-shrink:0}
.compact .intro h1{margin-top:5px}
.compact .modline{min-height:70px}
.focused .caption b{background:#ffcee6;color:#702c51}
.quick{border-radius:18px;background:var(--card);padding:12px;margin:9px 0;text-align:left}
.dock{display:flex;gap:14px;overflow:auto;align-items:center;padding:10px;background:var(--card);border-radius:24px;margin-top:12px}
.dock button{flex-direction:column;gap:2px;white-space:nowrap;font-size:13px}
.dock img{width:39px;height:39px;object-fit:contain}
.sheet .pane{padding:0 15px}
@media(min-width:950px){.focused .phone{box-shadow:inset 0 0 0 1px #89828b,0 0 0 1px #1a161b,0 18px 34px -9px #9543773d,0 4px 7px #30203220}}
.dock{justify-content:space-around;justify-content:safe space-around;margin:0;padding:7px 10px}.dock button{flex-shrink:0;min-width:72px;height:53px;justify-content:space-between}.dock button svg{margin:4px 0;color:var(--pink)}.dock img{width:34px;height:34px}.dock button{font-size:12px}
.wrap{overflow:clip;overflow-clip-margin:42px}
.flow{display:flex;flex-direction:column;text-align:center;padding:0 23px 4px;gap:12px}
.flow>*{flex-shrink:0}.flow h1,.compact .flow h1{font-size:30px;margin:0;letter-spacing:-.8px;line-height:1.09}
.flow p,.compact .flow>p{font-size:16px;line-height:1.3}
.flow .hero,.compact .flow .hero{margin:0 auto;width:280px;height:clamp(99px,calc(var(--height) - 621px),175px);flex:1 0 auto;max-height:184px}
.pose{height:100%;aspect-ratio:1;background-repeat:no-repeat;background-size:300% 300%}
.flow .hero .coin{left:10%;height:34%}.flow .hero .coin.right{left:auto;right:9%;height:27%}
.flow .hero .s1{right:13%}.flow .hero .s2{left:14%}
.cashbox{display:flex;gap:9px;justify-content:center;align-items:baseline;color:var(--pink);border:1.5px solid transparent;min-height:77px;border-radius:22px;background:#312539;padding:8px 12px;font-size:20px;cursor:text}
.cashbox.current{background:#402b40;border-color:#ab7398}
.cashbox input{text-align:center;background:none;font-weight:720;color:#fff;caret-color:var(--pink);letter-spacing:-.6px;max-width:245px;outline:none}
.cashbox input::placeholder{color:#d9bdcf;opacity:1}.cashbox.mini{align-items:center;font-size:17px;min-height:58px;text-align:left;gap:9px}
.mini .ico{width:37px;height:37px}.mini input{max-width:135px;text-align:right}.mini b.grow{color:var(--txt)}.pair{display:grid;gap:9px}
.pad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:auto}
.key{border-radius:17px;font-size:25px;font-weight:550;height:clamp(44px,calc(10px + var(--height)*.05),56px);background:#302638}
.key:nth-child(10),.key:last-child{background:transparent;color:var(--pink)}
.key:active{background:#764964}.foot .primary:disabled{opacity:.52;cursor:default}
.flow.f1 .hero{max-height:135px}
.f2,.f4{text-align:left;padding-top:16px}
.f2{text-align:center}.payday-picker{display:grid;gap:12px;width:100%;margin:16px 0 0;padding:20px 16px 17px;background:#302638;border-radius:26px;text-align:center}.payday-picker>span{font-size:15px;color:var(--muted);font-weight:550}.payday-choice{position:relative;display:grid;place-items:center}.payday-choice select{appearance:none;-webkit-appearance:none;width:100%;min-height:76px;color:#fff7ff;text-align:center;text-align-last:center;font-size:34px;font-weight:720;letter-spacing:-.7px;border:1px solid #ab7398;border-radius:22px;background:#402b40;padding:10px 38px;cursor:pointer}.payday-choice>svg{position:absolute;right:13px;transform:rotate(90deg);pointer-events:none;color:var(--pink)}.payday-picker small{font-size:14px;color:var(--pink)}
.calendar{border-radius:26px;background:var(--card);padding:19px 13px;margin-top:12px;text-align:center}
.calendar h3:first-letter{text-transform:uppercase}.calendar .between{padding:0 6px;margin-bottom:12px}
.dates{display:grid;grid-template-columns:repeat(7,1fr);align-items:center;justify-items:center;gap:5px 0}
.dates small{margin:5px 0;color:var(--muted)}
.dates button,.dates span{font-size:17px;width:40px;height:40px;display:grid;place-items:center;border-radius:50%}
.dates button{font-weight:620}.dates span{color:#918499}.dates .today{color:var(--pink);border:1px solid #915976}
.dates .chosen{background:var(--pink);color:var(--dark)}.dates button:hover{box-shadow:0 0 0 1px var(--pink)}
.later{width:100%;padding:0 0 15px}
.f4 .sum{margin:7px 0 0}.f4 .recap-note{color:var(--muted);font-size:13px;margin:0 2px 6px}.recap .ico{width:27px;height:27px}.recap .row{gap:9px}.recap .row b{font-size:16px}
.compact .flow{gap:9px}.compact .flow .hero{max-height:121px}
.compact .flow.f1 .hero{max-height:103px}.compact .flow h1{font-size:28px}.compact .flow p{font-size:15px}
.compact .key{height:44px}.compact .pad{gap:6px}.compact .cashbox{min-height:68px;padding:4px 13px}.compact .cashbox.mini{min-height:54px}
.compact .calendar{margin-top:5px;padding:14px 12px}.compact .dates{gap:2px 0}

html,main,main,.stage{width:100%;height:100%;padding:0;margin:0;overflow:hidden}
main{background:var(--bg);color:var(--txt)}
main{display:block}
.stage{display:flex;align-items:stretch;gap:0;position:relative;flex-direction:column}
.foot,.compact .foot{padding-bottom:8px}
.sheet{padding-bottom:20px}
.flow .hero{max-height:166px}
.f1 .hero{max-height:125px}
.catalog{padding-bottom:20px;mask-image:none}
@media(max-width:390px){.flow h1{font-size:27px}.flow p{font-size:15px}.dates button,.dates span{width:37px;height:37px}.banner p{max-width:171px}.scene{right:-13px}.recap .row{font-size:15px}}
@media(max-height:650px){.compact .flow .hero{height:65px;max-height:70px}.compact .flow h1{font-size:25px}.compact .flow{gap:6px}.compact .key{height:40px}}
.flow h1,.flow p{text-wrap:balance}
.flow h1.long{font-size:27px}.flow.f1 .hero{max-height:105px}
.flow.f0 .hero,.flow.f3 .hero{max-height:145px}
.flow .hero{min-height:80px;flex-shrink:1}
.flow.f2 h1,.flow.f2 p,.flow.f4 h1{text-wrap:pretty}
@media(max-width:390px){.flow h1.long{font-size:25px}}
.fromPig{border-top:1px solid #73506c;margin-top:15px;padding-top:10px}
.savingsLine{gap:7px;min-height:38px;font-size:16px}
.savingsLine img{width:29px;height:29px}
.savingsLine b,.used b,.transfer b{white-space:nowrap}
.savingsLine svg{color:var(--pink)}
.take{width:100%;margin-top:11px;background:var(--pink);color:var(--dark);padding:13px 10px;border-radius:16px;font-weight:720;font-size:16px}
.used{padding-top:8px;color:var(--muted);font-size:15px}
.undo{font-size:15px;margin-top:13px}
.transfer .between{padding:14px 0}
.transfer .between+.between{border-top:1px solid #695272}
.transfer .between:nth-child(3){font-weight:620;color:#ffcae8}
.transfer .between:nth-child(4){color:var(--gold)}
.decline{margin:18px auto 3px}
.f4 .small{font-size:15px}
.f4 .sum{padding:16px}
.f4 .recap>.row{min-height:59px}
.sheet h2{max-width:305px}
.flow.f6{padding-top:36px;gap:22px}
.flow.f6 .hero{max-height:202px;min-height:145px;flex:0 0 202px}
.answers{display:grid;gap:12px;padding-top:8px}
.answers .choice{padding:15px 13px;gap:13px;min-height:92px}
.answers .choice img{width:47px;height:47px}
.answers .choice h3{font-size:20px}
.answers .choice small{font-size:15px;text-wrap:pretty}
.answers .choice svg{color:var(--pink)}
@media(max-height:710px){.flow.f6{padding-top:10px;gap:16px}.flow.f6 .hero{flex-basis:146px}}
@media(max-width:390px){.recap .row{font-size:14px;gap:6px}.recap .row b{font-size:14px}.recap .ico{width:22px;height:22px}}

:host{display:block;position:absolute;inset:0;color-scheme:dark;background:var(--bg);z-index:10}
main{width:100%;height:100%;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);background:var(--bg);color:var(--txt);font:16px/1.26 ui-rounded,"SF Pro Rounded",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.stage{margin:auto;max-width:460px;max-height:920px}
.stage .primary{background:var(--pink);color:var(--dark);font-size:18px;font-weight:720}
.stage .text,.stage .back{color:var(--pink)}
.stage .answers button{justify-content:flex-start}
.stage .pad .key{background:var(--card);font-size:25px}
.stage .pad .key:nth-child(10),.stage .pad .key:last-child{background:none;color:var(--pink)}
.stage button:active{filter:brightness(.85)}
.stage .take{background:var(--pink);color:var(--dark);padding:13px;font-weight:680}
.stage .calendar .chosen{background:var(--pink);color:var(--dark)}
.stage .calendar button{font-size:17px}
.stage .cashbox input{font-weight:720;color:white}
/* Measure the real digits, not the width of an assumed character. This is
   the same sizing technique used for the Plan B money fields. */
.stage .first-amount-field{position:relative;display:inline-flex;flex:none;align-items:baseline;max-width:76%;min-width:3ch;font:720 48px/1.26 ui-rounded,"SF Pro Rounded",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.6px}
.stage .first-amount-field:is([data-length="6"],[data-length="7"],[data-length="8"]){font-size:clamp(24px,6.1vw,36px)}
.stage .first-amount-field:is([data-length="9"],[data-length="10"],[data-length="11"]){font-size:clamp(19px,5vw,28px)}
.stage .first-amount-mirror,.stage .first-amount-field input{white-space:pre;box-sizing:border-box;font:inherit;font-variant-numeric:tabular-nums;letter-spacing:inherit;padding:0 10px;min-width:0}
.stage .first-amount-mirror{position:absolute;width:max-content;max-width:none;inset:auto;visibility:hidden;pointer-events:none}
.stage .first-amount-field input{width:100%;min-width:0;max-width:none;padding:0 6px;border:0;text-align:center;appearance:none;-webkit-appearance:none;display:block}
.stage .foot{padding-bottom:12px}
.stage .leave{margin-left:auto;font-size:15px}
.stage .leave.replay-exit{width:44px;height:44px;min-height:44px;padding:0;flex-shrink:0;border:1px solid currentColor;border-radius:50%}
.stage .close{background:#493c51}
.stage [role=alert]{padding:6px;color:var(--gold);text-align:center}
`;
const main=document.createElement('main');
root.append(style,main);
const art={"pig": "./assets/mascot/pig.webp?v=2", "reactions": "./assets/mascot/reactions.webp?v=4", "wallet": "./assets/board/wallet.png", "coin": "./assets/board/coin.png", "card": "./assets/board/card.png", "book": "./assets/board/book.png"};
const incomeStep=6,expectedStep=5
function payQuestion(steady=data.steady){
 if(steady===true)return ['Какого числа следующая выплата?','Выбери число ближайшей зарплаты или аванса.']
 if(steady===false)return ['Какого числа ждёшь выплату?','Выбери примерное число или пропусти этот шаг.']
 return ['Какого числа следующая выплата?','Можно выбрать число или нажать «Пока не знаю».']
}
function stability(){
 const pick=(yes,title,sub,icon)=>btn('steady:'+Number(yes),`${pic(icon)}<div class="grow"><h3>${title}</h3><small>${sub}</small></div>${data.steady===yes?ic('tick',22):ic('next',20)}`,'row choice '+(data.steady===yes?'sel':''))
 return frame(`${figure('50% 50%')}${promptText()}<div class="answers">${pick(true,'Да','Деньги приходят регулярно','wallet')}${pick(false,'Нет','Доход меняется или его пока нет','coin')}</div>`,'','')
}

let editOnly=false,beforeEdit=null
const forward=()=>firstPlanStepAfter(step,editOnly)
const previous=()=>firstPlanStepBefore(step,editOnly)
function wording(s=step){
 if(s===incomeStep)return ['У тебя есть стабильный заработок?','']
 if(s===2)return payQuestion()
 if(s===expectedStep)return ['Сумма ожидаемой выплаты', 'Укажи примерную сумму следующей зарплаты или выплаты. Эти деньги пока не входят в доступный баланс.']
 const d=data.date?dateText(data.date):''
 const copy=[
 ['Сколько денег есть сейчас?','Только деньги, которые уже у тебя на руках или на картах. Не включай будущую зарплату и накопления.'],
 ['Сколько уже в копилке?','Только отдельные накопления. Деньги на руках и будущую зарплату сюда не добавляй. Если накоплений нет, пропусти этот шаг.'],
 null,
 [d?`Сколько денег нужно на платежи до ${d}?`:'Сколько денег нужно на ближайшие платежи?','Учти только то, что ещё нужно оплатить. Например, аренду и интернет.'],
 [d?`План до ${d}`:'Твой бюджет','']
 ]
 if(s===1&&allocated())return ['Сколько денег было в копилке до расчёта?', 'Укажи всю сумму, включая деньги, которые пойдут на оплату счетов.']
 return copy[s]
}
function promptText(){
 const [question,hint]=wording()
 return `<h1 class="${question.length>37?'long':''}">${question}</h1>${hint?`<p>${hint}</p>`:''}`
}
function editStep(i){
 beforeEdit={...data}
 editOnly=true
 go(i)
}
function endEdit(cancel=false){
 if(!cancel)data.confirmed=allocated()
 if(cancel&&beforeEdit)Object.assign(data,beforeEdit)
 beforeEdit=null
 editOnly=false
}
function cta(){
 if(editOnly)return 'Готово'
 if(step===expectedStep&&!data.expected)return 'Пока не знаю'
 if(step===1&&!data.saved)return 'Пропустить'
 if(step===3&&!cents('due'))return 'Платежей нет'
 return forward()===4?'Показать план':'Дальше'
}
function frame(content,action='next',title=cta(),extra=''){
 const progress=FIRST_PLAN_ORDER
 const index=(step<4||step===incomeStep||step===expectedStep)&&!editOnly?`<div class="step">${progress.map((s,i)=>`<i class="${i<=progress.indexOf(step)?'on':''}"></i>`).join('')}</div>`:''
 return `<div class="top">${previous()!=null?btn('previous',ic('back',23)+'Назад','back'):btn('name',ic('back',23)+'Назад','back')}${index}${btn('leave',readOnly?ic('close',22):'Позже',readOnly?'text leave replay-exit':'text leave',readOnly?'Выйти из туториала':'')}</div><div class="content flow f${step}">${content}</div>${action?`<div class="foot">${extra}${btn(action,title,'primary')}</div>`:''}`
}
function ask(){
 if(step===incomeStep)return stability()
 if(step===expectedStep)return frame(`${figure('50% 50%')}${promptText()}${field('expected')}${keys()}`)
 if(step===0)return frame(`${figure()}${promptText()}${field('cash')}${keys()}`)
 if(step===1)return frame(`${figure('0% 0%')}${promptText()}${field('saved')}${keys()}`)
 if(step===2)return payDayPicker()
 if(step===3)return frame(`${figure('100% 50%')}${promptText()}${field('due')}${keys()}`)
 return plan()
}

const paths={plus:'M12 5v14M5 12h14',tick:'m5 12 4 4 10-10',back:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',close:'M6 6l12 12M6 18 18 6',date:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h2m4 0h2m-8 3h2',grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 14v6m-3-3h6',star:'M10 3Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 3ZM18 2v6m-3-3h6',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',pen:'M4 16 16 4l4 4L8 20H4zM14 6l4 4',clock:'M12 3a9 9 0 1 0 .1 0M12 7v5l3 2'}
const ic=(k,n=20)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const pic=(name,cl='ico')=>`<img class="${cl}" src="${art[name]}" alt="">`
const btn=(a,t,c='',label='')=>`<button type="button" class="${c}" data-act="${a}" ${label?`aria-label="${label}"`:''}>${t}</button>`
const num=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:2})
const rub=v=>num(v)+' р.'
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let step=6, sheet=null, focus=null
const data={steady:null,cash:'',date:'',expected:'',saved:'',confirmed:0,due:''}
const now=new Date()
const dateText=d=>d?new Date(d+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'}):'Пока не знаю'
const cents=k=>Math.round(Number(String(data[k]).replace(',','.'))*100)
const money=k=>rub(cents(k)/100)

const labels={cash:'Деньги на картах и наличными',saved:'Копилка',due:'Сумма предстоящих платежей',expected:'Ожидаемая сумма следующей выплаты'}
function figure(which='pig'){
 return `<div class="hero">${which==='pig'?pic('pig','mascot'):`<div class="pose" style="background-image:url(${art.reactions});background-position:${which}"></div>`}${pic('coin','coin')}${pic('coin','coin right')}<span class="spark s1">✦</span><span class="spark s2">✦</span></div>`
}
function field(key){
 const v=data[key]
 return `<label class="cashbox ${focus===key?'current':''}"><span class="first-amount-field"><span class="first-amount-mirror" aria-hidden="true">${esc(v||'0')}</span><input type="text" autocomplete="off" inputmode="none" data-key="${key}" maxlength="11" aria-label="${labels[key]}" value="${esc(v)}" placeholder="0"></span><b>BYN</b></label>`
}
const keys=()=>`<div class="pad">${[1,2,3,4,5,6,7,8,9,',',0,'erase'].map(x=>btn('key:'+x,x==='erase'?'<svg width="28" height="23" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M10 3H24Q26 3 26 5V19Q26 21 24 21H10L2 12ZM13 9L19 15M13 15L19 9"/></svg>':x,'key',x==='erase'?'Стереть':String(x))).join('')}</div>`
function payDayPicker(){
 const selected=data.date?Number(data.date.slice(-2)):0
 const options=Array.from({length:31},(_,i)=>`<option value="${i+1}"${selected===i+1?' selected':''}>${i+1}</option>`).join('')
 return frame(`${figure('50% 50%')}${promptText()}<label class="payday-picker"><span>Число месяца</span><div class="payday-choice"><select data-payday aria-label="Число следующей выплаты"><option value="" disabled${selected?'':' selected'}>Выбрать</option>${options}</select>${ic('next',22)}</div><small>${data.date?'Ближайшая выплата: '+esc(dateText(data.date)):'Покажем ближайшую дату'}</small></label>`,data.date?'next':'unknown',data.date?cta():'Пока не знаю',data.date?btn('unknown','Пока не знаю','text later'):'')
}

function plan(){
 const lines=[['cash','wallet','Деньги сейчас',0],['due','book','Предстоит оплатить',3],['saved','coin','В копилке',1],['date','clock','Дата выплаты',2],['expected','wallet','Ожидаемая выплата',expectedStep]]
 const rows=lines.filter(([k])=>k!=='saved'||!shortage()||!cents(k)).map(([k,img,label,i])=>btn('edit:'+i,`${k==='date'?ic('date',23):pic(img)}<span class="grow">${label}</span><b>${k==='date'?(data.date?dateText(data.date):'Не указана'):(k==='expected'&&!data.expected?'Не указана':money(k))}</b>${ic('next',16)}`,'row')).join('')
 return frame(`${promptText()}${result()}<div class="pane recap">${rows}</div><p class="recap-note">Ожидаемая выплата не включена в бюджет до её получения.</p>`,'finish',readOnly?'Завершить просмотр':'Сохранить план')
}


// Only confirmed savings can be applied. Changes can reduce this amount but never raise it.
const shortage=()=>Math.max(0,cents('due')-cents('cash'))
const savingsLimit=()=>Math.min(shortage(),cents('saved'))
const allocated=()=>Math.min(data.confirmed,savingsLimit())
const savingsLeft=()=>cents('saved')-allocated()
const left=()=>cents('cash')+allocated()-cents('due')
const offer=()=>Math.min(Math.max(0,-left()),savingsLeft())
function savingsPanel(){
 const used=allocated(), amount=offer()
 if(!used&&!amount)return ''
 return `<div class="fromPig">
 <button class="row savingsLine" data-act="edit:1">${pic('coin')}<span class="grow">${used?'Останется в копилке':'В копилке'}</span><b>${rub(savingsLeft()/100)}</b>${ic('next',16)}</button>
 ${used?`<div class="between used"><span>На платежи из копилки</span><b>${rub(used/100)}</b></div>${btn('undoMoney','Отменить','text undo')}`:''}
 ${amount?btn('useMoney','Взять '+rub(amount/100)+' из копилки','take'):''}
 </div>`
}
function confirmMoney(){
 const amount=offer()
 const remaining=shortage()-allocated()-amount
 const line=(label,n)=>`<div class="between"><span>${label}</span><b>${rub(n/100)}</b></div>`
 return `<div class="between"><h2>Взять ${rub(amount/100)} из копилки?</h2>${closeBtn()}</div>
 <p>${remaining?'Этой суммы хватит на часть платежей.':'Этой суммы хватит, чтобы оплатить все счета.'}</p>
 <div class="pane transfer">${line('Сейчас в копилке',savingsLeft())}${line('На оплату счетов',amount)}${line('Останется в копилке',savingsLeft()-amount)}${remaining?line('Ещё не хватает',remaining):''}</div>
 ${btn('confirmMoney','Взять '+rub(amount/100),'primary')}${btn('close','Оставить в копилке','text decline')}`
}
function result(){
 const free=left()
 let title=data.date?'Свободно до выплаты':'Доступно сейчас',amount=rub(free/100),hint=data.date?'До '+dateText(data.date):'После обязательных платежей.'
 if(free<0){
  title=allocated()?'На платежи ещё не хватает':'На платежи не хватает'; amount=rub(-free/100)
  hint=`Нужно ${money('due')}, есть ${rub((cents('cash')+allocated())/100)}`
 }else if(!free){
  title=cents('cash')||allocated()?'После платежей останется':'Доступно сейчас'
  hint=cents('cash')||allocated()?'Весь остаток понадобится на оплату счетов.':'Когда получишь деньги, нажми «Доход» на главной.'
 }
 return `<div class="sum"><div class="between"><b>${title}</b>${ic('clock')}</div><div class="big ${free<0?'gold':allocated()?'grn':'pink'}">${amount}</div><p>${hint}</p>${savingsPanel()}</div>`
}

let busy=false
const closeBtn=()=>btn('close',ic('close'),'close','Закрыть')
function render(){
 main.innerHTML='<div class="stage">'+ask()+(sheet?'<div class="veil"><div class="sheet" role="dialog" aria-modal="true">'+confirmMoney()+'</div></div>':'')+'</div>'
 updateButtons()
 sizing()
}
function sizing(){
 main.style.setProperty('--height',Math.min(920,main.clientHeight+86)+'px')
 main.classList.toggle('compact',main.clientHeight<721)
 main.querySelectorAll('[data-key]').forEach(fitFirstPlanAmount)
}
const resize=new ResizeObserver(sizing)
resize.observe(main)
const dispose=()=>{resize.disconnect();container.remove()}
async function finishFirstPlan(later){
 busy=true;main.inert=true
 try{
  if(later)await skip()
  else await accept({initial:true,steady:data.steady,date:data.date,expected:data.expected?cents('expected')/100:null,cash:cents('cash')/100,due:cents('due')/100,saved:savingsLeft()/100,fromSavings:allocated()/100})
  dispose()
 }catch{
  busy=false;main.inert=false
  render()
  const msg=document.createElement('div')
  msg.setAttribute('role','alert')
  msg.textContent='Не удалось сохранить данные. Попробуй ещё раз.'
  main.querySelector('.foot,.content').prepend(msg)
 }
}
function selectField(el){
 focus=el.dataset.key
 main.querySelectorAll('.cashbox').forEach(b=>b.classList.toggle('current',b.contains(el)))
}
function updateButtons(){
 const button=main.querySelector('[data-act="next"]')
 if(!button)return
 button.textContent=cta()
}
function update(el,str){
 let k=el.dataset.key
 let val=str.replace('.',',').replace(/^,/,'0,').replace(/^0+(?=\d)/,'')
 if(!/^\d{0,8}(,\d{0,2})?$/.test(val))val=data[k]
 el.value=data[k]=val
 fitFirstPlanAmount(el);updateButtons()
}
function enterKey(x){
 let el=main.querySelector(`[data-key="${focus}"]`)
 if(!el)return
 let s=el.value
 update(el,x==='erase'?s.slice(0,-1):s+x)
}
function go(i){

 step=i
 focus=({0:'cash',1:'saved',3:'due',[expectedStep]:'expected'})[i]??null
}
main.addEventListener('focusin',e=>{if(e.target.dataset.key)selectField(e.target)})
main.addEventListener('input',e=>{if(e.target.dataset.key)update(e.target,e.target.value)})
main.addEventListener('change',e=>{if(e.target.hasAttribute('data-payday')){data.date=nextPayDateForDay(e.target.value,now);render();}})
main.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&sheet){sheet=null;render(true);return}
 if(busy||sheet||e.ctrlKey||e.metaKey||e.altKey||!focus)return
 if(e.key==='Enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();main.querySelector('[data-act="next"]')?.click();return}
 if(e.target.dataset.key)return
 if(/^[0-9.,]$/.test(e.key)||e.key==='Backspace'){e.preventDefault();enterKey(e.key==='Backspace'?'erase':e.key)}
})
main.addEventListener('click',e=>{
 const t=e.target.closest('button')
 if(e.target.classList.contains('veil')){sheet=null;render(true);return}
 if(!t)return
 let [a,x]=t.dataset.act.split(':'),i=+x,keep=false
 if(busy||sheet&&!t.closest('.sheet'))return
 switch(a){
 case 'name':dispose();backToName();return
 case 'finish':finishFirstPlan(false);return
 case 'leave':finishFirstPlan(true);return
 case 'key':enterKey(x);return
 case 'steady':data.steady=!!i;go(2);break
 case 'unknown':data.date=''; // continue without a daily estimate
 case 'next':go(forward());endEdit();break
 case 'previous':go(previous());endEdit(true);break
 case 'edit':editStep(i);break

 case 'useMoney':if(offer()>0)sheet=['transfer',offer()];break
 case 'confirmMoney':
  if(sheet?.[0]==='transfer'&&sheet[1]===offer())data.confirmed=allocated()+offer()
  sheet=null;break
 case 'undoMoney':data.confirmed=0;break
 case 'close':sheet=null;break
 }
 render()
})
render()
}
