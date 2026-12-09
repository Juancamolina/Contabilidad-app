const C='facu-conta-v6';const F=['./','index.html','avisos.js?v=1','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
/* la página: red primero, pero con señal mala (más de 4 s) o sin internet abre lo guardado.
   lo demás (íconos, letra, avisos.js): lo guardado al tiro y se actualiza por detrás */
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const nav=e.request.mode==='navigate';
  const red=fetch(e.request).then(r=>{if(r.ok||r.type==='opaque'){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r});
  red.catch(()=>{});
  const guardado=()=>caches.match(e.request).then(r=>r||(nav?caches.match('index.html'):undefined));
  if(!nav){e.respondWith(guardado().then(r=>r||red));return}
  const lento=new Promise(ok=>setTimeout(ok,4000)).then(guardado).then(r=>r||red);
  e.respondWith(Promise.race([red.catch(()=>guardado().then(r=>r||Response.error())),lento]));
});
/* recordatorios de Facu */
self.addEventListener('push',e=>{
  let d={};try{d=e.data?e.data.json():{}}catch(x){d={body:e.data&&e.data.text()}}
  const t=[self.registration.showNotification(d.title||'Facu Conta 🐶',{body:d.body||'¿Practicamos un ratito?',icon:'icon-192.png',badge:'icon-192.png',tag:d.tag||'facu',data:{url:d.url||'./'}})];
  if(self.navigator&&self.navigator.setAppBadge)t.push(self.navigator.setAppBadge(1).catch(()=>{}));
  e.waitUntil(Promise.all(t));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if('focus' in c)return c.focus()}return clients.openWindow((e.notification.data&&e.notification.data.url)||'./')}));
});
