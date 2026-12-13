// ════════════════════════════════════════════════════════════════
//  PEÑA TERCER TIEMPO · v5
//  Web pública de solo lectura + panel de administrador (cuenta de Firebase).
//  Todos los datos viven en Firebase Realtime Database.
// ════════════════════════════════════════════════════════════════
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase, ref, set, get, push, remove, update, onValue }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const fbApp = initializeApp({
  apiKey: "AIzaSyCcoVMjTkWhIDaLS-fg1WgDnHo8eq97knU",
  authDomain: "pena3tiempo.firebaseapp.com",
  databaseURL: "https://pena3tiempo-default-rtdb.firebaseio.com",
  projectId: "pena3tiempo",
  storageBucket: "pena3tiempo.firebasestorage.app",
  messagingSenderId: "933315277467",
  appId: "1:933315277467:web:5afbf225a5dddd82180c3e"
});
const db = getDatabase(fbApp), auth = getAuth(fbApp);

// ── ESTADO ──────────────────────────────────────────────────────
const S = { config:{}, players:{}, guests:{}, matches:{}, activeMatch:null, seasons:{}, events:{}, news:{}, caja:{}, sponsors:{}, multas:{}, private:{} };
const loaded = new Set();
let IS_ADMIN = false;
const UI = {
  page:'inicio', partidosTab:null, rankTab:'puntos', rankSeason:null,
  playerQuery:'', playerFilter:'todos',
  builder:{ date:null, sel:new Set(), method:'balanced', A:[], B:[], capA:null, capB:null, built:false },
};
const POS = ['Portero','Defensa','Centrocampista','Delantero'];
const POS_IC = { Portero:'🧤', Defensa:'🛡️', Centrocampista:'⚙️', Delantero:'🎯' };
const DAYS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];

// ── UTILIDADES ──────────────────────────────────────────────────
const $ = (sel, root=document) => root.querySelector(sel);
const $$ = (sel, root=document) => [...root.querySelectorAll(sel)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr = o => o ? Object.entries(o).map(([k,v]) => ({...v, _key:k})) : [];
const everyone = () => arr(S.players).sort((a,b) => (a.name||'').localeCompare(b.name||'', 'es'));
const players = () => everyone().filter(p => p.rol !== 'invitado');   // jugadores de la peña
// Invitados: gente que viene a jugar algún día sin ser de la peña. Juegan y marcan, pero no entran en la clasificación.
const person = k => S.players[k] || S.guests[k] || {};
const isGuest = k => S.players[k] ? S.players[k].rol === 'invitado' : !!S.guests[k];
const pName = k => person(k).name || '—';
const inv = k => isGuest(k) ? '<span style="display:inline-block;font-size:8.5px;font-weight:800;letter-spacing:.4px;color:var(--mu);border:1px solid var(--b2);border-radius:5px;padding:0 4px;margin-left:4px;vertical-align:middle;line-height:14px;font-family:var(--fb)">INV.</span>' : '';
const guestTag = k => isGuest(k) ? ' <span class="bdg mu" style="padding:1px 6px;font-size:9px">Inv.</span>' : '';
const guests = () => everyone().filter(p => p.rol === 'invitado').sort((a,b) => (b.lastPlayed||'').localeCompare(a.lastPlayed||'') || (a.name||'').localeCompare(b.name||'', 'es'));
const ymd = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today = () => ymd(new Date());
const dt = s => new Date((s||today())+'T12:00:00');
const fDate = (s, o={day:'numeric',month:'short',year:'numeric'}) => s ? dt(s).toLocaleDateString('es-ES', o) : '';
const fDay = s => fDate(s, {weekday:'long', day:'numeric', month:'short'});
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : (b || a + 's'));
const cfg = () => ({
  name: S.config.peña || 'Peña Tercer Tiempo',
  cuota: +S.config.cuota || 20,
  freq: +S.config.frecuencia || 1,
  day: S.config.matchDay ?? 4,
  time: S.config.matchTime || '21:00',
  teamA: { name: S.config.teamA?.name || 'Morado',   color: S.config.teamA?.color || '#8b5cf6' },
  teamB: { name: S.config.teamB?.name || 'Amarillo', color: S.config.teamB?.color || '#facc15' },
});
const dbUpdate = obj => update(ref(db), obj);
const newKey = path => push(ref(db, path)).key;

function toast(msg, ms=2400){
  const t = $('#toast'); t.innerHTML = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}
function hashStr(s){ let h=0; for (const c of s) h = Math.imul(31,h) + c.charCodeAt(0) | 0; return Math.abs(h); }
const AV_COLORS = ['#e2272f','#f5c22b','#ff7a45','#2fd27a','#3fa7ff','#b07cff','#ff5c8a','#21c7c7'];
function ava(p, size=40){
  const col = AV_COLORS[hashStr(p?._key || p?.name || 'x') % AV_COLORS.length];
  const st = `width:${size}px;height:${size}px;border:2px solid ${col}`;
  if (p?.photo) return `<img class="av" src="${esc(p.photo)}" style="${st}" alt="" loading="lazy">`;
  const ini = (p?.name || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0,2).toUpperCase();
  return `<div class="av" style="${st};color:${col};font-size:${Math.round(size*.4)}px">${esc(ini)}</div>`;
}
// ── Iconos propios (trazo, heredan el color del texto)
const ICONS = {
  home:'<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h4.5v-6h4v6h4.5V10"/>',
  ball:'<circle cx="12" cy="12" r="9"/><path d="m12 7.6 3.5 2.5-1.3 4.1H9.8l-1.3-4.1z"/><path d="M12 7.6V3.2M15.5 10.1l4.2-1.3M14.2 14.2l2.6 3.6M9.8 14.2l-2.6 3.6M8.5 10.1 4.3 8.8"/>',
  trophy:'<path d="M8 4h8v5.5a4 4 0 0 1-8 0z"/><path d="M8 6H5.2a3 3 0 0 0 3 4.2M16 6h2.8a3 3 0 0 1-3 4.2"/><path d="M12 13.5V17M8.5 21h7M10 17h4l.7 4H9.3z"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.2" cy="9" r="2.6"/><path d="M16 14.1a5 5 0 0 1 5.5 5"/>',
  grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',
  flag:'<path d="M5.5 21V4"/><path d="M5.5 4.5h11.5l-2.2 4.2 2.2 4.3H5.5"/>',
  wallet:'<rect x="3" y="6.5" width="18" height="13.5" rx="2.6"/><path d="M16 13.2h2.2"/><path d="M5.5 6.5 15 3.6a1.5 1.5 0 0 1 1.9 1.4v1.5"/>',
  cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.6"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="8.5" cy="14.5" r=".6" fill="currentColor"/><circle cx="12" cy="14.5" r=".6" fill="currentColor"/>',
  mega:'<path d="M4 10.2v3.6h3.2l7.3 4.2V6L7.2 10.2z"/><path d="M17.6 9.4a3.6 3.6 0 0 1 0 5.2M7.2 13.8l1.6 5.2h2.6l-1.1-4.5"/>',
  chart:'<path d="M4 4v16h16"/><path d="m7.5 15 3.6-4.2 3 2.8 5-6.1"/>',
  medal:'<circle cx="12" cy="15" r="5.2"/><path d="m8.6 11.1-2.8-7.6h4.1L12 8.9l2.1-5.4h4.1l-2.8 7.6"/><path d="m12 12.6.9 1.7 1.8.3-1.3 1.3.3 1.9-1.7-.9-1.7.9.3-1.9-1.3-1.3 1.8-.3z" fill="currentColor" stroke="none"/>',
  rules:'<path d="M6.5 3.5h9.5l3.5 3.5v13.5H6.5z"/><path d="M15.5 3.5V7.5h4M9.5 11.5h7M9.5 15h7M9.5 18.2h4.2"/>',
  gear:'<circle cx="12" cy="12" r="3.1"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3.9a7.6 7.6 0 0 0-2.6-1.5L14.1 2.5h-4.2l-.4 2.5a7.6 7.6 0 0 0-2.6 1.5l-2.3-.9-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.3-.9a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4.2l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.3.9 2-3.4z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  star:'<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  assist:'<path d="M4.5 19.5 18 6"/><path d="M10 5.5h8.5V14"/>',
  cards:'<rect x="4" y="5" width="11" height="15" rx="2" transform="rotate(-8 9.5 12.5)"/><rect x="9.5" y="4" width="11" height="15" rx="2" transform="rotate(8 15 11.5)"/>',
  list:'<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
  glove:'<path d="M7 21v-6.5L4.6 11a1.6 1.6 0 0 1 2.6-1.9L9 11V5a1.5 1.5 0 0 1 3 0v4.5V4a1.5 1.5 0 0 1 3 0v5.5V5.5a1.5 1.5 0 0 1 3 0V15c0 3.3-2.4 6-5.5 6z"/>',
  whistle:'<circle cx="9" cy="14" r="5"/><path d="M12.5 10.5 21 7v4l-6.5 1.7"/><path d="M7 4l1.2 2.6M3.5 6.2 5.8 8"/>',
};
const ic = (n, extra='') => `<svg class="ico" ${extra} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]||''}</svg>`;
const shirt = (c, size=74) => `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><path d="M22 6 10 12 4 26l9 4 3-6v34h32V24l3 6 9-4-6-14-12-6c-1 5-5 8-10 8s-9-3-10-8z" fill="${esc(c)}" stroke="rgba(255,255,255,.65)" stroke-width="2" stroke-linejoin="round"/><path d="M22 6c1 5 5 8 10 8s9-3 10-8" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="2"/></svg>`;
const fdots = form => `<div class="fdots">${(form||[]).slice(-5).map(r => `<span class="fdot ${r}"></span>`).join('')}</div>`;
function payBadge(pay){
  return pay === 'pagado' ? '<span class="bdg ok">Pagado</span>'
       : pay === 'parcial' ? '<span class="bdg warn">Parcial</span>'
       : '<span class="bdg no">Pendiente</span>';
}
function shuffle(a){ for (let i=a.length-1; i>0; i--){ const j=Math.random()*(i+1)|0; [a[i],a[j]]=[a[j],a[i]]; } return a; }
async function sha(s){
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('p3t:' + s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2,'0')).join('');
}
function resizeImg(file, max=320){
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = ev => { const img = new Image();
      img.onload = () => { const k = Math.min(1, max/Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .82)); };
      img.onerror = rej; img.src = ev.target.result; };
    r.onerror = rej; r.readAsDataURL(file);
  });
}
function pickPhoto(max=320){
  return new Promise(res => {
    const inp = $('#file-photo'); inp.value = '';
    inp.onchange = async () => { const f = inp.files[0]; if (!f) return res(null);
      try { res(await resizeImg(f, max)); } catch { toast('⚠️ No se pudo leer la imagen'); res(null); } };
    inp.click();
  });
}
function wa(text, phone){
  const url = phone ? `https://wa.me/34${String(phone).replace(/\D/g,'').replace(/^34(?=\d{9}$)/,'')}?text=` : 'https://wa.me/?text=';
  window.open(url + encodeURIComponent(text), '_blank');
}
function confetti(){
  const c = document.createElement('div'); c.className = 'confetti';
  const cols = ['#e2272f','#f5c22b','#ffffff','#ff7a45'];
  for (let i=0; i<70; i++){
    const p = document.createElement('i');
    p.style.left = Math.random()*100 + 'vw'; p.style.background = cols[i % cols.length];
    p.style.animationDuration = 1.6 + Math.random()*1.6 + 's'; p.style.animationDelay = Math.random()*.4 + 's';
    c.appendChild(p);
  }
  document.body.appendChild(c); setTimeout(() => c.remove(), 3800);
}

// Próximo día de partido (por defecto jueves a las 21:00)
function regularMatchDate(){
  const { day, time } = cfg(); const [hh, mm] = time.split(':').map(Number);
  const d = new Date(); const t = new Date(d); t.setHours(hh||21, mm||0, 0, 0);
  let add = (day - d.getDay() + 7) % 7; if (add === 0 && d > new Date(t.getTime() + 2*3600e3)) add = 7;
  t.setDate(t.getDate() + add); return t;
}
// Foto de portada: nueva ubicación (media/hero) o la antigua (config/heroPhoto) mientras se migra
const heroSrc = () => S.hero || S.config.heroPhoto || '';
// Días sin partido (festivos): config/noMatch = { 'AAAA-MM-DD': 'motivo' }
const noMatch = () => S.config.noMatch || {};
function nextMatchDate(){ const t = regularMatchDate(), st = typeof activeSeason === 'function' ? activeSeason()?.startDate : null;
  for (let i = 0; i < 60 && (noMatch()[ymd(t)] != null || (st && ymd(t) < st)); i++) t.setDate(t.getDate() + 7); return t; }
// Jornadas jugadas antes de usar la web (para peñas que empiezan con la temporada ya empezada)
const jPrev = s => Math.max(0, parseInt(s?.jPrev) || 0);
// Festivos fijos en España para sugerir (los que caigan en día de partido)
const FESTIVOS = { '01-01': 'Año Nuevo', '01-06': 'Reyes', '05-01': 'Día del Trabajo', '08-15': 'Asunción', '10-12': 'Fiesta Nacional', '11-01': 'Todos los Santos', '12-06': 'Constitución', '12-08': 'Inmaculada', '12-24': 'Nochebuena', '12-25': 'Navidad', '12-31': 'Nochevieja' };
function festivosSugeridos(){
  const out = [], d = regularMatchDate(), nm = noMatch();
  for (let i = 0; i < 53; i++){ const k = ymd(d), f = FESTIVOS[k.slice(5)]; if (f && nm[k] == null) out.push([k, f]); d.setDate(d.getDate() + 7); }
  return out;
}
function lastMatchDay(){
  const d = new Date(); d.setDate(d.getDate() - ((d.getDay() - cfg().day + 7) % 7)); return ymd(d);
}

// ── HOJAS (ventanas que suben desde abajo) ──────────────────────
const sheets = [];
function openSheet(title, body, opts={}){
  const ov = document.createElement('div'); ov.className = 'sheet-ov';
  ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="sheet-h"><div class="sheet-grab"></div>
    <div class="sheet-t">${title}</div><button class="sheet-x" aria-label="Cerrar">✕</button></div>
    <div class="sheet-b">${body}</div></div>`;
  ov.addEventListener('click', e => { if (e.target === ov) closeSheet(); });
  $('.sheet-x', ov).onclick = () => closeSheet();
  document.body.appendChild(ov); requestAnimationFrame(() => ov.classList.add('open'));
  document.body.classList.add('noscroll');
  sheets.push({ ov, onClose: opts.onClose });
  return $('.sheet-b', ov);
}
function closeSheet(){
  const s = sheets.pop(); if (!s) return;
  s.ov.classList.remove('open'); setTimeout(() => s.ov.remove(), 260);
  s.onClose?.(); if (!sheets.length) document.body.classList.remove('noscroll');
}
function closeAllSheets(){ while (sheets.length) closeSheet(); }
function confirmBox(msg, okLabel, fn, danger=true){
  const b = openSheet('¿Seguro?', `<p class="confirm-msg">${msg}</p>
    <div class="row2"><button class="btn ghost" data-x="no">Cancelar</button><button class="btn ${danger?'danger':'primary'}" data-x="ok">${okLabel}</button></div>`);
  $('[data-x=no]', b).onclick = closeSheet;
  $('[data-x=ok]', b).onclick = async () => { closeSheet(); await fn(); };
}

