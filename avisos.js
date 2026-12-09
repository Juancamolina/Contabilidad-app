/* Facu Conta · recordatorios diarios (web push) */
(()=>{
const VAPID='BIM0NRGjuXJS32MY8ucQKkYVPB5TkN3yS3Atrk54SUxHi9bemvKXGVJ1oA92k9AfZUFEisHhmqbzMQ-qoOAGFgA';
const BUZON='https://ntfy.sh/facuconta-fffee1d0a4aae83b658d57d2';
const LK='facu-avisos-v1',DIA=864e5;
let A={};try{A=JSON.parse(localStorage.getItem(LK))||{}}catch(e){}
const guardar=()=>{try{localStorage.setItem(LK,JSON.stringify(A))}catch(e){}};
if(!A.id){A.id=(crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2)+Date.now());guardar()}
if(!A.hora)A.hora=20;
const $=s=>document.querySelector(s);
const FC=()=>window.FC;
const esIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const instalada=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const soporta=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
function estado(){
  if(!soporta())return esIOS&&!instalada()?'instalar':'nosoporta';
  if(Notification.permission==='denied')return 'bloqueado';
  if(Notification.permission==='granted'&&A.sub)return 'on';
  return 'off';
}
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const deB64u=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
/* el mensaje va cifrado: solo el servidor de avisos lo puede leer */
async function cifrar(obj){
  const cs=crypto.subtle;
  const pub=await cs.importKey('raw',deB64u(VAPID),{name:'ECDH',namedCurve:'P-256'},false,[]);
  const ef=await cs.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const bits=await cs.deriveBits({name:'ECDH',public:pub},ef.privateKey,256);
  const k=await cs.importKey('raw',await cs.digest('SHA-256',bits),'AES-GCM',false,['encrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const c=await cs.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(obj)));
  return JSON.stringify({v:1,e:b64u(await cs.exportKey('raw',ef.publicKey)),iv:b64u(iv),c:b64u(c)});
}
async function ping(forzar){
  if(!A.sub)return;
  if(!forzar&&A.ult&&Date.now()-A.ult<3*36e5)return;
  const S=FC()&&FC().S||{};
  const d={id:A.id,sub:A.sub,name:S.name||'Dani',last:S.last||'',streak:S.streak||0,hora:A.hora,t:Date.now()};
  try{await fetch(BUZON,{method:'POST',body:await cifrar(d)});A.ult=Date.now();guardar()}catch(e){}
}
async function suscribir(){
  const reg=await navigator.serviceWorker.ready;
  let s=await reg.pushManager.getSubscription();
  if(!s)s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:deB64u(VAPID)});
  A.sub=s.toJSON();guardar();
}
async function activar(){
  try{
    const p=await Notification.requestPermission();
    if(p!=='granted'){pintar();return false}
    await suscribir();
    await ping(true);
    const reg=await navigator.serviceWorker.ready;
    const n=(FC()&&FC().S.name)||'Dani';
    reg.showNotification('¡Listo, '+n+'! 🐶',{body:'Facu te va a avisar todos los días para que no pierdas tu racha. Guau 🐾',icon:'icon-192.png',tag:'facu-hola'});
    pintar();return true;
  }catch(e){alert('No se pudieron activar los avisos: '+(e&&e.message||e));pintar();return false}
}
window.avisosPing=ping;
/* tarjeta en "Yo" */
const HORAS=[[9,'9:00'],[13,'13:00'],[18,'18:00'],[20,'20:00'],[21,'21:00']];
function pintar(){
  const el=$('#avisosCard');if(!el)return;
  const e=estado();let h='<div class="card"><b>🔔 Recordatorios de Facu</b>';
  if(e==='on'){
    h+=`<p class="muted" style="margin:6px 0 0">Activados. Si no has practicado, Facu te escribe a esta hora:</p><div class="chips">${HORAS.map(([v,t])=>`<button class="chip ${A.hora===v?'on':''}" data-avh="${v}">${t}</button>`).join('')}</div><button class="btn ghost" id="avTest">Probar un aviso</button>`;
  }else if(e==='off'){
    h+=`<p class="muted" style="margin:6px 0 0">Facu te avisa todos los días para que no pierdas tu racha. ¡Es bien insistente!</p><button class="btn" id="avOn">Activar recordatorios</button>`;
  }else if(e==='bloqueado'){
    h+=`<p class="muted" style="margin:6px 0 0">Los avisos están bloqueados. Para activarlos ve a <b>Ajustes › Notificaciones › Facu Conta</b> y permite las notificaciones.</p>`;
  }else if(e==='instalar'){
    h+=`<p class="muted" style="margin:6px 0 0">Para recibir recordatorios, abre Facu Conta desde su ícono en la pantalla de inicio (Compartir › Agregar a inicio).</p>`;
  }else{
    h+=`<p class="muted" style="margin:6px 0 0">Este navegador no permite avisos. En iPhone, abre la app desde su ícono de inicio (iOS 16.4 o más nuevo).</p>`;
  }
  el.innerHTML=h+'</div>';
}
window.avisosCard=pintar;
document.addEventListener('click',async ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.id==='avOn'||b.id==='avSi'){if(b.id==='avSi')$('#modal').hidden=true;await activar();return}
  if(b.id==='avNo'){$('#modal').hidden=true;return}
  if(b.id==='avVolver'){$('#modal').hidden=true;return}
  if(b.dataset.avh){A.hora=+b.dataset.avh;guardar();pintar();ping(true);return}
  if(b.id==='avTest'){const reg=await navigator.serviceWorker.ready;reg.showNotification('Facu te extrañaaa 🐶',{body:'Así te van a llegar los recordatorios. ¿Practicamos?',icon:'icon-192.png',tag:'facu-test'});}
});
/* después de una lección: preguntar una vez cada 3 días, como Duolingo */
window.avisosTrasLeccion=()=>{
  if(estado()!=='off'||!FC())return;
  if(A.preg&&Date.now()-A.preg<3*DIA)return;
  if(!$('#modal').hidden)return;
  A.preg=Date.now();guardar();
  const S=FC().S;
  FC().modal(`<div style="width:130px;margin:0 auto">${FC().facu('happy',true)}</div><h2>¿Te aviso mañana, ${FC().nm()}?</h2><p class="muted">Facu te manda un recordatorio para que no se corte tu racha${S.streak>1?' de '+S.streak+' días':''}. 🐾</p><button class="btn" id="avSi">¡Sí, avísame!</button><button class="btn ghost" id="avNo">Ahora no</button>`);
};
/* al abrir: renovar suscripción, limpiar globito, y saludar si volvió después de días */
async function alAbrir(){
  try{navigator.clearAppBadge&&navigator.clearAppBadge()}catch(e){}
  if(soporta()&&Notification.permission==='granted'){try{await suscribir();ping(false)}catch(e){}}
  const f=FC();if(!f)return;const S=f.S;
  if(S.last&&S.started){
    const d=Math.round((new Date(f.today())-new Date(S.last))/DIA);
    if(d>=2&&A.volvio!==f.today()&&$('#modal').hidden){
      A.volvio=f.today();guardar();
      f.modal(`<div style="width:130px;margin:0 auto">${f.facu('happy',true)}</div><h2>¡Volviste, ${f.nm()}! 🥹</h2><p class="muted">Facu te extrañó muchooo estos ${d} días. ¿Hacemos una lección cortita?</p><button class="btn" id="avVolver">¡Vamos!</button>`);
    }
  }
}
addEventListener('load',()=>setTimeout(alAbrir,800));
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(alAbrir,500)});
})();
