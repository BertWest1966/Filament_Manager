const CACHE='filament-manager-v11-1-9-stable-1';

self.addEventListener('install',e=>{
  e.waitUntil(
    caches.open(CACHE).then(c=>c.addAll([
      './',
      './index.html',
      './voorraad-refills.html',
      './voorraad-spoelen.html',
      './assets/app.css?v=11.1.8',
      './js/app.js?v=11.1.8',
      './js/status-badge.js?v=11.1.9',
      './manifest.webmanifest'
    ]))
  );
  self.skipWaiting();
});

self.addEventListener('activate',e=>{
  e.waitUntil(
    caches.keys().then(keys=>
      Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))
    )
  );
  self.clients.claim();
});

async function addStatusScript(response) {
  if (!response || !response.ok) return response;
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) return response;

  let html = await response.text();
  if (!html.includes('js/status-badge.js')) {
    html = html.replace(
      /<\/body>/i,
      '<script src="./js/status-badge.js?v=11.1.9"></script></body>'
    );
  }

  const headers = new Headers(response.headers);
  ['content-length','content-encoding','content-md5','etag','content-range','accept-ranges']
    .forEach(name => headers.delete(name));

  return new Response(html, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;

  const path = new URL(e.request.url).pathname;
  const isMainPage = e.request.mode==='navigate' &&
    (path.endsWith('/') || path.endsWith('/index.html'));

  e.respondWith(
    fetch(e.request,{cache:'no-store'})
      .then(response => isMainPage ? addStatusScript(response) : response)
      .catch(async()=>{
        const cached = await caches.match(e.request) || await caches.match('./index.html');
        return isMainPage ? addStatusScript(cached) : cached;
      })
  );
});
