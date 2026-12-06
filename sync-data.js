(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.FinansiSyncData=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const copy=v=>JSON.parse(JSON.stringify(v));
const forbidden=new Set(['__proto__','prototype','constructor']);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function diff(before,after,path=[]){
 if(equal(before,after))return [];
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 if(object(before)&&object(after)){
  const out=[];for(const k of Object.keys(before))if(!Object.hasOwn(after,k))out.push({op:'remove',path:[...path,k]});
  for(const k of Object.keys(after)){if(forbidden.has(k))throw Error('Недопустимое поле данных.');out.push(...(Object.hasOwn(before,k)?diff(before[k],after[k],[...path,k]):[{op:'set',path:[...path,k],value:copy(after[k])}]));}return out;
 }
 if(Array.isArray(before)&&Array.isArray(after)&&before.every((x,i)=>x&&typeof x==='object'&&x.id&&after[i]?.id===x.id)&&after.length>=before.length){
  const out=[];for(let i=0;i<before.length;i++)out.push(...diff(before[i],after[i],[...path,String(i)]));for(let i=before.length;i<after.length;i++)out.push({op:'set',path:[...path,String(i)],value:copy(after[i])});return out;
 }
 return [{op:'set',path,value:copy(after)}];
}
function apply(input,changes){let result=copy(input);if(!Array.isArray(changes)||changes.length>10000)throw Error('Некорректное обновление.');for(const change of changes){
 const {op,path}=change;if(!['set','remove'].includes(op)||!Array.isArray(path)||path.length>64||path.some(k=>typeof k!=='string'||forbidden.has(k)))throw Error('Некорректное обновление.');
 if(!path.length){if(op!=='set')throw Error('Нельзя удалить все данные.');result=copy(change.value);continue;}
 let parent=result;for(const key of path.slice(0,-1)){if(!parent||!Object.hasOwn(parent,key))throw Error('Пропущена версия данных.');parent=parent[key];}
 const key=path.at(-1);if(Array.isArray(parent)&&(!/^(0|[1-9]\d*)$/.test(key)||Number(key)>parent.length))throw Error('Некорректный индекс.');
 if(op==='remove'){if(Array.isArray(parent))parent.splice(Number(key),1);else delete parent[key];}else parent[key]=copy(change.value);
 }return result;}
const mediaPattern=/^data:(image\/(?:png|jpeg|jpg|webp|gif|avif));base64,([A-Za-z0-9+/=\r\n]+)$/;
const isRef=v=>v&&typeof v==='object'&&!Array.isArray(v)&&typeof v.$finansiAsset==='string';
async function asset(value){const match=typeof value==='string'&&value.match(mediaPattern);if(!match)return null;const encoded=match[2].replace(/[\r\n]/g,''),bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));if(bytes.length>10*1024*1024)return null;const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');return{hash,mime:match[1].replace('image/jpg','image/jpeg'),bytes,value};}
class Media{
 constructor(transport){this.transport=transport;this.local=new Map();this.hashed=new Map();this.uploaded=new Set();}
 reset(){this.local.clear();this.hashed.clear();this.uploaded.clear();}
 async identify(value){if(this.hashed.has(value))return this.hashed.get(value);const found=await asset(value);if(found){this.hashed.set(value,found);this.local.set(found.hash,value);}return found;}
 async encode(value){
  if(typeof value==='string'){const found=await this.identify(value);if(!found)return value;if(!this.uploaded.has(found.hash)){await this.transport.put(found);this.uploaded.add(found.hash);}return{$finansiAsset:found.hash,mime:found.mime,bytes:found.bytes.length};}
  if(Array.isArray(value)){const out=[];for(const v of value)out.push(await this.encode(v));return out;}
  if(value&&typeof value==='object'){const out={};for(const [k,v]of Object.entries(value)){if(forbidden.has(k))throw Error('Недопустимое поле данных.');out[k]=await this.encode(v);}return out;}return value;
 }
 async remember(value){if(typeof value==='string'){await this.identify(value);return;}if(value&&typeof value==='object')for(const v of Object.values(value))await this.remember(v);}
 async decode(value){
  if(isRef(value)){if(!/^[a-f0-9]{64}$/.test(value.$finansiAsset)||!/^image\/(png|jpeg|webp|gif|avif)$/.test(value.mime))throw Error('Некорректное изображение в облаке.');const hash=value.$finansiAsset;if(!this.local.has(hash)){const data=await this.transport.get(value);const found=await this.identify(data);if(found?.hash!==hash)throw Error('Проверка изображения не прошла.');}this.uploaded.add(hash);return this.local.get(hash);}
  if(Array.isArray(value)){const out=[];for(const v of value)out.push(await this.decode(v));return out;}
  if(value&&typeof value==='object'){const out={};for(const[k,v]of Object.entries(value)){if(forbidden.has(k))throw Error('Недопустимое поле данных.');out[k]=await this.decode(v);}return out;}return value;
 }
}
return{diff,apply,Media,asset,isRef};
});
