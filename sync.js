(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.FinansiCloud=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const copy=value=>JSON.parse(JSON.stringify(value));
function stable(value){if(Array.isArray(value))return '['+value.map(stable).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+stable(value[key])).join(',')+'}';return JSON.stringify(value);}
function fingerprint(value){const text=stable(value);let a=2166136261,b=3339675911;for(let i=0;i<text.length;i++){a=Math.imul(a^text.charCodeAt(i),16777619);b=Math.imul(b^text.charCodeAt(i),2246822519);}return(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');}
function newMeta(){return{enabled:false,revision:null,ownerId:null,baseline:null,dirty:false,deviceId:globalThis.crypto?.randomUUID?.()||'00000000-0000-4000-8000-'+Math.random().toString(16).slice(2,14).padEnd(12,'0'),session:null,lastSync:null};}
class Conflict extends Error{constructor(){super('Данные изменились на другом устройстве. Выберите, какую версию сохранить. Обе локальные копии сохранены.');this.name='SyncConflict';}}
class Client{
  constructor(config,options={}){
    if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(config.url)||!config.key?.startsWith('sb_publishable_'))throw Error('Некорректная конфигурация облака.');
    this.config=config;this.fetch=options.fetch||globalThis.fetch.bind(globalThis);this.session=null;this.onSession=options.onSession||(()=>{});
  }
  async request(path,{method='GET',body,token}={}){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try{
      const response=await this.fetch(this.config.url+path,{method,headers:{apikey:this.config.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal,cache:'no-store'});
      let data;try{data=await response.json();}catch{data=null;}
      if(!response.ok){if(data?.message?.includes('FINANSI_SYNC_CONFLICT'))throw new Conflict();if(data?.code==='email_address_not_authorized')throw Error('Для первого подключения используйте почту владельца Supabase. Для других адресов нужно настроить отправку писем.');if(data?.code==='email_not_confirmed')throw Error('Сначала подтвердите почту по письму, затем войдите снова.');const error=Error(response.status===401||response.status===400&&/invalid.*credentials/i.test(data?.msg||'')?'Проверьте почту и пароль. Возможно, нужно подтвердить почту.':response.status===429?'Слишком много запросов. Подождите немного.':`Облако вернуло ошибку ${response.status}. Данные остаются на устройстве.`);error.status=response.status;throw error;}
      return data;
    }catch(error){if(error.name==='AbortError'||error instanceof TypeError)throw Error('Нет соединения с облаком. Изменения сохранены на устройстве.');throw error;}finally{clearTimeout(timer);}
  }
  setSession(session){this.session=session?.access_token?{access_token:session.access_token,refresh_token:session.refresh_token,expires_at:session.expires_at||Math.floor(Date.now()/1000)+(session.expires_in||3600),user:{id:session.user.id,email:session.user.email}}:null;return this.session;}
  async login(email,password){const data=await this.request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});this.setSession(data);await this.onSession(this.session);return this.session;}
  async signup(email,password){const data=await this.request('/auth/v1/signup',{method:'POST',body:{email,password}});if(data?.access_token){this.setSession(data);await this.onSession(this.session);}return !!data?.access_token;}
  async token(){if(!this.session)throw Error('Войдите в аккаунт Финанси.');if(this.session.expires_at*1000<Date.now()+60000){const prior=this.session.user.id;const next=await this.request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:this.session.refresh_token}});if(next.user?.id!==prior)throw Error('Аккаунт изменился. Подключите устройство заново.');this.setSession(next);await this.onSession(this.session);}return this.session.access_token;}
  async read(){const token=await this.token();const rows=await this.request('/rest/v1/finansi_states?select=revision,payload,writer_id,updated_at&user_id=eq.'+encodeURIComponent(this.session.user.id)+'&limit=1',{token});return rows?.[0]||null;}
  async write(revision,payload,deviceId){const token=await this.token();let row=await this.request('/rest/v1/rpc/save_finansi_state',{method:'POST',token,body:{expected_revision:revision,next_payload:payload,device_id:deviceId}});if(Array.isArray(row))row=row[0];if(!row?.revision||!row.payload)throw Error('Облако вернуло неполную запись.');return row;}
  async logout(){if(this.session){try{await this.request('/auth/v1/logout',{method:'POST',token:await this.token()});}finally{this.session=null;await this.onSession(null);}}}
}
class Engine{
  constructor(client,host){this.client=client;this.host=host;this.busy=false;this.status={kind:'off',text:'Синхронизация не подключена'};}
  report(kind,text){this.status={kind,text};this.host.report?.(this.status);}
  async tick(){
    if(this.busy)return;this.busy=true;
    try{
      const initial=this.host.getBundle(),meta=initial.sync||newMeta();
      if(!meta.enabled||!this.client.session){this.report('off','Синхронизация не подключена');return;}
      if(meta.ownerId!==this.client.session.user.id){this.report('pair','Подключите этот аккаунт к данным устройства');return;}
      if(meta.revision===null){this.report('pair','Выберите начальные данные для синхронизации');return;}
      const remote=await this.client.read();
      const current=this.host.getBundle(),now=current.sync||meta;
      if(!now.enabled||now.ownerId!==this.client.session?.user.id)return;
      const localHash=fingerprint(current.state),dirty=now.dirty||localHash!==now.baseline;
      if(dirty){
        if((remote?.revision||0)!==now.revision){
          if(remote&&fingerprint(remote.payload)===localHash){await this.host.ack(remote,localHash);this.report('ok','Все изменения синхронизированы');return;}
          this.report('conflict','Есть изменения на обоих устройствах. Нужен выбор версии.');return;
        }
        this.report('busy','Сохраняю изменения в облако…');
        const row=await this.client.write(now.revision,copy(current.state),now.deviceId);
        await this.host.ack(row,localHash);this.report('ok','Изменения отправлены на другие устройства');
      }else if(remote&&remote.revision<now.revision){this.report('conflict','Облачная копия старее известной версии. Выберите данные вручную.');}
      else if(remote&&remote.revision!==now.revision){
        this.host.validate(remote.payload);
        if(!this.host.canApply?.()&&this.host.canApply){this.report('waiting','Есть обновление. Применю после закрытия формы.');return;}
        const applied=await this.host.applyRemote(copy(remote.payload),remote,localHash);
        this.report(applied?'ok':'waiting',applied?'Получены изменения с другого устройства':'Сначала сохраните открытые изменения');
      }else if(!remote){this.report('conflict','Облачная копия отсутствует. Подключите начальные данные заново.');}
      else this.report('ok','Все изменения синхронизированы');
    }catch(error){this.report(error.name==='SyncConflict'?'conflict':'error',error.message);}finally{this.busy=false;}
  }
  async connect(source){
    if(this.busy)throw Error('Дождитесь окончания синхронизации.');this.busy=true;
    try{
      const bundle=this.host.getBundle(),meta=bundle.sync||newMeta();if(!this.client.session)throw Error('Войдите в аккаунт Финанси.');
      if(meta.ownerId&&meta.ownerId!==this.client.session.user.id)throw Error('Эти данные уже связаны с другим аккаунтом. Сначала сохраните резервную копию и отключите прежний аккаунт.');
      const remote=await this.client.read(),hash=fingerprint(bundle.state);
      if(source==='cloud'){
        if(!remote)throw Error('В облаке пока нет данных. Сначала подключите iPhone и отправьте его данные.');this.host.validate(remote.payload);
        const ok=await this.host.applyRemote(copy(remote.payload),remote,hash,{pairing:true});if(!ok)throw Error('Данные на устройстве изменились. Повторите подключение.');
      }else if(source==='device'){
        this.host.validate(bundle.state);
        const row=await this.client.write(remote?.revision||0,copy(bundle.state),meta.deviceId);
        await this.host.ack(row,hash,{pairing:true});
      }else throw Error('Выберите источник данных.');
      this.report('ok','Устройство подключено. Синхронизация работает автоматически.');
    }finally{this.busy=false;}
  }
}
return{Client,Engine,Conflict,stable,fingerprint,newMeta,copy};
});
