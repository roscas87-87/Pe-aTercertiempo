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
      <div class="poster-club"><img src="/logo-128.jpg" alt="" width="42" height="42" decoding="async"><b>${esc(c.name.toUpperCase())}</b></div>
      <span class="poster-j">${live ? 'EN DIRECTO' : 'JORNADA ' + (ms.length + jPrev(act) + 1)}${act ? ' · ' + esc(act.name.toUpperCase()) : ''}</span>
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

  if (act?.startDate > today()) h += `<div class="alert info">🏁 <span><b>${esc(act.name)}</b> empieza el <b>${fDate(act.startDate, { weekday: 'long', day: 'numeric', month: 'long' })}</b>. ¡Id calentando! 🔥</span></div>`;
  else if (act?.endPlanned && today() > act.endPlanned) h += `<div class="alert info${IS_ADMIN ? ' tap" data-act="go" data-arg="temporadas' : ''}">🏖️ <span><b>${esc(act.name)}</b> terminaba el ${fDate(act.endPlanned, { day: 'numeric', month: 'long' })}.${IS_ADMIN ? ' <b>Ciérrala en Temporadas</b> para ver los premios →' : ' ¡Gracias por la temporada!'}</span></div>`;
  if (!am?.scheduled){ const reg = regularMatchDate(), k = ymd(reg), why = noMatch()[k];
    if (why != null) h += `<div class="alert info">🎄 <span>El <b>${reg.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</b> no hay partido${why ? ` (${esc(why)})` : ''}. Volvemos el <b>${nm.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</b> ⚽</span></div>`; }
  if (IS_ADMIN && am?.scheduled && am.date <= today()) h += `<div class="alert info tap" data-act="liveFinish" style="border-color:rgba(245,194,43,.5)">🏁 <span>${am.date === today() ? '¿Ya habéis jugado?' : `El partido del ${esc(fDay(am.date))} ya se jugó.`} <b>Pon el resultado final →</b></span></div>`;
  h += `<a class="card tap juego-cta" href="/juego.html"><span class="jc-ic">🎯</span><span><b>¿Quieres calentar?</b><small>Tanda de 5 penaltis · cada punto es 1 ficha para el casino 🎰</small></span><span class="jc-go">Jugar ›</span></a>`;
  { let fi = 0; try { fi = +localStorage.getItem('p3t_casino_fichas') || 0; } catch {}
    h += `<a class="card tap casino-cta" href="/casino.html"><span class="jc-ic">🎰</span><span><b>Casino 3T <em>· para los más ludópatas</em></b><small>${fi >= 10 ? `Tienes <strong>${fi.toLocaleString('es-ES')} fichas</strong> · tragaperras y ruleta` : 'Si quieres jugar, fichas has de ganar: mete penaltis y juégatelas 😏'}</small></span><span class="jc-go">Entrar ›</span></a>`; }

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

