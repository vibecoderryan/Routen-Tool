const CACHE='routentool-shell-v1.8.0';
const FILES=['./','./index.html','./style.css','./leaflet.css','./leaflet.js','./route-model.js','./editor-model.js','./basemap-style.js','./basemap-controller.js','./vector-frame.js','./plan-tools.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./layers.png','./layers-2x.png','./marker-icon.png','./marker-icon-2x.png','./marker-shadow.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('routentool-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 const scope=new URL(self.registration.scope);
 if(!new URL(e.request.url).pathname.startsWith(scope.pathname))return;
 if(e.request.mode==='navigate'){e.respondWith(caches.match('./index.html').then(r=>r||fetch(e.request)));return}
 const relative='./'+new URL(e.request.url).pathname.slice(scope.pathname.length);
 if(FILES.includes(relative))e.respondWith(caches.match(relative).then(r=>r||fetch(e.request)));
});
