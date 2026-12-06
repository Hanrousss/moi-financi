import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=name=>fs.readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('updating to local mode removes only the retired login, preserving finances and images',()=>{
 const source=read('app.js'),fn=source.match(/function clearRetiredCloudSession\(\)\{[^\n]+/)[0];
 const items=new Map([['finansi-cloud-meta-v1','retired session'],['personal-budget-private-v1-state','financial data and pictures'],['unrelated','keep']]);
 vm.runInNewContext(fn+';clearRetiredCloudSession();',{localStorage:{removeItem:key=>items.delete(key)}});
 assert.equal(items.has('finansi-cloud-meta-v1'),false);assert.equal(items.get('personal-budget-private-v1-state'),'financial data and pictures');assert.equal(items.get('unrelated'),'keep');
});
test('the loaded app and offline cache have no cloud SDK, endpoint or account flow',()=>{
 const html=read('index.html'),bundle=read('app.bundle.js'),worker=read('sw.js');
 for(const source of [html,bundle,worker])assert.doesNotMatch(source,/supabase\.co|sb_publishable_|FinansiCloud|FinansiFastCloud|TelegramAuth|mobile-cloud\.js|cloud-config\.js/);
 assert.doesNotMatch(html,/<script[^>]+(?:sync|telegram-auth)\.js/);assert.doesNotMatch(worker,/'\.\/(?:sync|sync-fast|sync-data|mobile-cloud|cloud-config)\.js/);
});
