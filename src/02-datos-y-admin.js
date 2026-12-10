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

