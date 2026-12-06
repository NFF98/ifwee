// 只保存公開離線提示；以 PWA scope 隔離快取，不快取登入、API 或私人資料。
const PREFIX='ifwee-offline:'+self.registration.scope+':';
const CACHE=PREFIX+'v2';
const offline=new URL('offline.html',self.registration.scope).href;
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.add(offline))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.mode==='navigate'&&url.origin===self.location.origin&&url.href.startsWith(self.registration.scope))
 event.respondWith(fetch(event.request).catch(()=>caches.match(offline).then(r=>r||Response.error())));
});
