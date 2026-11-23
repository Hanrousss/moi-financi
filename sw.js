const CACHE='moi-dengi-private-v1.4.66';
const CORE=['./','./iphone-17.html','./assets/cookbook/b1.webp','./assets/cookbook/b2.webp','./assets/cookbook/b3.webp','./assets/cookbook/b4.webp','./assets/cookbook/b5.webp','./assets/cookbook/b6.webp','./assets/cookbook/l1.webp','./assets/cookbook/l2.webp','./assets/cookbook/l3.webp','./assets/cookbook/l4.webp','./assets/cookbook/l5.webp','./assets/cookbook/l6.webp','./assets/cookbook/d1.webp','./assets/cookbook/d2.webp','./assets/cookbook/d3.webp','./assets/cookbook/d4.webp','./assets/cookbook/d5.webp','./assets/cookbook/d6.webp','./assets/cookbook/coffee.webp','./assets/cookbook/snack.webp','./assets/cookbook/generic.webp','./fonts/Caveat.ttf','./index.html','./styles.css?v=1.4.66','./app.bundle.js?v=1.4.66','./app.js','./model.js','./nutrition.js','./storage.js','./manifest.webmanifest','./icons/favicon.png?v=1.4.66','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png?v=1.4.66','./icons/universal/01-navigation/food.png','./icons/universal/01-navigation/home.png','./icons/universal/01-navigation/month.png','./icons/universal/01-navigation/payments.png','./icons/universal/01-navigation/pet.png','./icons/universal/01-navigation/purchases.png','./icons/universal/01-navigation/savings.png','./icons/universal/01-navigation/settings.png','./icons/universal/02-categories/01-food.png','./icons/universal/02-categories/02-everyday.png','./icons/universal/02-categories/03-sport.png','./icons/universal/02-categories/04-pet.png','./icons/universal/02-categories/05-beauty.png','./icons/universal/02-categories/06-health.png','./icons/universal/02-categories/07-clothing.png','./icons/universal/02-categories/08-gifts.png','./icons/universal/02-categories/09-leisure.png','./icons/universal/02-categories/10-home.png','./icons/universal/02-categories/11-hobby.png','./icons/universal/02-categories/12-unexpected.png','./icons/universal/03-safety/safety.png','./icons/universal/04-avatar/pet-avatar.png'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('moi-dengi-private-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()))});
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  if(event.request.mode==='navigate'){
    const pageKey=url.pathname.endsWith('/iphone-17.html')?'./iphone-17.html':'./index.html';
    event.respondWith(fetch(event.request).then(response=>{const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(pageKey,copy));return response}).catch(()=>caches.match(pageKey)));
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
