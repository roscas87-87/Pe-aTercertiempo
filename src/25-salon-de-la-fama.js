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

