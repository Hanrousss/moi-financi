import test from 'node:test';
import assert from 'node:assert/strict';
import {newPersonal,validPersonal,personalSteps,personalStepDone,personalWishToggle,createPersonalController} from '../personal.js';

const day='2026-12-11';
function fixture(){const data=newPersonal(),plan={id:'p',title:'Открытка',done:false,steps:[]};let id=0;personalSteps(plan,'Блокнот\nЦветок\nПодпись',()=>`s${++id}`);data.plans.push(plan);data.wishes[0]={...data.wishes[0],title:plan.title,planId:plan.id};return {data,plan};}

test('personal collections start empty, with no assigned tasks or sample achievements',()=>{
 const data=newPersonal();assert.equal(validPersonal(data),true);assert.deepEqual(data.plans,[]);assert.deepEqual(data.wins,[]);assert(data.wishes.every(w=>!w.title&&!w.done));
});
test('editing or reordering steps preserves existing completions and step identities',()=>{
 const {plan}=fixture();plan.steps[1].done=true;personalSteps(plan,'Подпись\nЦветок\nНовая идея',()=> 'new');assert.equal(plan.steps[1].id,'s2');assert.equal(plan.steps[1].done,true);assert.equal(plan.steps[0].id,'s3');assert.equal(plan.steps[2].done,false);
});
test('completing a linked wish and undoing it preserves earlier step progress',()=>{
 const {data,plan}=fixture();personalStepDone(data,plan,'s1',day);personalWishToggle(data,data.wishes[0],data.plans,day);assert(plan.steps.every(s=>s.done));assert(plan.done);assert.equal(data.wins.filter(w=>w.id==='plan:p').length,1);personalWishToggle(data,data.wishes[0],data.plans,day);assert.deepEqual(plan.steps.map(s=>s.done),[true,false,false]);assert(data.wins.some(w=>w.id==='step:p:s1'));assert(!data.wishes[0].done);assert.equal(validPersonal(JSON.parse(JSON.stringify(data))),true);
});
test('steps complete the linked bingo wish once; undo restores previous progress',()=>{
 const {data,plan}=fixture();for(const id of ['s1','s2','s3','s3'])personalStepDone(data,plan,id,day);assert(plan.done);assert(data.wishes[0].done);assert.equal(data.wins.length,4);personalWishToggle(data,data.wishes[0],data.plans,day);assert.deepEqual(plan.steps.map(s=>s.done),[true,true,false]);assert(!data.wins.some(w=>w.id==='step:p:s3'));assert(data.wins.some(w=>w.id==='step:p:s2'));
});
test('personal backup validation rejects corrupt collections without accepting duplicate IDs',()=>{
 assert.equal(validPersonal(undefined),true);assert.equal(validPersonal({plans:'bad'}),false);const {data}=fixture();data.plans.push(structuredClone(data.plans[0]));assert.equal(validPersonal(data),false);const blank=newPersonal();blank.wishes[0].done=true;assert.equal(validPersonal(blank),false);
});
test('malformed backup rows return false and extending a completed plan preserves old steps',()=>{
 for(const key of ['plans','wins'])assert.equal(validPersonal({...newPersonal(),[key]:[null]}),false);
 const broken=newPersonal();broken.wishes[2]=null;assert.equal(validPersonal(broken),false);
 const {data,plan}=fixture();for(const id of ['s1','s2','s3'])personalStepDone(data,plan,id,day);personalSteps(plan,'Блокнот\nЦветок\nПодпись\nКонверт',()=> 'new');assert.equal(plan.done,false);assert.deepEqual(plan.steps.map(s=>s.done),[true,true,true,false]);assert(data.wins.some(w=>w.id==='step:p:s2'));
});

test('real personal controller saves and reloads a plan without touching existing user sections',async()=>{
 const oldDocument=globalThis.document;let click,form,saved,controller;
 let state={periods:{'2026-12':{salary:1500}},payments:[{id:'payment',paid:20}],life:{plans:[{id:'old',title:'Мой прежний план',done:true}],monthPlanner:{'2026-12':{notes:'Сохранить'}},nutrition:{pantry:{milk:500}}}};
 const protectedBefore=structuredClone(state);
 const root={classList:{add(){}},innerHTML:''};
 globalThis.document={addEventListener:(name,fn)=>{if(name==='click')click=fn;}};
 const api={state:()=>state,restore:v=>{state=v;},save:async()=>{saved=structuredClone(state);},render:()=>controller.render(),container:()=>root,active:()=>true,calendar(){},esc:s=>String(s??''),icon:()=>'',uid:(()=>{let id=0;return ()=>`new-${++id}`;})(),today:()=>day,modal:(title,fields,submit)=>{form={title,fields,submit};},closeModal(){},toast(){}};
 const press=async attrs=>{const b={dataset:Object.fromEntries(Object.entries(attrs).map(([k,v])=>[k.replace(/^data-/,'').replace(/-([a-z])/g,(_,s)=>s.toUpperCase()),v])),hasAttribute:k=>k in attrs};await click({target:{closest:()=>b}});};
 try{
  controller=createPersonalController(api);controller.bind();controller.render();assert(root.innerHTML.includes('Мой прежний план'));assert(!root.innerHTML.includes('Шаг готов'));
  await press({'data-personal-new-plan':''});await form.submit({title:'Учиться рисовать',steps:'Достать блокнот\nНарисовать цветок'});
  const plan=state.life.personal.plans[0];await press({'data-personal-done':plan.steps[0].id});assert.equal(state.life.personal.wins.length,1);
  state=JSON.parse(JSON.stringify(saved));controller=createPersonalController(api);controller.bind();await press({'data-personal-plan':plan.id});assert(root.innerHTML.includes('Учиться рисовать'));assert.equal(state.life.personal.plans[0].steps[0].done,true);
  const actual=structuredClone(state);delete actual.life.personal;assert.deepEqual(actual,protectedBefore);
  const before=structuredClone(state);api.save=async()=>{throw new Error('disk full');};controller=createPersonalController(api);controller.bind();await press({'data-personal-new-plan':''});await form.submit({title:'Не сохранится',steps:'Один шаг'});assert.deepEqual(state,before);
 }finally{globalThis.document=oldDocument;}
});

test('archive preserves completed plans, reopening restores steps, suggestions are opt-in',async()=>{
 const original=globalThis.document;
 let click,form,controller;
 const state={life:{personal:newPersonal()}},root={classList:{add(){}},innerHTML:''};
 const plan={id:'p',title:'Test',done:false,steps:[{id:'a',title:'A',done:true},{id:'b',title:'B',done:false}]};
 state.life.personal.plans.push(plan);
 state.life.personal.wishes[0]={id:'wish-0',planId:'p',done:false,title:plan.title,emoji:'⭐'};
 globalThis.document={addEventListener:(_,handler)=>{click=handler}};
 const press=(dataset={},key='')=>click({target:{closest:()=>({dataset,hasAttribute:k=>k===key})}});
 try{
  controller=createPersonalController({state:()=>state,save:async()=>controller.render(),render:()=>controller.render(),container:()=>root,active:()=>true,esc:String,icon:()=>'',uid:()=> 'u',today:()=>day,modal:(_,fields,submit)=>{form={fields,submit}},closeModal(){},toast(){}});
  controller.bind();
  await press({personalPlan:'p'});await press({personalDone:'b'});await press({},'data-personal-back');
  assert.match(root.innerHTML,/<summary>[^]*?<\/span>Архив <small>1<\/small>/);
  assert.match(root.innerHTML,/<details class="dp-basket">[\s\S]*data-personal-plan="p"/);
  assert.equal((root.innerHTML.match(/data-personal-plan="p"/g)||[]).length,1);
  assert.equal(state.life.personal.wishes[0].done,true);
  await press({personalPlan:'p'});await press({},'data-personal-reopen');
  assert.equal(plan.done,false);assert.deepEqual(plan.steps.map(s=>s.done),[true,false]);
  assert.equal(state.life.personal.wishes[0].done,false);
  assert.doesNotMatch(root.innerHTML,/dp-basket/);
  const before=structuredClone(state);
  await press({personalTab:'bingo'});await press({},'data-personal-shuffle');await press({personalIdea:'1'});
  assert.ok(form.fields[0].value);assert.deepEqual(state,before);
  await press({personalTab:'wins'});await press({personalPrompt:'0'});
  assert.deepEqual(state,before);
  await form.submit({title:'Example',date:day,emoji:'🌿'});
  assert.equal(state.life.personal.wins.length,1);assert.equal(state.life.personal.wins[0].emoji,'🌿');
  assert.equal(validPersonal(state.life.personal),true);
 }finally{globalThis.document=original;}
});

test('an earlier victory is shown as historical when an edited completed plan is open again',async()=>{
 const previous=globalThis.document;
 const {data,plan}=fixture();
 for(const step of plan.steps)personalStepDone(data,plan,step.id,day);
 personalSteps(plan,'Блокнот\nЦветок\nПодпись\nКонверт',()=> 'new-step');
 const state={life:{personal:data}},root={classList:{add(){}},innerHTML:''};
 let click;
 globalThis.document={addEventListener:(_,handler)=>{click=handler}};
 try{
  const c=createPersonalController({state:()=>state,save:async()=>{},render:()=>c.render(),container:()=>root,active:()=>true,esc:String,icon:()=>'',uid:()=> 'u',today:()=>day,modal(){},closeModal(){},toast(){}});
  c.bind();await click({target:{closest:()=>({dataset:{personalTab:'wins'},hasAttribute:()=>false})}});
  assert.equal(plan.done,false);assert.equal(data.wins.filter(w=>w.id==='plan:p').length,1);
  assert.match(root.innerHTML,/План снова в работе/);
 }finally{globalThis.document=previous}
});
