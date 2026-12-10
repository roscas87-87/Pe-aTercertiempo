// ── 10. RESUMEN DEL AÑO ("tu año en la peña") ───────────────────
const yearsList = () => [...new Set(allMatches().map(m => (m.date || '').slice(0, 4)).filter(Boolean))].sort().reverse();
function wrapYearOf(k){ const ys = [...new Set(allMatches().filter(m => sideOf(m, k)).map(m => (m.date || '').slice(0, 4)).filter(Boolean))].sort(); return ys.includes(String(new Date().getFullYear())) ? String(new Date().getFullYear()) : ys.pop() || String(new Date().getFullYear()); }
function wrapData(k, y){
  const ms = allMatches().filter(m => (m.date || '').startsWith(y)), mine = ms.filter(m => sideOf(m, k)), st = blank(); mine.forEach(m => addMatch(st, m, k));
  const mate = pairsOf(mine).filter(x => (x.a === k || x.b === k) && x.n >= 2).sort((a, b) => b.v - a.v || pct(b.v, b.n) - pct(a.v, a.n))[0];
  const riv = rivalsOf(mine).filter(r => r.x === k), nem = riv.filter(r => r.d >= 2 && r.d > r.v).sort((a, b) => b.d - a.d)[0], vic = riv.filter(r => r.v >= 2 && r.v > r.d).sort((a, b) => b.v - a.v)[0];
  const byM = {}; mine.forEach(m => { const mm = m.date.slice(0, 7); byM[mm] = (byM[mm] || 0) + +(m.goalScorers?.[k] || 0); });
  const bm = Object.entries(byM).sort((a, b) => b[1] - a[1])[0];
  const bg = [...mine].sort((a, b) => (+(b.goalScorers?.[k] || 0)) - (+(a.goalScorers?.[k] || 0)))[0];
  let w = 0, bw = 0; mine.forEach(m => { w = sideRes(m, sideOf(m, k)) === 'V' ? w + 1 : 0; bw = Math.max(bw, w); });
  const gr = everyone().map(p => { let g = 0; ms.forEach(m => g += +(m.goalScorers?.[p._key] || 0)); return { k:p._key, g }; }).filter(x => x.g > 0).sort((a, b) => b.g - a.g);
  const rank = st.goals ? gr.findIndex(x => x.k === k) + 1 : 0;
  return { y, ms, mine, st, mate, mateK: mate ? (mate.a === k ? mate.b : mate.a) : null, nem, vic, bm, bg, bgN: +(bg?.goalScorers?.[k] || 0), bw, rank, att: pct(mine.length, ms.length) };
}
function wrapLines(k, d){
  const l = [];
  if (d.mateK) l.push(['🤝', 'Tu socio', pName(d.mateK), `${d.mate.v} victorias juntos`]);
  if (d.nem) l.push(['😈', 'Tu bestia negra', pName(d.nem.y), `te ganó ${d.nem.d} de ${d.nem.n}`]); else if (d.vic) l.push(['😎', 'Tu víctima', pName(d.vic.y), `le ganaste ${d.vic.v} de ${d.vic.n}`]);
  if (d.bm?.[1]) l.push(['📅', 'Tu mejor mes', MONTHS[+d.bm[0].slice(5) - 1], plural(d.bm[1], 'gol', 'goles')]);
  if (d.bgN >= 2) l.push(['🎯', 'Tu partidazo', `${d.bgN} goles`, fDate(d.bg.date, { day:'numeric', month:'long' })]);
  if (d.bw >= 2) l.push(['🔥', 'Tu mejor racha', `${d.bw} victorias`, 'seguidas']);
  if (d.rank) l.push(['⚽', 'Goleadores de la peña', `#${d.rank}`, 'en el ranking del año']);
  return l;
}
PAGES.resumen = () => {
  const ys = yearsList(); let h = `<div class="h1">Resumen del año ${ys.length ? `<select class="sel" style="margin-left:auto" data-change="wyear">${ys.map(y => `<option ${y === (UI.wyear || ys[0]) ? 'selected' : ''}>${y}</option>`).join('')}</select>` : ''}</div>`;
  if (!ys.length) return h + `<div class="empty"><div class="i">🎁</div><p>Aún no hay partidos.</p></div>`;
  const y = ys.includes(UI.wyear) ? UI.wyear : ys[0], ms = allMatches().filter(m => m.date.startsWith(y));
  const goals = ms.reduce((t, m) => t + (+m.scoreA || 0) + (+m.scoreB || 0), 0);
  const ppl = everyone().map(p => ({ p, d: wrapData(p._key, y) })).filter(x => x.d.mine.length).sort((a, b) => b.d.mine.length - a.d.mine.length || b.d.st.goals - a.d.st.goals);
  const tg = [...ppl].sort((a, b) => b.d.st.goals - a.d.st.goals)[0];
  h += `<div class="card goldish center"><div class="tiny mu" style="font-weight:800;letter-spacing:1px">LA PEÑA EN ${y}</div>
    <div class="grid3" style="margin-top:10px"><div class="stat"><div class="v gold">${cnt(ms.length)}</div><div class="l">Partidos</div></div><div class="stat"><div class="v">${cnt(goals)}</div><div class="l">Goles</div></div><div class="stat"><div class="v">${cnt(ppl.length)}</div><div class="l">Jugadores</div></div></div>
    ${tg?.d.st.goals ? `<div class="small mu" style="margin-top:10px">👟 Máximo goleador: <b style="color:var(--tx)">${esc(tg.p.name)}</b> (${tg.d.st.goals})</div>` : ''}</div>
    <div class="h2">🎁 El año de cada uno</div><p class="tiny mu" style="margin:-4px 0 8px">Toca tu nombre para ver tu resumen y sacar la imagen para los estados.</p>`
    + ppl.map(({ p, d }) => `<div class="rk" data-act="wrapped" data-arg="${esc(p._key)}|${y}">${ava(p, 36)}<div style="flex:1;min-width:0"><b>${esc(p.name)}</b>${inv(p._key)}<div class="tiny mu">${plural(d.mine.length, 'partido')} · ${d.st.goals} goles · ${d.st.wins} victorias</div></div><span class="gold">🎁</span></div>`).join('');
  return h;
};
ACT.wrapped = arg => {
  const [k, y] = arg.split('|'), d = wrapData(k, y), p = person(k); if (!d.mine.length){ toast(`No jugó en ${y}`); return; }
  const b = openSheet('', `<div class="wrap-hd"><div style="font-weight:800;letter-spacing:.5px;color:var(--gold);font-size:13px">Tu ${y} en la peña</div>${ava({ ...p, _key:k }, 84)}<div style="font-family:var(--fd);font-size:34px;margin-top:6px">${esc(p.name)}</div>
      <div class="mu small">Viniste al <b style="color:var(--tx)">${d.att}%</b> de los partidos</div></div>
    <div class="grid3"><div class="stat"><div class="v gold">${cnt(d.mine.length)}</div><div class="l">Partidos</div></div><div class="stat"><div class="v ok">${cnt(d.st.wins)}</div><div class="l">Victorias</div></div><div class="stat"><div class="v">${cnt(d.st.goals)}</div><div class="l">Goles</div></div>
      <div class="stat"><div class="v">${cnt(d.st.assists)}</div><div class="l">Asist.</div></div><div class="stat"><div class="v gold">${cnt(d.st.mvp)}</div><div class="l">MVP</div></div><div class="stat"><div class="v">${pct(d.st.wins, d.mine.length)}%</div><div class="l">Ganados</div></div></div>
    <div class="card" style="padding:4px 14px;margin-top:12px">${wrapLines(k, d).map(([i, t, v, s]) => `<div class="trow" style="padding:9px 0"><span style="font-size:20px;width:28px;text-align:center">${i}</span><span class="nm">${t}: <b>${esc(v)}</b><div class="tiny mu" style="font-weight:500">${esc(s)}</div></span></div>`).join('') || '<div class="mu small" style="padding:10px 0">Juega más partidos para descubrir tus datos curiosos.</div>'}</div>
    <button class="btn gold full" style="margin-top:12px" data-act="wrapImg" data-arg="${esc(k)}|${y}">🖼️ Imagen para estados</button>`);
  b.parentElement.querySelector('.sheet-t')?.remove(); countUp(b);
};
async function wrapCanvas(k, y){
  const d = wrapData(k, y), p = person(k), W = 1080, H = 1920, { cv, x } = await baseCanvas(W, H);
  glowAt(x, W / 2, 470, 560, .35); await logoAt(x, W / 2, 130, 62);
  x.fillStyle = '#f5c22b'; x.font = `800 34px ${CFB}`; x.fillText(`TU ${y} EN LA ${cfg().name.toUpperCase()}`, W / 2, 255, W - 80);
  await faceAt(x, k, W / 2, 470, 175);
  x.fillStyle = '#fff'; x.font = `130px ${CFD}`; x.fillText(String(p.name || '').toUpperCase(), W / 2, 770, W - 80);
  x.fillStyle = '#d9c9cc'; x.font = `600 34px ${CFB}`; x.fillText(`Viniste al ${d.att}% de los partidos`, W / 2, 828);
  const cells = [[d.mine.length, 'PARTIDOS'], [d.st.wins, 'VICTORIAS'], [d.st.goals, 'GOLES'], [d.st.assists, 'ASIST.'], [d.st.mvp, 'MVP'], [pct(d.st.wins, d.mine.length) + '%', 'GANADOS']];
  cells.forEach(([v, l], i) => { const cx = 100 + (i % 3) * 340, cy = 880 + Math.floor(i / 3) * 190; rrect(x, cx, cy, 300, 165, 28, 'rgba(0,0,0,.4)', 'rgba(245,194,43,.35)');
    x.fillStyle = i === 0 || i === 4 ? '#f5c22b' : '#fff'; x.font = `96px ${CFD}`; x.fillText(String(v), cx + 150, cy + 100); x.fillStyle = '#a7959a'; x.font = `800 24px ${CFB}`; x.fillText(l, cx + 150, cy + 140); });
  let yy = 1310; for (const [i, t, v, s] of wrapLines(k, d).slice(0, hasSponsors() ? 4 : 5)){ x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = `52px ${CFB}`; x.fillText(i, 110, yy + 10);
    x.fillStyle = '#a7959a'; x.font = `800 24px ${CFB}`; x.fillText(t.toUpperCase(), 200, yy - 22); x.fillStyle = '#fff'; x.font = `700 40px ${CFB}`; x.fillText(`${v}  ·  ${s}`, 200, yy + 24, W - 300); yy += 108; }
  x.textAlign = 'center'; await footAt(x, W, H); return cv;
}
ACT.wrapImg = async arg => { const [k, y] = arg.split('|'); toast('🖼️ Preparando la imagen…', 1500); await showCanvas(await wrapCanvas(k, y), `🎁 ${esc(pName(k))} · ${y}`, `${norm(pName(k)).replace(/ /g, '-')}-${y}.png`); };

