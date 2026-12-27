import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf('    const viewport = document.querySelector'),html.indexOf('    // Mobile Safari may ignore'));
function viewportFor({width,innerWidth,scale=1,coarse=true,portrait=true,choice=0}){
 const viewport={content:'width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover'};
 const original=viewport.content;
 const root={style:{zoom:'',setProperty(){},removeProperty(k){if(k==='zoom')this.zoom=''}},classList:{remove(){},toggle(){}},dataset:{}};
 runInNewContext(source,{localStorage:{getItem:()=>String(choice)},document:{querySelector:()=>viewport,documentElement:root,addEventListener(){}},window:{screen:{width},innerWidth,visualViewport:{scale},addEventListener(){}},matchMedia:query=>({matches:query.includes('coarse')?coarse&&portrait:portrait,addEventListener(){}})});
 return {content:viewport.content,original,zoom:root.style.zoom};
}
test('compact phone recovers the logical width from reduced web page zoom',()=>{
 const {content}=viewportFor({width:390,innerWidth:520});
 assert.match(content,/width=390,initial-scale=1\.333333/);
});
test('normal phones, larger phones, desktop and voluntary zoom-in are left alone',()=>{
 for(const options of [{width:390,innerWidth:390},{width:402,innerWidth:536},{width:390,innerWidth:520,coarse:false},{width:390,innerWidth:520,portrait:false},{width:390,innerWidth:520,scale:1.2},{width:390,innerWidth:325}]){
  const {content,original}=viewportFor(options);assert.equal(content,original);
 }
});

test('manual scale works even when the automatic screen width is unavailable or not compact',()=>{
 const configured=viewportFor({width:520,innerWidth:520,choice:130});
 assert.equal(configured.content,configured.original);assert.equal(Number(configured.zoom),1.3);
 const constrained=viewportFor({width:390,innerWidth:390,choice:150});
 assert.equal(Number(constrained.zoom),390/320);
});
test('reduced visual viewport scale is also eligible for automatic normalization',()=>{
 assert.match(viewportFor({width:390,innerWidth:520,scale:.75}).content,/width=390/);
});
