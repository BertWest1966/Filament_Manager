const VERSION='12.8.1';
const PREFIX='filament-manager-';
const CACHE=PREFIX+VERSION;
const v='?v='+VERSION;
const FILES=['./','./index.html','./voorraad-refills.html','./voorraad-spoelen.html','./manifest.webmanifest',
  './assets/app.css'+v,'./assets/icon-180.png','./assets/icon-192.png','./assets/icon-512.png',
  './js/app.js'+v,'./js/sync.js'+v,'./js/start.js'+v,'./js/vendor/firebase.js'+v,'./js/vendor/html5-qrcode.min.js'+v,'./js/vendor/qrcode.js'+v];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
// Alleen oude caches van deze app opruimen, niet die van andere apps op hetzelfde adres.
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=='GET'||url.origin!==location.origin)return;
  // Bestanden met een versienummer veranderen nooit: meteen uit de cache.
  if(url.searchParams.get('v')===VERSION){
    e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)));
    return;
  }
  // Pagina's: eerst het net (voor updates), maar niet langer dan 3 seconden wachten.
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const cached=await cache.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?await cache.match('./index.html'):undefined);
    const net=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok)cache.put(e.request,r.clone());return r});
    if(!cached)return net;
    const slow=new Promise(r=>setTimeout(()=>r(cached),3000));
    return Promise.race([net.then(r=>r.ok?r:cached,()=>cached),slow]);
  })());
});
