// ── 3. CRÓNICA AUTOMÁTICA ───────────────────────────────────────
function cronica(m){
  const c = cfg(), A = teamInfo(m, 'A'), B = teamInfo(m, 'B'), sA = +m.scoreA || 0, sB = +m.scoreB || 0;
  const s = m.seasonId ? seasonObj(m.seasonId) : null, sms = matchesOf(s), j = sms.findIndex(x => x._key === m._key) + 1 + jPrev(s);
  let seed = hashStr(m._key || 'x'); const pick = a => a[(seed = (seed * 31 + 7) % 2147483647) % a.length];
  const W = m.winner === 'A' ? A : m.winner === 'B' ? B : null, L = W === A ? B : W ? A : null;
  const hi = Math.max(sA, sB), lo = Math.min(sA, sB), d = hi - lo, N = k => `*${pName(k)}*`;
  const evs = Object.values(m.events || {}).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  let behind = 0; if (W && evs.length){ let a = 0, b = 0; evs.forEach(e => { e.side === 'A' ? a++ : b++; behind = Math.max(behind, W === A ? b - a : a - b); }); }
  const goals = Object.entries(m.goalScorers || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const title = !W ? (hi === 0 ? pick(['Empate a nada', 'Partido cerrojo', 'Ceros en el marcador']) : pick(['Reparto de puntos', 'Nadie se rinde', 'Tablas en el marcador']))
    : behind > 0 ? pick(['¡Remontada!', 'Remontada de las que se recuerdan', '¡Qué vuelta le dieron!'])
    : d >= 5 ? pick(['¡Paliza!', 'Exhibición total', 'Baile en toda regla'])
    : d === 1 ? pick(['Victoria por la mínima', 'Sufrido hasta el final', 'Tres puntos de infarto'])
    : pick(['Victoria con autoridad', 'Triunfo merecido', 'Sin discusión']);
  const out = [`📰 *${title.toUpperCase()}*`, `_${c.name}${j ? ` · Jornada ${j}` : ''} · ${fDay(m.date)}_`, ''];
  out.push(!W ? (hi === 0 ? `El ${A.name} y el ${B.name} no pasaron del 0-0 en un partido en el que mandaron las defensas.`
        : pick([`El ${A.name} y el ${B.name} firmaron un ${sA}-${sB} en un partido que pudo caer de cualquier lado.`, `Empate ${sA}-${sB} entre el ${A.name} y el ${B.name}, igualado de principio a fin.`]))
    : behind > 0 ? `El ${W.name} llegó a ir perdiendo de ${behind}, pero sacó el orgullo y acabó ganando ${hi}-${lo} al ${L.name}.`
    : d >= 5 ? pick([`El ${W.name} le pasó por encima al ${L.name}: ${hi}-${lo} y para casa.`, `Lo del ${W.name} fue un rodillo: ${hi}-${lo} a un ${L.name} que no supo por dónde le venían.`])
    : d === 1 ? pick([`El ${W.name} se llevó el partido por la mínima (${hi}-${lo}) ante un ${L.name} que lo intentó hasta el final.`, `Partido apretado que cayó del lado del ${W.name}: ${hi}-${lo} al ${L.name}.`])
    : pick([`El ${W.name} se impuso ${hi}-${lo} al ${L.name} sin pasar demasiados apuros.`, `Victoria clara del ${W.name}, que ganó ${hi}-${lo} al ${L.name}.`]));
  const big = goals.filter(([, n]) => n >= 2), rest = goals.filter(([, n]) => n === 1).map(([k]) => N(k)), gl = [];
  big.forEach(([k, n]) => gl.push(n >= 4 ? `${N(k)} se salió con ${n} goles 🤯` : n === 3 ? `${N(k)} firmó un hat-trick 🎩` : `${N(k)} hizo doblete`));
  if (rest.length) gl.push(`${big.length ? 'también ' : ''}${rest.length > 1 ? 'marcaron' : 'marcó'} ${listY(rest)}`);
  if (gl.length) out.push(gl.join(', ').replace(/^[a-z]/, x => x.toUpperCase()) + '.');
  if (m.pred != null && W){ const pw = m.winner === 'A' ? m.pred : 1 - m.pred; if (pw <= .4) out.push(`🔮 ¡Sorpresa! El pronóstico solo le daba un ${Math.round(pw * 100)}% al ${W.name}.`); else if (pw >= .62) out.push(`🔮 Se cumplió el pronóstico: el ${W.name} era favorito (${Math.round(pw * 100)}%).`); }
  if (m.nota) out.push('', `📝 ${m.nota}`);
  const dec = W && d === 1 ? [...evs].reverse().find(e => e.side === m.winner && e.k) : null;
  if (dec) out.push(`El gol decisivo fue de ${N(dec.k)}${dec.min ? ` en el minuto ${dec.min}` : ''}${dec.a ? `, a pase de ${N(dec.a)}` : ''}.`);
  const as = Object.entries(m.assists || {}).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1])[0];
  if (as) out.push(`${N(as[0])} repartió ${as[1]} asistencias.`);
  [[A, sB], [B, sA]].forEach(([T, ag]) => { const g = T.players.find(k => person(k).pos === 'Portero'); if (g && !ag) out.push(`Portería a cero para ${N(g)} 🧤.`); });
  const reds = Object.keys(m.redCards || {}), yel = Object.keys(m.yellowCards || {});
  if (reds.length) out.push(`🟥 Roja para ${listY(reds.map(N))}.`); else if (yel.length >= 2) out.push(`🟨 El árbitro sacó ${yel.length} amarillas.`);
  if (m.mvp) out.push('', `⭐ MVP: ${N(m.mvp)}. ${pick(['Elige la primera ronda 🍻', 'Hoy se le invita 🍻', 'Que lo apunten en el bar 🍻'])}`);
  if (sms[sms.length - 1]?._key === m._key){
    const t = table(s), prev = prevPositions(s);
    if (t[0]) out.push('', prev && prev[t[0]._key] !== 1 ? `🔝 ${N(t[0]._key)} es el nuevo líder con ${t[0].pts} puntos.`
      : `🔝 ${N(t[0]._key)} sigue líder con ${t[0].pts} puntos${!t[1] ? '' : t[0].pts === t[1].pts ? `, empatado con ${pName(t[1]._key)}` : `, ${plural(t[0].pts - t[1].pts, 'punto')} por delante de ${pName(t[1]._key)}`}.`);
    const hot = (W ? W.players : []).map(k => [k, streak(k, s)]).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1])[0];
    if (hot) out.push(`🔥 ${N(hot[0])} lleva ${hot[1]} victorias seguidas.`);
  }
  if (allMatches().slice(-1)[0]?._key === m._key) [...A.players, ...B.players].forEach(k => { const o = ovr(k), tr = ovrTrend(k); if (o >= 80 && o - tr < 80) out.push(`🥇 ${N(k)} sube a cromo de oro (media ${o}).`); });
  const na = newAch(m); if (na.length) out.push('', '🏅 *Logros nuevos*', ...na.slice(0, 8).map(x => `${x.a.i} ${pName(x.k)}: ${x.a.n}`));
  out.push('', `👉 ${location.origin}`);
  return out.join('\n');
}
const waHtml = t => esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|\s)_([^_\n]+)_/g, '$1<i class="mu">$2</i>').replace(/\n/g, '<br>');
ACT.cronicaShow = k => { if (!S.matches[k]) return; const txt = cronica({ ...S.matches[k], _key:k });
  const b = openSheet('📰 Crónica', `<div class="card cron">${waHtml(txt)}</div>
    <div class="row2"><button class="btn wa" id="cr-wa">📲 Al grupo</button><button class="btn ghost" id="cr-cp">📋 Copiar</button></div>`);
  $('#cr-wa', b).onclick = () => wa(txt);
  $('#cr-cp', b).onclick = async () => { try { await navigator.clipboard.writeText(txt); toast('📋 Copiada'); } catch { toast('⚠️ No se pudo copiar'); } }; };

