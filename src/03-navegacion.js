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
    $('#hdr-sub').textContent = act ? `${act.name} · Jornada ${matchesOf(act).length + jPrev(act)}` : (IS_ADMIN ? 'Modo administrador' : ' ');
    if (loaded.size < 3){ return; }
    if (IS_ADMIN && loaded.has('guests') && loaded.has('players') && Object.keys(S.guests || {}).length && !render._mig){
      render._mig = true; const upd = {};
      for (const [k, g] of Object.entries(S.guests)){ upd['players/' + k] = { name: g.name, rol:'invitado', pos:'Centrocampista', pay:'pendiente', createdAt: g.createdAt || Date.now(), ...(g.lastPlayed ? { lastPlayed: g.lastPlayed } : {}) }; upd['guests/' + k] = null; }
      dbUpdate(upd);
    }
    if (!render._splash){ render._splash = true;
      const sub = $('#in-sub'), act0 = activeSeason(); if (sub && act0) sub.textContent = `${act0.name} · Jornada ${matchesOf(act0).length + jPrev(act0) + (S.activeMatch ? 1 : 0)}`.toUpperCase();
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
// ── Accesibilidad: lo que se puede tocar también funciona con teclado y lector de pantalla
const A11Y_LABEL = { delMov:'Borrar movimiento', remind:'Recordar por WhatsApp', delMulta:'Quitar multa', payMultas:'Marcar multas como pagadas',
  sponsorMove:'Mover patrocinador', sponsorEdit:'Editar patrocinador', music:'Música de la portada', adminBtn:'Acceso de administrador' };
function a11y(root){
  if (!root?.querySelectorAll) return;
  root.querySelectorAll('[data-act]:not(button):not(a):not(input):not(select):not([tabindex])').forEach(el => { el.tabIndex = 0; el.setAttribute('role', 'button'); });
  root.querySelectorAll('button:not([aria-label])').forEach(b => { if (/\p{L}{2,}/u.test(b.textContent)) return;
    const l = b.title || A11Y_LABEL[b.dataset.act] || (b.dataset.act ? b.dataset.act.replace(/([A-Z])/g, ' $1').toLowerCase() : ''); if (l) b.setAttribute('aria-label', l); });
}
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && a11y(n.parentElement || n)))).observe(document.body, { childList:true, subtree:true });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && sheets.length){ closeSheet(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[role=button][data-act]')){ e.preventDefault(); e.target.click(); }
});
const needAdmin = fn => (...a) => { if (!IS_ADMIN){ toast('🔒 Solo el administrador'); return; } return fn(...a); };
ACT.adminBtn = () => IS_ADMIN
  ? confirmBox('¿Cerrar la sesión de administrador en este móvil?', 'Cerrar sesión', async () => { await signOut(auth); toast('👋 Sesión cerrada'); }, false)
  : openLogin();
ACT.go = p => { location.hash = '#/' + p; };

