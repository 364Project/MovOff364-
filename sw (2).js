const V='move364-v62',T='tiles364',CDN=['https://unpkg.com/leaflet@1.9.4/dist/leaflet.css','https://unpkg.com/leaflet@1.9.4/dist/leaflet.js','https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'];
const FILES=['./','index.html','app.js','style.css','manifest.json','studio.html','studio.js','video.html','video.js',...['icon','logo','lari','jalan','sepeda','pin-start','pin-finish','pin-km','medali','confetti','piala','stopwatch','petir','bendera','api'].map(n=>'assets/'+n+'.png'),...CDN];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>Promise.all(FILES.map(u=>c.add(u).catch(()=>{})))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==V&&n!==T).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
if(u.hostname==='tile.openstreetmap.org'){e.respondWith(caches.open(T).then(async c=>(await c.match(r))||fetch(r).catch(()=>new Response('',{status:504}))));return}
if(u.hostname==='nominatim.openstreetmap.org')return;
e.respondWith(caches.match(r,{ignoreSearch:true}).then(h=>{const n=fetch(r).then(x=>{if(x.ok&&(u.origin===location.origin||/unpkg|cdnjs/.test(u.hostname)))caches.open(V).then(c=>c.put(r,x.clone()));return x}).catch(()=>h);return h||n}))});
