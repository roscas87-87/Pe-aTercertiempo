// ── EVOLUCIÓN Y RACHAS ──────────────────────────────────────────
// Gráfica de cada jugador (puesto en la tabla jornada a jornada + goles) y rachas:
// ganando, sin perder, marcando y sin faltar. Todo sale de los partidos guardados.

// Puesto de cada jugador después de cada jornada de la temporada
function positionsBySeason(s){
  const key = 'pos|' + (s?._key || '-'); if (memo.has(key)) return memo.get(key);
  const ms = matchesOf(s), ppl = everyone();
  const acc = {}; ppl.forEach(p => acc[p._key] = +(s?.initial?.[p._key]?.pts || 0) + (!s || s._key === S.config.activeSeason ? +(S.players[p._key]?.bonusPoints || 0) : 0));
  const played = {}; const out = [];
  ms.forEach(m => {
    ppl.forEach(p => { const sd = sideOf(m, p._key); if (!sd) return; played[p._key] = true; const r = sideRes(m, sd); acc[p._key] += r === 'V' ? 3 : r === 'E' ? 1 : 0; });
    const order = ppl.filter(p => played[p._key] || acc[p._key]).map(p => p._key).sort((a, b) => acc[b] - acc[a]);
    const pos = {}; order.forEach((k, i) => { pos[k] = i > 0 && acc[order[i - 1]] === acc[k] ? pos[order[i - 1]] : i + 1; });
    out.push({ pos, pts: { ...acc }, n: order.length });
  });
  memo.set(key, out); return out;
}

function playerChart(k, s = activeSeason()){
  const ms = matchesOf(s); if (ms.length < 2 || !ms.some(m => sideOf(m, k))) return '';
  const steps = positionsBySeason(s), off = jPrev(s);
  const n = ms.length, maxN = Math.max(2, ...steps.map(x => x.n));
  const W = 340, H = 200, P = { l: 26, r: 12, t: 14, b: 46 }, gH = 26;   // abajo, barras de goles
  const X = i => P.l + (n === 1 ? 0 : i * (W - P.l - P.r) / (n - 1));
  const Y = pos => P.t + (pos - 1) * (H - P.t - P.b - gH) / (maxN - 1);
  const pts = steps.map((st, i) => st.pos[k] ? [X(i), Y(st.pos[k]), st.pos[k], i] : null).filter(Boolean);
  const maxG = Math.max(1, ...ms.map(m => +(m.goalScorers?.[k] || 0)));
  const gBase = H - P.b + 4;
  const last = pts[pts.length - 1], best = pts.reduce((a, b) => b[2] < a[2] ? b : a, pts[0]);
  const tick = Math.ceil(n / 8);
  const yt = [...new Set([1, Math.ceil(maxN / 2), maxN])];
  return `<div class="h2">📈 Su temporada</div><div class="card" style="padding:10px 10px 6px">
    <div class="tiny mu" style="display:flex;justify-content:space-between;margin-bottom:4px"><span>Puesto en la tabla</span><span>Mejor puesto: <b style="color:var(--gold)">${best[2]}º</b> · Ahora: <b>${last[2]}º</b></span></div>
    <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución del puesto de ${esc(pName(k))} jornada a jornada">
      ${yt.map(v => `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,.07)"/><text x="${P.l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="10" fill="#a7959a" font-family="Inter">${v}º</text>`).join('')}
      <polyline points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}" fill="none" stroke="var(--gold)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
      ${pts.map(p => { const m = ms[p[3]], sd = sideOf(m, k), r = sd ? sideRes(m, sd) : null;
        return `<circle cx="${p[0]}" cy="${p[1]}" r="${r ? 4.5 : 2.5}" fill="${r === 'V' ? '#2fd27a' : r === 'E' ? '#f5c22b' : r === 'D' ? '#e2272f' : '#6b5a5e'}" stroke="#14070a" stroke-width="1.5"/>${m.mvp === k ? `<text x="${p[0]}" y="${p[1] - 8}" text-anchor="middle" font-size="11">⭐</text>` : ''}`; }).join('')}
      <line x1="${P.l}" x2="${W - P.r}" y1="${gBase + gH}" y2="${gBase + gH}" stroke="rgba(255,255,255,.1)"/>
      ${ms.map((m, i) => { const g = +(m.goalScorers?.[k] || 0); if (!g) return ''; const h = Math.max(4, g / maxG * gH);
        return `<rect x="${X(i) - 4}" y="${gBase + gH - h}" width="8" height="${h}" rx="2" fill="#2fd27a" opacity=".85"/><text x="${X(i)}" y="${gBase + gH - h - 3}" text-anchor="middle" font-size="9" fill="#2fd27a" font-family="Inter" font-weight="700">${g}</text>`; }).join('')}
      ${ms.map((m, i) => i % tick === 0 || i === n - 1 ? `<text x="${X(i)}" y="${H - 4}" text-anchor="middle" font-size="9.5" fill="#a7959a" font-family="Inter">J${i + 1 + off}</text>` : '').join('')}
    </svg>
    <div class="tiny mu center" style="margin-top:2px">Puntos de colores: <span style="color:#2fd27a">victoria</span> · <span style="color:#f5c22b">empate</span> · <span style="color:#e2272f">derrota</span> · ⭐ MVP · barras verdes: goles</div>
  </div>`;
}

// Rachas de un jugador en una temporada: actual y mejor de cada tipo
function streaksOf(k, s = activeSeason()){
  const key = 'rk|' + k + '|' + (s?._key || '-'); if (memo.has(key)) return memo.get(key);
  const ms = matchesOf(s), R = { win: [0, 0], unbeaten: [0, 0], scoring: [0, 0], present: [0, 0] };
  const bump = (t, ok) => { R[t][0] = ok ? R[t][0] + 1 : 0; R[t][1] = Math.max(R[t][1], R[t][0]); };
  ms.forEach(m => {
    const sd = sideOf(m, k);
    bump('present', !!sd);
    if (!sd) return;   // si no juega, las demás rachas ni suben ni se rompen
    const r = sideRes(m, sd);
    bump('win', r === 'V'); bump('unbeaten', r !== 'D'); bump('scoring', +(m.goalScorers?.[k] || 0) > 0);
  });
  memo.set(key, R); return R;
}
const STREAK_INFO = {
  win:      { i: '🔥', n: 'Ganando',     d: 'victorias seguidas', min: 3 },
  unbeaten: { i: '🛡️', n: 'Sin perder',  d: 'partidos sin perder', min: 4 },
  scoring:  { i: '⚽', n: 'Marcando',    d: 'partidos seguidos marcando', min: 3 },
  present:  { i: '📅', n: 'Sin faltar',  d: 'jornadas seguidas jugando', min: 6 },
};
function streaksHtml(k, s = activeSeason()){
  if (!matchesOf(s).some(m => sideOf(m, k))) return '';
  const R = streaksOf(k, s);
  const items = Object.entries(STREAK_INFO).map(([t, x]) => { const [cur, best] = R[t]; const hot = cur >= x.min;
    return `<div class="stk-i ${hot ? 'hot' : ''}"><div class="stk-e">${x.i}</div><div class="stk-v">${cur}</div><div class="stk-n">${x.n}</div><div class="stk-b">Récord: ${best}</div></div>`; }).join('');
  return `<div class="h2">Rachas</div><div class="stk">${items}</div>`;
}
// Para la clasificación: quién está en racha ahora mismo
function hotStreaks(s = activeSeason()){
  const out = [];
  everyone().forEach(p => { const R = streaksOf(p._key, s);
    Object.entries(STREAK_INFO).forEach(([t, x]) => { if (R[t][0] >= x.min) out.push({ p, t, x, n: R[t][0], rec: R[t][0] >= R[t][1] && R[t][0] > x.min }); }); });
  const prio = { win: 0, scoring: 1, unbeaten: 2, present: 3 };
  out.sort((a, b) => prio[a.t] - prio[b.t] || b.n - a.n);   // primero ganar y marcar, luego lo demás
  const seen = new Set(); return out.filter(x => !seen.has(x.p._key) && seen.add(x.p._key)).slice(0, 6);
}
function hotStreaksHtml(s){
  const L = hotStreaks(s); if (!L.length) return '';
  return `<div class="card"><div class="h2" style="margin-top:0">🔥 En racha</div>
    ${L.map(({ p, x, n, rec }) => `<div class="rk" data-act="profile" data-arg="${esc(p._key)}">${ava(p, 32)}<div style="flex:1;min-width:0"><b>${esc(p.name)}</b>${inv(p._key)}<div class="tiny mu">${x.i} ${n} ${x.d}${rec ? ' · <b style="color:var(--gold)">¡su récord!</b>' : ''}</div></div><span class="bdg ${x.i === '🔥' ? 'warn' : 'ok'}">${x.i} ${n}</span></div>`).join('')}
  </div>`;
}
