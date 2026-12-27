import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {firstPlanStepAfter,firstPlanStepBefore,fitFirstPlanAmount} from '../first-plan.js';

test('first plan always asks about outstanding payments between cash and savings, even with no money',()=>{
  const questions=[];
  for(let step=6;step!==4;step=firstPlanStepAfter(step))questions.push(step);
  assert.deepEqual(questions,[6,2,5,0,3,1]);
  assert.equal(firstPlanStepAfter(0),3);
  assert.equal(firstPlanStepBefore(3),0);
  assert.equal(firstPlanStepBefore(1),3);
  assert.equal(firstPlanStepAfter(3,true),4);
  assert.equal(firstPlanStepBefore(0,true),4);
});

test('first-plan money field measures the actual rendered digits including extra space',()=>{
  const mirror={textContent:'',get offsetWidth(){return Math.ceil(this.textContent.length*11.7)+20;}};
  const field={dataset:{},style:{},querySelector:()=>mirror};
  const input={value:'100',closest:()=>field};
  for(const value of ['100','88888888,88','']){
    input.value=value;fitFirstPlanAmount(input);
    assert.equal(mirror.textContent,value||'0');
    assert.equal(field.dataset.length,String(Math.max(1,value.length)));
    assert.equal(field.style.width,(mirror.offsetWidth+12)+'px');
  }
});

const bundle=fs.readFileSync(new URL('../app.bundle.js',import.meta.url),'utf8').replace(/\ninit\(\)[\s\S]*$/,'');
function modalHarness(){
  const nodes=new Map(),listeners={};
  const doc={
    querySelector:key=>nodes.get(key)||null,
    querySelectorAll:()=>[...nodes.values()],
    getElementById:id=>nodes.get('#'+id)||null,
    addEventListener:(type,fn)=>{listeners[type]=fn;},
    defaultView:{getComputedStyle:()=>({visibility:'visible'})}
  };
  function node(id,{parent=null,hidden=false,inert=false,tabIndex=0,attributes=[]}={}){
    const value={id,parentElement:parent,hidden,inert,tabIndex,attributes,isConnected:true,
      ownerDocument:doc,disabled:false,classList:{remove(){}},
      matches:()=>false,getRootNode:()=>doc,getClientRects:()=>value.hidden?[]:[{}],
      getAttribute:name=>attributes.find(a=>a.name===name)?.value??null,
      focus(){doc.activeElement=this;},
      contains(target){for(let el=target;el;el=el.parentElement)if(el===this)return true;return false;}
    };
    nodes.set('#'+id,value);return value;
  }
  doc.body=node('body',{tabIndex:-1});
  const app=node('app',{parent:doc.body,tabIndex:-1});
  const category=node('categoryLayer',{parent:doc.body,tabIndex:-1,hidden:true});
  const backdrop=node('modalBackdrop',{parent:doc.body,tabIndex:-1,hidden:true});
  const origin=node('origin',{parent:app,attributes:[{name:'data-diary-income',value:''}]});
  const categoryOrigin=node('categoryOrigin',{parent:category,attributes:[{name:'data-food-expense',value:''}]});
  const close=node('modalClose',{parent:backdrop});
  const field=node('field-amount',{parent:backdrop});
  const save=node('modalSubmit',{parent:backdrop});
  backdrop.querySelectorAll=()=>[close,field,save];
  const context=vm.createContext({document:doc,Date,crypto:webcrypto,structuredClone,console,setTimeout,clearTimeout,URL,URLSearchParams,location:{search:''},AbortSignal,AbortController,TextEncoder,requestAnimationFrame:fn=>fn(),confirm:()=>true});
  vm.runInContext(bundle,context);
  const run=source=>vm.runInContext(source,context);
  run('bindModalKeyboard()');
  function key(key,shiftKey=false){
    const event={key,shiftKey,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;}};
    listeners.keydown(event);return event;
  }
  return {doc,app,category,backdrop,origin,categoryOrigin,close,field,save,run,key,listeners,node};
}

test('ordinary modal keeps keyboard focus, closes on Escape and restores the opener',()=>{
  const h=modalHarness(),{doc,app,backdrop,origin,close,field,save,run,key}=h;
  origin.focus();run('captureModalFocus()');backdrop.hidden=false;
  assert.equal(app.inert,true);
  save.focus();assert.equal(key('Tab').prevented,true);assert.equal(doc.activeElement,close);
  assert.equal(key('Tab',true).prevented,true);assert.equal(doc.activeElement,save);
  field.focus();assert.equal(key('Tab').prevented,undefined);
  origin.focus();h.listeners.focusin({target:origin});assert.equal(doc.activeElement,close);
  run('modalSubmitting=true');assert.equal(key('Escape').prevented,true);assert.equal(backdrop.hidden,false);
  run('modalSubmitting=false');assert.equal(key('Escape').stopped,true);assert.equal(backdrop.hidden,true);
  assert.equal(app.inert,false);assert.equal(doc.activeElement,origin);
});

test('closing a modal opened in a category preserves its inert background and focus',()=>{
  const {doc,app,category,backdrop,categoryOrigin,close,run,key}=modalHarness();
  app.inert=true;category.hidden=false;categoryOrigin.focus();
  run('captureModalFocus()');backdrop.hidden=false;close.focus();
  run('captureModalFocus()'); // replacing an ordinary modal keeps original opener
  assert.equal(category.inert,true);assert.equal(app.inert,true);
  key('Escape');
  assert.equal(backdrop.hidden,true);assert.equal(category.inert,false);assert.equal(app.inert,true);
  assert.equal(doc.activeElement,categoryOrigin);
});
