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
  const s = m.seasonId ? seasonObj(m.seasonId) : null, j = matchesOf(s).findIndex(x => x._key === k) + 1 + jPrev(s);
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
