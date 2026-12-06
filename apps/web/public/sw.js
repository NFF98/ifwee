// 只保存公開離線提示，不快取帳號、API 或私人資料。
const CACHE='ifwee-offline-v1';
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.add('/offline.html'))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ifwee-offline-')&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',event=>{
 if(event.request.mode==='navigate'&&new URL(event.request.url).origin===self.location.origin)
 event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html').then(r=>r||Response.error())));
});
