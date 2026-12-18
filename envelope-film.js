// Fictional amounts for the introductory film only.
export const WELCOME_PLAN=[60,39,50],WELCOME_SNACK=5;
export const WELCOME_LEFT=[WELCOME_PLAN[0],WELCOME_PLAN[1],WELCOME_PLAN[2]-WELCOME_SNACK];
export const envelopeFilmDefs=String.raw`
<g id="dh-ear">
 <path fill="#ee883c" d="M137 76Q100 43 75 94C62 121 37 135 55 172Q54 193 75 195Q89 218 109 201Q135 208 141 170L145 91Z"/>
 <path fill="#ffb448" stroke="none" d="M124 78Q96 51 77 97Q51 132 61 155Q70 129 84 125Q73 150 87 169Q98 142 112 133Q108 158 126 165Z"/>
 <path d="M91 96Q64 131 74 148M91 142Q72 179 91 187M116 162Q114 183 101 192" stroke="#ae4830" stroke-width="3"/>
 <path d="M80 105Q91 76 109 79" stroke="#ffe597" stroke-width="6"/>
</g>
<g id="dh-paw">
 <path d="M-25 7C-27-18 17-28 25 1Q30 19 13 16Q6 21-4 17Q-24 21-25 7Z" fill="#fff4d6"/>
 <path d="M-9 4q-5 5-2 12M6 3q-3 6 0 13" stroke-width="2.7"/>
</g>
<g id="dh-pup">
 <g class="dh-ears"><use href="#dh-ear"/><use href="#dh-ear" transform="translate(372 0) scale(-1 1)"/></g>
 <path d="M109 109C103 36 144 25 185 29Q202 15 218 25L210 31C255 35 270 72 262 114C284 201 85 211 109 109Z" fill="#ffa848" stroke-width="4.3"/>
 <path d="M166 33C184 50 176 92 155 108Q105 126 128 157C151 196 236 191 251 146Q255 121 217 109C195 90 193 50 203 32Q180 42 166 33Z" stroke="none" fill="#fff5d8"/>
 <path d="M116 124Q120 139 136 144M257 124Q254 135 241 140" stroke="#ee7836" stroke-width="7"/>
 <path d="M124 74q8-16 23-13m70-4q15-9 26 6" stroke-width="5"/>
 <g class="dh-blink">
 <g fill="#fffdf3"><ellipse cx="149" cy="94" rx="22" ry="27"/><ellipse cx="222" cy="91" rx="22" ry="27"/></g>
 <g fill="#552939"><ellipse cx="155" cy="94" rx="16" ry="23"/><ellipse cx="228" cy="91" rx="16" ry="23"/></g>
 <g fill="#29152e"><ellipse cx="158" cy="90" rx="10" ry="16"/><ellipse cx="231" cy="87" rx="10" ry="16"/></g>
 <g fill="white" stroke="none"><circle cx="160" cy="84" r="6"/><circle cx="233" cy="81" r="6"/><circle cx="150" cy="98" r="3"/><circle cx="223" cy="95" r="3"/></g>
 </g>
 <path d="M161 139Q190 151 215 136C207 184 169 178 161 139Z" fill="#682636"/>
 <path d="M175 148C198 133 215 157 199 170Q179 184 175 148Z" fill="#ff7395" stroke-width="3"/>
 <path d="M184 145q6 4 7 11" stroke="#c43267" stroke-width="2.6"/>
 <path d="M148 131Q145 103 181 110L196 109Q229 103 232 129Q223 148 207 143Q193 140 189 131Q167 157 148 131Z" fill="#fff6de" stroke="none"/>
 <path d="M148 132Q163 155 189 132Q213 154 230 130M189 132v-8"/>
 <path d="M171 115C170 101 207 99 206 114Q189 137 171 115Z" fill="#452032"/>
 <path d="M178 111q4-3 10-2" stroke="#ffdad5" stroke-width="3.3"/>
 <path d="M157 122h1m8 6h1m45-4h1m7-5h1" stroke="#b56641" stroke-width="3"/>
</g>
<g id="dh-coat">
 <g class="dh-wag"><path d="M240 278Q313 259 309 201Q351 252 309 282Q289 295 251 300Z" fill="#ffa249"/><path d="M309 201Q331 223 326 249l-15-9-11 5q11-24 9-44Z" fill="#fff5d8" stroke-width="2.6"/></g>
 <use href="#dh-paw" transform="translate(141 310) scale(1.13)"/><use href="#dh-paw" transform="translate(233 310) scale(1.13)"/>
 <path d="M111 174Q78 185 84 210Q53 221 68 247Q43 271 80 291Q99 319 120 303Q142 325 159 307Q192 326 211 308Q237 323 257 303Q284 312 287 291Q320 277 303 254Q318 229 293 215Q294 186 261 172Z" fill="#ed5b9e" stroke-width="4.5"/>
 <path d="M118 224Q91 244 111 261Q80 286 116 296Q140 280 150 289Q171 277 185 291Q216 277 227 290Q249 283 259 293Q275 265 249 250Q271 229 249 215Z" fill="#ff8bc8" stroke="none"/>
 <path d="M186 221v73M131 242q-21 7-14 25m132-25q20 13 9 25" stroke="#a53873" stroke-width="4"/>
 <path d="M184 224Q154 243 133 217Q106 231 92 204Q64 189 83 165Q79 141 122 149L189 182L250 147Q291 135 290 160Q319 192 286 204Q280 230 248 219Q224 242 184 224Z" fill="#ffefd6" stroke-width="4"/>
 <path d="M96 197q20 12 30-3m104 19q13 4 20-9m-123 3q9 12 17 7" stroke="#efae9a" stroke-width="4"/>
 <g fill="#ffe063"><circle cx="186" cy="249" r="7"/><circle cx="186" cy="278" r="7"/></g>
 <path d="M163 219l10-11h26l11 11-24 22Z" fill="#6fe5d6"/><path d="M165 219h42m-27-11-3 11 9 20 9-20-4-11" stroke-width="2"/>
 <g class="dh-tilt"><use href="#dh-pup" transform="translate(0 6)"/></g>
</g>
<g id="dh-house" stroke-width="5">
 <path d="M-22 0L0-19 22 0M-16-3V18H16V-3M-5 18V4H5V18"/>
</g>
<g id="dh-paws" fill="#542042" stroke="none">
 <path d="M-14 3C-26 14-14 24-4 18C7 15 13 26 19 14Q23 6 11 0Q0-17-14 3Z"/>
 <ellipse cx="-18" cy="-7" rx="5" ry="7" transform="rotate(-23 -18 -7)"/><ellipse cx="-6" cy="-15" rx="5" ry="7"/><ellipse cx="7" cy="-15" rx="5" ry="7"/><ellipse cx="19" cy="-7" rx="5" ry="7" transform="rotate(20 19 -7)"/>
</g>
<g id="dh-meal" stroke-width="4">
 <path d="M-19-18v11q0 12 14 0v-11m-7 0v37M12-1v20"/>
 <ellipse cx="12" cy="-9" rx="6" ry="10" fill="#29152e"/>
</g>
<g id="dh-biscuit" fill="#ffdc8a">
 <path d="M-30-10C-43-36-64-12-51 0C-66 16-40 33-30 10H30C45 34 64 12 51 0C64-13 43-34 30-10Z" stroke-width="4"/>
 <path d="M-48-10q4-6 10-1m6 6h50" stroke="#fff4be" stroke-width="4"/>
 <path d="M-41 5h.3m13-5h.3m11 2h.3m13-4h.3m12 5h.3m13-5h.3m14 4h.3m7-10h.3" stroke="#9e5537" stroke-width="4"/>
</g>
<g id="dh-desk">
 <path d="M-10 227Q192 181 390 227L417 380H-37Z" stroke="none" fill="#a6ca96"/>
 <path d="M-10 227Q192 181 390 227" stroke-width="4"/>
 <path d="M14 240l33-6m261 90h33M57 314l-29 1" stroke="#73a277" stroke-width="3"/>
</g>
<g id="dh-rest">
 <path fill="#ffb483" d="M-31-10Q-28-26-10-24L13-19Q33-16 32 2Q31 14 23 11Q16 21 7 15Q-2 22-11 13Q-25 16-30 9Z"/>
 <path d="M-11 12l1-9m17 12 2-11m14 7 1-8" stroke-width="2.7"/>
</g>
<g id="dh-table-hero">
 <g class="dh-laugh"><use href="#dh-cheer" transform="rotate(5 185 173)"/></g>
 <use href="#dh-shirt"/>
 <path d="M50 298L46 332L91 328L96 305ZM285 292L300 332L344 328L328 275Z" fill="#ffb483"/>
</g>
<g id="dh-calc">
 <rect x="-53" y="-62" width="106" height="135" rx="13" fill="#286d68"/>
 <rect x="-53" y="-70" width="106" height="135" rx="13" fill="#57d2ad"/>
 <rect x="-42" y="-58" width="84" height="37" rx="6" fill="#fffadc"/>
 <g fill="#fff7d9" stroke-width="2.6">
 <rect x="-42" y="-10" width="22" height="14" rx="4"/><rect x="-11" y="-10" width="22" height="14" rx="4"/><rect x="20" y="-10" width="22" height="14" rx="4"/>
 <rect x="-42" y="13" width="22" height="14" rx="4"/><rect x="-11" y="13" width="22" height="14" rx="4"/><rect x="20" y="13" width="22" height="37" rx="5" fill="#ff868e"/>
 <rect x="-42" y="36" width="53" height="14" rx="4"/></g>
 <path d="M25 31h12m-6-6v12" stroke-width="3"/>
</g>
<g id="dh-point">
 <path d="M-25-91L16-97L29-63Q43-47 34-28Q30-19 22-23Q17-17 10-22V-4Q10 10-4 6Q-10 4-10-10L-12-31Q-20-17-30-26Q-38-33-28-49L-19-62Z" fill="#ffb483"/>
 <path d="M-12-31l-1-12m23 21v-15m12 14v-14" stroke-width="2.8"/>
 <use href="#dh-watch" transform="translate(0 -72) rotate(-8)"/>
</g>
<g id="dh-treat-hand">
 <path d="M-33-139L25-140L35-52C38-32 19 1 4 5L-9-33Q-29-28-30-15Q-33 0-46-5Q-55-12-48-29L-29-53Z" fill="#ffb483"/>
 <path d="M-39-135Q-48-171 0-174Q39-176 36-141L39-111H-39Z" fill="#64d8be"/>
 <use href="#dh-watch" transform="translate(1 -73) scale(1.3)"/>
 <use href="#dh-biscuit" transform="translate(-5 7) rotate(17) scale(1.1)"/>
 <path d="M22-39Q37-25 17 2L8 9Q-1 16-8 7Q-11 14-22 9Q-31 6-28-3L-15-26" fill="#ffb483"/>
 <path d="M-8 7l13-23M6 9l12-20"/>
</g>
<g id="dh-bank" stroke="#29152e" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round">
 <path d="M56 11Q87 13 83-6C80-18 65-10 73 0Q82 9 92-1" fill="none" stroke-width="5.5"/>
 <path d="M-50 34L-47 57C-46 66-26 66-23 60L-17 42M18 45L24 61C28 66 47 65 48 57L52 33" fill="#ff954a"/>
 <path d="M-56-26C-65-43-68-64-58-67Q-47-70-29-49Z" fill="#ffbd38"/>
 <path d="M-55-39Q-63-69-44-51L-49-40Z" fill="#ff8291" stroke="none"/>
 <path d="M-65 3C-65-41-34-62 1-62C42-62 69-37 69 2C70 42 39 55 1 55C-44 55-68 38-65 3Z" fill="#ffcf4b"/>
 <path d="M-62 12C-53 54 46 58 62 8Q65-1 65-10C77 74-65 65-62 12Z" stroke="none" fill="#ffa535"/>
 <path d="M-47-32Q-35-47-19-50" stroke="#fff299" stroke-width="6" fill="none"/>
 <path d="M-14-49Q6-54 24-48" stroke-width="7" fill="none"/>
 <path d="M-12-43Q6-48 21-43" stroke-width="3" stroke="#ffed96" fill="none"/>
 <g class="dh-bank-ear">
  <path d="M26-39C32-55 59-72 63-58Q66-44 54-22" fill="#ffcb45"/>
  <path d="M35-39Q43-50 54-52Q55-42 49-31Z" fill="#ff8791" stroke="none"/>
 </g>
 <g fill="#ff8982" stroke="none"><ellipse cx="-51" cy="12" rx="9" ry="6"/><ellipse cx="27" cy="13" rx="12" ry="7"/></g>
 <g class="dh-bank-eyes" stroke-width="3.3" fill="#fffdf3">
  <ellipse cx="-42" cy="-8" rx="11.5" ry="15"/><ellipse cx="14" cy="-8" rx="13" ry="16"/>
  <g stroke="none">
   <g fill="#341b34"><ellipse cx="-44" cy="-9" rx="8.5" ry="12"/><ellipse cx="11" cy="-9" rx="9.5" ry="13"/></g>
   <circle cx="-46" cy="-14" r="3.6"/><circle cx="8" cy="-14" r="4"/><circle cx="-41" cy="-5" r="1.8"/><circle cx="15" cy="-4" r="2"/>
  </g>
 </g>
 <path d="M-49-28q4-5 10-4m46 0q7-3 13 2" fill="none" stroke-width="3.4"/>
 <path d="M-26 22Q-16 27-4 21C-6 39-23 40-26 22Z" fill="#65223a" stroke-width="3.5"/>
 <path d="M-21 31q6-7 12-1-5 7-12 1" stroke="none" fill="#ff86a2"/>
 <ellipse cx="-16" cy="9" rx="21" ry="15" fill="#ff9992" stroke-width="4"/>
 <path d="M-24 6v6m16-6v6" stroke-width="5.5"/>
 <path d="M-26 1q5-4 12-3" stroke="#ffd9bc" fill="none" stroke-width="3.5"/>
</g>
`;

export function envelopeFilmArt(){
 const signs=['house','meal','paws'],paint=['#94dbf3','#ffce60','#ff8a9b'];
 const use=(id,x,y,s=1,r=0)=>`<use href="#dh-${id}" transform="translate(${x} ${y}) rotate(${r}) scale(${s})"/>`;
 const text=(x,y,n,size=26)=>`<text x="${x}" y="${y}" fill="#29152e" stroke="none" text-anchor="middle" style="font:850 ${size}px system-ui,sans-serif;font-variant-numeric:tabular-nums">${n}</text>`;
 const group=(id,body)=>`<g data-move="${id}">${body}</g>`;
 const take=(id,body)=>`<g data-take="${id}">${body}</g>`;
 const amountTag=amount=>`<rect x="-34" y="6" width="68" height="30" rx="8" stroke-width="2.4" fill="#fff9db"/>${text(-10,29,amount,23)}${use('co',18,21,.36)}`;
 const paper=(i,amount='',open=false)=>`<rect x="-53" y="-35" width="106" height="75" rx="8" fill="${paint[i]}"/>
 <path d="M-50-31L-24-11M50-31L24-11" stroke-width="2.6"/>
 ${open?'<path d="M-52-30L-8-60Q0-66 8-60L52-30L0-17Z" fill="#ec6683"/>':''}
 ${use(signs[i],0,amount!==''?-12:2,amount!==''?.7:.94)}
 ${amount!==''?amountTag(amount):''}`;
 const desk=use('desk',0,0);
 const places=[0,2,1],xs=[72,190,308];
 const row=(amounts,scale=1,y=265)=>places.map((i,j)=>`<g transform="translate(${xs[j]} ${y}) scale(${scale})">${paper(i,amounts?.[i])}</g>`).join('');
 const puppy='<path d="M56 157Q38 187 42 233H129Q133 171 105 145Z" fill="#ffb448"/><path d="M69 163Q61 193 68 228H99L102 155Z" fill="#fff3d4" stroke="none"/>'+use('pup',-23,65,.58,-6);
 const feet=use('paw',60,221,.67)+use('paw',120,216,.67);
 const friends=`<g transform="translate(362 14) scale(-.61 .61)">${use('table-hero',0,0)}</g>`;
 const presenter=(reaction=false)=>use('ledger-chair',0,0)+
 `<g transform="translate(-9 2) scale(.83)" stroke-width="4">${group('look',
  use('ledger-face',0,0)+(reaction?
   group('neutral','<path d="M181 151Q193 146 207 149"/>')+
   group('smile','<path d="M176 145Q201 151 221 139Q206 181 176 145Z" fill="#6d2340"/><path d="M191 155Q199 150 209 154Q201 162 191 155Z" fill="#ff84a3" stroke="none"/>'):
   '<path d="M181 151Q193 146 207 149"/>'))}</g>`+
 use('ledger-desk',0,0)+use('ledger-book',0,0)+use('ledger-left',0,0);
 const sleeve='<path d="M33 235Q15 278 42 283L75 274L68 245L57 249L60 240Z" fill="#ffb483"/>';
 const palm=use('watch',72,260,.81,68)+use('rest',100,257,.87);
 const calculator=use('calc',140,254,.78)+
 '<path d="M119 230l12-15m-4 17 10-13" stroke="#fff" stroke-width="4"/>';
 const pointing=`<path d="M66 248Q86 232 113 235L142 245Q151 251 144 257Q142 260 135 258L119 254Q125 262 116 266Q115 274 105 273Q99 281 87 275L63 267" fill="#ffb483"/>
 <path d="M119 254l-10-4m7 16-12-5m1 12-9-5" stroke-width="2.7"/>${use('watch',76,258,.87,83)}`;
 const distribute=places.map((i,j)=>group('paper'+j,
   `<path d="M-52-30L-8-56Q0-60 8-56L52-30V32H-52Z" fill="${paint[i]}"/>
   <path d="M-50-30L0-22L50-30" stroke-width="4" opacity=".34"/>`+
   [0,1,2].map(k=>group('drop'+j+k,use('co',0,0,.62))).join('')+
   `<path d="M-53-31L0-24L53-31V32Q53 41 45 41H-45Q-53 41-53 32Z" fill="${paint[i]}"/>`+
   use(signs[i],0,-10,.6)+group('tag'+j,amountTag(WELCOME_PLAN[i]))
 )).join('');
 const coinOnTable=use('co',188,329,.61);
 const phone=`<rect x="-88" y="-146" width="182" height="302" rx="27" fill="#bd4573" stroke-width="5"/>
 <rect x="-92" y="-151" width="180" height="300" rx="26" fill="#ff769b" stroke-width="5"/>
 <rect x="-82" y="-140" width="160" height="278" rx="20" fill="#fff7de"/>
 <rect x="-31" y="-134" width="58" height="12" rx="6" fill="#29152e"/>
 ${text(-2,-94,'Делишки',19)}
 <path d="M-25 127H20" stroke-width="5"/>`;
 const card=i=>`<rect x="-68" y="-29" width="136" height="58" rx="13" fill="${paint[i]}"/>${use(signs[i],-37,0,.7)}${text(24,9,WELCOME_LEFT[i],27)}`;
 const cards=places.map((i,j)=>`<g transform="translate(-2 ${-54+j*68})">${card(i)}</g>`).join('');
 const showPhone=(id)=>take(id,`${group('present',use('table-hero',-27,24,.61))}
 ${desk}${group('mobile',phone)}
 ${places.map((i,j)=>group('fly'+j,paper(i,WELCOME_LEFT[i]))+group('card'+j,card(i))).join('')}
 ${coinOnTable}`);
 const forecast=6,change=2;
 const projection=`<rect x="34" y="24" width="312" height="164" rx="22" fill="#ec91bc"/>
 <rect x="34" y="18" width="312" height="164" rx="22" fill="#fff9de"/>
 <path fill="#ff91b3" d="M34 59V40Q34 18 56 18H324Q346 18 346 40V59Z"/>
 <path d="M74 8v19M306 8v19" stroke-width="8"/>
 ${text(190,47,'Через месяц',22)}
 <path d="M51 101H329M51 141H329" stroke-width="1.7" stroke="#d4b5a3" stroke-dasharray="4 5"/>
 ${[['По плану',forecast],['Тратим на '+change+' меньше',forecast+change],['Тратим на '+change+' больше',forecast-change]].map(([label,total],i)=>
   group('estimate'+i,`<g transform="translate(0 ${81+40*i})">
   <text x="54" y="6" fill="#29152e" stroke="none" style="font:700 18px system-ui,sans-serif">${label}</text>
   ${text(283,8,total,23)}${use('co',313,0,.42)}</g>`)).join('')}
 <ellipse cx="187" cy="332" rx="92" ry="10" fill="#371835" stroke="none" opacity=".14"/>
 ${group('saving',use('bank',183,265,1.05))}
 ${group('glints',use('spark',83,246,.95)+use('spark',297,224,.8)+use('spark',314,287,.53))}`;
 const bank=`<g transform="translate(123 169) rotate(-6) scale(.89)">${phone}${cards}</g>`;
 return [
 '<use href="#dh-ledger" class="dh-ledger-title"/>',
 take(5,presenter()+group('pig',use('ledger-bank',0,0))+sleeve+group('grip',palm)+
   places.map((i,j)=>group('paper'+j,'<g>'+paper(i)+'</g>')).join('')+
   group('thumb','<path d="M93 249Q93 232 101 233Q110 234 109 251L107 263" fill="#ffb483"/>')),
 take(6,presenter()+use('ledger-bank',0,0)+calculator+sleeve+group('press',pointing)+
   group('tap','<path d="M0-12v-8m10 11 6-7m0 16h8" stroke-width="3.2"/>')),
 take(7,presenter(true)+sleeve+palm+distribute+
   group('last',use('co',0,0,.48))+
   group('yes','<path d="M238 65l11-12m-5 25 19-5" stroke-width="5"/>'+use('spark',273,40,.75))),
 take(8,friends+group('peek',puppy)+desk+use('rest',317,219,.75)+group('paws',feet)+row(WELCOME_PLAN,.92,280)+group('reach',use('point',0,0,.78))),
 take(9,`<g transform="translate(246 56) scale(.78)">${paper(0,WELCOME_PLAN[0])}</g>
 <g transform="translate(181 301) scale(.78)">${paper(1,WELCOME_PLAN[1])}</g>
 <g transform="translate(103 203) scale(1.48)">${paper(2,'',true)}</g>
 <clipPath id="dh-closeup"><rect x="0" y="-35" width="380" height="280" rx="14"/></clipPath>
 <g clip-path="url(#dh-closeup)">${group('pull',use('treat-hand',0,0,1.05))}</g>
 <g transform="translate(103 203) scale(1.48)"><path d="M-53-29L0-13 53-29V30Q53 40 43 40H-43Q-53 40-53 30Z" fill="#ff8a9b"/>${use('paws',0,11,.83)}</g>
 <g transform="translate(279 188) rotate(5)"><rect x="-77" y="-66" width="154" height="132" rx="15" fill="#fff9de"/>
 <clipPath id="dh-roll-mask"><rect x="-66" y="-57" width="132" height="68"/></clipPath>
 <g clip-path="url(#dh-roll-mask)">${group('roll',Array.from({length:WELCOME_SNACK+1},(_,i)=>text(0,-2+i*70,WELCOME_PLAN[2]-i,60)).join(''))}</g>
 <path d="M-61 16H61"/>${group('minus',text(0,48,'−'+WELCOME_SNACK+' монеток',21))}</g>`),
 take(10,friends+group('yum',puppy)+desk+use('rest',317,219,.75)+feet+row(WELCOME_LEFT,.92,280)+
 group('offer',`<path d="M10-20Q24-32 44-14L80 26Q91 47 67 52L25 1Q18 19 5 6" fill="#ffb483"/>
 ${use('biscuit',-20,0,.65,-10)}<path d="M37-25Q20-31 6-10Q-3 3 12 4L24-6" fill="#ffb483"/>`)+
 `<path d="M31 109l-12-9m24-5-7-15m104 16 10-13" stroke-width="5"/>`),
 take(11,friends+group('hopeful',puppy)+desk+use('rest',317,219,.75)+feet+row(WELCOME_LEFT,.92,280)+
   group('remind',use('point',0,0,.78))+
   group('request',`<path d="M-31-62H30Q54-62 54-39V-26Q54-6 31-6H14L0 7L-3-6H-31Q-55-6-55-28V-39Q-55-62-31-62Z" fill="#fff9de"/>
     ${use('biscuit',-10,-34,.55,-13)}${text(33,-24,'?',29)}`)),
 showPhone(12),showPhone(13),
 take(14,desk+bank+group('bank',use('bank',289,266,.79))+
 `<clipPath id="dh-slot"><path d="M0-50H380V226H247V380H0Z"/></clipPath>
 <g clip-path="url(#dh-slot)">${group('free',use('co',0,0,.82))}</g>`+
 group('bling',use('spark',243,187,.89)+use('spark',347,211,.74)+use('spark',319,160,.69))),
 take(15,projection)
 ].join('');
}

export function paintEnvelopeBeat(take,scene,ms){
 // Sample the active shot from film time so pause, replay and skipped frames agree.
 const t=ms/1000;
 const node=key=>take.querySelector(`[data-move="${key}"]`);
 const move=(key,x,y,scale=1,angle=0)=>node(key).setAttribute('transform',`translate(${x} ${y}) rotate(${angle}) scale(${scale})`);
 const fade=(key,value)=>node(key).setAttribute('opacity',value);
 const ramp=(time,start,duration)=>Math.min(1,Math.max(0,(time-start)/duration));
 const ease=(time,start,duration)=>{
   const p=ramp(time,start,duration);
   return p*p*(3-2*p);
 };
 const arc=p=>4*p*(1-p);
 const xs=[72,190,308];
 switch(scene){
 case 5:{
   const raise=ease(t,0,.42),release=ease(t,.45,.32);
   move('look',0,3,1,1);
   fade('pig',1-ease(t,1.3,.32));
   move('grip',2*raise,-15*raise*(1-release));
   move('thumb',2*raise,-15*raise);
   fade('thumb',1-release);
   xs.forEach((x,j)=>{
     const p=ease(t,.37+j*.14,.55),forward=ease(t,1.31,.66);
     const spread=(j-1)*15;
     const y=243-23*raise+66*p-27*arc(p)-25*forward-10*arc(forward);
     move('paper'+j,99+spread+(x-99-spread)*p,y,.46+.11*p+.43*forward,(j-1)*16*(1-p));
   });
   break;
 }
 case 6:{
   const tap=t/.5,phase=tap%1,down=arc(phase);
   const shift=12*Math.sin(Math.PI*(tap-.5));
   move('look',-1,4+2*down,1,1.5);
   move('press',shift,4-10*down);
   move('tap',148+shift,251);
   fade('tap',1-ease(phase,0,.32));
   break;
 }
 case 7:{
   let bounce=0;
   xs.forEach((x,j)=>{
     const tag=ease(t,.02+j*.1,.28);
     move('tag'+j,0,20*(1-tag),tag+.16*arc(tag));
     const hit=arc(ramp(t,1.05+j*.51,.43));
     bounce=Math.max(bounce,hit);
     move('paper'+j,x,261+6*hit);
     for(let k=0;k<3;k++){
       const p=ramp(t,.56+j*.51+k*.13,.64);
       move('drop'+j+k,(k-1)*14,-144+139*p*p-12*arc(p),.86+.14*arc(p),360*p);
       fade('drop'+j+k,ease(p,0,.15)*(1-ease(p,.84,.16)));
     }
   });
   const smile=ease(t,.95,.27);
   move('look',0,3-6*smile-5*bounce);
   fade('neutral',1-smile);fade('smile',smile);
   fade('yes',smile);move('yes',0,-6*bounce);
   const fall=ramp(t,2.29,.53);
   move('last',335-145*fall,135+194*fall*fall-14*arc(ramp(t,2.82,.18)),1,360*fall);
   fade('last',ease(t,2.29,.12));
   break;
 }
 case 8:
   move('peek',0,174-152*ease(t,.02,.66)-9*Math.sin(t*5));
   fade('paws',ease(t,.42,.18));
   move('reach',190,232+19*ease(t,.78,.72),1,6);
   fade('reach',ease(t,.68,.22));
   break;
 case 9:{
   const p=ease(t,.25,1.08);
   move('pull',104-13*p,197-106*p,1,-10-31*p);
   move('roll',0,-70*WELCOME_SNACK*ease(t,.63,1.35));
   fade('minus',ease(t,.6,.22));
   break;
 }
 case 10:{
   const p=ease(t,0,.52);
   move('yum',0,22-25*p+7*Math.sin(t*12));
   move('offer',143-13*p,170-23*p,1,7-5*p);
   break;
 }
 case 11:{
   const ask=ease(t,.05,.38),nod=arc(ramp(t,.1,.56));
   move('hopeful',0,15-11*nod);
   move('request',88,66,ask+.14*arc(ask),-4*nod);
   move('remind',190,222+26*ease(t,.57,.45)+4*arc(ramp(t,1.08,.38)),1,6);
   break;
 }
 case 12:
 case 13:{
   const time=scene===12?t:t+2;
   const emerge=ease(time,3.98,.83);
   move('present',0,145*(1-emerge));
   fade('present',ease(emerge,0,.32));
   move('mobile',495-218*ease(time,.5,1.25),160);
   xs.forEach((x,j)=>{
     const rise=ease(time,j*.22,1.35),fly=ease(time,2+j*.82,.79);
     const y=65+j*81;
     move('fly'+j,x+(91-x)*rise+184*fly,265+(y-265)*rise-66*arc(rise)+(106+j*68-y)*fly-57*arc(fly),1-.17*rise-.28*fly,-12*rise+12*fly+17*arc(fly));
     fade('fly'+j,1-ease(fly,.87,.13));
     const p=ease(fly,.81,.19);
     move('card'+j,275,106+j*68,p+.12*arc(p));
   });
   break;
 }
 case 14:{
   const p=ramp(t,.85,1.88);
   const land=arc(ramp(t,2.55,.48));
   move('free',188+106*ease(p,0,.8),329-68*p-192*arc(p),.74+.26*arc(p),p*720);
   move('bank',0,7*land);
   fade('bling',arc(ramp(t,2.56,1.34)));
   break;
 }
 case 15:{
   for(let j=0;j<3;j++){
     const p=ease(t,.15+j*.62,.34);
     move('estimate'+j,0,9*(1-p));fade('estimate'+j,p);
   }
   move('saving',0,-9*arc(ramp(t,.65,.56))-6*arc(ramp(t,1.38,.49)));
   fade('glints',ease(t,1.67,.5));
   break;
 }
 }
}
