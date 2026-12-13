// ── Temporadas
PAGES.temporadas = () => {
  const act = activeSeason(); let h = `<div class="h1">Temporadas</div>`;
  if (act){
    const t = table(act), ms = matchesOf(act);
    h += `<div class="card goldish"><div style="display:flex;justify-content:space-between;align-items:center"><span class="bdg ok">● En curso</span><span class="tiny mu">${fDate(act.startDate)}${act.endPlanned ? ' → ' + fDate(act.endPlanned) : ''}</span></div>
      <div style="font-family:var(--fd);font-size:32px;margin:8px 0 2px">${esc(act.name)}</div>
      ${(() => { if (!act.endPlanned || !act.startDate) return ''; const a = dt(act.startDate), z = dt(act.endPlanned), q = Math.max(0, Math.min(1, (Date.now() - a) / (z - a || 1))), left = Math.max(0, Math.ceil((z - Date.now()) / (7 * 864e5)));
        return `<div style="margin:8px 0 4px;height:8px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden"><div style="height:100%;width:${Math.round(q * 100)}%;background:linear-gradient(90deg,var(--gold),#ffdf73)"></div></div><div class="tiny mu" style="margin-bottom:8px">${q >= 1 ? 'Temporada terminada' : `${Math.round(q * 100)}% de la temporada · quedan unas ${plural(left, 'semana')}`}</div>`; })()}
      <div class="mu small" style="margin-bottom:12px">${plural(ms.length + jPrev(act),'jornada')}${jPrev(act) ? ` (${jPrev(act)} antes de la web)` : ''} · ${plural(rosterSize(act),'jugador','jugadores')}${act.initial && Object.keys(act.initial).length ? ' · con puntos iniciales' : ''}</div>
      ${t.length ? miniTable(t.slice(0,5)) : '<div class="alert info">Aún no hay partidos. ¡Al próximo partido arranca!</div>'}
      <button class="btn ghost full" style="margin-top:10px" data-act="go" data-arg="clasificacion">📊 Clasificación completa</button>
      ${IS_ADMIN ? `<div class="row2" style="margin-top:8px"><button class="btn ghost" data-act="seasonRoster">👥 Jugadores</button><button class="btn ghost" data-act="seasonEdit">✏️ Puntos iniciales</button></div>
        <button class="btn ghost full" style="margin-top:8px" data-act="seasonDates">📅 Fechas y jornadas</button>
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
    <div class="grid2"><div class="fg"><label class="fl">Acaba (más o menos)</label><input class="inp" type="date" id="sn-end" value="${defaultSeasonEnd()}"></div>
      <div class="fg"><label class="fl">Jornadas ya jugadas</label><input class="inp" type="number" inputmode="numeric" min="0" max="60" id="sn-jprev" value="0"></div></div>
    <p class="tiny mu" style="margin:-4px 0 14px">Si empezáis a usar la web con la temporada ya empezada, pon cuántas jornadas se han jugado y la numeración seguirá desde ahí.</p>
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
    const endPlanned = $('#sn-end', b).value || null, jp = Math.max(0, Math.min(60, parseInt($('#sn-jprev', b).value) || 0));
    if (endPlanned && endPlanned <= startDate){ toast('⚠️ La fecha de fin tiene que ser después del inicio'); return; }
    upd['seasons/' + id] = { name, startDate, ...(endPlanned ? { endPlanned } : {}), ...(jp ? { jPrev: jp } : {}), status:'active', roster: Object.fromEntries([...sel].map(k => [k, true])), initial, createdAt: Date.now() };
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


// Fin de temporada por defecto: el 30 de junio siguiente
function defaultSeasonEnd(){ const d = new Date(), y = d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear(); return y + '-06-30'; }
ACT.seasonDates = needAdmin(() => {
  const act = activeSeason(); if (!act) return;
  const b = openSheet('📅 Fechas y jornadas', `<p class="mu small" style="margin-bottom:12px">Cuándo empieza y cuándo acaba ${esc(act.name)}. La fecha de fin es orientativa: la temporada se cierra cuando tú le das a “Cerrar temporada”.</p>
    <div class="grid2"><div class="fg"><label class="fl">Empieza</label><input class="inp" type="date" id="sd-start" value="${esc(act.startDate || today())}"></div>
      <div class="fg"><label class="fl">Acaba (más o menos)</label><input class="inp" type="date" id="sd-end" value="${esc(act.endPlanned || '')}"></div></div>
    <div class="fg"><label class="fl">Jornadas jugadas antes de usar la web</label><input class="inp" type="number" inputmode="numeric" min="0" max="60" id="sd-jprev" value="${jPrev(act)}"></div>
    <p class="tiny mu">Ahora mismo vais por la <b>jornada ${matchesOf(act).length + jPrev(act)}</b>. Si en vuestra liga ya se habían jugado jornadas antes de empezar con la web, ponlas aquí y la numeración se corrige en todos lados.</p>
    <div class="sheet-foot"><button class="btn primary full" id="sd-save">💾 Guardar</button></div>`);
  $('#sd-save', b).onclick = async () => {
    const st = $('#sd-start', b).value, en = $('#sd-end', b).value || null, jp = Math.max(0, Math.min(60, parseInt($('#sd-jprev', b).value) || 0));
    if (!st) return toast('⚠️ Pon la fecha de inicio');
    if (en && en <= st) return toast('⚠️ La fecha de fin tiene que ser después del inicio');
    await update(ref(db, 'seasons/' + act._key), { startDate: st, endPlanned: en, jPrev: jp || null }); closeAllSheets(); toast('✅ Temporada actualizada');
  };
});
