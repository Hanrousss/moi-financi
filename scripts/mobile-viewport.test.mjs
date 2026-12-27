import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf('    const viewport = document.querySelector'),html.indexOf('    // Mobile Safari may ignore'));
function viewportFor({width,innerWidth,scale=1,coarse=true,portrait=true}){
 const viewport={content:'width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover'};
 const original=viewport.content;
 runInNewContext(source,{document:{querySelector:()=>viewport},window:{screen:{width},innerWidth,visualViewport:{scale},addEventListener(){}},matchMedia:query=>({matches:query.includes('coarse')?coarse&&portrait:portrait,addEventListener(){}})});
 return {content:viewport.content,original};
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
