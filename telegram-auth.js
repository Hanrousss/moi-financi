(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.FinansiTelegramAuth=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
function encode(bytes){return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');}
async function proof(){const verifier=encode(crypto.getRandomValues(new Uint8Array(32)));return{verifier,challenge:encode(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))};}
class Auth{
 constructor(client,host){this.client=client;this.host=host;this.running=false;this.stopped=false;}
 async relay(body){return this.client.request('/functions/v1/finansi-auth-handoff',{method:'POST',body});}
 async start(){
  this.stopped=false;if(this.running||this.starting)throw Error('Подтвердите уже открытый вход в Telegram.');
  this.starting=true;try{
  const {verifier,challenge}=await proof(),handoff=await this.relay({action:'start',challenge});
  if(!handoff.requestId||!handoff.pollSecret||!handoff.redirectUri?.startsWith('https://hanrousss.github.io/moi-financi/auth.html?request='))throw Error('Не удалось начать вход.');
  const pending={...handoff,verifier,expectedUser:this.client.session?.user.id||null};
  const query=new URLSearchParams({provider:'custom:telegram',redirect_to:handoff.redirectUri,code_challenge:challenge,code_challenge_method:'s256'});
  let url;
  if(pending.expectedUser){query.set('skip_http_redirect','true');const response=await this.client.request('/auth/v1/user/identities/authorize?'+query,{token:await this.client.token()});url=response?.url;}
  else url=this.client.config.url+'/auth/v1/authorize?'+query;
  if(typeof url!=='string'||!url.startsWith(this.client.config.url+'/auth/v1/authorize?')&&!url.startsWith('https://oauth.telegram.org/'))throw Error('Сервис не вернул адрес Telegram.');
  await this.host.savePending(pending);this.host.open(url);this.poll().catch(e=>this.host.error(e.message));
  }finally{this.starting=false;}
 }
 async poll(){
  if(this.running||this.stopped)return;let pending=this.host.getPending();if(!pending)return;this.running=true;
  try{
   while(!this.stopped&&this.host.getPending()?.requestId===pending.requestId){
    if(Date.now()>pending.expiresAt)throw Error('Время входа истекло. Нажмите «Войти через Telegram» ещё раз.');
    const result=await this.relay({action:'poll',requestId:pending.requestId,pollSecret:pending.pollSecret});
    if(result.status==='failed')throw Error('Вход в Telegram отменён. Можно повторить.');
    if(this.stopped)return;
    if(result.status==='ready'){
     const session=await this.client.request('/auth/v1/token?grant_type=pkce',{method:'POST',body:{auth_code:result.code,code_verifier:pending.verifier}});
     if(!session?.access_token||!session?.user?.id)throw Error('Не удалось подтвердить вход.');
     if(pending.expectedUser&&session.user.id!==pending.expectedUser)throw Error('Telegram связан с другим аккаунтом. Текущие данные сохранены.');
     this.client.setSession(session);await this.client.onSession(this.client.session);await this.host.savePending(null);
     await this.relay({action:'consume',requestId:pending.requestId,pollSecret:pending.pollSecret}).catch(()=>{});await this.host.complete();return;
    }
    await new Promise(resolve=>setTimeout(resolve,1500));pending=this.host.getPending()||pending;
   }
  }catch(error){if(!this.stopped)await this.host.savePending(null);throw error;}finally{this.running=false;}
 }
 stop(){this.stopped=true;}
}
return{Auth,proof};
});
