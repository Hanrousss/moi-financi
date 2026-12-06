(async()=>{
'use strict';
const params=new URLSearchParams(location.search),id=params.get('request'),code=params.get('code'),failed=params.has('error');history.replaceState(null,'','./auth.html');
const status=document.getElementById('status');
if(!id||!code&&!failed){status.textContent='Подтверждение не найдено. Вернитесь в Финанси и начните вход ещё раз.';return;}
try{const config=globalThis.FinansiCloudConfig,response=await fetch(config.url+'/functions/v1/finansi-auth-handoff',{method:'POST',headers:{apikey:config.key,'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({action:'finish',requestId:id,code,failed})}),result=await response.json();if(!response.ok||!result.ok)throw Error();status.textContent=failed?'Вход отменён. Вернитесь в Финанси, чтобы повторить.':'Telegram подтвердил вход. Вернитесь в открытое приложение Финанси или Obsidian — подключение завершится автоматически.';}catch{status.textContent='Не удалось передать подтверждение. Вернитесь в Финанси и повторите вход.';}
})();
