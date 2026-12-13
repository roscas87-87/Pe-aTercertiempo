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
    <div class="card"><div class="h2" style="margin-top:0">📅 Días sin partido</div>
      <p class="tiny mu" style="margin-bottom:10px">Festivos o semanas que no se juega. La cuenta atrás se los salta y en Inicio sale el aviso de cuándo se vuelve.</p>
      ${(() => { const L = Object.entries(noMatch()).filter(([k]) => k >= today()).sort();
        return L.length ? L.map(([k, w]) => `<div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-bottom:1px solid var(--b1)"><span style="flex:1"><b>${(t => t[0].toUpperCase() + t.slice(1))(dt(k).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }))}</b>${w ? ` <span class="mu small">· ${esc(w)}</span>` : ''}</span><button class="btn danger" style="min-height:32px;padding:0 10px" data-act="noMatchDel" data-arg="${k}" aria-label="Quitar ${k}">✕</button></div>`).join('') : '<p class="small mu">No hay ningún día marcado.</p>'; })()}
      ${(() => { const F = festivosSugeridos().slice(0, 4); return F.length ? `<p class="tiny mu" style="margin:12px 0 6px">Festivos que caen en día de partido:</p><div style="display:flex;flex-wrap:wrap;gap:6px">${F.map(([k, f]) => `<button class="btn ghost" style="min-height:34px;font-size:13px" data-act="noMatchAdd" data-arg="${k}|${esc(f)}">＋ ${dt(k).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} · ${esc(f)}</button>`).join('')}</div>` : ''; })()}
      <div class="grid2" style="margin-top:12px"><input class="inp" type="date" id="nm-date" min="${today()}" aria-label="Fecha sin partido"><input class="inp" id="nm-why" maxlength="40" placeholder="Motivo (opcional)" aria-label="Motivo"></div>
      <button class="btn ghost" style="width:100%;margin-top:8px" data-act="noMatchAdd">＋ Añadir día sin partido</button></div>
    <div class="card"><div class="h2" style="margin-top:0">🎯 Ranking del juego</div>
      <p class="tiny mu" style="margin-bottom:10px">Las tandas de penaltis que guarda la gente. Si alguien pone un nombre de broma o una puntuación rara, la puedes borrar.</p>
      <div class="row2"><button class="btn ghost" data-act="rkAdmin">👀 Ver y borrar</button><a class="btn ghost" href="/juego.html">⚽ Abrir el juego</a></div></div>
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

// ── Ranking del juego de penaltis (/ranking): el admin puede borrar entradas
ACT.rkAdmin = needAdmin(async () => {
  let L = [];
  try { L = Object.entries((await get(ref(db, 'ranking'))).val() || {}).map(([id, e]) => ({ id, ...e })).sort((a, b) => (b.t || 0) - (a.t || 0)); } catch { return toast('⚠️ No se pudo cargar el ranking'); }
  const row = e => `<div class="li" style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.06)">
    <div style="flex:1;min-width:0"><b>${esc(e.n)}</b> <span class="mu small">${e.g}/5 · ${e.p} pts</span><div class="tiny mu">${e.t ? new Date(e.t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</div></div>
    <button class="btn danger" style="min-height:34px;padding:0 12px" data-act="rkDel" data-arg="${esc(e.id)}" aria-label="Borrar tanda de ${esc(e.n)}">✕</button></div>`;
  openSheet('🎯 Ranking del juego', L.length ? `<p class="mu small" style="margin-bottom:8px">${plural(L.length, 'tanda guardada', 'tandas guardadas')}, la más reciente arriba.</p>${L.slice(0, 200).map(row).join('')}
    <button class="btn danger" style="width:100%;margin-top:12px" data-act="rkClear">🗑️ Vaciar todo el ranking</button>` : '<p class="mu">Todavía nadie ha guardado una tanda.</p>');
});
ACT.rkDel = needAdmin(async id => { if (!/^[-\w]+$/.test(id || '')) return; await dbUpdate({ ['ranking/' + id]: null }); closeAllSheets(); toast('🗑️ Borrada'); ACT.rkAdmin(); });
ACT.rkClear = needAdmin(() => confirmBox('¿Vaciar todo el ranking del juego?', 'Vaciar', async () => { await dbUpdate({ ranking: null }); closeAllSheets(); toast('🗑️ Ranking vaciado'); }));

// ── Días sin partido
ACT.noMatchAdd = needAdmin(async arg => {
  let k, w;
  if (arg){ [k, w] = String(arg).split('|'); } else { k = $('#nm-date')?.value; w = ($('#nm-why')?.value || '').trim().slice(0, 40); }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(k || '')) return toast('Elige una fecha');
  await update(ref(db, 'config/noMatch'), { [k]: w || '' }); toast(`📅 ${fDate(k, { day: 'numeric', month: 'long' })}: sin partido`);
});
ACT.noMatchDel = needAdmin(async k => { if (!/^\d{4}-\d{2}-\d{2}$/.test(k || '')) return; await update(ref(db, 'config/noMatch'), { [k]: null }); toast('Quitado'); });
