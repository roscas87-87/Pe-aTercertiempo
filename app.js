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
function nextMatchDate(){
  const { day, time } = cfg(); const [hh, mm] = time.split(':').map(Number);
  const d = new Date(); const t = new Date(d); t.setHours(hh||21, mm||0, 0, 0);
  let add = (day - d.getDay() + 7) % 7; if (add === 0 && d > new Date(t.getTime() + 2*3600e3)) add = 7;
  t.setDate(t.getDate() + add); return t;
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


// ════════════════════════════════════════════════════════════════
//  AVISO DE ERRORES
//  Si a alguien le falla algo en su móvil, se apunta en /errors (solo lo puede leer el admin,
//  en Ajustes → Errores de la web). Máximo 5 avisos por visita y sin repetir el mismo.
// ════════════════════════════════════════════════════════════════
const VERSION = 'v32';
const ERR = { sent: 0, seen: new Set() };
function reportError(kind, msg, stack){
  try {
    msg = String(msg || '').slice(0, 300); stack = String(stack || '');
    if (!msg || ERR.sent >= 5) return;
    if (/ResizeObserver|^Script error\.?$|extension:\/\/|permission[_ ]denied|Failed to fetch|NetworkError|Load failed/i.test(msg + ' ' + stack)) return; // ruido de red/extensiones
    const sig = kind + '|' + msg.slice(0, 120); if (ERR.seen.has(sig)) return; ERR.seen.add(sig); ERR.sent++;
    push(ref(db, 'errors'), { m: msg, s: stack.slice(0, 900), k: String(kind), p: (location.hash || '#/').slice(0, 60), v: VERSION,
      ua: navigator.userAgent.slice(0, 160), t: Date.now(), a: !!IS_ADMIN }).catch(() => {});
  } catch {}
}
window.addEventListener('error', e => reportError('error', e.message, e.error?.stack || `${e.filename}:${e.lineno}:${e.colno}`));
window.addEventListener('unhandledrejection', e => { const r = e.reason; reportError('promesa', r?.message || r, r?.stack); });
// ════════════════════════════════════════════════════════════════
//  MOTOR DE ESTADÍSTICAS
//  Todo se calcula a partir de los partidos guardados + los puntos
//  iniciales de la temporada. No hay contadores que se descuadren.
// ════════════════════════════════════════════════════════════════
const memo = new Map();
const rMemo = new Map();
const clearMemo = () => { memo.clear(); rMemo.clear(); };
const seasonsArr = () => arr(S.seasons);
function seasonObj(id){ const s = id && S.seasons[id]; return s ? {...s, _key:id} : null; }
function activeSeason(){ const s = seasonObj(S.config.activeSeason); return s && !s.endDate ? s : null; }
function matchesOf(s){
  const k = 'm|' + (s?._key || '-');
  if (!memo.has(k)) memo.set(k, arr(S.matches).filter(m => s ? m.seasonId === s._key : !m.seasonId)
    .sort((a,b) => (a.date||'').localeCompare(b.date||'') || (a.savedAt||0) - (b.savedAt||0)));
  return memo.get(k);
}
const allMatches = () => arr(S.matches).sort((a,b) => (a.date||'').localeCompare(b.date||'') || (a.savedAt||0) - (b.savedAt||0));
const sideOf = (m, k) => (m.teamA?.players||[]).includes(k) ? 'A' : (m.teamB?.players||[]).includes(k) ? 'B' : null;
function blank(){ return { pts:0, played:0, wins:0, draws:0, losses:0, goals:0, assists:0, mvp:0, yellow:0, red:0, captained:0, conceded:0, clean:0, form:[] }; }
function addMatch(st, m, k){
  const side = sideOf(m, k); if (!side) return;
  st.played++;
  if (m.winner === 'draw'){ st.draws++; st.pts += 1; st.form.push('E'); }
  else if (m.winner === side){ st.wins++; st.pts += 3; st.form.push('V'); }
  else { st.losses++; st.form.push('D'); }
  st.goals += +(m.goalScorers?.[k] || 0);
  const against = +(side === 'A' ? m.scoreB : m.scoreA) || 0; st.conceded += against; if (!against) st.clean++;  // para porteros
  st.assists += +(m.assists?.[k] || 0);
  st.yellow += +(m.yellowCards?.[k] || 0);
  st.red += +(m.redCards?.[k] || 0);
  if (m.mvp === k) st.mvp++;
  if (m.teamA?.captain === k || m.teamB?.captain === k) st.captained++;
}
// s = temporada (objeto) o null = partidos sin temporada
function stats(k, s = activeSeason()){
  const key = 's|' + k + '|' + (s?._key || '-');
  if (memo.has(key)) return memo.get(key);
  const st = blank(); const ini = s?.initial?.[k] || {};
  st.pts = +ini.pts || 0; st.played = +ini.played || 0; st.wins = +ini.wins || 0; st.draws = +ini.draws || 0;
  st.losses = Math.max(0, st.played - st.wins - st.draws); st.goals = +ini.goals || 0; st.mvp = +ini.mvp || 0;
  for (const m of matchesOf(s)) addMatch(st, m, k);
  if (!s || s._key === S.config.activeSeason) st.pts += +(S.players[k]?.bonusPoints || 0); // ajuste antiguo
  memo.set(key, st); return st;
}
function career(k){
  const tot = blank();
  for (const s of [null, ...seasonsArr()]){
    const st = stats(k, s);
    for (const f of Object.keys(tot)) if (f !== 'form') tot[f] += st[f];
  }
  return tot;
}
const rankSort = (a,b) => b.pts - a.pts || b.wins - a.wins || b.goals - a.goals || (a.name||'').localeCompare(b.name||'', 'es');
// Plantilla de la temporada: si no tiene lista (temporadas antiguas) cuentan todos
const inRoster = (s, k) => !s?.roster || !!s.roster[k];
const rosterSize = s => s?.roster ? Object.keys(s.roster).filter(k => S.players[k]).length : players().length;
function table(s = activeSeason()){
  // Los invitados también salen (con la etiqueta "inv."), pero solo si han jugado o tienen puntos
  return everyone().map(p => ({...p, ...stats(p._key, s)})).filter(r => r.played > 0 || r.pts !== 0 || (r.rol !== 'invitado' && s?.roster && s.roster[r._key])).sort(rankSort);
}
function streak(k, s = activeSeason()){ const f = stats(k, s).form; let n = 0; for (let i=f.length-1; i>=0 && f[i]==='V'; i--) n++; return n; }
function summary(s){
  const t = table(s).map(r => ({ key:r._key, name:r.name, pts:r.pts, played:r.played, wins:r.wins, draws:r.draws, losses:r.losses, goals:r.goals, assists:r.assists, mvp:r.mvp }));
  const best = f => { const r = [...t].sort((a,b) => b[f]-a[f])[0]; return r && r[f] > 0 ? r.name : null; };
  return { totalMatches: matchesOf(s).length, champion: t[0]?.name || null, topScorer: best('goals'), topMvp: best('mvp'), table: t };
}
const backupOld = () => !S.config.lastBackup || (Date.now() - dt(S.config.lastBackup).getTime()) / 864e5 > 30;
// Media del cromo (pública): solo con resultados reales, sin el nivel secreto del admin
function ovr(k){ return ovrOf(k, career(k)); }
function ovrOf(k, c){
  const n = c.played; if (!n) return 60;
  const gk = (person(k).pos || '') === 'Portero', ppg = c.pts / n;
  const perf = ppg + Math.min(.3, c.mvp / n * 1.2) + (gk
    ? Math.min(.6, Math.max(0, (3 - c.conceded / n) * .2)) + Math.min(.3, c.clean / n * .9)   // portero: encajar poco y porterías a cero
    : Math.min(.6, c.goals / n * .25) + Math.min(.25, c.assists / n * .15));
  const r = (1.5 * 3 + perf * n) / (3 + n);
  return Math.max(45, Math.min(99, Math.round(52 + r * 14)));
}
// Cuánto ha subido/bajado la media en la última jornada (solo si la jugó)
function ovrTrend(k){
  const last = allMatches().slice(-1)[0]; if (!last || !sideOf(last, k)) return 0;
  const c = {...career(k)}, x = blank(); addMatch(x, last, k); for (const f of Object.keys(x)) if (f !== 'form') c[f] -= x[f];
  return ovr(k) - ovrOf(k, c);
}
const POS_AB = { Portero:'POR', Defensa:'DEF', Centrocampista:'MED', Delantero:'DEL' };
function lastMvp(){ const m = allMatches().slice(-1)[0]; return m?.mvp || null; }
function futCard(p, big=false){
  const k = p._key, o = ovr(k), act = activeSeason(), st = stats(k, act), car = career(k), guest = p.rol === 'invitado';
  const tier = lastMvp() === k ? 'mvp' : guest ? 'guest' : o >= 80 ? '' : o >= 70 ? 'silver' : 'bronze';
  const pv = st.played ? Math.round(st.wins / st.played * 100) : (car.played ? Math.round(car.wins / car.played * 100) : 0);
  const ini = (p.name || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0,2).toUpperCase();
  const tag = tier === 'mvp' ? 'MVP DE LA JORNADA' : guest ? 'INVITADO' : '';
  return `<div class="fut ${tier} ${big ? 'big' : ''}" data-act="profile" data-arg="${esc(k)}">
    ${tag ? `<div class="fut-tag">${tag}</div>` : ''}
    <div class="fut-top"><div class="fut-ovr">${big ? cnt(o) : o}</div>${(() => { const tr = ovrTrend(k); return tr ? `<div class="fut-tr ${tr > 0 ? 'up' : 'dn'}">${tr > 0 ? '▲' : '▼'}${Math.abs(tr)}</div>` : ''; })()}<div class="fut-pos">${POS_AB[p.pos] || 'MED'}</div>${p.num ? `<div class="fut-ic" style="font-family:var(--fd);font-size:15px">#${esc(p.num)}</div>` : ''}<img class="fut-club" src="/logo.jpg?v=32" alt=""></div>
    <div class="fut-band"></div>
    <div class="fut-ph">${p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy">` : `<div class="ini">${esc(ini)}</div>`}</div>
    <div class="fut-name">${esc(p.name)}</div>
    <div class="fut-at">
      <div><b>${st.pts}</b>PTS</div>${p.pos === 'Portero' ? `<div><b>${car.conceded}</b>ENC</div>` : `<div><b>${car.goals}</b>GOL</div>`}
      <div><b>${car.played}</b>PJ</div>${p.pos === 'Portero' ? `<div><b>${car.clean}</b>P0</div>` : `<div><b>${car.assists}</b>ASI</div>`}
      <div><b>${pv}</b>%V</div><div><b>${car.mvp}</b>MVP</div></div>
    ${(p.lesionado || p.sancionado || streak(k, act) >= 3) ? `<div class="fut-st">${p.lesionado ? '🤕' : ''}${p.sancionado ? '🟥' : ''}${streak(k, act) >= 3 ? '🔥' : ''}</div>` : ''}
  </div>`;
}
const BADGES = [
  { i:'⚽', n:'Primer gol',  t:c => c.goals >= 1 },
  { i:'🎩', n:'10 goles',    t:c => c.goals >= 10 },
  { i:'👟', n:'25 goles',    t:c => c.goals >= 25 },
  { i:'🅰️', n:'Asistente',   t:c => c.assists >= 10 },
  { i:'⭐', n:'Estrella',    t:c => c.mvp >= 3 },
  { i:'🏅', n:'Veterano',    t:c => c.played >= 25 },
  { i:'🌟', n:'Leyenda',     t:c => c.wins >= 25 },
  { i:'🎖️', n:'Capitán',     t:c => c.captained >= 5 },
];

// ════════════════════════════════════════════════════════════════
//  FIREBASE · escucha de datos
// ════════════════════════════════════════════════════════════════
['config','players','guests','matches','activeMatch','seasons','events','news','caja','sponsors','multas'].forEach(path => {
  onValue(ref(db, path), snap => {
    S[path] = snap.val() ?? (path === 'activeMatch' ? null : {});
    if (path === 'players') overlayPrivate();
    loaded.add(path); clearMemo();
    if (path === 'activeMatch') checkGoal();
    render();
  }, err => { console.error(path, err); toast('⚠️ Error de conexión con la base de datos', 4000); });
});

// ── ADMIN ───────────────────────────────────────────────────────
// El admin entra con su cuenta (email y contraseña) de Firebase. La sesión se queda guardada
// en el móvil hasta que pulse "Cerrar sesión". Las reglas de la base de datos solo dejan
// escribir a las cuentas que estén en /admins, así que nadie más puede cambiar ni borrar nada.
let ADMIN_USER = null, privOff = null, errOff = null;
// Datos privados (nivel, móvil, fecha de nacimiento): viven en /private, que solo puede leer el admin.
// Al llegar se "pegan" a cada jugador para que el resto de la app los use igual que antes.
const PRIV_FIELDS = ['nivel', 'phone', 'bday'];
function overlayPrivate(){ const pp = S.private?.players || {};
  Object.entries(pp).forEach(([k, v]) => { if (S.players[k]) PRIV_FIELDS.forEach(f => { if (v?.[f] != null) S.players[k][f] = v[f]; }); }); }
// Una sola vez: sacar los datos privados de /players y borrar restos de versiones antiguas
let migrating = false;
async function migratePrivate(){
  if (migrating || !IS_ADMIN || !S.privateLoaded) return;
  migrating = true;
  try {
    const OLD = ['playerPin', 'fineCount', 'fineDebt', 'amount', 'kitHome', 'kitAway'], upd = {};
    const raw = (await get(ref(db, 'players'))).val() || {};
    Object.entries(raw).forEach(([k, p]) => {
      PRIV_FIELDS.forEach(f => { if (p[f] != null){ if (S.private?.players?.[k]?.[f] == null) upd[`private/players/${k}/${f}`] = p[f]; upd[`players/${k}/${f}`] = null; } });
      if (p.bday && !p.cumple) upd[`players/${k}/cumple`] = String(p.bday).slice(5);
      OLD.forEach(f => { if (p[f] != null) upd[`players/${k}/${f}`] = null; });
    });
    // la convocatoria publicada guarda su pronóstico (calculado con el nivel, que el público ya no ve)
    const am = S.activeMatch; if (am?.scheduled && am.pred == null){ const pr = winProb(am.teamA?.players || [], am.teamB?.players || []); if (pr != null) upd['activeMatch/pred'] = Math.round(pr * 100) / 100; }
    if (Object.keys(upd).length){
      const extra = await Promise.all(['chat', 'convocatorias'].map(async n => (await get(ref(db, n))).exists() ? n : null));
      extra.filter(Boolean).forEach(n => upd[n] = null);
      await update(ref(db), upd); console.log('[p3t] datos privados movidos:', Object.keys(upd).length);
    }
  } catch (e){ console.error('[p3t] migración', e); }
  migrating = false;
}
function setAdmin(on){
  IS_ADMIN = on;
  const b = $('#hdr-admin'); b.classList.toggle('on', on); b.innerHTML = on ? '✓ Admin' : '🔒 Admin';
  if (!on && ['ajustes'].includes(UI.page)) location.hash = '#/inicio';
  render();
}
onAuthStateChanged(auth, async u => {
  ADMIN_USER = u;
  if (!u){ errOff?.(); errOff = null; privOff?.(); privOff = null; if (IS_ADMIN){ setAdmin(false); if (S.privateLoaded) location.reload(); } return; }
  let ok = false; try { ok = (await get(ref(db, 'admins/' + u.uid))).val() === true; } catch {}
  if (!ok){ UI.loginNow = false; toast('⚠️ Esta cuenta no tiene permiso de administrador', 4000); await signOut(auth); return; }
  setAdmin(true); if (UI.loginNow){ UI.loginNow = false; toast('✅ Modo administrador'); }
  errOff?.(); errOff = errorsListen();
  privOff?.(); privOff = onValue(ref(db, 'private'), snap => { S.private = snap.val() || {}; S.privateLoaded = true; overlayPrivate(); clearMemo(); render(); migratePrivate(); }, () => {});
  if (S.config.adminPinHash || S.config.adminPin) update(ref(db, 'config'), { adminPinHash: null, adminPin: null }).catch(() => {}); // el PIN ya no se usa
});
const AUTH_ERR = { 'auth/invalid-credential':'Email o contraseña incorrectos', 'auth/wrong-password':'Email o contraseña incorrectos', 'auth/user-not-found':'Email o contraseña incorrectos',
  'auth/invalid-email':'Ese email no es válido', 'auth/too-many-requests':'Demasiados intentos. Espera unos minutos', 'auth/network-request-failed':'Sin conexión. Prueba otra vez' };
function openLogin(){
  const b = openSheet('🔐 Acceso administrador', `
    <p class="mu small" style="margin-bottom:14px">Solo el administrador puede añadir jugadores, partidos y movimientos. El resto puede ver la web sin entrar.</p>
    <div class="fg"><label class="fl">Email</label><input class="inp" id="lg-mail" type="email" autocomplete="username" inputmode="email" placeholder="tu@email.com"></div>
    <div class="fg"><label class="fl">Contraseña</label><input class="inp" id="lg-pass" type="password" autocomplete="current-password" placeholder="••••••••"></div>
    <button class="btn primary full" id="lg-go">Entrar</button>
    <button class="btn ghost full sm" style="margin-top:8px" id="lg-forgot">¿Has olvidado la contraseña?</button>
    <p class="tiny mu center" style="margin-top:10px">Solo hace falta entrar una vez en cada móvil: se queda guardado.</p>`);
  const mail = $('#lg-mail', b), pass = $('#lg-pass', b); setTimeout(() => mail.focus(), 250);
  const go = async () => {
    if (!mail.value.trim() || !pass.value) return;
    $('#lg-go', b).disabled = true;
    try { UI.loginNow = true; await signInWithEmailAndPassword(auth, mail.value.trim(), pass.value); closeSheet(); }
    catch (e){ pass.value = ''; pass.style.borderColor = 'var(--bad)'; toast('❌ ' + (AUTH_ERR[e.code] || e.message), 3500); }
    $('#lg-go', b).disabled = false;
  };
  $('#lg-go', b).onclick = go; pass.onkeydown = e => { if (e.key === 'Enter') go(); };
  $('#lg-forgot', b).onclick = async () => { const m = mail.value.trim(); if (!m){ toast('Escribe primero tu email'); mail.focus(); return; }
    try { await sendPasswordResetEmail(auth, m); toast('📧 Te he mandado un email para poner una contraseña nueva', 4500); } catch (e){ toast('⚠️ ' + (AUTH_ERR[e.code] || e.message), 3500); } };
}
// Si alguna escritura se rechaza (sesión caducada, sin permiso…), avisar en vez de fallar en silencio
window.addEventListener('unhandledrejection', e => { const m = String(e.reason?.message || e.reason || '');
  if (/permission[_ ]denied/i.test(m)) toast('🔒 Sin permiso para guardar. Entra otra vez como administrador', 4500); });

// ════════════════════════════════════════════════════════════════
//  RENDER / NAVEGACIÓN
// ════════════════════════════════════════════════════════════════
const PAGES = {};
const SUBPAGES = ['calendario','noticias','caja','temporadas','muro','ajustes','estadisticas','normas','fama','resumen','patrocinadores'];
function route(){
  const p = (location.hash.replace(/^#\/?/, '') || 'inicio').split('/')[0];
  UI.page = PAGES[p] ? p : 'inicio';
  if (UI.page !== 'inicio' && MUSIC.on) musicStop(false);
  $$('.nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === UI.page || (a.dataset.nav === 'mas' && SUBPAGES.includes(UI.page))));
  UI.anim = true; render(true); window.scrollTo(0, 0);
}
let renderPending = false, rTimer = null;
function render(now){
  clearTimeout(rTimer);
  rTimer = setTimeout(() => {
    // No repintar mientras el admin escribe en un campo de la página
    const a = document.activeElement;
    if (!now && a && $('#app').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)){ renderPending = true; return; }
    renderPending = false;
    const c = cfg();
    $('#hdr-title').firstChild.textContent = c.name.toUpperCase();
    const act = activeSeason();
    $('#hdr-sub').textContent = act ? `${act.name} · Jornada ${matchesOf(act).length}` : (IS_ADMIN ? 'Modo administrador' : ' ');
    if (loaded.size < 3){ return; }
    if (IS_ADMIN && loaded.has('guests') && loaded.has('players') && Object.keys(S.guests || {}).length && !render._mig){
      render._mig = true; const upd = {};
      for (const [k, g] of Object.entries(S.guests)){ upd['players/' + k] = { name: g.name, rol:'invitado', pos:'Centrocampista', pay:'pendiente', createdAt: g.createdAt || Date.now(), ...(g.lastPlayed ? { lastPlayed: g.lastPlayed } : {}) }; upd['guests/' + k] = null; }
      dbUpdate(upd);
    }
    if (!render._splash){ render._splash = true;
      const sub = $('#in-sub'), act0 = activeSeason(); if (sub && act0) sub.textContent = `${act0.name} · Jornada ${matchesOf(act0).length + (S.activeMatch ? 1 : 0)}`.toUpperCase();
      const done = window.__introDone = () => { window.__introDone = null; $('#splash')?.classList.add('out'); setTimeout(() => $('#splash')?.remove(), 700); };
      setTimeout(() => window.__introDone && done(), Math.max(0, (window.__introEnd || 0) - Date.now())); }
    const anim = UI.anim; UI.anim = false;
    try { $('#app').innerHTML = `<div class="page${anim ? ' anim' : ''}">${PAGES[UI.page]()}</div>`; if (anim) countUp($('#app')); tick(); }
    catch (e){ console.error(e); reportError('página ' + UI.page, e.message, e.stack); $('#app').innerHTML = `<div class="alert red">⚠️ Error al mostrar la página: ${esc(e.message)}</div>`; }
  }, now ? 0 : 60);
}
document.addEventListener('focusout', () => setTimeout(() => { if (renderPending) render(); }, 50));
window.addEventListener('hashchange', route);

// Números que cuentan desde 0 al entrar en una página
function countUp(root){
  $$('[data-count]', root).forEach(el => { const to = +el.dataset.count; if (!isFinite(to) || to <= 0) return;
    const t0 = performance.now(), dur = 700 + Math.min(500, to * 8);
    const step = now => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(to * e); if (p < 1) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step); });
}
const cnt = n => `<span data-count="${+n || 0}">${+n || 0}</span>`;
// Reloj único: cronómetro del partido y cuenta atrás de la portada
function tick(){
  $$('[data-timer]').forEach(el => { const t0 = +el.dataset.timer; if (!t0){ el.textContent = '--:--'; return; }
    const sec = Math.max(0, Math.floor((Date.now() - t0) / 1000)), m = Math.floor(sec / 60);
    el.textContent = m >= 100 ? `${m}'` : `${String(m).padStart(2,'0')}:${String(sec % 60).padStart(2,'0')}`; });
  $$('[data-cd]').forEach(el => { const left = Math.max(0, +el.dataset.cd - Date.now()), d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24, mi = Math.floor(left / 6e4) % 60, se = Math.floor(left / 1e3) % 60;
    const set = (k, v) => { const x = $(`[data-u="${k}"]`, el); if (x) x.textContent = String(v).padStart(2, '0'); };
    set('d', d); set('h', h); set('m', mi); set('s', se); });
}
setInterval(tick, 1000);

// Acciones: cualquier elemento con data-act="nombre" data-arg="valor"
const ACT = {};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const fn = ACT[t.dataset.act]; if (fn){ e.preventDefault(); fn(t.dataset.arg, t, e); }
});
const needAdmin = fn => (...a) => { if (!IS_ADMIN){ toast('🔒 Solo el administrador'); return; } return fn(...a); };
ACT.adminBtn = () => IS_ADMIN
  ? confirmBox('¿Cerrar la sesión de administrador en este móvil?', 'Cerrar sesión', async () => { await signOut(auth); toast('👋 Sesión cerrada'); }, false)
  : openLogin();
ACT.go = p => { location.hash = '#/' + p; };

// ════════════════════════════════════════════════════════════════
//  INICIO
// ════════════════════════════════════════════════════════════════
PAGES.inicio = () => {
  const c = cfg(), act = activeSeason(), ms = matchesOf(act), am = S.activeMatch;
  const nm = am?.scheduled ? new Date(am.date + 'T' + (am.time || c.time)) : nextMatchDate(), days = Math.round((new Date(nm).setHours(0,0,0,0) - new Date().setHours(0,0,0,0)) / 864e5);
  const ps = players();
  const live = am && !am.scheduled && !am.mvpVoting, PA = am ? teamInfo(am,'A') : c.teamA, PB = am ? teamInfo(am,'B') : c.teamB;
  let h = `<div class="poster" ${live ? 'data-act="go" data-arg="partidos" style="cursor:pointer"' : ''}>
    <div class="poster-bg ${S.config.heroPhoto ? '' : 'stripes'}" ${S.config.heroPhoto ? `style="background-image:url('${esc(S.config.heroPhoto)}')"` : ''}></div>
    <div class="poster-shade"></div><div class="poster-glow"></div>
    <div class="poster-in">
      <div class="poster-club"><img src="/logo.jpg?v=32" alt="" width="42" height="42"><b>${esc(c.name.toUpperCase())}</b></div>
      <span class="poster-j">${live ? 'EN DIRECTO' : 'JORNADA ' + (ms.length + 1)}${act ? ' · ' + esc(act.name.toUpperCase()) : ''}</span>
      <div class="poster-vs">
        <div class="pteam"><div class="pshirt">${shirt(PA.color)}</div><b>${esc(PA.name)}</b><small>${am?.scheduled ? plural(PA.players.length,'convocado') : ''}</small></div>
        <div class="pvs">${live ? '' : 'VS'}${am?.scheduled && !live ? (() => { const pa = am.pred ?? winProb(PA.players, PB.players); return pa == null ? '' : `<div class="pvs-p">🔮 ${Math.round(pa*100)}–${100-Math.round(pa*100)}</div>`; })() : ''}</div>
        <div class="pteam"><div class="pshirt">${shirt(PB.color)}</div><b>${esc(PB.name)}</b><small>${am?.scheduled ? plural(PB.players.length,'convocado') : ''}</small></div>
      </div>
      ${live ? `<div class="poster-live"><span class="live"><i></i></span><div class="res">${am.scoreA || 0}<span>–</span>${am.scoreB || 0}</div><span class="tv-clock" style="font-size:20px;min-width:70px" data-timer="${am.startedAt || ''}">--:--</span></div>`
        : `<div class="poster-date">${nm.toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'})} · ${esc(am?.scheduled ? (am.time || c.time) : c.time)}</div>
      <div class="cd" data-cd="${nm.getTime()}"><div><b data-u="d">--</b><small>DÍAS</small></div><div><b data-u="h">--</b><small>HORAS</small></div><div><b data-u="m">--</b><small>MIN</small></div><div><b data-u="s">--</b><small>SEG</small></div></div>`}
      ${S.config.himno ? `<button class="music ${MUSIC.on ? 'on' : ''}" data-act="music">${MUSIC.on ? '<span class="eq"><i></i><i></i><i></i></span>' : '<span>🔊</span>'}<b>${MUSIC.loading ? 'Cargando…' : MUSIC.on ? 'Silenciar' : 'Poner ambiente'}</b></button>` : ''}
    </div></div>`;

  if (IS_ADMIN) h += `<div class="quick">
    <button data-act="go" data-arg="partidos"><span>${ic('ball')}</span>Partido</button>
    <button data-act="editPlayer"><span>${ic('plus')}</span>Jugador</button>
    <button data-act="editNews"><span>${ic('mega')}</span>Noticia</button></div>`;

  const md = today().slice(5);
  ps.filter(p => (p.cumple || p.bday?.slice(5)) === md).forEach(p =>
    h += `<div class="alert info">🎂 <span>¡Hoy es el cumpleaños de <b>${esc(p.name)}</b>! Felicidades 🎉</span></div>`);

  if (IS_ADMIN && am?.scheduled && am.date <= today()) h += `<div class="alert info tap" data-act="liveFinish" style="border-color:rgba(245,194,43,.5)">🏁 <span>${am.date === today() ? '¿Ya habéis jugado?' : `El partido del ${esc(fDay(am.date))} ya se jugó.`} <b>Pon el resultado final →</b></span></div>`;
  if (am?.scheduled){ const A = teamInfo(am,'A'), B = teamInfo(am,'B');
    h += `<div class="card goldish tap" data-act="go" data-arg="partidos">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="bdg warn">📅 Convocatoria</span><span class="tiny mu cap">${fDay(am.date)} · ${esc(am.time || c.time)}</span></div>
      <div class="grid2" style="margin-top:12px">${[A,B].map(T => `<div><div class="small" style="font-weight:800;color:${esc(T.color)};margin-bottom:5px">${esc(T.name)} · ${T.players.length}</div>
        <div class="small" style="line-height:1.7;color:#dccfd2">${T.players.map(k => esc(pName(k)) + (T.captain === k ? ' <span class="gold">(C)</span>' : '')).join('<br>')}</div></div>`).join('')}</div>
      <div class="small gold" style="margin-top:10px;font-weight:700">Ver alineación →</div></div>`; }


  const last = ms[ms.length - 1] || allMatches().slice(-1)[0];
  if (last) h += `<div class="h2">Último resultado</div>${matchCard(last, ms.indexOf(last) + 1)}`;

  const t = table(act).slice(0, 5);
  if (t.length) h += `<div class="h2">${act ? esc(act.name) : 'Clasificación'}<button class="more" data-act="go" data-arg="clasificacion">Ver tabla →</button></div>
    <div class="card" style="padding:4px 10px">${t.map((p,i) => `<div class="trow" data-act="profile" data-arg="${esc(p._key)}" style="cursor:pointer;padding:8px 2px">
      <b style="font-family:var(--fd);font-size:19px;width:20px;color:${['var(--gold)','#dcdce1','#d58a45'][i]||'var(--mu)'}">${i+1}</b>${ava(p,30)}
      <span class="nm">${esc(p.name)}${inv(p._key)}</span>${fdots(p.form)}<b style="font-family:var(--fd);font-size:22px;color:var(--gold);margin-left:8px">${cnt(p.pts)}</b></div>`).join('')}</div>`;
  else if (IS_ADMIN && !act) h += `<div class="alert info tap" data-act="go" data-arg="temporadas">🏁 <span>No hay temporada en curso. <b>Créala aquí</b> para llevar la clasificación.</span></div>`;

  if (IS_ADMIN){ const deb = everyone().filter(p => debtOf(p._key) > 0), tot = deb.reduce((t, p) => t + debtOf(p._key), 0);
    if (deb.length) h += `<div class="alert info tap" data-act="go" data-arg="caja">💸 <span>${plural(deb.length, 'jugador', 'jugadores')} con multas sin pagar · <b>${tot.toLocaleString('es-ES')} €</b> →</span></div>`; }
  if (IS_ADMIN && ERRS.n) h += `<div class="alert red tap" data-act="go" data-arg="ajustes">🐞 <span>Hay ${plural(ERRS.n, 'aviso', 'avisos')} de error en la web. <b>Ver en Ajustes →</b></span></div>`;
  if (IS_ADMIN && backupOld() && (players().length || allMatches().length)) h += `<div class="alert red tap" data-act="go" data-arg="ajustes">💾 <span>${S.config.lastBackup ? `Tu última copia de seguridad es del ${fDate(S.config.lastBackup)}.` : 'Aún no has hecho ninguna copia de seguridad.'} <b>Haz una ahora →</b></span></div>`;
  const ev = arr(S.events).filter(e => e.date >= today()).sort((a,b) => a.date.localeCompare(b.date))[0];
  if (ev) h += `<div class="h2">Próximo evento</div>${eventCard(ev)}`;

  const news = arr(S.news).sort((a,b) => (b.ts||0) - (a.ts||0) || (b.date||'').localeCompare(a.date||'')).slice(0, 2);
  if (news.length) h += `<div class="h2">Noticias<button class="more" data-act="go" data-arg="noticias">Todas →</button></div>${news.map(newsCard).join('')}`;

  const pend = ps.filter(p => p.pay !== 'pagado');
  h += `<div class="h2">Cuotas</div>` + (pend.length
    ? `<div class="card tap" data-act="go" data-arg="caja"><div style="display:flex;align-items:center;gap:12px">
        <div style="font-family:var(--fd);font-size:40px;color:var(--bad);line-height:1">${pend.length}</div>
        <div style="flex:1"><b>${pend.length === 1 ? 'jugador pendiente' : 'jugadores pendientes'} de pagar</b><div class="mu small">Cuota de ${c.cuota} € · Ver caja →</div></div></div></div>`
    : `<div class="alert ok">✅ ¡Todos al día con la cuota!</div>`);
  h += sponsorsHome();
  h += `<div class="foot">⚽ ${esc(c.name)} · Datos en tiempo real</div>`;
  return h;
};

// ════════════════════════════════════════════════════════════════
//  PARTIDOS
// ════════════════════════════════════════════════════════════════
function teamInfo(m, side){ const c = cfg(), t = side === 'A' ? m.teamA : m.teamB, d = side === 'A' ? c.teamA : c.teamB;
  return { name: t?.name || d.name, color: t?.color || d.color, players: t?.players || [], captain: t?.captain || null }; }
function scoreLine(m){
  const A = teamInfo(m,'A'), B = teamInfo(m,'B'), w = m.winner;
  return `<div class="score">
    <div class="team ${w==='A'?'win':''} ${!w?'win':''}"><span class="dot" style="background:${esc(A.color)}"></span><span style="overflow:hidden;text-overflow:ellipsis">${esc(A.name)}</span></div>
    <div class="res">${m.scoreA ?? 0}<span>–</span>${m.scoreB ?? 0}</div>
    <div class="team r ${w==='B'?'win':''} ${!w?'win':''}"><span style="overflow:hidden;text-overflow:ellipsis">${esc(B.name)}</span><span class="dot" style="background:${esc(B.color)}"></span></div></div>`;
}
function goalsLine(m){
  const g = Object.entries(m.goalScorers || {}).filter(([,n]) => n > 0).sort((a,b) => b[1]-a[1]);
  return g.map(([k,n]) => `⚽ ${esc(pName(k))}${n > 1 ? ' ×' + n : ''}`).join(' · ');
}
function matchCard(m, j){
  const A = teamInfo(m,'A'), B = teamInfo(m,'B');
  const res = m.winner === 'draw' ? '⚖️ Empate' : `🏆 ${esc(m.winner === 'A' ? A.name : B.name)}`;
  const gl = goalsLine(m);
  return `<div class="mcard" data-act="matchDetail" data-arg="${esc(m._key)}">
    <div class="mtop">${j ? `<span class="jtag">Jornada ${j}</span>` : ''}<span class="cap">${fDay(m.date)}${m.photos ? ` · 📸 ${m.photos}` : ''}</span></div>
    ${scoreLine(m)}
    <div class="mfoot">${res}${m.mvp ? ` · ⭐ MVP <b style="color:var(--tx)">${esc(pName(m.mvp))}</b>` : ''}${gl ? '<br>' + gl : ''}</div></div>`;
}

PAGES.partidos = () => {
  const am = S.activeMatch;
  const tabs = [];
  if (IS_ADMIN && (!am || (am.scheduled && UI.builder.editing))) tabs.push(['nuevo', am ? '✏️ Editando' : '➕ Nuevo']);
  if (am) tabs.push(['directo', am.mvpVoting ? '⭐ Pendiente' : am.scheduled ? '📅 Próximo' : '🔴 En juego']);
  tabs.push(['historial','📋 Jornadas']);
  if (!tabs.some(t => t[0] === UI.partidosTab)) UI.partidosTab = am ? 'directo' : IS_ADMIN ? 'nuevo' : 'historial';
  let h = `<div class="h1">Partidos</div><div class="tabs">${tabs.map(([k,l]) => `<button class="${UI.partidosTab===k?'on':''}" data-act="ptab" data-arg="${k}">${l}</button>`).join('')}</div>`;
  if (UI.partidosTab === 'nuevo') h += builderView();
  else if (UI.partidosTab === 'directo') h += liveView();
  else h += historyView();
  return h;
};
ACT.ptab = t => { UI.partidosTab = t; render(true); };

// ── Historial por jornadas
function historyView(){
  const seasons = [activeSeason(), ...seasonsArr().filter(s => s.endDate).sort((a,b) => (b.endDate||'').localeCompare(a.endDate||''))].filter(Boolean);
  if (UI.rankSeason && !S.seasons[UI.rankSeason] && UI.rankSeason !== '-') UI.rankSeason = null;
  const s = UI.rankSeason === '-' ? null : UI.rankSeason ? seasonObj(UI.rankSeason) : activeSeason();
  const ms = matchesOf(s), legacy = matchesOf(null).length;
  const opts = seasons.map(x => `<option value="${esc(x._key)}" ${s?._key===x._key?'selected':''}>${esc(x.name)}${x.endDate?'':' (en curso)'}</option>`).join('')
    + (legacy || !seasons.length ? `<option value="-" ${!s?'selected':''}>Sin temporada</option>` : '');
  let h = `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
    <b class="small mu">${plural(ms.length,'jornada')}</b><select class="sel" data-change="rankSeason">${opts}</select></div>`;
  if (!ms.length) return h + `<div class="empty"><div class="i">📋</div><p>Todavía no hay partidos aquí.${IS_ADMIN ? '<br>Crea uno en la pestaña <b>Nuevo</b>.' : ''}</p></div>`;
  return h + ms.map((m,i) => ({m, j:i+1})).reverse().map(({m,j}) => matchCard(m,j)).join('');
}

ACT.matchDetail = k => {
  const m = {...S.matches[k], _key:k}; if (!m.date && !m.teamA) return;
  const s = m.seasonId ? seasonObj(m.seasonId) : null, j = matchesOf(s).findIndex(x => x._key === k) + 1;
  const A = teamInfo(m,'A'), B = teamInfo(m,'B');
  const plist = T => T.players.map(p => {
    const g = m.goalScorers?.[p] || 0, a = m.assists?.[p] || 0, y = m.yellowCards?.[p] || 0, r = m.redCards?.[p] || 0;
    return `<div class="trow">${ava({...person(p), _key:p}, 24)}<span class="nm">${esc(pName(p))}${guestTag(p)}${T.captain===p?' <span class="gold">(C)</span>':''}</span>
      <span class="tiny">${'⚽'.repeat(Math.min(g,5))}${g>5?'×'+g:''}${a?' 🅰️'+(a>1?a:''):''}${y?' 🟨':''}${r?' 🟥':''}${m.mvp===p?' ⭐':''}</span></div>`; }).join('');
  openSheet(`Jornada ${j || ''}`, `<div class="mu small cap" style="margin-bottom:10px">${fDay(m.date)}${s ? ' · ' + esc(s.name) : ''}</div>
    <div class="board">${scoreLine(m)}</div>
    ${m.mvp ? `<div class="alert info">⭐ <span>MVP: <b>${esc(pName(m.mvp))}</b></span></div>` : ''}
    ${m.nota ? `<div class="card small" style="line-height:1.55">📝 ${esc(m.nota)}</div>` : ''}
    ${m.pred != null ? (() => { const v = predVerdict(m); return `<div class="alert ${v.ok ? 'ok' : 'info'}">🔮 <span>Pronóstico: <b>${esc(A.name)} ${Math.round(m.pred*100)}%</b> · <b>${esc(B.name)} ${100-Math.round(m.pred*100)}%</b><br><span class="tiny">${v.txt}</span></span></div>`; })() : ''}
    ${Object.values(m.events || {}).length ? `<div class="tv" style="margin-bottom:12px"><div class="tv-ev" style="padding-top:12px">${Object.values(m.events).map(e => `<div><span class="mn">${e.min ? e.min + "'" : '·'}</span><span class="cb" style="background:${esc(e.side === 'A' ? A.color : B.color)}"></span>⚽ <b>${esc(e.k ? pName(e.k) : 'Gol')}</b>${e.a ? `<span class="mu tiny">asist. ${esc(pName(e.a))}</span>` : ''}</div>`).join('')}</div></div>` : ''}
    <div class="grid2">
      <div class="teamcol"><h4><span class="dot" style="width:10px;height:10px;border-radius:50%;background:${esc(A.color)}"></span>${esc(A.name)}</h4>${plist(A)}</div>
      <div class="teamcol"><h4><span class="dot" style="width:10px;height:10px;border-radius:50%;background:${esc(B.color)}"></span>${esc(B.name)}</h4>${plist(B)}</div>
    </div>
    ${(() => { const na = newAch(m); return na.length ? `<div class="h2">🏅 Logros desbloqueados</div><div class="small" style="line-height:1.8">${na.map(x => `${x.a.i} <b>${esc(pName(x.k))}</b> · ${esc(x.a.n)}`).join('<br>')}</div>` : ''; })()}
    <div id="gal-box"></div>
    <div class="row2" style="margin-top:14px"><button class="btn wa" data-act="shareResult" data-arg="${esc(k)}">📲 Texto</button><button class="btn gold" data-act="resultImg" data-arg="${esc(k)}">🖼️ Imagen</button></div>
    <div class="row2" style="margin-top:8px"><button class="btn ghost" data-act="cronicaShow" data-arg="${esc(k)}">📰 Crónica</button>${m.mvp ? `<button class="btn ghost" data-act="mvpImg" data-arg="${esc(k)}">⭐ Jugador jornada</button>` : `<span></span>`}</div>
    ${IS_ADMIN ? `<div class="row2" style="margin-top:8px"><button class="btn ghost" data-act="editMatch" data-arg="${esc(k)}">✏️ Editar</button><button class="btn danger" data-act="delMatch" data-arg="${esc(k)}">🗑️ Borrar</button></div>` : ''}`);
  galleryLoad(k);
};
// Multas por tarjeta: se apuntan en caja ligadas al partido; al editarlo o borrarlo se rehacen
// ── MULTAS (las de las normas + tarjetas). Quedan pendientes hasta que el admin marca que se han pagado;
//    entonces pasan a la caja como ingreso.
const FINES = [
  { id:'tarde', i:'⏰', n:'Llegó tarde', def:5, inMatch:true },
  { id:'camiseta', i:'👕', n:'Sin la camiseta de la peña', def:3, inMatch:true },
  { id:'bajaJueves', i:'❌', n:'Se quitó de la lista el jueves', def:5 },
  { id:'noVino', i:'🚫', n:'Apuntado y no vino', def:20, san:2 },
  { id:'noApuntado', i:'📋', n:'No se apuntó en la lista', def:5, san:1 },
  { id:'y', i:'🟨', n:'Tarjeta amarilla', card:true }, { id:'r', i:'🟥', n:'Tarjeta roja', card:true } ];
const fineDef = id => FINES.find(f => f.id === id) || { i:'💸', n:'Multa', def:0 };
const fineAmt = id => id === 'y' ? +S.config.multaAmarilla || 0 : id === 'r' ? +S.config.multaRoja || 0 : +(S.config.multas?.[id] ?? fineDef(id).def) || 0;
const multasOf = k => arr(S.multas).filter(x => x.k === k);
const debtOf = k => multasOf(k).filter(x => !x.paid).reduce((t, x) => t + (+x.importe || 0), 0);
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return ymd(x); };
function sanctionOf(k){ // hasta qué día está sancionado (o null)
  const until = multasOf(k).filter(x => x.sancion).map(x => addDays(x.date, 7 * x.sancion)).sort().pop();
  return until && until >= today() ? until : null;
}
// want = [{k, id, n}] → cambios en /multas para ese partido (las ya pagadas no se tocan)
function multasUpd(matchKey, want, date){
  const upd = {}, have = arr(S.multas).filter(x => x.matchKey === matchKey), kk = (k, t) => k + '|' + t;
  arr(S.caja).filter(m => m.matchKey === matchKey && m.categoria === 'Multas' && !m.multas).forEach(m => upd['caja/' + m._key] = null); // multas antiguas
  const wm = new Map(want.filter(w => w.k).map(w => [kk(w.k, w.id), w]));
  have.forEach(h => { if (!h.paid && !wm.has(kk(h.k, h.tipo))) upd['multas/' + h._key] = null; });
  wm.forEach((w, id) => { const f = fineDef(w.id), n = w.n || 1, amt = fineAmt(w.id) * n, h = have.find(x => kk(x.k, x.tipo) === id);
    if (!amt && !f.san) return;
    if (h){ if (!h.paid) Object.assign(upd, { [`multas/${h._key}/importe`]: amt, [`multas/${h._key}/n`]: n, [`multas/${h._key}/date`]: date }); return; }
    upd['multas/' + newKey('multas')] = { k:w.k, tipo:w.id, n, importe:amt, date, matchKey, ts:Date.now(), ...(f.san ? { sancion:f.san } : {}) }; });
  return upd;
}
const cardFines = f => [...Object.entries(f.yellowCards || {}).map(([k, n]) => ({ k, id:'y', n:+n })), ...Object.entries(f.redCards || {}).map(([k, n]) => ({ k, id:'r', n:+n }))];
ACT.payMultas = needAdmin(k => { const l = multasOf(k).filter(x => !x.paid), tot = l.reduce((t, x) => t + (+x.importe || 0), 0); if (!l.length) return;
  confirmBox(`¿${esc(pName(k))} ha pagado ${tot.toLocaleString('es-ES')} € de multas?`, 'Sí, pagado', async () => {
    const upd = {}, ck = newKey('caja'), now = Date.now();
    l.forEach(x => { upd[`multas/${x._key}/paid`] = true; upd[`multas/${x._key}/paidAt`] = now; });
    if (tot > 0) upd['caja/' + ck] = { tipo:'ingreso', concepto:`Multas · ${pName(k)}`, importe:tot, categoria:'Multas', date:today(), ts:now, playerKey:k, multas:l.map(x => x._key).join(',') };
    await dbUpdate(upd); toast('✅ Multas cobradas y apuntadas en la caja'); }, false); });
ACT.delMulta = needAdmin(id => { const x = S.multas?.[id]; if (!x) return;
  confirmBox(`¿Quitar la multa "${esc(fineDef(x.tipo).n)}" a ${esc(pName(x.k))}?`, 'Quitar', async () => { await dbUpdate({ ['multas/' + id]: null }); toast('Multa quitada'); }); });
ACT.multasOf = k => { const l = multasOf(k).sort((a, b) => (b.date || '').localeCompare(a.date || '')), eur = n => (+n || 0).toLocaleString('es-ES') + ' €', san = sanctionOf(k);
  openSheet(`💸 Multas · ${esc(pName(k))}`, `${san ? `<div class="alert red">⛔ <span>Sancionado: no puede jugar hasta el <b>${esc(fDate(san, { day:'numeric', month:'long' }))}</b></span></div>` : ''}
    ${l.length ? `<div class="card" style="padding:4px 14px">${l.map(x => `<div class="mov"><div style="font-size:20px">${fineDef(x.tipo).i}</div>
      <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:14px">${esc(fineDef(x.tipo).n)}${x.n > 1 ? ' ×' + x.n : ''}</div><div class="tiny mu">${fDate(x.date)}${x.sancion ? ` · ${plural(x.sancion, 'semana')} sin jugar` : ''}</div></div>
      <b style="color:${x.paid ? 'var(--ok)' : 'var(--bad)'}">${eur(x.importe)}</b>${x.paid ? '<span class="bdg ok" style="font-size:9px">PAGADA</span>' : IS_ADMIN ? `<button class="iconbtn" data-act="delMulta" data-arg="${esc(x._key)}" title="Quitar">🗑️</button>` : ''}</div>`).join('')}</div>` : '<div class="empty"><div class="i">😇</div><p>Sin multas</p></div>'}
    ${IS_ADMIN && debtOf(k) ? `<button class="btn gold full" style="margin-top:12px" data-act="payMultas" data-arg="${esc(k)}">✅ Ha pagado ${eur(debtOf(k))}</button>` : ''}`); };
function multasCaja(){
  const deb = everyone().map(p => ({ p, d: debtOf(p._key), san: sanctionOf(p._key) })).filter(x => x.d > 0 || x.san).sort((a, b) => b.d - a.d);
  const tot = deb.reduce((t, x) => t + x.d, 0), eur = n => n.toLocaleString('es-ES') + ' €';
  return `<div class="h2">💸 Multas pendientes ${tot ? `<span class="mu small" style="font-family:var(--fb);letter-spacing:0">${eur(tot)}</span>` : ''}</div>
    ${deb.length ? deb.map(({ p, d, san }) => `<div class="prow tap" data-act="multasOf" data-arg="${esc(p._key)}">${ava(p, 32)}<div class="pi"><div class="pn" style="font-size:14px">${esc(p.name)}${inv(p._key)}</div>
      <div class="ps">${san ? `⛔ Sancionado hasta el ${esc(fDate(san, { day:'numeric', month:'short' }))}` : 'Si no paga, no se apunta a la lista'}</div></div>${d ? `<b style="color:var(--bad)">${eur(d)}</b>` : ''}</div>`).join('')
      : '<p class="small mu" style="margin-bottom:6px">😇 Nadie debe nada. ¡Así da gusto!</p>'}`;
}
ACT.delMatch = needAdmin(k => confirmBox('¿Borrar este partido? Se quitará de la clasificación y sus multas sin pagar.', 'Borrar', async () => {
  await dbUpdate({ ['matches/' + k]: null, ['gallery/' + k]: null, ...multasUpd(k, [], today()) }); closeAllSheets(); toast('🗑️ Partido borrado');
}));

function resultText(m){
  const c = cfg(), A = teamInfo(m,'A'), B = teamInfo(m,'B');
  const s = m.seasonId ? seasonObj(m.seasonId) : null, j = matchesOf(s).findIndex(x => x._key === m._key) + 1;
  const g = Object.entries(m.goalScorers||{}).filter(([,n]) => n>0).sort((a,b)=>b[1]-a[1]).map(([k,n]) => pName(k) + (n>1?' ×'+n:'')).join(', ');
  const t = table(s).slice(0, 5);
  return `⚽ *${c.name}*${j ? ` — Jornada ${j}` : ''}\n📅 ${fDay(m.date)}\n\n`
    + `*${A.name} ${m.scoreA ?? 0} - ${m.scoreB ?? 0} ${B.name}*\n`
    + (g ? `\n⚽ ${g}` : '') + (m.mvp ? `\n⭐ MVP: ${pName(m.mvp)}` : '')
    + (t.length ? `\n\n🏆 *Clasificación*\n` + t.map((p,i) => `${['🥇','🥈','🥉'][i] || (i+1)+'.'} ${p.name}${isGuest(p._key) ? ' (inv.)' : ''} — ${p.pts} pts`).join('\n') : '')
    + `\n\n👉 ${location.origin}`;
}
ACT.shareResult = k => wa(resultText({...S.matches[k], _key:k}));

// Tarjeta del resultado en imagen (1080×1350, formato vertical que queda bien en WhatsApp e Instagram)
function rrect(x, X, Y, w, h, r, fill, stroke){
  x.beginPath(); x.moveTo(X+r, Y); x.arcTo(X+w, Y, X+w, Y+h, r); x.arcTo(X+w, Y+h, X, Y+h, r); x.arcTo(X, Y+h, X, Y, r); x.arcTo(X, Y, X+w, Y, r); x.closePath();
  if (fill){ x.fillStyle = fill; x.fill(); } if (stroke){ x.lineWidth = 3; x.strokeStyle = stroke; x.stroke(); }
}
async function resultCanvas(m){
  const c = cfg(), A = teamInfo(m,'A'), B = teamInfo(m,'B');
  const s = m.seasonId ? seasonObj(m.seasonId) : null, j = matchesOf(s).findIndex(x => x._key === m._key) + 1;
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  try { await Promise.all([document.fonts.load('100px "Bebas Neue"'), document.fonts.load('700 40px Inter'), document.fonts.load('800 40px Inter')]); } catch {}
  const FD = '"Bebas Neue", Impact, "Arial Narrow", sans-serif', FB = 'Inter, system-ui, sans-serif';
  // fondo con las rayas del escudo
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#300b10'); g.addColorStop(.55, '#170709'); g.addColorStop(1, '#0c0809');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = .08; x.fillStyle = '#e2272f'; for (let i = 0; i < W; i += 136) x.fillRect(i, 0, 68, H); x.globalAlpha = 1;
  g = x.createRadialGradient(W/2, 200, 10, W/2, 200, 560); g.addColorStop(0, 'rgba(245,194,43,.28)'); g.addColorStop(1, 'rgba(245,194,43,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // escudo
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = '/logo.jpg?v=32'; });
  if (img){ x.save(); x.beginPath(); x.arc(W/2, 175, 112, 0, Math.PI*2); x.clip(); x.drawImage(img, W/2-112, 63, 224, 224); x.restore();
    x.lineWidth = 9; x.strokeStyle = '#f5c22b'; x.beginPath(); x.arc(W/2, 175, 114, 0, Math.PI*2); x.stroke(); }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#fff'; x.font = `78px ${FD}`; x.fillText(c.name.toUpperCase(), W/2, 368, W-120);
  x.fillStyle = '#f5c22b'; x.font = `700 30px ${FB}`; x.fillText((j ? `JORNADA ${j} · ` : '') + fDay(m.date).toUpperCase(), W/2, 416, W-120);
  // marcador
  rrect(x, 60, 452, W-120, 330, 40, 'rgba(0,0,0,.42)', 'rgba(245,194,43,.4)');
  const side = (T, cx, win) => { x.globalAlpha = (m.winner === 'draw' || win) ? 1 : .55;
    x.fillStyle = T.color; x.beginPath(); x.arc(cx, 505, 15, 0, Math.PI*2); x.fill();
    x.fillStyle = '#fff'; x.font = `800 36px ${FB}`; x.fillText(T.name.toUpperCase(), cx, 562, 360); x.globalAlpha = 1; };
  side(A, 280, m.winner === 'A'); side(B, W-280, m.winner === 'B');
  x.fillStyle = '#fff'; x.font = `210px ${FD}`; x.fillText(String(m.scoreA ?? 0), 280, 768); x.fillText(String(m.scoreB ?? 0), W-280, 768);
  x.fillStyle = 'rgba(255,255,255,.45)'; x.font = `130px ${FD}`; x.fillText('–', W/2, 725);
  // ganador
  x.fillStyle = '#f5c22b'; x.font = `64px ${FD}`;
  x.fillText(m.winner === 'draw' ? '⚖️  EMPATE' : `🏆  GANA ${(m.winner === 'A' ? A.name : B.name).toUpperCase()}`, W/2, 862, W-120);
  // goleadores por equipo
  const goalsOf = T => T.players.map(k => [k, +(m.goalScorers?.[k] || 0)]).filter(([,n]) => n > 0).sort((a,b) => b[1]-a[1]);
  const col = (T, cx) => { const l = goalsOf(T); x.font = `600 32px ${FB}`; x.fillStyle = '#e9dcdf';
    l.slice(0, 5).forEach(([k,n], i) => x.fillText(`⚽ ${pName(k)}${n > 1 ? ' ×' + n : ''}`, cx, 930 + i*46, 440));
    if (l.length > 5){ x.fillStyle = '#a7959a'; x.fillText(`+${l.length - 5} más`, cx, 930 + 5*46, 440); } };
  const anyGoals = goalsOf(A).length || goalsOf(B).length;
  if (anyGoals){ col(A, 290); col(B, W-290); }
  // MVP y podio
  const lines = Math.min(6, Math.max(goalsOf(A).length, goalsOf(B).length));
  let y = anyGoals ? 930 + lines*46 + 70 : 960;
  if (m.mvp){ rrect(x, W/2-300, y-52, 600, 74, 37, 'rgba(245,194,43,.16)', 'rgba(245,194,43,.55)');
    x.fillStyle = '#f5c22b'; x.font = `800 36px ${FB}`; x.fillText(`⭐ MVP: ${pName(m.mvp)}`, W/2, y-4, 560); y += 70; }
  const t = table(s).slice(0, 3);
  if (t.length && y < (hasSponsors() ? 1220 : 1290)){ x.fillStyle = '#e9dcdf'; x.font = `600 30px ${FB}`;
    x.fillText(t.map((p,i) => `${['🥇','🥈','🥉'][i]} ${p.name} ${p.pts}`).join('    '), W/2, y + 10, W-100); }
  await footAt(x, W, H);
  return cv;
}
async function seasonCanvas(s){
  const c = cfg(), sum = s.table?.length ? s : { ...s, ...summary(s) }, t = (sum.table || []).slice(0, 3);
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  try { await Promise.all([document.fonts.load('100px "Bebas Neue"'), document.fonts.load('800 40px Inter')]); } catch {}
  const FD = '"Bebas Neue", Impact, "Arial Narrow", sans-serif', FB = 'Inter, system-ui, sans-serif';
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#300b10'); g.addColorStop(.6, '#170709'); g.addColorStop(1, '#0c0809'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = .08; x.fillStyle = '#e2272f'; for (let i = 0; i < W; i += 136) x.fillRect(i, 0, 68, H); x.globalAlpha = 1;
  g = x.createRadialGradient(W/2, 470, 10, W/2, 470, 520); g.addColorStop(0, 'rgba(245,194,43,.35)'); g.addColorStop(1, 'rgba(245,194,43,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = '/logo.jpg?v=32'; });
  if (img){ x.save(); x.beginPath(); x.arc(W/2, 140, 84, 0, Math.PI*2); x.clip(); x.drawImage(img, W/2-84, 56, 168, 168); x.restore();
    x.lineWidth = 7; x.strokeStyle = '#f5c22b'; x.beginPath(); x.arc(W/2, 140, 86, 0, Math.PI*2); x.stroke(); }
  x.textAlign = 'center';
  x.fillStyle = '#f5c22b'; x.font = `700 30px ${FB}`; x.fillText(c.name.toUpperCase(), W/2, 272, W-120);
  x.fillStyle = '#fff'; x.font = `86px ${FD}`; x.fillText(String(s.name).toUpperCase(), W/2, 356, W-100);
  x.fillStyle = '#a7959a'; x.font = `600 28px ${FB}`; x.fillText(`${plural(sum.totalMatches || 0, 'jornada')}${s.endDate ? ' · ' + fDate(s.startDate) + ' → ' + fDate(s.endDate) : ''}`, W/2, 400, W-120);
  // campeón
  x.font = `120px ${FD}`; x.fillText('🏆', W/2, 540);
  x.fillStyle = '#f5c22b'; x.font = `800 30px ${FB}`; x.fillText('CAMPEÓN', W/2, 594);
  x.fillStyle = '#fff'; x.font = `120px ${FD}`; x.fillText(String(t[0]?.name || sum.champion || '—').toUpperCase(), W/2, 704, W-120);
  if (t[0]) { x.fillStyle = '#f5c22b'; x.font = `56px ${FD}`; x.fillText(`${t[0].pts} PUNTOS`, W/2, 762); }
  // podio 2º y 3º
  const pod = (r, cx, medal) => { if (!r) return; rrect(x, cx-210, 810, 420, 130, 26, 'rgba(0,0,0,.4)', 'rgba(255,255,255,.12)');
    x.fillStyle = '#fff'; x.font = `800 34px ${FB}`; x.fillText(`${medal} ${r.name}`, cx, 866, 380); x.fillStyle = '#a7959a'; x.font = `600 28px ${FB}`; x.fillText(`${r.pts} pts · ${r.played} PJ`, cx, 912); };
  pod(t[1], 290, '🥈'); pod(t[2], W-290, '🥉');
  // premios
  const awards = [['⚽', 'Pichichi', sum.topScorer], ['⭐', 'Más MVP', sum.topMvp]];
  const best = f => { const r = [...(sum.table || [])].sort((a,b) => (b[f]||0) - (a[f]||0))[0]; return r && r[f] > 0 ? r.name : null; };
  const asis = best('assists'); if (asis) awards.push(['🅰️', 'Asistente', asis]);
  const list = awards.filter(a => a[2]), w = (W - 120) / Math.max(1, list.length);
  list.forEach(([i, l, n], idx) => { const cx = 60 + w*idx + w/2; x.font = `64px ${FD}`; x.fillStyle = '#fff'; x.fillText(i, cx, 1060);
    x.fillStyle = '#a7959a'; x.font = `700 24px ${FB}`; x.fillText(l.toUpperCase(), cx, 1102); x.fillStyle = '#fff'; x.font = `800 34px ${FB}`; x.fillText(n, cx, 1148, w - 20); });
  x.fillStyle = 'rgba(255,255,255,.4)'; x.font = `600 24px ${FB}`; x.fillText(location.host || '3tiemposfc.es', W/2, H-30);
  return cv;
}
async function showCanvas(cv, title, fname){
  const url = cv.toDataURL('image/png'), blob = await new Promise(r => cv.toBlob(r, 'image/png')), file = new File([blob], fname, { type:'image/png' });
  const can = !!navigator.canShare?.({ files:[file] });
  const b = openSheet(title, `<img src="${url}" alt="" style="width:100%;border-radius:14px;border:1px solid var(--b2);display:block">
    <div class="stack" style="margin-top:12px">${can ? `<button class="btn wa full" id="ci-share">📲 Mandar al grupo de WhatsApp</button>
      <p class="tiny mu center" style="margin:-2px 0 2px">Se abre el menú de compartir: elige <b>WhatsApp</b> → el grupo → enviar.</p>` : ''}
      <button class="btn ghost full" id="ci-dl">⬇️ Descargar imagen</button>
      ${can ? '' : '<p class="tiny mu center">Desde el ordenador: descárgala y arrástrala al chat del grupo en WhatsApp Web.</p>'}</div>`);
  $('#ci-share', b)?.addEventListener('click', async () => { try { await navigator.share({ files:[file] }); } catch {} });
  $('#ci-dl', b).onclick = () => { const a = document.createElement('a'); a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); };
}
ACT.seasonImg = async k => { const s = seasonObj(k); if (!s) return; toast('🖼️ Preparando la imagen…', 1500);
  await showCanvas(await seasonCanvas(s), `🏆 ${esc(s.name)}`, `resumen-${String(s.name).replace(/\s+/g,'-').toLowerCase()}.png`); };
ACT.resultImg = async k => {
  const m = {...S.matches[k], _key:k}; if (!S.matches[k]) return;
  toast('🖼️ Preparando la imagen…', 1500);
  await showCanvas(await resultCanvas(m), '🖼️ Imagen del resultado', `resultado-${m.date || today()}.png`);
};

// ── Crear partido (solo admin)
// Fuerza para igualar equipos: mezcla el nivel que pone el admin (1-5) con los puntos por partido.
// El nivel pesa como 4 partidos, así que al principio manda el nivel y luego, los resultados.
// Fuerza de cada jugador para igualar equipos (escala de "puntos por partido", 0 a 3):
//  · Nivel que pone el admin (1-5): manda al principio y pesa como 5 partidos.
//  · Todo su historial: puntos por partido (victorias/empates), goles por partido y forma de los últimos 5.
//  Cuantos más partidos juega, más cuentan sus resultados reales y menos el nivel.
function rating(k){
  if (rMemo.has(k)) return rMemo.get(k);
  const nv = +person(k).nivel || 0, prior = nv ? 0.3 + (nv - 1) * 0.6 : 1.5, K = nv ? 5 : 3;  // 1★=0.3 … 3★=1.5 … 5★=2.7
  const ms = allMatches().filter(m => sideOf(m, k)); let pts = 0, goals = 0, recent = 0;
  ms.forEach((m, i) => { const r = sideRes(m, sideOf(m, k)), p = r === 'V' ? 3 : r === 'E' ? 1 : 0; pts += p; goals += +(m.goalScorers?.[k] || 0); if (i >= ms.length - 5) recent += p; });
  // puntos/ajustes iniciales de la temporada en curso cuentan como partidos ya jugados
  const ini = activeSeason()?.initial?.[k]; let n = ms.length; if (ini?.played){ n += +ini.played; pts += +ini.pts || 0; goals += +ini.goals || 0; }
  let r = prior;
  if (n){
    const ppg = pts / n, gpg = goals / n, last = Math.min(5, ms.length), form = last ? recent / last : ppg;
    const perf = ppg + Math.min(0.6, gpg * 0.25) + 0.2 * (form - ppg);
    r = (prior * K + perf * n) / (K + n);
  }
  rMemo.set(k, r); return r;
}
const stars = n => n ? '★'.repeat(n) + '<span style="opacity:.25">' + '★'.repeat(5 - n) + '</span>' : '';
function makeTeams(keys, method){
  const ps = keys.map(k => ({ k, pos: posFor(k), r: rating(k) }));
  const nA = Math.ceil(ps.length / 2);
  const gk = ps.filter(p => p.pos === 'Portero'), rest = ps.filter(p => p.pos !== 'Portero');
  if (method === 'random'){ shuffle(gk); shuffle(rest); }
  else { gk.sort((a,b) => b.r - a.r); rest.sort((a,b) => b.r - a.r || POS.indexOf(a.pos) - POS.indexOf(b.pos)); }
  const A = [], B = []; let i = 0;
  for (const p of [...gk, ...rest]){
    const wantA = [0,3].includes(i % 4);         // reparto A B B A A B B A…
    if ((wantA && A.length < nA) || B.length >= ps.length - nA) A.push(p); else B.push(p);
    i++;
  }
  if (method !== 'random'){
    // Ajuste fino: intercambia jugadores mientras mejore el equilibrio de nivel y posiciones
    const cost = () => Math.abs(A.reduce((s,p)=>s+p.r,0) - B.reduce((s,p)=>s+p.r,0))
      + .35 * POS.reduce((s,ps_) => s + Math.abs(A.filter(p=>p.pos===ps_).length - B.filter(p=>p.pos===ps_).length), 0);
    for (let it = 0; it < 60; it++){
      let best = cost(), bi = -1, bj = -1;
      A.forEach((a,x) => B.forEach((b,y) => {
        if ((a.pos === 'Portero') !== (b.pos === 'Portero')) return;
        [A[x],B[y]] = [b,a]; const c = cost(); if (c < best - 1e-9){ best = c; bi = x; bj = y; } [A[x],B[y]] = [a,b];
      }));
      if (bi < 0) break; [A[bi],B[bj]] = [B[bj],A[bi]];
    }
  }
  return [A.map(p => p.k), B.map(p => p.k)];
}
// Si la lista de WhatsApp marca porteros (🧤), mandan esos; si no, la posición de la ficha
function posFor(k){ const fg = UI.builder.gk, p = S.players[k]?.pos || 'Centrocampista';
  return fg?.size ? (fg.has(k) ? 'Portero' : p === 'Portero' ? 'Centrocampista' : p) : p; }
const pickCap = keys => { const nonGk = keys.filter(k => posFor(k) !== 'Portero'); const pool = nonGk.length ? nonGk : keys; return pool[Math.random()*pool.length|0] || null; };

function builderView(){
  const b = UI.builder, c = cfg();
  if (!b.date) b.date = ymd(nextMatchDate());
  const act = activeSeason(), okP = players().filter(p => !p.lesionado && !p.sancionado), out = players().filter(p => p.lesionado || p.sancionado);
  const avail = okP.filter(p => inRoster(act, p._key)), others = okP.filter(p => !inRoster(act, p._key));
  for (const k of [...b.sel]) if (!S.players[k] && !S.guests[k]) b.sel.delete(k);
  let h = (b.built ? '' : `<button class="btn wa full" data-act="waImport" style="margin-bottom:12px">📋 Pegar la lista de WhatsApp</button>`) + `<div class="card">
    <div class="fg"><label class="fl">Fecha</label><div style="display:flex;gap:8px">
      <input class="inp" type="date" value="${esc(b.date)}" data-change="bDate" style="flex:1">
      <button class="btn ghost sm" data-act="bLastDay">📅 ${DAYS[c.day].slice(0,3)}</button></div></div>
    <div class="fg" style="margin-bottom:0"><label class="fl">Cómo hacer los equipos</label><div class="seg">
      ${[['balanced','⚖️ Igualados'],['random','🎲 Al azar']].map(([k,l]) => `<button class="${b.method===k?'on':''}" data-act="bMethod" data-arg="${k}">${l}</button>`).join('')}</div></div></div>`;

  if (b.built){
    const sum = T => T.reduce((s,k) => s + rating(k), 0), sa = sum(b.A), sb = sum(b.B), tot = (sa + sb) || 1;
    const col = (T, side) => { const t = side === 'A' ? c.teamA : c.teamB, cap = side === 'A' ? b.capA : b.capB;
      return `<div class="teamcol"><h4 style="color:${esc(t.color)}"><span style="width:10px;height:10px;border-radius:50%;background:${esc(t.color)}"></span>${esc(t.name)} <span class="mu" style="margin-left:auto">${T.length}</span></h4>
      ${T.map(k => `<div class="trow">${ava({...person(k),_key:k},24)}<span class="nm">${esc(pName(k))}${guestTag(k)}</span>
        <button class="${cap===k?'capon':''}" data-act="bCap" data-arg="${side}|${esc(k)}" title="Capitán">C</button>
        <button data-act="bMove" data-arg="${esc(k)}" title="Cambiar de equipo">⇄</button></div>`).join('')}</div>`; };
    h += `<div class="h2">Equipos</div>
      ${predBar(b.A, b.B, c.teamA, c.teamB)}
      ${(() => { const avg = T => { const v = T.map(k => +person(k).nivel).filter(Boolean); return v.length ? (v.reduce((a,b) => a+b, 0) / v.length).toFixed(1) : '–'; };
        const d = Math.abs(sa - sb) / tot * 100;
        return `<div class="tiny mu center" style="margin:-4px 0 10px">Fuerza ${d < 4 ? '<b class="ok">muy igualada</b>' : d < 10 ? '<b class="gold">bastante igualada</b>' : '<b style="color:var(--bad)">desigual: prueba 🔄 Rehacer o mueve a alguien</b>'} · Nivel medio ★ ${avg(b.A)} vs ★ ${avg(b.B)}</div>`; })()}
      <div class="grid2">${col(b.A,'A')}${col(b.B,'B')}</div>
      <div class="pitch">${pitchSvg(b.A, b.B, c.teamA.color, c.teamB.color)}</div>
      <div class="stack">
        <button class="btn primary full" data-act="bSchedule">📅 ${b.editing ? 'Guardar cambios' : 'Publicar convocatoria'}</button>
        <p class="tiny mu center" style="margin:-2px 0 4px">Queda guardado y todos ven los equipos en la web. El día del partido lo empiezas o pones el resultado.</p>
        <button class="btn ghost full" data-act="bDirect">🏁 Ya se jugó: poner resultado</button>
        <button class="btn ghost full sm" data-act="bStart">🔴 Empezar ya en directo (opcional)</button>
        ${b.editing ? `<button class="btn danger full sm" data-act="bCancelEdit">✕ Descartar cambios</button>` : ''}
        <div class="row2"><button class="btn ghost" data-act="bLineupImg">🖼️ Imagen equipos</button><button class="btn ghost" data-act="bRedo">🔄 Rehacer</button></div>
        <button class="btn ghost full sm" data-act="bBack">← Cambiar convocados</button>
      </div>`;
    return h;
  }
  h += `<div class="h2">Convocados <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${b.sel.size} de ${avail.length}</span>
    <button class="more" data-act="bAll">${b.sel.size === avail.length ? 'Ninguno' : 'Todos'}</button></div>`;
  if (!avail.length) h += `<div class="empty"><div class="i">👥</div><p>Primero añade jugadores en la pestaña <b>Jugadores</b>.</p></div>`;
  const selRow = p => { const on = b.sel.has(p._key);
    return `<div class="selp ${on?'on':''}" data-act="bSel" data-arg="${esc(p._key)}"><div class="ck">${on?'✓':''}</div>${ava(p,34)}
      <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:14px">${esc(p.name)}</div><div class="tiny mu">${POS_IC[p.pos]||''} ${esc(p.pos||'')} · ${stats(p._key).pts} pts${p.nivel ? ` · <span class="gold">${stars(+p.nivel)}</span>` : ''}</div></div></div>`; };
  h += avail.map(selRow).join('');
  if (others.length) h += `<div class="h2" style="font-size:17px">Fuera de la temporada</div><p class="tiny mu" style="margin:-4px 0 8px">Si juegan, se meten solos en ${esc(act.name)} al guardar el partido.</p>` + others.map(selRow).join('');
  const gs = guests();
  h += `<div class="h2" style="font-size:17px">Invitados</div><p class="tiny mu" style="margin:-4px 0 8px">Salen en la clasificación marcados como “inv.”, pero no pagan cuota. Se quedan guardados para otro día.</p>`
    + gs.filter(g => !g.lesionado && !g.sancionado).map(g => { const on = b.sel.has(g._key), n = career(g._key).played;
      return `<div class="selp ${on?'on':''}" data-act="bSel" data-arg="${esc(g._key)}"><div class="ck">${on?'✓':''}</div>${ava(g,34)}
        <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:14px">${esc(g.name)} <span class="bdg mu" style="padding:1px 6px;font-size:9px">Invitado</span></div><div class="tiny mu">${n ? plural(n,'partido jugado','partidos jugados') : 'Aún no ha jugado'}</div></div></div>`; }).join('')
    + `<div style="display:flex;gap:8px;margin-top:6px"><input class="inp" id="g-new" placeholder="Nombre del invitado" autocomplete="off" style="flex:1"><button class="btn ghost" data-act="addGuest">➕ Invitado</button></div>`;
  if (out.length) h += `<div class="alert red" style="margin-top:8px">🚫 <span>No disponibles: ${out.map(p => esc(p.name) + (p.lesionado ? ' 🤕' : ' 🟥')).join(', ')}</span></div>`;
  h += `<div style="position:sticky;bottom:calc(var(--nav) + 12px);margin-top:12px"><button class="btn primary full" data-act="bMake" ${b.sel.size < 2 ? 'disabled' : ''}>⚽ Hacer equipos (${b.sel.size})</button></div>`;
  return h;
}
ACT.addGuest = needAdmin(async () => {
  const inp = $('#g-new'), name = (inp?.value || '').trim().replace(/\s+/g, ' ');
  if (!name){ toast('⚠️ Escribe el nombre del invitado'); inp?.focus(); return; }
  const same = everyone().find(p => (p.name||'').toLowerCase() === name.toLowerCase());
  if (same){ UI.builder.sel.add(same._key); toast(`✅ ${esc(same.name)} ya estaba: marcado`); render(true); return; }
  const r = push(ref(db, 'players'), { name, rol:'invitado', pos:'Centrocampista', pay:'pendiente', createdAt: Date.now() }); UI.builder.sel.add(r.key); await r;
  toast(`✅ Invitado ${esc(name)} añadido`); render(true);
});
document.addEventListener('keydown', e => { if (e.target.id === 'g-new' && e.key === 'Enter'){ e.preventDefault(); ACT.addGuest(); } });
ACT.bSel = k => { const s = UI.builder.sel; s.has(k) ? s.delete(k) : s.add(k); render(true); };
ACT.bAll = () => { const b = UI.builder, act = activeSeason(), av = players().filter(p => !p.lesionado && !p.sancionado && inRoster(act, p._key));
  b.sel = b.sel.size === av.length ? new Set() : new Set(av.map(p => p._key)); render(true); };
ACT.bMethod = m => { UI.builder.method = m; if (UI.builder.built) ACT.bRedo(); else render(true); };
ACT.bLastDay = () => { UI.builder.date = lastMatchDay(); render(true); };
ACT.bMake = () => { const b = UI.builder;
  if (b.editing && (b.A.length || b.B.length)){ // editando una convocatoria: se respetan los equipos y los nuevos van al equipo con menos
    b.A = b.A.filter(k => b.sel.has(k)); b.B = b.B.filter(k => b.sel.has(k));
    [...b.sel].filter(k => !b.A.includes(k) && !b.B.includes(k)).forEach(k => (b.A.length <= b.B.length ? b.A : b.B).push(k));
    if (!b.A.includes(b.capA)) b.capA = pickCap(b.A); if (!b.B.includes(b.capB)) b.capB = pickCap(b.B);
    b.built = true; render(true); return; } [b.A, b.B] = makeTeams([...b.sel], b.method); b.capA = pickCap(b.A); b.capB = pickCap(b.B); b.built = true; render(true); };
ACT.bRedo = () => { const b = UI.builder; [b.A, b.B] = makeTeams([...b.sel], b.method); b.capA = pickCap(b.A); b.capB = pickCap(b.B); b.built = true; render(true); };
ACT.bBack = () => { UI.builder.built = false; render(true); };
ACT.bMove = k => { const b = UI.builder;
  if (b.A.includes(k)){ b.A = b.A.filter(x => x !== k); b.B.push(k); if (b.capA === k) b.capA = pickCap(b.A); }
  else { b.B = b.B.filter(x => x !== k); b.A.push(k); if (b.capB === k) b.capB = pickCap(b.B); }
  render(true); };
ACT.bCap = arg => { const [side, k] = arg.split('|'); UI.builder['cap' + side] = k; render(true); };
function draftMatch(){
  const b = UI.builder, c = cfg();
  return { date: b.date || today(),
    teamA: { name:c.teamA.name, color:c.teamA.color, players:[...b.A], captain:b.capA || '' },
    teamB: { name:c.teamB.name, color:c.teamB.color, players:[...b.B], captain:b.capB || '' },
    scoreA:0, scoreB:0 };
}
function resetBuilder(){ UI.builder = { date:null, sel:new Set(), method:UI.builder.method, A:[], B:[], capA:null, capB:null, built:false }; }
ACT.bSchedule = needAdmin(async () => {
  if (S.activeMatch && !S.activeMatch.scheduled){ toast('⚠️ Hay un partido en juego'); return; }
  const b = UI.builder; if (!b.A.length || !b.B.length){ toast('⚠️ Cada equipo necesita jugadores'); return; }
  const was = !!b.editing, bj = b.bajas ?? S.activeMatch?.bajas, pr = winProb(b.A, b.B), m = { ...draftMatch(), ...(pr != null ? { pred: Math.round(pr * 100) / 100 } : {}), scheduled: true, time: b.time || S.activeMatch?.time || cfg().time, createdAt: S.activeMatch?.createdAt || Date.now(), ...(bj?.length ? { bajas: bj } : {}) };
  await set(ref(db, 'activeMatch'), m);
  resetBuilder(); UI.partidosTab = 'directo'; render(true);
  const sb = openSheet(was ? '✅ Cambios guardados' : '📅 ¡Convocatoria publicada!', `<p class="mu" style="margin-bottom:14px">Todos los que entren en la web ven ya los equipos y la alineación del <b class="cap">${fDay(m.date)}</b>.</p>
    <button class="btn wa full" data-act="lineupImg">🖼️ Mandar la alineación al grupo</button><button class="btn ghost full" style="margin-top:8px" id="sc-wa">📝 Mandar equipos en texto</button><button class="btn ghost full sm" style="margin-top:8px" id="sc-ok">Cerrar</button>`);
  $('#sc-wa', sb).onclick = () => shareTeams(m); $('#sc-ok', sb).onclick = closeSheet;
});
ACT.bCancelEdit = () => { resetBuilder(); UI.partidosTab = 'directo'; render(true); };
ACT.bStart = needAdmin(async () => {
  if (S.activeMatch && !S.activeMatch.scheduled){ toast('⚠️ Ya hay un partido en juego'); return; }
  const b = UI.builder; if (!b.A.length || !b.B.length){ toast('⚠️ Cada equipo necesita jugadores'); return; }
  await set(ref(db, 'activeMatch'), { ...draftMatch(), startedAt: Date.now() });
  resetBuilder(); UI.partidosTab = 'directo'; toast('🔴 ¡Partido en juego!');
});
ACT.bDirect = needAdmin(() => { const b = UI.builder; if (!b.A.length || !b.B.length){ toast('⚠️ Cada equipo necesita jugadores'); return; } matchEditor('direct', draftMatch()); });
ACT.bShare = () => shareTeams(draftMatch());
function shareTeams(m){
  const c = cfg(), A = teamInfo(m,'A'), B = teamInfo(m,'B');
  const l = T => T.players.map(k => `  · ${pName(k)}${T.captain === k ? ' (C)' : ''}`).join('\n');
  wa(`⚽ *${c.name}* — ${fDay(m.date)}\n\n*${A.name.toUpperCase()}*\n${l(A)}\n\n*${B.name.toUpperCase()}*\n${l(B)}\n\n¡A darlo todo! 💪🔥`);
}

// Campo con los jugadores colocados por posición
function pitchSvg(aKeys, bKeys, colA, colB){
  const W = 320, H = 460, rowsOf = keys => {
    const g = POS.map(p => keys.filter(k => (S.players[k]?.pos || 'Centrocampista') === p));
    keys.filter(k => !POS.includes(S.players[k]?.pos || 'Centrocampista')).forEach(k => g[2].push(k));
    return g.filter(r => r.length);
  };
  const dots = (keys, top, col) => { const rows = rowsOf(keys), n = rows.length;
    return rows.map((r, ri) => { const t = n > 1 ? ri / (n - 1) : .5, y = top ? 40 + t * (H/2 - 78) : H - 40 - t * (H/2 - 78);
      return r.map((k, ci) => { const x = W / (r.length + 1) * (ci + 1), nm = esc(pName(k).split(' ')[0].slice(0, 10));
        const ini = esc((pName(k)[0] || '?').toUpperCase());
        return `<circle cx="${x}" cy="${y}" r="15" fill="${esc(col)}" stroke="rgba(255,255,255,.75)" stroke-width="2"/>
          <text x="${x}" y="${y+5}" text-anchor="middle" font-family="Bebas Neue" font-size="15" fill="#111">${ini}</text>
          <text x="${x}" y="${y+29}" text-anchor="middle" font-family="Inter" font-size="10" font-weight="700" fill="#fff" paint-order="stroke" stroke="rgba(0,0,0,.85)" stroke-width="3">${nm}</text>`; }).join(''); }).join(''); };
  const L = 'rgba(255,255,255,.35)';
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;background:repeating-linear-gradient(180deg,#14532d 0 46px,#166534 46px 92px)">
    <rect x="10" y="10" width="${W-20}" height="${H-20}" rx="4" fill="none" stroke="${L}" stroke-width="2"/>
    <line x1="10" y1="${H/2}" x2="${W-10}" y2="${H/2}" stroke="${L}" stroke-width="2"/>
    <circle cx="${W/2}" cy="${H/2}" r="38" fill="none" stroke="${L}" stroke-width="2"/>
    <rect x="${W/2-60}" y="10" width="120" height="48" fill="none" stroke="${L}" stroke-width="2"/>
    <rect x="${W/2-60}" y="${H-58}" width="120" height="48" fill="none" stroke="${L}" stroke-width="2"/>
    ${dots(aKeys, true, colA)}${dots(bKeys, false, colB)}</svg>`;
}

// ── Partido en directo
function liveView(){
  const m = S.activeMatch; if (!m) return '<div class="empty"><div class="i">⚽</div><p>No hay partido en juego</p></div>';
  if (m.mvpVoting) return legacyVotingView(m);
  if (m.scheduled) return scheduledView(m);
  const A = teamInfo(m,'A'), B = teamInfo(m,'B'), evs = Object.values(m.events || {});
  const list = T => T.players.map(k => `<div class="trow">${ava({...person(k),_key:k},24)}<span class="nm">${esc(pName(k))}${guestTag(k)}${T.captain===k?' <span class="gold">(C)</span>':''}</span></div>`).join('');
  const pop = UI.popSide; UI.popSide = null;
  return `<div class="tv">
      <div class="tv-top"><span class="live"><i></i> EN DIRECTO</span><span class="tv-clock" data-timer="${m.startedAt || ''}">--:--</span></div>
      <div class="tv-row">
        <div class="tv-team" style="--c:${esc(A.color)}">${shirt(A.color, 40)}<b>${esc(A.name)}</b></div>
        <div class="tv-score"><span class="${pop==='A'?'pop':''}">${m.scoreA || 0}</span><i>-</i><span class="${pop==='B'?'pop':''}">${m.scoreB || 0}</span></div>
        <div class="tv-team" style="--c:${esc(B.color)}">${shirt(B.color, 40)}<b>${esc(B.name)}</b></div>
      </div>
      ${evs.length ? `<div class="tv-ev">${evs.map(e => `<div><span class="mn">${e.min ? e.min + "'" : '·'}</span><span class="cb" style="background:${esc(e.side === 'A' ? A.color : B.color)}"></span>⚽ <b>${esc(e.k ? pName(e.k) : 'Gol')}</b>${e.a ? `<span class="mu tiny">asist. ${esc(pName(e.a))}</span>` : ''}</div>`).join('')}</div>` : ''}
    </div>
    ${IS_ADMIN ? `<div class="goalbtns"><button style="background:${esc(A.color)}" data-act="liveGoal" data-arg="A">⚽ GOL ${esc(A.name.toUpperCase())}</button><button style="background:${esc(B.color)}" data-act="liveGoal" data-arg="B">⚽ GOL ${esc(B.name.toUpperCase())}</button></div>
      <div class="stack" style="margin-bottom:12px">
        ${evs.length || m.scoreA || m.scoreB ? '<button class="btn ghost full sm" data-act="liveUndo">↶ Deshacer último gol</button>' : ''}
        <button class="btn gold full" data-act="liveFinish">🏁 Final del partido</button>
        <div class="row2"><button class="btn wa" data-act="liveShare">📲 Equipos</button><button class="btn danger" data-act="liveCancel">✕ Cancelar</button></div></div>` : ''}
    <div class="grid2"><div class="teamcol"><h4 style="color:${esc(A.color)}">${esc(A.name)}</h4>${list(A)}</div><div class="teamcol"><h4 style="color:${esc(B.color)}">${esc(B.name)}</h4>${list(B)}</div></div>
    <div class="pitch">${pitchSvg(A.players, B.players, A.color, B.color)}</div>`;
}
// Gol en directo: quién marca y quién asiste
ACT.liveGoal = needAdmin(side => {
  const m = S.activeMatch; if (!m) return; const T = teamInfo(m, side);
  const who = (lbl, ex, attr) => `<p class="mu small" style="margin-bottom:10px">${lbl}</p><div class="gpick">${T.players.filter(k => k !== ex).map(k => `<button data-${attr}="${esc(k)}">${ava({...person(k),_key:k},42)}<span>${esc(pName(k))}</span></button>`).join('')}
    <button data-${attr}=""><div class="av" style="width:42px;height:42px;border:2px dashed var(--mu);color:var(--mu);font-size:18px">?</div><span>${attr === 'k' ? 'Sin asignar' : 'Sin asistencia'}</span></button></div>`;
  const b = openSheet(`⚽ Gol de ${esc(T.name)}`, who('¿Quién ha marcado?', null, 'k'));
  let scorer = null;
  b.addEventListener('click', async e => {
    const t = e.target.closest('[data-k],[data-a]'); if (!t) return;
    if (t.dataset.k !== undefined && scorer === null){ scorer = t.dataset.k || '';
      if (!scorer) return addGoal(side, null, null);
      b.innerHTML = who(`Gol de <b style="color:var(--tx)">${esc(pName(scorer))}</b>. ¿Quién ha dado la asistencia?`, scorer, 'a'); return; }
    if (t.dataset.a !== undefined) addGoal(side, scorer, t.dataset.a || null);
  });
});
async function addGoal(side, k, a){
  const m = S.activeMatch; if (!m) return; closeSheet();
  const evs = Object.values(m.events || {}), min = m.startedAt ? Math.max(1, Math.ceil((Date.now() - m.startedAt) / 6e4)) : null;
  evs.push({ side, ...(k ? { k } : {}), ...(a ? { a } : {}), ...(min ? { min } : {}), ts: Date.now() });
  UI.popSide = side;
  await update(ref(db, 'activeMatch'), { ['score' + side]: (m['score' + side] || 0) + 1, events: evs });
}
ACT.liveUndo = needAdmin(async () => {
  const m = S.activeMatch; if (!m) return; const evs = Object.values(m.events || {}), last = evs.pop();
  if (!last) return toast('No hay goles que deshacer');
  await update(ref(db, 'activeMatch'), { ['score' + last.side]: Math.max(0, (m['score' + last.side] || 0) - 1), events: evs.length ? evs : null });
  toast('↶ Gol quitado');
});
// Animación de ¡GOOOL! para todos los que tengan la web abierta
let goalSig = null;
function checkGoal(){
  const m = S.activeMatch; if (!m || m.scheduled || m.mvpVoting){ goalSig = null; return; }
  const evs = Object.values(m.events || {}), id = String(m.startedAt || ''), sig = id + ':' + evs.length;
  if (goalSig && goalSig.startsWith(id + ':') && evs.length > +goalSig.split(':')[1]) showGoal(evs[evs.length - 1], m);
  goalSig = sig;
}
function showGoal(e, m){
  const T = teamInfo(m, e.side), o = document.createElement('div'); o.className = 'goal-ov'; o.style.setProperty('--c', T.color);
  o.innerHTML = `<div class="gbar t"></div><div class="gt">¡GOOOL!</div><div class="gn">${esc(e.k ? pName(e.k).toUpperCase() : T.name.toUpperCase())}</div>
    <div class="gs">${esc(T.name)} · ${m.scoreA || 0} – ${m.scoreB || 0}${e.min ? ` · minuto ${e.min}` : ''}</div><div class="gbar b"></div>`;
  document.body.appendChild(o); confetti(); try { navigator.vibrate?.([80, 60, 160]); } catch {}
  setTimeout(() => o.remove(), 2900);
}
ACT.liveScore = needAdmin(arg => { const [s, d] = arg.split('|'), f = 'score' + s, m = S.activeMatch; if (!m) return;
  update(ref(db, 'activeMatch'), { [f]: Math.max(0, (m[f] || 0) + +d) }); });
ACT.liveFinish = needAdmin(() => S.activeMatch && matchEditor('finish', S.activeMatch));
ACT.liveShare = () => S.activeMatch && shareTeams(S.activeMatch);
function scheduledView(m){
  const A = teamInfo(m,'A'), B = teamInfo(m,'B'), n = A.players.length + B.players.length;
  const col = (T, side) => `<div class="teamcol"><h4 style="color:${esc(T.color)}"><span style="width:10px;height:10px;border-radius:50%;background:${esc(T.color)}"></span>${esc(T.name)}<span class="mu" style="margin-left:auto">${T.players.length}</span></h4>
    ${T.players.map(k => `<div class="trow">${ava({...person(k),_key:k},24)}<span class="nm">${esc(pName(k))}${guestTag(k)}${!IS_ADMIN && T.captain===k ? ' <span class="gold">(C)</span>' : ''}</span>
      ${IS_ADMIN ? `<button class="${T.captain===k?'capon':''}" data-act="schCap" data-arg="${side}|${esc(k)}" title="Capitán">C</button><button data-act="schMove" data-arg="${esc(k)}" title="Cambiar de equipo">⇄</button>` : ''}</div>`).join('')}</div>`;
  return `<div class="board center"><span class="bdg warn">📅 Próximo partido</span>
      <div style="font-family:var(--fd);font-size:32px;letter-spacing:1px;margin-top:10px" class="cap">${fDay(m.date)}</div>
      <div class="mu small">${esc(m.time || cfg().time)} · ${plural(n,'convocado')}</div>
      <div style="margin-top:12px;text-align:left">${predBar(A.players, B.players, A, B, m.pred)}</div></div>
    ${IS_ADMIN ? `<div class="stack" style="margin-bottom:12px">
      <button class="btn gold full" data-act="liveFinish">🏁 Poner resultado final</button>
      <p class="tiny mu center" style="margin:-2px 0 2px">Al acabar el partido: goles, asistencias, tarjetas, MVP y cambios de última hora.</p>
      <div class="row2"><button class="btn wa" data-act="lineupImg">🖼️ Alineación al grupo</button><button class="btn ghost" data-act="schEdit">✏️ Convocados</button></div>
      <button class="btn ghost full sm" data-act="liveShare">📝 Mandar equipos en texto</button>
      <button class="btn ghost full sm" data-act="waImport">📋 Rehacer con la lista de WhatsApp</button>
      <button class="btn ghost full sm" data-act="schLive">🔴 Llevar el marcador en directo (opcional)</button>
      <p class="tiny mu center">Toca ⇄ para cambiar a alguien de equipo y C para el capitán.</p></div>` : ''}
    <div class="h2" style="margin-top:4px">Alineación${IS_ADMIN ? '' : `<button class="more" data-act="lineupImg">🖼️ Imagen</button>`}</div>
    <div class="grid2">${col(A,'A')}${col(B,'B')}</div>
    ${m.bajas?.length ? `<div class="alert red" style="margin-top:10px">❌ <span><b>Bajas:</b> ${m.bajas.map(esc).join(', ')}</span></div>` : ''}
    <div class="pitch">${pitchSvg(A.players, B.players, A.color, B.color)}</div>
    ${IS_ADMIN ? `<button class="btn danger full sm" data-act="liveCancel">✕ Anular convocatoria</button>` : ''}`;
}
ACT.schMove = needAdmin(async k => {
  const m = S.activeMatch; if (!m?.scheduled) return;
  let A = [...(m.teamA?.players||[])], B = [...(m.teamB?.players||[])], capA = m.teamA?.captain || '', capB = m.teamB?.captain || '';
  if (A.includes(k)){ A = A.filter(x => x !== k); B.push(k); if (capA === k) capA = pickCap(A) || ''; }
  else { B = B.filter(x => x !== k); A.push(k); if (capB === k) capB = pickCap(B) || ''; }
  await update(ref(db, 'activeMatch'), { 'teamA/players': A, 'teamB/players': B, 'teamA/captain': capA, 'teamB/captain': capB });
});
ACT.schCap = needAdmin(async arg => { const [side, k] = arg.split('|'); if (!S.activeMatch?.scheduled) return;
  await update(ref(db, 'activeMatch'), { [`team${side}/captain`]: k }); });
ACT.schLive = needAdmin(async () => { await update(ref(db, 'activeMatch'), { scheduled: null, startedAt: Date.now() }); toast('🔴 ¡Partido en juego!'); });
ACT.schEdit = needAdmin(() => {
  const m = S.activeMatch; if (!m?.scheduled) return;
  const A = [...(m.teamA?.players||[])], B = [...(m.teamB?.players||[])];
  UI.builder = { date: m.date, sel: new Set([...A, ...B]), method: UI.builder.method, A, B, capA: m.teamA?.captain || null, capB: m.teamB?.captain || null, built: false, editing: true };
  UI.partidosTab = 'nuevo'; render(true);
});
ACT.liveCancel = needAdmin(() => confirmBox(S.activeMatch?.scheduled ? '¿Anular la convocatoria? Desaparecerá de la web.' : '¿Cancelar el partido en juego? No se guardará nada.', S.activeMatch?.scheduled ? 'Anular' : 'Cancelar partido', async () => {
  await remove(ref(db, 'activeMatch')); toast('Partido cancelado'); }));
// Partidos que se quedaron con la votación MVP de la versión antigua
function legacyVotingView(m){
  const ks = [...(m.teamA?.players||[]), ...(m.teamB?.players||[])];
  return `<div class="card goldish"><b>Partido de la versión anterior pendiente de MVP</b><p class="mu small" style="margin:6px 0 12px">Elige el MVP para terminar de guardarlo.</p>
    ${IS_ADMIN ? `<select class="inp" id="lg-mvp"><option value="">Sin MVP</option>${ks.map(k => `<option value="${esc(k)}">${esc(pName(k))}</option>`).join('')}</select>
    <button class="btn gold full" style="margin-top:10px" data-act="legacyClose">Guardar</button>` : ''}</div>`;
}
ACT.legacyClose = needAdmin(async () => {
  const m = S.activeMatch, mvp = $('#lg-mvp')?.value || null, upd = { activeMatch:null, votes:null };
  if (m.matchKey){ if (mvp) upd[`matches/${m.matchKey}/mvp`] = mvp; }
  else if (m.matchRecord){ const k = newKey('matches'); upd['matches/' + k] = { ...m.matchRecord, mvp, ...(activeSeason() ? { seasonId: activeSeason()._key } : {}) }; }
  await dbUpdate(upd); toast('✅ Guardado');
});

// ── Editor de resultado: terminar directo, partido ya jugado, o editar uno guardado
// Hoja para poner el resultado al acabar: marcador (sale solo de los goles), quién jugó al final,
// goles, asistencias, tarjetas, MVP (con sugerencia) y una anécdota del partido.
function matchEditor(mode, m, key){
  const A = teamInfo(m,'A'), B = teamInfo(m,'B'), T = s => s === 'A' ? A : B;
  const ed = { date: m.date || today(), scoreA: +m.scoreA || 0, scoreB: +m.scoreB || 0, mvp: m.mvp || '', A: [...A.players], B: [...B.players],
    g: {...(m.goalScorers||{})}, a: {...(m.assists||{})}, y: {...(m.yellowCards||{})}, r: {...(m.redCards||{})} };
  if (mode === 'finish' && !m.goalScorers) Object.values(m.events || {}).forEach(e => { if (e.k) ed.g[e.k] = (ed.g[e.k] || 0) + 1; if (e.a) ed.a[e.a] = (ed.a[e.a] || 0) + 1; });
  const sideK = k => ed.A.includes(k) ? 'A' : 'B';
  // multas de hoy: "k|tipo"
  ed.fines = new Set(mode === 'edit' ? arr(S.multas).filter(x => x.matchKey === key && !fineDef(x.tipo).card).map(x => x.k + '|' + x.tipo) : []);
  const inM = k => ed.A.includes(k) || ed.B.includes(k);
  const finesHtml = () => { const all = [...ed.A, ...ed.B], outF = [...ed.fines].map(x => x.split('|')).filter(([k, t]) => !fineDef(t).inMatch);
    const chip = (k, id) => `<button type="button" class="fchip ${ed.fines.has(k + '|' + id) ? 'on' : ''}" data-fine="${esc(k)}|${id}">${esc(pName(k))}</button>`;
    return `<p class="tiny mu" style="margin:8px 0">Toca a quien le toque. Quedan <b>pendientes</b> en la caja hasta que las pague. Las tarjetas cuentan solas.</p>
      ${FINES.filter(f => f.inMatch).map(f => `<div class="fine-h">${f.i} ${f.n} <span class="mu">· ${fineAmt(f.id)} €</span></div><div class="fchips">${all.map(k => chip(k, f.id)).join('')}</div>`).join('')}
      <div class="fine-h">🙅 Los que no jugaron</div>
      <div class="fchips">${outF.length ? outF.map(([k, t]) => `<span class="fchip on">${fineDef(t).i} ${esc(pName(k))} <button type="button" data-fdel="${esc(k)}|${t}">✕</button></span>`).join('') : '<span class="tiny mu">Nadie</span>'}</div>
      <div class="row2" style="margin-top:8px"><select class="inp" id="ed-fk" style="padding:8px;font-size:13px"><option value="">Jugador…</option>${players().filter(p => !inM(p._key)).map(p => `<option value="${esc(p._key)}">${esc(p.name)}</option>`).join('')}</select>
        <select class="inp" id="ed-ft" style="padding:8px;font-size:13px">${FINES.filter(f => !f.inMatch && !f.card).map(f => `<option value="${f.id}">${f.i} ${f.n} (${fineAmt(f.id)} €${f.san ? ` + ${plural(f.san, 'semana')} fuera` : ''})</option>`).join('')}</select></div>
      <button type="button" class="btn ghost full sm" id="ed-fadd" style="margin-top:6px">➕ Poner multa</button>`; };
  const gsum = s => ed[s].reduce((t,k) => t + (ed.g[k]||0), 0);
  const row = k => `<div class="edrow" data-k="${esc(k)}">${ava({...person(k),_key:k},26)}<span class="nm">${esc(pName(k))}${guestTag(k)}</span>
    <div class="step"><button data-e="g|-1">−</button><b data-v="g">${ed.g[k]||0}</b><button data-e="g|1">+</button></div>
    <div class="step"><button data-e="a|-1">−</button><b data-v="a">${ed.a[k]||0}</b><button data-e="a|1">+</button></div>
    <button class="cardbtn y ${ed.y[k]?'on':''}" data-e="y">🟨</button><button class="cardbtn r ${ed.r[k]?'on':''}" data-e="r">🟥</button></div>`;
  const teamHtml = s => `<div class="h2" style="color:${esc(T(s).color)};margin-top:16px">${esc(T(s).name)} <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${plural(ed[s].length,'jugador','jugadores')}</span></div>
    <div class="edlbl"><span style="width:94px;text-align:center">Goles</span><span style="width:94px;text-align:center">Asist.</span><span style="width:76px">Tarjetas</span></div>${ed[s].map(row).join('')}`;
  const lineup = () => `<div class="grid2">${['A','B'].map(s => `<div class="teamcol"><h4 style="color:${esc(T(s).color)}">${esc(T(s).name)}<span class="mu" style="margin-left:auto">${ed[s].length}</span></h4>
    ${ed[s].map(k => `<div class="trow" data-k="${esc(k)}">${ava({...person(k),_key:k},22)}<span class="nm">${esc(pName(k))}</span><button data-l="mv" title="Cambiar de equipo">⇄</button><button data-l="out" title="No vino">✕</button></div>`).join('')}
    <select class="inp ed-add" data-side="${s}" style="margin-top:6px;padding:7px 8px;font-size:12.5px"><option value="">➕ Añadir…</option><option value="__new">👤 Nuevo invitado…</option>
      ${everyone().filter(p => !ed.A.includes(p._key) && !ed.B.includes(p._key)).map(p => `<option value="${esc(p._key)}">${esc(p.name)}${p.rol === 'invitado' ? ' (inv.)' : ''}</option>`).join('')}</select></div>`).join('')}</div>`;
  // MVP sugerido: goles, asistencias, ganar y, si es portero, no encajar
  const suggest = () => { const w = ed.scoreA > ed.scoreB ? 'A' : ed.scoreB > ed.scoreA ? 'B' : null;
    const sc = k => { const s = sideK(k), ag = s === 'A' ? ed.scoreB : ed.scoreA; return (ed.g[k]||0) * 2 + (ed.a[k]||0) + (w === s ? 1.5 : 0) + (person(k).pos === 'Portero' ? Math.max(0, 3 - ag) : 0); };
    const l = [...ed.A, ...ed.B].map(k => [k, sc(k)]).sort((a,b) => b[1] - a[1]); return l[0] && l[0][1] > 1.5 && l[0][1] > (l[1]?.[1] ?? 0) ? l[0][0] : null; };
  const title = mode === 'edit' ? '✏️ Editar partido' : '🏁 Resultado final';
  const b = openSheet(title, `
    <div class="fg"><label class="fl">Fecha</label><input class="inp" type="date" id="ed-date" value="${esc(ed.date)}"></div>
    <div class="board" style="padding:14px 10px"><div style="display:flex;align-items:center;gap:6px">
      <div class="col"><div class="tn" style="color:${esc(A.color)}">${esc(A.name)}</div><div class="step big"><button data-s="A|-1">−</button><b id="ed-sA">${ed.scoreA}</b><button data-s="A|1">+</button></div></div>
      <div class="mu" style="font-family:var(--fd);font-size:20px">–</div>
      <div class="col"><div class="tn" style="color:${esc(B.color)}">${esc(B.name)}</div><div class="step big"><button data-s="B|-1">−</button><b id="ed-sB">${ed.scoreB}</b><button data-s="B|1">+</button></div></div></div>
      <div class="center tiny mu" id="ed-hint" style="margin-top:8px"></div></div>
    <details class="ed-lu" ${mode === 'finish' ? '' : ''}><summary>👥 ¿Faltó alguien o hubo cambios de equipo?</summary>
      <p class="tiny mu" style="margin:8px 0">✕ = no vino · ⇄ = jugó en el otro equipo · ➕ = vino alguien más</p><div id="ed-lu"></div></details>
    <div id="ed-teams"></div>
    <details class="ed-lu" id="ed-fd" style="margin-top:14px"><summary>💸 Multas de hoy <span id="ed-fn" class="gold"></span></summary><div id="ed-fines"></div></details>
    <div class="fg" style="margin-top:16px"><label class="fl">⭐ MVP del partido</label><select class="inp" id="ed-mvp"></select><div id="ed-sug" style="margin-top:6px"></div></div>
    <div class="fg"><label class="fl">📝 Anécdota del partido <span style="text-transform:none;letter-spacing:0;font-weight:600">· opcional, sale en la crónica</span></label>
      <textarea class="inp" id="ed-nota" rows="2" maxlength="280" placeholder="Golazo de chilena de Pepe, Juanjo paró un penalti…">${esc(m.nota || '')}</textarea></div>
    <div class="sheet-foot"><button class="btn gold full" id="ed-save">💾 ${mode === 'edit' ? 'Guardar cambios' : 'Guardar partido'}</button></div>`);
  const hint = () => { const ga = gsum('A'), gb = gsum('B');
    $('#ed-hint', b).innerHTML = (ga || gb) ? `Goles apuntados: ${ga} – ${gb}${(ga !== ed.scoreA || gb !== ed.scoreB) ? ' <span class="gold">(no cuadra con el marcador: puede ser un gol en propia o sin apuntar)</span>' : ' ✓'}` : 'Apunta abajo quién marcó y el marcador se pone solo';
    const sg = suggest(); $('#ed-sug', b).innerHTML = sg && sg !== ed.mvp ? `<button class="btn ghost sm" data-sug="${esc(sg)}">💡 Sugerido: <b>${esc(pName(sg))}</b> · usar</button>` : ''; };
  const refresh = () => {
    $('#ed-lu', b).innerHTML = lineup(); $('#ed-teams', b).innerHTML = teamHtml('A') + teamHtml('B'); refreshFines();
    if (ed.mvp && !ed.A.includes(ed.mvp) && !ed.B.includes(ed.mvp)) ed.mvp = '';
    $('#ed-mvp', b).innerHTML = `<option value="">— Sin MVP —</option>` + [...ed.A, ...ed.B].map(k => `<option value="${esc(k)}" ${ed.mvp===k?'selected':''}>${esc(pName(k))}</option>`).join('');
    hint(); };
  function refreshFines(){ $('#ed-fines', b).innerHTML = finesHtml(); $('#ed-fn', b).textContent = ed.fines.size ? `(${ed.fines.size})` : ''; }
  const follow = s => { const gs = gsum(s); if (gs > ed['score'+s]){ ed['score'+s] = gs; $('#ed-s'+s, b).textContent = gs; } };
  refresh();
  b.addEventListener('click', e => {
    const s = e.target.closest('[data-s]'), x = e.target.closest('[data-e]'), l = e.target.closest('[data-l]'), sg = e.target.closest('[data-sug]');
    if (s){ const [side, d] = s.dataset.s.split('|'); ed['score'+side] = Math.max(0, ed['score'+side] + +d); $('#ed-s'+side, b).textContent = ed['score'+side]; hint(); return; }
    if (sg){ ed.mvp = sg.dataset.sug; $('#ed-mvp', b).value = ed.mvp; hint(); return; }
    const fc = e.target.closest('[data-fine]'), fd = e.target.closest('[data-fdel]');
    if (fc){ const id = fc.dataset.fine; ed.fines.has(id) ? ed.fines.delete(id) : ed.fines.add(id); refreshFines(); return; }
    if (fd){ ed.fines.delete(fd.dataset.fdel); refreshFines(); return; }
    if (e.target.id === 'ed-fadd'){ const k = $('#ed-fk', b).value, t = $('#ed-ft', b).value; if (!k){ toast('Elige el jugador'); return; } ed.fines.add(k + '|' + t); refreshFines(); return; }
    if (l){ e.preventDefault(); const k = l.closest('[data-k]').dataset.k, from = sideK(k), to = from === 'A' ? 'B' : 'A';
      ed[from] = ed[from].filter(q => q !== k);
      if (l.dataset.l === 'mv') ed[to].push(k); else { ['g','a','y','r'].forEach(f => delete ed[f][k]); [...ed.fines].filter(x => x.startsWith(k + '|')).forEach(x => ed.fines.delete(x));
        if (!isGuest(k)){ ed.fines.add(k + '|noVino'); $('#ed-fd', b).open = true; toast(`🚫 Multa "apuntado y no vino" para ${pName(k)} (puedes quitarla)`, 3500); } }
      refresh(); return; }
    if (x){ const k = x.closest('[data-k]').dataset.k, [f, d] = x.dataset.e.split('|');
      if (f === 'g' || f === 'a'){ ed[f][k] = Math.max(0, (ed[f][k]||0) + +d); x.parentElement.querySelector(`[data-v=${f}]`).textContent = ed[f][k]; if (f === 'g') follow(sideK(k)); }
      else { ed[f][k] = ed[f][k] ? 0 : 1; x.classList.toggle('on', !!ed[f][k]); }
      hint(); }
  });
  b.addEventListener('change', async e => {
    if (e.target.id === 'ed-mvp'){ ed.mvp = e.target.value; hint(); return; }
    const sel = e.target.closest('.ed-add'); if (!sel || !sel.value) return;
    const side = sel.dataset.side;
    if (sel.value !== '__new'){ ed[side].push(sel.value); ed.fines.delete(sel.value + '|noVino'); refresh(); return; }
    sel.value = '';
    const gs = openSheet('👤 Nuevo invitado', `<div class="fg"><label class="fl">Nombre</label><input class="inp" id="ng-name" autocomplete="off" placeholder="Nombre"></div><button class="btn primary full" id="ng-ok">➕ Añadir a ${esc(T(side).name)}</button>`);
    setTimeout(() => $('#ng-name', gs).focus(), 250);
    $('#ng-ok', gs).onclick = async () => { const name = $('#ng-name', gs).value.trim().replace(/\s+/g, ' '); if (!name) return;
      let k = matchName(name);
      if (!k){ const r = push(ref(db, 'players'), { name, rol:'invitado', pos:'Centrocampista', pay:'pendiente', createdAt: Date.now() }); k = r.key; await r; }
      if (!ed.A.includes(k) && !ed.B.includes(k)) ed[side].push(k); closeSheet(); refresh(); };
  });
  $('#ed-save', b).onclick = async () => {
    if (!ed.A.length || !ed.B.length){ toast('⚠️ Cada equipo necesita al menos un jugador'); return; }
    const inM = k => ed.A.includes(k) || ed.B.includes(k);
    const clean = o => Object.fromEntries(Object.entries(o).filter(([k,v]) => v > 0 && inM(k)));
    const sA = ed.scoreA, sB = ed.scoreB, nota = $('#ed-nota', b).value.trim();
    const fields = { date: $('#ed-date', b).value || today(), scoreA:sA, scoreB:sB, winner: sA > sB ? 'A' : sB > sA ? 'B' : 'draw',
      mvp: ed.mvp && inM(ed.mvp) ? ed.mvp : null, goalScorers: clean(ed.g), assists: clean(ed.a), yellowCards: clean(ed.y), redCards: clean(ed.r), nota: nota || null,
      'teamA/players': ed.A, 'teamB/players': ed.B, 'teamA/captain': ed.A.includes(A.captain) ? A.captain : '', 'teamB/captain': ed.B.includes(B.captain) ? B.captain : '' };
    $('#ed-save', b).disabled = true;
    try {
      const want = [...[...ed.fines].map(x => { const [k, id] = x.split('|'); return { k, id }; }), ...cardFines(fields)];
      if (mode === 'edit'){ await dbUpdate({ ...Object.fromEntries(Object.entries(fields).map(([f,v]) => [`matches/${key}/${f}`, v])), ...multasUpd(key, want, fields.date) });
        closeAllSheets(); toast('✅ Partido actualizado'); return; }
      const act = activeSeason(), k = newKey('matches');
      const { startedAt, mvpVoting, mvpCandidates, matchRecord, matchKey, scheduled, createdAt, time, events, ...base } = m;
      const flat = Object.fromEntries(Object.entries(fields).filter(([f]) => !f.includes('/')));
      const rec = { ...base, ...flat, teamA: { name:A.name, color:A.color, players:ed.A, captain: fields['teamA/captain'] }, teamB: { name:B.name, color:B.color, players:ed.B, captain: fields['teamB/captain'] },
        ...(events ? { events } : {}), savedAt: Date.now(), ...(act ? { seasonId: act._key } : {}) };
      { const pa = winProb(ed.A, ed.B); if (pa != null) rec.pred = Math.round(pa * 100) / 100; }
      if (!rec.nota) delete rec.nota; if (!rec.mvp) delete rec.mvp;
      const upd = { ['matches/' + k]: rec, ...multasUpd(k, want, rec.date) }; if (mode === 'finish' || (mode === 'direct' && UI.builder.editing)) upd.activeMatch = null;
      if (act?.roster) [...ed.A, ...ed.B].forEach(p => { if (S.players[p] && !isGuest(p) && !act.roster[p]) upd[`seasons/${act._key}/roster/${p}`] = true; });
      [...ed.A, ...ed.B].forEach(p => { if (isGuest(p)) upd[`${S.players[p] ? 'players' : 'guests'}/${p}/lastPlayed`] = rec.date; });
      await dbUpdate(upd);
      if (mode === 'direct') resetBuilder();
      closeAllSheets(); UI.partidosTab = 'historial'; location.hash = '#/partidos'; render(true);
      confetti();
      const j = matchesOf(act).findIndex(x => x._key === k) + 1;
      const sb = openSheet('✅ ¡Partido guardado!', `<div class="board center"><span class="final-tag">FINAL</span>${scoreLine({...rec,_key:k})}</div>
        <p class="mu small center" style="margin-bottom:14px">${j ? `Jornada ${j} · ` : ''}la clasificación, los cromos y los logros ya están actualizados. Ahora, al grupo:</p>
        <button class="btn gold full" data-act="resultImg" data-arg="${k}">🖼️ Imagen del resultado</button>
        <button class="btn wa full" style="margin-top:8px" data-act="cronicaShow" data-arg="${k}">📰 Crónica del partido</button>
        ${rec.mvp ? `<button class="btn ghost full" style="margin-top:8px" data-act="mvpImg" data-arg="${k}">⭐ Imagen del jugador de la jornada</button>` : ''}
        <button class="btn ghost full" style="margin-top:8px" data-act="shareResult" data-arg="${k}">📲 Resultado en texto corto</button>
        <button class="btn ghost full sm" style="margin-top:8px" id="ok-close">Cerrar</button>`);
      $('#ok-close', sb).onclick = closeSheet;
    } catch (err){ console.error(err); toast('⚠️ No se pudo guardar: ' + err.message, 4000); $('#ed-save', b).disabled = false; }
  };
}
ACT.editMatch = needAdmin(k => { const m = S.matches[k]; if (m) matchEditor('edit', m, k); });

// ════════════════════════════════════════════════════════════════
//  CLASIFICACIÓN
// ════════════════════════════════════════════════════════════════
PAGES.clasificacion = () => {
  const seasons = [activeSeason(), ...seasonsArr().filter(s => s.endDate).sort((a,b) => (b.endDate||'').localeCompare(a.endDate||''))].filter(Boolean);
  const s = UI.rankSeason === '-' ? null : UI.rankSeason ? seasonObj(UI.rankSeason) : activeSeason();
  const legacy = matchesOf(null).length;
  const opts = seasons.map(x => `<option value="${esc(x._key)}" ${s?._key===x._key?'selected':''}>${esc(x.name)}${x.endDate?'':' (en curso)'}</option>`).join('')
    + (legacy || !seasons.length ? `<option value="-" ${!s?'selected':''}>Sin temporada</option>` : '');
  let h = `<div class="h1">Clasificación <select class="sel" style="margin-left:auto" data-change="rankSeason">${opts}</select></div>
    <div class="tabs">${[['puntos','trophy','Puntos'],['goles','ball','Goles'],['asist','assist','Asist.'],['mvp','star','MVP'],['zamora','glove','Zamora']].map(([k,i,l]) => `<button class="${UI.rankTab===k?'on':''}" data-act="rtab" data-arg="${k}">${ic(i)} ${l}</button>`).join('')}</div>`;
  const t = table(s);
  if (!t.length) return h + `<div class="empty"><div class="i">🏁</div><p>Aún no hay partidos ${s ? 'en ' + esc(s.name) : ''}.</p></div>`;
  if (UI.rankTab === 'puntos'){
    const pod = (p, n) => p ? `<div class="pod pod-${n}" data-act="profile" data-arg="${esc(p._key)}">${n===1?'<div class="crown">👑</div>':''}${ava(p, n===1?64:48)}
      <div class="pod-n">${esc(p.name)}${inv(p._key)}</div><div class="pod-p">${cnt(p.pts)}<small>pts</small></div><div class="pod-b">${n}</div></div>` : '<div class="pod"></div>';
    h += `<div class="podium">${pod(t[1],2)}${pod(t[0],1)}${pod(t[2],3)}</div>
      <div class="card" style="padding:4px 6px"><table class="lt"><thead><tr><th>#</th><th class="nm">Jugador</th><th>PJ</th><th>V</th><th>E</th><th>D</th><th>G</th><th>Pts</th></tr></thead><tbody>
      ${(() => { const prev = prevPositions(s); return t.map((p,i) => { const pp = prev?.[p._key], mv = !prev ? '' : pp == null ? '<span class="mv nw">NEW</span>' : pp > i+1 ? `<span class="mv up">▲${pp-i-1}</span>` : pp < i+1 ? `<span class="mv dn">▼${i+1-pp}</span>` : '<span class="mv eq">=</span>';
        return `<tr class="z${i+1}" data-act="profile" data-arg="${esc(p._key)}"><td class="pos">${i+1}${mv}</td>
        <td class="nm"><div class="nmw">${ava(p,28)}<div style="min-width:0"><div style="display:flex;align-items:center"><div class="nmt">${esc(p.name)}</div>${inv(p._key)}</div>${fdots(p.form)}</div></div></td>
        <td>${p.played}</td><td>${p.wins}</td><td>${p.draws}</td><td>${p.losses}</td><td>${p.goals}</td><td class="pts">${cnt(p.pts)}</td></tr>`; }).join(''); })()}
      </tbody></table></div>
      <div class="mu tiny center" style="margin:-4px 0 12px">Victoria 3 · Empate 1 · Derrota 0 · <span class="fdot V" style="display:inline-block"></span><span class="fdot E" style="display:inline-block;margin:0 2px"></span><span class="fdot D" style="display:inline-block"></span> últimos 5 · ▲▼ puestos desde la jornada anterior</div>
      ${evolutionChart(s, t)}`;
  } else if (UI.rankTab === 'zamora'){
    // Trofeo Zamora: el portero menos goleado (por partido)
    const gks = t.filter(p => p.pos === 'Portero' && p.played > 0).sort((a,b) => a.conceded / a.played - b.conceded / b.played || b.clean - a.clean || b.played - a.played);
    h += `<p class="tiny mu" style="margin:-4px 0 10px">El portero menos goleado: goles encajados por partido.</p>` + (gks.length ? gks.map((p,i) => `<div class="rk" data-act="profile" data-arg="${esc(p._key)}"><span class="p" style="${i<3?'color:var(--gold)':''}">${i+1}</span>${ava(p,36)}
      <div style="flex:1;min-width:0"><b>${esc(p.name)}</b>${inv(p._key)}<div class="tiny mu">${p.played} partidos · ${p.conceded} encajados · ${p.clean} a cero</div></div>
      <div class="center"><div class="v">${(p.conceded / p.played).toFixed(1)}</div><div class="tiny mu">🧤 por partido</div></div></div>`).join('')
      : `<div class="empty"><div class="i">🧤</div><p>Todavía no ha jugado ningún portero.<br><span class="tiny">Los porteros son los jugadores con posición “Portero” en su ficha.</span></p></div>`);
  } else {
    const f = { goles:['goals','goles','⚽'], asist:['assists','asist.','🅰️'], mvp:['mvp','MVPs','⭐'] }[UI.rankTab];
    const list = [...t].filter(p => p[f[0]] > 0).sort((a,b) => b[f[0]] - a[f[0]] || a.played - b.played);
    h += list.length ? list.map((p,i) => `<div class="rk" data-act="profile" data-arg="${esc(p._key)}"><span class="p" style="${i<3?'color:var(--gold)':''}">${i+1}</span>${ava(p,36)}
      <div style="flex:1;min-width:0"><b>${esc(p.name)}</b>${inv(p._key)}<div class="tiny mu">${p.played} partidos${f[0]==='goals'&&p.played?` · ${(p.goals/p.played).toFixed(1)} por partido`:''}</div></div>
      <div class="center"><div class="v">${p[f[0]]}</div><div class="tiny mu">${f[2]} ${f[1]}</div></div></div>`).join('')
      : `<div class="empty"><div class="i">${f[2]}</div><p>Todavía nadie en esta lista</p></div>`;
  }
  h += `<button class="btn wa full" data-act="shareTable">📲 Mandar clasificación al grupo</button>
    <button class="btn ghost full" style="margin-top:8px" data-act="go" data-arg="estadisticas">📈 Estadísticas curiosas</button>`;
  return h;
};
// Posiciones antes de la última jornada (para las flechas ▲▼)
function prevPositions(s){
  const ms = matchesOf(s); if (ms.length < 2) return null;
  const last = ms[ms.length - 1], rows = everyone().map(p => {
    const st = stats(p._key, s), sd = sideOf(last, p._key);
    if (!sd) return { ...p, ...st };
    const r = sideRes(last, sd), g = +(last.goalScorers?.[p._key] || 0);
    return { ...p, ...st, played: st.played - 1, pts: st.pts - (r === 'V' ? 3 : r === 'E' ? 1 : 0), wins: st.wins - (r === 'V' ? 1 : 0), goals: st.goals - g };
  }).filter(r => r.played > 0 || r.pts !== 0).sort(rankSort);
  return Object.fromEntries(rows.map((r,i) => [r._key, i + 1]));
}
// Gráfico de la evolución de puntos de los 5 primeros, jornada a jornada
function evolutionChart(s, t){
  const ms = matchesOf(s); if (ms.length < 2) return '';
  const top = t.slice(0, 5), cols = ['#f5c22b','#e2272f','#3fa7ff','#2fd27a','#b07cff'];
  const series = top.map(p => { const ini = +(s?.initial?.[p._key]?.pts || 0) + (!s || s._key === S.config.activeSeason ? +(S.players[p._key]?.bonusPoints || 0) : 0);
    let acc = ini; const out = [acc];
    ms.forEach(m => { const sd = sideOf(m, p._key); if (sd){ const r = sideRes(m, sd); acc += r === 'V' ? 3 : r === 'E' ? 1 : 0; } out.push(acc); });
    return out; });
  const W = 340, H = 190, P = { l:26, r:10, t:10, b:22 }, n = ms.length, maxY = Math.max(3, ...series.flat());
  const X = i => P.l + i * (W - P.l - P.r) / n, Y = v => H - P.b - v * (H - P.t - P.b) / maxY;
  const steps = [0, Math.round(maxY/2), maxY];
  return `<div class="card"><div class="h2" style="margin-top:0">📈 Evolución</div>
    <svg class="chart" viewBox="0 0 ${W} ${H}">
      ${steps.map(v => `<line x1="${P.l}" x2="${W-P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,.07)"/><text x="${P.l-6}" y="${Y(v)+4}" text-anchor="end" font-size="10" fill="#a7959a" font-family="Inter">${v}</text>`).join('')}
      ${Array.from({length:n+1},(_,i) => i).filter(i => i % Math.ceil(n/8) === 0 || i === n).map(i => `<text x="${X(i)}" y="${H-6}" text-anchor="middle" font-size="9.5" fill="#a7959a" font-family="Inter">${i ? 'J' + i : ''}</text>`).join('')}
      ${series.map((sr, si) => `<polyline points="${sr.map((v,i) => X(i) + ',' + Y(v)).join(' ')}" fill="none" stroke="${cols[si]}" stroke-width="${si ? 2 : 3}" stroke-linejoin="round" stroke-linecap="round" style="stroke-dasharray:1200;stroke-dashoffset:1200;animation:draw 1.4s ${si*.12}s ease forwards"/>
        <circle cx="${X(n)}" cy="${Y(sr[n])}" r="4" fill="${cols[si]}"/>`).join('')}
    </svg>
    <div class="legend">${top.map((p,i) => `<span><i style="background:${cols[i]}"></i>${esc(p.name)} · ${p.pts}</span>`).join('')}</div></div>
    <style>@keyframes draw{to{stroke-dashoffset:0}}</style>`;
}
ACT.rtab = t => { UI.rankTab = t; render(true); };
ACT.shareTable = () => {
  const s = UI.rankSeason === '-' ? null : UI.rankSeason ? seasonObj(UI.rankSeason) : activeSeason();
  const t = table(s);
  wa(`🏆 *${cfg().name}* — ${s ? s.name : 'Clasificación'}\nJornada ${matchesOf(s).length}\n\n`
    + t.map((p,i) => `${['🥇','🥈','🥉'][i] || (i+1)+'.'} ${p.name}${isGuest(p._key) ? ' (inv.)' : ''} — *${p.pts}* pts (${p.played} PJ)`).join('\n') + `\n\n👉 ${location.origin}/#/clasificacion`);
};
document.addEventListener('change', e => {
  const t = e.target.closest('[data-change]'); if (!t) return;
  const k = t.dataset.change;
  if (k === 'rankSeason'){ UI.rankSeason = t.value === (activeSeason()?._key) ? null : t.value; render(true); }
  if (k === 'bDate'){ UI.builder.date = t.value; }
  if (k === 'pfilter'){ UI.playerFilter = t.value; render(true); }
  if (k === 'tom'){ UI.tom = t.value; render(true); }
  if (k === 'wyear'){ UI.wyear = t.value; render(true); }
});

// ════════════════════════════════════════════════════════════════
//  JUGADORES
// ════════════════════════════════════════════════════════════════
PAGES.jugadores = () => {
  const all = players();
  const f = UI.playerFilter, filters = [['todos','Todos'],['pendiente','💳 Sin pagar'],['baja','🚫 De baja']];
  let h = `<div class="h1">Jugadores <span class="sub" style="margin-left:0">${all.length}</span>
      <div class="viewtog"><button class="${UI.pview !== 'lista' ? 'on' : ''}" data-act="pview" data-arg="cromos" title="Cromos">${ic('cards')}</button><button class="${UI.pview === 'lista' ? 'on' : ''}" data-act="pview" data-arg="lista" title="Lista">${ic('list')}</button></div></div>
    <input class="search" type="search" placeholder="Buscar jugador…" value="${esc(UI.playerQuery)}" id="p-search" autocomplete="off">
    <div class="chips">${filters.map(([k,l]) => `<button class="chip ${f===k?'on':''}" data-act="pfilter" data-arg="${k}">${l}</button>`).join('')}</div>
    <div id="p-list">${playerList()}</div>`;
  const gs = guests();
  if (gs.length) h += `<div class="h2">Invitados <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${gs.length}</span></div>` + (UI.pview !== 'lista' ? `<div class="futgrid">${gs.map(g => futCard(g)).join('')}</div>` : '')
    + gs.map(g => { const car = career(g._key);
      if (UI.pview !== 'lista') return '';
      return `<div class="prow tap" data-act="profile" data-arg="${esc(g._key)}">${ava(g,38)}<div class="pi"><div class="pn">${esc(g.name)}</div>
        <div class="ps">${car.played ? `${plural(car.played,'partido')} · ⚽ ${car.goals}` : 'Aún no ha jugado'}${g.lastPlayed ? ' · último ' + fDate(g.lastPlayed,{day:'numeric',month:'short'}) : ''}</div></div><span class="bdg mu">Invitado</span></div>`; }).join('');
  if (IS_ADMIN) h += `<button class="fab" data-act="editPlayer" aria-label="Añadir jugador">+</button>`;
  return h;
};
function playerList(){
  const q = UI.playerQuery.trim().toLowerCase(), f = UI.playerFilter;
  let list = players();
  if (UI.pview !== 'lista'){ // vista de cromos: los mejores primero
    if (q) list = list.filter(p => (p.name||'').toLowerCase().includes(q) || String(p.num||'') === q);
    if (f === 'pendiente') list = list.filter(p => p.pay !== 'pagado');
    if (f === 'baja') list = list.filter(p => p.lesionado || p.sancionado);
    if (!list.length) return `<div class="empty"><div class="i">👥</div><p>${players().length ? 'Nadie coincide con la búsqueda' : IS_ADMIN ? 'Pulsa <b>+</b> para añadir el primer jugador' : 'Aún no hay jugadores'}</p></div>`;
    return `<div class="futgrid">${list.sort((a,b) => ovr(b._key) - ovr(a._key) || (a.name||'').localeCompare(b.name||'','es')).map(p => futCard(p)).join('')}</div>`;
  }
  if (q) list = list.filter(p => (p.name||'').toLowerCase().includes(q) || String(p.num||'') === q);
  if (f === 'pendiente') list = list.filter(p => p.pay !== 'pagado');
  if (f === 'baja') list = list.filter(p => p.lesionado || p.sancionado);
  if (!list.length) return `<div class="empty"><div class="i">👥</div><p>${players().length ? 'Nadie coincide con la búsqueda' : IS_ADMIN ? 'Pulsa <b>+</b> para añadir el primer jugador' : 'Aún no hay jugadores'}</p></div>`;
  return list.map(p => { const st = stats(p._key), sk = streak(p._key);
    return `<div class="prow tap" data-act="profile" data-arg="${esc(p._key)}">${ava(p,44)}
      <div class="pi"><div class="pn">${p.num ? `<span class="num">${esc(p.num)}</span>` : ''}${esc(p.name)}${sk >= 2 ? ` <span class="tiny">🔥${sk}</span>` : ''}</div>
        <div class="ps">${POS_IC[p.pos]||''} ${esc(p.pos||'')} · ${inRoster(activeSeason(), p._key) ? `${st.pts} pts · ⚽ ${st.goals}` : '<span style="opacity:.8">fuera de la temporada</span>'}</div></div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">${p.lesionado ? '<span class="bdg warn">🤕 Lesión</span>' : p.sancionado ? '<span class="bdg no">🟥 Sanción</span>' : ''}${payBadge(p.pay)}</div></div>`; }).join('');
}
ACT.pview = v => { UI.pview = v; UI.anim = true; render(true); };
ACT.pfilter = f => { UI.playerFilter = f; render(true); };
document.addEventListener('input', e => {
  if (e.target.id === 'p-search'){ UI.playerQuery = e.target.value; $('#p-list').innerHTML = playerList(); }
});

ACT.profile = k => {
  const p = {...S.players[k], _key:k}; if (!p.name) return;
  const act = activeSeason(), st = stats(k, act), car = career(k), sk = streak(k, act);
  const b = openSheet('', `
    <div class="center" style="margin-top:-18px;perspective:900px">${futCard(p, true)}
      <div class="mu small" style="margin-top:10px">${POS_IC[p.pos]||''} ${esc(p.pos||'')}${(p.cumple || p.bday) ? ` · 🎂 ${fDate('2000-' + (p.cumple || p.bday.slice(5)),{day:'numeric',month:'long'})}` : ''}</div>
      <div style="display:flex;gap:6px;justify-content:center;margin-top:8px;flex-wrap:wrap">${p.rol === 'invitado' ? '<span class="bdg mu">👤 Invitado</span>' : payBadge(p.pay)}${p.lesionado?'<span class="bdg warn">🤕 Lesionado</span>':''}${p.sancionado?'<span class="bdg no">🟥 Sancionado</span>':''}${sk>=2?`<span class="bdg warn">🔥 ${sk} victorias seguidas</span>`:''}</div>
    </div>
    <div class="h2">${act ? esc(act.name) : 'Temporada'}</div>
    <div class="grid3">
      <div class="stat"><div class="v gold">${cnt(st.pts)}</div><div class="l">Puntos</div></div>
      <div class="stat"><div class="v">${cnt(st.played)}</div><div class="l">Jugados</div></div>
      ${p.pos === 'Portero' ? `<div class="stat"><div class="v" style="color:var(--bad)">${cnt(st.conceded)}</div><div class="l">Encajados</div></div>` : `<div class="stat"><div class="v ok">${cnt(st.goals)}</div><div class="l">Goles</div></div>`}
      <div class="stat"><div class="v">${st.wins}-${st.draws}-${st.losses}</div><div class="l">V-E-D</div></div>
      ${p.pos === 'Portero' ? `<div class="stat"><div class="v ok">${cnt(st.clean)}</div><div class="l">A cero</div></div>` : `<div class="stat"><div class="v">${cnt(st.assists)}</div><div class="l">Asist.</div></div>`}
      <div class="stat"><div class="v gold">${cnt(st.mvp)}</div><div class="l">MVP</div></div>
    </div>
    ${st.form.length ? `<div style="display:flex;align-items:center;gap:6px;margin-top:12px" class="small mu">Últimos partidos: ${st.form.slice(-5).map(r => `<span class="bdg ${r==='V'?'ok':r==='E'?'warn':'no'}">${r}</span>`).join('')}</div>` : ''}
    ${(() => { const ms = allMatches().filter(m => sideOf(m, k)); if (ms.length < 2) return '';
      const mate = pairsOf(ms).filter(x => (x.a === k || x.b === k) && x.n >= 2).sort((a,b) => b.v - a.v || pct(b.v,b.n) - pct(a.v,a.n))[0];
      const nem = rivalsOf(ms).filter(r => r.x === k && r.d >= 2 && r.d > r.v).sort((a,b) => b.d - a.d)[0];
      const fav = rivalsOf(ms).filter(r => r.x === k && r.v >= 2 && r.v > r.d).sort((a,b) => b.v - a.v)[0];
      if (!mate && !nem && !fav) return '';
      const row = (i, t, o, d) => `<div class="trow" style="padding:8px 0"><span style="font-size:20px;width:28px;text-align:center">${i}</span>${ava({...person(o),_key:o},28)}<span class="nm">${t}: <b>${esc(pName(o))}</b><div class="tiny mu" style="font-weight:500">${d}</div></span></div>`;
      const other = x => x.a === k ? x.b : x.a;
      return `<div class="h2">Compañeros y rivales</div><div class="card" style="padding:6px 14px">`
        + (mate && mate.v ? row('🤝','Mejor compañero', other(mate), `${mate.v} victorias juntos de ${mate.n}`) : '')
        + (fav ? row('😎','Su víctima favorita', fav.y, `Le ha ganado ${fav.v} de ${fav.n}`) : '')
        + (nem ? row('😈','Su bestia negra', nem.y, `Ha perdido ${nem.d} de ${nem.n} contra él`) : '') + `</div>`; })()}
    ${p.rol !== 'invitado' && periodsList(6).length > 1 ? `<div class="h2">Cuotas</div><div style="display:flex;gap:6px;flex-wrap:wrap">${periodsList(6).map(per => { const v = cuotaPaid(k, per);
      return `<span class="bdg ${v === 'pagado' ? 'ok' : v === 'parcial' ? 'warn' : 'no'}">${v === 'pagado' ? '✅' : v === 'parcial' ? '⚠️' : '❌'} ${esc(periodLabel(per))}</span>`; }).join('')}</div>` : ''}
    ${(() => { const d = debtOf(k), san = sanctionOf(k); return d || san ? `<div class="alert ${san ? 'red' : 'info'} tap" data-act="multasOf" data-arg="${esc(k)}" style="margin-top:12px">${san ? '⛔' : '💸'} <span>${san ? `Sancionado hasta el <b>${esc(fDate(san, { day:'numeric', month:'long' }))}</b>` : ''}${san && d ? ' · ' : ''}${d ? `Multas pendientes: <b>${d.toLocaleString('es-ES')} €</b>` : ''} →</span></div>` : ''; })()}
    ${relHtml(k)}
    ${histHtml(k)}
    ${car.played >= 2 ? `<div class="h2">Cualidades</div><div class="card" style="padding:10px">${radarSvg(k)}</div>` : ''}
    <div class="h2">Total histórico</div>
    <div class="card" style="display:flex;justify-content:space-around;text-align:center;padding:12px">
      <div><b style="font-family:var(--fd);font-size:24px">${car.played}</b><div class="tiny mu">PARTIDOS</div></div>
      <div><b style="font-family:var(--fd);font-size:24px">${car.wins}</b><div class="tiny mu">VICTORIAS</div></div>
      <div><b style="font-family:var(--fd);font-size:24px">${car.goals}</b><div class="tiny mu">GOLES</div></div>
      <div><b style="font-family:var(--fd);font-size:24px">${car.mvp}</b><div class="tiny mu">MVP</div></div></div>
    ${(() => { const got = achOf(k); return `<div class="h2">Logros <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${got.size} de ${ACH.length}</span></div>
      <div class="badges">${[...ACH].sort((a,b) => got.has(b.id) - got.has(a.id)).map(x => `<div class="bitem ${got.has(x.id)?'':'off'}"><div>${x.i}</div>${esc(x.n)}<small>${esc(x.d)}</small></div>`).join('')}</div>`; })()}
    ${car.played ? `<div class="row2" style="margin-top:16px"><button class="btn ghost" data-act="h2h" data-arg="${esc(k)}">⚔️ Cara a cara</button><button class="btn gold" data-act="wrapped" data-arg="${esc(k)}|${wrapYearOf(k)}">🎁 Su ${wrapYearOf(k)}</button></div>` : ''}
    ${IS_ADMIN ? `<div class="stack" style="margin-top:18px"><button class="btn primary full" data-act="editPlayer" data-arg="${esc(k)}">✏️ Editar jugador</button>
      ${act ? `<button class="btn ghost full" data-act="adjustPts" data-arg="${esc(k)}">🎯 Ponerle puntos a mano en ${esc(act.name)}</button>` : ''}
      ${p.phone && p.pay !== 'pagado' && p.rol !== 'invitado' ? `<button class="btn wa full" data-act="remind" data-arg="${esc(k)}">📲 Recordarle la cuota</button>` : ''}</div>` : ''}`);
  b.parentElement.querySelector('.sheet-t').remove(); countUp(b);
  const o = ovr(k); if (o >= 80 && o - ovrTrend(k) < 80){ try { const sk = 'p3t_oro_' + k + '_' + allMatches().slice(-1)[0]?._key;
    if (!localStorage.getItem(sk)){ localStorage.setItem(sk, '1'); $('.fut', b)?.classList.add('promo'); setTimeout(() => { confetti(); toast(`🥇 ¡${esc(p.name)} sube a cromo de ORO!`, 3500); }, 600); } } catch {} }
};
// Radar de cualidades comparado con el mejor de la peña en cada apartado
function radarSvg(k){
  const all = everyone().map(p => ({ k:p._key, c:career(p._key) })).filter(x => x.c.played > 0);
  const tot = allMatches().length || 1;
  const f = c => [c.goals / c.played, c.assists / c.played, c.wins / c.played, c.mvp / c.played, c.played / tot];
  const max = [0,0,0,0,0]; all.forEach(x => f(x.c).forEach((v,i) => { if (v > max[i]) max[i] = v; }));
  const me = f(career(k)).map((v,i) => max[i] ? Math.min(1, v / max[i]) : 0);
  const L = ['Ataque','Pase','Victorias','MVP','Constancia'], C = 150, R0 = 95, ang = i => -Math.PI/2 + i * 2*Math.PI/5;
  const pt = (i, r) => [C + Math.cos(ang(i)) * r, C + Math.sin(ang(i)) * r];
  const ring = r => L.map((_,i) => pt(i, r).join(',')).join(' ');
  const poly = me.map((v,i) => pt(i, 8 + v * (R0 - 8)).join(',')).join(' ');
  return `<svg class="radar" viewBox="0 0 300 300">
    ${[.33,.66,1].map(f2 => `<polygon points="${ring(R0*f2)}" fill="none" stroke="rgba(255,255,255,.1)"/>`).join('')}
    ${L.map((_,i) => `<line x1="${C}" y1="${C}" x2="${pt(i,R0)[0]}" y2="${pt(i,R0)[1]}" stroke="rgba(255,255,255,.08)"/>`).join('')}
    <polygon points="${poly}" fill="rgba(226,39,47,.35)" stroke="#f5c22b" stroke-width="2.5" stroke-linejoin="round"/>
    ${me.map((v,i) => `<circle cx="${pt(i, 8 + v*(R0-8))[0]}" cy="${pt(i, 8 + v*(R0-8))[1]}" r="4" fill="#f5c22b"/>`).join('')}
    ${L.map((l,i) => { const [x,y] = pt(i, R0 + 26); return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-family="Inter" font-size="12" font-weight="800" fill="#e6d9dc">${l}</text><text x="${x}" y="${y+14}" text-anchor="middle" font-family="Inter" font-size="10" font-weight="700" fill="#f5c22b">${Math.round(me[i]*100)}</text>`; }).join('')}
  </svg>`;
}
ACT.adjustPts = needAdmin(k => {
  const act = activeSeason(), p = S.players[k]; if (!act || !p) return;
  const ini = act.initial?.[k] || {}, fromMatches = stats(k, act).pts - (+ini.pts || 0) - (+p.bonusPoints || 0);
  const f = [['pts','Puntos'],['played','Jugados'],['wins','Victorias'],['draws','Empates'],['goals','Goles']];
  const b = openSheet(`🎯 Puntos de ${esc(p.name)}`, `
    <p class="mu small" style="margin-bottom:12px">Lo que llevaba en <b>${esc(act.name)}</b> antes de apuntar sus partidos en la app. Los partidos guardados se suman aparte${fromMatches ? ` (ahora mismo le dan <b>${fromMatches}</b> pts)` : ''}.</p>
    <div class="grid3" style="grid-template-columns:repeat(5,1fr);gap:6px">${f.map(([x,l]) => `<div class="center"><input class="ini-in" style="width:100%" type="number" inputmode="numeric" data-f="${x}" value="${ini[x] || ''}" placeholder="0"><div class="tiny mu" style="margin-top:4px">${l}</div></div>`).join('')}</div>
    <div class="alert info" style="margin-top:14px" id="aj-tot"></div>
    <button class="btn primary full" id="aj-save">💾 Guardar</button>`);
  const tot = () => { $('#aj-tot', b).innerHTML = `🏆 <span>Total en la clasificación: <b>${(parseInt($('[data-f=pts]', b).value) || 0) + fromMatches + (+p.bonusPoints || 0)} pts</b></span>`; };
  b.addEventListener('input', tot); tot(); setTimeout(() => $('[data-f=pts]', b).select(), 300);
  $('#aj-save', b).onclick = async () => {
    const o = {}; $$('[data-f]', b).forEach(i => { const v = parseInt(i.value) || 0; if (v) o[i.dataset.f] = v; });
    const upd = { [`seasons/${act._key}/initial/${k}`]: Object.keys(o).length ? o : null };
    if (act.roster && !act.roster[k] && !isGuest(k)) upd[`seasons/${act._key}/roster/${k}`] = true;
    await dbUpdate(upd); closeAllSheets(); toast(`✅ Puntos de ${esc(p.name)} guardados`);
  };
});
ACT.remind = k => { const p = S.players[k], c = cfg();
  wa(`Hola ${p.name} 👋 Te recordamos que tienes pendiente la cuota de la ${c.name}: *${c.cuota} €*. ¡Gracias! ⚽`, p.phone); };

ACT.editPlayer = needAdmin(k => {
  const p = k ? (S.players[k] || {}) : {}; let photo = p.photo || null; const wasGuest = p.rol === 'invitado';
  const b = openSheet(k ? '✏️ Editar jugador' : '➕ Nuevo jugador', `
    <div class="photo" id="pe-photo">${photo ? `<img src="${esc(photo)}" alt="">` : '📸<small>Foto</small>'}</div>
    <div class="center" style="margin:-6px 0 12px"><button type="button" class="btn ghost sm" id="pe-photo-del" style="${photo ? '' : 'display:none'}">🗑️ Quitar foto</button></div>
    <div class="fg"><label class="fl">Tipo</label><div class="seg" id="pe-rol">
      <button type="button" data-v="jugador" class="${!wasGuest?'on':''}">⚽ De la peña</button>
      <button type="button" data-v="invitado" class="${wasGuest?'on':''}">👤 Invitado</button></div>
      <div class="tiny mu" style="margin-top:6px" id="pe-rol-h"></div></div>
    <div class="grid2" style="grid-template-columns:2fr 1fr"><div class="fg"><label class="fl">Nombre</label><input class="inp" id="pe-name" value="${esc(p.name||'')}" placeholder="Nombre" autocomplete="off"></div>
      <div class="fg"><label class="fl">Dorsal</label><input class="inp" id="pe-num" type="number" inputmode="numeric" value="${esc(p.num||'')}" placeholder="7"></div></div>
    <div class="fg"><label class="fl">Nivel <span style="text-transform:none;letter-spacing:0;font-weight:600">· para hacer equipos igualados</span></label><div class="seg" id="pe-niv">
      ${[1,2,3,4,5].map(n => `<button type="button" data-v="${n}" class="${+p.nivel===n?'on':''}"><span class="gold">${'★'.repeat(n)}</span></button>`).join('')}</div>
      <div class="tiny mu" style="margin-top:5px">1 = flojo · 3 = normal · 5 = crack. Solo lo ve el admin.</div></div>
    <div class="fg"><label class="fl">Posición</label><div class="seg" id="pe-pos">${POS.map(x => `<button type="button" data-v="${x}" class="${(p.pos||'Centrocampista')===x?'on':''}">${POS_IC[x]}<br><span class="tiny">${x.slice(0,3).toUpperCase()}</span></button>`).join('')}</div></div>
    <div class="grid2"><div class="fg"><label class="fl">📱 Móvil</label><input class="inp" id="pe-phone" type="tel" value="${esc(p.phone||'')}" placeholder="612345678"></div>
      <div class="fg"><label class="fl">🎂 Cumpleaños</label><input class="inp" id="pe-bday" type="date" value="${esc(p.bday||'')}"></div></div>
    <div class="fg" id="pe-pay-g"><label class="fl">Cuota</label><div class="seg" id="pe-pay">
      <button type="button" data-v="pagado" class="okk ${p.pay==='pagado'?'on':''}">✅ Pagado</button>
      <button type="button" data-v="parcial" class="${p.pay==='parcial'?'on':''}">⚠️ Parcial</button>
      <button type="button" data-v="pendiente" class="badd ${!p.pay||p.pay==='pendiente'?'on':''}">❌ Pendiente</button></div></div>
    <label class="sw"><div><b class="small">🤕 Lesionado</b><div class="tiny mu">No sale al hacer equipos</div></div><input type="checkbox" id="pe-les" ${p.lesionado?'checked':''}><span class="tg"></span></label>
    <label class="sw"><div><b class="small">🟥 Sancionado</b><div class="tiny mu">No sale al hacer equipos</div></div><input type="checkbox" id="pe-san" ${p.sancionado?'checked':''}><span class="tg"></span></label>
    ${activeSeason()?.roster ? `<label class="sw" id="pe-ros-g"><div><b class="small">🏁 Juega ${esc(activeSeason().name)}</b><div class="tiny mu">Sale en la clasificación de esta temporada</div></div><input type="checkbox" id="pe-ros" ${!k || wasGuest || inRoster(activeSeason(), k) ? 'checked' : ''}><span class="tg"></span></label>` : ''}
    <div class="sheet-foot"><div style="display:flex;gap:8px">${k ? `<button class="btn danger" id="pe-del">🗑️</button>` : ''}<button class="btn primary" style="flex:1" id="pe-save">💾 Guardar</button></div></div>`);
  $$('.seg', b).forEach(sg => sg.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; $$('button', sg).forEach(x => x.classList.toggle('on', x === t)); }));
  const rolUI = () => { const g = $('#pe-rol .on', b)?.dataset.v === 'invitado';
    $('#pe-pay-g', b).style.display = g ? 'none' : ''; if ($('#pe-ros-g', b)) $('#pe-ros-g', b).style.display = g ? 'none' : '';
    $('#pe-rol-h', b).textContent = g ? 'Sale en la clasificación marcado como invitado, pero no paga cuota.' : 'Sale en la clasificación y en las cuotas.'; };
  $('#pe-rol', b).addEventListener('click', () => setTimeout(rolUI)); rolUI();
  $('#pe-photo', b).onclick = async () => { const ph = await pickPhoto(); if (ph){ photo = ph; $('#pe-photo', b).innerHTML = `<img src="${ph}" alt="">`; $('#pe-photo-del', b).style.display = ''; } };
  $('#pe-photo-del', b).onclick = () => { photo = null; $('#pe-photo', b).innerHTML = '📸<small>Foto</small>'; $('#pe-photo-del', b).style.display = 'none'; toast('Foto quitada. Pulsa Guardar para confirmar'); };
  if (!k) setTimeout(() => $('#pe-name', b).focus(), 300);
  $('#pe-save', b).onclick = async () => {
    const name = $('#pe-name', b).value.trim().replace(/\s+/g, ' ');
    if (!name){ toast('⚠️ Escribe el nombre'); return; }
    if (everyone().some(x => x._key !== k && (x.name||'').toLowerCase() === name.toLowerCase())){ toast('⚠️ Ya hay un jugador con ese nombre'); return; }
    const guest = $('#pe-rol .on', b)?.dataset.v === 'invitado';
    const data = { name, num: parseInt($('#pe-num', b).value) || null, pos: $('#pe-pos .on', b)?.dataset.v || 'Centrocampista',
      phone: $('#pe-phone', b).value.trim() || null, bday: $('#pe-bday', b).value || null, pay: $('#pe-pay .on', b)?.dataset.v || 'pendiente',
      lesionado: $('#pe-les', b).checked, sancionado: $('#pe-san', b).checked, photo: photo || null, rol: guest ? 'invitado' : null,
      nivel: parseInt($('#pe-niv .on', b)?.dataset.v) || null };
    let key = k; const priv = { nivel: data.nivel, phone: data.phone, bday: data.bday }; PRIV_FIELDS.forEach(f => delete data[f]); data.cumple = priv.bday ? priv.bday.slice(5) : null;
    if (k) await update(ref(db, 'players/' + k), data); else { const r = push(ref(db, 'players'), { ...data, createdAt: Date.now() }); key = r.key; await r; }
    await set(ref(db, 'private/players/' + key), priv);
    const act = activeSeason(), ros = $('#pe-ros', b);
    if (act?.roster && ros && !guest && ros.checked !== !!act.roster[key]) await set(ref(db, `seasons/${act._key}/roster/${key}`), ros.checked || null);
    closeAllSheets(); toast(wasGuest && !guest ? `✅ ${esc(name)} ya es de la peña` : k ? '✅ Jugador actualizado' : `✅ ${esc(name)} añadido${guest ? ' como invitado' : ''}`);
  };
  if (k) $('#pe-del', b).onclick = () => {
    const used = allMatches().some(m => sideOf(m, k));
    confirmBox(`¿Borrar a <b>${esc(p.name)}</b>?${used ? '<br><span class="small mu">Ha jugado partidos: seguirán contando en el marcador, pero su nombre aparecerá como “—”. Si solo se ha ido, mejor márcalo de baja.</span>' : ''}`, 'Borrar', async () => {
      await remove(ref(db, 'players/' + k)); closeAllSheets(); toast('🗑️ Jugador borrado'); });
  };
});

// ════════════════════════════════════════════════════════════════
//  MÁS
// ════════════════════════════════════════════════════════════════
PAGES.mas = () => `<div class="h1">Más</div><div class="menu">
  <a href="#/temporadas"><span>${ic('flag')}</span><b>Temporadas</b><small>Palmarés y temporada actual</small></a>
  <a href="#/caja"><span>${ic('wallet')}</span><b>Caja</b><small>Cuotas, gastos y saldo</small></a>
  <a href="#/estadisticas"><span>${ic('chart')}</span><b>Estadísticas</b><small>Parejas, rivales y récords</small></a>
  <a href="#/muro"><span>${ic('medal')}</span><b>Gloria y Vergüenza</b><small>Lo mejor y lo peor</small></a>
  <a href="#/fama"><span>${ic('trophy')}</span><b>Salón de la Fama</b><small>Récords de siempre</small></a>
  <a href="#/resumen"><span>${ic('star')}</span><b>Resumen del año</b><small>El año de cada uno</small></a>
  <a href="#/patrocinadores"><span>🤝</span><b>Patrocinadores</b><small>Los que nos apoyan</small></a>
  <a href="#/calendario"><span>${ic('cal')}</span><b>Calendario</b><small>Eventos y quedadas</small></a>
  <a href="#/noticias"><span>${ic('mega')}</span><b>Noticias</b><small>Avisos de la peña</small></a>
  <a href="#/normas"><span>${ic('rules')}</span><b>Normas</b><small>Cómo funciona la peña</small></a>
  <a href="#/ajustes"><span>${ic('gear')}</span><b>Ajustes</b><small>${IS_ADMIN ? 'Configuración y copias' : 'Acceso administrador'}</small></a></div>
  <div class="foot">Peña Tercer Tiempo · ${VERSION}<br>Para instalarla: menú del navegador → <b>Añadir a pantalla de inicio</b></div>`;

// ── Estadísticas curiosas
function sideRes(m, side){ return m.winner === 'draw' ? 'E' : m.winner === side ? 'V' : 'D'; }
// Parejas: cómo les va cuando juegan en el mismo equipo
function pairsOf(ms){
  const map = new Map();
  for (const m of ms) for (const side of ['A','B']){
    const ps = (side === 'A' ? m.teamA?.players : m.teamB?.players) || [], r = sideRes(m, side);
    for (let i = 0; i < ps.length; i++) for (let j = i+1; j < ps.length; j++){
      const [a, b] = [ps[i], ps[j]].sort(), key = a + '|' + b, o = map.get(key) || { a, b, n:0, v:0, e:0, d:0 };
      o.n++; o[r === 'V' ? 'v' : r === 'E' ? 'e' : 'd']++; map.set(key, o);
    }
  }
  return [...map.values()];
}
// Rivales: cuántas veces pierde X cuando juega contra Y
function rivalsOf(ms){
  const map = new Map();
  for (const m of ms){
    const A = m.teamA?.players || [], B = m.teamB?.players || [];
    for (const a of A) for (const b of B) for (const [x, y, side] of [[a, b, 'A'], [b, a, 'B']]){
      const key = x + '>' + y, o = map.get(key) || { x, y, n:0, v:0, e:0, d:0 };
      const r = sideRes(m, side); o.n++; o[r === 'V' ? 'v' : r === 'E' ? 'e' : 'd']++; map.set(key, o);
    }
  }
  return [...map.values()];
}
const pct = (a, n) => n ? Math.round(a / n * 100) : 0;
function statsScope(){
  if (UI.statsScope === 'all') return { label:'Histórico', ms: allMatches() };
  const s = activeSeason(); return { label: s ? s.name : 'Sin temporada', ms: matchesOf(s) };
}
PAGES.estadisticas = () => {
  const { label, ms } = statsScope();
  let h = `<div class="h1">Estadísticas</div>
    <div class="tabs">${[['season', activeSeason() ? '🏁 ' + esc(activeSeason().name) : '🏁 Temporada'], ['all','📚 Histórico']].map(([k,l]) => `<button class="${(UI.statsScope||'season')===k?'on':''}" data-act="stScope" data-arg="${k}">${l}</button>`).join('')}</div>`;
  if (ms.length < 2) return h + `<div class="empty"><div class="i">📈</div><p>Hacen falta al menos 2 partidos en ${esc(label)} para sacar estadísticas.</p></div>`;
  const c = cfg(), minN = ms.length >= 8 ? 3 : 2;
  h += `<div class="row2" style="margin-bottom:4px"><button class="btn ghost sm" data-act="go" data-arg="fama">🏛️ Salón de la Fama</button><button class="btn ghost sm" data-act="go" data-arg="resumen">🎁 Resumen del año</button></div>` + tomHtml();
  // Petos
  const aW = ms.filter(m => m.winner === 'A').length, bW = ms.filter(m => m.winner === 'B').length, dr = ms.length - aW - bW;
  const goals = ms.reduce((t,m) => t + (+m.scoreA||0) + (+m.scoreB||0), 0);
  h += `<div class="h2">${esc(c.teamA.name)} vs ${esc(c.teamB.name)}</div>
    <div class="card"><div style="display:flex;align-items:center;text-align:center">
      <div style="flex:1"><div style="font-family:var(--fd);font-size:44px;color:${esc(c.teamA.color)}">${aW}</div><div class="tiny mu">VICTORIAS</div></div>
      <div style="flex:1"><div style="font-family:var(--fd);font-size:34px" class="mu">${dr}</div><div class="tiny mu">EMPATES</div></div>
      <div style="flex:1"><div style="font-family:var(--fd);font-size:44px;color:${esc(c.teamB.color)}">${bW}</div><div class="tiny mu">VICTORIAS</div></div></div>
      <div class="balance"><div class="bar"><div style="width:${pct(aW,ms.length)}%;background:${esc(c.teamA.color)}"></div><div style="width:${pct(dr,ms.length)}%;background:var(--s3)"></div><div style="flex:1;background:${esc(c.teamB.color)}"></div></div></div>
      <div class="small mu center">${plural(ms.length,'partido')} · ${goals} goles · <b style="color:var(--tx)">${(goals/ms.length).toFixed(1)}</b> por partido</div></div>`;
  { const rl = players().map(p => ({ p, r: reliability(p._key) })).filter(x => x.r && x.r.total >= 3).sort((a, b) => b.r.nota - a.r.nota || b.r.att - a.r.att);
    if (rl.length >= 3){ const row = ({ p, r }, i, bad) => `<div class="rk" data-act="profile" data-arg="${esc(p._key)}"><span class="p" style="${!bad && i < 3 ? 'color:var(--gold)' : ''}">${bad ? '⚠️' : i + 1}</span>${ava(p, 32)}
        <div style="flex:1;min-width:0"><b>${esc(p.name)}</b><div class="tiny mu">Viene al ${r.att}%${r.noVino ? ` · ${plural(r.noVino, 'falta sin avisar', 'faltas sin avisar')}` : ''}${r.tarde ? ` · ${plural(r.tarde, 'tarde', 'tardes')}` : ''}</div></div><div class="v" style="color:${relColor(r.nota)}">${r.nota.toFixed(1)}</div></div>`;
      const worst = rl.filter(x => x.r.nota < 7).slice(-3).reverse();
      h += `<div class="h2">📅 Fiabilidad</div><p class="tiny mu" style="margin:-4px 0 8px">Nota sobre 10: cuánto viene y cuánto cumple las normas (faltas, bajas el jueves, llegar tarde…).</p>`
        + rl.slice(0, 5).map((x, i) => row(x, i)).join('') + (worst.length ? `<div class="tiny mu" style="margin:10px 0 6px;font-weight:700">Los que más fallan</div>` + worst.map(x => row(x, 0, true)).join('') : ''); } }
  const pm = ms.filter(m => m.pred != null && Math.abs(m.pred - .5) >= .03 && m.winner !== 'draw');
  if (pm.length >= 2){ const ok = pm.filter(m => predVerdict(m).ok).length;
    h += `<div class="h2">🔮 El pronóstico</div><div class="card" style="display:flex;align-items:center;gap:14px"><div style="font-family:var(--fd);font-size:44px;color:var(--gold);line-height:1">${pct(ok, pm.length)}%</div>
      <div class="small">Ha acertado <b>${ok} de ${pm.length}</b> partidos<div class="tiny mu">${ok / pm.length >= .6 ? 'La app sabe de fútbol 🤓' : ok / pm.length >= .45 ? 'Ni tan mal…' : 'Aquí manda el corazón, no la estadística 😅'}</div></div></div>`; }
  // Récords
  const big = [...ms].sort((a,b) => Math.abs(b.scoreA-b.scoreB) - Math.abs(a.scoreA-a.scoreB))[0];
  const most = [...ms].sort((a,b) => (b.scoreA+b.scoreB) - (a.scoreA+a.scoreB))[0];
  const hat = []; ms.forEach(m => Object.entries(m.goalScorers||{}).forEach(([k,n]) => { if (n >= 3) hat.push({ k, n, m }); }));
  const bestGame = []; ms.forEach(m => Object.entries(m.goalScorers||{}).forEach(([k,n]) => bestGame.push({ k, n:+n, m }))); bestGame.sort((a,b) => b.n - a.n);
  const rec = (i, t, v, d, k) => `<div class="wall g" ${k ? `data-act="matchDetail" data-arg="${esc(k)}" style="cursor:pointer"` : ''}><div class="e">${i}</div><div style="flex:1;min-width:0"><div class="t">${t}</div><div class="n">${v}</div><div class="d">${d}</div></div></div>`;
  h += `<div class="h2">Récords</div>`
    + (big && big.scoreA !== big.scoreB ? rec('💥','Mayor goleada', `${esc(teamInfo(big,'A').name)} ${big.scoreA} – ${big.scoreB} ${esc(teamInfo(big,'B').name)}`, fDay(big.date), big._key) : '')
    + (most ? rec('🎆','Partido con más goles', `${most.scoreA + most.scoreB} goles`, `${most.scoreA} – ${most.scoreB} · ${fDay(most.date)}`, most._key) : '')
    + (bestGame[0]?.n > 1 ? rec('🎯','Más goles en un partido', `${esc(pName(bestGame[0].k))} · ${bestGame[0].n} goles`, fDay(bestGame[0].m.date), bestGame[0].m._key) : '')
    + (hat.length ? rec('🎩','Hat-tricks', plural(hat.length,'hat-trick'), hat.slice(0,6).map(x => esc(pName(x.k)) + (x.n > 3 ? ` (${x.n})` : '')).join(' · ')) : '');
  // Parejas
  const pairs = pairsOf(ms).filter(p => p.n >= minN);
  const top = [...pairs].sort((a,b) => pct(b.v,b.n) - pct(a.v,a.n) || b.n - a.n).slice(0,5);
  const worst = [...pairs].sort((a,b) => pct(b.d,b.n) - pct(a.d,a.n) || b.n - a.n).filter(p => p.d > p.v).slice(0,3);
  const pairRow = (p, good) => `<div class="prow"><div style="display:flex">${ava({...person(p.a),_key:p.a},34)}<div style="margin-left:-10px">${ava({...person(p.b),_key:p.b},34)}</div></div>
    <div class="pi"><div class="pn">${esc(pName(p.a))} + ${esc(pName(p.b))}</div><div class="ps">${p.v}V ${p.e}E ${p.d}D en ${plural(p.n,'partido')} juntos</div></div>
    <div class="center"><div style="font-family:var(--fd);font-size:26px;color:${good ? 'var(--ok)' : 'var(--bad)'}">${pct(good ? p.v : p.d, p.n)}%</div><div class="tiny mu">${good ? 'GANAN' : 'PIERDEN'}</div></div></div>`;
  h += `<div class="h2">🤝 Duplas mágicas</div><p class="tiny mu" style="margin:-4px 0 8px">Quién gana más cuando juegan en el mismo equipo (mínimo ${minN} partidos juntos).</p>`
    + (top.length ? top.map(p => pairRow(p, true)).join('') : '<div class="mu small">Aún no hay parejas que hayan coincidido bastante.</div>');
  if (worst.length) h += `<div class="h2">💔 Parejas gafadas</div>` + worst.map(p => pairRow(p, false)).join('');
  // Conexiones de gol (pase de uno y gol del otro, apuntado en directo)
  const conn = {}; ms.forEach(m => Object.values(m.events || {}).forEach(e => { if (e.k && e.a){ const kk = e.a + '|' + e.k; conn[kk] = (conn[kk] || 0) + 1; } }));
  const cx = Object.entries(conn).filter(([, n]) => n >= 2).sort((a,b) => b[1] - a[1]).slice(0, 5);
  if (cx.length) h += `<div class="h2">🎯 Conexiones de gol</div><p class="tiny mu" style="margin:-4px 0 8px">Quién le da más goles a quién (de los partidos en directo).</p>`
    + cx.map(([kk, n]) => { const [a, g] = kk.split('|'); return `<div class="prow">${ava({...person(a),_key:a},34)}<div class="pi"><div class="pn">${esc(pName(a))} <span class="mu">→</span> ${esc(pName(g))}</div><div class="ps">${esc(pName(a))} pasa, ${esc(pName(g))} marca</div></div>
      <div class="center"><div style="font-family:var(--fd);font-size:26px;color:var(--gold)">${n}</div><div class="tiny mu">GOLES</div></div></div>`; }).join('');
  // Bestias negras
  const riv = rivalsOf(ms).filter(r => r.d >= 2 && r.d > r.v).sort((a,b) => b.d - a.d || pct(b.d,b.n) - pct(a.d,a.n)).slice(0,6);
  h += `<div class="h2">😈 Bestias negras</div><p class="tiny mu" style="margin:-4px 0 8px">Jugadores que casi siempre pierden contra el mismo rival.</p>`
    + (riv.length ? riv.map(r => `<div class="prow">${ava({...person(r.x),_key:r.x},34)}<div class="pi"><div class="pn">${esc(pName(r.x))} <span class="mu" style="font-weight:600">contra</span> ${esc(pName(r.y))}</div>
        <div class="ps">Ha perdido ${r.d} de ${r.n} · ganado ${r.v}</div></div>${ava({...person(r.y),_key:r.y},34)}</div>`).join('')
      : '<div class="mu small">Nadie tiene todavía una bestia negra clara.</div>');
  // Racha más larga
  const streaks = players().map(p => { let best = 0, cur = 0;
    for (const m of ms){ const sd = sideOf(m, p._key); if (!sd) continue; if (sideRes(m, sd) === 'V'){ cur++; best = Math.max(best, cur); } else cur = 0; }
    return { p, best }; }).filter(x => x.best >= 2).sort((a,b) => b.best - a.best).slice(0,3);
  if (streaks.length) h += `<div class="h2">🔥 Rachas más largas</div>` + streaks.map(({p,best}) => `<div class="rk" data-act="profile" data-arg="${esc(p._key)}">${ava(p,34)}<div style="flex:1"><b>${esc(p.name)}</b><div class="tiny mu">victorias seguidas</div></div><div class="v">${best}</div></div>`).join('');
  return h;
};
ACT.stScope = k => { UI.statsScope = k; render(true); };

// ── Normas de la peña (texto que edita el admin; {dia}, {hora}, {cuota} se rellenan solos)
const NORMAS_DEFAULT = `## 🏛️ La directiva
- La directiva tiene pleno dominio para actuar.
- Ante la falta de actividad de cualquier miembro se podrá rescindir su contrato.

## 💰 Cuota
- La cuota es de 140 €, dividida en dos pagos: septiembre y enero.

## 📋 La lista
- La lista se pone el lunes en el grupo. Fecha máxima para apuntarse: el miércoles por la mañana.
- Es obligatorio apuntarse en la lista, ya sea en altas o en bajas. Si no: multa de 5 € y no se puede asistir la semana siguiente.
- Quitarse de la lista el jueves: multa de 5 €.
- No asistir estando apuntado: multa de 20 € y dos semanas de sanción.

## ⏰ Puntualidad
- A las 20:55 h hay que estar cambiado y en el campo.
- Llegar tarde: multa de 5 €. Se abona antes de poner la siguiente lista; si no se abona, no podrá apuntarse.

## 👕 Equipación
- No traer las camisetas de la peña: multa de 3 €.`;
function normasHtml(txt){
  const c = cfg(), fill = t => t.replace(/\{dia\}/g, DAYS[c.day]).replace(/\{hora\}/g, c.time).replace(/\{cuota\}/g, String(c.cuota).replace('.', ','))
    .replace(/\{equipoA\}/g, c.teamA.name).replace(/\{equipoB\}/g, c.teamB.name);
  let h = '', list = false;
  const close = () => { if (list){ h += '</ul>'; list = false; } };
  fill(txt).split('\n').forEach(raw => { const l = raw.trim();
    if (!l){ close(); return; }
    if (l.startsWith('## ')){ close(); h += `</div><div class="card"><h3 style="font-family:var(--fd);font-size:24px;letter-spacing:.6px;font-weight:400;margin-bottom:8px">${esc(l.slice(3))}</h3>`; return; }
    if (l.startsWith('- ')){ if (!list){ h += '<ul style="padding-left:18px;margin:0">'; list = true; } h += `<li style="margin:6px 0;line-height:1.55;font-size:14px;color:#e6d9dc">${esc(l.slice(2))}</li>`; return; }
    close(); h += `<p style="margin:6px 0;line-height:1.55;font-size:14px;color:#e6d9dc">${esc(l)}</p>`; });
  close();
  return ('<div>' + h + '</div>').replace(/^<div><\/div>/, '');
}
PAGES.normas = () => {
  const txt = S.config.normas || NORMAS_DEFAULT;
  return `<div class="h1">Normas de la peña</div>
    <p class="mu small" style="margin:-6px 0 14px">${esc(cfg().name)} · actualizadas ${S.config.normasFecha ? fDate(S.config.normasFecha) : 'hoy'}</p>
    ${normasHtml(txt)}
    <button class="btn wa full" style="margin-top:4px" data-act="shareNormas">📲 Mandar las normas al grupo</button>
    ${IS_ADMIN ? `<button class="btn ghost full" style="margin-top:8px" data-act="editNormas">✏️ Editar normas</button>` : ''}`;
};
ACT.shareNormas = () => { const c = cfg(); wa(`📜 *Normas de la ${c.name}*\n\nLas tenéis aquí, ¡léelas! 👇\n${location.origin}/#/normas`); };
ACT.editNormas = needAdmin(() => {
  const b = openSheet('✏️ Editar normas', `<p class="mu small" style="margin-bottom:10px">Cada título empieza por <b>##</b> y cada norma por <b>-</b>. Puedes usar {dia}, {hora}, {cuota}, {equipoA} y {equipoB} y se rellenan solos con los ajustes.</p>
    <textarea class="inp" id="nm-t" style="min-height:50vh;font-size:14px;font-family:ui-monospace,Menlo,monospace">${esc(S.config.normas || NORMAS_DEFAULT)}</textarea>
    <div class="row2" style="margin-top:10px"><button class="btn ghost" id="nm-reset">↺ Las originales</button><button class="btn primary" id="nm-save">💾 Guardar</button></div>`);
  $('#nm-reset', b).onclick = () => { $('#nm-t', b).value = NORMAS_DEFAULT; toast('Puestas las normas originales. Pulsa Guardar para confirmar'); };
  $('#nm-save', b).onclick = async () => { await update(ref(db, 'config'), { normas: $('#nm-t', b).value.trim() || null, normasFecha: today() }); closeSheet(); toast('✅ Normas guardadas'); };
});

// ── Temporadas
PAGES.temporadas = () => {
  const act = activeSeason(); let h = `<div class="h1">Temporadas</div>`;
  if (act){
    const t = table(act), ms = matchesOf(act);
    h += `<div class="card goldish"><div style="display:flex;justify-content:space-between;align-items:center"><span class="bdg ok">● En curso</span><span class="tiny mu">Desde ${fDate(act.startDate)}</span></div>
      <div style="font-family:var(--fd);font-size:32px;margin:8px 0 2px">${esc(act.name)}</div>
      <div class="mu small" style="margin-bottom:12px">${plural(ms.length,'jornada')} · ${plural(rosterSize(act),'jugador','jugadores')}${act.initial && Object.keys(act.initial).length ? ' · con puntos iniciales' : ''}</div>
      ${t.length ? miniTable(t.slice(0,5)) : '<div class="alert info">Aún no hay partidos. ¡Al próximo partido arranca!</div>'}
      <button class="btn ghost full" style="margin-top:10px" data-act="go" data-arg="clasificacion">📊 Clasificación completa</button>
      ${IS_ADMIN ? `<div class="row2" style="margin-top:8px"><button class="btn ghost" data-act="seasonRoster">👥 Jugadores</button><button class="btn ghost" data-act="seasonEdit">✏️ Puntos iniciales</button></div>
        <button class="btn gold full" style="margin-top:8px" data-act="seasonClose">🏁 Cerrar temporada</button>` : ''}
      ${ms.length >= 2 ? `<button class="btn ghost full" style="margin-top:8px" data-act="gala" data-arg="${esc(act._key)}">🏅 Premios (de momento)</button>` : ''}</div>`;
  } else {
    const legacy = matchesOf(null).length;
    h += IS_ADMIN ? `<div class="card center" style="padding:24px 16px"><div style="font-size:40px">🏁</div><div style="font-family:var(--fd);font-size:25px;margin:6px 0">No hay temporada en curso</div>
      <p class="mu small" style="margin-bottom:14px">Créala para llevar la clasificación por jornadas${legacy ? `.<br>Hay ${plural(legacy,'partido guardado','partidos guardados')} sin temporada` : ''}.</p>
      <button class="btn primary full" data-act="seasonNew">➕ Empezar temporada</button></div>`
      : `<div class="empty"><div class="i">🏁</div><p>No hay temporada en curso</p></div>`;
  }
  const closed = seasonsArr().filter(s => s.endDate).sort((a,b) => (b.endDate||'').localeCompare(a.endDate||''));
  if (closed.length) h += `<div class="h2">Palmarés</div>` + closed.map(s => `<div class="card accent">
    <div style="font-family:var(--fd);font-size:23px">🏆 ${esc(s.name)}</div>
    <div class="tiny mu" style="margin-bottom:10px">${fDate(s.startDate)} → ${fDate(s.endDate)} · ${plural(s.totalMatches||0,'jornada')}</div>
    ${s.champion ? `<div class="alert info" style="margin-bottom:8px">🥇 <span><b style="font-size:15px">${esc(s.champion)}</b><br><span class="tiny">Campeón</span></span></div>` : ''}
    <div class="small mu" style="display:flex;gap:14px;flex-wrap:wrap">${s.topScorer ? `<span>⚽ Pichichi: <b class="ok">${esc(s.topScorer)}</b></span>` : ''}${s.topMvp ? `<span>⭐ Más MVP: <b class="gold">${esc(s.topMvp)}</b></span>` : ''}</div>
    ${s.table?.length ? `<details class="dt2"><summary>Clasificación final</summary>${miniTable(s.table.map(r => ({...r, _key:r.key, photo:S.players[r.key]?.photo})))}</details>` : ''}
    <div class="row2" style="margin-top:10px"><button class="btn gold sm" data-act="gala" data-arg="${esc(s._key)}">🏅 Gala de premios</button><button class="btn ghost sm" data-act="seasonImg" data-arg="${esc(s._key)}">🖼️ Resumen</button></div>
    ${IS_ADMIN ? `<button class="btn danger full sm" style="margin-top:8px" data-act="seasonDel" data-arg="${esc(s._key)}">🗑️ Borrar temporada</button>` : ''}</div>`).join('');
  return h;
};
function miniTable(rows){
  return `<table class="lt"><thead><tr><th>#</th><th class="nm">Jugador</th><th>PJ</th><th>V</th><th>G</th><th>Pts</th></tr></thead><tbody>${rows.map((p,i) =>
    `<tr class="z${i+1}" ${S.players[p._key] ? `data-act="profile" data-arg="${esc(p._key)}"` : ''}><td class="pos">${i+1}</td><td class="nm"><div class="nmw">${ava(p,24)}<div class="nmt">${esc(p.name)}</div>${inv(p._key)}</div></td>
     <td>${p.played||0}</td><td>${p.wins||0}</td><td>${p.goals||0}</td><td class="pts">${p.pts||0}</td></tr>`).join('')}</tbody></table>`;
}
function defaultSeasonName(){ const d = new Date(), y = d.getFullYear(); return d.getMonth() >= 7 ? `Temporada ${y}-${String(y+1).slice(2)}` : `Temporada ${y-1}-${String(y).slice(2)}`; }
function initialTable(ini, keys){
  const ps = players().filter(p => !keys || keys.has(p._key)).sort((a,b) => (ini[b._key]?.pts||0) - (ini[a._key]?.pts||0) || a.name.localeCompare(b.name,'es'));
  const inp = (k,f) => `<input class="ini-in" type="number" inputmode="numeric" data-k="${esc(k)}" data-f="${f}" value="${ini[k]?.[f] || ''}" placeholder="0">`;
  return ps.length ? `<div class="ini-t"><table class="lt"><thead><tr><th class="nm" style="padding-left:8px">Jugador</th><th>Pts</th><th>PJ</th><th>V</th><th>E</th><th>G</th></tr></thead><tbody>
    ${ps.map(p => `<tr style="cursor:default"><td class="nm" style="padding-left:8px"><div class="nmw">${ava(p,22)}<div class="nmt" style="max-width:80px">${esc(p.name)}</div></div></td>
      <td>${inp(p._key,'pts')}</td><td>${inp(p._key,'played')}</td><td>${inp(p._key,'wins')}</td><td>${inp(p._key,'draws')}</td><td>${inp(p._key,'goals')}</td></tr>`).join('')}</tbody></table></div>`
    : '<div class="alert info">Añade jugadores primero</div>';
}
async function quickAddPlayer(name){
  name = (name || '').trim().replace(/\s+/g, ' '); if (!name) return null;
  if (everyone().some(x => (x.name||'').toLowerCase() === name.toLowerCase())){ toast('⚠️ Ya hay un jugador con ese nombre'); return null; }
  const r = push(ref(db, 'players'), { name, pos:'Centrocampista', pay:'pendiente', createdAt: Date.now() }); await r; return r.key;
}
function rosterPicker(root, sel, onChange){
  const draw = () => {
    root.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b class="small" data-r="count">${sel.size} de ${players().length} jugadores</b>
        <button type="button" class="btn ghost sm" data-r="all">Todos / ninguno</button></div>
      <div style="max-height:36vh;overflow:auto;margin:0 -2px;padding:0 2px">${players().map(p => { const on = sel.has(p._key);
        return `<div class="selp ${on?'on':''}" data-r="t" data-k="${esc(p._key)}"><div class="ck">${on?'✓':''}</div>${ava(p,30)}
          <div style="flex:1;min-width:0"><b style="font-size:14px">${esc(p.name)}</b><div class="tiny mu">${POS_IC[p.pos]||''} ${esc(p.pos||'')}${p.lesionado?' · 🤕 lesionado':''}</div></div></div>`; }).join('')
        || '<div class="mu small center" style="padding:12px">Todavía no hay jugadores. Añádelos aquí abajo 👇</div>'}</div>
      <div style="display:flex;gap:8px;margin-top:10px"><input class="inp" data-r="name" placeholder="Nombre de un jugador nuevo" autocomplete="off" style="flex:1"><button type="button" class="btn primary" data-r="add">➕</button></div>`;
  };
  root.addEventListener('click', async e => {
    const t = e.target.closest('[data-r]'); if (!t) return; const r = t.dataset.r;
    if (r === 't'){ const k = t.dataset.k, on = !sel.has(k); on ? sel.add(k) : sel.delete(k);
      t.classList.toggle('on', on); $('.ck', t).textContent = on ? '✓' : ''; $('[data-r=count]', root).textContent = `${sel.size} de ${players().length} jugadores`; onChange?.(); }
    if (r === 'all'){ if (sel.size === players().length) sel.clear(); else players().forEach(p => sel.add(p._key)); draw(); onChange?.(); }
    if (r === 'add'){ const inp = $('[data-r=name]', root), k = await quickAddPlayer(inp.value);
      if (k){ sel.add(k); toast(`✅ ${esc(S.players[k]?.name || 'Jugador')} añadido`); draw(); onChange?.(); setTimeout(() => $('[data-r=name]', root)?.focus(), 50); } }
  });
  root.addEventListener('keydown', e => { if (e.target.dataset?.r === 'name' && e.key === 'Enter'){ e.preventDefault(); $('[data-r=add]', root).click(); } });
  draw();
}
const readInitial = root => { const ini = {}; $$('.ini-in', root).forEach(i => { const v = parseInt(i.value) || 0; if (v) (ini[i.dataset.k] ??= {})[i.dataset.f] = v; }); return ini; };
ACT.seasonNew = needAdmin(() => {
  if (activeSeason()){ toast('⚠️ Ya hay una temporada en curso'); return; }
  const legacy = matchesOf(null); let mode = 'zero';
  const sel = new Set(players().map(p => p._key));
  const b = openSheet('🆕 Nueva temporada', `
    <div class="grid2"><div class="fg"><label class="fl">Nombre</label><input class="inp" id="sn-name" value="${esc(defaultSeasonName())}"></div>
      <div class="fg"><label class="fl">Empieza</label><input class="inp" type="date" id="sn-start" value="${today()}"></div></div>
    <label class="fl">1 · ¿Quién juega esta temporada?</label>
    <div id="sn-players" style="margin-bottom:16px"></div>
    <label class="fl">2 · ¿Cómo empieza?</label>
    <div id="sn-modes">
      <button class="opt on" data-m="zero"><b>🆕 Desde cero</b><span>Todos con 0 puntos</span></button>
      <button class="opt" data-m="manual"><b>✍️ Ya está empezada</b><span>Escribo los puntos que lleva cada uno</span></button>
      ${legacy.length ? `<button class="opt" data-m="legacy"><b>📋 Con los partidos ya guardados</b><span>Se meten en esta temporada los ${legacy.length} partidos que hay</span></button>` : ''}
    </div>
    <div id="sn-ini" style="display:none"><p class="mu small" style="margin:6px 0 8px">Pon lo que lleva cada jugador hasta hoy. Los partidos nuevos se sumarán solos.</p><div id="sn-ini-t"></div></div>
    <div class="sheet-foot"><button class="btn primary full" id="sn-go">🚀 Empezar temporada</button></div>`);
  let iniCache = null;
  const drawIni = () => {
    if (mode !== 'manual') return;
    if (!iniCache){ iniCache = {}; players().forEach(p => { const st = stats(p._key, null); if (st.played || st.pts) iniCache[p._key] = { pts:st.pts, played:st.played, wins:st.wins, draws:st.draws, goals:st.goals }; }); }
    else Object.assign(iniCache, readInitial(b));  // conserva lo ya escrito
    $('#sn-ini-t', b).innerHTML = initialTable(iniCache, sel);
  };
  rosterPicker($('#sn-players', b), sel, drawIni);
  $('#sn-modes', b).onclick = e => { const o = e.target.closest('[data-m]'); if (!o) return; mode = o.dataset.m;
    $$('.opt', b).forEach(x => x.classList.toggle('on', x === o));
    $('#sn-ini', b).style.display = mode === 'manual' ? '' : 'none'; drawIni(); };
  $('#sn-go', b).onclick = async () => {
    if (!sel.size){ toast('⚠️ Elige al menos un jugador'); return; }
    const name = $('#sn-name', b).value.trim() || defaultSeasonName(), startDate = $('#sn-start', b).value || today();
    const id = newKey('seasons'), upd = {};
    if (mode === 'legacy') legacy.forEach(m => { upd[`matches/${m._key}/seasonId`] = id; [...(m.teamA?.players||[]), ...(m.teamB?.players||[])].forEach(k => S.players[k] && sel.add(k)); });
    else {
      if (legacy.length){ // los partidos sueltos se archivan para no perderlos ni contarlos dos veces
        const aid = newKey('seasons');
        upd['seasons/' + aid] = { name:'Partidos anteriores', startDate: legacy[0].date || startDate, endDate: startDate, status:'closed', ...summary(null) };
        legacy.forEach(m => upd[`matches/${m._key}/seasonId`] = aid);
      }
      players().forEach(p => { if (p.bonusPoints) upd[`players/${p._key}/bonusPoints`] = null; });
    }
    const initial = mode === 'manual' ? Object.fromEntries(Object.entries(readInitial(b)).filter(([k]) => sel.has(k))) : {};
    upd['seasons/' + id] = { name, startDate, status:'active', roster: Object.fromEntries([...sel].map(k => [k, true])), initial, createdAt: Date.now() };
    upd['config/activeSeason'] = id;
    await dbUpdate(upd); closeAllSheets(); confetti(); toast(`🏁 ¡${esc(name)} en marcha con ${sel.size} jugadores!`);
  };
});
// Plantilla de la temporada en curso: meter o sacar jugadores
ACT.seasonRoster = needAdmin(() => {
  const act = activeSeason(); if (!act) return;
  const sel = new Set(players().filter(p => inRoster(act, p._key)).map(p => p._key)), before = new Set(sel);
  const b = openSheet('👥 Jugadores de la temporada', `<p class="mu small" style="margin-bottom:12px">Marca quién juega ${esc(act.name)}. Si llega alguien nuevo, escribe su nombre abajo y pulsa ➕.</p>
    <div id="sr-p"></div>
    <div class="sheet-foot"><button class="btn primary full" id="sr-save">💾 Guardar</button></div>`);
  rosterPicker($('#sr-p', b), sel);
  $('#sr-save', b).onclick = async () => {
    await set(ref(db, `seasons/${act._key}/roster`), Object.fromEntries([...sel].map(k => [k, true])));
    closeAllSheets();
    const added = [...sel].filter(k => !before.has(k)).length;
    toast(added ? `✅ ${plural(added,'jugador añadido','jugadores añadidos')}. Si ya llevaban puntos, ponlos en “Puntos iniciales”` : '✅ Jugadores guardados', 4000);
  };
});
ACT.seasonEdit = needAdmin(() => {
  const act = activeSeason(); if (!act) return;
  const b = openSheet('✏️ Puntos iniciales', `<p class="mu small" style="margin-bottom:10px">Lo que llevaba cada jugador al empezar ${esc(act.name)}. Los partidos jugados se suman aparte.</p>
    ${initialTable(act.initial || {}, act.roster ? new Set(Object.keys(act.roster)) : null)}<div class="sheet-foot"><button class="btn primary full" id="si-save">💾 Guardar</button></div>`);
  $('#si-save', b).onclick = async () => { // conserva los puntos de quien no aparece en la lista
    const keep = Object.fromEntries(Object.entries(act.initial || {}).filter(([k]) => !$(`.ini-in[data-k="${CSS.escape(k)}"]`, b)));
    await set(ref(db, `seasons/${act._key}/initial`), { ...keep, ...readInitial(b) }); closeAllSheets(); toast('✅ Puntos guardados'); };
});
ACT.seasonDel = needAdmin(k => {
  const s = seasonObj(k); if (!s || !s.endDate) return;
  const ms = matchesOf(s);
  confirmBox(`¿Borrar <b>${esc(s.name)}</b> del palmarés?${ms.length ? `<br><span class="small mu">También se borran sus ${plural(ms.length,'partido')} y dejarán de contar en el total histórico de los jugadores.</span>` : ''}<br><span class="small" style="color:var(--bad)">No se puede deshacer.</span>`, 'Borrar para siempre', async () => {
    const upd = { ['seasons/' + k]: null }; ms.forEach(m => { upd['matches/' + m._key] = null; upd['gallery/' + m._key] = null; });
    if (UI.rankSeason === k) UI.rankSeason = null;
    await dbUpdate(upd); toast(`🗑️ ${esc(s.name)} borrada`);
  });
});
ACT.seasonClose = needAdmin(() => {
  const act = activeSeason(); if (!act) return;
  if (S.activeMatch){ toast('⚠️ Termina antes el partido en juego'); return; }
  const t = table(act);
  confirmBox(`Se cierra <b>${esc(act.name)}</b>${t[0] ? ` con <b>${esc(t[0].name)}</b> como campeón 🥇` : ''}.<br><span class="small mu">Quedará en el palmarés con su clasificación y todos sus partidos. La próxima temporada empieza desde cero.</span>`, '🏁 Cerrar temporada', async () => {
    await dbUpdate({ ['seasons/' + act._key]: { ...S.seasons[act._key], ...summary(act), status:'closed', endDate: today() }, 'config/activeSeason': null });
    confetti(); toast('🏆 ¡Temporada cerrada!'); setTimeout(() => ACT.gala(act._key), 900);
  }, false);
});

// ── Caja
PAGES.caja = () => {
  const c = cfg(), movs = arr(S.caja).sort((a,b) => (b.date||'').localeCompare(a.date||'') || (b.ts||0) - (a.ts||0));
  const ing = movs.filter(m => m.tipo === 'ingreso').reduce((s,m) => s + (+m.importe||0), 0);
  const gas = movs.filter(m => m.tipo === 'gasto').reduce((s,m) => s + (+m.importe||0), 0);
  const ps = players(), paid = ps.filter(p => p.pay === 'pagado').length, freq = {1:'mes',3:'trimestre',6:'semestre',12:'año'}[c.freq] || 'mes';
  const eur = n => (Math.round(n*100)/100).toLocaleString('es-ES') + ' €';
  let h = `<div class="h1">Caja</div>
    <div class="card ${ing-gas >= 0 ? 'goldish' : 'redish'} center"><div class="tiny mu" style="font-weight:800;letter-spacing:.6px">SALDO</div>
      <div style="font-family:var(--fd);font-size:52px;line-height:1.1;color:${ing-gas >= 0 ? 'var(--gold)' : 'var(--bad)'}">${eur(ing-gas)}</div>
      <div class="small mu">Ingresos <b class="ok">${eur(ing)}</b> · Gastos <b style="color:var(--bad)">${eur(gas)}</b></div></div>
    <div class="h2">Cuotas · ${esc(periodLabel(curPeriod()))} <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${c.cuota} € / ${freq} · ${paid} de ${ps.length}</span><button class="more" data-act="cuotaHist">Historial →</button></div>
    <div class="balance" style="margin-top:0"><div class="bar"><div style="width:${ps.length ? paid/ps.length*100 : 0}%;background:var(--ok)"></div></div></div>
    ${IS_ADMIN ? '<p class="tiny mu" style="margin-bottom:8px">Toca un jugador para cambiar su estado. Al marcarlo como pagado se apunta la cuota como ingreso.</p>' : ''}
    ${ps.map(p => `<div class="prow ${IS_ADMIN?'tap':''}" ${IS_ADMIN ? `data-act="togglePay" data-arg="${esc(p._key)}"` : ''}>${ava(p,32)}<div class="pi"><div class="pn" style="font-size:14px">${esc(p.name)}</div></div>
      ${IS_ADMIN && p.phone && p.pay !== 'pagado' ? `<button class="iconbtn" data-act="remind" data-arg="${esc(p._key)}" title="Recordar por WhatsApp">📲</button>` : ''}${payBadge(p.pay)}</div>`).join('')}
    ${IS_ADMIN && paid ? `<button class="btn ghost full sm" style="margin-top:6px" data-act="newPeriod">🔄 Nuevo periodo: todos a pendiente</button>` : ''}
    ${multasCaja()}
    <div class="h2">Movimientos</div>`;
  h += movs.length ? `<div class="card" style="padding:4px 14px">${movs.map(m => `<div class="mov"><div style="font-size:22px">${m.tipo==='gasto'?'💸':'💰'}</div>
      <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:14px">${esc(m.concepto)}</div><div class="tiny mu">${fDate(m.date)} · ${esc(m.categoria||'General')}</div></div>
      <b style="color:${m.tipo==='gasto'?'var(--bad)':'var(--ok)'}">${m.tipo==='gasto'?'−':'+'}${eur(+m.importe||0)}</b>
      ${IS_ADMIN ? `<button class="iconbtn" data-act="delMov" data-arg="${esc(m._key)}">🗑️</button>` : ''}</div>`).join('')}</div>`
    : `<div class="empty"><div class="i">💰</div><p>Sin movimientos</p></div>`;
  if (IS_ADMIN) h += `<button class="fab" data-act="addMov" aria-label="Añadir movimiento">+</button>`;
  return h;
};
// Periodos de cuota: cada uno se identifica por su mes de inicio (AAAA-MM)
const curPeriod = () => S.config.periodo || today().slice(0, 7);
const periodLabel = id => { const [y, mo] = String(id).split('-').map(Number); if (!y || !mo) return String(id);
  const d = new Date(y, mo - 1, 1), m = d.toLocaleDateString('es-ES', { month:'short' }).replace('.', '');
  return cfg().freq === 12 ? String(y) : `${m} ${String(y).slice(2)}`; };
const movPeriod = m => m.periodo || (m.date || '').slice(0, 7);
function cuotaPaid(k, per){ // ¿pagó k en ese periodo?
  if (per === curPeriod() && S.players[k]?.pay === 'pagado') return 'pagado';
  if (per === curPeriod() && S.players[k]?.pay === 'parcial') return 'parcial';
  return arr(S.caja).some(m => m.categoria === 'Cuotas' && m.playerKey === k && movPeriod(m) === per) ? 'pagado' : null;
}
function periodsList(n=6){
  const set = new Set([curPeriod()]);
  arr(S.caja).filter(m => m.categoria === 'Cuotas' && m.playerKey).forEach(m => set.add(movPeriod(m)));
  return [...set].filter(Boolean).sort().reverse().slice(0, n);
}
ACT.cuotaHist = () => {
  const ps = players(), pers = periodsList(6), eur = n => (Math.round(n*100)/100).toLocaleString('es-ES') + ' €';
  const cell = (k, per) => { const v = cuotaPaid(k, per); return `<td style="font-size:16px">${v === 'pagado' ? '✅' : v === 'parcial' ? '⚠️' : '<span style="opacity:.55">❌</span>'}</td>`; };
  const totals = pers.map(per => arr(S.caja).filter(m => m.categoria === 'Cuotas' && movPeriod(m) === per).reduce((t,m) => t + (+m.importe||0), 0));
  openSheet('📅 Historial de cuotas', `<p class="mu small" style="margin-bottom:10px">Quién ha pagado en cada periodo. El primero es el actual.</p>
    <div class="ini-t" style="max-height:60vh"><table class="lt"><thead><tr><th class="nm" style="padding-left:8px">Jugador</th>${pers.map((p,i) => `<th style="${i===0?'color:var(--gold)':''}">${esc(periodLabel(p))}</th>`).join('')}</tr></thead><tbody>
      ${ps.map(p => `<tr style="cursor:default"><td class="nm" style="padding-left:8px"><div class="nmw">${ava(p,22)}<div class="nmt" style="max-width:86px">${esc(p.name)}</div></div></td>${pers.map(per => cell(p._key, per)).join('')}</tr>`).join('')}
      <tr style="cursor:default"><td class="nm" style="padding-left:8px"><b class="small">Cobrado</b></td>${totals.map(t => `<td class="tiny" style="font-weight:800;color:var(--ok)">${t ? eur(t) : '—'}</td>`).join('')}</tr>
    </tbody></table></div>`);
};
ACT.togglePay = needAdmin(async (k, el, e) => {
  if (e.target.closest('[data-act=remind]')) return;
  const p = S.players[k]; if (!p) return; const c = cfg(), per = curPeriod();
  const next = p.pay === 'pagado' ? 'pendiente' : 'pagado', upd = { [`players/${k}/pay`]: next };
  if (!S.config.periodo) upd['config/periodo'] = per;
  if (next === 'pagado'){
    upd['caja/' + newKey('caja')] = { tipo:'ingreso', concepto:`Cuota ${periodLabel(per)} · ${p.name}`, importe:c.cuota, categoria:'Cuotas', date:today(), ts:Date.now(), playerKey:k, periodo:per };
  } else {
    const last = arr(S.caja).filter(m => m.playerKey === k && m.categoria === 'Cuotas' && movPeriod(m) === per).sort((a,b) => (b.ts||0) - (a.ts||0))[0];
    if (last) upd['caja/' + last._key] = null;
  }
  await dbUpdate(upd); toast(next === 'pagado' ? `✅ ${esc(p.name)}: pagado (+${c.cuota} €)` : `↩️ ${esc(p.name)}: pendiente`);
});
ACT.newPeriod = needAdmin(() => {
  const cur = curPeriod(), [y, mo] = cur.split('-').map(Number), nx = new Date(y, mo - 1 + cfg().freq, 1);
  const def = `${nx.getFullYear()}-${String(nx.getMonth()+1).padStart(2,'0')}`, max = today().slice(0,7) > def ? today().slice(0,7) : def;
  const b = openSheet('🔄 Nuevo periodo de cuotas', `<p class="mu small" style="margin-bottom:12px">Ahora estáis en <b>${esc(periodLabel(cur))}</b>. Al empezar el nuevo, todos pasan a <b>pendiente</b>. Lo pagado hasta ahora queda en el historial.</p>
    <div class="fg"><label class="fl">Nuevo periodo empieza en</label><input class="inp" type="month" id="np-m" value="${max}"></div>
    <button class="btn primary full" id="np-go">Empezar periodo</button>`);
  $('#np-go', b).onclick = async () => {
    const per = $('#np-m', b).value || max; if (per <= cur){ toast('⚠️ Tiene que ser posterior a ' + periodLabel(cur)); return; }
    const upd = { 'config/periodo': per }; players().forEach(p => upd[`players/${p._key}/pay`] = 'pendiente');
    // los ingresos antiguos sin periodo se quedan en el periodo anterior
    arr(S.caja).filter(m => m.categoria === 'Cuotas' && m.playerKey && !m.periodo).forEach(m => upd[`caja/${m._key}/periodo`] = cur);
    await dbUpdate(upd); closeSheet(); toast(`🔄 Periodo ${esc(periodLabel(per))} empezado`);
  };
});
ACT.addMov = needAdmin(() => {
  let tipo = 'gasto';
  const b = openSheet('💰 Nuevo movimiento', `
    <div class="fg"><div class="seg" id="mv-t"><button class="on badd" data-v="gasto">💸 Gasto</button><button class="okk" data-v="ingreso">💰 Ingreso</button></div></div>
    <div class="fg"><label class="fl">Concepto</label><input class="inp" id="mv-c" placeholder="Alquiler del campo…"></div>
    <div class="grid2"><div class="fg"><label class="fl">Importe (€)</label><input class="inp" id="mv-i" type="text" inputmode="decimal" placeholder="0,00" autocomplete="off"></div>
      <div class="fg"><label class="fl">Fecha</label><input class="inp" id="mv-d" type="date" value="${today()}"></div></div>
    <div class="fg"><label class="fl">Categoría</label><select class="inp" id="mv-cat">${['Campo','Material','Equipación','Celebración','Cuotas','Otro'].map(x => `<option>${x}</option>`).join('')}</select></div>
    <button class="btn primary full" id="mv-save">Añadir</button>`);
  $('#mv-t', b).onclick = e => { const t = e.target.closest('button'); if (!t) return; tipo = t.dataset.v; $$('#mv-t button', b).forEach(x => x.classList.toggle('on', x === t)); };
  setTimeout(() => $('#mv-c', b).focus(), 300);
  $('#mv-save', b).onclick = async () => {
    const concepto = $('#mv-c', b).value.trim(), importe = parseFloat(String($('#mv-i', b).value).replace(',', '.'));
    if (!concepto || !(importe > 0)){ toast('⚠️ Pon concepto e importe'); return; }
    await push(ref(db, 'caja'), { tipo, concepto, importe, categoria: $('#mv-cat', b).value, date: $('#mv-d', b).value || today(), ts: Date.now() });
    closeSheet(); toast('✅ Movimiento añadido');
  };
});
ACT.delMov = needAdmin((k, el, e) => { e.stopPropagation(); confirmBox('¿Borrar este movimiento?', 'Borrar', async () => { await remove(ref(db, 'caja/' + k)); toast('🗑️ Borrado'); }); });

// ── Calendario
function eventCard(ev){
  const d = dt(ev.date), past = ev.date < today(), diff = Math.round((d.setHours(0,0,0,0) - new Date().setHours(0,0,0,0)) / 864e5);
  return `<div class="card ${past ? 'past' : ''}"><div class="ev">
    <div class="dt"><b>${dt(ev.date).toLocaleDateString('es-ES',{month:'short'}).replace('.','')}</b><span>${dt(ev.date).getDate()}</span></div>
    <div style="flex:1;min-width:0"><div style="font-weight:800;font-size:15.5px">${esc(ev.emoji||'📅')} ${esc(ev.title)}</div>
      <div class="small mu cap" style="margin-top:2px">${fDay(ev.date)}${ev.time ? ' · ' + esc(ev.time) : ''}${ev.lugar ? ' · 📍 ' + esc(ev.lugar) : ''}</div>
      ${ev.desc ? `<div class="small" style="margin-top:6px;color:#dccfd2;line-height:1.5">${esc(ev.desc)}</div>` : ''}
      ${!past ? `<div style="margin-top:8px"><span class="bdg warn">${diff === 0 ? '¡Hoy!' : diff === 1 ? 'Mañana' : 'Faltan ' + diff + ' días'}</span></div>` : ''}</div>
    ${IS_ADMIN ? `<button class="iconbtn" data-act="delEvent" data-arg="${esc(ev._key)}">🗑️</button>` : ''}</div></div>`;
}
PAGES.calendario = () => {
  const evs = arr(S.events).sort((a,b) => (a.date||'').localeCompare(b.date||''));
  const up = evs.filter(e => e.date >= today()), past = evs.filter(e => e.date < today()).reverse();
  let h = `<div class="h1">Calendario</div>`;
  h += up.length ? up.map(eventCard).join('') : `<div class="empty"><div class="i">📅</div><p>No hay eventos próximos</p></div>`;
  if (past.length) h += `<div class="h2">Pasados</div>${past.slice(0, 10).map(eventCard).join('')}`;
  if (IS_ADMIN) h += `<button class="fab" data-act="addEvent" aria-label="Añadir evento">+</button>`;
  return h;
};
ACT.addEvent = needAdmin(() => {
  const b = openSheet('📅 Nuevo evento', `
    <div class="grid2" style="grid-template-columns:1fr 3fr"><div class="fg"><label class="fl">Icono</label><input class="inp" id="ev-e" value="📅" maxlength="4" style="text-align:center"></div>
      <div class="fg"><label class="fl">Título</label><input class="inp" id="ev-t" placeholder="Cena de Navidad…"></div></div>
    <div class="grid2"><div class="fg"><label class="fl">Fecha</label><input class="inp" type="date" id="ev-d"></div><div class="fg"><label class="fl">Hora</label><input class="inp" type="time" id="ev-h"></div></div>
    <div class="fg"><label class="fl">Lugar</label><input class="inp" id="ev-l" placeholder="Opcional"></div>
    <div class="fg"><label class="fl">Detalles</label><textarea class="inp" id="ev-x" placeholder="Opcional"></textarea></div>
    <button class="btn primary full" id="ev-save">Añadir evento</button>`);
  $('#ev-save', b).onclick = async () => {
    const title = $('#ev-t', b).value.trim(), date = $('#ev-d', b).value;
    if (!title || !date){ toast('⚠️ Pon título y fecha'); return; }
    await push(ref(db, 'events'), { title, date, time: $('#ev-h', b).value || null, lugar: $('#ev-l', b).value.trim() || null, desc: $('#ev-x', b).value.trim() || null, emoji: $('#ev-e', b).value.trim() || '📅' });
    closeSheet(); toast('📅 Evento añadido');
  };
});
ACT.delEvent = needAdmin(k => confirmBox('¿Borrar este evento?', 'Borrar', async () => { await remove(ref(db, 'events/' + k)); toast('🗑️ Borrado'); }));

// ── Noticias
function newsCard(n){
  return `<div class="news"><div style="display:flex;justify-content:space-between;align-items:center"><span class="tiny mu">${fDate(n.date)}</span>
    ${IS_ADMIN ? `<div style="display:flex;gap:6px"><button class="iconbtn" data-act="editNews" data-arg="${esc(n._key)}">✏️</button><button class="iconbtn" data-act="delNews" data-arg="${esc(n._key)}">🗑️</button></div>` : ''}</div>
    <h3>${esc(n.emoji||'📢')} ${esc(n.title)}</h3><p>${esc(n.body)}</p></div>`;
}
PAGES.noticias = () => {
  const ns = arr(S.news).sort((a,b) => (b.date||'').localeCompare(a.date||'') || (b.ts||0) - (a.ts||0));
  return `<div class="h1">Noticias</div>` + (ns.length ? ns.map(newsCard).join('') : `<div class="empty"><div class="i">📢</div><p>Sin noticias por ahora</p></div>`)
    + (IS_ADMIN ? `<button class="fab" data-act="editNews" aria-label="Nueva noticia">+</button>` : '');
};
ACT.editNews = needAdmin(k => {
  const n = k ? S.news[k] || {} : {};
  const b = openSheet(k ? '✏️ Editar noticia' : '📢 Nueva noticia', `
    <div class="grid2" style="grid-template-columns:1fr 3fr"><div class="fg"><label class="fl">Icono</label><input class="inp" id="nw-e" value="${esc(n.emoji||'📢')}" maxlength="4" style="text-align:center"></div>
      <div class="fg"><label class="fl">Título</label><input class="inp" id="nw-t" value="${esc(n.title||'')}"></div></div>
    <div class="fg"><label class="fl">Mensaje</label><textarea class="inp" id="nw-b" rows="5">${esc(n.body||'')}</textarea></div>
    <button class="btn primary full" id="nw-save">${k ? 'Guardar' : 'Publicar'}</button>`);
  $('#nw-save', b).onclick = async () => {
    const title = $('#nw-t', b).value.trim(), body = $('#nw-b', b).value.trim();
    if (!title || !body){ toast('⚠️ Pon título y mensaje'); return; }
    const data = { title, body, emoji: $('#nw-e', b).value.trim() || '📢' };
    if (k) await update(ref(db, 'news/' + k), data); else await push(ref(db, 'news'), { ...data, date: today(), ts: Date.now() });
    closeSheet(); toast(k ? '✅ Guardada' : '📢 Publicada');
  };
});
ACT.delNews = needAdmin(k => confirmBox('¿Borrar esta noticia?', 'Borrar', async () => { await remove(ref(db, 'news/' + k)); toast('🗑️ Borrada'); }));

// ── Gloria y vergüenza
PAGES.muro = () => {
  const act = activeSeason(), t = table(act).filter(p => p.played > 0);
  let h = `<div class="h1">Gloria y Vergüenza</div>`;
  if (t.length < 2) return h + `<div class="empty"><div class="i">😤</div><p>Hacen falta más partidos en ${act ? esc(act.name) : 'la temporada'} para el muro.</p></div>`;
  const top = (f, dir=1, filter=() => true) => [...t].filter(filter).sort((a,b) => dir*(b[f]-a[f]) || b.played - a.played)[0];
  const rate = p => p.played ? p.pts / p.played : 0;
  const card = (cls, e, title, p, val, desc) => p ? `<div class="wall ${cls}" data-act="profile" data-arg="${esc(p._key)}" style="cursor:pointer"><div class="e">${e}</div>
    <div style="flex:1;min-width:0"><div class="t">${title}</div><div class="n">${esc(p.name)}${inv(p._key)}</div><div class="d">${desc}</div></div>${ava(p,38)}${val !== '' ? `<div class="s">${val}</div>` : ''}</div>` : '';
  const g = top('goals'), mv = top('mvp'), as = top('assists'), pl = top('played');
  const best = [...t].filter(p => p.played >= 3).sort((a,b) => rate(b) - rate(a))[0];
  const sk = [...t].map(p => ({...p, sk: streak(p._key, act)})).sort((a,b) => b.sk - a.sk)[0];
  h += `<div class="h2">🏆 Gloria</div>`
    + card('g','👑','Líder', t[0], t[0].pts, 'puntos')
    + (g?.goals ? card('g','⚽','Pichichi', g, g.goals, 'goles') : '')
    + (as?.assists ? card('g','🅰️','El Asistente', as, as.assists, 'asistencias') : '')
    + (mv?.mvp ? card('g','⭐','El Más Votado', mv, mv.mvp, 'veces MVP') : '')
    + (sk?.sk >= 2 ? card('g','🔥','En racha', sk, sk.sk, 'victorias seguidas') : '')
    + (best ? card('g','📈','Mejor media', best, rate(best).toFixed(1), 'puntos por partido') : '')
    + card('g','💪','El Fijo', pl, pl.played, 'partidos jugados');
  const lose = top('losses'), yel = top('yellow', 1, p => p.yellow > 0), red = top('red', 1, p => p.red > 0);
  const worst = [...t].filter(p => p.played >= 3).sort((a,b) => rate(a) - rate(b))[0], sofa = top('played', -1);
  h += `<div class="h2" style="margin-top:26px">😤 Vergüenza</div>`
    + (lose?.losses ? card('v','💀','El Perdedor', lose, lose.losses, 'derrotas') : '')
    + (worst && worst._key !== best?._key ? card('v','🧊','Peor media', worst, rate(worst).toFixed(1), 'puntos por partido') : '')
    + (yel ? card('v','🟨','Rey de Amarillas', yel, yel.yellow, 'tarjetas') : '')
    + (red ? card('v','🟥','El Expulsado', red, red.red, 'rojas') : '')
    + (sofa && sofa._key !== pl._key ? card('v','🛋️','El del Sofá', sofa, sofa.played, 'partidos jugados') : '');
  return h;
};

// ── Ajustes
PAGES.ajustes = () => {
  if (!IS_ADMIN) return `<div class="h1">Ajustes</div><div class="card center" style="padding:26px 16px"><div style="font-size:40px">🔐</div>
    <p class="mu" style="margin:8px 0 16px">Los ajustes son solo para el administrador.</p><button class="btn primary full" data-act="adminBtn">Entrar como administrador</button></div>`;
  const c = cfg();
  return `<div class="h1">Ajustes</div>
    <div class="card"><div class="h2" style="margin-top:0">La peña</div>
      <div class="fg"><label class="fl">Nombre</label><input class="inp" id="cf-name" value="${esc(c.name)}"></div>
      <div class="grid2"><div class="fg"><label class="fl">Día de partido</label><select class="inp" id="cf-day">${DAYS.map((d,i) => `<option value="${i}" ${+c.day===i?'selected':''} class="cap">${d}</option>`).join('')}</select></div>
        <div class="fg"><label class="fl">Hora</label><input class="inp" type="time" id="cf-time" value="${esc(c.time)}"></div></div>
      <div class="grid2"><div class="fg"><label class="fl">Cuota (€)</label><input class="inp" type="text" inputmode="decimal" id="cf-cuota" value="${String(c.cuota).replace('.', ',')}"></div>
        <div class="fg"><label class="fl">Cada</label><select class="inp" id="cf-freq">${[[1,'mes'],[3,'trimestre'],[6,'semestre'],[12,'año']].map(([v,l]) => `<option value="${v}" ${c.freq===v?'selected':''}>${l}</option>`).join('')}</select></div></div>
      <label class="fl">Multas por tarjeta (€) <span style="text-transform:none;letter-spacing:0;font-weight:600">· 0 = sin multa</span></label>
      <div class="grid2"><div class="fg" style="display:flex;align-items:center;gap:8px"><span style="font-size:22px">🟨</span><input class="inp" type="text" inputmode="decimal" id="cf-my" value="${String(+S.config.multaAmarilla || 0).replace('.', ',')}"></div>
        <div class="fg" style="display:flex;align-items:center;gap:8px"><span style="font-size:22px">🟥</span><input class="inp" type="text" inputmode="decimal" id="cf-mr" value="${String(+S.config.multaRoja || 0).replace('.', ',')}"></div></div>
      <label class="fl">Multas de las normas (€)</label>
      ${FINES.filter(f => !f.card).map(f => `<div class="fg" style="display:flex;align-items:center;gap:8px"><span style="font-size:20px;width:26px;text-align:center">${f.i}</span><span class="small" style="flex:1">${f.n}${f.san ? ` <span class="tiny mu">+ ${plural(f.san, 'semana')} sin jugar</span>` : ''}</span>
        <input class="inp cf-fine" data-f="${f.id}" type="text" inputmode="decimal" style="width:76px;text-align:center" value="${String(fineAmt(f.id)).replace('.', ',')}"></div>`).join('')}
      <label class="fl">Equipos (petos)</label>
      <div class="grid2"><div class="fg" style="display:flex;gap:6px"><input type="color" id="cf-ca" value="${esc(c.teamA.color)}" style="width:46px;height:46px;border:none;background:none;border-radius:10px"><input class="inp" id="cf-na" value="${esc(c.teamA.name)}"></div>
        <div class="fg" style="display:flex;gap:6px"><input type="color" id="cf-cb" value="${esc(c.teamB.color)}" style="width:46px;height:46px;border:none;background:none;border-radius:10px"><input class="inp" id="cf-nb" value="${esc(c.teamB.name)}"></div></div>
      <button class="btn primary full" data-act="saveCfg">💾 Guardar</button></div>
    <div class="card"><div class="h2" style="margin-top:0">Foto de portada</div>
      ${S.config.heroPhoto ? `<div style="height:130px;border-radius:14px;background:center/cover url('${esc(S.config.heroPhoto)}');margin-bottom:10px;border:1px solid var(--b2)"></div>` : '<p class="tiny mu" style="margin-bottom:10px">Pon una foto vuestra (del campo, del equipo…) de fondo en el cartel de la portada.</p>'}
      <div class="row2"><button class="btn ghost" data-act="heroPhoto">📸 ${S.config.heroPhoto ? 'Cambiar' : 'Subir foto'}</button>${S.config.heroPhoto ? '<button class="btn danger" data-act="heroPhotoDel">Quitar</button>' : '<span></span>'}</div></div>
    <div class="card"><div class="h2" style="margin-top:0">🎵 Música de la portada</div>
      ${S.config.himno ? `<div class="alert ok" style="margin-bottom:10px">🎵 <span><b>${esc(S.config.himno.name || 'Canción')}</b><br><span class="tiny">${(S.config.himno.size / 1048576).toFixed(1)} MB · sale el botón 🔊 en la portada</span></span></div>`
        : '<p class="tiny mu" style="margin-bottom:10px">Sube un MP3 y en la portada saldrá un botón 🔊 para ponerla. Suena solo si alguien lo pulsa, y se puede silenciar. Máximo 6 MB (unos 4-5 minutos).</p>'}
      <div class="row2"><button class="btn ghost" data-act="himnoUp">🎵 ${S.config.himno ? 'Cambiar canción' : 'Subir canción'}</button>${S.config.himno ? '<button class="btn danger" data-act="himnoDel">Quitar</button>' : '<span></span>'}</div>
      <p class="tiny mu" style="margin-top:8px">Usa una canción vuestra o una con permiso para usarla: la web es pública.</p></div>
    <div class="card"><div class="h2" style="margin-top:0">🐞 Errores de la web</div>
      <div class="alert ${ERRS.n ? 'red' : 'ok'}" style="margin-bottom:10px">${ERRS.n ? '⚠️' : '✅'} <span>${ERRS.n ? `<b>${plural(ERRS.n, 'aviso', 'avisos')}</b> de error en los móviles de la peña` : 'Ningún error registrado'}</span></div>
      ${ERRS.n ? `<div class="row2"><button class="btn ghost" data-act="errList">👀 Ver</button><button class="btn danger" data-act="errClear">🗑️ Borrar</button></div>` : ''}
      <p class="tiny mu" style="margin-top:8px">Si a alguien le falla algo, se apunta aquí solo. Pásale la lista a Claude para arreglarlo.</p></div>
    <div class="card"><div class="h2" style="margin-top:0">🔐 Cuenta de administrador</div>
      <div class="alert ok" style="margin-bottom:10px">✅ <span>Has entrado como <b>${esc(ADMIN_USER?.email || '')}</b><br><span class="tiny">Solo las cuentas de administrador pueden cambiar o borrar datos.</span></span></div>
      <button class="btn ghost full" data-act="resetPass">🔑 Cambiar contraseña</button>
      <p class="tiny mu" style="margin-top:8px">Te llega un email con un enlace para poner una contraseña nueva.</p></div>
    <div class="card"><div class="h2" style="margin-top:0">Datos</div>
      <div class="alert ${backupOld() ? 'red' : 'ok'}" style="margin-bottom:10px">💾 <span>${S.config.lastBackup ? `Última copia: <b>${fDate(S.config.lastBackup)}</b>` : 'Todavía no has hecho ninguna copia'}</span></div>
      <button class="btn primary full" data-act="backup">⬇️ Descargar copia de seguridad</button>
      <p class="tiny mu" style="margin:8px 0 12px">Un archivo con jugadores, invitados, partidos, temporadas, caja, eventos y noticias. Guárdalo en Drive o mándatelo por correo.</p>
      <button class="btn ghost full" data-act="restore">⬆️ Recuperar una copia</button>
      <p class="tiny mu" style="margin:8px 0 16px">Carga un archivo de copia y deja la web como estaba ese día.</p>
      <button class="btn ghost full" data-act="cleanup">🧹 Borrar datos que ya no se usan</button>
      <p class="tiny mu" style="margin-top:8px">Quita el chat, las votaciones, las convocatorias y los PIN de jugadores de la versión anterior.</p></div>
    <button class="btn danger full" data-act="adminBtn">Cerrar sesión de administrador</button>`;
};
ACT.heroPhoto = needAdmin(async () => { const ph = await pickPhoto(1200); if (!ph) return; await update(ref(db, 'config'), { heroPhoto: ph }); toast('✅ Foto de portada puesta'); });
ACT.heroPhotoDel = needAdmin(async () => { await update(ref(db, 'config'), { heroPhoto: null }); toast('Foto quitada'); });
ACT.saveCfg = needAdmin(async () => {
  await update(ref(db, 'config'), {
    'peña': $('#cf-name').value.trim() || 'Peña Tercer Tiempo', cuota: parseFloat($('#cf-cuota').value.replace(',', '.')) || 20, frecuencia: +$('#cf-freq').value,
    matchDay: +$('#cf-day').value, matchTime: $('#cf-time').value || '21:00',
    multaAmarilla: Math.max(0, parseFloat($('#cf-my').value.replace(',', '.')) || 0), multaRoja: Math.max(0, parseFloat($('#cf-mr').value.replace(',', '.')) || 0),
    multas: Object.fromEntries($$('.cf-fine').map(i => [i.dataset.f, Math.max(0, parseFloat(i.value.replace(',', '.')) || 0)])),
    teamA: { name: $('#cf-na').value.trim() || 'Morado', color: $('#cf-ca').value }, teamB: { name: $('#cf-nb').value.trim() || 'Amarillo', color: $('#cf-cb').value } });
  document.activeElement?.blur(); toast('✅ Ajustes guardados');
});
ACT.resetPass = needAdmin(async () => { try { await sendPasswordResetEmail(auth, ADMIN_USER.email); toast(`📧 Email enviado a ${ADMIN_USER.email}`, 4000); } catch (e){ toast('⚠️ ' + e.message, 4000); } });
// Copia de seguridad: un archivo .json con todo (menos el PIN) que se puede volver a cargar
const BACKUP_NODES = ['config','players','guests','matches','activeMatch','seasons','events','news','caja','gallery','sponsors','multas','private'];
async function downloadBackup(suffix=''){
  const all = (await get(ref(db))).val() || {}, snap = { app:'pena3tiempo', version:1, exportedAt: new Date().toISOString() };
  BACKUP_NODES.forEach(k => { if (all[k] != null) snap[k] = all[k]; });
  if (snap.config){ snap.config = { ...snap.config }; delete snap.config.adminPinHash; delete snap.config.adminPin; }
  const blob = new Blob([JSON.stringify(snap, null, 2)], { type:'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `pena3tiempo-copia-${today()}${suffix}.json`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
ACT.backup = needAdmin(async () => {
  await downloadBackup(); await update(ref(db, 'config'), { lastBackup: today() });
  toast('⬇️ Copia descargada. Guárdala en un sitio seguro (Drive, correo…)', 4000);
});
ACT.restore = needAdmin(() => {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    let d; try { d = JSON.parse(await f.text()); } catch { toast('⚠️ Ese archivo no es una copia válida'); return; }
    if (!d || typeof d !== 'object' || (!d.players && !d.matches)){ toast('⚠️ Ese archivo no es una copia de la peña'); return; }
    const n = o => o ? Object.keys(o).length : 0;
    const when = d.exportedAt ? new Date(d.exportedAt).toLocaleString('es-ES', { day:'numeric', month:'long', year:'numeric', hour:'2-digit', minute:'2-digit' }) : 'fecha desconocida';
    const ppl = Object.values(d.players || {}), mem = ppl.filter(p => p.rol !== 'invitado').length;
    const b = openSheet('⬆️ Recuperar copia', `
      <div class="card goldish"><div class="tiny mu" style="font-weight:800;letter-spacing:.5px">COPIA DEL</div><div style="font-weight:800;font-size:16px;margin:2px 0 10px">${esc(when)}</div>
        <div class="grid3">
          <div class="stat"><div class="v">${mem}</div><div class="l">Jugadores</div></div>
          <div class="stat"><div class="v">${n(d.matches)}</div><div class="l">Partidos</div></div>
          <div class="stat"><div class="v">${n(d.seasons)}</div><div class="l">Temporadas</div></div></div>
        <div class="tiny mu" style="margin-top:8px">${ppl.length - mem ? plural(ppl.length - mem,'invitado') + ' · ' : ''}${plural(n(d.caja),'movimiento')} de caja · ${plural(n(d.events),'evento')} · ${plural(n(d.news),'noticia')}</div></div>
      <div class="alert red">⚠️ <span>Todo lo que hay ahora en la web se sustituirá por esta copia. Antes de cambiar nada, se descargará automáticamente una copia de lo actual por si acaso.</span></div>
      <p class="tiny mu" style="margin-bottom:12px">El PIN de administrador no cambia.</p>
      <button class="btn primary full" id="rs-go">⬆️ Recuperar esta copia</button>`);
    $('#rs-go', b).onclick = () => confirmBox('¿Seguro que quieres <b>sustituir todos los datos</b> por los de la copia?', 'Sí, recuperar', async () => {
      try {
        await downloadBackup('-antes-de-recuperar');
        const cur = S.config || {}, upd = {};
        BACKUP_NODES.forEach(k => { upd[k] = k === 'config' ? null : (d[k] ?? null); });
        upd.config = { ...(d.config || {}), adminPinHash: cur.adminPinHash || null, adminPin: null, lastBackup: cur.lastBackup || null };
        await dbUpdate(upd); closeAllSheets(); clearMemo(); UI.rankSeason = null; resetBuilder();
        location.hash = '#/inicio'; toast('✅ Copia recuperada', 3500);
      } catch (e){ console.error(e); toast('⚠️ No se pudo recuperar: ' + e.message, 5000); }
    });
  };
  inp.click();
});
ACT.cleanup = needAdmin(() => confirmBox('Se borrarán el chat, las votaciones MVP, las convocatorias y los PIN de jugadores de la versión anterior. Jugadores, partidos y caja no se tocan.', 'Borrar', async () => {
  const upd = { chat:null, votes:null, convocatorias:null, 'config/tesPin':null, 'config/playerPin':null, 'config/adminPin':null };
  players().forEach(p => { ['playerPin','kitHome','kitAway','goals','wins','played','mvp','captained','assists','yellowCards','redCards'].forEach(f => { if (f in p) upd[`players/${p._key}/${f}`] = null; }); });
  await dbUpdate(upd); toast('🧹 Limpieza hecha');
}));


// ── Lista de errores (solo admin)
const ERRS = { n: 0, list: {} };
function errorsListen(){ return onValue(ref(db, 'errors'), snap => { ERRS.list = snap.val() || {}; ERRS.n = Object.keys(ERRS.list).length; if (['ajustes', 'inicio'].includes(UI.page)) render(); }, () => {}); }
function errorsText(){
  const g = {}; Object.values(ERRS.list).forEach(e => { const k = e.m; (g[k] ||= { e, n:0, last:0, v:new Set(), p:new Set() }); g[k].n++; g[k].last = Math.max(g[k].last, e.t || 0); g[k].v.add(e.v); g[k].p.add(e.p); });
  return Object.values(g).sort((a, b) => b.last - a.last).map(x => `• ${x.e.m}\n  ${x.n}× · ${[...x.v].join(',')} · ${[...x.p].join(' ')} · último: ${new Date(x.last).toLocaleString('es-ES')}\n  ${x.e.ua}\n  ${(x.e.s || '').split('\n').slice(0, 3).join('\n  ')}`).join('\n\n');
}
ACT.errList = needAdmin(() => { const txt = errorsText();
  const b = openSheet('🐞 Errores de la web', `<p class="mu small" style="margin-bottom:10px">Agrupados por tipo, el más reciente primero. Copia la lista y pásasela a Claude.</p>
    <pre class="errpre">${esc(txt)}</pre><div class="row2" style="margin-top:10px"><button class="btn primary" id="er-cp">📋 Copiar</button><button class="btn danger" data-act="errClear">🗑️ Borrar</button></div>`);
  $('#er-cp', b).onclick = async () => { try { await navigator.clipboard.writeText(txt); toast('📋 Copiado'); } catch { toast('⚠️ No se pudo copiar'); } }; });
ACT.errClear = needAdmin(() => confirmBox('¿Borrar todos los avisos de error?', 'Borrar', async () => { await dbUpdate({ errors: null }); closeAllSheets(); toast('🗑️ Errores borrados'); }));
// ════════════════════════════════════════════════════════════════
//  v19 · EXTRAS DE PEÑA: lista de WhatsApp, logros, crónica, cara a cara,
//  equipo del mes, salón de la fama, gala de premios, resumen del año y fotos
// ════════════════════════════════════════════════════════════════
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const CFD = '"Bebas Neue", Impact, "Arial Narrow", sans-serif', CFB = 'Inter, system-ui, sans-serif';
const listY = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
const MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const monthName = ym => MONTHS[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);

// ── 1. LISTA DE WHATSAPP → CONVOCATORIA ─────────────────────────
// Entiende listas tipo:  "🧤 1. Juanjo / 2. Antonio / … / ❌ BAJAS / Alberto…"
function parseWaList(txt){
  const out = { date:null, time:null, list:[], bajas:[], reservas:[] };
  const dm = txt.match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
  if (dm){ let y = +dm[3]; if (y < 100) y += 2000; const mo = +dm[2], d = +dm[1];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) out.date = `${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`; }
  const tm = txt.match(/\b(\d{1,2})[.:](\d{2})\s*h/i); if (tm && +tm[1] < 24) out.time = `${tm[1].padStart(2,'0')}:${tm[2]}`;
  let sec = 'list';
  for (const raw of txt.split(/\r?\n/)){
    const plain = raw.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍⃣*_~]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!plain) continue;
    const head = norm(plain);
    if (/^(bajas?|no (vienen|pueden|van|juegan)|ausentes|no)$/.test(head)){ sec = 'bajas'; continue; }
    if (/^(reservas?|suplentes?|lista de espera|en espera|banquillo)$/.test(head)){ sec = 'reservas'; continue; }
    const gk = /🧤|\(\s*p(or)?\s*\)|\bportero\b/i.test(raw);
    const m = plain.match(/^(\d{1,2})\s*[.)\-:]?\s*(\p{L}.*)$/u);
    if (!m && sec === 'list') continue;
    let name = m ? m[2] : plain;
    if (!/^\p{L}/u.test(name)) continue;
    name = name.replace(/\([^)]*\)/g, ' ').replace(/\bportero\b/ig, ' ').replace(/[^\p{L}\p{M}\d .'\-]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!name || name.length > 30 || /\d{1,2}[\/.:]\d{2}/.test(name)) continue;
    out[sec].push({ name, gk });
  }
  return out;
}
// Busca al jugador por nombre, por apodo guardado o por el principio del nombre ("Alex G" → "Alex García")
function matchName(n){
  const q = norm(n); if (!q) return null;
  const all = everyone(), one = l => l.length === 1 ? l[0]._key : null, qt = q.split(' ');
  return one(all.filter(p => norm(p.name) === q))
    ?? one(all.filter(p => String(p.alias || '').split(',').map(norm).includes(q)))
    ?? one(all.filter(p => { const nt = norm(p.name).split(' '); return qt.length <= nt.length && qt.every((t, i) => nt[i].startsWith(t)); }))
    ?? (qt.length === 1 ? one(all.filter(p => norm(p.name).split(' ').includes(q))) : null);
}
ACT.waImport = needAdmin(() => {
  if (S.activeMatch && !S.activeMatch.scheduled){ toast('⚠️ Hay un partido en juego'); return; }
  const b = openSheet('📋 Pegar lista de WhatsApp', `
    <p class="mu small" style="margin-bottom:10px">En WhatsApp mantén pulsado el mensaje de la lista → <b>Copiar</b>, y pégalo aquí. Reconozco a los apuntados, los porteros 🧤, las bajas, el día y la hora.</p>
    <textarea class="inp" id="wa-txt" rows="9" style="resize:vertical;font-size:14px;line-height:1.4" placeholder="🧤 1. Juanjo&#10;2. Antonio&#10;3. Alex G&#10;…&#10;&#10;❌ BAJAS&#10;Alberto"></textarea>
    <div class="row2" style="margin-top:10px"><button class="btn ghost" id="wa-paste">📋 Pegar</button><button class="btn primary" id="wa-read">🔍 Leer lista</button></div>`);
  $('#wa-paste', b).onclick = async () => { try { $('#wa-txt', b).value = await navigator.clipboard.readText(); } catch { toast('Mantén pulsado el cuadro y elige Pegar'); $('#wa-txt', b).focus(); } };
  $('#wa-read', b).onclick = () => { const r = parseWaList($('#wa-txt', b).value);
    if (!r.list.length){ toast('⚠️ No encuentro nombres numerados (1. Juan, 2. Pepe…)', 3500); return; }
    closeSheet(); waReview(r); };
});
function waReview(r){
  const items = r.list.map(it => ({ ...it, key: matchName(it.name) })), seen = new Set();
  items.forEach(it => { if (it.key && seen.has(it.key)) it.key = null; else if (it.key) seen.add(it.key); });
  const known = items.filter(i => i.key).length, opts = everyone();
  const sel = it => `<select class="inp wa-sel"><option value="__guest" ${!it.key ? 'selected' : ''}>➕ Nuevo invitado</option><option value="__member">➕ Nuevo de la peña</option><option value="__skip">🚫 No cuenta</option>
    <optgroup label="Ya están en la app">${opts.map(p => `<option value="${esc(p._key)}" ${it.key === p._key ? 'selected' : ''}>${esc(p.name)}${p.rol === 'invitado' ? ' (inv.)' : ''}</option>`).join('')}</optgroup></select>`;
  const b = openSheet('✅ Revisa la lista', `
    <div class="card goldish" style="display:flex;justify-content:space-around;text-align:center;padding:12px">
      <div><b style="font-family:var(--fd);font-size:30px">${items.length}</b><div class="tiny mu">APUNTADOS</div></div>
      <div><b style="font-family:var(--fd);font-size:30px" class="ok">${known}</b><div class="tiny mu">RECONOCIDOS</div></div>
      <div><b style="font-family:var(--fd);font-size:30px" class="gold">${items.length - known}</b><div class="tiny mu">NUEVOS</div></div></div>
    ${r.date ? `<div class="small mu" style="margin:-2px 0 10px">📅 <b class="cap" style="color:var(--tx)">${fDay(r.date)}</b>${r.time ? ' · ' + esc(r.time) + ' h' : ''}</div>` : ''}
    ${items.length - known ? `<p class="tiny mu" style="margin-bottom:10px">Los que no reconozco entran como <b>invitados</b>. Si alguno es de la peña con otro nombre, elígelo en su lista: me lo apunto y la próxima vez lo reconozco solo.</p>` : ''}
    <p class="tiny mu" style="margin-bottom:8px">Toca 🧤 para marcar o quitar porteros: se ponen uno en cada equipo.</p>
    ${items.map((it, i) => `<div class="wa-row ${it.key ? '' : 'new'}" data-i="${i}"><button class="wa-gk ${it.gk ? 'on' : ''}" type="button">🧤</button>
      <div style="flex:1;min-width:0"><div class="wa-n">${i + 1}. ${esc(it.name)} ${it.key ? '<span class="ok tiny">✓</span>' : '<span class="gold tiny">nuevo</span>'}</div>
        ${it.key && sanctionOf(it.key) ? `<div class="tiny" style="color:var(--bad);font-weight:700;margin-bottom:4px">⛔ Sancionado hasta el ${esc(fDate(sanctionOf(it.key), { day:'numeric', month:'short' }))}</div>` : ''}
        ${it.key && debtOf(it.key) ? `<div class="tiny gold" style="font-weight:700;margin-bottom:4px">⚠️ Debe ${debtOf(it.key).toLocaleString('es-ES')} € de multas</div>` : ''}${sel(it)}</div></div>`).join('')}
    ${r.reservas.length ? `<div class="alert info" style="margin-top:10px">⏳ <span><b>Reservas</b> (no entran): ${r.reservas.map(x => esc(x.name)).join(', ')}</span></div>` : ''}
    ${r.bajas.length ? `<div class="alert red" style="margin-top:10px">❌ <span><b>Bajas:</b> ${r.bajas.map(x => esc(x.name)).join(', ')}<br><span class="tiny">Saldrán en la convocatoria de la web.</span></span></div>` : ''}
    <div class="sheet-foot"><button class="btn primary full" id="wa-go">⚽ Hacer equipos</button></div>`);
  b.addEventListener('click', e => { const g = e.target.closest('.wa-gk'); if (g) g.classList.toggle('on'); });
  b.addEventListener('change', e => { const s = e.target.closest('.wa-sel'); if (s) s.closest('.wa-row').classList.toggle('new', s.value.startsWith('__')); });
  $('#wa-go', b).onclick = async () => {
    const upd = {}, keys = [], gks = new Set(), act = activeSeason(); let nNew = 0;
    $$('.wa-row', b).forEach(row => {
      const it = items[+row.dataset.i], v = $('select', row).value, gk = $('.wa-gk', row).classList.contains('on'); let k = v;
      if (v === '__skip') return;
      if (v === '__guest' || v === '__member'){ k = newKey('players'); nNew++;
        upd['players/' + k] = { name: it.name, pos: gk ? 'Portero' : 'Centrocampista', pay:'pendiente', createdAt: Date.now(), ...(v === '__guest' ? { rol:'invitado' } : {}) };
        if (v === '__member' && act?.roster) upd[`seasons/${act._key}/roster/${k}`] = true; }
      else if (matchName(it.name) !== k){ // nombre distinto en WhatsApp: se guarda como apodo
        const al = String(S.players[k]?.alias || '').split(',').map(x => x.trim()).filter(Boolean);
        if (!al.some(a => norm(a) === norm(it.name))){ al.push(it.name); upd[`players/${k}/alias`] = al.join(', '); } }
      if (keys.includes(k)) return; keys.push(k); if (gk) gks.add(k);
    });
    if (keys.length < 2){ toast('⚠️ Hacen falta al menos 2 jugadores'); return; }
    $('#wa-go', b).disabled = true;
    try { if (Object.keys(upd).length) await dbUpdate(upd); } catch (e){ toast('⚠️ ' + e.message, 4000); $('#wa-go', b).disabled = false; return; }
    const B = UI.builder; B.sel = new Set(keys); B.gk = gks; if (r.date) B.date = r.date; if (r.time) B.time = r.time;
    B.bajas = r.bajas.map(x => { const k = matchName(x.name); return k ? pName(k) : x.name; });
    if (S.activeMatch?.scheduled) B.editing = true;
    [B.A, B.B] = makeTeams(keys, B.method); B.capA = pickCap(B.A); B.capB = pickCap(B.B); B.built = true;
    closeAllSheets(); UI.partidosTab = 'nuevo'; if (location.hash !== '#/partidos') location.hash = '#/partidos'; render(true);
    toast(`✅ ${keys.length} convocados${nNew ? ` · ${nNew} nuevo${nNew > 1 ? 's' : ''}` : ''}`, 3000);
  };
}

// ── 2. LOGROS ───────────────────────────────────────────────────
const ACH = [
  ['gol1','⚽','Primer gol','Marcar un gol'], ['doblete','✌️','Doblete','2 goles en un partido'], ['hat','🎩','Hat-trick','3 goles en un partido'],
  ['poker','🃏','Póker','4 goles en un partido'], ['gol10','🔟','10 goles','10 goles en total'], ['gol25','👟','25 goles','25 goles en total'],
  ['gol50','🥇','50 goles','50 goles en total'], ['asis10','🅰️','Asistente','10 asistencias'], ['mvp1','⭐','Primer MVP','Ser MVP de un partido'],
  ['mvp5','🌟','Estrella','5 veces MVP'], ['pj10','🏃','Habitual','10 partidos'], ['pj50','🏅','Veterano','50 partidos'], ['pj100','💯','Centenario','100 partidos'],
  ['racha3','🔥','En racha','3 victorias seguidas'], ['racha5','🚀','Imparable','5 victorias seguidas'], ['invicto','🛡️','Invicto','8 partidos seguidos sin perder'],
  ['fijo','📅','El Fijo','10 jornadas seguidas sin faltar'], ['muro','🧱','El Muro','Portero: 3 porterías a cero'], ['paliza','💥','Paliza','Ganar por 5 goles o más'],
  ['cap5','🎖️','Capitán','Capitán 5 veces'], ['limpio','😇','Caballero','20 partidos seguidos sin tarjeta'], ['campeon','🏆','Campeón','Ganar una temporada'],
].map(([id, i, n, d]) => ({ id, i, n, d }));
// Logros de k contando los partidos hasta la posición "end" (incluida) de la lista de todos los partidos
function achOf(k, end){
  const ms = allMatches(); if (end == null) end = ms.length - 1;
  const mk = 'ach|' + k + '|' + end; if (memo.has(mk)) return memo.get(mk);
  const car = career(k), all = blank(); ms.forEach(m => addMatch(all, m, k));
  const t = blank(); for (const f of Object.keys(t)) if (f !== 'form') t[f] = Math.max(0, car[f] - all[f]); // lo metido a mano al empezar temporada
  let maxG = 0, w = 0, bw = 0, u = 0, bu = 0, att = 0, ba = 0, big = 0, nc = 0, bnc = 0;
  ms.slice(0, end + 1).forEach(m => { const sd = sideOf(m, k); if (!sd){ att = 0; return; }
    addMatch(t, m, k); ba = Math.max(ba, ++att); maxG = Math.max(maxG, +(m.goalScorers?.[k] || 0));
    const r = sideRes(m, sd); w = r === 'V' ? w + 1 : 0; u = r !== 'D' ? u + 1 : 0; bw = Math.max(bw, w); bu = Math.max(bu, u);
    if (r === 'V') big = Math.max(big, Math.abs((+m.scoreA || 0) - (+m.scoreB || 0)));
    nc = (+(m.yellowCards?.[k] || 0) + +(m.redCards?.[k] || 0)) ? 0 : nc + 1; bnc = Math.max(bnc, nc); });
  const ok = { gol1: t.goals >= 1, doblete: maxG >= 2, hat: maxG >= 3, poker: maxG >= 4, gol10: t.goals >= 10, gol25: t.goals >= 25, gol50: t.goals >= 50,
    asis10: t.assists >= 10, mvp1: t.mvp >= 1, mvp5: t.mvp >= 5, pj10: t.played >= 10, pj50: t.played >= 50, pj100: t.played >= 100,
    racha3: bw >= 3, racha5: bw >= 5, invicto: bu >= 8, fijo: ba >= 10, muro: person(k).pos === 'Portero' && t.clean >= 3, paliza: big >= 5,
    cap5: t.captained >= 5, limpio: bnc >= 20, campeon: seasonsArr().some(s => s.endDate && s.table?.[0]?.key === k) };
  const res = new Set(ACH.filter(a => ok[a.id]).map(a => a.id)); memo.set(mk, res); return res;
}
function newAch(m){ // logros que se estrenan en este partido
  const i = allMatches().findIndex(x => x._key === m._key); if (i < 0) return [];
  const out = []; [...(m.teamA?.players || []), ...(m.teamB?.players || [])].forEach(k => { const now = achOf(k, i), before = achOf(k, i - 1);
    ACH.forEach(a => { if (a.id !== 'campeon' && now.has(a.id) && !before.has(a.id)) out.push({ k, a }); }); });
  return out;
}

// ── 3. CRÓNICA AUTOMÁTICA ───────────────────────────────────────
function cronica(m){
  const c = cfg(), A = teamInfo(m, 'A'), B = teamInfo(m, 'B'), sA = +m.scoreA || 0, sB = +m.scoreB || 0;
  const s = m.seasonId ? seasonObj(m.seasonId) : null, sms = matchesOf(s), j = sms.findIndex(x => x._key === m._key) + 1;
  let seed = hashStr(m._key || 'x'); const pick = a => a[(seed = (seed * 31 + 7) % 2147483647) % a.length];
  const W = m.winner === 'A' ? A : m.winner === 'B' ? B : null, L = W === A ? B : W ? A : null;
  const hi = Math.max(sA, sB), lo = Math.min(sA, sB), d = hi - lo, N = k => `*${pName(k)}*`;
  const evs = Object.values(m.events || {}).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  let behind = 0; if (W && evs.length){ let a = 0, b = 0; evs.forEach(e => { e.side === 'A' ? a++ : b++; behind = Math.max(behind, W === A ? b - a : a - b); }); }
  const goals = Object.entries(m.goalScorers || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const title = !W ? (hi === 0 ? pick(['Empate a nada', 'Partido cerrojo', 'Ceros en el marcador']) : pick(['Reparto de puntos', 'Nadie se rinde', 'Tablas en el marcador']))
    : behind > 0 ? pick(['¡Remontada!', 'Remontada de las que se recuerdan', '¡Qué vuelta le dieron!'])
    : d >= 5 ? pick(['¡Paliza!', 'Exhibición total', 'Baile en toda regla'])
    : d === 1 ? pick(['Victoria por la mínima', 'Sufrido hasta el final', 'Tres puntos de infarto'])
    : pick(['Victoria con autoridad', 'Triunfo merecido', 'Sin discusión']);
  const out = [`📰 *${title.toUpperCase()}*`, `_${c.name}${j ? ` · Jornada ${j}` : ''} · ${fDay(m.date)}_`, ''];
  out.push(!W ? (hi === 0 ? `El ${A.name} y el ${B.name} no pasaron del 0-0 en un partido en el que mandaron las defensas.`
        : pick([`El ${A.name} y el ${B.name} firmaron un ${sA}-${sB} en un partido que pudo caer de cualquier lado.`, `Empate ${sA}-${sB} entre el ${A.name} y el ${B.name}, igualado de principio a fin.`]))
    : behind > 0 ? `El ${W.name} llegó a ir perdiendo de ${behind}, pero sacó el orgullo y acabó ganando ${hi}-${lo} al ${L.name}.`
    : d >= 5 ? pick([`El ${W.name} le pasó por encima al ${L.name}: ${hi}-${lo} y para casa.`, `Lo del ${W.name} fue un rodillo: ${hi}-${lo} a un ${L.name} que no supo por dónde le venían.`])
    : d === 1 ? pick([`El ${W.name} se llevó el partido por la mínima (${hi}-${lo}) ante un ${L.name} que lo intentó hasta el final.`, `Partido apretado que cayó del lado del ${W.name}: ${hi}-${lo} al ${L.name}.`])
    : pick([`El ${W.name} se impuso ${hi}-${lo} al ${L.name} sin pasar demasiados apuros.`, `Victoria clara del ${W.name}, que ganó ${hi}-${lo} al ${L.name}.`]));
  const big = goals.filter(([, n]) => n >= 2), rest = goals.filter(([, n]) => n === 1).map(([k]) => N(k)), gl = [];
  big.forEach(([k, n]) => gl.push(n >= 4 ? `${N(k)} se salió con ${n} goles 🤯` : n === 3 ? `${N(k)} firmó un hat-trick 🎩` : `${N(k)} hizo doblete`));
  if (rest.length) gl.push(`${big.length ? 'también ' : ''}${rest.length > 1 ? 'marcaron' : 'marcó'} ${listY(rest)}`);
  if (gl.length) out.push(gl.join(', ').replace(/^[a-z]/, x => x.toUpperCase()) + '.');
  if (m.pred != null && W){ const pw = m.winner === 'A' ? m.pred : 1 - m.pred; if (pw <= .4) out.push(`🔮 ¡Sorpresa! El pronóstico solo le daba un ${Math.round(pw * 100)}% al ${W.name}.`); else if (pw >= .62) out.push(`🔮 Se cumplió el pronóstico: el ${W.name} era favorito (${Math.round(pw * 100)}%).`); }
  if (m.nota) out.push('', `📝 ${m.nota}`);
  const dec = W && d === 1 ? [...evs].reverse().find(e => e.side === m.winner && e.k) : null;
  if (dec) out.push(`El gol decisivo fue de ${N(dec.k)}${dec.min ? ` en el minuto ${dec.min}` : ''}${dec.a ? `, a pase de ${N(dec.a)}` : ''}.`);
  const as = Object.entries(m.assists || {}).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1])[0];
  if (as) out.push(`${N(as[0])} repartió ${as[1]} asistencias.`);
  [[A, sB], [B, sA]].forEach(([T, ag]) => { const g = T.players.find(k => person(k).pos === 'Portero'); if (g && !ag) out.push(`Portería a cero para ${N(g)} 🧤.`); });
  const reds = Object.keys(m.redCards || {}), yel = Object.keys(m.yellowCards || {});
  if (reds.length) out.push(`🟥 Roja para ${listY(reds.map(N))}.`); else if (yel.length >= 2) out.push(`🟨 El árbitro sacó ${yel.length} amarillas.`);
  if (m.mvp) out.push('', `⭐ MVP: ${N(m.mvp)}. ${pick(['Elige la primera ronda 🍻', 'Hoy se le invita 🍻', 'Que lo apunten en el bar 🍻'])}`);
  if (sms[sms.length - 1]?._key === m._key){
    const t = table(s), prev = prevPositions(s);
    if (t[0]) out.push('', prev && prev[t[0]._key] !== 1 ? `🔝 ${N(t[0]._key)} es el nuevo líder con ${t[0].pts} puntos.`
      : `🔝 ${N(t[0]._key)} sigue líder con ${t[0].pts} puntos${!t[1] ? '' : t[0].pts === t[1].pts ? `, empatado con ${pName(t[1]._key)}` : `, ${plural(t[0].pts - t[1].pts, 'punto')} por delante de ${pName(t[1]._key)}`}.`);
    const hot = (W ? W.players : []).map(k => [k, streak(k, s)]).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1])[0];
    if (hot) out.push(`🔥 ${N(hot[0])} lleva ${hot[1]} victorias seguidas.`);
  }
  if (allMatches().slice(-1)[0]?._key === m._key) [...A.players, ...B.players].forEach(k => { const o = ovr(k), tr = ovrTrend(k); if (o >= 80 && o - tr < 80) out.push(`🥇 ${N(k)} sube a cromo de oro (media ${o}).`); });
  const na = newAch(m); if (na.length) out.push('', '🏅 *Logros nuevos*', ...na.slice(0, 8).map(x => `${x.a.i} ${pName(x.k)}: ${x.a.n}`));
  out.push('', `👉 ${location.origin}`);
  return out.join('\n');
}
const waHtml = t => esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|\s)_([^_\n]+)_/g, '$1<i class="mu">$2</i>').replace(/\n/g, '<br>');
ACT.cronicaShow = k => { if (!S.matches[k]) return; const txt = cronica({ ...S.matches[k], _key:k });
  const b = openSheet('📰 Crónica', `<div class="card cron">${waHtml(txt)}</div>
    <div class="row2"><button class="btn wa" id="cr-wa">📲 Al grupo</button><button class="btn ghost" id="cr-cp">📋 Copiar</button></div>`);
  $('#cr-wa', b).onclick = () => wa(txt);
  $('#cr-cp', b).onclick = async () => { try { await navigator.clipboard.writeText(txt); toast('📋 Copiada'); } catch { toast('⚠️ No se pudo copiar'); } }; };

// ── 4. CARA A CARA ──────────────────────────────────────────────
ACT.h2h = k => {
  const ps = everyone().filter(p => p._key !== k && career(p._key).played > 0);
  const b = openSheet(`⚔️ ${esc(pName(k))} cara a cara`, `<select class="inp" id="h2-sel"><option value="">Elige contra quién…</option>${ps.map(p => `<option value="${esc(p._key)}">${esc(p.name)}</option>`).join('')}</select><div id="h2-out" style="margin-top:12px"></div>`);
  $('#h2-sel', b).onchange = () => { const o = $('#h2-sel', b).value; $('#h2-out', b).innerHTML = o ? h2hHtml(k, o) : ''; };
};
function h2hHtml(a, o){
  const ms = allMatches().filter(m => sideOf(m, a) && sideOf(m, o));
  if (!ms.length) return `<div class="empty"><div class="i">🤷</div><p>Nunca han coincidido en un partido.</p></div>`;
  const same = ms.filter(m => sideOf(m, a) === sideOf(m, o)), vs = ms.filter(m => sideOf(m, a) !== sideOf(m, o));
  const rec = l => l.reduce((r, m) => { r[sideRes(m, sideOf(m, a))]++; return r; }, { V:0, E:0, D:0 });
  const gl = (l, k) => l.reduce((s, m) => s + +(m.goalScorers?.[k] || 0), 0), rv = rec(vs), rs = rec(same);
  const face = k => `<div style="flex:1;min-width:0">${ava({ ...person(k), _key:k }, 56)}<div style="font-weight:800;margin-top:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(pName(k))}</div></div>`;
  const verdict = !vs.length ? '' : rv.V > rv.D ? `😎 <b>${esc(pName(a))}</b> manda en este duelo` : rv.V < rv.D ? `😈 <b>${esc(pName(o))}</b> es su bestia negra` : '⚖️ Duelo igualadísimo';
  return `<div class="card center" style="display:flex;align-items:center;gap:8px">${face(a)}
      <div><div style="font-family:var(--fd);font-size:42px;line-height:1;white-space:nowrap"><span class="ok">${rv.V}</span><span class="mu" style="font-size:24px"> · ${rv.E} · </span><span style="color:var(--bad)">${rv.D}</span></div><div class="tiny mu">${vs.length ? plural(vs.length, 'duelo') : 'sin duelos'}</div></div>${face(o)}</div>
    ${verdict ? `<div class="alert info">${verdict}</div>` : ''}
    <div class="card" style="padding:4px 14px">
      ${vs.length ? `<div class="trow" style="padding:9px 0"><span style="width:26px;font-size:18px">⚽</span><span class="nm">Goles en sus duelos<div class="tiny mu" style="font-weight:500">${esc(pName(a))} ${gl(vs, a)} · ${esc(pName(o))} ${gl(vs, o)}</div></span></div>` : ''}
      <div class="trow" style="padding:9px 0"><span style="width:26px;font-size:18px">🤝</span><span class="nm">Juntos en el mismo equipo<div class="tiny mu" style="font-weight:500">${same.length ? `${plural(same.length, 'partido')} · ${rs.V}V ${rs.E}E ${rs.D}D · ganan el ${pct(rs.V, same.length)}%` : 'Nunca han jugado juntos'}</div></span></div></div>`;
}

// ── 5. IMÁGENES (utilidades comunes) ────────────────────────────
async function baseCanvas(W, H){
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  try { await Promise.all([document.fonts.load('100px "Bebas Neue"'), document.fonts.load('700 40px Inter'), document.fonts.load('800 40px Inter')]); } catch {}
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#300b10'); g.addColorStop(.55, '#170709'); g.addColorStop(1, '#0c0809'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = .08; x.fillStyle = '#e2272f'; for (let i = 0; i < W; i += 136) x.fillRect(i, 0, 68, H); x.globalAlpha = 1; x.textAlign = 'center';
  return { cv, x };
}
const loadImg = src => new Promise(r => { if (!src) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
function glowAt(x, cx, cy, r, a = .3){ const g = x.createRadialGradient(cx, cy, 10, cx, cy, r); g.addColorStop(0, `rgba(245,194,43,${a})`); g.addColorStop(1, 'rgba(245,194,43,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
async function logoAt(x, cx, cy, r){ const img = await loadImg('/logo.jpg?v=32'); if (!img) return;
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip(); x.drawImage(img, cx - r, cy - r, r * 2, r * 2); x.restore();
  x.lineWidth = Math.max(4, r / 14); x.strokeStyle = '#f5c22b'; x.beginPath(); x.arc(cx, cy, r + 2, 0, Math.PI * 2); x.stroke(); }
async function faceAt(x, k, cx, cy, r, ring = '#f5c22b'){
  const p = person(k), img = await loadImg(p.photo);
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.closePath();
  if (img){ x.clip(); const s = Math.max(2 * r / img.width, 2 * r / img.height); x.drawImage(img, cx - img.width * s / 2, cy - img.height * s / 2, img.width * s, img.height * s); }
  else { x.fillStyle = '#241216'; x.fill(); x.fillStyle = AV_COLORS[hashStr(k) % AV_COLORS.length]; x.font = `${Math.round(r * .95)}px ${CFD}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText((p.name || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(), cx, cy + r * .06); x.textBaseline = 'alphabetic'; }
  x.restore(); x.lineWidth = Math.max(3, r / 12); x.strokeStyle = ring; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
}
async function footAt(x, W, H){ if (await sponsorStrip(x, W, H)) return; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.4)'; x.font = `600 24px ${CFB}`; x.fillText(location.host || '3tiemposfc.es', W / 2, H - 30); }
async function headAt(x, W, sub){ await logoAt(x, 104, 104, 56); const c = cfg();
  x.textAlign = 'left'; x.fillStyle = '#f5c22b'; x.font = `800 28px ${CFB}`; x.fillText(c.name.toUpperCase(), 186, 96, W - 230);
  x.fillStyle = '#a7959a'; x.font = `600 26px ${CFB}`; x.fillText(sub, 186, 134, W - 230); x.textAlign = 'center'; }

// ── 6. JUGADOR DE LA JORNADA (imagen del MVP en su cromo) ───────
async function mvpCanvas(m){
  const k = m.mvp, W = 1080, H = 1350, { cv, x } = await baseCanvas(W, H), p = person(k);
  const s = m.seasonId ? seasonObj(m.seasonId) : null, j = matchesOf(s).findIndex(q => q._key === m._key) + 1;
  glowAt(x, W / 2, 700, 640, .38);
  await headAt(x, W, (j ? `Jornada ${j} · ` : '') + fDay(m.date));
  x.fillStyle = '#fff'; x.font = `108px ${CFD}`; x.fillText('JUGADOR DE LA JORNADA', W / 2, 290, W - 70);
  const cw = 600, ch = 820, X0 = (W - cw) / 2, Y0 = 340, ink = '#2b1d00';
  const g = x.createLinearGradient(X0, Y0, X0 + cw, Y0 + ch); g.addColorStop(0, '#fff3b0'); g.addColorStop(.45, '#f5c22b'); g.addColorStop(1, '#a77d07');
  x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 50; x.shadowOffsetY = 18; rrect(x, X0, Y0, cw, ch, 48, g); x.shadowColor = 'transparent';
  x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.7)'; x.stroke();
  x.fillStyle = ink; x.textAlign = 'center'; x.font = `128px ${CFD}`; x.fillText(String(ovr(k)), X0 + 105, Y0 + 150);
  x.font = `44px ${CFD}`; x.fillText(POS_AB[p.pos] || 'MED', X0 + 105, Y0 + 198);
  x.font = `60px ${CFB}`; x.fillText('⭐', X0 + 105, Y0 + 280);
  await faceAt(x, k, X0 + cw / 2 + 60, Y0 + 260, 185, 'rgba(43,29,0,.5)');
  x.fillStyle = ink; x.font = `96px ${CFD}`; x.fillText(String(p.name || '').toUpperCase(), W / 2, Y0 + 565, cw - 60);
  x.fillStyle = 'rgba(43,29,0,.35)'; x.fillRect(X0 + 60, Y0 + 588, cw - 120, 3);
  const sd = sideOf(m, k), r = sd ? sideRes(m, sd) : '', mine = sd === 'B' ? `${m.scoreB}-${m.scoreA}` : `${m.scoreA}-${m.scoreB}`, gk = p.pos === 'Portero';
  const cells = [[gk ? String(+(sd === 'A' ? m.scoreB : m.scoreA) || 0) : String(+(m.goalScorers?.[k] || 0)), gk ? 'ENCAJADOS' : 'GOLES'],
    [String(+(m.assists?.[k] || 0)), 'ASIST.'], [mine, r === 'V' ? 'VICTORIA' : r === 'E' ? 'EMPATE' : 'DERROTA'], [String(career(k).mvp), 'MVP TOTAL']];
  cells.forEach(([v, l], i) => { const cx = X0 + 75 + i * (cw - 150) / 3; x.fillStyle = ink; x.font = `78px ${CFD}`; x.fillText(v, cx, Y0 + 685); x.font = `800 20px ${CFB}`; x.fillText(l, cx, Y0 + 718); });
  x.fillStyle = 'rgba(43,29,0,.6)'; x.font = `700 24px ${CFB}`; x.fillText(cfg().name.toUpperCase(), W / 2, Y0 + 785, cw - 80);
  await footAt(x, W, H); return cv;
}
ACT.mvpImg = async k => { const m = S.matches[k]; if (!m?.mvp) return; toast('🖼️ Preparando la imagen…', 1500);
  await showCanvas(await mvpCanvas({ ...m, _key:k }), '⭐ Jugador de la jornada', `mvp-${m.date || today()}.png`); };

// ── 7. EQUIPO DEL MES ───────────────────────────────────────────
function teamOfMonth(ym){
  const ms = allMatches().filter(m => (m.date || '').startsWith(ym)); if (!ms.length) return null;
  const sc = {};
  ms.forEach(m => ['A', 'B'].forEach(sd => ((sd === 'A' ? m.teamA?.players : m.teamB?.players) || []).forEach(k => {
    const r = sideRes(m, sd), o = sc[k] ||= { k, n:0, s:0, g:0, a:0, mvp:0, v:0 }, against = +(sd === 'A' ? m.scoreB : m.scoreA) || 0, g = +(m.goalScorers?.[k] || 0), a = +(m.assists?.[k] || 0);
    o.n++; o.g += g; o.a += a; if (m.mvp === k) o.mvp++; if (r === 'V') o.v++;
    o.s += (r === 'V' ? 3 : r === 'E' ? 1 : 0) + g * .8 + a * .5 + (m.mvp === k ? 2 : 0) + (person(k).pos === 'Portero' ? Math.max(0, 2 - against * .4) : 0); })));
  const minN = Math.max(1, Math.ceil(ms.length / 2));
  const list = Object.values(sc).filter(o => o.n >= minN && S.players[o.k]).map(o => ({ ...o, score: o.s / o.n * (.75 + .25 * o.n / ms.length) })).sort((a, b) => b.score - a.score);
  const gk = list.find(o => person(o.k).pos === 'Portero') || null, order = { Defensa:0, Centrocampista:1, Delantero:2 };
  const field = list.filter(o => o !== gk).slice(0, gk ? 6 : 7).sort((a, b) => (order[person(a.k).pos] ?? 1) - (order[person(b.k).pos] ?? 1));
  return { ms, gk, field, best: list[0] };
}
function tomHtml(){
  const months = [...new Set(allMatches().map(m => (m.date || '').slice(0, 7)).filter(Boolean))].sort().reverse();
  if (!months.length) return '';
  if (!months.includes(UI.tom)) UI.tom = months[0];
  const t = teamOfMonth(UI.tom); if (!t) return '';
  const row = (o, tag) => `<div class="rk" data-act="profile" data-arg="${esc(o.k)}"><span class="p" style="font-size:12px;width:34px;color:var(--gold)">${tag}</span>${ava({ ...person(o.k), _key:o.k }, 34)}
    <div style="flex:1;min-width:0"><b>${esc(pName(o.k))}</b>${o === t.best ? ' <span class="bdg warn" style="padding:1px 6px;font-size:9px">MEJOR DEL MES</span>' : ''}<div class="tiny mu">${plural(o.n, 'partido')} · ${o.v}V · ${o.g} goles${o.mvp ? ` · ${o.mvp}⭐` : ''}</div></div></div>`;
  return `<div class="h2">🌟 Equipo del mes <select class="sel" style="margin-left:auto" data-change="tom">${months.map(x => `<option value="${x}" ${x === UI.tom ? 'selected' : ''}>${monthName(x)}</option>`).join('')}</select></div>
    <p class="tiny mu" style="margin:-4px 0 8px">Los 7 mejores de ${plural(t.ms.length, 'partido')} del mes: puntos, goles, asistencias, MVP y porterías a cero.</p>
    ${t.gk ? row(t.gk, 'POR') : ''}${t.field.map(o => row(o, POS_AB[person(o.k).pos] || 'MED')).join('')}
    <button class="btn gold full sm" style="margin-top:4px" data-act="tomImg">🖼️ Imagen del equipo del mes</button>`;
}
async function tomCanvas(ym){
  const t = teamOfMonth(ym), W = 1080, H = 1350, { cv, x } = await baseCanvas(W, H);
  await headAt(x, W, plural(t.ms.length, 'partido') + ' jugados');
  x.fillStyle = '#fff'; x.font = `104px ${CFD}`; x.fillText('EQUIPO DEL MES', W / 2, 282); x.fillStyle = '#f5c22b'; x.font = `56px ${CFD}`; x.fillText(monthName(ym).toUpperCase(), W / 2, 340);
  const PX = 70, PY = 380, PW = W - 140, PH = hasSponsors() ? 810 : 880;
  const g = x.createLinearGradient(0, PY, 0, PY + PH); g.addColorStop(0, '#14321c'); g.addColorStop(1, '#0d2414'); rrect(x, PX, PY, PW, PH, 36, g);
  x.save(); x.clip(); x.fillStyle = 'rgba(255,255,255,.035)'; for (let i = 0; i < 8; i += 2) x.fillRect(PX, PY + i * PH / 8, PW, PH / 8); x.restore();
  x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 4; x.strokeRect(PX + 30, PY + 30, PW - 60, PH - 60);
  x.beginPath(); x.moveTo(PX + 30, PY + PH / 2); x.lineTo(PX + PW - 30, PY + PH / 2); x.stroke(); x.beginPath(); x.arc(W / 2, PY + PH / 2, 90, 0, Math.PI * 2); x.stroke();
  x.strokeRect(W / 2 - 170, PY + PH - 30 - 130, 340, 130); x.strokeRect(W / 2 - 170, PY + 30, 340, 130);
  const f = t.field, rows = f.length >= 7 ? [3, 3, 1] : f.length === 6 ? [2, 3, 1] : [f.length];
  const ys = (rows.length === 1 ? [PY + PH * .45] : [PY + PH * .67, PY + PH * .405, PY + PH * .15]).slice(0, rows.length); let idx = 0; const spots = [];
  rows.forEach((n, ri) => { for (let i = 0; i < n && idx < f.length; i++, idx++) spots.push([f[idx], PX + PW * (i + 1) / (n + 1), ys[ri]]); });
  if (t.gk) spots.push([t.gk, W / 2, PY + PH - 125]);
  for (const [o, cx, cy] of spots){ await faceAt(x, o.k, cx, cy - 18, 66, o === t.best ? '#f5c22b' : 'rgba(255,255,255,.85)');
    rrect(x, cx - 100, cy + 56, 200, 44, 22, 'rgba(0,0,0,.65)'); x.fillStyle = '#fff'; x.font = `800 25px ${CFB}`; x.textAlign = 'center'; x.fillText(pName(o.k), cx, cy + 87, 184); }
  await footAt(x, W, H); return cv;
}
ACT.tomImg = async () => { if (!UI.tom) return; toast('🖼️ Preparando la imagen…', 1500); await showCanvas(await tomCanvas(UI.tom), '🌟 Equipo del mes', `equipo-del-mes-${UI.tom}.png`); };

// ── 8. SALÓN DE LA FAMA ─────────────────────────────────────────
PAGES.fama = () => {
  const ms = allMatches(); let h = `<div class="h1">Salón de la Fama</div><p class="mu small" style="margin:-6px 0 14px">Los récords de siempre, sumando todas las temporadas.</p>`;
  if (ms.length < 2) return h + `<div class="empty"><div class="i">🏛️</div><p>Aún no hay partidos suficientes.</p></div>`;
  const ppl = everyone().map(p => ({ ...p, c: career(p._key) })).filter(p => p.c.played > 0);
  const top = (f, filt = () => true) => [...ppl].filter(filt).sort((a, b) => f(b) - f(a) || b.c.played - a.c.played)[0];
  const rec = (i, t, k, v, d, mk) => k ? `<div class="wall g" data-act="${mk ? 'matchDetail' : 'profile'}" data-arg="${esc(mk || k)}" style="cursor:pointer"><div class="e">${i}</div>
    <div style="flex:1;min-width:0"><div class="t">${t}</div><div class="n">${esc(pName(k))}${inv(k)}</div><div class="d">${d}</div></div>${ava({ ...person(k), _key:k }, 38)}<div class="s">${v}</div></div>` : '';
  const g = top(p => p.c.goals), pj = top(p => p.c.played), v = top(p => p.c.wins), mv = top(p => p.c.mvp), as = top(p => p.c.assists);
  const gk = top(p => p.c.clean, p => p.pos === 'Portero'), minN = Math.max(5, Math.ceil(ms.length / 4)), pv = top(p => p.c.wins / p.c.played, p => p.c.played >= minN);
  h += `<div class="h2">👑 Leyendas</div>`
    + (g?.c.goals ? rec('⚽', 'Máximo goleador histórico', g._key, g.c.goals, `${(g.c.goals / g.c.played).toFixed(2)} goles por partido`) : '')
    + (as?.c.assists ? rec('🅰️', 'Más asistencias', as._key, as.c.assists, 'asistencias en total') : '')
    + (mv?.c.mvp ? rec('⭐', 'Más veces MVP', mv._key, mv.c.mvp, 'veces MVP') : '')
    + rec('🏃', 'Más partidos jugados', pj._key, pj.c.played, `de ${ms.length} jugados por la peña`)
    + rec('🏆', 'Más victorias', v._key, v.c.wins, `${pct(v.c.wins, v.c.played)}% de sus partidos`)
    + (pv ? rec('📈', 'Mejor % de victorias', pv._key, pct(pv.c.wins, pv.c.played) + '%', `mínimo ${minN} partidos`) : '')
    + (gk?.c.clean ? rec('🧱', 'Más porterías a cero', gk._key, gk.c.clean, `${(gk.c.conceded / gk.c.played).toFixed(1)} encajados por partido`) : '');
  const titles = {}; seasonsArr().filter(s => s.endDate && s.table?.[0]?.key).forEach(s => titles[s.table[0].key] = (titles[s.table[0].key] || 0) + 1);
  const tt = Object.entries(titles).sort((a, b) => b[1] - a[1])[0];
  if (tt) h += rec('🥇', 'Más ligas ganadas', tt[0], tt[1], plural(tt[1], 'temporada') + ' campeón');
  // rachas
  let bw = null, bu = null;
  ppl.forEach(p => { let w = 0, u = 0; ms.forEach(m => { const sd = sideOf(m, p._key); if (!sd) return; const r = sideRes(m, sd);
    w = r === 'V' ? w + 1 : 0; u = r !== 'D' ? u + 1 : 0;
    if (!bw || w > bw.n) bw = { k:p._key, n:w, m }; if (!bu || u > bu.n) bu = { k:p._key, n:u, m }; }); });
  h += `<div class="h2">🔥 Rachas</div>` + (bw?.n >= 2 ? rec('🔥', 'Más victorias seguidas', bw.k, bw.n, `la consiguió el ${fDate(bw.m.date)}`) : '')
    + (bu?.n >= 3 ? rec('🛡️', 'Más partidos seguidos sin perder', bu.k, bu.n, `hasta el ${fDate(bu.m.date)}`) : '');
  // partidos
  const bg = []; ms.forEach(m => Object.entries(m.goalScorers || {}).forEach(([k, n]) => bg.push({ k, n:+n, m }))); bg.sort((a, b) => b.n - a.n);
  const big = [...ms].sort((a, b) => Math.abs(b.scoreA - b.scoreB) - Math.abs(a.scoreA - a.scoreB))[0], most = [...ms].sort((a, b) => (b.scoreA + b.scoreB) - (a.scoreA + a.scoreB))[0];
  let fast = null, fastHat = null;
  ms.forEach(m => { const evs = Object.values(m.events || {}).filter(e => e.k && e.min != null).sort((a, b) => a.min - b.min);
    if (evs[0] && (!fast || evs[0].min < fast.min)) fast = { ...evs[0], m };
    const by = {}; evs.forEach(e => { (by[e.k] ||= []).push(e.min); });
    Object.entries(by).forEach(([k, mins]) => { if (mins.length >= 3 && (!fastHat || mins[2] < fastHat.min)) fastHat = { k, min: mins[2], m }; }); });
  const mrec = (i, t, v, d, m) => `<div class="wall g" data-act="matchDetail" data-arg="${esc(m._key)}" style="cursor:pointer"><div class="e">${i}</div><div style="flex:1;min-width:0"><div class="t">${t}</div><div class="n">${v}</div><div class="d">${d}</div></div></div>`;
  h += `<div class="h2">⚽ Partidos de leyenda</div>`
    + (bg[0]?.n > 1 ? rec('🎯', 'Más goles en un partido', bg[0].k, bg[0].n, fDay(bg[0].m.date), bg[0].m._key) : '')
    + (fastHat ? rec('⚡', 'Hat-trick más rápido', fastHat.k, fastHat.min + "'", `tercer gol en el minuto ${fastHat.min} · ${fDate(fastHat.m.date)}`, fastHat.m._key) : '')
    + (fast ? rec('⏱️', 'Gol más rápido', fast.k, (fast.min || 0) + "'", fDay(fast.m.date), fast.m._key) : '')
    + (big && big.scoreA !== big.scoreB ? mrec('💥', 'Mayor goleada', `${esc(teamInfo(big, 'A').name)} ${big.scoreA} – ${big.scoreB} ${esc(teamInfo(big, 'B').name)}`, fDay(big.date), big) : '')
    + (most ? mrec('🎆', 'Partido con más goles', `${most.scoreA + most.scoreB} goles`, `${most.scoreA} – ${most.scoreB} · ${fDay(most.date)}`, most) : '');
  const ach = ppl.filter(p => p.rol !== 'invitado').map(p => ({ p, n: achOf(p._key).size })).sort((a, b) => b.n - a.n).slice(0, 5);
  if (ach[0]?.n) h += `<div class="h2">🏅 Coleccionistas de logros</div>` + ach.map(({ p, n }, i) => `<div class="rk" data-act="profile" data-arg="${esc(p._key)}"><span class="p" style="${i < 3 ? 'color:var(--gold)' : ''}">${i + 1}</span>${ava(p, 34)}<div style="flex:1"><b>${esc(p.name)}</b></div><div class="v">${n}<span class="tiny mu">/${ACH.length}</span></div></div>`).join('');
  return h;
};

// ── 9. GALA DE PREMIOS DE TEMPORADA ─────────────────────────────
function seasonAwards(s){
  const t = table(s).filter(p => p.played > 0), ms = matchesOf(s), N = ms.length; if (!t.length) return [];
  const minH = Math.max(2, Math.ceil(N / 3)), reg = t.filter(p => p.played >= minH), ppg = p => p.pts / p.played;
  const best = (l, f) => [...l].sort((a, b) => f(b) - f(a) || b.played - a.played)[0];
  const gkAll = t.filter(p => p.pos === 'Portero'), gkMax = Math.max(0, ...gkAll.map(p => p.played)), gks = gkAll.filter(p => p.played >= Math.min(minH, gkMax));
  const aw = [], add = (i, n, k, d, fun = false) => { if (k) aw.push({ i, n, k, d, fun }); };
  add('🏆', 'Campeón', t[0]._key, `${t[0].pts} puntos en ${plural(t[0].played, 'partido')}`);
  const g = best(t, p => p.goals); if (g.goals) add('👟', 'Bota de Oro', g._key, `${g.goals} goles`);
  const mv = best(t, p => p.mvp); if (mv.mvp) add('⭐', 'Balón de Oro', mv._key, `${plural(mv.mvp, 'vez', 'veces')} MVP`);
  if (gks.length){ const z = [...gks].sort((a, b) => a.conceded / a.played - b.conceded / b.played)[0]; add('🧤', 'Trofeo Zamora', z._key, `${(z.conceded / z.played).toFixed(1)} goles encajados por partido`); }
  const as = best(t, p => p.assists); if (as.assists) add('🅰️', 'Rey de las asistencias', as._key, `${as.assists} asistencias`);
  const pl = best(t, p => p.played); add('💪', 'Pulmón de acero', pl._key, `${pl.played} de ${N} partidos`);
  if (reg.length){ const r = best(reg, ppg); add('📈', 'El más regular', r._key, `${ppg(r).toFixed(2)} puntos por partido`); }
  const all = allMatches(), firstIn = k => all.find(m => sideOf(m, k));
  const hasPast = all.some(m => m.seasonId !== s?._key && (m.date || '') < (ms[0]?.date || ''));
  const news = hasPast ? reg.filter(p => p.rol !== 'invitado' && firstIn(p._key)?.seasonId === s?._key) : [];
  if (news.length){ const r = best(news, ppg); add('🚀', 'Revelación', r._key, `en su primera temporada: ${r.pts} puntos`); }
  const pr = pairsOf(ms).filter(p => p.n >= Math.max(2, Math.ceil(N / 4))).sort((a, b) => pct(b.v, b.n) - pct(a.v, a.n) || b.n - a.n)[0];
  if (pr?.v) aw.push({ i:'🤝', n:'Dupla del año', k:pr.a, k2:pr.b, d:`${pr.v} victorias en ${pr.n} partidos juntos` });
  // los de risa
  const ros = players().filter(p => s?.roster ? s.roster[p._key] : stats(p._key, s).played > 0).map(p => ({ ...p, ...stats(p._key, s) })).sort((a, b) => a.played - b.played);
  if (ros[0] && N >= 4 && ros[0].played < N / 2) add('👻', 'El Fantasma', ros[0]._key, `solo vino a ${ros[0].played} de ${N} partidos`, true);
  if (gks.length > 1){ const z = [...gks].sort((a, b) => b.conceded / b.played - a.conceded / a.played)[0]; add('🧈', 'Manos de mantequilla', z._key, `${(z.conceded / z.played).toFixed(1)} goles encajados por partido`, true); }
  const cr = best(t, p => p.yellow + p.red * 2); if (cr.yellow + cr.red) add('🪓', 'El Carnicero', cr._key, `${plural(cr.yellow, 'amarilla')}${cr.red ? ` y ${plural(cr.red, 'roja')}` : ''}`, true);
  if (reg.length > 2){ const w = [...reg].sort((a, b) => ppg(a) - ppg(b))[0]; add('🐈‍⬛', 'El Gafe', w._key, `${ppg(w).toFixed(2)} puntos por partido`, true); }
  return aw;
}
const awName = a => a.k2 ? `${pName(a.k)} y ${pName(a.k2)}` : pName(a.k);
ACT.gala = sk => {
  const s = sk === '-' ? null : seasonObj(sk), aw = seasonAwards(s);
  if (!aw.length){ toast('Aún no hay partidos para dar premios'); return; }
  const live = s && !s.endDate, item = (a, i) => `<div class="wall ${a.fun ? 'v' : 'g'}" data-act="awardImg" data-arg="${esc(sk)}|${i}" style="cursor:pointer"><div class="e">${a.i}</div>
    <div style="flex:1;min-width:0"><div class="t">${esc(a.n)}</div><div class="n">${esc(awName(a))}</div><div class="d">${esc(a.d)}</div></div>
    ${ava({ ...person(a.k), _key:a.k }, 38)}${a.k2 ? `<div style="margin-left:-22px">${ava({ ...person(a.k2), _key:a.k2 }, 38)}</div>` : ''}</div>`;
  const b = openSheet(`🏅 Premios · ${esc(s?.name || 'Sin temporada')}`, `
    ${live ? `<div class="alert info">⏳ <span>La temporada sigue en juego: así quedarían los premios si acabara hoy.</span></div>` : ''}
    <button class="btn primary full" id="gl-go">🎬 Empezar la gala (de uno en uno)</button>
    <div id="gl-box"><div class="h2">🏆 Los premios</div>${aw.filter(a => !a.fun).map(a => item(a, aw.indexOf(a))).join('')}
    ${aw.some(a => a.fun) ? `<div class="h2">😂 Los otros premios</div>${aw.filter(a => a.fun).map(a => item(a, aw.indexOf(a))).join('')}` : ''}
    <p class="tiny mu center" style="margin:6px 0 10px">Toca un premio para sacar su imagen.</p>
    <button class="btn gold full" data-act="awardsImg" data-arg="${esc(sk)}">🖼️ Imagen con todos los premios</button></div>`);
  $('#gl-go', b).onclick = () => { let i = 0, shown = false; const box = $('#gl-box', b); $('#gl-go', b).remove();
    const step = () => { const a = aw[i];
      if (!a){ box.innerHTML = `<div class="center" style="padding:30px 0"><div style="font-size:60px">🍻</div><div style="font-family:var(--fd);font-size:30px;margin:8px 0">¡Y al tercer tiempo!</div><p class="mu small">Enhorabuena a todos los premiados.</p></div>
        <button class="btn gold full" data-act="awardsImg" data-arg="${esc(sk)}">🖼️ Imagen con todos los premios</button>`; confetti(); return; }
      box.innerHTML = `<div class="gala ${shown ? 'on' : ''}"><div class="gala-i">${a.i}</div><div class="gala-n">${esc(a.n)}</div>
        ${shown ? `<div class="gala-w">${ava({ ...person(a.k), _key:a.k }, 96)}${a.k2 ? ava({ ...person(a.k2), _key:a.k2 }, 96) : ''}</div><div class="gala-p">${esc(awName(a))}</div><div class="mu small">${esc(a.d)}</div>`
          : `<div class="gala-q">Y el premio es para…</div><div class="gala-dots"><i></i><i></i><i></i></div>`}
        <div class="tiny mu" style="margin-top:14px">${i + 1} de ${aw.length}</div></div>
        <button class="btn ${shown ? 'ghost' : 'gold'} full" id="gl-next">${shown ? (i + 1 < aw.length ? 'Siguiente premio →' : 'Terminar 🎉') : '🥁 ¡Desvelar!'}</button>
        ${shown ? `<button class="btn ghost full sm" style="margin-top:8px" data-act="awardImg" data-arg="${esc(sk)}|${i}">🖼️ Imagen de este premio</button>` : ''}`;
      $('#gl-next', b).onclick = () => { if (!shown){ shown = true; if (!a.fun) confetti(); } else { shown = false; i++; } step(); }; };
    step(); };
};
async function awardCanvas(s, a){
  const W = 1080, H = 1350, { cv, x } = await baseCanvas(W, H);
  await headAt(x, W, s?.name || 'Temporada'); glowAt(x, W / 2, 640, 560, a.fun ? .18 : .38);
  x.fillStyle = '#fff'; x.font = `150px ${CFB}`; x.fillText(a.i, W / 2, 360);
  x.fillStyle = a.fun ? '#ff8a8f' : '#f5c22b'; x.font = `112px ${CFD}`; x.fillText(a.n.toUpperCase(), W / 2, 500, W - 80);
  if (a.k2){ await faceAt(x, a.k, W / 2 - 170, 740, 175); await faceAt(x, a.k2, W / 2 + 170, 740, 175); } else await faceAt(x, a.k, W / 2, 740, 200);
  x.fillStyle = '#fff'; x.font = `${a.k2 ? 92 : 120}px ${CFD}`; x.fillText(awName(a).toUpperCase(), W / 2, 1070, W - 80);
  x.fillStyle = '#d9c9cc'; x.font = `700 38px ${CFB}`; x.fillText(a.d, W / 2, 1135, W - 100);
  await footAt(x, W, H); return cv;
}
async function awardsCanvas(s, aw){
  const W = 1080, rows = Math.ceil(aw.length / 2), H = Math.max(1350, 360 + rows * 200 + 90 + (hasSponsors() ? 80 : 0)), { cv, x } = await baseCanvas(W, H);
  await headAt(x, W, plural(matchesOf(s).length, 'jornada')); x.fillStyle = '#fff'; x.font = `100px ${CFD}`; x.fillText('PREMIOS ' + String(s?.name || '').toUpperCase(), W / 2, 285, W - 70);
  for (let i = 0; i < aw.length; i++){ const a = aw[i], cx = 60 + (i % 2) * 490, cy = 340 + Math.floor(i / 2) * 200;
    rrect(x, cx, cy, 470, 180, 26, a.fun ? 'rgba(226,39,47,.12)' : 'rgba(245,194,43,.1)', a.fun ? 'rgba(226,39,47,.4)' : 'rgba(245,194,43,.4)');
    await faceAt(x, a.k, cx + 80, cy + 90, 56, a.fun ? '#ff8a8f' : '#f5c22b');
    x.fillStyle = '#1a0b0e'; x.beginPath(); x.arc(cx + 122, cy + 132, 24, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.font = `28px ${CFB}`; x.textAlign = 'center'; x.fillText(a.i, cx + 122, cy + 142);
    x.textAlign = 'left'; x.fillStyle = a.fun ? '#ff8a8f' : '#f5c22b'; x.font = `800 22px ${CFB}`; x.fillText(a.n.toUpperCase(), cx + 160, cy + 56, 295);
    x.fillStyle = '#fff'; x.font = `48px ${CFD}`; x.fillText(awName(a).toUpperCase(), cx + 160, cy + 112, 295);
    x.fillStyle = '#a7959a'; x.font = `600 20px ${CFB}`; x.fillText(a.d, cx + 160, cy + 145, 295); x.textAlign = 'center'; }
  await footAt(x, W, H); return cv;
}
ACT.awardImg = async arg => { const [sk, i] = arg.split('|'), s = sk === '-' ? null : seasonObj(sk), a = seasonAwards(s)[+i]; if (!a) return;
  toast('🖼️ Preparando la imagen…', 1500); await showCanvas(await awardCanvas(s, a), `${a.i} ${esc(a.n)}`, `premio-${norm(a.n).replace(/ /g, '-')}.png`); };
ACT.awardsImg = async sk => { const s = sk === '-' ? null : seasonObj(sk), aw = seasonAwards(s); if (!aw.length) return;
  toast('🖼️ Preparando la imagen…', 1500); await showCanvas(await awardsCanvas(s, aw), '🏅 Todos los premios', `premios-${norm(s?.name || 'temporada').replace(/ /g, '-')}.png`); };

// ── 10. RESUMEN DEL AÑO ("tu año en la peña") ───────────────────
const yearsList = () => [...new Set(allMatches().map(m => (m.date || '').slice(0, 4)).filter(Boolean))].sort().reverse();
function wrapYearOf(k){ const ys = [...new Set(allMatches().filter(m => sideOf(m, k)).map(m => (m.date || '').slice(0, 4)).filter(Boolean))].sort(); return ys.includes(String(new Date().getFullYear())) ? String(new Date().getFullYear()) : ys.pop() || String(new Date().getFullYear()); }
function wrapData(k, y){
  const ms = allMatches().filter(m => (m.date || '').startsWith(y)), mine = ms.filter(m => sideOf(m, k)), st = blank(); mine.forEach(m => addMatch(st, m, k));
  const mate = pairsOf(mine).filter(x => (x.a === k || x.b === k) && x.n >= 2).sort((a, b) => b.v - a.v || pct(b.v, b.n) - pct(a.v, a.n))[0];
  const riv = rivalsOf(mine).filter(r => r.x === k), nem = riv.filter(r => r.d >= 2 && r.d > r.v).sort((a, b) => b.d - a.d)[0], vic = riv.filter(r => r.v >= 2 && r.v > r.d).sort((a, b) => b.v - a.v)[0];
  const byM = {}; mine.forEach(m => { const mm = m.date.slice(0, 7); byM[mm] = (byM[mm] || 0) + +(m.goalScorers?.[k] || 0); });
  const bm = Object.entries(byM).sort((a, b) => b[1] - a[1])[0];
  const bg = [...mine].sort((a, b) => (+(b.goalScorers?.[k] || 0)) - (+(a.goalScorers?.[k] || 0)))[0];
  let w = 0, bw = 0; mine.forEach(m => { w = sideRes(m, sideOf(m, k)) === 'V' ? w + 1 : 0; bw = Math.max(bw, w); });
  const gr = everyone().map(p => { let g = 0; ms.forEach(m => g += +(m.goalScorers?.[p._key] || 0)); return { k:p._key, g }; }).filter(x => x.g > 0).sort((a, b) => b.g - a.g);
  const rank = st.goals ? gr.findIndex(x => x.k === k) + 1 : 0;
  return { y, ms, mine, st, mate, mateK: mate ? (mate.a === k ? mate.b : mate.a) : null, nem, vic, bm, bg, bgN: +(bg?.goalScorers?.[k] || 0), bw, rank, att: pct(mine.length, ms.length) };
}
function wrapLines(k, d){
  const l = [];
  if (d.mateK) l.push(['🤝', 'Tu socio', pName(d.mateK), `${d.mate.v} victorias juntos`]);
  if (d.nem) l.push(['😈', 'Tu bestia negra', pName(d.nem.y), `te ganó ${d.nem.d} de ${d.nem.n}`]); else if (d.vic) l.push(['😎', 'Tu víctima', pName(d.vic.y), `le ganaste ${d.vic.v} de ${d.vic.n}`]);
  if (d.bm?.[1]) l.push(['📅', 'Tu mejor mes', MONTHS[+d.bm[0].slice(5) - 1], plural(d.bm[1], 'gol', 'goles')]);
  if (d.bgN >= 2) l.push(['🎯', 'Tu partidazo', `${d.bgN} goles`, fDate(d.bg.date, { day:'numeric', month:'long' })]);
  if (d.bw >= 2) l.push(['🔥', 'Tu mejor racha', `${d.bw} victorias`, 'seguidas']);
  if (d.rank) l.push(['⚽', 'Goleadores de la peña', `#${d.rank}`, 'en el ranking del año']);
  return l;
}
PAGES.resumen = () => {
  const ys = yearsList(); let h = `<div class="h1">Resumen del año ${ys.length ? `<select class="sel" style="margin-left:auto" data-change="wyear">${ys.map(y => `<option ${y === (UI.wyear || ys[0]) ? 'selected' : ''}>${y}</option>`).join('')}</select>` : ''}</div>`;
  if (!ys.length) return h + `<div class="empty"><div class="i">🎁</div><p>Aún no hay partidos.</p></div>`;
  const y = ys.includes(UI.wyear) ? UI.wyear : ys[0], ms = allMatches().filter(m => m.date.startsWith(y));
  const goals = ms.reduce((t, m) => t + (+m.scoreA || 0) + (+m.scoreB || 0), 0);
  const ppl = everyone().map(p => ({ p, d: wrapData(p._key, y) })).filter(x => x.d.mine.length).sort((a, b) => b.d.mine.length - a.d.mine.length || b.d.st.goals - a.d.st.goals);
  const tg = [...ppl].sort((a, b) => b.d.st.goals - a.d.st.goals)[0];
  h += `<div class="card goldish center"><div class="tiny mu" style="font-weight:800;letter-spacing:1px">LA PEÑA EN ${y}</div>
    <div class="grid3" style="margin-top:10px"><div class="stat"><div class="v gold">${cnt(ms.length)}</div><div class="l">Partidos</div></div><div class="stat"><div class="v">${cnt(goals)}</div><div class="l">Goles</div></div><div class="stat"><div class="v">${cnt(ppl.length)}</div><div class="l">Jugadores</div></div></div>
    ${tg?.d.st.goals ? `<div class="small mu" style="margin-top:10px">👟 Máximo goleador: <b style="color:var(--tx)">${esc(tg.p.name)}</b> (${tg.d.st.goals})</div>` : ''}</div>
    <div class="h2">🎁 El año de cada uno</div><p class="tiny mu" style="margin:-4px 0 8px">Toca tu nombre para ver tu resumen y sacar la imagen para los estados.</p>`
    + ppl.map(({ p, d }) => `<div class="rk" data-act="wrapped" data-arg="${esc(p._key)}|${y}">${ava(p, 36)}<div style="flex:1;min-width:0"><b>${esc(p.name)}</b>${inv(p._key)}<div class="tiny mu">${plural(d.mine.length, 'partido')} · ${d.st.goals} goles · ${d.st.wins} victorias</div></div><span class="gold">🎁</span></div>`).join('');
  return h;
};
ACT.wrapped = arg => {
  const [k, y] = arg.split('|'), d = wrapData(k, y), p = person(k); if (!d.mine.length){ toast(`No jugó en ${y}`); return; }
  const b = openSheet('', `<div class="wrap-hd"><div style="font-weight:800;letter-spacing:.5px;color:var(--gold);font-size:13px">Tu ${y} en la peña</div>${ava({ ...p, _key:k }, 84)}<div style="font-family:var(--fd);font-size:34px;margin-top:6px">${esc(p.name)}</div>
      <div class="mu small">Viniste al <b style="color:var(--tx)">${d.att}%</b> de los partidos</div></div>
    <div class="grid3"><div class="stat"><div class="v gold">${cnt(d.mine.length)}</div><div class="l">Partidos</div></div><div class="stat"><div class="v ok">${cnt(d.st.wins)}</div><div class="l">Victorias</div></div><div class="stat"><div class="v">${cnt(d.st.goals)}</div><div class="l">Goles</div></div>
      <div class="stat"><div class="v">${cnt(d.st.assists)}</div><div class="l">Asist.</div></div><div class="stat"><div class="v gold">${cnt(d.st.mvp)}</div><div class="l">MVP</div></div><div class="stat"><div class="v">${pct(d.st.wins, d.mine.length)}%</div><div class="l">Ganados</div></div></div>
    <div class="card" style="padding:4px 14px;margin-top:12px">${wrapLines(k, d).map(([i, t, v, s]) => `<div class="trow" style="padding:9px 0"><span style="font-size:20px;width:28px;text-align:center">${i}</span><span class="nm">${t}: <b>${esc(v)}</b><div class="tiny mu" style="font-weight:500">${esc(s)}</div></span></div>`).join('') || '<div class="mu small" style="padding:10px 0">Juega más partidos para descubrir tus datos curiosos.</div>'}</div>
    <button class="btn gold full" style="margin-top:12px" data-act="wrapImg" data-arg="${esc(k)}|${y}">🖼️ Imagen para estados</button>`);
  b.parentElement.querySelector('.sheet-t')?.remove(); countUp(b);
};
async function wrapCanvas(k, y){
  const d = wrapData(k, y), p = person(k), W = 1080, H = 1920, { cv, x } = await baseCanvas(W, H);
  glowAt(x, W / 2, 470, 560, .35); await logoAt(x, W / 2, 130, 62);
  x.fillStyle = '#f5c22b'; x.font = `800 34px ${CFB}`; x.fillText(`TU ${y} EN LA ${cfg().name.toUpperCase()}`, W / 2, 255, W - 80);
  await faceAt(x, k, W / 2, 470, 175);
  x.fillStyle = '#fff'; x.font = `130px ${CFD}`; x.fillText(String(p.name || '').toUpperCase(), W / 2, 770, W - 80);
  x.fillStyle = '#d9c9cc'; x.font = `600 34px ${CFB}`; x.fillText(`Viniste al ${d.att}% de los partidos`, W / 2, 828);
  const cells = [[d.mine.length, 'PARTIDOS'], [d.st.wins, 'VICTORIAS'], [d.st.goals, 'GOLES'], [d.st.assists, 'ASIST.'], [d.st.mvp, 'MVP'], [pct(d.st.wins, d.mine.length) + '%', 'GANADOS']];
  cells.forEach(([v, l], i) => { const cx = 100 + (i % 3) * 340, cy = 880 + Math.floor(i / 3) * 190; rrect(x, cx, cy, 300, 165, 28, 'rgba(0,0,0,.4)', 'rgba(245,194,43,.35)');
    x.fillStyle = i === 0 || i === 4 ? '#f5c22b' : '#fff'; x.font = `96px ${CFD}`; x.fillText(String(v), cx + 150, cy + 100); x.fillStyle = '#a7959a'; x.font = `800 24px ${CFB}`; x.fillText(l, cx + 150, cy + 140); });
  let yy = 1310; for (const [i, t, v, s] of wrapLines(k, d).slice(0, hasSponsors() ? 4 : 5)){ x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = `52px ${CFB}`; x.fillText(i, 110, yy + 10);
    x.fillStyle = '#a7959a'; x.font = `800 24px ${CFB}`; x.fillText(t.toUpperCase(), 200, yy - 22); x.fillStyle = '#fff'; x.font = `700 40px ${CFB}`; x.fillText(`${v}  ·  ${s}`, 200, yy + 24, W - 300); yy += 108; }
  x.textAlign = 'center'; await footAt(x, W, H); return cv;
}
ACT.wrapImg = async arg => { const [k, y] = arg.split('|'); toast('🖼️ Preparando la imagen…', 1500); await showCanvas(await wrapCanvas(k, y), `🎁 ${esc(pName(k))} · ${y}`, `${norm(pName(k)).replace(/ /g, '-')}-${y}.png`); };

// ── 11. FOTOS DE CADA JORNADA ───────────────────────────────────
// Se guardan aparte (gallery/<partido>) y solo se descargan al abrir el partido.
async function galleryLoad(k){
  const box = $('#gal-box'); if (!box) return;
  const n = +S.matches[k]?.photos || 0; if (!n && !IS_ADMIN) return;
  box.innerHTML = `<div class="h2">📸 Fotos</div>${n ? '<div class="gal"><div class="skel" style="height:90px;margin:0"></div></div>' : ''}`;
  let ph = {}; try { ph = n ? (await get(ref(db, 'gallery/' + k))).val() || {} : {}; } catch {}
  if (!document.body.contains(box)) return;
  const list = Object.entries(ph).sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0));
  box.innerHTML = `<div class="h2">📸 Fotos <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${list.length || ''}</span></div>
    ${list.length ? `<div class="gal">${list.map(([pk, v]) => `<div class="gal-it"><img src="${esc(v.src)}" alt="" loading="lazy" data-full="${esc(pk)}">${IS_ADMIN ? `<button data-del="${esc(pk)}">✕</button>` : ''}</div>`).join('')}</div>` : '<p class="tiny mu">Aún no hay fotos de esta jornada.</p>'}
    ${IS_ADMIN && list.length < 8 ? `<button class="btn ghost full sm" id="gal-add" style="margin-top:8px">➕ Añadir fotos</button>` : ''}`;
  box.onclick = e => {
    const im = e.target.closest('[data-full]'); if (im){ const ov = document.createElement('div'); ov.className = 'gal-full'; ov.innerHTML = `<img src="${esc(ph[im.dataset.full].src)}" alt="">`; ov.onclick = () => ov.remove(); document.body.appendChild(ov); return; }
    const del = e.target.closest('[data-del]'); if (del) confirmBox('¿Borrar esta foto?', 'Borrar', async () => { await dbUpdate({ [`gallery/${k}/${del.dataset.del}`]: null, [`matches/${k}/photos`]: Math.max(0, list.length - 1) || null }); toast('🗑️ Foto borrada'); galleryLoad(k); });
    if (e.target.id === 'gal-add'){ const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
      inp.onchange = async () => { const fs = [...inp.files].slice(0, 8 - list.length); if (!fs.length) return; toast(`⏳ Subiendo ${plural(fs.length, 'foto')}…`, 4000);
        const upd = {}; for (const f of fs){ try { upd[`gallery/${k}/${newKey('gallery/' + k)}`] = { src: await resizeImg(f, 1280), ts: Date.now() }; } catch {} }
        upd[`matches/${k}/photos`] = list.length + Object.keys(upd).length;
        try { await dbUpdate(upd); toast('✅ Fotos subidas'); } catch (er){ toast('⚠️ ' + er.message, 4000); } galleryLoad(k); };
      inp.click(); }
  };
}


// ── Imagen de la alineación (convocatoria) para el grupo
async function lineupCanvas(m){
  const A = teamInfo(m,'A'), B = teamInfo(m,'B'), W = 1080, H = 1350, { cv, x } = await baseCanvas(W, H), c = cfg();
  await headAt(x, W, `${fDay(m.date)} · ${m.time || c.time} h`);
  x.fillStyle = '#fff'; x.font = `84px ${CFD}`; x.fillText('CONVOCATORIA', W / 2, 248);
  // leyenda de equipos
  x.font = `800 26px ${CFB}`; const la = `${A.name.toUpperCase()} · ${A.players.length}`, lb = `${B.name.toUpperCase()} · ${B.players.length}`;
  const wa_ = x.measureText(la).width + 44, wb = x.measureText(lb).width + 44, gap = 20, lx = (W - wa_ - wb - gap) / 2;
  rrect(x, lx, 268, wa_, 40, 20, A.color); rrect(x, lx + wa_ + gap, 268, wb, 40, 20, B.color);
  x.fillStyle = '#111'; x.fillText(la, lx + wa_ / 2, 297); x.fillText(lb, lx + wa_ + gap + wb / 2, 297);
  { const pa = m.pred ?? winProb(A.players, B.players); if (pa != null){ const p1 = Math.round(pa * 100); x.font = `700 22px ${CFB}`; x.fillStyle = '#f5c22b'; x.textAlign = 'right'; x.fillText(`🔮 ${p1}% – ${100 - p1}%`, W - 60, 297); x.textAlign = 'center'; } }
  const PX = 50, PY = 324, PW = W - 100, PH = (m.bajas?.length ? 930 : 966) - (hasSponsors() ? 74 : 0);
  const g = x.createLinearGradient(0, PY, 0, PY + PH); g.addColorStop(0, '#14532d'); g.addColorStop(1, '#0f3d22'); rrect(x, PX, PY, PW, PH, 30, g);
  x.save(); x.clip(); x.fillStyle = 'rgba(255,255,255,.035)'; for (let i = 0; i < 10; i += 2) x.fillRect(PX, PY + i * PH / 10, PW, PH / 10); x.restore();
  x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 4; x.strokeRect(PX + 24, PY + 24, PW - 48, PH - 48);
  x.beginPath(); x.moveTo(PX + 24, PY + PH / 2); x.lineTo(PX + PW - 24, PY + PH / 2); x.stroke(); x.beginPath(); x.arc(W / 2, PY + PH / 2, 70, 0, Math.PI * 2); x.stroke();
  x.strokeRect(W / 2 - 160, PY + 24, 320, 90); x.strokeRect(W / 2 - 160, PY + PH - 114, 320, 90);
  const rowsOf = keys => POS.map(p => keys.filter(k => (S.players[k]?.pos || 'Centrocampista') === p)).filter(l => l.length);
  const span = PH / 2 - 150;
  const half = async (T, top) => { const rows = rowsOf(T.players), n = rows.length;
    for (let ri = 0; ri < n; ri++){ const t = n > 1 ? ri / (n - 1) : .5, y = top ? PY + 66 + t * span : PY + PH - 84 - t * span, r = rows[ri];
      for (let ci = 0; ci < r.length; ci++){ const k = r[ci], cx = PX + PW / (r.length + 1) * (ci + 1);
        await faceAt(x, k, cx, y - 8, 36, T.color);
        x.font = `800 23px ${CFB}`; x.textAlign = 'center'; const nm = pName(k) + (T.captain === k ? ' (C)' : ''), w = Math.min(200, x.measureText(nm).width + 24);
        rrect(x, cx - w / 2, y + 30, w, 34, 17, 'rgba(0,0,0,.65)'); x.fillStyle = '#fff'; x.fillText(nm, cx, y + 55, 184); } } };
  await half(A, true); await half(B, false);
  if (m.bajas?.length){ x.fillStyle = '#ff8a8f'; x.font = `700 26px ${CFB}`; x.textAlign = 'center'; x.fillText('❌ Bajas: ' + m.bajas.join(', '), W / 2, PY + PH + 38, W - 90); }
  await footAt(x, W, H); return cv;
}
ACT.lineupImg = async () => { const m = S.activeMatch; if (!m) return; toast('🖼️ Preparando la imagen…', 1500);
  await showCanvas(await lineupCanvas(m), '📋 Alineación', `alineacion-${m.date || today()}.png`); };
ACT.bLineupImg = async () => { const b = UI.builder; if (!b.A.length || !b.B.length) return; toast('🖼️ Preparando la imagen…', 1500);
  await showCanvas(await lineupCanvas({ ...draftMatch(), time: b.time, bajas: b.bajas }), '📋 Alineación', `alineacion-${b.date || today()}.png`); };


// ── Música de la portada: solo suena si alguien pulsa el botón (y se puede silenciar)
// La canción se guarda aparte (media/himno) y solo se descarga al darle a play.
const MUSIC = { on:false, loading:false, audio:null };
try { MUSIC.pref = localStorage.getItem('p3t_music'); } catch {}
async function musicStart(){
  if (MUSIC.loading) return;
  if (!MUSIC.audio || MUSIC.ts !== S.config.himno?.ts){
    MUSIC.loading = true; render(true);
    let src = null; try { src = (await get(ref(db, 'media/himno'))).val(); } catch {}
    MUSIC.loading = false;
    if (!src){ toast('⚠️ No se pudo cargar la música'); render(true); return; }
    MUSIC.audio?.pause(); MUSIC.audio = new Audio(src); MUSIC.audio.loop = true; MUSIC.audio.volume = .7; MUSIC.ts = S.config.himno?.ts;
  }
  try { await MUSIC.audio.play(); MUSIC.on = true; } catch { MUSIC.on = false; toast('Toca otra vez para poner la música'); }
  render(true);
}
function musicStop(save = true){ MUSIC.audio?.pause(); MUSIC.on = false; if (save) try { localStorage.setItem('p3t_music', 'off'); } catch {} render(true); }
ACT.music = () => { if (MUSIC.on) musicStop(); else { try { localStorage.setItem('p3t_music', 'on'); } catch {} musicStart(); } };
// Si la última vez la dejó puesta, vuelve a sonar en cuanto toque la pantalla de la portada
document.addEventListener('pointerdown', function once(e){
  if (MUSIC.pref !== 'on' || !S.config.himno || UI.page !== 'inicio' || MUSIC.on || e.target.closest('[data-act=music]')) return;
  document.removeEventListener('pointerdown', once); MUSIC.pref = null; musicStart();
});
ACT.himnoUp = needAdmin(() => {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'audio/*,.mp3';
  inp.onchange = async () => { const f = inp.files[0]; if (!f) return;
    if (f.size > 6 * 1048576){ toast('⚠️ Ocupa demasiado (máx. 6 MB). Prueba con un MP3 más corto.', 4000); return; }
    toast('⏳ Subiendo la canción…', 6000);
    const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
    try { await dbUpdate({ 'media/himno': data, 'config/himno': { name: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(), size: f.size, ts: Date.now() } });
      toast('✅ Canción subida: ya sale el botón 🔊 en la portada', 3500); } catch (e){ toast('⚠️ No se pudo subir: ' + e.message, 4000); } };
  inp.click();
});
ACT.himnoDel = needAdmin(() => confirmBox('¿Quitar la música de la portada?', 'Quitar', async () => { musicStop(false); MUSIC.audio = null; await dbUpdate({ 'media/himno': null, 'config/himno': null }); toast('Música quitada'); }));


// ── Pronóstico: probabilidad de que gane el equipo A según la fuerza (nivel + resultados) de cada uno
function winProb(aKeys, bKeys){
  if (!aKeys?.length || !bKeys?.length) return null;
  const sa = aKeys.reduce((t,k) => t + rating(k), 0), sb = bKeys.reduce((t,k) => t + rating(k), 0);
  const d = (sa - sb) / Math.max(1, (aKeys.length + bKeys.length) / 2);        // diferencia por jugador (escala puntos/partido)
  return Math.max(.15, Math.min(.85, 1 / (1 + Math.exp(-d * 6))));
}
function predBar(aKeys, bKeys, TA, TB, fixed){
  const pa = fixed ?? winProb(aKeys, bKeys); if (pa == null) return '';
  const a = Math.round(pa * 100), b = 100 - a, fav = Math.abs(a - 50) < 4 ? null : a > b ? TA : TB;
  return `<div class="pred"><div class="pred-h"><span>🔮 Pronóstico</span><b>${fav ? `Favorito: <span style="color:${esc(fav.color)}">${esc(fav.name)}</span>` : 'Partido igualado'}</b></div>
    <div class="balance" style="margin:6px 0 0"><span style="color:${esc(TA.color)}">${a}%</span><div class="bar"><div style="width:${a}%;background:${esc(TA.color)}"></div><div style="flex:1;background:${esc(TB.color)}"></div></div><span style="color:${esc(TB.color)}">${b}%</span></div></div>`;
}
function predVerdict(m){
  const pa = m.pred, fav = Math.abs(pa - .5) < .03 ? null : pa > .5 ? 'A' : 'B', A = teamInfo(m,'A'), B = teamInfo(m,'B');
  if (m.winner === 'draw') return { ok:false, txt:'⚖️ Empate: nadie se mojó tanto' };
  if (!fav) return { ok:false, txt:'Estaba igualado y cayó del lado del ' + esc((m.winner === 'A' ? A : B).name) };
  return fav === m.winner ? { ok:true, txt:'✅ Acertó: ganó el favorito' } : { ok:false, txt:'😱 ¡Sorpresa! Ganó el que no era favorito' };
}


// ── PATROCINADORES ──────────────────────────────────────────────
const sponsorsList = () => Object.entries(S.sponsors || {}).map(([k, v]) => ({ ...v, _key:k })).filter(x => x.logo).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt || 0) - (b.createdAt || 0));
const hasSponsors = () => sponsorsList().length > 0;
const spLink = u => !u ? '' : /^https?:\/\//i.test(u) ? u : 'https://' + u.replace(/^@/, 'instagram.com/');
function sponsorsHome(){
  const sp = sponsorsList(); if (!sp.length) return IS_ADMIN ? `<div class="h2">🤝 Patrocinadores</div><div class="card tap center" data-act="go" data-arg="patrocinadores"><span class="mu small">Aún no hay patrocinadores. <b style="color:var(--gold)">Añadir →</b></span></div>` : '';
  return `<div class="h2">🤝 Nos patrocinan<button class="more" data-act="go" data-arg="patrocinadores">Ver →</button></div>
    <div class="sp-strip">${sp.map(x => `<button class="sp-tile" data-act="sponsor" data-arg="${esc(x._key)}" title="${esc(x.name)}"><img src="${esc(x.logo)}" alt="${esc(x.name)}" loading="lazy"></button>`).join('')}</div>`;
}
PAGES.patrocinadores = () => {
  const sp = sponsorsList();
  let h = `<div class="h1">Patrocinadores${IS_ADMIN ? `<button class="btn primary sm" style="margin-left:auto" data-act="sponsorEdit">➕ Añadir</button>` : ''}</div>
    <p class="mu small" style="margin:-6px 0 14px">Gracias a ellos la peña sigue rodando. ¡Apoyadles! 🍻</p>`;
  if (!sp.length) return h + `<div class="empty"><div class="i">🤝</div><p>${IS_ADMIN ? 'Añade el primer patrocinador con su logo.' : 'Aún no hay patrocinadores.'}</p></div>`;
  return h + `<div class="sp-grid">${sp.map((x, i) => `<div class="sp-card" data-act="sponsor" data-arg="${esc(x._key)}">
      <div class="sp-logo"><img src="${esc(x.logo)}" alt="${esc(x.name)}" loading="lazy"></div>
      <div class="sp-name">${esc(x.name)}</div>${x.desc ? `<div class="tiny mu">${esc(x.desc)}</div>` : ''}
      ${IS_ADMIN ? `<div class="sp-adm">${i ? `<button data-act="sponsorMove" data-arg="${esc(x._key)}|-1">◀</button>` : ''}<button data-act="sponsorEdit" data-arg="${esc(x._key)}">✏️</button>${i < sp.length - 1 ? `<button data-act="sponsorMove" data-arg="${esc(x._key)}|1">▶</button>` : ''}</div>` : ''}</div>`).join('')}</div>
    ${IS_ADMIN ? '<p class="tiny mu center" style="margin-top:12px">Los logos salen en la portada y al pie de todas las imágenes que mandáis al grupo.</p>' : ''}`;
};
ACT.sponsor = k => { const x = S.sponsors?.[k]; if (!x) return; const url = spLink(x.url), tel = String(x.tel || '').replace(/[^\d+]/g, '');
  openSheet('', `<div class="center"><div class="sp-logo big"><img src="${esc(x.logo)}" alt=""></div>
    <div style="font-family:var(--fd);font-size:30px;margin-top:12px">${esc(x.name)}</div>${x.desc ? `<div class="mu small">${esc(x.desc)}</div>` : ''}
    <p class="small" style="margin:12px 0 16px;color:var(--gold)">🤝 Patrocinador de ${esc(cfg().name)}</p></div>
    <div class="stack">${url ? `<a class="btn primary full" href="${esc(url)}" target="_blank" rel="noopener">🌐 ${/instagram/i.test(url) ? 'Ver su Instagram' : 'Ver su web'}</a>` : ''}
      ${tel ? `<a class="btn ghost full" href="tel:${esc(tel)}">📞 Llamar</a>` : ''}
      ${x.addr ? `<a class="btn ghost full" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.addr)}" target="_blank" rel="noopener">📍 Cómo llegar</a>` : ''}</div>`);
  $('.sheet:last-of-type .sheet-t')?.remove(); };
// Logo: se ajusta a 400 px sobre fondo blanco (los PNG transparentes no se ponen negros)
function resizeLogo(file){ return new Promise((res, rej) => { const r = new FileReader();
  r.onload = ev => { const img = new Image(); img.onload = () => { const k = Math.min(1, 400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    res(c.toDataURL('image/jpeg', .9)); }; img.onerror = rej; img.src = ev.target.result; };
  r.onerror = rej; r.readAsDataURL(file); }); }
ACT.sponsorEdit = needAdmin(k => {
  const x = (k && S.sponsors?.[k]) || {}; let logo = x.logo || '';
  const b = openSheet(k ? '✏️ Editar patrocinador' : '🤝 Nuevo patrocinador', `
    <div class="sp-logo big" id="sp-prev" style="cursor:pointer">${logo ? `<img src="${esc(logo)}" alt="">` : '<span class="mu small">📷 Toca para subir el logo</span>'}</div>
    <div class="fg" style="margin-top:12px"><label class="fl">Nombre</label><input class="inp" id="sp-name" value="${esc(x.name || '')}" placeholder="Bar Manolo"></div>
    <div class="fg"><label class="fl">Qué es <span style="text-transform:none;letter-spacing:0;font-weight:600">· opcional</span></label><input class="inp" id="sp-desc" value="${esc(x.desc || '')}" placeholder="Bar · Armilla"></div>
    <div class="fg"><label class="fl">Web o Instagram <span style="text-transform:none;letter-spacing:0;font-weight:600">· opcional</span></label><input class="inp" id="sp-url" value="${esc(x.url || '')}" placeholder="www.ejemplo.es o @usuario"></div>
    <div class="grid2"><div class="fg"><label class="fl">Teléfono</label><input class="inp" id="sp-tel" inputmode="tel" value="${esc(x.tel || '')}"></div>
      <div class="fg"><label class="fl">Dirección</label><input class="inp" id="sp-addr" value="${esc(x.addr || '')}"></div></div>
    <div class="sheet-foot"><button class="btn gold full" id="sp-save">💾 Guardar</button>${k ? `<button class="btn danger full sm" style="margin-top:8px" id="sp-del">🗑️ Quitar patrocinador</button>` : ''}</div>`);
  $('#sp-prev', b).onclick = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => { if (!inp.files[0]) return; try { logo = await resizeLogo(inp.files[0]); $('#sp-prev', b).innerHTML = `<img src="${logo}" alt="">`; } catch { toast('⚠️ No se pudo leer la imagen'); } }; inp.click(); };
  $('#sp-save', b).onclick = async () => { const name = $('#sp-name', b).value.trim();
    if (!name){ toast('⚠️ Pon el nombre'); return; } if (!logo){ toast('⚠️ Falta el logo'); return; }
    const v = { name, logo, desc: $('#sp-desc', b).value.trim() || null, url: $('#sp-url', b).value.trim() || null, tel: $('#sp-tel', b).value.trim() || null, addr: $('#sp-addr', b).value.trim() || null,
      order: x.order ?? sponsorsList().length, createdAt: x.createdAt || Date.now() };
    try { await dbUpdate({ ['sponsors/' + (k || newKey('sponsors'))]: v }); closeSheet(); toast('✅ Patrocinador guardado'); } catch (e){ toast('⚠️ ' + e.message, 4000); } };
  $('#sp-del', b)?.addEventListener('click', () => confirmBox(`¿Quitar a ${esc(x.name)} de patrocinadores?`, 'Quitar', async () => { await dbUpdate({ ['sponsors/' + k]: null }); closeAllSheets(); toast('Patrocinador quitado'); }));
});
ACT.sponsorMove = needAdmin(arg => { const [k, d] = arg.split('|'), l = sponsorsList(), i = l.findIndex(x => x._key === k), j = i + +d; if (j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j], l[i]]; dbUpdate(Object.fromEntries(l.map((x, n) => [`sponsors/${x._key}/order`, n]))); });
// Franja de logos al pie de las imágenes para WhatsApp
async function sponsorStrip(x, W, H){
  const sp = sponsorsList(); if (!sp.length) return false;
  const imgs = (await Promise.all(sp.map(s => loadImg(s.logo)))).filter(Boolean); if (!imgs.length) return false;
  const th = 76, pad = 8, gap = 12, label = 'PATROCINAN';
  let items = imgs.map(im => ({ im, w: Math.max(th * 1.25, Math.min(190, im.width / im.height * (th - pad * 2) + pad * 2)) }));
  x.font = `800 19px ${CFB}`; const lw = x.measureText(label).width + 20;
  let total = lw + items.reduce((t, o) => t + o.w + gap, -gap); const sc = Math.min(1, (W - 70) / total);
  let cx = (W - total * sc) / 2; const y = H - 26 - th * sc;
  x.textAlign = 'left'; x.fillStyle = 'rgba(255,255,255,.5)'; x.fillText(label, cx, y + th * sc / 2 + 6); cx += lw * sc;
  for (const o of items){ const w = o.w * sc, h = th * sc; rrect(x, cx, y, w, h, 10 * sc, '#fff');
    const iw = w - pad * 2 * sc, ih = h - pad * 2 * sc, k = Math.min(iw / o.im.width, ih / o.im.height);
    x.drawImage(o.im, cx + (w - o.im.width * k) / 2, y + (h - o.im.height * k) / 2, o.im.width * k, o.im.height * k); cx += w + gap * sc; }
  x.textAlign = 'center'; return true;
}


// ── FIABILIDAD: cuánto viene y cuánto cumple las normas
function reliability(k){
  const ms = allMatches(), i0 = ms.findIndex(m => sideOf(m, k)); if (i0 < 0) return null;
  const since = ms.slice(i0), played = since.filter(m => sideOf(m, k)).length, mm = multasOf(k), c = t => mm.filter(x => x.tipo === t).length;
  const r = { played, total: since.length, att: pct(played, since.length), noVino: c('noVino'), bajaJueves: c('bajaJueves'), noApuntado: c('noApuntado'), tarde: c('tarde'), camiseta: c('camiseta') };
  r.nota = Math.max(0, Math.min(10, 10 - r.noVino * 2.5 - r.bajaJueves - r.noApuntado - r.tarde * .5 - r.camiseta * .25 - Math.max(0, 85 - r.att) / 8));
  return r;
}
const relColor = n => n >= 8 ? 'var(--ok)' : n >= 6 ? 'var(--gold)' : 'var(--bad)';
function relHtml(k){
  const r = reliability(k); if (!r || isGuest(k)) return '';
  const it = (i, n, l) => n ? `<span class="bdg no" style="font-size:10px">${i} ${n} ${l}</span>` : '';
  const tags = [it('🚫', r.noVino, r.noVino > 1 ? 'faltas sin avisar' : 'falta sin avisar'), it('❌', r.bajaJueves, r.bajaJueves > 1 ? 'bajas en jueves' : 'baja en jueves'), it('📋', r.noApuntado, 'sin apuntarse'), it('⏰', r.tarde, r.tarde > 1 ? 'tardes' : 'tarde'), it('👕', r.camiseta, 'sin camiseta')].join('');
  return `<div class="h2">📅 Fiabilidad</div><div class="card" style="display:flex;align-items:center;gap:14px">
    <div class="center"><div style="font-family:var(--fd);font-size:44px;line-height:1;color:${relColor(r.nota)}">${r.nota.toFixed(1)}</div><div class="tiny mu">DE 10</div></div>
    <div style="flex:1;min-width:0"><div class="small">Viene al <b>${r.att}%</b> de los partidos <span class="mu">(${r.played} de ${r.total})</span></div>
      <div class="balance" style="margin:6px 0"><div class="bar"><div style="width:${r.att}%;background:${relColor(r.nota)}"></div></div></div>
      <div style="display:flex;gap:4px;flex-wrap:wrap">${tags || '<span class="tiny ok">😇 Cumple todas las normas</span>'}</div></div></div>`;
}
// ── HISTORIAL de partidos del jugador
function histHtml(k){
  const ms = allMatches().filter(m => sideOf(m, k)).reverse(); if (!ms.length) return '';
  const row = m => { const sd = sideOf(m, k), r = sideRes(m, sd), my = sd === 'A' ? m.scoreA : m.scoreB, ot = sd === 'A' ? m.scoreB : m.scoreA, T = teamInfo(m, sd);
    const g = +(m.goalScorers?.[k] || 0), a = +(m.assists?.[k] || 0), gk = person(k).pos === 'Portero';
    const extra = [g ? `⚽${g > 1 ? '×' + g : ''}` : '', a ? `🅰️${a > 1 ? '×' + a : ''}` : '', m.mvp === k ? '⭐' : '', gk && !ot ? '🧤' : '', m.yellowCards?.[k] ? '🟨' : '', m.redCards?.[k] ? '🟥' : '', (T.captain === k) ? '©' : ''].filter(Boolean).join(' ');
    return `<div class="hrow" data-act="matchDetail" data-arg="${esc(m._key)}"><span class="bdg ${r === 'V' ? 'ok' : r === 'E' ? 'warn' : 'no'}" style="width:24px;text-align:center">${r}</span>
      <span class="tiny mu" style="width:58px">${esc(fDate(m.date, { day:'numeric', month:'short' }))}</span><span class="dot" style="width:9px;height:9px;border-radius:50%;background:${esc(T.color)};flex:none"></span>
      <b style="font-family:var(--fd);font-size:18px;width:44px">${my}-${ot}</b><span class="small" style="flex:1;text-align:right">${extra}</span></div>`; };
  const n = 8, more = ms.length > n;
  return `<div class="h2">📋 Sus partidos <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${ms.length}</span></div>
    <div class="card" style="padding:4px 12px" id="hist-${esc(k)}">${ms.slice(0, n).map(row).join('')}
      ${more ? `<div class="hist-more" style="display:none">${ms.slice(n).map(row).join('')}</div><button class="btn ghost full sm" style="margin:6px 0" onclick="this.previousElementSibling.style.display='block';this.remove()">Ver los ${ms.length} partidos</button>` : ''}</div>`;
}

// ════════════════════════════════════════════════════════════════
//  ARRANQUE
// ════════════════════════════════════════════════════════════════
[['inicio','home'],['partidos','ball'],['clasificacion','trophy'],['jugadores','users'],['mas','grid']].forEach(([n,i]) => { const a = $(`.nav a[data-nav="${n}"] .ic`); if (a) a.innerHTML = ic(i); });
route();
setTimeout(() => { $('#splash')?.classList.add('out'); }, 9000);
setTimeout(() => { if (loaded.size < 3) $('#app').innerHTML = `<div class="alert red">⚠️ No se pudo conectar con la base de datos. Comprueba tu conexión y recarga.</div>`; }, 12000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
