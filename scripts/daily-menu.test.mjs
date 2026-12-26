import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

const read = name => fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
const menu = read('menu.html').split('<script>')[1].split('</script>')[0];
const bundle = read('app.bundle.js').replace(/\ninit\(\)[\s\S]*$/, '');
function fixture(){
  const host=vm.createContext({crypto:webcrypto,structuredClone,console,setTimeout,clearTimeout,URL,URLSearchParams,location:{search:''},AbortSignal,AbortController,TextEncoder});
  const runHost=s=>vm.runInContext(s,host);
  runHost(bundle);
  runHost('state=seedState(new Date());state.life={nutrition:createNutrition()};');
  const cells={};
  let saved=null;
  const mealAPI={
    read:()=>structuredClone(saved),
    validProfile:runHost('validPlannerProfile'),
    write:async plan=>{
      assert.ok(runHost('validMealPlan')(plan));
      saved=structuredClone(plan);
    }
  };
  const ctx=vm.createContext({window:{frameElement:{mealAPI}},confirm:()=>true,console,setTimeout:()=>0,clearTimeout:()=>{},document:{
    getElementById:id=>cells[id]??={innerHTML:'',value:'',reportValidity:()=>true},
    addEventListener(){},querySelectorAll:()=>[]
  }});
  const run=s=>vm.runInContext(s,ctx);
  run(menu);
  return {run,runHost,cells,ctx,host,saved:()=>saved};
}
test('days show the four intended recipes, including during preview, without opening substitution',()=>{
  const {run,cells,saved}=fixture();
  assert.equal(saved(),null);
  for(let i=0;i<3;i++){
    run('previewPlan('+i+')');
    for(let d=0;d<7;d++){
      run('day('+d+')');
      const html=cells.overlay.innerHTML;
      assert.equal((html.match(/class="panel dish"/g)||[]).length,4);
      assert.equal((html.match(/class="steps"/g)||[]).length,4);
      assert.doesNotMatch(html,/Заменить блюдо|Варианты с учётом|undefined|NaN/);
      assert.equal((html.match(/onclick="swap\(/g)||[]).length,i===0?4:0);
      for(const name of run('visibleMeals()['+d+'].map(x=>R[x.k].t)'))assert.ok(html.includes(name));
    }
  }
  run('previewPlan(0);swap(0,0)');
  assert.match(cells.overlay.innerHTML,/Заменить блюдо/);
  assert.equal(saved(),null);
});
test('servings, products, dates and settings survive a full backup without changing legacy data',async()=>{
  const {run,runHost,saved,host}=fixture();
  run('dates();pick=[1,3,5];delta++;useDates();edit(1,1);draft.n=3;manualStep(1);saveEdit();checkItem(Object.keys(total())[0])');
  await run('pending');
  assert.equal(saved().meals[1][1].n,3);
  assert.deepEqual(saved().days,[1,3,5]);
  host.data=structuredClone(saved());
  assert.equal(runHost('validMealPlan(data)'),true);
  runHost('const prior=JSON.stringify(state.life.nutrition);state.life.mealPlanner=data;const restored=migrateBackupState(cloneState(state));');
  assert.ok(runHost('JSON.stringify(restored.life.nutrition)===prior'));
  assert.ok(runHost('JSON.stringify(restored.life.mealPlanner)===JSON.stringify(data)'));
  assert.equal(runHost("data.meals[0][0].k='bad';validLifeData(state.life)"),false);
  assert.ok(runHost('delete state.life.mealPlanner;validLifeData(state.life)'));
});
test('only explicit imports apply a profile, and guests do not change personal macros',async()=>{
  const {run,saved,ctx}=fixture();
  ctx.input={kind:'delishki-menu-profile',week:run('initial.slice()'),bigger:true,show:true,count:Array(12).fill(true),targets:[2000,110,70,230]};
  await run('loadProfile({text:async()=>JSON.stringify({...input,week:["missing"]})})');
  assert.equal(saved(),null);
  await run('loadProfile({text:async()=>JSON.stringify(input)})');
  assert.deepEqual(saved().targets,ctx.input.targets);
  assert.equal(run('meals.flat().every(x=>Object.values(grams(x)).every(Number.isInteger)&&macroLine([x])===macroLine([{...x,n:2}]))'),true);
  run('restore(api.read());previewPlan(1);day(0)');
  assert.equal(run('plans.length'),4);
});

test('general import recognizes menu JSON before attempting to restore the full app',async()=>{
  const {run,runHost,host,saved,ctx,cells}=fixture();
  const data={kind:'delishki-menu-profile',week:run('initial.slice()'),bigger:false,show:true,count:Array(12).fill(true),targets:[1800,90,60,225]};
  host.contents='\uFEFF'+JSON.stringify(data);
  runHost('globalThis.message="";toast=m=>{message=m};globalThis.received=null;openMealPlanner=(prefs,p)=>{received=p}');
  const before=runHost('JSON.stringify(state)');
  await runHost('importBackup({text:async()=>contents})');
  assert.equal(runHost('JSON.stringify(state)'),before);
  assert.equal(host.message,'');
  ctx.incoming=host.received;
  await run('prepareProfile(incoming)');
  assert.deepEqual(saved().targets,data.targets);
  const old=saved();
  await run('prepareProfile({...incoming,show:false})');
  assert.match(cells.overlay.innerHTML,/Применить меню/);
  assert.deepEqual(saved(),old);
  await run('applyProfile()');
  assert.equal(saved().show,false);
  host.contents=JSON.stringify({...data,week:[]});
  host.received=null;
  await runHost('importBackup({text:async()=>contents})');
  assert.equal(host.received,null);
  assert.match(host.message,/файл меню/);
  assert.equal(runHost('JSON.stringify(state)'),before);
});
