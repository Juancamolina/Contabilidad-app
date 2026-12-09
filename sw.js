const C='facu-conta-v5';const F=['./','index.html','avisos.js?v=1','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();if(r.ok)caches.open(C).then(c=>c.put(e.request,cp));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('index.html'))))});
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
