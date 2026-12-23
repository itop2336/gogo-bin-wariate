const cacheName='dy-desk-v33-move';
const files=['./home-tip.js','./stats.mjs','./totals.mjs','./route-leaflet.css','./route-leaflet.js','./route-map.css','./route-map.mjs','./route-address.mjs','./route-map-index.json','./tokyo.json','./sf-core.mjs','./sf.mjs','./sf-map.mjs','./sf.css','./sf-pdf.mjs','./','./style.css','./app.mjs','./parser.mjs','./narrow.mjs','./excel.mjs','./ydh.mjs','./scanner.mjs','./scan-tone.mjs','./copy.mjs','./driver.mjs','./route-cache.mjs','./continuous.mjs','./vendor/zxing-browser.min.js','./vendor/xlsx.mjs','./manifest.webmanifest','./gogo-text-192.png','./gogo-text-512.png','./vendor/pdf.min.mjs','./vendor/pdf.worker.min.mjs','./vendor/pdf-lib.min.js'];
const assets=new Set(files.map(path=>new URL(path,self.registration.scope).href));
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(files.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const names=await caches.keys();
  await Promise.all(names.filter(name=>name.startsWith('dy-desk-')&&name!==cacheName).map(name=>caches.delete(name)));
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||!assets.has(event.request.url))return;
 event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(event.request))||fetch(event.request)));
});
