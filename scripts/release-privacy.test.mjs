import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

// Schema-only fixtures contain no real profile, amounts, names or records.
for(const [kind,value] of Object.entries({planner:{kind:'delishki-menu-profile'},backup:{kind:'moi-dengi-full-backup',payload:{}},raw:{periods:{},account:{},settings:{}},menu:{nutrition:{weeks:{},profile:{}}}})){
 test(`release refuses an accidental ${kind} export before generating a bundle`,()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'release-privacy-'));
  try{
   fs.copyFileSync(new URL('../build-bundle.cjs',import.meta.url),path.join(dir,'build-bundle.cjs'));
   fs.writeFileSync(path.join(dir,'accidental-export.json'),JSON.stringify(value));
   const result=spawnSync(process.execPath,['build-bundle.cjs'],{cwd:dir,encoding:'utf8'});
   assert.notEqual(result.status,0);assert.match(result.stderr,/Personal export must not be included in a release/);assert.equal(fs.existsSync(path.join(dir,'app.bundle.js')),false);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
 });
}
