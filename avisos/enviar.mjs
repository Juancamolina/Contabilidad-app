// Facu Conta · manda los recordatorios diarios (lo corre GitHub Actions cada 30 min)
import webpush from 'web-push';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const PUB = 'BIM0NRGjuXJS32MY8ucQKkYVPB5TkN3yS3Atrk54SUxHi9bemvKXGVJ1oA92k9AfZUFEisHhmqbzMQ-qoOAGFgA';
const BUZON = process.env.BUZON || 'https://ntfy.sh/facuconta-fffee1d0a4aae83b658d57d2';
const PRIV = (process.env.VAPID_PRIVATE || '').trim();
const DIR = process.env.ESTADO_DIR || 'estado';
const PRUEBA = process.env.PRUEBA === 'true';
const ZONA = 'America/Santiago';
const URL_APP = 'https://juancamolina.github.io/Contabilidad-app/';

function diag(t) { try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, 'ultimo.txt'), new Date().toISOString() + '\n' + t + '\n'); } catch (e) {} console.log(t); }
if (!PRIV) { diag('Falta el secreto VAPID_PRIVATE: no se manda nada.'); process.exit(0); }
try { webpush.setVapidDetails(URL_APP, PUB, PRIV); }
catch (e) { diag(`Clave VAPID_PRIVATE no válida (largo ${PRIV.length}, ${/^[A-Za-z0-9_-]+$/.test(PRIV) ? 'solo base64url' : 'tiene caracteres extra'}): ${e.message}`); process.exit(0); }

const b64u = s => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const sha = b => crypto.createHash('sha256').update(b).digest();

// --- estado guardado (cifrado, en la rama avisos-estado) ---
const KEST = sha('estado:' + PRIV);
const FEST = path.join(DIR, 'estado.enc');
function leerEstado() {
  try {
    const raw = Buffer.from(fs.readFileSync(FEST, 'utf8'), 'base64');
    const iv = raw.subarray(0, 12), tag = raw.subarray(12, 28), c = raw.subarray(28);
    const d = crypto.createDecipheriv('aes-256-gcm', KEST, iv); d.setAuthTag(tag);
    return JSON.parse(Buffer.concat([d.update(c), d.final()]).toString());
  } catch (e) { return { devs: {}, env: {} }; }
}
function guardarEstado(st) {
  const iv = crypto.randomBytes(12), ci = crypto.createCipheriv('aes-256-gcm', KEST, iv);
  const c = Buffer.concat([ci.update(JSON.stringify(st)), ci.final()]);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FEST, Buffer.concat([iv, ci.getAuthTag(), c]).toString('base64'));
}

// --- mensajes que manda la app (cifrados con la clave pública) ---
function descifrar(txt) {
  const m = JSON.parse(txt);
  const ec = crypto.createECDH('prime256v1'); ec.setPrivateKey(b64u(PRIV));
  const k = sha(ec.computeSecret(b64u(m.e)));
  const c = b64u(m.c), tag = c.subarray(c.length - 16), body = c.subarray(0, c.length - 16);
  const d = crypto.createDecipheriv('aes-256-gcm', k, b64u(m.iv)); d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(body), d.final()]).toString());
}
async function leerBuzon() {
  const r = await fetch(BUZON + '/json?poll=1&since=all');
  if (!r.ok) throw new Error('buzón ' + r.status);
  const out = [];
  for (const l of (await r.text()).split('\n')) {
    if (!l.trim()) continue;
    try { const ev = JSON.parse(l); if (ev.event === 'message' && ev.message) out.push(descifrar(ev.message)); } catch (e) {}
  }
  return out;
}

// --- hora de Chile ---
function ahoraChile() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { hoy: `${p.year}-${p.month}-${p.day}`, min: (+p.hour) * 60 + (+p.minute) };
}
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// --- frases (estilo Duolingo, a la chilena) ---
const F = {
  hoy: [
    ['Facu te extrañaaa 🐶', '¿Practicamos un ratito, {n}? Son 3 minutitos.'],
    ['Guau guau 🐾', 'Facu trajo la pelota… y un balance general. ¿Jugamos?'],
    ['{n}, ¿y la lección de hoy? 👀', 'Facu está sentadito esperándote en el mapa.'],
    ['Ya po, {n} 😄', 'Una lección cortita y Facu mueve la cola todo el día.'],
    ['Pssst… 🐶', 'El activo corriente no se va a estudiar solo, cachai.'],
    ['Facu dice: "wof" 🐾', 'Traducción: ¿practicamos contabilidad? 💕'],
    ['Hora de la contabilidad 📒', 'El Debe y el Haber te mandan saludos, {n}.'],
    ['¿Un cafecito y una lección? ☕', 'Facu ya está listo. Tú pones las ganas.'],
    ['Facu se puso su collar azul 🐶', 'Está regio y esperándote para practicar.'],
    ['Chanchita está ahorrando 🐷', 'Pero le faltas tú para gastar las lucas. ¿Vamos?'],
  ],
  racha: [
    ['🔥 ¡Tu racha de {s} días se apaga!', 'Quedan pocas horas, {n}. Una lección y la salvamos con Facu.'],
    ['Facu está nervioso 😰', 'Tu racha de {s} días está en peligro. ¡Salvémosla!'],
    ['¡No sueltes la racha, {n}! 🔥', '{s} días seguidos… ¿los vamos a perder por un ratito? ¡Ni a palos! 😤'],
  ],
  extrana: [
    ['Facu te extrañaaaa 🥺', 'Hace {d} días que no vienes… ¿practicamos aunque sea un poquito?'],
    ['{n}, ¿me olvidaste? 🐶💔', 'Facu sigue esperándote con la colita moviéndose.'],
    ['Facu se comió un estado de resultados 😱', 'Ven a ayudarlo a armarlo de nuevo.'],
    ['Te extrañamos harto 🥺', 'Facu y Chanchita no son lo mismo sin ti, {n}.'],
    ['Facu está mirando la puerta 🚪🐶', 'Cada vez que suena el celular cree que eres tú.'],
  ],
  lejos: [
    ['Facu no pierde la fe 🐶', 'Cuando quieras volvemos, {n}. Aquí te esperamos.'],
    ['Un ladrido de cariño 🐾', 'Facu guardó tu lugar en el mapa. Vuelve cuando quieras.'],
  ],
};
const elegir = (lista, semilla) => lista[Math.abs(semilla) % lista.length];
const llenar = (t, d) => t.replace(/\{n\}/g, d.name || 'Dani').replace(/\{s\}/g, d.streak).replace(/\{d\}/g, d.dias);

async function main() {
  const st = leerEstado();
  st.devs ||= {}; st.env ||= {};
  let cambio = false;
  const log = [];

  // 1) leer novedades de la app
  try {
    for (const m of await leerBuzon()) {
      if (!m || !m.id || !m.sub || !m.sub.endpoint) continue;
      const v = st.devs[m.id];
      if (!v || (m.t || 0) > (v.t || 0)) { st.devs[m.id] = { ...v, ...m }; cambio = true; }
    }
  } catch (e) { log.push('No se pudo leer el buzón: ' + e.message); }
  // máximo 6 teléfonos, los más recientes
  const ids = Object.keys(st.devs).sort((a, b) => (st.devs[b].t || 0) - (st.devs[a].t || 0));
  for (const id of ids.slice(6)) { delete st.devs[id]; cambio = true; }

  // 2) decidir a quién avisar
  const { hoy, min } = ahoraChile();
  const nDia = Math.floor(Date.parse(hoy) / 864e5);
  for (const [id, d] of Object.entries(st.devs)) {
    const env = st.env[id] ||= {};
    let msg = null, clave = null;
    if (PRUEBA) {
      msg = ['Facu te extrañaaa 🐶', 'Esto es una prueba: así te van a llegar los recordatorios, {n}. 💕']; clave = 'prueba';
    } else if (d.last !== hoy) {
      const dias = d.last ? diasEntre(d.last, hoy) : 1;
      d.dias = dias;
      const hora = Math.min(22, Math.max(8, +d.hora || 20)) * 60;
      if (min >= hora && min < 23 * 60 + 30 && env.a !== hoy) {
        // tras 2 semanas sin jugar, solo cada 3 días (como Duolingo, pero menos pesado)
        if (dias <= 14 || nDia % 3 === 0) {
          msg = dias >= 15 ? elegir(F.lejos, nDia) : dias >= 2 ? elegir(F.extrana, nDia) : elegir(F.hoy, nDia);
          clave = 'a';
        } else env.a = hoy;
      } else if (min >= 22 * 60 + 30 && min < 23 * 60 + 45 && env.b !== hoy && env.a === hoy && dias === 1 && (d.streak || 0) >= 2) {
        msg = elegir(F.racha, nDia); clave = 'b';
      }
    }
    if (!msg) continue;
    const cuerpo = JSON.stringify({ title: llenar(msg[0], d), body: llenar(msg[1], d), tag: 'facu-' + clave, url: './' });
    try {
      await webpush.sendNotification(d.sub, cuerpo, { TTL: 6 * 3600, urgency: 'normal' });
      log.push(`Aviso ${clave} enviado a un teléfono (${hoy}).`);
    } catch (e) {
      log.push(`Error ${e.statusCode || ''} al enviar: ${(e.body || e.message || '').toString().slice(0, 120)}`);
      if (e.statusCode === 404 || e.statusCode === 410) { delete st.devs[id]; delete st.env[id]; }
    }
    if (clave !== 'prueba') env[clave] = hoy;
    cambio = true;
  }

  // 3) latido mensual para que GitHub no apague el horario
  const latido = path.join(DIR, 'latido.txt');
  let ult = ''; try { ult = fs.readFileSync(latido, 'utf8').trim(); } catch (e) {}
  const escribirLatido = !ult || diasEntre(ult, hoy) >= 20;

  if (cambio || escribirLatido) {
    guardarEstado(st);
    fs.writeFileSync(latido, hoy + '\n');
    fs.writeFileSync(path.join(DIR, 'ultimo.txt'), `${new Date().toISOString()}\nteléfonos: ${Object.keys(st.devs).length}\n${log.join('\n')}\n`);
  }
  console.log(`Hoy ${hoy} ${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')} Chile · teléfonos: ${Object.keys(st.devs).length}`);
  log.forEach(l => console.log(l));
}
main().catch(e => { diag('Error: ' + (e && e.stack || e)); process.exit(0); });
