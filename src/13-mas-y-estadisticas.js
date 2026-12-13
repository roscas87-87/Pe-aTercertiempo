// ════════════════════════════════════════════════════════════════
//  MÁS
// ════════════════════════════════════════════════════════════════
PAGES.mas = () => `<div class="h1">Más</div><div class="menu">
  <a href="#/temporadas"><span>${ic('flag')}</span><b>Temporadas</b><small>Palmarés y temporada actual</small></a>
  <a href="#/caja"><span>${ic('wallet')}</span><b>Caja</b><small>Cuotas, gastos y saldo</small></a>
  <a href="#/estadisticas"><span>${ic('chart')}</span><b>Estadísticas</b><small>Parejas, rivales y récords</small></a>
  <a href="#/muro"><span>${ic('medal')}</span><b>Gloria y Vergüenza</b><small>Lo mejor y lo peor</small></a>
  <a href="#/fama"><span>${ic('trophy')}</span><b>Salón de la Fama</b><small>Récords de siempre</small></a>
  <a href="#/resumen"><span>${ic('star')}</span><b>Resumen del año</b><small>El año de cada uno</small></a>
  <a href="/juego.html"><span>🎯</span><b>Juego</b><small>Tanda de penaltis para calentar</small></a>
  <a href="/casino.html"><span>🎰</span><b>Casino</b><small>Para los más ludópatas · fichas de mentira</small></a>
  <a href="/privacidad.html"><span>🔐</span><b>Privacidad y aviso legal</b><small>Qué datos guarda la web y quién la lleva</small></a>
  <a href="#/patrocinadores"><span>🤝</span><b>Patrocinadores</b><small>Los que nos apoyan</small></a>
  <a href="#/calendario"><span>${ic('cal')}</span><b>Calendario</b><small>Eventos y quedadas</small></a>
  <a href="#/noticias"><span>${ic('mega')}</span><b>Noticias</b><small>Avisos de la peña</small></a>
  <a href="#/normas"><span>${ic('rules')}</span><b>Normas</b><small>Cómo funciona la peña</small></a>
  <a href="#/ajustes"><span>${ic('gear')}</span><b>Ajustes</b><small>${IS_ADMIN ? 'Configuración y copias' : 'Acceso administrador'}</small></a></div>
  <div class="foot">Peña Tercer Tiempo · ${VERSION}<br>Para instalarla: menú del navegador → <b>Añadir a pantalla de inicio</b></div>`;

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
  h += `<div class="row2" style="margin-bottom:4px"><button class="btn ghost sm" data-act="go" data-arg="fama">🏛️ Salón de la Fama</button><button class="btn ghost sm" data-act="go" data-arg="resumen">🎁 Resumen del año</button></div>` + tomHtml();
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
  { const rl = players().map(p => ({ p, r: reliability(p._key) })).filter(x => x.r && x.r.total >= 3).sort((a, b) => b.r.nota - a.r.nota || b.r.att - a.r.att);
    if (rl.length >= 3){ const row = ({ p, r }, i, bad) => `<div class="rk" data-act="profile" data-arg="${esc(p._key)}"><span class="p" style="${!bad && i < 3 ? 'color:var(--gold)' : ''}">${bad ? '⚠️' : i + 1}</span>${ava(p, 32)}
        <div style="flex:1;min-width:0"><b>${esc(p.name)}</b><div class="tiny mu">Viene al ${r.att}%${r.noVino ? ` · ${plural(r.noVino, 'falta sin avisar', 'faltas sin avisar')}` : ''}${r.tarde ? ` · ${plural(r.tarde, 'tarde', 'tardes')}` : ''}</div></div><div class="v" style="color:${relColor(r.nota)}">${r.nota.toFixed(1)}</div></div>`;
      const worst = rl.filter(x => x.r.nota < 7).slice(-3).reverse();
      h += `<div class="h2">📅 Fiabilidad</div><p class="tiny mu" style="margin:-4px 0 8px">Nota sobre 10: cuánto viene y cuánto cumple las normas (faltas, bajas el jueves, llegar tarde…).</p>`
        + rl.slice(0, 5).map((x, i) => row(x, i)).join('') + (worst.length ? `<div class="tiny mu" style="margin:10px 0 6px;font-weight:700">Los que más fallan</div>` + worst.map(x => row(x, 0, true)).join('') : ''); } }
  const pm = ms.filter(m => m.pred != null && Math.abs(m.pred - .5) >= .03 && m.winner !== 'draw');
  if (pm.length >= 2){ const ok = pm.filter(m => predVerdict(m).ok).length;
    h += `<div class="h2">🔮 El pronóstico</div><div class="card" style="display:flex;align-items:center;gap:14px"><div style="font-family:var(--fd);font-size:44px;color:var(--gold);line-height:1">${pct(ok, pm.length)}%</div>
      <div class="small">Ha acertado <b>${ok} de ${pm.length}</b> partidos<div class="tiny mu">${ok / pm.length >= .6 ? 'La app sabe de fútbol 🤓' : ok / pm.length >= .45 ? 'Ni tan mal…' : 'Aquí manda el corazón, no la estadística 😅'}</div></div></div>`; }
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
  h += `<div class="h2">🤝 Duplas mágicas</div><p class="tiny mu" style="margin:-4px 0 8px">Quién gana más cuando juegan en el mismo equipo (mínimo ${minN} partidos juntos).</p>`
    + (top.length ? top.map(p => pairRow(p, true)).join('') : '<div class="mu small">Aún no hay parejas que hayan coincidido bastante.</div>');
  if (worst.length) h += `<div class="h2">💔 Parejas gafadas</div>` + worst.map(p => pairRow(p, false)).join('');
  // Conexiones de gol (pase de uno y gol del otro, apuntado en directo)
  const conn = {}; ms.forEach(m => Object.values(m.events || {}).forEach(e => { if (e.k && e.a){ const kk = e.a + '|' + e.k; conn[kk] = (conn[kk] || 0) + 1; } }));
  const cx = Object.entries(conn).filter(([, n]) => n >= 2).sort((a,b) => b[1] - a[1]).slice(0, 5);
  if (cx.length) h += `<div class="h2">🎯 Conexiones de gol</div><p class="tiny mu" style="margin:-4px 0 8px">Quién le da más goles a quién (de los partidos en directo).</p>`
    + cx.map(([kk, n]) => { const [a, g] = kk.split('|'); return `<div class="prow">${ava({...person(a),_key:a},34)}<div class="pi"><div class="pn">${esc(pName(a))} <span class="mu">→</span> ${esc(pName(g))}</div><div class="ps">${esc(pName(a))} pasa, ${esc(pName(g))} marca</div></div>
      <div class="center"><div style="font-family:var(--fd);font-size:26px;color:var(--gold)">${n}</div><div class="tiny mu">GOLES</div></div></div>`; }).join('');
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

