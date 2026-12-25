// ════════════════════════════════════════════════════════════════
//  CLASIFICACIÓN
// ════════════════════════════════════════════════════════════════
PAGES.clasificacion = () => {
  const seasons = [activeSeason(), ...seasonsArr().filter(s => s.endDate).sort((a,b) => (b.endDate||'').localeCompare(a.endDate||''))].filter(Boolean);
  const s = UI.rankSeason === '-' ? null : UI.rankSeason ? seasonObj(UI.rankSeason) : activeSeason();
  const legacy = matchesOf(null).length;
  const opts = seasons.map(x => `<option value="${esc(x._key)}" ${s?._key===x._key?'selected':''}>${esc(x.name)}${x.endDate?'':' (en curso)'}</option>`).join('')
    + (legacy || !seasons.length ? `<option value="-" ${!s?'selected':''}>Sin temporada</option>` : '');
  let h = `<div class="h1">Clasificación <select class="sel" style="margin-left:auto" data-change="rankSeason">${opts}</select></div>
    <div class="tabs">${[['puntos','trophy','Puntos'],['goles','ball','Goles'],['asist','assist','Asist.'],['mvp','star','MVP'],['zamora','glove','Zamora']].map(([k,i,l]) => `<button class="${UI.rankTab===k?'on':''}" data-act="rtab" data-arg="${k}">${ic(i)} ${l}</button>`).join('')}</div>`;
  const t = table(s);
  if (!t.length) return h + `<div class="empty"><div class="i">🏁</div><p>Aún no hay partidos ${s ? 'en ' + esc(s.name) : ''}.</p></div>`;
  if (UI.rankTab === 'puntos'){
    const pod = (p, n) => p ? `<div class="pod pod-${n}" data-act="profile" data-arg="${esc(p._key)}">${n===1?'<div class="crown">👑</div>':''}${ava(p, n===1?64:48)}
      <div class="pod-n">${esc(p.name)}${inv(p._key)}</div><div class="pod-p">${cnt(p.pts)}<small>pts</small></div><div class="pod-b">${n}</div></div>` : '<div class="pod"></div>';
    h += `<div class="podium">${pod(t[1],2)}${pod(t[0],1)}${pod(t[2],3)}</div>
      <div class="card" style="padding:4px 6px"><table class="lt"><thead><tr><th>#</th><th class="nm">Jugador</th><th>PJ</th><th>V</th><th>E</th><th>D</th><th>G</th><th>Pts</th></tr></thead><tbody>
      ${(() => { const prev = prevPositions(s); return t.map((p,i) => { const pp = prev?.[p._key], mv = !prev ? '' : pp == null ? '<span class="mv nw">NEW</span>' : pp > i+1 ? `<span class="mv up">▲${pp-i-1}</span>` : pp < i+1 ? `<span class="mv dn">▼${i+1-pp}</span>` : '<span class="mv eq">=</span>';
        return `<tr class="z${i+1}" data-act="profile" data-arg="${esc(p._key)}"><td class="pos">${i+1}${mv}</td>
        <td class="nm"><div class="nmw">${ava(p,28)}<div style="min-width:0"><div style="display:flex;align-items:center"><div class="nmt">${esc(p.name)}</div>${inv(p._key)}</div>${fdots(p.form)}</div></div></td>
        <td>${p.played}</td><td>${p.wins}</td><td>${p.draws}</td><td>${p.losses}</td><td>${p.goals}</td><td class="pts">${cnt(p.pts)}</td></tr>`; }).join(''); })()}
      </tbody></table></div>
      <div class="mu tiny center" style="margin:-4px 0 12px">Victoria 3 · Empate 1 · Derrota 0 · <span class="fdot V" style="display:inline-block"></span><span class="fdot E" style="display:inline-block;margin:0 2px"></span><span class="fdot D" style="display:inline-block"></span> últimos 5 · ▲▼ puestos desde la jornada anterior</div>
      ${hotStreaksHtml(s)}
      ${evolutionChart(s, t)}`;
  } else if (UI.rankTab === 'zamora'){
    // Trofeo Zamora: el portero menos goleado (por partido)
    const gks = t.filter(p => p.pos === 'Portero' && p.played > 0).sort((a,b) => a.conceded / a.played - b.conceded / b.played || b.clean - a.clean || b.played - a.played);
    h += `<p class="tiny mu" style="margin:-4px 0 10px">El portero menos goleado: goles encajados por partido.</p>` + (gks.length ? gks.map((p,i) => `<div class="rk" data-act="profile" data-arg="${esc(p._key)}"><span class="p" style="${i<3?'color:var(--gold)':''}">${i+1}</span>${ava(p,36)}
      <div style="flex:1;min-width:0"><b>${esc(p.name)}</b>${inv(p._key)}<div class="tiny mu">${p.played} partidos · ${p.conceded} encajados · ${p.clean} a cero</div></div>
      <div class="center"><div class="v">${(p.conceded / p.played).toFixed(1)}</div><div class="tiny mu">🧤 por partido</div></div></div>`).join('')
      : `<div class="empty"><div class="i">🧤</div><p>Todavía no ha jugado ningún portero.<br><span class="tiny">Los porteros son los jugadores con posición “Portero” en su ficha.</span></p></div>`);
  } else {
    const f = { goles:['goals','goles','⚽'], asist:['assists','asist.','🅰️'], mvp:['mvp','MVPs','⭐'] }[UI.rankTab];
    const list = [...t].filter(p => p[f[0]] > 0).sort((a,b) => b[f[0]] - a[f[0]] || a.played - b.played);
    h += list.length ? list.map((p,i) => `<div class="rk" data-act="profile" data-arg="${esc(p._key)}"><span class="p" style="${i<3?'color:var(--gold)':''}">${i+1}</span>${ava(p,36)}
      <div style="flex:1;min-width:0"><b>${esc(p.name)}</b>${inv(p._key)}<div class="tiny mu">${p.played} partidos${f[0]==='goals'&&p.played?` · ${(p.goals/p.played).toFixed(1)} por partido`:''}</div></div>
      <div class="center"><div class="v">${p[f[0]]}</div><div class="tiny mu">${f[2]} ${f[1]}</div></div></div>`).join('')
      : `<div class="empty"><div class="i">${f[2]}</div><p>Todavía nadie en esta lista</p></div>`;
  }
  h += `<button class="btn wa full" data-act="shareTable">📲 Mandar clasificación al grupo</button>
    <button class="btn ghost full" style="margin-top:8px" data-act="go" data-arg="estadisticas">📈 Estadísticas curiosas</button>`;
  return h;
};
// Posiciones antes de la última jornada (para las flechas ▲▼)
function prevPositions(s){
  const ms = matchesOf(s); if (ms.length < 2) return null;
  const last = ms[ms.length - 1], rows = everyone().map(p => {
    const st = stats(p._key, s), sd = sideOf(last, p._key);
    if (!sd) return { ...p, ...st };
    const r = sideRes(last, sd), g = +(last.goalScorers?.[p._key] || 0);
    return { ...p, ...st, played: st.played - 1, pts: st.pts - (r === 'V' ? 3 : r === 'E' ? 1 : 0), wins: st.wins - (r === 'V' ? 1 : 0), goals: st.goals - g };
  }).filter(r => r.played > 0 || r.pts !== 0).sort(rankSort);
  return Object.fromEntries(rows.map((r,i) => [r._key, i + 1]));
}
// Gráfico de la evolución de puntos de los 5 primeros, jornada a jornada
function evolutionChart(s, t){
  const ms = matchesOf(s); if (ms.length < 2) return '';
  const top = t.slice(0, 5), cols = ['#f5c22b','#e2272f','#3fa7ff','#2fd27a','#b07cff'];
  const series = top.map(p => { const ini = +(s?.initial?.[p._key]?.pts || 0) + (!s || s._key === S.config.activeSeason ? +(S.players[p._key]?.bonusPoints || 0) : 0);
    let acc = ini; const out = [acc];
    ms.forEach(m => { const sd = sideOf(m, p._key); if (sd){ const r = sideRes(m, sd); acc += r === 'V' ? 3 : r === 'E' ? 1 : 0; } out.push(acc); });
    return out; });
  const W = 340, H = 190, P = { l:26, r:10, t:10, b:22 }, n = ms.length, maxY = Math.max(3, ...series.flat());
  const X = i => P.l + i * (W - P.l - P.r) / n, Y = v => H - P.b - v * (H - P.t - P.b) / maxY;
  const steps = [0, Math.round(maxY/2), maxY];
  return `<div class="card"><div class="h2" style="margin-top:0">📈 Evolución</div>
    <svg class="chart" viewBox="0 0 ${W} ${H}">
      ${steps.map(v => `<line x1="${P.l}" x2="${W-P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,.07)"/><text x="${P.l-6}" y="${Y(v)+4}" text-anchor="end" font-size="10" fill="#a7959a" font-family="Inter">${v}</text>`).join('')}
      ${Array.from({length:n+1},(_,i) => i).filter(i => i % Math.ceil(n/8) === 0 || i === n).map(i => `<text x="${X(i)}" y="${H-6}" text-anchor="middle" font-size="9.5" fill="#a7959a" font-family="Inter">${i ? 'J' + i : ''}</text>`).join('')}
      ${series.map((sr, si) => `<polyline points="${sr.map((v,i) => X(i) + ',' + Y(v)).join(' ')}" fill="none" stroke="${cols[si]}" stroke-width="${si ? 2 : 3}" stroke-linejoin="round" stroke-linecap="round" style="stroke-dasharray:1200;stroke-dashoffset:1200;animation:draw 1.4s ${si*.12}s ease forwards"/>
        <circle cx="${X(n)}" cy="${Y(sr[n])}" r="4" fill="${cols[si]}"/>`).join('')}
    </svg>
    <div class="legend">${top.map((p,i) => `<span><i style="background:${cols[i]}"></i>${esc(p.name)} · ${p.pts}</span>`).join('')}</div></div>
    <style>@keyframes draw{to{stroke-dashoffset:0}}</style>`;
}
ACT.rtab = t => { UI.rankTab = t; render(true); };
ACT.shareTable = () => {
  const s = UI.rankSeason === '-' ? null : UI.rankSeason ? seasonObj(UI.rankSeason) : activeSeason();
  const t = table(s);
  wa(`🏆 *${cfg().name}* — ${s ? s.name : 'Clasificación'}\nJornada ${matchesOf(s).length + jPrev(s)}\n\n`
    + t.map((p,i) => `${['🥇','🥈','🥉'][i] || (i+1)+'.'} ${p.name}${isGuest(p._key) ? ' (inv.)' : ''} — *${p.pts}* pts (${p.played} PJ)`).join('\n') + `\n\n👉 ${location.origin}/#/clasificacion`);
};
document.addEventListener('change', e => {
  const t = e.target.closest('[data-change]'); if (!t) return;
  const k = t.dataset.change;
  if (k === 'rankSeason'){ UI.rankSeason = t.value === (activeSeason()?._key) ? null : t.value; render(true); }
  if (k === 'bDate'){ UI.builder.date = t.value; }
  if (k === 'pfilter'){ UI.playerFilter = t.value; render(true); }
  if (k === 'tom'){ UI.tom = t.value; render(true); }
  if (k === 'wyear'){ UI.wyear = t.value; render(true); }
});

