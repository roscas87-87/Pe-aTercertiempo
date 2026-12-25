// ════════════════════════════════════════════════════════════════
//  JUGADORES
// ════════════════════════════════════════════════════════════════
PAGES.jugadores = () => {
  const all = players();
  const f = UI.playerFilter, filters = [['todos','Todos'],['pendiente','💳 Sin pagar'],['baja','🚫 De baja']];
  let h = `<div class="h1">Jugadores <span class="sub" style="margin-left:0">${all.length}</span>
      <div class="viewtog"><button class="${UI.pview !== 'lista' ? 'on' : ''}" data-act="pview" data-arg="cromos" title="Cromos">${ic('cards')}</button><button class="${UI.pview === 'lista' ? 'on' : ''}" data-act="pview" data-arg="lista" title="Lista">${ic('list')}</button></div></div>
    <input class="search" type="search" placeholder="Buscar jugador…" value="${esc(UI.playerQuery)}" id="p-search" autocomplete="off">
    <div class="chips">${filters.map(([k,l]) => `<button class="chip ${f===k?'on':''}" data-act="pfilter" data-arg="${k}">${l}</button>`).join('')}</div>
    <div id="p-list">${playerList()}</div>`;
  const gs = guests();
  if (gs.length) h += `<div class="h2">Invitados <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${gs.length}</span></div>` + (UI.pview !== 'lista' ? `<div class="futgrid">${gs.map(g => futCard(g)).join('')}</div>` : '')
    + gs.map(g => { const car = career(g._key);
      if (UI.pview !== 'lista') return '';
      return `<div class="prow tap" data-act="profile" data-arg="${esc(g._key)}">${ava(g,38)}<div class="pi"><div class="pn">${esc(g.name)}</div>
        <div class="ps">${car.played ? `${plural(car.played,'partido')} · ⚽ ${car.goals}` : 'Aún no ha jugado'}${g.lastPlayed ? ' · último ' + fDate(g.lastPlayed,{day:'numeric',month:'short'}) : ''}</div></div><span class="bdg mu">Invitado</span></div>`; }).join('');
  if (IS_ADMIN) h += `<button class="fab" data-act="editPlayer" aria-label="Añadir jugador">+</button>`;
  return h;
};
function playerList(){
  const q = UI.playerQuery.trim().toLowerCase(), f = UI.playerFilter;
  let list = players();
  if (UI.pview !== 'lista'){ // vista de cromos: los mejores primero
    if (q) list = list.filter(p => (p.name||'').toLowerCase().includes(q) || String(p.num||'') === q);
    if (f === 'pendiente') list = list.filter(p => p.pay !== 'pagado');
    if (f === 'baja') list = list.filter(p => p.lesionado || p.sancionado);
    if (!list.length) return `<div class="empty"><div class="i">👥</div><p>${players().length ? 'Nadie coincide con la búsqueda' : IS_ADMIN ? 'Pulsa <b>+</b> para añadir el primer jugador' : 'Aún no hay jugadores'}</p></div>`;
    return `<div class="futgrid">${list.sort((a,b) => ovr(b._key) - ovr(a._key) || (a.name||'').localeCompare(b.name||'','es')).map(p => futCard(p)).join('')}</div>`;
  }
  if (q) list = list.filter(p => (p.name||'').toLowerCase().includes(q) || String(p.num||'') === q);
  if (f === 'pendiente') list = list.filter(p => p.pay !== 'pagado');
  if (f === 'baja') list = list.filter(p => p.lesionado || p.sancionado);
  if (!list.length) return `<div class="empty"><div class="i">👥</div><p>${players().length ? 'Nadie coincide con la búsqueda' : IS_ADMIN ? 'Pulsa <b>+</b> para añadir el primer jugador' : 'Aún no hay jugadores'}</p></div>`;
  return list.map(p => { const st = stats(p._key), sk = streak(p._key);
    return `<div class="prow tap" data-act="profile" data-arg="${esc(p._key)}">${ava(p,44)}
      <div class="pi"><div class="pn">${p.num ? `<span class="num">${esc(p.num)}</span>` : ''}${esc(p.name)}${sk >= 2 ? ` <span class="tiny">🔥${sk}</span>` : ''}</div>
        <div class="ps">${POS_IC[p.pos]||''} ${esc(p.pos||'')} · ${inRoster(activeSeason(), p._key) ? `${st.pts} pts · ⚽ ${st.goals}` : '<span style="opacity:.8">fuera de la temporada</span>'}</div></div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">${p.lesionado ? '<span class="bdg warn">🤕 Lesión</span>' : p.sancionado ? '<span class="bdg no">🟥 Sanción</span>' : ''}${payBadge(p.pay)}</div></div>`; }).join('');
}
ACT.pview = v => { UI.pview = v; UI.anim = true; render(true); };
ACT.pfilter = f => { UI.playerFilter = f; render(true); };
document.addEventListener('input', e => {
  if (e.target.id === 'p-search'){ UI.playerQuery = e.target.value; $('#p-list').innerHTML = playerList(); }
});

ACT.profile = k => {
  const p = {...S.players[k], _key:k}; if (!p.name) return;
  const act = activeSeason(), st = stats(k, act), car = career(k), sk = streak(k, act);
  const b = openSheet('', `
    <div class="center" style="margin-top:-18px;perspective:900px">${futCard(p, true)}
      <div class="mu small" style="margin-top:10px">${POS_IC[p.pos]||''} ${esc(p.pos||'')}${(p.cumple || p.bday) ? ` · 🎂 ${fDate('2000-' + (p.cumple || p.bday.slice(5)),{day:'numeric',month:'long'})}` : ''}</div>
      <div style="display:flex;gap:6px;justify-content:center;margin-top:8px;flex-wrap:wrap">${p.rol === 'invitado' ? '<span class="bdg mu">👤 Invitado</span>' : payBadge(p.pay)}${p.lesionado?'<span class="bdg warn">🤕 Lesionado</span>':''}${p.sancionado?'<span class="bdg no">🟥 Sancionado</span>':''}${sk>=2?`<span class="bdg warn">🔥 ${sk} victorias seguidas</span>`:''}</div>
    </div>
    <div class="h2">${act ? esc(act.name) : 'Temporada'}</div>
    <div class="grid3">
      <div class="stat"><div class="v gold">${cnt(st.pts)}</div><div class="l">Puntos</div></div>
      <div class="stat"><div class="v">${cnt(st.played)}</div><div class="l">Jugados</div></div>
      ${p.pos === 'Portero' ? `<div class="stat"><div class="v" style="color:var(--bad)">${cnt(st.conceded)}</div><div class="l">Encajados</div></div>` : `<div class="stat"><div class="v ok">${cnt(st.goals)}</div><div class="l">Goles</div></div>`}
      <div class="stat"><div class="v">${st.wins}-${st.draws}-${st.losses}</div><div class="l">V-E-D</div></div>
      ${p.pos === 'Portero' ? `<div class="stat"><div class="v ok">${cnt(st.clean)}</div><div class="l">A cero</div></div>` : `<div class="stat"><div class="v">${cnt(st.assists)}</div><div class="l">Asist.</div></div>`}
      <div class="stat"><div class="v gold">${cnt(st.mvp)}</div><div class="l">MVP</div></div>
    </div>
    ${st.form.length ? `<div style="display:flex;align-items:center;gap:6px;margin-top:12px" class="small mu">Últimos partidos: ${st.form.slice(-5).map(r => `<span class="bdg ${r==='V'?'ok':r==='E'?'warn':'no'}">${r}</span>`).join('')}</div>` : ''}
    ${streaksHtml(k, act)}
    ${playerChart(k, act)}
    ${(() => { const ms = allMatches().filter(m => sideOf(m, k)); if (ms.length < 2) return '';
      const mate = pairsOf(ms).filter(x => (x.a === k || x.b === k) && x.n >= 2).sort((a,b) => b.v - a.v || pct(b.v,b.n) - pct(a.v,a.n))[0];
      const nem = rivalsOf(ms).filter(r => r.x === k && r.d >= 2 && r.d > r.v).sort((a,b) => b.d - a.d)[0];
      const fav = rivalsOf(ms).filter(r => r.x === k && r.v >= 2 && r.v > r.d).sort((a,b) => b.v - a.v)[0];
      if (!mate && !nem && !fav) return '';
      const row = (i, t, o, d) => `<div class="trow" style="padding:8px 0"><span style="font-size:20px;width:28px;text-align:center">${i}</span>${ava({...person(o),_key:o},28)}<span class="nm">${t}: <b>${esc(pName(o))}</b><div class="tiny mu" style="font-weight:500">${d}</div></span></div>`;
      const other = x => x.a === k ? x.b : x.a;
      return `<div class="h2">Compañeros y rivales</div><div class="card" style="padding:6px 14px">`
        + (mate && mate.v ? row('🤝','Mejor compañero', other(mate), `${mate.v} victorias juntos de ${mate.n}`) : '')
        + (fav ? row('😎','Su víctima favorita', fav.y, `Le ha ganado ${fav.v} de ${fav.n}`) : '')
        + (nem ? row('😈','Su bestia negra', nem.y, `Ha perdido ${nem.d} de ${nem.n} contra él`) : '') + `</div>`; })()}
    ${p.rol !== 'invitado' && periodsList(6).length > 1 ? `<div class="h2">Cuotas</div><div style="display:flex;gap:6px;flex-wrap:wrap">${periodsList(6).map(per => { const v = cuotaPaid(k, per);
      return `<span class="bdg ${v === 'pagado' ? 'ok' : v === 'parcial' ? 'warn' : 'no'}">${v === 'pagado' ? '✅' : v === 'parcial' ? '⚠️' : '❌'} ${esc(periodLabel(per))}</span>`; }).join('')}</div>` : ''}
    ${(() => { const d = debtOf(k), san = sanctionOf(k); return d || san ? `<div class="alert ${san ? 'red' : 'info'} tap" data-act="multasOf" data-arg="${esc(k)}" style="margin-top:12px">${san ? '⛔' : '💸'} <span>${san ? `Sancionado hasta el <b>${esc(fDate(san, { day:'numeric', month:'long' }))}</b>` : ''}${san && d ? ' · ' : ''}${d ? `Multas pendientes: <b>${d.toLocaleString('es-ES')} €</b>` : ''} →</span></div>` : ''; })()}
    ${relHtml(k)}
    ${histHtml(k)}
    ${car.played >= 2 ? `<div class="h2">Cualidades</div><div class="card" style="padding:10px">${radarSvg(k)}</div>` : ''}
    <div class="h2">Total histórico</div>
    <div class="card" style="display:flex;justify-content:space-around;text-align:center;padding:12px">
      <div><b style="font-family:var(--fd);font-size:24px">${car.played}</b><div class="tiny mu">PARTIDOS</div></div>
      <div><b style="font-family:var(--fd);font-size:24px">${car.wins}</b><div class="tiny mu">VICTORIAS</div></div>
      <div><b style="font-family:var(--fd);font-size:24px">${car.goals}</b><div class="tiny mu">GOLES</div></div>
      <div><b style="font-family:var(--fd);font-size:24px">${car.mvp}</b><div class="tiny mu">MVP</div></div></div>
    ${(() => { const got = achOf(k); return `<div class="h2">Logros <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${got.size} de ${ACH.length}</span></div>
      <div class="badges">${[...ACH].sort((a,b) => got.has(b.id) - got.has(a.id)).map(x => `<div class="bitem ${got.has(x.id)?'':'off'}"><div>${x.i}</div>${esc(x.n)}<small>${esc(x.d)}</small></div>`).join('')}</div>`; })()}
    ${car.played ? `<div class="row2" style="margin-top:16px"><button class="btn ghost" data-act="h2h" data-arg="${esc(k)}">⚔️ Cara a cara</button><button class="btn gold" data-act="wrapped" data-arg="${esc(k)}|${wrapYearOf(k)}">🎁 Su ${wrapYearOf(k)}</button></div>` : ''}
    ${IS_ADMIN ? `<div class="stack" style="margin-top:18px"><button class="btn primary full" data-act="editPlayer" data-arg="${esc(k)}">✏️ Editar jugador</button>
      ${act ? `<button class="btn ghost full" data-act="adjustPts" data-arg="${esc(k)}">🎯 Ponerle puntos a mano en ${esc(act.name)}</button>` : ''}
      ${p.phone && p.pay !== 'pagado' && p.rol !== 'invitado' ? `<button class="btn wa full" data-act="remind" data-arg="${esc(k)}">📲 Recordarle la cuota</button>` : ''}</div>` : ''}`);
  b.parentElement.querySelector('.sheet-t').remove(); countUp(b);
  const o = ovr(k); if (o >= 80 && o - ovrTrend(k) < 80){ try { const sk = 'p3t_oro_' + k + '_' + allMatches().slice(-1)[0]?._key;
    if (!localStorage.getItem(sk)){ localStorage.setItem(sk, '1'); $('.fut', b)?.classList.add('promo'); setTimeout(() => { confetti(); toast(`🥇 ¡${esc(p.name)} sube a cromo de ORO!`, 3500); }, 600); } } catch {} }
};
// Radar de cualidades comparado con el mejor de la peña en cada apartado
function radarSvg(k){
  const all = everyone().map(p => ({ k:p._key, c:career(p._key) })).filter(x => x.c.played > 0);
  const tot = allMatches().length || 1;
  const f = c => [c.goals / c.played, c.assists / c.played, c.wins / c.played, c.mvp / c.played, c.played / tot];
  const max = [0,0,0,0,0]; all.forEach(x => f(x.c).forEach((v,i) => { if (v > max[i]) max[i] = v; }));
  const me = f(career(k)).map((v,i) => max[i] ? Math.min(1, v / max[i]) : 0);
  const L = ['Ataque','Pase','Victorias','MVP','Constancia'], C = 150, R0 = 95, ang = i => -Math.PI/2 + i * 2*Math.PI/5;
  const pt = (i, r) => [C + Math.cos(ang(i)) * r, C + Math.sin(ang(i)) * r];
  const ring = r => L.map((_,i) => pt(i, r).join(',')).join(' ');
  const poly = me.map((v,i) => pt(i, 8 + v * (R0 - 8)).join(',')).join(' ');
  return `<svg class="radar" viewBox="0 0 300 300">
    ${[.33,.66,1].map(f2 => `<polygon points="${ring(R0*f2)}" fill="none" stroke="rgba(255,255,255,.1)"/>`).join('')}
    ${L.map((_,i) => `<line x1="${C}" y1="${C}" x2="${pt(i,R0)[0]}" y2="${pt(i,R0)[1]}" stroke="rgba(255,255,255,.08)"/>`).join('')}
    <polygon points="${poly}" fill="rgba(226,39,47,.35)" stroke="#f5c22b" stroke-width="2.5" stroke-linejoin="round"/>
    ${me.map((v,i) => `<circle cx="${pt(i, 8 + v*(R0-8))[0]}" cy="${pt(i, 8 + v*(R0-8))[1]}" r="4" fill="#f5c22b"/>`).join('')}
    ${L.map((l,i) => { const [x,y] = pt(i, R0 + 26); return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-family="Inter" font-size="12" font-weight="800" fill="#e6d9dc">${l}</text><text x="${x}" y="${y+14}" text-anchor="middle" font-family="Inter" font-size="10" font-weight="700" fill="#f5c22b">${Math.round(me[i]*100)}</text>`; }).join('')}
  </svg>`;
}
ACT.adjustPts = needAdmin(k => {
  const act = activeSeason(), p = S.players[k]; if (!act || !p) return;
  const ini = act.initial?.[k] || {}, fromMatches = stats(k, act).pts - (+ini.pts || 0) - (+p.bonusPoints || 0);
  const f = [['pts','Puntos'],['played','Jugados'],['wins','Victorias'],['draws','Empates'],['goals','Goles']];
  const b = openSheet(`🎯 Puntos de ${esc(p.name)}`, `
    <p class="mu small" style="margin-bottom:12px">Lo que llevaba en <b>${esc(act.name)}</b> antes de apuntar sus partidos en la app. Los partidos guardados se suman aparte${fromMatches ? ` (ahora mismo le dan <b>${fromMatches}</b> pts)` : ''}.</p>
    <div class="grid3" style="grid-template-columns:repeat(5,1fr);gap:6px">${f.map(([x,l]) => `<div class="center"><input class="ini-in" style="width:100%" type="number" inputmode="numeric" data-f="${x}" value="${ini[x] || ''}" placeholder="0"><div class="tiny mu" style="margin-top:4px">${l}</div></div>`).join('')}</div>
    <div class="alert info" style="margin-top:14px" id="aj-tot"></div>
    <button class="btn primary full" id="aj-save">💾 Guardar</button>`);
  const tot = () => { $('#aj-tot', b).innerHTML = `🏆 <span>Total en la clasificación: <b>${(parseInt($('[data-f=pts]', b).value) || 0) + fromMatches + (+p.bonusPoints || 0)} pts</b></span>`; };
  b.addEventListener('input', tot); tot(); setTimeout(() => $('[data-f=pts]', b).select(), 300);
  $('#aj-save', b).onclick = async () => {
    const o = {}; $$('[data-f]', b).forEach(i => { const v = parseInt(i.value) || 0; if (v) o[i.dataset.f] = v; });
    const upd = { [`seasons/${act._key}/initial/${k}`]: Object.keys(o).length ? o : null };
    if (act.roster && !act.roster[k] && !isGuest(k)) upd[`seasons/${act._key}/roster/${k}`] = true;
    await dbUpdate(upd); closeAllSheets(); toast(`✅ Puntos de ${esc(p.name)} guardados`);
  };
});
ACT.remind = k => { const p = S.players[k], c = cfg();
  wa(`Hola ${p.name} 👋 Te recordamos que tienes pendiente la cuota de la ${c.name}: *${c.cuota} €*. ¡Gracias! ⚽`, p.phone); };

ACT.editPlayer = needAdmin(k => {
  const p = k ? (S.players[k] || {}) : {}; let photo = p.photo || null; const wasGuest = p.rol === 'invitado';
  const b = openSheet(k ? '✏️ Editar jugador' : '➕ Nuevo jugador', `
    <div class="photo" id="pe-photo">${photo ? `<img src="${esc(photo)}" alt="">` : '📸<small>Foto</small>'}</div>
    <div class="center" style="margin:-6px 0 12px"><button type="button" class="btn ghost sm" id="pe-photo-del" style="${photo ? '' : 'display:none'}">🗑️ Quitar foto</button></div>
    <div class="fg"><label class="fl">Tipo</label><div class="seg" id="pe-rol">
      <button type="button" data-v="jugador" class="${!wasGuest?'on':''}">⚽ De la peña</button>
      <button type="button" data-v="invitado" class="${wasGuest?'on':''}">👤 Invitado</button></div>
      <div class="tiny mu" style="margin-top:6px" id="pe-rol-h"></div></div>
    <div class="grid2" style="grid-template-columns:2fr 1fr"><div class="fg"><label class="fl">Nombre</label><input class="inp" id="pe-name" value="${esc(p.name||'')}" placeholder="Nombre" autocomplete="off"></div>
      <div class="fg"><label class="fl">Dorsal</label><input class="inp" id="pe-num" type="number" inputmode="numeric" value="${esc(p.num||'')}" placeholder="7"></div></div>
    <div class="fg"><label class="fl">Nivel <span style="text-transform:none;letter-spacing:0;font-weight:600">· para hacer equipos igualados</span></label><div class="seg" id="pe-niv">
      ${[1,2,3,4,5].map(n => `<button type="button" data-v="${n}" class="${+p.nivel===n?'on':''}"><span class="gold">${'★'.repeat(n)}</span></button>`).join('')}</div>
      <div class="tiny mu" style="margin-top:5px">1 = flojo · 3 = normal · 5 = crack. Solo lo ve el admin.</div></div>
    <div class="fg"><label class="fl">Posición</label><div class="seg" id="pe-pos">${POS.map(x => `<button type="button" data-v="${x}" class="${(p.pos||'Centrocampista')===x?'on':''}">${POS_IC[x]}<br><span class="tiny">${x.slice(0,3).toUpperCase()}</span></button>`).join('')}</div></div>
    <div class="grid2"><div class="fg"><label class="fl">📱 Móvil</label><input class="inp" id="pe-phone" type="tel" value="${esc(p.phone||'')}" placeholder="612345678"></div>
      <div class="fg"><label class="fl">🎂 Cumpleaños</label><input class="inp" id="pe-bday" type="date" value="${esc(p.bday||'')}"></div></div>
    <div class="fg" id="pe-pay-g"><label class="fl">Cuota</label><div class="seg" id="pe-pay">
      <button type="button" data-v="pagado" class="okk ${p.pay==='pagado'?'on':''}">✅ Pagado</button>
      <button type="button" data-v="parcial" class="${p.pay==='parcial'?'on':''}">⚠️ Parcial</button>
      <button type="button" data-v="pendiente" class="badd ${!p.pay||p.pay==='pendiente'?'on':''}">❌ Pendiente</button></div></div>
    <label class="sw"><div><b class="small">🤕 Lesionado</b><div class="tiny mu">No sale al hacer equipos</div></div><input type="checkbox" id="pe-les" ${p.lesionado?'checked':''}><span class="tg"></span></label>
    <label class="sw"><div><b class="small">🟥 Sancionado</b><div class="tiny mu">No sale al hacer equipos</div></div><input type="checkbox" id="pe-san" ${p.sancionado?'checked':''}><span class="tg"></span></label>
    ${activeSeason()?.roster ? `<label class="sw" id="pe-ros-g"><div><b class="small">🏁 Juega ${esc(activeSeason().name)}</b><div class="tiny mu">Sale en la clasificación de esta temporada</div></div><input type="checkbox" id="pe-ros" ${!k || wasGuest || inRoster(activeSeason(), k) ? 'checked' : ''}><span class="tg"></span></label>` : ''}
    <div class="sheet-foot"><div style="display:flex;gap:8px">${k ? `<button class="btn danger" id="pe-del">🗑️</button>` : ''}<button class="btn primary" style="flex:1" id="pe-save">💾 Guardar</button></div></div>`);
  $$('.seg', b).forEach(sg => sg.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; $$('button', sg).forEach(x => x.classList.toggle('on', x === t)); }));
  const rolUI = () => { const g = $('#pe-rol .on', b)?.dataset.v === 'invitado';
    $('#pe-pay-g', b).style.display = g ? 'none' : ''; if ($('#pe-ros-g', b)) $('#pe-ros-g', b).style.display = g ? 'none' : '';
    $('#pe-rol-h', b).textContent = g ? 'Sale en la clasificación marcado como invitado, pero no paga cuota.' : 'Sale en la clasificación y en las cuotas.'; };
  $('#pe-rol', b).addEventListener('click', () => setTimeout(rolUI)); rolUI();
  $('#pe-photo', b).onclick = async () => { const ph = await pickPhoto(); if (ph){ photo = ph; $('#pe-photo', b).innerHTML = `<img src="${ph}" alt="">`; $('#pe-photo-del', b).style.display = ''; } };
  $('#pe-photo-del', b).onclick = () => { photo = null; $('#pe-photo', b).innerHTML = '📸<small>Foto</small>'; $('#pe-photo-del', b).style.display = 'none'; toast('Foto quitada. Pulsa Guardar para confirmar'); };
  if (!k) setTimeout(() => $('#pe-name', b).focus(), 300);
  $('#pe-save', b).onclick = async () => {
    const name = $('#pe-name', b).value.trim().replace(/\s+/g, ' ');
    if (!name){ toast('⚠️ Escribe el nombre'); return; }
    if (everyone().some(x => x._key !== k && (x.name||'').toLowerCase() === name.toLowerCase())){ toast('⚠️ Ya hay un jugador con ese nombre'); return; }
    const guest = $('#pe-rol .on', b)?.dataset.v === 'invitado';
    const data = { name, num: parseInt($('#pe-num', b).value) || null, pos: $('#pe-pos .on', b)?.dataset.v || 'Centrocampista',
      phone: $('#pe-phone', b).value.trim() || null, bday: $('#pe-bday', b).value || null, pay: $('#pe-pay .on', b)?.dataset.v || 'pendiente',
      lesionado: $('#pe-les', b).checked, sancionado: $('#pe-san', b).checked, photo: photo || null, rol: guest ? 'invitado' : null,
      nivel: parseInt($('#pe-niv .on', b)?.dataset.v) || null };
    let key = k; const priv = { nivel: data.nivel, phone: data.phone, bday: data.bday }; PRIV_FIELDS.forEach(f => delete data[f]); data.cumple = priv.bday ? priv.bday.slice(5) : null;
    if (k) await update(ref(db, 'players/' + k), data); else { const r = push(ref(db, 'players'), { ...data, createdAt: Date.now() }); key = r.key; await r; }
    await set(ref(db, 'private/players/' + key), priv);
    const act = activeSeason(), ros = $('#pe-ros', b);
    if (act?.roster && ros && !guest && ros.checked !== !!act.roster[key]) await set(ref(db, `seasons/${act._key}/roster/${key}`), ros.checked || null);
    closeAllSheets(); toast(wasGuest && !guest ? `✅ ${esc(name)} ya es de la peña` : k ? '✅ Jugador actualizado' : `✅ ${esc(name)} añadido${guest ? ' como invitado' : ''}`);
  };
  if (k) $('#pe-del', b).onclick = () => {
    const used = allMatches().some(m => sideOf(m, k));
    confirmBox(`¿Borrar a <b>${esc(p.name)}</b>?${used ? '<br><span class="small mu">Ha jugado partidos: seguirán contando en el marcador, pero su nombre aparecerá como “—”. Si solo se ha ido, mejor márcalo de baja.</span>' : ''}`, 'Borrar', async () => {
      await remove(ref(db, 'players/' + k)); closeAllSheets(); toast('🗑️ Jugador borrado'); });
  };
});

