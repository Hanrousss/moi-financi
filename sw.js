const CACHE='moi-dengi-private-v1.8.10';
const RELEASE=CACHE.slice('moi-dengi-private-v'.length);
const CORE=['./','./assets/mascot/room-morning.svg?v=1','./assets/mascot/room-garden.svg?v=1','./assets/mascot/pig.webp?v=2','./assets/mascot/reactions.webp?v=4','./iphone-17.html','./assets/cookbook/b1.webp?v=colored-pencil-1','./assets/cookbook/b2.webp?v=colored-pencil-1','./assets/cookbook/b3.webp?v=colored-pencil-1','./assets/cookbook/b3-omelette.png?v=colored-pencil-1','./assets/cookbook/b4.webp?v=colored-pencil-1','./assets/cookbook/b5.webp?v=colored-pencil-1','./assets/cookbook/b6.webp?v=colored-pencil-1','./assets/cookbook/l1.webp?v=colored-pencil-1','./assets/cookbook/l2.webp?v=colored-pencil-1','./assets/cookbook/l3.webp?v=colored-pencil-1','./assets/cookbook/l4.webp?v=colored-pencil-1','./assets/cookbook/l5.webp?v=colored-pencil-1','./assets/cookbook/l6.webp?v=colored-pencil-1','./assets/cookbook/d1.webp?v=colored-pencil-1','./assets/cookbook/d2.webp?v=colored-pencil-1','./assets/cookbook/d3.webp?v=colored-pencil-1','./assets/cookbook/d4.webp?v=colored-pencil-1','./assets/cookbook/d5.webp?v=colored-pencil-1','./assets/cookbook/d6.webp?v=colored-pencil-1','./assets/cookbook/coffee.webp?v=colored-pencil-1','./assets/cookbook/snack.webp?v=colored-pencil-1','./assets/cookbook/generic.webp?v=colored-pencil-1','./assets/cookbook/b7.webp?v=colored-pencil-1','./assets/cookbook/b8.webp?v=colored-pencil-1','./assets/cookbook/b9.webp?v=colored-pencil-1','./assets/cookbook/b10.webp?v=colored-pencil-1','./assets/cookbook/b11.webp?v=colored-pencil-1','./assets/cookbook/b12.webp?v=colored-pencil-1','./assets/cookbook/b13.webp?v=colored-pencil-1','./assets/cookbook/b14.webp?v=colored-pencil-1','./assets/cookbook/b15.webp?v=colored-pencil-1','./assets/cookbook/b16.webp?v=colored-pencil-1','./assets/cookbook/l7.webp?v=colored-pencil-1','./assets/cookbook/l8.webp?v=colored-pencil-1','./assets/cookbook/l9.webp?v=colored-pencil-1','./assets/cookbook/l10.webp?v=colored-pencil-1','./assets/cookbook/l11.webp?v=colored-pencil-1','./assets/cookbook/l12.webp?v=colored-pencil-1','./assets/cookbook/l13.webp?v=colored-pencil-1','./assets/cookbook/l14.webp?v=colored-pencil-1','./assets/cookbook/l15.webp?v=colored-pencil-1','./assets/cookbook/l16.webp?v=colored-pencil-1','./assets/cookbook/d7.webp?v=colored-pencil-1','./assets/cookbook/d8.webp?v=colored-pencil-1','./assets/cookbook/d9.webp?v=colored-pencil-1','./assets/cookbook/d10.webp?v=colored-pencil-1','./assets/cookbook/d11.webp?v=colored-pencil-1','./assets/cookbook/d12.webp?v=colored-pencil-1','./assets/cookbook/d13.webp?v=colored-pencil-1','./assets/cookbook/d14.webp?v=colored-pencil-1','./assets/cookbook/d15.webp?v=colored-pencil-1','./assets/cookbook/d16.webp?v=colored-pencil-1','./assets/cookbook/s2.webp?v=colored-pencil-1','./assets/cookbook/s3.webp?v=colored-pencil-1','./assets/cookbook/s4.webp?v=colored-pencil-1','./assets/cookbook/s5.webp?v=colored-pencil-1','./assets/cookbook/s6.webp?v=colored-pencil-1','./assets/cookbook/s7.webp?v=colored-pencil-1','./assets/cookbook/s8.webp?v=colored-pencil-1','./assets/cookbook/s9.webp?v=colored-pencil-1','./assets/cookbook/s10.webp?v=colored-pencil-1','./assets/cookbook/s11.webp?v=colored-pencil-1','./assets/cookbook/t2.webp?v=colored-pencil-1','./assets/cookbook/t3.webp?v=colored-pencil-1','./assets/cookbook/t4.webp?v=colored-pencil-1','./assets/cookbook/t5.webp?v=colored-pencil-1','./assets/cookbook/t6.webp?v=colored-pencil-1','./assets/cookbook/t7.webp?v=colored-pencil-1','./assets/cookbook/t8.webp?v=colored-pencil-1','./assets/cookbook/t9.webp?v=colored-pencil-1','./assets/cookbook/t10.webp?v=colored-pencil-1','./assets/cookbook/t11.webp?v=colored-pencil-1','./fonts/Caveat.ttf','./index.html','./styles.css?v=1.8.10','./diary.css?v=1.8.10','./personal.js','./weekly-presets.js','./weekly-preset-ui.js','./app.bundle.js?v=1.8.10','./app.js','./model.js','./nutrition.js','./meal-planner.js','./groceries.js','./receipts.js','./receipt-reader.js','./grocery-prices.json','./nutrition-starters.js','./storage.js','./manifest.webmanifest','./icons/favicon.png?v=1.8.10','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png?v=1.8.10','./icons/universal/01-navigation/food.png','./icons/universal/01-navigation/home.png','./icons/universal/01-navigation/month.png','./icons/universal/01-navigation/payments.png','./icons/universal/01-navigation/pet.png','./icons/universal/01-navigation/purchases.png','./icons/universal/01-navigation/savings.png','./icons/universal/01-navigation/settings.png','./icons/universal/02-categories/01-food.png','./icons/universal/02-categories/02-everyday.png','./icons/universal/02-categories/03-sport.png','./icons/universal/02-categories/04-pet.png','./icons/universal/02-categories/05-beauty.png','./icons/universal/02-categories/06-health.png','./icons/universal/02-categories/07-clothing.png','./icons/universal/02-categories/08-gifts.png','./icons/universal/02-categories/09-leisure.png','./icons/universal/02-categories/10-home.png','./icons/universal/02-categories/11-hobby.png','./icons/universal/02-categories/12-unexpected.png','./icons/universal/03-safety/safety.png','./icons/universal/04-avatar/pet-avatar.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('moi-dengi-private-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()))});
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  // Authentication codes must never enter the offline cache.
  if(url.pathname.endsWith('/auth.html'))return;
  // Price snapshots use the network first and retain the last successful offline copy.
  if(url.pathname.endsWith('/grocery-prices.json')){
    event.respondWith(fetch(event.request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put('./grocery-prices.json',copy));}return response;}).catch(()=>caches.match('./grocery-prices.json')));return;
  }
  if(event.request.mode==='navigate'){
    const pageKey=url.pathname.endsWith('/iphone-17.html')?'./iphone-17.html':'./index.html';
    const navigation=async()=>{
      const cache=await caches.open(CACHE);
      try{
        const response=await fetch(event.request);
        if(!response.ok)return (await cache.match(pageKey))||response;
        const copy=response.clone();
        // Keep the installed offline HTML matched to its bundled assets.
        // An older worker can serve newer HTML online without retaining it.
        const html=await response.clone().text();
        if(pageKey==='./iphone-17.html'||html.includes(`app.bundle.js?v=${RELEASE}`))await cache.put(pageKey,copy).catch(()=>{});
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
