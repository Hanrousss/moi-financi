import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
function worker(networkResponse){
  const handlers={},deleted=[],saved=[];
  let networkCalls=0,responded,waiting;
  const current=source.match(/const CACHE='([^']+)'/)[1];
  const cache={match:async key=>new Response(key==='./iphone-17.html'?'offline preview':key==='./index.html'?'offline index':'cached bundle'),put:async(key)=>{saved.push(key)},addAll:async()=>{}};
  const context=vm.createContext({URL,Response,
    self:{location:{origin:'https://example.com'},clients:{claim:async()=>{}},skipWaiting:async()=>{},addEventListener:(name,handler)=>handlers[name]=handler},
    caches:{open:async()=>cache,keys:async()=>[current,'moi-dengi-private-v1.0.48','other-app-cache'],delete:async key=>deleted.push(key),match:async key=>new Response(key==='./iphone-17.html'?'offline preview':'offline index')},
    fetch:async()=>{networkCalls++;if(networkResponse)return networkResponse.clone();throw new Error('offline');}
  });
  vm.runInContext(source,context);
  return {handlers,deleted,saved,get networkCalls(){return networkCalls;},
    activate:async()=>{handlers.activate({waitUntil:value=>waiting=value});await waiting;},
    request:async(mode='cors',method='GET',url='https://example.com/app.bundle.js')=>{
      responded=undefined;
      handlers.fetch({request:{mode,method,url},respondWith:value=>responded=value});
      return responded&&await (await responded).text();
    }
  };
}
test('the installed bundle is served from its release cache even without a network',async()=>{
  const w=worker();
  assert.equal(await w.request(),'cached bundle');
  assert.equal(w.networkCalls,0);
});
test('navigation falls back to the saved HTML when offline',async()=>{
  const w=worker();
  assert.equal(await w.request('navigate'),'offline index');
});
test('service worker activation preserves other applications caches on the same origin',async()=>{
  const w=worker();await w.activate();
  assert.deepEqual(w.deleted,['moi-dengi-private-v1.0.48']);
});
test('cross-origin and non-GET requests are not intercepted',async()=>{
  const w=worker();
  assert.equal(await w.request('cors','POST'),undefined);
  assert.equal(await w.request('cors','GET','https://other.example.com/image'),undefined);
});

test('iPhone preview navigation has a separate offline entry from the application',async()=>{
 const w=worker();
 assert.equal(await w.request('navigate','GET','https://example.com/iphone-17.html'),'offline preview');
 assert.equal(await w.request('navigate','GET','https://example.com/'),'offline index');
});

test('navigation keeps working when the network returns an error page',async()=>{
 const w=worker(new Response('outage',{status:503}));
 assert.equal(await w.request('navigate','GET','https://example.com/'),'offline index');
 assert.deepEqual(w.saved,[]);
});
test('a different release HTML is allowed online but is not cached over installed HTML',async()=>{
 const html='<script src="./app.bundle.js?v=other"></script>';
 const w=worker(new Response(html));
 assert.equal(await w.request('navigate','GET','https://example.com/'),html);
 assert.deepEqual(w.saved,[]);
});
