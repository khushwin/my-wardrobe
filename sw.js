const CACHE="wardrobe-v3";
const SHELL=["./","index.html","config.js","shim.js","app.js","sync.js","manifest.webmanifest","style.css","wood-dark.webp","wood-dark-h.webp","wood-light.webp","cane.webp","rozha-one.woff2","hind-400.woff2","hind-600.woff2","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
/* serve the saved copy at once, refresh it in the background; Drive and sign-in are never cached */
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
  e.respondWith(caches.open(CACHE).then(async c=>{const hit=await c.match(e.request,{ignoreSearch:true});const net=fetch(e.request).then(r=>{if(r.ok||r.type==="opaque")c.put(e.request,r.clone());return r}).catch(()=>hit);
    if(hit){e.waitUntil(net);return hit}return net}))});
