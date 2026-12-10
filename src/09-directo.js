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

