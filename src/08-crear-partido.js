// ── Crear partido (solo admin)
// Fuerza para igualar equipos: mezcla el nivel que pone el admin (1-5) con los puntos por partido.
// El nivel pesa como 4 partidos, así que al principio manda el nivel y luego, los resultados.
// Fuerza de cada jugador para igualar equipos (escala de "puntos por partido", 0 a 3):
//  · Nivel que pone el admin (1-5): manda al principio y pesa como 5 partidos.
//  · Todo su historial: puntos por partido (victorias/empates), goles por partido y forma de los últimos 5.
//  Cuantos más partidos juega, más cuentan sus resultados reales y menos el nivel.
function rating(k){
  if (rMemo.has(k)) return rMemo.get(k);
  const nv = +person(k).nivel || 0, prior = nv ? 0.3 + (nv - 1) * 0.6 : 1.5, K = nv ? 5 : 3;  // 1★=0.3 … 3★=1.5 … 5★=2.7
  const ms = allMatches().filter(m => sideOf(m, k)); let pts = 0, goals = 0, recent = 0;
  ms.forEach((m, i) => { const r = sideRes(m, sideOf(m, k)), p = r === 'V' ? 3 : r === 'E' ? 1 : 0; pts += p; goals += +(m.goalScorers?.[k] || 0); if (i >= ms.length - 5) recent += p; });
  // puntos/ajustes iniciales de la temporada en curso cuentan como partidos ya jugados
  const ini = activeSeason()?.initial?.[k]; let n = ms.length; if (ini?.played){ n += +ini.played; pts += +ini.pts || 0; goals += +ini.goals || 0; }
  let r = prior;
  if (n){
    const ppg = pts / n, gpg = goals / n, last = Math.min(5, ms.length), form = last ? recent / last : ppg;
    const perf = ppg + Math.min(0.6, gpg * 0.25) + 0.2 * (form - ppg);
    r = (prior * K + perf * n) / (K + n);
  }
  rMemo.set(k, r); return r;
}
const stars = n => n ? '★'.repeat(n) + '<span style="opacity:.25">' + '★'.repeat(5 - n) + '</span>' : '';
function makeTeams(keys, method){
  const ps = keys.map(k => ({ k, pos: posFor(k), r: rating(k) }));
  const nA = Math.ceil(ps.length / 2);
  const gk = ps.filter(p => p.pos === 'Portero'), rest = ps.filter(p => p.pos !== 'Portero');
  if (method === 'random'){ shuffle(gk); shuffle(rest); }
  else { gk.sort((a,b) => b.r - a.r); rest.sort((a,b) => b.r - a.r || POS.indexOf(a.pos) - POS.indexOf(b.pos)); }
  const A = [], B = []; let i = 0;
  for (const p of [...gk, ...rest]){
    const wantA = [0,3].includes(i % 4);         // reparto A B B A A B B A…
    if ((wantA && A.length < nA) || B.length >= ps.length - nA) A.push(p); else B.push(p);
    i++;
  }
  if (method !== 'random'){
    // Ajuste fino: intercambia jugadores mientras mejore el equilibrio de nivel y posiciones
    const cost = () => Math.abs(A.reduce((s,p)=>s+p.r,0) - B.reduce((s,p)=>s+p.r,0))
      + .35 * POS.reduce((s,ps_) => s + Math.abs(A.filter(p=>p.pos===ps_).length - B.filter(p=>p.pos===ps_).length), 0);
    for (let it = 0; it < 60; it++){
      let best = cost(), bi = -1, bj = -1;
      A.forEach((a,x) => B.forEach((b,y) => {
        if ((a.pos === 'Portero') !== (b.pos === 'Portero')) return;
        [A[x],B[y]] = [b,a]; const c = cost(); if (c < best - 1e-9){ best = c; bi = x; bj = y; } [A[x],B[y]] = [a,b];
      }));
      if (bi < 0) break; [A[bi],B[bj]] = [B[bj],A[bi]];
    }
  }
  return [A.map(p => p.k), B.map(p => p.k)];
}
// Si la lista de WhatsApp marca porteros (🧤), mandan esos; si no, la posición de la ficha
function posFor(k){ const fg = UI.builder.gk, p = S.players[k]?.pos || 'Centrocampista';
  return fg?.size ? (fg.has(k) ? 'Portero' : p === 'Portero' ? 'Centrocampista' : p) : p; }
const pickCap = keys => { const nonGk = keys.filter(k => posFor(k) !== 'Portero'); const pool = nonGk.length ? nonGk : keys; return pool[Math.random()*pool.length|0] || null; };

function builderView(){
  const b = UI.builder, c = cfg();
  if (!b.date) b.date = ymd(nextMatchDate());
  const act = activeSeason(), okP = players().filter(p => !p.lesionado && !p.sancionado), out = players().filter(p => p.lesionado || p.sancionado);
  const avail = okP.filter(p => inRoster(act, p._key)), others = okP.filter(p => !inRoster(act, p._key));
  for (const k of [...b.sel]) if (!S.players[k] && !S.guests[k]) b.sel.delete(k);
  let h = (b.built ? '' : `<button class="btn wa full" data-act="waImport" style="margin-bottom:12px">📋 Pegar la lista de WhatsApp</button>`) + `<div class="card">
    <div class="fg"><label class="fl">Fecha</label><div style="display:flex;gap:8px">
      <input class="inp" type="date" value="${esc(b.date)}" data-change="bDate" style="flex:1">
      <button class="btn ghost sm" data-act="bLastDay">📅 ${DAYS[c.day].slice(0,3)}</button></div></div>
    <div class="fg" style="margin-bottom:0"><label class="fl">Cómo hacer los equipos</label><div class="seg">
      ${[['balanced','⚖️ Igualados'],['random','🎲 Al azar']].map(([k,l]) => `<button class="${b.method===k?'on':''}" data-act="bMethod" data-arg="${k}">${l}</button>`).join('')}</div></div></div>`;

  if (b.built){
    const sum = T => T.reduce((s,k) => s + rating(k), 0), sa = sum(b.A), sb = sum(b.B), tot = (sa + sb) || 1;
    const col = (T, side) => { const t = side === 'A' ? c.teamA : c.teamB, cap = side === 'A' ? b.capA : b.capB;
      return `<div class="teamcol"><h4 style="color:${esc(t.color)}"><span style="width:10px;height:10px;border-radius:50%;background:${esc(t.color)}"></span>${esc(t.name)} <span class="mu" style="margin-left:auto">${T.length}</span></h4>
      ${T.map(k => `<div class="trow">${ava({...person(k),_key:k},24)}<span class="nm">${esc(pName(k))}${guestTag(k)}</span>
        <button class="${cap===k?'capon':''}" data-act="bCap" data-arg="${side}|${esc(k)}" title="Capitán">C</button>
        <button data-act="bMove" data-arg="${esc(k)}" title="Cambiar de equipo">⇄</button></div>`).join('')}</div>`; };
    h += `<div class="h2">Equipos</div>
      ${predBar(b.A, b.B, c.teamA, c.teamB)}
      ${(() => { const avg = T => { const v = T.map(k => +person(k).nivel).filter(Boolean); return v.length ? (v.reduce((a,b) => a+b, 0) / v.length).toFixed(1) : '–'; };
        const d = Math.abs(sa - sb) / tot * 100;
        return `<div class="tiny mu center" style="margin:-4px 0 10px">Fuerza ${d < 4 ? '<b class="ok">muy igualada</b>' : d < 10 ? '<b class="gold">bastante igualada</b>' : '<b style="color:var(--bad)">desigual: prueba 🔄 Rehacer o mueve a alguien</b>'} · Nivel medio ★ ${avg(b.A)} vs ★ ${avg(b.B)}</div>`; })()}
      <div class="grid2">${col(b.A,'A')}${col(b.B,'B')}</div>
      <div class="pitch">${pitchSvg(b.A, b.B, c.teamA.color, c.teamB.color)}</div>
      <div class="stack">
        <button class="btn primary full" data-act="bSchedule">📅 ${b.editing ? 'Guardar cambios' : 'Publicar convocatoria'}</button>
        <p class="tiny mu center" style="margin:-2px 0 4px">Queda guardado y todos ven los equipos en la web. El día del partido lo empiezas o pones el resultado.</p>
        <button class="btn ghost full" data-act="bDirect">🏁 Ya se jugó: poner resultado</button>
        <button class="btn ghost full sm" data-act="bStart">🔴 Empezar ya en directo (opcional)</button>
        ${b.editing ? `<button class="btn danger full sm" data-act="bCancelEdit">✕ Descartar cambios</button>` : ''}
        <div class="row2"><button class="btn ghost" data-act="bLineupImg">🖼️ Imagen equipos</button><button class="btn ghost" data-act="bRedo">🔄 Rehacer</button></div>
        <button class="btn ghost full sm" data-act="bBack">← Cambiar convocados</button>
      </div>`;
    return h;
  }
  h += `<div class="h2">Convocados <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${b.sel.size} de ${avail.length}</span>
    <button class="more" data-act="bAll">${b.sel.size === avail.length ? 'Ninguno' : 'Todos'}</button></div>`;
  if (!avail.length) h += `<div class="empty"><div class="i">👥</div><p>Primero añade jugadores en la pestaña <b>Jugadores</b>.</p></div>`;
  const selRow = p => { const on = b.sel.has(p._key);
    return `<div class="selp ${on?'on':''}" data-act="bSel" data-arg="${esc(p._key)}"><div class="ck">${on?'✓':''}</div>${ava(p,34)}
      <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:14px">${esc(p.name)}</div><div class="tiny mu">${POS_IC[p.pos]||''} ${esc(p.pos||'')} · ${stats(p._key).pts} pts${p.nivel ? ` · <span class="gold">${stars(+p.nivel)}</span>` : ''}</div></div></div>`; };
  h += avail.map(selRow).join('');
  if (others.length) h += `<div class="h2" style="font-size:17px">Fuera de la temporada</div><p class="tiny mu" style="margin:-4px 0 8px">Si juegan, se meten solos en ${esc(act.name)} al guardar el partido.</p>` + others.map(selRow).join('');
  const gs = guests();
  h += `<div class="h2" style="font-size:17px">Invitados</div><p class="tiny mu" style="margin:-4px 0 8px">Salen en la clasificación marcados como “inv.”, pero no pagan cuota. Se quedan guardados para otro día.</p>`
    + gs.filter(g => !g.lesionado && !g.sancionado).map(g => { const on = b.sel.has(g._key), n = career(g._key).played;
      return `<div class="selp ${on?'on':''}" data-act="bSel" data-arg="${esc(g._key)}"><div class="ck">${on?'✓':''}</div>${ava(g,34)}
        <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:14px">${esc(g.name)} <span class="bdg mu" style="padding:1px 6px;font-size:9px">Invitado</span></div><div class="tiny mu">${n ? plural(n,'partido jugado','partidos jugados') : 'Aún no ha jugado'}</div></div></div>`; }).join('')
    + `<div style="display:flex;gap:8px;margin-top:6px"><input class="inp" id="g-new" placeholder="Nombre del invitado" autocomplete="off" style="flex:1"><button class="btn ghost" data-act="addGuest">➕ Invitado</button></div>`;
  if (out.length) h += `<div class="alert red" style="margin-top:8px">🚫 <span>No disponibles: ${out.map(p => esc(p.name) + (p.lesionado ? ' 🤕' : ' 🟥')).join(', ')}</span></div>`;
  h += `<div style="position:sticky;bottom:calc(var(--nav) + 12px);margin-top:12px"><button class="btn primary full" data-act="bMake" ${b.sel.size < 2 ? 'disabled' : ''}>⚽ Hacer equipos (${b.sel.size})</button></div>`;
  return h;
}
ACT.addGuest = needAdmin(async () => {
  const inp = $('#g-new'), name = (inp?.value || '').trim().replace(/\s+/g, ' ');
  if (!name){ toast('⚠️ Escribe el nombre del invitado'); inp?.focus(); return; }
  const same = everyone().find(p => (p.name||'').toLowerCase() === name.toLowerCase());
  if (same){ UI.builder.sel.add(same._key); toast(`✅ ${esc(same.name)} ya estaba: marcado`); render(true); return; }
  const r = push(ref(db, 'players'), { name, rol:'invitado', pos:'Centrocampista', pay:'pendiente', createdAt: Date.now() }); UI.builder.sel.add(r.key); await r;
  toast(`✅ Invitado ${esc(name)} añadido`); render(true);
});
document.addEventListener('keydown', e => { if (e.target.id === 'g-new' && e.key === 'Enter'){ e.preventDefault(); ACT.addGuest(); } });
ACT.bSel = k => { const s = UI.builder.sel; s.has(k) ? s.delete(k) : s.add(k); render(true); };
ACT.bAll = () => { const b = UI.builder, act = activeSeason(), av = players().filter(p => !p.lesionado && !p.sancionado && inRoster(act, p._key));
  b.sel = b.sel.size === av.length ? new Set() : new Set(av.map(p => p._key)); render(true); };
ACT.bMethod = m => { UI.builder.method = m; if (UI.builder.built) ACT.bRedo(); else render(true); };
ACT.bLastDay = () => { UI.builder.date = lastMatchDay(); render(true); };
ACT.bMake = () => { const b = UI.builder;
  if (b.editing && (b.A.length || b.B.length)){ // editando una convocatoria: se respetan los equipos y los nuevos van al equipo con menos
    b.A = b.A.filter(k => b.sel.has(k)); b.B = b.B.filter(k => b.sel.has(k));
    [...b.sel].filter(k => !b.A.includes(k) && !b.B.includes(k)).forEach(k => (b.A.length <= b.B.length ? b.A : b.B).push(k));
    if (!b.A.includes(b.capA)) b.capA = pickCap(b.A); if (!b.B.includes(b.capB)) b.capB = pickCap(b.B);
    b.built = true; render(true); return; } [b.A, b.B] = makeTeams([...b.sel], b.method); b.capA = pickCap(b.A); b.capB = pickCap(b.B); b.built = true; render(true); };
ACT.bRedo = () => { const b = UI.builder; [b.A, b.B] = makeTeams([...b.sel], b.method); b.capA = pickCap(b.A); b.capB = pickCap(b.B); b.built = true; render(true); };
ACT.bBack = () => { UI.builder.built = false; render(true); };
ACT.bMove = k => { const b = UI.builder;
  if (b.A.includes(k)){ b.A = b.A.filter(x => x !== k); b.B.push(k); if (b.capA === k) b.capA = pickCap(b.A); }
  else { b.B = b.B.filter(x => x !== k); b.A.push(k); if (b.capB === k) b.capB = pickCap(b.B); }
  render(true); };
ACT.bCap = arg => { const [side, k] = arg.split('|'); UI.builder['cap' + side] = k; render(true); };
function draftMatch(){
  const b = UI.builder, c = cfg();
  return { date: b.date || today(),
    teamA: { name:c.teamA.name, color:c.teamA.color, players:[...b.A], captain:b.capA || '' },
    teamB: { name:c.teamB.name, color:c.teamB.color, players:[...b.B], captain:b.capB || '' },
    scoreA:0, scoreB:0 };
}
function resetBuilder(){ UI.builder = { date:null, sel:new Set(), method:UI.builder.method, A:[], B:[], capA:null, capB:null, built:false }; }
ACT.bSchedule = needAdmin(async () => {
  if (S.activeMatch && !S.activeMatch.scheduled){ toast('⚠️ Hay un partido en juego'); return; }
  const b = UI.builder; if (!b.A.length || !b.B.length){ toast('⚠️ Cada equipo necesita jugadores'); return; }
  const was = !!b.editing, bj = b.bajas ?? S.activeMatch?.bajas, pr = winProb(b.A, b.B), m = { ...draftMatch(), ...(pr != null ? { pred: Math.round(pr * 100) / 100 } : {}), scheduled: true, time: b.time || S.activeMatch?.time || cfg().time, createdAt: S.activeMatch?.createdAt || Date.now(), ...(bj?.length ? { bajas: bj } : {}) };
  await set(ref(db, 'activeMatch'), m);
  resetBuilder(); UI.partidosTab = 'directo'; render(true);
  const sb = openSheet(was ? '✅ Cambios guardados' : '📅 ¡Convocatoria publicada!', `<p class="mu" style="margin-bottom:14px">Todos los que entren en la web ven ya los equipos y la alineación del <b class="cap">${fDay(m.date)}</b>.</p>
    <button class="btn wa full" data-act="lineupImg">🖼️ Mandar la alineación al grupo</button><button class="btn ghost full" style="margin-top:8px" id="sc-wa">📝 Mandar equipos en texto</button><button class="btn ghost full sm" style="margin-top:8px" id="sc-ok">Cerrar</button>`);
  $('#sc-wa', sb).onclick = () => shareTeams(m); $('#sc-ok', sb).onclick = closeSheet;
});
ACT.bCancelEdit = () => { resetBuilder(); UI.partidosTab = 'directo'; render(true); };
ACT.bStart = needAdmin(async () => {
  if (S.activeMatch && !S.activeMatch.scheduled){ toast('⚠️ Ya hay un partido en juego'); return; }
  const b = UI.builder; if (!b.A.length || !b.B.length){ toast('⚠️ Cada equipo necesita jugadores'); return; }
  await set(ref(db, 'activeMatch'), { ...draftMatch(), startedAt: Date.now() });
  resetBuilder(); UI.partidosTab = 'directo'; toast('🔴 ¡Partido en juego!');
});
ACT.bDirect = needAdmin(() => { const b = UI.builder; if (!b.A.length || !b.B.length){ toast('⚠️ Cada equipo necesita jugadores'); return; } matchEditor('direct', draftMatch()); });
ACT.bShare = () => shareTeams(draftMatch());
function shareTeams(m){
  const c = cfg(), A = teamInfo(m,'A'), B = teamInfo(m,'B');
  const l = T => T.players.map(k => `  · ${pName(k)}${T.captain === k ? ' (C)' : ''}`).join('\n');
  wa(`⚽ *${c.name}* — ${fDay(m.date)}\n\n*${A.name.toUpperCase()}*\n${l(A)}\n\n*${B.name.toUpperCase()}*\n${l(B)}\n\n¡A darlo todo! 💪🔥`);
}

// Campo con los jugadores colocados por posición
function pitchSvg(aKeys, bKeys, colA, colB){
  const W = 320, H = 460, rowsOf = keys => {
    const g = POS.map(p => keys.filter(k => (S.players[k]?.pos || 'Centrocampista') === p));
    keys.filter(k => !POS.includes(S.players[k]?.pos || 'Centrocampista')).forEach(k => g[2].push(k));
    return g.filter(r => r.length);
  };
  const dots = (keys, top, col) => { const rows = rowsOf(keys), n = rows.length;
    return rows.map((r, ri) => { const t = n > 1 ? ri / (n - 1) : .5, y = top ? 40 + t * (H/2 - 78) : H - 40 - t * (H/2 - 78);
      return r.map((k, ci) => { const x = W / (r.length + 1) * (ci + 1), nm = esc(pName(k).split(' ')[0].slice(0, 10));
        const ini = esc((pName(k)[0] || '?').toUpperCase());
        return `<circle cx="${x}" cy="${y}" r="15" fill="${esc(col)}" stroke="rgba(255,255,255,.75)" stroke-width="2"/>
          <text x="${x}" y="${y+5}" text-anchor="middle" font-family="Bebas Neue" font-size="15" fill="#111">${ini}</text>
          <text x="${x}" y="${y+29}" text-anchor="middle" font-family="Inter" font-size="10" font-weight="700" fill="#fff" paint-order="stroke" stroke="rgba(0,0,0,.85)" stroke-width="3">${nm}</text>`; }).join(''); }).join(''); };
  const L = 'rgba(255,255,255,.35)';
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;background:repeating-linear-gradient(180deg,#14532d 0 46px,#166534 46px 92px)">
    <rect x="10" y="10" width="${W-20}" height="${H-20}" rx="4" fill="none" stroke="${L}" stroke-width="2"/>
    <line x1="10" y1="${H/2}" x2="${W-10}" y2="${H/2}" stroke="${L}" stroke-width="2"/>
    <circle cx="${W/2}" cy="${H/2}" r="38" fill="none" stroke="${L}" stroke-width="2"/>
    <rect x="${W/2-60}" y="10" width="120" height="48" fill="none" stroke="${L}" stroke-width="2"/>
    <rect x="${W/2-60}" y="${H-58}" width="120" height="48" fill="none" stroke="${L}" stroke-width="2"/>
    ${dots(aKeys, true, colA)}${dots(bKeys, false, colB)}</svg>`;
}

