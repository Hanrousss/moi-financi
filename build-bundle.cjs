const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = __dirname;

function read(name) {
  return fs.readFileSync(path.join(root, name), 'utf8');
}

function stripExports(source) {
  return source
    .replace(/^export\s+(?=(?:async\s+)?(?:const|let|var|function|class)\b)/gm, '')
    .replace(/^export\s*\{[^}]*\};?\s*$/gm, '');
}

function stripImports(source) {
  return source.replace(/^import\s+\{[\s\S]*?\}\s+from\s+['"][^'"]+['"];\s*/gm, '');
}

// A release may contain public catalogs and manifests, never a personal export.
function assertNoPersonalExports(dir) {
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    if(['.git','node_modules'].includes(entry.name))continue;
    const file=path.join(dir,entry.name);
    if(entry.isDirectory()){assertNoPersonalExports(file);continue;}
    if(!entry.name.endsWith('.json'))continue;
    let value;try{value=JSON.parse(fs.readFileSync(file,'utf8'));}catch{continue;}
    if(value&&typeof value==='object'&&(
      value.kind==='moi-dengi-full-backup'||
      value.kind==='delishki-menu-profile'||value.life?.mealPlanner||
      value.payload?.periods&&value.payload?.account||
      value.periods&&value.account&&value.settings||
      value.nutrition?.weeks&&value.nutrition?.profile
    ))throw new Error(`Personal export must not be included in a release: ${path.relative(root,file)}`);
  }
}
assertNoPersonalExports(root);

const bundle = [
  "'use strict';",
  '// Generated fallback bundle for file:// and simple static hosting.',
  '// Includes legacy menu validation so full backups remain compatible.',
  stripExports(read('model.js')),
  stripExports(read('receipts.js')),
  stripImports(stripExports(read('groceries.js'))),
  stripImports(stripExports(read('nutrition.js'))),
  // Keep the storage module private and preserve the aliases imported by app.js.
  'const {loadPersistentState,savePersistentState,clearPersistentState}=(()=>{',
  stripExports(read('storage.js')),
  'return {loadPersistentState:loadState,savePersistentState:saveState,clearPersistentState:clearState};})();',
  stripExports(read('personal.js')),
  stripImports(stripExports(read('mascot.js'))),
  stripExports(read('envelope-film.js')),
  stripExports(read('first-plan.js')),
  stripExports(read('seasonal-pig.js')),
  stripImports(stripExports(read('budget-rescue.js'))),
  stripImports(stripExports(read('welcome.js'))),
  stripImports(read('app.js'))
].join('\n\n');

// The actual production entry is the committed bundle, not the source modules.
// Fail the build before writing it if source syntax or release assets disagree.
new vm.Script(bundle, {filename:'app.bundle.js'});
new vm.Script(read('sw.js'), {filename:'sw.js'});
const menuScript=read('menu.html').split('<script>')[1]?.split('</script>')[0];
if(!menuScript)throw new Error('Missing daily menu');
new vm.Script(menuScript,{filename:'menu.html'});
const version=read('app.js').match(/const APP_BUILD='([^']+)'/)?.[1];
if(!version||!read('sw.js').includes(`menu.html?v=${version}`)||!read('index.html').includes(`app.bundle.js?v=${version}`)||!read('index.html').includes(`styles.css?v=${version}`)||!read('sw.js').includes(`private-v${version}`)||!read('sw.js').includes(`app.bundle.js?v=${version}`)||!read('sw.js').includes(`styles.css?v=${version}`)){
  throw new Error('APP_BUILD, HTML assets and service worker must have the same version');
}
const core=read('sw.js').match(/const CORE=(\[[^;]+\]);/)?.[1];
if(!core)throw new Error('Service worker CORE is missing');
for(const asset of vm.runInNewContext(core)){
  const name=asset.split('?')[0];
  if(!fs.existsSync(path.join(root,name)))throw new Error(`Missing offline asset: ${asset}`);
}
const manifest=JSON.parse(read('manifest.webmanifest'));
for(const entry of manifest.icons||[]){
  if(!fs.existsSync(path.join(root,entry.src)))throw new Error(`Missing manifest icon: ${entry.src}`);
}
fs.writeFileSync(path.join(root, 'app.bundle.js'), bundle, 'utf8');
console.log('Built app.bundle.js');
