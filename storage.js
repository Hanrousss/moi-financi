const DB_NAME='personal-budget-private-v1';
const STORE='state';
const KEY='app';
const FALLBACK_KEY='personal-budget-private-v1-state';
const STORAGE_KIND='moi-dengi-storage';
let lastRevision=0, databaseWasReachable=false;

function openDB(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE);};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
function storedValue(value){
  if(value?.kind===STORAGE_KIND)return {state:value.state,revision:Number(value.revision)||0};
  if(!value)return null;
  const {__storageRevision=0,__storageDeleted=false,...state}=value;
  return {state:__storageDeleted?null:state,revision:Number(__storageRevision)||0};
}
function readDatabaseWithDeadline(){
  // Give an unresponsive IndexedDB a deadline on launch. The pending read may
  // finish later; it never writes. If there is no fallback copy, do not seed
  // over a store we could not read.
  let timer;
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('IndexedDB read timeout')),6000);});
  return Promise.race([readDatabase(),deadline]).finally(()=>clearTimeout(timer));
}
async function readDatabase(){
  const db=await openDB();
  try{
    return await new Promise((resolve,reject)=>{
      const transaction=db.transaction(STORE,'readonly');
      const request=transaction.objectStore(STORE).get(KEY);
      request.onsuccess=()=>resolve(request.result||null);
      request.onerror=()=>reject(request.error);
      transaction.onabort=()=>reject(transaction.error||new Error('Хранилище недоступно'));
    });
  }finally{db.close();}
}
function storageConflict(){
  return Object.assign(new Error('Данные уже изменены в другом окне.'),{code:'storage-conflict'});
}
function readFallback(){
  try{return storedValue(JSON.parse(localStorage.getItem(FALLBACK_KEY)||'null'));}catch{return null;}
}
function newestValue(database,fallback){
  return [database,fallback].filter(Boolean).sort((a,b)=>b.revision-a.revision)[0]||null;
}
function checkedValue(snapshot,newest,expected){
  if((newest?.revision||0)!==expected)throw storageConflict();
  const revision=Math.max(Date.now(),expected+1);
  return snapshot?{...snapshot,__storageRevision:revision}:{__storageRevision:revision,__storageDeleted:true};
}
async function writeDatabaseChecked(snapshot,expected){
  const db=await openDB();
  try{
    return await new Promise((resolve,reject)=>{
      // Serializes the revision read and the write across every connection,
      // including browsers in which the localStorage mirror is unavailable.
      const transaction=db.transaction(STORE,'readwrite');
      const store=transaction.objectStore(STORE),request=store.get(KEY);
      let value,conflict=null,checked=false;
      request.onsuccess=()=>{
        try{
          value=checkedValue(snapshot,newestValue(storedValue(request.result),readFallback()),expected);
          checked=true;
          store.put(value,KEY);
        }catch(error){
          conflict=error;
          transaction.abort?.();
          reject(error);
        }
      };
      request.onerror=()=>reject(request.error||new Error('Не удалось проверить сохранение'));
      transaction.oncomplete=()=>resolve(value);
      const failed=()=>reject(conflict||Object.assign(new Error('Не удалось сохранить данные'),{cause:transaction.error,revisionChecked:checked}));
      transaction.onerror=failed;
      transaction.onabort=failed;
    });
  }finally{db.close();}
}
export async function loadState(){
  let database=null,readError=null;
  try{database=storedValue(await readDatabaseWithDeadline());databaseWasReachable=true;}catch(error){readError=error??new Error('Хранилище недоступно');}
  const newest=newestValue(database,readFallback());
  if(!newest&&readError)throw readError;
  lastRevision=newest?.revision||0;
  return newest?.state||null;
}
async function saveSnapshot(snapshot){
  const expected=lastRevision;
  let value;
  try{
    value=await writeDatabaseChecked(snapshot,expected);
  }catch(error){
    if(error?.code==='storage-conflict')throw error;
    // A failed transaction must not allow stale writes to its fallback.
    // Re-check the mirror and fail safely if the loaded revision can no longer
    // be seen and the database could not be checked.
    const fallback=readFallback();
    if((fallback?.revision||0)>expected)throw storageConflict();
    if(!error?.revisionChecked&&(databaseWasReachable||(fallback?.revision||0)!==expected))throw Object.assign(new Error('Не удалось проверить последнюю версию данных.'),{code:'storage-conflict'});
    value=checkedValue(snapshot,{revision:expected},expected);
    try{localStorage.setItem(FALLBACK_KEY,JSON.stringify(value));}
    catch{throw new Error('Оба локальных хранилища недоступны');}
    lastRevision=value.__storageRevision;
    return;
  }
  // The committed database is authoritative. Never mirror an older revision
  // over a newer mirror after another connection has already committed.
  try{
    if((readFallback()?.revision||0)<=value.__storageRevision)localStorage.setItem(FALLBACK_KEY,JSON.stringify(value));
  }catch{}
  lastRevision=value.__storageRevision;
  databaseWasReachable=true;
}
export async function saveState(state){
  const snapshot=JSON.parse(JSON.stringify(state));
  // Web Locks also serialize the rare localStorage-only fallback path.
  const locks=globalThis.navigator?.locks;
  if(locks?.request)return locks.request(DB_NAME,()=>saveSnapshot(snapshot));
  return saveSnapshot(snapshot);
}
export async function clearState(){
  // An empty copy with a revision prevents an unavailable, older store from
  // resurrecting deleted data after a later reload.
  await saveState(null);
}
