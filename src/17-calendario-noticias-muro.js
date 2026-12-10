// ── Calendario
function eventCard(ev){
  const d = dt(ev.date), past = ev.date < today(), diff = Math.round((d.setHours(0,0,0,0) - new Date().setHours(0,0,0,0)) / 864e5);
  return `<div class="card ${past ? 'past' : ''}"><div class="ev">
    <div class="dt"><b>${dt(ev.date).toLocaleDateString('es-ES',{month:'short'}).replace('.','')}</b><span>${dt(ev.date).getDate()}</span></div>
    <div style="flex:1;min-width:0"><div style="font-weight:800;font-size:15.5px">${esc(ev.emoji||'📅')} ${esc(ev.title)}</div>
      <div class="small mu cap" style="margin-top:2px">${fDay(ev.date)}${ev.time ? ' · ' + esc(ev.time) : ''}${ev.lugar ? ' · 📍 ' + esc(ev.lugar) : ''}</div>
      ${ev.desc ? `<div class="small" style="margin-top:6px;color:#dccfd2;line-height:1.5">${esc(ev.desc)}</div>` : ''}
      ${!past ? `<div style="margin-top:8px"><span class="bdg warn">${diff === 0 ? '¡Hoy!' : diff === 1 ? 'Mañana' : 'Faltan ' + diff + ' días'}</span></div>` : ''}</div>
    ${IS_ADMIN ? `<button class="iconbtn" data-act="delEvent" data-arg="${esc(ev._key)}">🗑️</button>` : ''}</div></div>`;
}
PAGES.calendario = () => {
  const evs = arr(S.events).sort((a,b) => (a.date||'').localeCompare(b.date||''));
  const up = evs.filter(e => e.date >= today()), past = evs.filter(e => e.date < today()).reverse();
  let h = `<div class="h1">Calendario</div>`;
  h += up.length ? up.map(eventCard).join('') : `<div class="empty"><div class="i">📅</div><p>No hay eventos próximos</p></div>`;
  if (past.length) h += `<div class="h2">Pasados</div>${past.slice(0, 10).map(eventCard).join('')}`;
  if (IS_ADMIN) h += `<button class="fab" data-act="addEvent" aria-label="Añadir evento">+</button>`;
  return h;
};
ACT.addEvent = needAdmin(() => {
  const b = openSheet('📅 Nuevo evento', `
    <div class="grid2" style="grid-template-columns:1fr 3fr"><div class="fg"><label class="fl">Icono</label><input class="inp" id="ev-e" value="📅" maxlength="4" style="text-align:center"></div>
      <div class="fg"><label class="fl">Título</label><input class="inp" id="ev-t" placeholder="Cena de Navidad…"></div></div>
    <div class="grid2"><div class="fg"><label class="fl">Fecha</label><input class="inp" type="date" id="ev-d"></div><div class="fg"><label class="fl">Hora</label><input class="inp" type="time" id="ev-h"></div></div>
    <div class="fg"><label class="fl">Lugar</label><input class="inp" id="ev-l" placeholder="Opcional"></div>
    <div class="fg"><label class="fl">Detalles</label><textarea class="inp" id="ev-x" placeholder="Opcional"></textarea></div>
    <button class="btn primary full" id="ev-save">Añadir evento</button>`);
  $('#ev-save', b).onclick = async () => {
    const title = $('#ev-t', b).value.trim(), date = $('#ev-d', b).value;
    if (!title || !date){ toast('⚠️ Pon título y fecha'); return; }
    await push(ref(db, 'events'), { title, date, time: $('#ev-h', b).value || null, lugar: $('#ev-l', b).value.trim() || null, desc: $('#ev-x', b).value.trim() || null, emoji: $('#ev-e', b).value.trim() || '📅' });
    closeSheet(); toast('📅 Evento añadido');
  };
});
ACT.delEvent = needAdmin(k => confirmBox('¿Borrar este evento?', 'Borrar', async () => { await remove(ref(db, 'events/' + k)); toast('🗑️ Borrado'); }));

// ── Noticias
function newsCard(n){
  return `<div class="news"><div style="display:flex;justify-content:space-between;align-items:center"><span class="tiny mu">${fDate(n.date)}</span>
    ${IS_ADMIN ? `<div style="display:flex;gap:6px"><button class="iconbtn" data-act="editNews" data-arg="${esc(n._key)}">✏️</button><button class="iconbtn" data-act="delNews" data-arg="${esc(n._key)}">🗑️</button></div>` : ''}</div>
    <h3>${esc(n.emoji||'📢')} ${esc(n.title)}</h3><p>${esc(n.body)}</p></div>`;
}
PAGES.noticias = () => {
  const ns = arr(S.news).sort((a,b) => (b.date||'').localeCompare(a.date||'') || (b.ts||0) - (a.ts||0));
  return `<div class="h1">Noticias</div>` + (ns.length ? ns.map(newsCard).join('') : `<div class="empty"><div class="i">📢</div><p>Sin noticias por ahora</p></div>`)
    + (IS_ADMIN ? `<button class="fab" data-act="editNews" aria-label="Nueva noticia">+</button>` : '');
};
ACT.editNews = needAdmin(k => {
  const n = k ? S.news[k] || {} : {};
  const b = openSheet(k ? '✏️ Editar noticia' : '📢 Nueva noticia', `
    <div class="grid2" style="grid-template-columns:1fr 3fr"><div class="fg"><label class="fl">Icono</label><input class="inp" id="nw-e" value="${esc(n.emoji||'📢')}" maxlength="4" style="text-align:center"></div>
      <div class="fg"><label class="fl">Título</label><input class="inp" id="nw-t" value="${esc(n.title||'')}"></div></div>
    <div class="fg"><label class="fl">Mensaje</label><textarea class="inp" id="nw-b" rows="5">${esc(n.body||'')}</textarea></div>
    <button class="btn primary full" id="nw-save">${k ? 'Guardar' : 'Publicar'}</button>`);
  $('#nw-save', b).onclick = async () => {
    const title = $('#nw-t', b).value.trim(), body = $('#nw-b', b).value.trim();
    if (!title || !body){ toast('⚠️ Pon título y mensaje'); return; }
    const data = { title, body, emoji: $('#nw-e', b).value.trim() || '📢' };
    if (k) await update(ref(db, 'news/' + k), data); else await push(ref(db, 'news'), { ...data, date: today(), ts: Date.now() });
    closeSheet(); toast(k ? '✅ Guardada' : '📢 Publicada');
  };
});
ACT.delNews = needAdmin(k => confirmBox('¿Borrar esta noticia?', 'Borrar', async () => { await remove(ref(db, 'news/' + k)); toast('🗑️ Borrada'); }));

// ── Gloria y vergüenza
PAGES.muro = () => {
  const act = activeSeason(), t = table(act).filter(p => p.played > 0);
  let h = `<div class="h1">Gloria y Vergüenza</div>`;
  if (t.length < 2) return h + `<div class="empty"><div class="i">😤</div><p>Hacen falta más partidos en ${act ? esc(act.name) : 'la temporada'} para el muro.</p></div>`;
  const top = (f, dir=1, filter=() => true) => [...t].filter(filter).sort((a,b) => dir*(b[f]-a[f]) || b.played - a.played)[0];
  const rate = p => p.played ? p.pts / p.played : 0;
  const card = (cls, e, title, p, val, desc) => p ? `<div class="wall ${cls}" data-act="profile" data-arg="${esc(p._key)}" style="cursor:pointer"><div class="e">${e}</div>
    <div style="flex:1;min-width:0"><div class="t">${title}</div><div class="n">${esc(p.name)}${inv(p._key)}</div><div class="d">${desc}</div></div>${ava(p,38)}${val !== '' ? `<div class="s">${val}</div>` : ''}</div>` : '';
  const g = top('goals'), mv = top('mvp'), as = top('assists'), pl = top('played');
  const best = [...t].filter(p => p.played >= 3).sort((a,b) => rate(b) - rate(a))[0];
  const sk = [...t].map(p => ({...p, sk: streak(p._key, act)})).sort((a,b) => b.sk - a.sk)[0];
  h += `<div class="h2">🏆 Gloria</div>`
    + card('g','👑','Líder', t[0], t[0].pts, 'puntos')
    + (g?.goals ? card('g','⚽','Pichichi', g, g.goals, 'goles') : '')
    + (as?.assists ? card('g','🅰️','El Asistente', as, as.assists, 'asistencias') : '')
    + (mv?.mvp ? card('g','⭐','El Más Votado', mv, mv.mvp, 'veces MVP') : '')
    + (sk?.sk >= 2 ? card('g','🔥','En racha', sk, sk.sk, 'victorias seguidas') : '')
    + (best ? card('g','📈','Mejor media', best, rate(best).toFixed(1), 'puntos por partido') : '')
    + card('g','💪','El Fijo', pl, pl.played, 'partidos jugados');
  const lose = top('losses'), yel = top('yellow', 1, p => p.yellow > 0), red = top('red', 1, p => p.red > 0);
  const worst = [...t].filter(p => p.played >= 3).sort((a,b) => rate(a) - rate(b))[0], sofa = top('played', -1);
  h += `<div class="h2" style="margin-top:26px">😤 Vergüenza</div>`
    + (lose?.losses ? card('v','💀','El Perdedor', lose, lose.losses, 'derrotas') : '')
    + (worst && worst._key !== best?._key ? card('v','🧊','Peor media', worst, rate(worst).toFixed(1), 'puntos por partido') : '')
    + (yel ? card('v','🟨','Rey de Amarillas', yel, yel.yellow, 'tarjetas') : '')
    + (red ? card('v','🟥','El Expulsado', red, red.red, 'rojas') : '')
    + (sofa && sofa._key !== pl._key ? card('v','🛋️','El del Sofá', sofa, sofa.played, 'partidos jugados') : '');
  return h;
};

