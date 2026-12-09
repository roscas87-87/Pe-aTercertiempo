// ════════════════════════════════════════════════════════════════
//  PEÑA TERCER TIEMPO · v5
//  Web pública de solo lectura + panel de administrador (PIN).
//  Todos los datos viven en Firebase Realtime Database.
// ════════════════════════════════════════════════════════════════
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase, ref, set, get, push, remove, update, onValue }
  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

const db = getDatabase(initializeApp({
  apiKey: "AIzaSyCcoVMjTkWhIDaLS-fg1WgDnHo8eq97knU",
  authDomain: "pena3tiempo.firebaseapp.com",
  databaseURL: "https://pena3tiempo-default-rtdb.firebaseio.com",
  projectId: "pena3tiempo",
  storageBucket: "pena3tiempo.firebasestorage.app",
  messagingSenderId: "933315277467",
  appId: "1:933315277467:web:5afbf225a5dddd82180c3e"
}));

// ── ESTADO ──────────────────────────────────────────────────────
const S = { config:{}, players:{}, guests:{}, matches:{}, activeMatch:null, seasons:{}, events:{}, news:{}, caja:{} };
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
function ovr(k){
  const c = career(k), n = c.played; if (!n) return 60;
  const gk = (person(k).pos || '') === 'Portero', ppg = c.pts / n;
  const perf = ppg + Math.min(.3, c.mvp / n * 1.2) + (gk
    ? Math.min(.6, Math.max(0, (3 - c.conceded / n) * .2)) + Math.min(.3, c.clean / n * .9)   // portero: encajar poco y porterías a cero
    : Math.min(.6, c.goals / n * .25) + Math.min(.25, c.assists / n * .15));
  const r = (1.5 * 3 + perf * n) / (3 + n);
  return Math.max(45, Math.min(99, Math.round(52 + r * 14)));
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
    <div class="fut-top"><div class="fut-ovr">${big ? cnt(o) : o}</div><div class="fut-pos">${POS_AB[p.pos] || 'MED'}</div>${p.num ? `<div class="fut-ic" style="font-family:var(--fd);font-size:15px">#${esc(p.num)}</div>` : ''}</div>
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
['config','players','guests','matches','activeMatch','seasons','events','news','caja'].forEach(path => {
  onValue(ref(db, path), snap => {
    S[path] = snap.val() ?? (path === 'activeMatch' ? null : {});
    loaded.add(path); clearMemo();
    if (path === 'config') checkStoredSession();
    if (path === 'activeMatch') checkGoal();
    render();
  }, err => { console.error(path, err); toast('⚠️ Error de conexión con la base de datos', 4000); });
});

// ── ADMIN (PIN) ─────────────────────────────────────────────────
// El PIN se guarda cifrado (hash) y la sesión se recuerda 30 días en este móvil.
const SESSION_KEY = 'p3t_admin';
function setAdmin(on, hash){
  IS_ADMIN = on;
  try { on ? localStorage.setItem(SESSION_KEY, JSON.stringify({ h:hash, exp:Date.now() + 30*864e5 })) : localStorage.removeItem(SESSION_KEY); } catch {}
  const b = $('#hdr-admin'); b.classList.toggle('on', on); b.innerHTML = on ? '✓ Admin' : '🔒 Admin';
  if (!on && ['ajustes'].includes(UI.page)) location.hash = '#/inicio';
  render();
}
function checkStoredSession(){
  let s; try { s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch {}
  const valid = s && s.exp > Date.now() && S.config.adminPinHash && s.h === S.config.adminPinHash;
  if (valid && !IS_ADMIN) setAdmin(true, s.h);
  else if (!valid && IS_ADMIN && S.config.adminPinHash) setAdmin(false);
}
function openLogin(){
  const b = openSheet('🔐 Acceso administrador', `
    <p class="mu small" style="margin-bottom:14px">Solo el administrador puede añadir jugadores, partidos y movimientos. El resto puede ver la web sin entrar.</p>
    <div class="fg"><label class="fl">PIN</label><input class="inp" id="lg-pin" type="password" inputmode="numeric" autocomplete="current-password" placeholder="••••" style="font-size:24px;letter-spacing:8px;text-align:center"></div>
    <button class="btn primary full" id="lg-go">Entrar</button>`);
  const inp = $('#lg-pin', b); setTimeout(() => inp.focus(), 250);
  const go = async () => {
    const pin = inp.value.trim(); if (!pin) return;
    if (!window.crypto?.subtle){ toast('⚠️ Abre la web con https://'); return; }
    const c = (await get(ref(db, 'config'))).val() || {};
    const h = await sha(pin);
    const ok = c.adminPinHash ? h === c.adminPinHash : c.adminPin ? pin === String(c.adminPin) : pin === '1234';
    if (!ok){ inp.value = ''; inp.style.borderColor = 'var(--bad)'; toast('❌ PIN incorrecto'); return; }
    if (!c.adminPinHash) await update(ref(db, 'config'), { adminPinHash: h, adminPin: null }); // se pasa a formato cifrado
    closeSheet(); setAdmin(true, h); toast('✅ Modo administrador');
    if (!c.adminPinHash && !c.adminPin) setTimeout(() => toast('⚠️ Cambia el PIN 1234 en Más → Ajustes', 4500), 2600);
  };
  $('#lg-go', b).onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); };
}

// ════════════════════════════════════════════════════════════════
//  RENDER / NAVEGACIÓN
// ════════════════════════════════════════════════════════════════
const PAGES = {};
const SUBPAGES = ['calendario','noticias','caja','temporadas','muro','ajustes','estadisticas','normas'];
function route(){
  const p = (location.hash.replace(/^#\/?/, '') || 'inicio').split('/')[0];
  UI.page = PAGES[p] ? p : 'inicio';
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
    if (!render._splash){ render._splash = true; $('#splash')?.classList.add('out'); setTimeout(() => $('#splash')?.remove(), 700); }
    const anim = UI.anim; UI.anim = false;
    try { $('#app').innerHTML = `<div class="page${anim ? ' anim' : ''}">${PAGES[UI.page]()}</div>`; if (anim) countUp($('#app')); tick(); }
    catch (e){ console.error(e); $('#app').innerHTML = `<div class="alert red">⚠️ Error al mostrar la página: ${esc(e.message)}</div>`; }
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
  ? confirmBox('¿Cerrar la sesión de administrador en este móvil?', 'Cerrar sesión', () => { setAdmin(false); toast('👋 Sesión cerrada'); }, false)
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
      <div class="poster-club"><img src="/logo.jpg" alt="" width="42" height="42"><b>${esc(c.name.toUpperCase())}</b></div>
      <span class="poster-j">${live ? 'EN DIRECTO' : 'JORNADA ' + (ms.length + 1)}${act ? ' · ' + esc(act.name.toUpperCase()) : ''}</span>
      <div class="poster-vs">
        <div class="pteam"><div class="pshirt">${shirt(PA.color)}</div><b>${esc(PA.name)}</b><small>${am?.scheduled ? plural(PA.players.length,'convocado') : ''}</small></div>
        <div class="pvs">${live ? '' : 'VS'}</div>
        <div class="pteam"><div class="pshirt">${shirt(PB.color)}</div><b>${esc(PB.name)}</b><small>${am?.scheduled ? plural(PB.players.length,'convocado') : ''}</small></div>
      </div>
      ${live ? `<div class="poster-live"><span class="live"><i></i></span><div class="res">${am.scoreA || 0}<span>–</span>${am.scoreB || 0}</div><span class="tv-clock" style="font-size:20px;min-width:70px" data-timer="${am.startedAt || ''}">--:--</span></div>`
        : `<div class="poster-date">${nm.toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'})} · ${esc(am?.scheduled ? (am.time || c.time) : c.time)}</div>
      <div class="cd" data-cd="${nm.getTime()}"><div><b data-u="d">--</b><small>DÍAS</small></div><div><b data-u="h">--</b><small>HORAS</small></div><div><b data-u="m">--</b><small>MIN</small></div><div><b data-u="s">--</b><small>SEG</small></div></div>`}
    </div></div>`;

  if (IS_ADMIN) h += `<div class="quick">
    <button data-act="go" data-arg="partidos"><span>${ic('ball')}</span>Partido</button>
    <button data-act="editPlayer"><span>${ic('plus')}</span>Jugador</button>
    <button data-act="editNews"><span>${ic('mega')}</span>Noticia</button></div>`;

  const md = today().slice(5);
  ps.filter(p => p.bday && p.bday.slice(5) === md).forEach(p =>
    h += `<div class="alert info">🎂 <span>¡Hoy es el cumpleaños de <b>${esc(p.name)}</b>! Felicidades 🎉</span></div>`);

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
    <div class="mtop">${j ? `<span class="jtag">Jornada ${j}</span>` : ''}<span class="cap">${fDay(m.date)}</span></div>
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
    ${Object.values(m.events || {}).length ? `<div class="tv" style="margin-bottom:12px"><div class="tv-ev" style="padding-top:12px">${Object.values(m.events).map(e => `<div><span class="mn">${e.min ? e.min + "'" : '·'}</span><span class="cb" style="background:${esc(e.side === 'A' ? A.color : B.color)}"></span>⚽ <b>${esc(e.k ? pName(e.k) : 'Gol')}</b>${e.a ? `<span class="mu tiny">asist. ${esc(pName(e.a))}</span>` : ''}</div>`).join('')}</div></div>` : ''}
    <div class="grid2">
      <div class="teamcol"><h4><span class="dot" style="width:10px;height:10px;border-radius:50%;background:${esc(A.color)}"></span>${esc(A.name)}</h4>${plist(A)}</div>
      <div class="teamcol"><h4><span class="dot" style="width:10px;height:10px;border-radius:50%;background:${esc(B.color)}"></span>${esc(B.name)}</h4>${plist(B)}</div>
    </div>
    <div class="row2" style="margin-top:14px"><button class="btn wa" data-act="shareResult" data-arg="${esc(k)}">📲 Texto</button><button class="btn gold" data-act="resultImg" data-arg="${esc(k)}">🖼️ Imagen</button></div>
    ${IS_ADMIN ? `<div class="row2" style="margin-top:8px"><button class="btn ghost" data-act="editMatch" data-arg="${esc(k)}">✏️ Editar</button><button class="btn danger" data-act="delMatch" data-arg="${esc(k)}">🗑️ Borrar</button></div>` : ''}`);
};
// Multas por tarjeta: se apuntan en caja ligadas al partido; al editarlo o borrarlo se rehacen
function finesUpd(matchKey, f){
  const upd = {}, c = cfg(), yA = +S.config.multaAmarilla || 0, rA = +S.config.multaRoja || 0;
  arr(S.caja).filter(m => m.matchKey === matchKey && m.categoria === 'Multas').forEach(m => upd['caja/' + m._key] = null);
  if (f){ const add = (k, n, eur, tipo) => { if (!eur || !n) return;
      upd['caja/' + newKey('caja')] = { tipo:'ingreso', concepto:`Multa ${tipo === 'y' ? '🟨' : '🟥'}${n > 1 ? ' ×' + n : ''} · ${pName(k)}`, importe: eur * n, categoria:'Multas', date: f.date || today(), ts: Date.now(), matchKey, playerKey:k }; };
    Object.entries(f.yellowCards || {}).forEach(([k,n]) => add(k, +n, yA, 'y'));
    Object.entries(f.redCards || {}).forEach(([k,n]) => add(k, +n, rA, 'r')); }
  return upd;
}
ACT.delMatch = needAdmin(k => confirmBox('¿Borrar este partido? Se quitará de la clasificación (y sus multas de la caja, si las hay).', 'Borrar', async () => {
  await dbUpdate({ ['matches/' + k]: null, ...finesUpd(k, null) }); closeAllSheets(); toast('🗑️ Partido borrado');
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
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = '/logo.jpg'; });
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
  if (t.length && y < 1290){ x.fillStyle = '#e9dcdf'; x.font = `600 30px ${FB}`;
    x.fillText(t.map((p,i) => `${['🥇','🥈','🥉'][i]} ${p.name} ${p.pts}`).join('    '), W/2, y + 10, W-100); }
  x.fillStyle = 'rgba(255,255,255,.4)'; x.font = `600 24px ${FB}`; x.fillText(location.host || '3tiemposfc.es', W/2, H-28);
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
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = '/logo.jpg'; });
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
  const b = openSheet(title, `<img src="${url}" alt="" style="width:100%;border-radius:14px;border:1px solid var(--b2);display:block">
    <div class="stack" style="margin-top:12px">${navigator.canShare?.({ files:[file] }) ? '<button class="btn wa full" id="ci-share">📲 Compartir imagen</button>' : ''}
      <button class="btn ghost full" id="ci-dl">⬇️ Descargar imagen</button></div>`);
  $('#ci-share', b)?.addEventListener('click', async () => { try { await navigator.share({ files:[file], text: `⚽ ${cfg().name}` }); } catch {} });
  $('#ci-dl', b).onclick = () => { const a = document.createElement('a'); a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); };
}
ACT.seasonImg = async k => { const s = seasonObj(k); if (!s) return; toast('🖼️ Preparando la imagen…', 1500);
  await showCanvas(await seasonCanvas(s), `🏆 ${esc(s.name)}`, `resumen-${String(s.name).replace(/\s+/g,'-').toLowerCase()}.png`); };
ACT.resultImg = async k => {
  const m = {...S.matches[k], _key:k}; if (!S.matches[k]) return;
  toast('🖼️ Preparando la imagen…', 1500);
  const cv = await resultCanvas(m), url = cv.toDataURL('image/png');
  const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
  const file = new File([blob], `resultado-${m.date || today()}.png`, { type:'image/png' });
  const b = openSheet('🖼️ Imagen del resultado', `<img src="${url}" alt="Resultado" style="width:100%;border-radius:14px;border:1px solid var(--b2);display:block">
    <div class="stack" style="margin-top:12px">
      ${navigator.canShare?.({ files:[file] }) ? '<button class="btn wa full" id="ri-share">📲 Compartir imagen</button>' : ''}
      <button class="btn ghost full" id="ri-dl">⬇️ Descargar imagen</button>
      <p class="tiny mu center">Descárgala y mándala al grupo como una foto.</p></div>`);
  $('#ri-share', b)?.addEventListener('click', async () => { try { await navigator.share({ files:[file], text: `⚽ ${cfg().name}` }); } catch {} });
  $('#ri-dl', b).onclick = () => { const a = document.createElement('a'); a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); };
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
  const ps = keys.map(k => ({ k, pos: S.players[k]?.pos || 'Centrocampista', r: rating(k) }));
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
const pickCap = keys => { const nonGk = keys.filter(k => S.players[k]?.pos !== 'Portero'); const pool = nonGk.length ? nonGk : keys; return pool[Math.random()*pool.length|0] || null; };

function builderView(){
  const b = UI.builder, c = cfg();
  if (!b.date) b.date = ymd(nextMatchDate());
  const act = activeSeason(), okP = players().filter(p => !p.lesionado && !p.sancionado), out = players().filter(p => p.lesionado || p.sancionado);
  const avail = okP.filter(p => inRoster(act, p._key)), others = okP.filter(p => !inRoster(act, p._key));
  for (const k of [...b.sel]) if (!S.players[k] && !S.guests[k]) b.sel.delete(k);
  let h = `<div class="card">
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
      <div class="balance"><span>${Math.round(sa/tot*100)}%</span><div class="bar"><div style="width:${sa/tot*100}%;background:${esc(c.teamA.color)}"></div><div style="flex:1;background:${esc(c.teamB.color)}"></div></div><span>${Math.round(sb/tot*100)}%</span></div>
      ${(() => { const avg = T => { const v = T.map(k => +person(k).nivel).filter(Boolean); return v.length ? (v.reduce((a,b) => a+b, 0) / v.length).toFixed(1) : '–'; };
        const d = Math.abs(sa - sb) / tot * 100;
        return `<div class="tiny mu center" style="margin:-4px 0 10px">Fuerza ${d < 4 ? '<b class="ok">muy igualada</b>' : d < 10 ? '<b class="gold">bastante igualada</b>' : '<b style="color:var(--bad)">desigual: prueba 🔄 Rehacer o mueve a alguien</b>'} · Nivel medio ★ ${avg(b.A)} vs ★ ${avg(b.B)}</div>`; })()}
      <div class="grid2">${col(b.A,'A')}${col(b.B,'B')}</div>
      <div class="pitch">${pitchSvg(b.A, b.B, c.teamA.color, c.teamB.color)}</div>
      <div class="stack">
        <button class="btn primary full" data-act="bSchedule">📅 ${b.editing ? 'Guardar cambios' : 'Publicar convocatoria'}</button>
        <p class="tiny mu center" style="margin:-2px 0 4px">Queda guardado y todos ven los equipos en la web. El día del partido lo empiezas o pones el resultado.</p>
        <button class="btn ghost full" data-act="bStart">🔴 Empezar ya en directo</button>
        <button class="btn ghost full" data-act="bDirect">📝 Ya se jugó: poner resultado</button>
        ${b.editing ? `<button class="btn danger full sm" data-act="bCancelEdit">✕ Descartar cambios</button>` : ''}
        <div class="row2"><button class="btn ghost" data-act="bShare">📲 Enviar equipos</button><button class="btn ghost" data-act="bRedo">🔄 Rehacer</button></div>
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
  const was = !!b.editing, m = { ...draftMatch(), scheduled: true, time: S.activeMatch?.time || cfg().time, createdAt: S.activeMatch?.createdAt || Date.now() };
  await set(ref(db, 'activeMatch'), m);
  resetBuilder(); UI.partidosTab = 'directo'; render(true);
  const sb = openSheet(was ? '✅ Cambios guardados' : '📅 ¡Convocatoria publicada!', `<p class="mu" style="margin-bottom:14px">Todos los que entren en la web ven ya los equipos y la alineación del <b class="cap">${fDay(m.date)}</b>.</p>
    <button class="btn wa full" id="sc-wa">📲 Mandar los equipos al grupo</button><button class="btn ghost full" style="margin-top:8px" id="sc-ok">Cerrar</button>`);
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
      <div class="mu small">${esc(m.time || cfg().time)} · ${plural(n,'convocado')}</div></div>
    ${IS_ADMIN ? `<div class="stack" style="margin-bottom:12px">
      <div class="row2"><button class="btn primary" data-act="schLive">🔴 Empezar</button><button class="btn gold" data-act="liveFinish">📝 Resultado</button></div>
      <div class="row2"><button class="btn wa" data-act="liveShare">📲 Al grupo</button><button class="btn ghost" data-act="schEdit">✏️ Convocados</button></div>
      <p class="tiny mu center">Toca ⇄ para cambiar a alguien de equipo y C para el capitán.</p></div>` : ''}
    <div class="h2" style="margin-top:4px">Alineación</div>
    <div class="grid2">${col(A,'A')}${col(B,'B')}</div>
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
function matchEditor(mode, m, key){
  const A = teamInfo(m,'A'), B = teamInfo(m,'B');
  const ed = { date: m.date || today(), scoreA: m.scoreA || 0, scoreB: m.scoreB || 0, mvp: m.mvp || '',
    g: {...(m.goalScorers||{})}, a: {...(m.assists||{})}, y: {...(m.yellowCards||{})}, r: {...(m.redCards||{})} };
  if (mode === 'finish' && !m.goalScorers) Object.values(m.events || {}).forEach(e => { if (e.k) ed.g[e.k] = (ed.g[e.k] || 0) + 1; if (e.a) ed.a[e.a] = (ed.a[e.a] || 0) + 1; });
  const row = k => `<div class="edrow" data-k="${esc(k)}">${ava({...person(k),_key:k},26)}<span class="nm">${esc(pName(k))}${guestTag(k)}</span>
    <div class="step"><button data-e="g|-1">−</button><b data-v="g">${ed.g[k]||0}</b><button data-e="g|1">+</button></div>
    <div class="step"><button data-e="a|-1">−</button><b data-v="a">${ed.a[k]||0}</b><button data-e="a|1">+</button></div>
    <button class="cardbtn y ${ed.y[k]?'on':''}" data-e="y">🟨</button><button class="cardbtn r ${ed.r[k]?'on':''}" data-e="r">🟥</button></div>`;
  const team = T => `<div class="h2" style="color:${esc(T.color)};margin-top:16px">${esc(T.name)}</div>
    <div class="edlbl"><span style="width:94px;text-align:center">Goles</span><span style="width:94px;text-align:center">Asist.</span><span style="width:76px">Tarjetas</span></div>${T.players.map(row).join('')}`;
  const title = mode === 'edit' ? '✏️ Editar partido' : '🏁 Resultado final';
  const b = openSheet(title, `
    <div class="fg"><label class="fl">Fecha</label><input class="inp" type="date" id="ed-date" value="${esc(ed.date)}"></div>
    <div class="board" style="padding:14px 10px"><div style="display:flex;align-items:center;gap:6px">
      <div class="col"><div class="tn" style="color:${esc(A.color)}">${esc(A.name)}</div><div class="step big"><button data-s="A|-1">−</button><b id="ed-sA">${ed.scoreA}</b><button data-s="A|1">+</button></div></div>
      <div class="mu" style="font-family:var(--fd);font-size:20px">–</div>
      <div class="col"><div class="tn" style="color:${esc(B.color)}">${esc(B.name)}</div><div class="step big"><button data-s="B|-1">−</button><b id="ed-sB">${ed.scoreB}</b><button data-s="B|1">+</button></div></div></div>
      <div class="center tiny mu" id="ed-hint" style="margin-top:8px"></div></div>
    ${(+S.config.multaAmarilla || +S.config.multaRoja) ? `<div class="alert info" style="margin-bottom:12px">💸 <span>Las tarjetas se apuntan como multa en la caja: 🟨 ${+S.config.multaAmarilla || 0} € · 🟥 ${+S.config.multaRoja || 0} €</span></div>` : ''}
    <div class="fg"><label class="fl">⭐ MVP del partido</label><select class="inp" id="ed-mvp"><option value="">— Sin MVP —</option>
      ${[...A.players, ...B.players].map(k => `<option value="${esc(k)}" ${ed.mvp===k?'selected':''}>${esc(pName(k))}</option>`).join('')}</select></div>
    ${team(A)}${team(B)}
    <div class="sheet-foot"><button class="btn gold full" id="ed-save">💾 ${mode === 'edit' ? 'Guardar cambios' : 'Guardar partido'}</button></div>`);
  const hint = () => {
    const gs = side => (side === 'A' ? A : B).players.reduce((s,k) => s + (ed.g[k]||0), 0), ga = gs('A'), gb = gs('B');
    $('#ed-hint', b).innerHTML = (ga || gb) ? `Goles apuntados: ${ga} – ${gb}${(ga !== ed.scoreA || gb !== ed.scoreB) ? ' <span class="gold">(no cuadra con el marcador)</span>' : ' ✓'}` : 'Apunta abajo quién marcó';
  };
  hint();
  b.addEventListener('click', e => {
    const s = e.target.closest('[data-s]'), x = e.target.closest('[data-e]');
    if (s){ const [side, d] = s.dataset.s.split('|'); ed['score'+side] = Math.max(0, ed['score'+side] + +d); $('#ed-s'+side, b).textContent = ed['score'+side];
      // si los goles apuntados igualan al marcador anterior, sube el marcador al apuntar un gol
      hint(); return; }
    if (x){ const k = x.closest('[data-k]').dataset.k, [f, d] = x.dataset.e.split('|');
      if (f === 'g' || f === 'a'){ ed[f][k] = Math.max(0, (ed[f][k]||0) + +d); x.parentElement.querySelector(`[data-v=${f}]`).textContent = ed[f][k];
        if (f === 'g'){ // el marcador sigue a los goles si se va quedando corto
          const side = A.players.includes(k) ? 'A' : 'B', gs = (side==='A'?A:B).players.reduce((s,q) => s + (ed.g[q]||0), 0);
          if (gs > ed['score'+side]){ ed['score'+side] = gs; $('#ed-s'+side, b).textContent = gs; } }
        hint(); }
      else { ed[f][k] = ed[f][k] ? 0 : 1; x.classList.toggle('on', !!ed[f][k]); }
    }
  });
  $('#ed-save', b).onclick = async () => {
    const clean = o => Object.fromEntries(Object.entries(o).filter(([,v]) => v > 0));
    const sA = ed.scoreA, sB = ed.scoreB;
    const fields = { date: $('#ed-date', b).value || today(), scoreA:sA, scoreB:sB, winner: sA > sB ? 'A' : sB > sA ? 'B' : 'draw',
      mvp: $('#ed-mvp', b).value || null, goalScorers: clean(ed.g), assists: clean(ed.a), yellowCards: clean(ed.y), redCards: clean(ed.r) };
    $('#ed-save', b).disabled = true;
    try {
      if (mode === 'edit'){ await dbUpdate({ ...Object.fromEntries(Object.entries(fields).map(([f,v]) => [`matches/${key}/${f}`, v])), ...finesUpd(key, fields) });
        closeAllSheets(); toast('✅ Partido actualizado'); return; }
      const act = activeSeason(), k = newKey('matches');
      const { startedAt, mvpVoting, mvpCandidates, matchRecord, matchKey, scheduled, createdAt, ...base } = m;
      const rec = { ...base, ...fields, savedAt: Date.now(), ...(act ? { seasonId: act._key } : {}) };
      const upd = { ['matches/' + k]: rec, ...finesUpd(k, rec) }; if (mode === 'finish' || (mode === 'direct' && UI.builder.editing)) upd.activeMatch = null;
      if (act?.roster) [...(rec.teamA?.players||[]), ...(rec.teamB?.players||[])].forEach(p => { if (S.players[p] && !isGuest(p) && !act.roster[p]) upd[`seasons/${act._key}/roster/${p}`] = true; });
      [...(rec.teamA?.players||[]), ...(rec.teamB?.players||[])].forEach(p => { if (isGuest(p)) upd[`${S.players[p] ? 'players' : 'guests'}/${p}/lastPlayed`] = rec.date; });
      await dbUpdate(upd);
      if (mode === 'direct') resetBuilder();
      closeAllSheets(); UI.partidosTab = 'historial'; location.hash = '#/partidos'; render(true);
      confetti();
      const j = matchesOf(act).findIndex(x => x._key === k) + 1;
      const sb = openSheet('✅ ¡Partido guardado!', `<div class="board center"><span class="final-tag">FINAL</span>${scoreLine({...rec,_key:k})}</div>
        <p class="mu small center" style="margin-bottom:14px">${j ? `Jornada ${j} · ` : ''}la clasificación ya está actualizada.</p>
        <button class="btn gold full" data-act="resultImg" data-arg="${k}">🖼️ Imagen del resultado</button>
        <button class="btn wa full" style="margin-top:8px" data-act="shareResult" data-arg="${k}">📲 Mandar resultado en texto</button>
        <button class="btn ghost full" style="margin-top:8px" id="ok-close">Cerrar</button>`);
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
      <div class="mu small" style="margin-top:10px">${POS_IC[p.pos]||''} ${esc(p.pos||'')}${p.bday ? ` · 🎂 ${fDate(p.bday,{day:'numeric',month:'long'})}` : ''}</div>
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
    ${car.played >= 2 ? `<div class="h2">Cualidades</div><div class="card" style="padding:10px">${radarSvg(k)}</div>` : ''}
    <div class="h2">Total histórico</div>
    <div class="card" style="display:flex;justify-content:space-around;text-align:center;padding:12px">
      <div><b style="font-family:var(--fd);font-size:24px">${car.played}</b><div class="tiny mu">PARTIDOS</div></div>
      <div><b style="font-family:var(--fd);font-size:24px">${car.wins}</b><div class="tiny mu">VICTORIAS</div></div>
      <div><b style="font-family:var(--fd);font-size:24px">${car.goals}</b><div class="tiny mu">GOLES</div></div>
      <div><b style="font-family:var(--fd);font-size:24px">${car.mvp}</b><div class="tiny mu">MVP</div></div></div>
    <div class="h2">Logros</div><div class="badges">${BADGES.map(x => `<div class="bitem ${x.t(car)?'':'off'}"><div>${x.i}</div>${x.n}</div>`).join('')}</div>
    ${IS_ADMIN ? `<div class="stack" style="margin-top:18px"><button class="btn primary full" data-act="editPlayer" data-arg="${esc(k)}">✏️ Editar jugador</button>
      ${act ? `<button class="btn ghost full" data-act="adjustPts" data-arg="${esc(k)}">🎯 Ponerle puntos a mano en ${esc(act.name)}</button>` : ''}
      ${p.phone && p.pay !== 'pagado' && p.rol !== 'invitado' ? `<button class="btn wa full" data-act="remind" data-arg="${esc(k)}">📲 Recordarle la cuota</button>` : ''}</div>` : ''}`);
  b.parentElement.querySelector('.sheet-t').remove(); countUp(b);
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
    let key = k;
    if (k) await update(ref(db, 'players/' + k), data); else { const r = push(ref(db, 'players'), { ...data, createdAt: Date.now() }); key = r.key; await r; }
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
  <a href="#/calendario"><span>${ic('cal')}</span><b>Calendario</b><small>Eventos y quedadas</small></a>
  <a href="#/noticias"><span>${ic('mega')}</span><b>Noticias</b><small>Avisos de la peña</small></a>
  <a href="#/normas"><span>${ic('rules')}</span><b>Normas</b><small>Cómo funciona la peña</small></a>
  <a href="#/ajustes"><span>${ic('gear')}</span><b>Ajustes</b><small>${IS_ADMIN ? 'Configuración y copias' : 'Acceso administrador'}</small></a></div>
  <div class="foot">Peña Tercer Tiempo · v18<br>Para instalarla: menú del navegador → <b>Añadir a pantalla de inicio</b></div>`;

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
  h += `<div class="h2">🤝 Parejas de oro</div><p class="tiny mu" style="margin:-4px 0 8px">Quién gana más cuando juegan en el mismo equipo (mínimo ${minN} partidos juntos).</p>`
    + (top.length ? top.map(p => pairRow(p, true)).join('') : '<div class="mu small">Aún no hay parejas que hayan coincidido bastante.</div>');
  if (worst.length) h += `<div class="h2">💔 Parejas gafadas</div>` + worst.map(p => pairRow(p, false)).join('');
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
const NORMAS_DEFAULT = `## ⏰ Puntualidad
- El partido es el {dia} a las {hora}. Hay que estar en el campo 10 minutos antes, cambiado y listo.
- Quien llegue tarde entra al banquillo hasta el siguiente cambio.
- Si vas a llegar tarde, avisa en el grupo.

## ✋ Convocatoria
- La convocatoria se publica en la web. Mira los equipos antes de ir.
- Si estás convocado y no puedes venir, avisa como muy tarde el día antes.
- Quien falte dos veces sin avisar pierde la preferencia la semana siguiente.
- Se puede traer un invitado avisando antes al administrador.

## 💰 Cuotas
- La cuota es de {cuota} € y se paga al empezar cada periodo.
- Con lo recaudado se paga el campo, los balones, los petos y la cena de fin de temporada.
- Si vas tarde con la cuota, el administrador te lo recordará por WhatsApp.

## ⚽ En el campo
- Los equipos los hace la app para que estén igualados. No se discuten 😉
- Cada uno lleva su peto: {equipoA} o {equipoB}.
- Se juega limpio: nada de entradas fuertes. Somos amigos y el lunes se trabaja.
- Las discusiones se arreglan en el tercer tiempo, no en el campo.

## 🟨 Tarjetas
- Protestar, insultar o jugar sucio se paga con tarjeta.
- Dos amarillas en el mismo partido son roja: fuera hasta el siguiente cambio.
- Una roja directa supone sanción para el siguiente partido.

## 🍺 Tercer tiempo
- Al terminar, todos al bar. Es tan obligatorio como el partido.
- El MVP elige la primera ronda… y el que más perdió la paga 🍻

## 🏆 Temporada
- La victoria vale 3 puntos, el empate 1 y la derrota 0.
- Al final de la temporada se premia al campeón, al pichichi y al jugador con más MVP.`;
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
    <div class="row2" style="margin-top:10px"><button class="btn ghost" id="nm-reset">↺ Las de ejemplo</button><button class="btn primary" id="nm-save">💾 Guardar</button></div>`);
  $('#nm-reset', b).onclick = () => { $('#nm-t', b).value = NORMAS_DEFAULT; toast('Puestas las normas de ejemplo. Pulsa Guardar para confirmar'); };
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
        <button class="btn gold full" style="margin-top:8px" data-act="seasonClose">🏁 Cerrar temporada</button>` : ''}</div>`;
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
    <button class="btn gold full sm" style="margin-top:10px" data-act="seasonImg" data-arg="${esc(s._key)}">🖼️ Imagen resumen</button>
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
    const upd = { ['seasons/' + k]: null }; ms.forEach(m => upd['matches/' + m._key] = null);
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
    confetti(); toast('🏆 ¡Temporada cerrada!'); setTimeout(() => ACT.seasonImg(act._key), 900);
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
      <label class="fl">Equipos (petos)</label>
      <div class="grid2"><div class="fg" style="display:flex;gap:6px"><input type="color" id="cf-ca" value="${esc(c.teamA.color)}" style="width:46px;height:46px;border:none;background:none;border-radius:10px"><input class="inp" id="cf-na" value="${esc(c.teamA.name)}"></div>
        <div class="fg" style="display:flex;gap:6px"><input type="color" id="cf-cb" value="${esc(c.teamB.color)}" style="width:46px;height:46px;border:none;background:none;border-radius:10px"><input class="inp" id="cf-nb" value="${esc(c.teamB.name)}"></div></div>
      <button class="btn primary full" data-act="saveCfg">💾 Guardar</button></div>
    <div class="card"><div class="h2" style="margin-top:0">Foto de portada</div>
      ${S.config.heroPhoto ? `<div style="height:130px;border-radius:14px;background:center/cover url('${esc(S.config.heroPhoto)}');margin-bottom:10px;border:1px solid var(--b2)"></div>` : '<p class="tiny mu" style="margin-bottom:10px">Pon una foto vuestra (del campo, del equipo…) de fondo en el cartel de la portada.</p>'}
      <div class="row2"><button class="btn ghost" data-act="heroPhoto">📸 ${S.config.heroPhoto ? 'Cambiar' : 'Subir foto'}</button>${S.config.heroPhoto ? '<button class="btn danger" data-act="heroPhotoDel">Quitar</button>' : '<span></span>'}</div></div>
    <div class="card"><div class="h2" style="margin-top:0">PIN de administrador</div>
      <div class="grid2"><input class="inp" type="password" inputmode="numeric" id="cf-p1" placeholder="Nuevo PIN" autocomplete="new-password"><input class="inp" type="password" inputmode="numeric" id="cf-p2" placeholder="Repetir" autocomplete="new-password"></div>
      <p class="tiny mu" style="margin:8px 0 10px">Mínimo 4 cifras. Cambiarlo cierra la sesión en los demás móviles.</p>
      <button class="btn ghost full" data-act="savePin">🔑 Cambiar PIN</button></div>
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
    teamA: { name: $('#cf-na').value.trim() || 'Morado', color: $('#cf-ca').value }, teamB: { name: $('#cf-nb').value.trim() || 'Amarillo', color: $('#cf-cb').value } });
  document.activeElement?.blur(); toast('✅ Ajustes guardados');
});
ACT.savePin = needAdmin(async () => {
  const a = $('#cf-p1').value.trim(), b2 = $('#cf-p2').value.trim();
  if (a.length < 4){ toast('⚠️ El PIN necesita 4 cifras o más'); return; }
  if (a !== b2){ toast('⚠️ Los dos PIN no coinciden'); return; }
  const h = await sha(a); setAdmin(true, h); // primero la sesión local, para no cerrarla al cambiar el PIN
  await update(ref(db, 'config'), { adminPinHash: h, adminPin: null }); toast('🔑 PIN cambiado');
});
// Copia de seguridad: un archivo .json con todo (menos el PIN) que se puede volver a cargar
const BACKUP_NODES = ['config','players','guests','matches','activeMatch','seasons','events','news','caja'];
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

// ════════════════════════════════════════════════════════════════
//  ARRANQUE
// ════════════════════════════════════════════════════════════════
[['inicio','home'],['partidos','ball'],['clasificacion','trophy'],['jugadores','users'],['mas','grid']].forEach(([n,i]) => { const a = $(`.nav a[data-nav="${n}"] .ic`); if (a) a.innerHTML = ic(i); });
route();
setTimeout(() => { $('#splash')?.classList.add('out'); }, 9000);
setTimeout(() => { if (loaded.size < 3) $('#app').innerHTML = `<div class="alert red">⚠️ No se pudo conectar con la base de datos. Comprueba tu conexión y recarga.</div>`; }, 12000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
