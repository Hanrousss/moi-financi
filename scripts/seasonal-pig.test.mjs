import test from 'node:test';
import assert from 'node:assert/strict';
import {bindSeasonalPig,seasonalPigHtml} from '../seasonal-pig.js';

function fixture(reduced=false){
 let clock=0,id=0,opens=0;
 const tasks=new Map(),attrs=new Map(),listeners=new Map(),classes=new Set();
 const win={setTimeout(fn,delay){tasks.set(++id,{fn,at:clock+delay});return id},clearTimeout(i){tasks.delete(i)},matchMedia(){return {matches:reduced}}};
 const button={ownerDocument:{defaultView:win},isConnected:true,offsetWidth:100,classList:{add(...names){names.forEach(n=>classes.add(n))},remove(...names){names.forEach(n=>classes.delete(n))}},setAttribute(k,v){attrs.set(k,v)},removeAttribute(k){attrs.delete(k)},addEventListener(k,v){listeners.set(k,v)},removeEventListener(k){listeners.delete(k)}};
 const dispose=bindSeasonalPig(button,()=>opens++);
 return {button,dispose,attrs,classes,click(){listeners.get('click')?.()},advance(ms){clock+=ms;for(const [i,t] of [...tasks]){if(t.at<=clock){tasks.delete(i);t.fn()}}},get opens(){return opens}};
}
test('four taps show four fractures; fifth opens exactly one rescue panel',()=>{
 const f=fixture();
 for(let i=1;i<=4;i++){f.click();assert.equal(f.attrs.get('data-pig-stage'),String(i));assert.equal(f.opens,0)}
 f.click();assert.ok(f.classes.has('seasonal-pig-breaking'));f.click();f.advance(1149);assert.equal(f.opens,0);
 f.advance(1);assert.equal(f.opens,1);assert.equal(f.attrs.has('data-pig-stage'),false);assert.equal(f.classes.has('seasonal-pig-breaking'),false);
});
test('seven seconds from the last tap restores a partly cracked pig without opening rescue',()=>{
 const f=fixture();f.click();f.advance(6000);f.click();f.advance(6999);assert.equal(f.attrs.get('data-pig-stage'),'2');
 f.advance(1);assert.equal(f.attrs.has('data-pig-stage'),false);assert.equal(f.opens,0);f.click();assert.equal(f.attrs.get('data-pig-stage'),'1');
});
test('leaving the month cancels an ongoing break; reduced motion still requires five taps',()=>{
 const f=fixture();for(let i=0;i<5;i++)f.click();f.dispose();f.advance(8000);assert.equal(f.opens,0);
 const reduced=fixture(true);for(let i=0;i<4;i++)reduced.click();assert.equal(reduced.opens,0);reduced.click();assert.equal(reduced.opens,1);
});
test('each month has four independent masked crack paths without changing its illustration',()=>{
 for(let m=1;m<=12;m++){const html=seasonalPigHtml(m);assert.equal((html.match(/data-crack=/g)||[]).length,4);assert.match(html,/seasonal-pigs.webp/);assert.match(html,/mask-type:alpha/);}
});
test('the tutorial pig and actual pig have independent SVG IDs',()=>{
 const actual=seasonalPigHtml(12),demo=seasonalPigHtml(12,{tutorial:true});
 assert.match(actual,/id="seasonalPigBtn"/);assert.match(demo,/id="tutorialPigBtn"/);
 const ids=html=>[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(ids(actual).some(id=>ids(demo).includes(id)),false);
});
