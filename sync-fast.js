(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./sync.js'),require('./sync-data.js'));else root.FinansiFastCloud=factory(root.FinansiCloud,root.FinansiSyncData);})(typeof globalThis!=='undefined'?globalThis:this,function(Cloud,Data){
'use strict';
class Client extends Cloud.Client{
 constructor(config,options={}){super(config,options);this.media=new Data.Media({put:a=>this.putAsset(a),get:r=>this.getAsset(r)});this.wire=null;this.wireRevision=null;this.wireFormat=null;this.head=null;}
 setSession(session){const before=this.session?.user.id,next=super.setSession(session);if(before!==next?.user.id&&this.media){this.media.reset();this.wire=null;this.wireRevision=null;this.head=null;}return next;}
 async assetRequest(path,options={}){const token=await this.token(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),90000);try{const response=await this.fetch(this.config.url+'/storage/v1/'+path,{...options,headers:{apikey:this.config.key,Authorization:'Bearer '+token,...options.headers},signal:controller.signal,cache:'no-store'});if(!response.ok){let detail;try{detail=await response.json();}catch{}if(options.method==='POST'&&(response.status===409||detail?.error==='Duplicate'||detail?.statusCode==='409'))return null;throw Error('Не удалось передать изображение. Локальная копия сохранена.');}return response;}finally{clearTimeout(timer);}}
 async putAsset(a){await this.assetRequest('object/finansi-media/'+this.session.user.id+'/'+a.hash,{method:'POST',headers:{'Content-Type':a.mime,'x-upsert':'false'},body:a.bytes});}
 async getAsset(ref){const response=await this.assetRequest('object/authenticated/finansi-media/'+this.session.user.id+'/'+ref.$finansiAsset),bytes=new Uint8Array(await response.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));return 'data:'+ref.mime+';base64,'+btoa(binary);}
 async raw(metadata){const token=await this.token();const rows=await this.request('/rest/v1/finansi_states?select=revision,writer_id,updated_at,format_version'+(metadata?'':',payload')+'&user_id=eq.'+encodeURIComponent(this.session.user.id)+'&limit=1',{token,timeout:metadata?15000:90000});return rows?.[0]||null;}
 async loadWire(head){
  if(this.wire&&this.wireRevision===head.revision)return;
  if(this.wire&&this.wireFormat===2&&head.format_version===2&&head.revision>this.wireRevision&&head.revision-this.wireRevision<=100){
   const token=await this.token(),rows=await this.request('/rest/v1/finansi_changes?select=revision,changes&user_id=eq.'+encodeURIComponent(this.session.user.id)+'&revision=gt.'+this.wireRevision+'&revision=lte.'+head.revision+'&order=revision.asc&limit=100',{token});
   if(Array.isArray(rows)&&rows.length===head.revision-this.wireRevision&&rows.every((r,i)=>r.revision===this.wireRevision+i+1)){let next=this.wire;try{for(const r of rows)next=Data.apply(next,r.changes);this.wire=next;this.wireRevision=head.revision;return;}catch{/* A fresh snapshot repairs an incomplete local delta cache. */}}
  }
  const row=await this.raw(false);if(!row)throw Error('Облачная копия отсутствует.');this.wire=Cloud.copy(row.payload);this.wireRevision=row.revision;this.wireFormat=row.format_version||1;this.head={...row,payload:undefined};
 }
 async read({metadata=false}={}){if(metadata){this.head=await this.raw(true);this.headAt=Date.now();return this.head;}const head=this.head&&Date.now()-(this.headAt||0)<1000?this.head:await this.raw(true);this.head=head;if(!head)return null;await this.loadWire(head);return{...this.head,revision:this.wireRevision,payload:await this.media.decode(this.wire)};}
 async write(revision,payload,deviceId){
  const owner=this.session?.user.id;const next=await this.media.encode(payload);if(this.session?.user.id!==owner)throw Error('Аккаунт изменился. Повторите вход.');
  if(revision>0&&!(this.wire&&this.wireRevision===revision)&&this.head?.format_version!==1){const head=await this.raw(true);if(!head||head.revision!==revision)throw new Cloud.Conflict();this.head=head;await this.loadWire(head);}
  const changes=this.wire&&this.wireRevision===revision&&this.wireFormat===2?Data.diff(this.wire,next):[{op:'set',path:[],value:next}];
  if(!changes.length&&this.head?.revision===revision)return this.head;
  const token=await this.token();let row=await this.request('/rest/v1/rpc/save_finansi_delta',{method:'POST',token,timeout:90000,body:{expected_revision:revision,changes,device_id:deviceId}});if(Array.isArray(row))row=row[0];if(!row?.revision)throw Error('Облако не подтвердило запись.');this.wire=Cloud.copy(next);this.wireRevision=row.revision;this.wireFormat=2;this.head=row;return row;
 }
 rememberLocal(state){return this.media.remember(state);}
}
class Live{
 constructor(client,wake,options={}){this.client=client;this.wake=wake;this.WebSocket=options.WebSocket||globalThis.WebSocket;this.closed=true;this.socket=null;this.ref=0;}
 async start(){if(!this.closed)return;this.closed=false;await this.connect();}
 stop(){this.closed=true;clearTimeout(this.retry);clearInterval(this.heartbeat);this.socket?.close();this.socket=null;}
 async connect(){
  if(this.closed||!this.client.session||!this.WebSocket)return;
  try{const owner=this.client.session.user.id,token=await this.client.token();if(this.closed)return;const topic='realtime:finansi:'+owner;
   const ws=new this.WebSocket(this.client.config.url.replace('https://','wss://')+'/realtime/v1/websocket?apikey='+encodeURIComponent(this.client.config.key)+'&vsn=1.0.0');this.socket=ws;
   const send=(event,payload,where=topic)=>{if(ws.readyState===1)ws.send(JSON.stringify({topic:where,event,payload,ref:String(++this.ref)}));};
   ws.onopen=()=>{if(this.closed||this.client.session?.user.id!==owner){ws.close();return;}send('phx_join',{config:{broadcast:{self:false},presence:{key:''},postgres_changes:[{event:'*',schema:'public',table:'finansi_signals',filter:'user_id=eq.'+owner}]},access_token:token});clearInterval(this.heartbeat);this.heartbeat=setInterval(async()=>{try{send('heartbeat',{},'phoenix');const fresh=await this.client.token();send('access_token',{access_token:fresh});}catch{ws.close();}},25000);this.wake();};
   ws.onmessage=e=>{try{const message=JSON.parse(e.data);if(message.event==='postgres_changes'&&message.payload?.data?.record?.user_id===owner&&this.client.session?.user.id===owner)this.wake();}catch{}};
   ws.onerror=()=>ws.close();ws.onclose=()=>{clearInterval(this.heartbeat);if(!this.closed){clearTimeout(this.retry);this.retry=setTimeout(()=>this.connect(),3000);}};
  }catch{if(!this.closed)this.retry=setTimeout(()=>this.connect(),5000);}
 }
}
return{Client,Live};
});
