const CACHE='moi-dengi-private-v1.12.12';
const RELEASE='1.12.12';
const BOARD_RELEASE='1.12.12';
const CORE=['./seasonal-pig.css?v=1.12.12','./budget-rescue.css?v=1.12.12','./assets/months/seasonal-pigs.webp','./menu.html?v=1.12.12','./assets/cookbook/b2.webp','./assets/cookbook/b3.webp','./assets/cookbook/b5.webp','./assets/cookbook/l3.webp','./assets/cookbook/d1.webp','./assets/cookbook/d6.webp','./assets/cookbook/snack.webp','./assets/cookbook/b8.webp','./assets/cookbook/b9.webp','./assets/cookbook/b13.webp','./assets/cookbook/b16.webp','./assets/cookbook/l9.webp','./assets/cookbook/l12.webp','./assets/cookbook/l13.webp','./assets/cookbook/l16.webp','./assets/cookbook/d11.webp','./assets/cookbook/d12.webp','./assets/cookbook/d13.webp','./assets/cookbook/d14.webp','./assets/cookbook/d15.webp','./assets/cookbook/s2.webp','./assets/cookbook/s5.webp','./assets/cookbook/s6.webp','./board.css?v=1.12.12','./assets/board/bag.png','./assets/board/book.png','./assets/board/card.png','./assets/board/coin.png','./assets/board/dumbbell.png','./assets/board/gift.png','./assets/board/home.png','./assets/board/paw.png','./assets/board/shoe.png','./assets/board/pulse.png','./assets/board/heartbeat.png','./assets/board/heartline.png','./assets/board/rings.png','./assets/board/bolt.png','./assets/board/flame.png','./assets/board/wallet.png','./','./months.css?v=1.12.12','./assets/months/1.png','./assets/months/2.png','./assets/months/3.png','./assets/months/4.png','./assets/months/5.png','./assets/months/6.png','./assets/months/7.png','./assets/months/8.png','./assets/months/9.png','./assets/months/10.png','./assets/months/11.png','./assets/months/12.png','./assets/mascot/room-morning.svg?v=1','./assets/mascot/room-garden.svg?v=1','./assets/mascot/pig.webp?v=2','./assets/mascot/reactions.webp?v=4','./iphone-17.html','./test.html','./fonts/Caveat.ttf','./index.html','./styles.css?v=1.12.12','./diary.css?v=1.12.12','./personal.js','./app.bundle.js?v=1.12.12','./app.js','./model.js','./nutrition.js','./groceries.js','./receipts.js','./storage.js','./manifest-kopilochka.webmanifest','./icons/lifie-pig-32.png','./icons/lifie-pig-192.png','./icons/lifie-pig-512.png','./icons/icon-192.png','./icons/icon-512.png','./icons/lifie-pig-180.png','./icons/universal/01-navigation/food.png','./icons/universal/01-navigation/home.png','./icons/universal/01-navigation/month.png','./icons/universal/01-navigation/payments.png','./icons/universal/01-navigation/pet.png','./icons/universal/01-navigation/purchases.png','./icons/universal/01-navigation/savings.png','./icons/universal/01-navigation/settings.png','./icons/universal/02-categories/01-food.png','./icons/universal/02-categories/02-everyday.png','./icons/universal/02-categories/03-sport.png','./icons/universal/02-categories/04-pet.png','./icons/universal/02-categories/05-beauty.png','./icons/universal/02-categories/06-health.png','./icons/universal/02-categories/07-clothing.png','./icons/universal/02-categories/08-gifts.png','./icons/universal/02-categories/09-leisure.png','./icons/universal/02-categories/10-home.png','./icons/universal/02-categories/11-hobby.png','./icons/universal/02-categories/12-unexpected.png','./icons/universal/03-safety/safety.png','./icons/universal/04-avatar/pet-avatar.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('moi-dengi-private-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()))});
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  // Authentication codes must never enter the offline cache.
  if(url.pathname.endsWith('/auth.html'))return;
  if(url.pathname.endsWith('/menu.html')){
    event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(event.request))||fetch(event.request)));
    return;
  }
  if(event.request.mode==='navigate'){
    const pageKey=url.pathname.endsWith('/iphone-17.html')?'./iphone-17.html':url.pathname.endsWith('/test.html')?'./test.html':'./index.html';
    const navigation=async()=>{
      const cache=await caches.open(CACHE);
      try{
        const response=await fetch(event.request,{cache:'no-store'});
        if(!response.ok)return (await cache.match(pageKey))||response;
        const copy=response.clone();
        // Keep the installed offline HTML matched to its bundled assets.
        // An older worker can serve newer HTML online without retaining it.
        const html=await response.clone().text();
        if(pageKey!=='./index.html'||(html.includes(`app.bundle.js?v=${RELEASE}`)&&html.includes(`board.css?v=${BOARD_RELEASE}`)))await cache.put(pageKey,copy).catch(()=>{});
        return response;
      }catch{
        return (await cache.match(pageKey))||new Response('Подключись к интернету и попробуй снова открыть «Делишки».',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
      }
    };
    event.respondWith(navigation());
    return;
  }
  // Versioned application assets always come from the same installed build.
  // Mixing a newer HTML page with an older bundle can change calculations.
  event.respondWith(caches.open(CACHE).then(async cache=>{
    const cached=await cache.match(event.request);
    if(cached)return cached;
    const response=await fetch(event.request);
    if(response.ok)await cache.put(event.request,response.clone());
    return response;
  }));
});
