(function(root){
'use strict';
const Cloud=root.FinansiCloud;
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,action){const b=node('button',text,'cloud-button');b.type='button';b.addEventListener('click',action);return b;}
function storeBackup(payload){return new Promise((resolve,reject)=>{const request=indexedDB.open('finansi-cloud-backup-v1',1);request.onupgradeneeded=()=>request.result.createObjectStore('backups');request.onerror=()=>reject(Error('Не удалось сохранить копию перед обменом.'));request.onsuccess=()=>{const db=request.result,tx=db.transaction('backups','readwrite');tx.objectStore('backups').put(payload,'before-cloud');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(Error('Не удалось сохранить копию перед обменом.'));};};});}
root.FinansiCloudUI={attach(host){
  const metaKey='finansi-cloud-meta-v1';let meta;
  try{meta={...Cloud.newMeta(),...JSON.parse(localStorage.getItem(metaKey)||'null')};}catch{meta=Cloud.newMeta();}
  let busyApply=false,timer,engine,live,telegram,authWindow;
  const writeMeta=next=>{localStorage.setItem(metaKey,JSON.stringify(next));meta=next;};
  const client=new root.FinansiFastCloud.Client(root.FinansiCloudConfig,{onSession:session=>writeMeta({...meta,session})});client.setSession(meta.session);
  const panel=node('details',undefined,'settings-group settings-fold cloud-panel');panel.append(node('summary','Синхронизация с Mac / Obsidian'));const content=node('div',undefined,'cloud-content');panel.append(content);document.querySelector('#settings').prepend(panel);
  const canApply=()=>!busyApply&&!document.body.classList.contains('modal-open')&&!document.body.classList.contains('category-layer-open')&&!document.querySelector('dialog[open]')&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);
  function report(status){content.querySelector('[role="status"]')?.replaceChildren(document.createTextNode(status.text));}
  engine=new Cloud.Engine(client,{
    getBundle:()=>({state:host.getState(),sync:meta}),validate:host.validate,canApply,report,
    ack:async(row,hash)=>{writeMeta({...meta,enabled:true,ownerId:client.session.user.id,revision:row.revision,baseline:hash,dirty:Cloud.fingerprint(host.getState())!==hash,lastSync:new Date().toISOString()});live?.start();},
    applyRemote:(payload,row,expected,{pairing=false}={})=>host.enqueue(async()=>{
      if(Cloud.fingerprint(host.getState())!==expected||!pairing&&(!canApply()||meta.dirty))return false;
      busyApply=true;const app=document.querySelector('#app');app.inert=true;
      try{
        const restored=host.validate(payload);await storeBackup(Cloud.copy(host.getState()));
        await host.saveState(restored);host.acceptState(restored);
        writeMeta({...meta,enabled:true,ownerId:client.session.user.id,revision:row.revision,baseline:Cloud.fingerprint(payload),dirty:Cloud.fingerprint(host.getState())!==Cloud.fingerprint(payload),lastSync:new Date().toISOString()});
        live?.start();return true;
      }finally{app.inert=false;busyApply=false;}
    })
  });
  client.rememberLocal(host.getState()).catch(()=>{});
  live=new root.FinansiFastCloud.Live(client,()=>engine.tick());
  telegram=new root.FinansiTelegramAuth.Auth(client,{
    getPending:()=>meta.authPending,savePending:authPending=>writeMeta({...meta,authPending}),
    open:url=>{if(authWindow&&!authWindow.closed)authWindow.location.replace(url);else location.assign(url);},
    error:message=>host.notify(message),complete:async()=>{render();host.notify('Telegram подключён. Ваши данные сохранены.');if(meta.enabled){live.start();engine.tick();}}
  });
  function telegramLogin(){authWindow=window.open('about:blank','_blank');telegram.start().then(()=>host.notify('Подтвердите вход в Telegram, затем вернитесь в Финанси.')).catch(e=>{authWindow?.close();host.notify(e.message);});}
  function dialog(title,description,build,submit){
    const d=node('dialog',undefined,'finansi-cloud-dialog'),form=node('form'),fields=node('div',undefined,'cloud-fields'),error=node('p','');error.setAttribute('role','alert');
    const h=node('h2',title);h.id='finansi-cloud-title';d.setAttribute('aria-labelledby',h.id);form.append(h,node('p',description),fields,error);build(fields);
    const actions=node('div',undefined,'cloud-actions'),cancel=button('Отмена',()=>{d.close();d.remove();}),save=node('button','Продолжить','cloud-button cloud-primary');save.type='submit';actions.append(cancel,save);form.append(actions);d.append(form);document.body.append(d);
    form.addEventListener('submit',async e=>{e.preventDefault();save.disabled=true;error.textContent='';try{await submit(Object.fromEntries(new FormData(form)));d.close();d.remove();render();}catch(e){error.textContent=e.message;save.disabled=false;}});
    d.addEventListener('cancel',e=>{e.preventDefault();d.close();d.remove();});d.showModal();return d;
  }
  function field(parent,title,name,type='text'){const label=node('label',title),input=node('input');input.name=name;input.type=type;input.required=true;label.append(input);parent.append(label);return input;}
  function login(){dialog('Аккаунт Финанси','Это отдельный вход для ваших данных. Используйте ту же почту и пароль в Obsidian.',fields=>{
    field(fields,'Почта','email','email').autocomplete='email';const pass=field(fields,'Пароль','password','password');pass.autocomplete='current-password';pass.minLength=8;
    const label=node('label',undefined,'cloud-check'),check=node('input');check.type='checkbox';check.name='signup';label.append(check,node('span','Создать новый аккаунт Финанси'));fields.append(label);check.addEventListener('change',()=>pass.autocomplete=check.checked?'new-password':'current-password');
  },async v=>{if(v.signup){const ok=await client.signup(v.email.trim(),v.password);host.notify(ok?'Вход выполнен. Выберите начальные данные.':'Подтвердите почту по письму, затем войдите в Финанси.');}else{await client.login(v.email.trim(),v.password);host.notify('Вход выполнен. Выберите начальные данные.');}});}
  function source(){dialog('Какие данные синхронизировать?','При первом подключении начните с данных iPhone. Выбранная версия заменит другую. Перед загрузкой из облака сохраняется копия на этом устройстве.',fields=>{
    const label=node('label','Источник данных'),select=node('select');select.name='source';for(const [value,title]of[['device','Отправить данные этого iPhone в облако'],['cloud','Загрузить данные из облака']]){const option=node('option',title);option.value=value;select.append(option);}label.append(select);fields.append(label);
    const consent=node('label',undefined,'cloud-check'),checkbox=node('input');checkbox.type='checkbox';checkbox.required=true;consent.append(checkbox,node('span','Разрешаю хранение выбранной копии в Supabase и понимаю, что она заменит другую версию.'));fields.append(consent);
  },async v=>{await storeBackup(Cloud.copy(host.getState()));await engine.connect(v.source);host.notify('Устройство подключено. Изменения будут синхронизироваться автоматически.');});}
  function render(){
    content.replaceChildren();const status=node('p',engine.status.text);status.setAttribute('role','status');content.append(status);
    content.append(button(client.session?'Подключить Telegram к этому аккаунту':'Войти через Telegram',telegramLogin));
    if(!client.session)content.append(node('p','Для синхронизации войдите в одинаковый аккаунт Финанси здесь и в Obsidian.'),button('Войти / создать аккаунт',login));
    else {content.append(node('p',client.session.user.email||'Вход выполнен'));const actions=node('div',undefined,'cloud-actions');actions.append(button('Обмен сейчас',()=>engine.tick()),button('Начальные данные / конфликт',source),button('Отключить',async()=>{try{live.stop();telegram.stop();await client.logout();writeMeta({...Cloud.newMeta(),deviceId:meta.deviceId});engine.report('off','Синхронизация отключена. Локальные данные сохранены.');render();}catch(e){host.notify(e.message);}}));content.append(actions);}
    content.append(node('small','Первое подключение: отправьте данные с iPhone, затем в Obsidian загрузите их из облака. Данные разных аккаунтов изолированы.'));
  }
  const api={localChanged(){if(!meta.enabled)return;try{writeMeta({...meta,dirty:true});clearTimeout(timer);timer=setTimeout(()=>engine.tick(),900);}catch{host.notify('Не удалось отметить изменения для синхронизации. Сохраните резервную копию.');}},engine};
  function resume(){telegram.stopped=false;if(meta.authPending)telegram.poll().catch(e=>host.notify(e.message));if(meta.enabled){live.start();engine.tick();}}
  render();setInterval(()=>{if(!document.hidden)resume();},8000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume();else live.stop();});window.addEventListener('focus',resume);window.addEventListener('pagehide',()=>{live.stop();telegram.stop();});resume();return api;
}};
})(globalThis);
