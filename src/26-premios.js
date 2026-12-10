// ── 9. GALA DE PREMIOS DE TEMPORADA ─────────────────────────────
function seasonAwards(s){
  const t = table(s).filter(p => p.played > 0), ms = matchesOf(s), N = ms.length; if (!t.length) return [];
  const minH = Math.max(2, Math.ceil(N / 3)), reg = t.filter(p => p.played >= minH), ppg = p => p.pts / p.played;
  const best = (l, f) => [...l].sort((a, b) => f(b) - f(a) || b.played - a.played)[0];
  const gkAll = t.filter(p => p.pos === 'Portero'), gkMax = Math.max(0, ...gkAll.map(p => p.played)), gks = gkAll.filter(p => p.played >= Math.min(minH, gkMax));
  const aw = [], add = (i, n, k, d, fun = false) => { if (k) aw.push({ i, n, k, d, fun }); };
  add('🏆', 'Campeón', t[0]._key, `${t[0].pts} puntos en ${plural(t[0].played, 'partido')}`);
  const g = best(t, p => p.goals); if (g.goals) add('👟', 'Bota de Oro', g._key, `${g.goals} goles`);
  const mv = best(t, p => p.mvp); if (mv.mvp) add('⭐', 'Balón de Oro', mv._key, `${plural(mv.mvp, 'vez', 'veces')} MVP`);
  if (gks.length){ const z = [...gks].sort((a, b) => a.conceded / a.played - b.conceded / b.played)[0]; add('🧤', 'Trofeo Zamora', z._key, `${(z.conceded / z.played).toFixed(1)} goles encajados por partido`); }
  const as = best(t, p => p.assists); if (as.assists) add('🅰️', 'Rey de las asistencias', as._key, `${as.assists} asistencias`);
  const pl = best(t, p => p.played); add('💪', 'Pulmón de acero', pl._key, `${pl.played} de ${N} partidos`);
  if (reg.length){ const r = best(reg, ppg); add('📈', 'El más regular', r._key, `${ppg(r).toFixed(2)} puntos por partido`); }
  const all = allMatches(), firstIn = k => all.find(m => sideOf(m, k));
  const hasPast = all.some(m => m.seasonId !== s?._key && (m.date || '') < (ms[0]?.date || ''));
  const news = hasPast ? reg.filter(p => p.rol !== 'invitado' && firstIn(p._key)?.seasonId === s?._key) : [];
  if (news.length){ const r = best(news, ppg); add('🚀', 'Revelación', r._key, `en su primera temporada: ${r.pts} puntos`); }
  const pr = pairsOf(ms).filter(p => p.n >= Math.max(2, Math.ceil(N / 4))).sort((a, b) => pct(b.v, b.n) - pct(a.v, a.n) || b.n - a.n)[0];
  if (pr?.v) aw.push({ i:'🤝', n:'Dupla del año', k:pr.a, k2:pr.b, d:`${pr.v} victorias en ${pr.n} partidos juntos` });
  // los de risa
  const ros = players().filter(p => s?.roster ? s.roster[p._key] : stats(p._key, s).played > 0).map(p => ({ ...p, ...stats(p._key, s) })).sort((a, b) => a.played - b.played);
  if (ros[0] && N >= 4 && ros[0].played < N / 2) add('👻', 'El Fantasma', ros[0]._key, `solo vino a ${ros[0].played} de ${N} partidos`, true);
  if (gks.length > 1){ const z = [...gks].sort((a, b) => b.conceded / b.played - a.conceded / a.played)[0]; add('🧈', 'Manos de mantequilla', z._key, `${(z.conceded / z.played).toFixed(1)} goles encajados por partido`, true); }
  const cr = best(t, p => p.yellow + p.red * 2); if (cr.yellow + cr.red) add('🪓', 'El Carnicero', cr._key, `${plural(cr.yellow, 'amarilla')}${cr.red ? ` y ${plural(cr.red, 'roja')}` : ''}`, true);
  if (reg.length > 2){ const w = [...reg].sort((a, b) => ppg(a) - ppg(b))[0]; add('🐈‍⬛', 'El Gafe', w._key, `${ppg(w).toFixed(2)} puntos por partido`, true); }
  return aw;
}
const awName = a => a.k2 ? `${pName(a.k)} y ${pName(a.k2)}` : pName(a.k);
ACT.gala = sk => {
  const s = sk === '-' ? null : seasonObj(sk), aw = seasonAwards(s);
  if (!aw.length){ toast('Aún no hay partidos para dar premios'); return; }
  const live = s && !s.endDate, item = (a, i) => `<div class="wall ${a.fun ? 'v' : 'g'}" data-act="awardImg" data-arg="${esc(sk)}|${i}" style="cursor:pointer"><div class="e">${a.i}</div>
    <div style="flex:1;min-width:0"><div class="t">${esc(a.n)}</div><div class="n">${esc(awName(a))}</div><div class="d">${esc(a.d)}</div></div>
    ${ava({ ...person(a.k), _key:a.k }, 38)}${a.k2 ? `<div style="margin-left:-22px">${ava({ ...person(a.k2), _key:a.k2 }, 38)}</div>` : ''}</div>`;
  const b = openSheet(`🏅 Premios · ${esc(s?.name || 'Sin temporada')}`, `
    ${live ? `<div class="alert info">⏳ <span>La temporada sigue en juego: así quedarían los premios si acabara hoy.</span></div>` : ''}
    <button class="btn primary full" id="gl-go">🎬 Empezar la gala (de uno en uno)</button>
    <div id="gl-box"><div class="h2">🏆 Los premios</div>${aw.filter(a => !a.fun).map(a => item(a, aw.indexOf(a))).join('')}
    ${aw.some(a => a.fun) ? `<div class="h2">😂 Los otros premios</div>${aw.filter(a => a.fun).map(a => item(a, aw.indexOf(a))).join('')}` : ''}
    <p class="tiny mu center" style="margin:6px 0 10px">Toca un premio para sacar su imagen.</p>
    <button class="btn gold full" data-act="awardsImg" data-arg="${esc(sk)}">🖼️ Imagen con todos los premios</button></div>`);
  $('#gl-go', b).onclick = () => { let i = 0, shown = false; const box = $('#gl-box', b); $('#gl-go', b).remove();
    const step = () => { const a = aw[i];
      if (!a){ box.innerHTML = `<div class="center" style="padding:30px 0"><div style="font-size:60px">🍻</div><div style="font-family:var(--fd);font-size:30px;margin:8px 0">¡Y al tercer tiempo!</div><p class="mu small">Enhorabuena a todos los premiados.</p></div>
        <button class="btn gold full" data-act="awardsImg" data-arg="${esc(sk)}">🖼️ Imagen con todos los premios</button>`; confetti(); return; }
      box.innerHTML = `<div class="gala ${shown ? 'on' : ''}"><div class="gala-i">${a.i}</div><div class="gala-n">${esc(a.n)}</div>
        ${shown ? `<div class="gala-w">${ava({ ...person(a.k), _key:a.k }, 96)}${a.k2 ? ava({ ...person(a.k2), _key:a.k2 }, 96) : ''}</div><div class="gala-p">${esc(awName(a))}</div><div class="mu small">${esc(a.d)}</div>`
          : `<div class="gala-q">Y el premio es para…</div><div class="gala-dots"><i></i><i></i><i></i></div>`}
        <div class="tiny mu" style="margin-top:14px">${i + 1} de ${aw.length}</div></div>
        <button class="btn ${shown ? 'ghost' : 'gold'} full" id="gl-next">${shown ? (i + 1 < aw.length ? 'Siguiente premio →' : 'Terminar 🎉') : '🥁 ¡Desvelar!'}</button>
        ${shown ? `<button class="btn ghost full sm" style="margin-top:8px" data-act="awardImg" data-arg="${esc(sk)}|${i}">🖼️ Imagen de este premio</button>` : ''}`;
      $('#gl-next', b).onclick = () => { if (!shown){ shown = true; if (!a.fun) confetti(); } else { shown = false; i++; } step(); }; };
    step(); };
};
async function awardCanvas(s, a){
  const W = 1080, H = 1350, { cv, x } = await baseCanvas(W, H);
  await headAt(x, W, s?.name || 'Temporada'); glowAt(x, W / 2, 640, 560, a.fun ? .18 : .38);
  x.fillStyle = '#fff'; x.font = `150px ${CFB}`; x.fillText(a.i, W / 2, 360);
  x.fillStyle = a.fun ? '#ff8a8f' : '#f5c22b'; x.font = `112px ${CFD}`; x.fillText(a.n.toUpperCase(), W / 2, 500, W - 80);
  if (a.k2){ await faceAt(x, a.k, W / 2 - 170, 740, 175); await faceAt(x, a.k2, W / 2 + 170, 740, 175); } else await faceAt(x, a.k, W / 2, 740, 200);
  x.fillStyle = '#fff'; x.font = `${a.k2 ? 92 : 120}px ${CFD}`; x.fillText(awName(a).toUpperCase(), W / 2, 1070, W - 80);
  x.fillStyle = '#d9c9cc'; x.font = `700 38px ${CFB}`; x.fillText(a.d, W / 2, 1135, W - 100);
  await footAt(x, W, H); return cv;
}
async function awardsCanvas(s, aw){
  const W = 1080, rows = Math.ceil(aw.length / 2), H = Math.max(1350, 360 + rows * 200 + 90 + (hasSponsors() ? 80 : 0)), { cv, x } = await baseCanvas(W, H);
  await headAt(x, W, plural(matchesOf(s).length, 'jornada')); x.fillStyle = '#fff'; x.font = `100px ${CFD}`; x.fillText('PREMIOS ' + String(s?.name || '').toUpperCase(), W / 2, 285, W - 70);
  for (let i = 0; i < aw.length; i++){ const a = aw[i], cx = 60 + (i % 2) * 490, cy = 340 + Math.floor(i / 2) * 200;
    rrect(x, cx, cy, 470, 180, 26, a.fun ? 'rgba(226,39,47,.12)' : 'rgba(245,194,43,.1)', a.fun ? 'rgba(226,39,47,.4)' : 'rgba(245,194,43,.4)');
    await faceAt(x, a.k, cx + 80, cy + 90, 56, a.fun ? '#ff8a8f' : '#f5c22b');
    x.fillStyle = '#1a0b0e'; x.beginPath(); x.arc(cx + 122, cy + 132, 24, 0, Math.PI * 2); x.fill(); x.fillStyle = '#fff'; x.font = `28px ${CFB}`; x.textAlign = 'center'; x.fillText(a.i, cx + 122, cy + 142);
    x.textAlign = 'left'; x.fillStyle = a.fun ? '#ff8a8f' : '#f5c22b'; x.font = `800 22px ${CFB}`; x.fillText(a.n.toUpperCase(), cx + 160, cy + 56, 295);
    x.fillStyle = '#fff'; x.font = `48px ${CFD}`; x.fillText(awName(a).toUpperCase(), cx + 160, cy + 112, 295);
    x.fillStyle = '#a7959a'; x.font = `600 20px ${CFB}`; x.fillText(a.d, cx + 160, cy + 145, 295); x.textAlign = 'center'; }
  await footAt(x, W, H); return cv;
}
ACT.awardImg = async arg => { const [sk, i] = arg.split('|'), s = sk === '-' ? null : seasonObj(sk), a = seasonAwards(s)[+i]; if (!a) return;
  toast('🖼️ Preparando la imagen…', 1500); await showCanvas(await awardCanvas(s, a), `${a.i} ${esc(a.n)}`, `premio-${norm(a.n).replace(/ /g, '-')}.png`); };
ACT.awardsImg = async sk => { const s = sk === '-' ? null : seasonObj(sk), aw = seasonAwards(s); if (!aw.length) return;
  toast('🖼️ Preparando la imagen…', 1500); await showCanvas(await awardsCanvas(s, aw), '🏅 Todos los premios', `premios-${norm(s?.name || 'temporada').replace(/ /g, '-')}.png`); };

