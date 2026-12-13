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
      const j = matchesOf(act).findIndex(x => x._key === k) + 1 + jPrev(act);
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

