// ── MULTAS (las de las normas + tarjetas). Quedan pendientes hasta que el admin marca que se han pagado;
//    entonces pasan a la caja como ingreso.
const FINES = [
  { id:'tarde', i:'⏰', n:'Llegó tarde', def:5, inMatch:true },
  { id:'camiseta', i:'👕', n:'Sin la camiseta de la peña', def:3, inMatch:true },
  { id:'bajaJueves', i:'❌', n:'Se quitó de la lista el jueves', def:5 },
  { id:'noVino', i:'🚫', n:'Apuntado y no vino', def:20, san:2 },
  { id:'noApuntado', i:'📋', n:'No se apuntó en la lista', def:5, san:1 },
  { id:'y', i:'🟨', n:'Tarjeta amarilla', card:true }, { id:'r', i:'🟥', n:'Tarjeta roja', card:true } ];
const fineDef = id => FINES.find(f => f.id === id) || { i:'💸', n:'Multa', def:0 };
const fineAmt = id => id === 'y' ? +S.config.multaAmarilla || 0 : id === 'r' ? +S.config.multaRoja || 0 : +(S.config.multas?.[id] ?? fineDef(id).def) || 0;
const multasOf = k => arr(S.multas).filter(x => x.k === k);
const debtOf = k => multasOf(k).filter(x => !x.paid).reduce((t, x) => t + (+x.importe || 0), 0);
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return ymd(x); };
function sanctionOf(k){ // hasta qué día está sancionado (o null)
  const until = multasOf(k).filter(x => x.sancion).map(x => addDays(x.date, 7 * x.sancion)).sort().pop();
  return until && until >= today() ? until : null;
}
// want = [{k, id, n}] → cambios en /multas para ese partido (las ya pagadas no se tocan)
function multasUpd(matchKey, want, date){
  const upd = {}, have = arr(S.multas).filter(x => x.matchKey === matchKey), kk = (k, t) => k + '|' + t;
  arr(S.caja).filter(m => m.matchKey === matchKey && m.categoria === 'Multas' && !m.multas).forEach(m => upd['caja/' + m._key] = null); // multas antiguas
  const wm = new Map(want.filter(w => w.k).map(w => [kk(w.k, w.id), w]));
  have.forEach(h => { if (!h.paid && !wm.has(kk(h.k, h.tipo))) upd['multas/' + h._key] = null; });
  wm.forEach((w, id) => { const f = fineDef(w.id), n = w.n || 1, amt = fineAmt(w.id) * n, h = have.find(x => kk(x.k, x.tipo) === id);
    if (!amt && !f.san) return;
    if (h){ if (!h.paid) Object.assign(upd, { [`multas/${h._key}/importe`]: amt, [`multas/${h._key}/n`]: n, [`multas/${h._key}/date`]: date }); return; }
    upd['multas/' + newKey('multas')] = { k:w.k, tipo:w.id, n, importe:amt, date, matchKey, ts:Date.now(), ...(f.san ? { sancion:f.san } : {}) }; });
  return upd;
}
const cardFines = f => [...Object.entries(f.yellowCards || {}).map(([k, n]) => ({ k, id:'y', n:+n })), ...Object.entries(f.redCards || {}).map(([k, n]) => ({ k, id:'r', n:+n }))];
ACT.payMultas = needAdmin(k => { const l = multasOf(k).filter(x => !x.paid), tot = l.reduce((t, x) => t + (+x.importe || 0), 0); if (!l.length) return;
  confirmBox(`¿${esc(pName(k))} ha pagado ${tot.toLocaleString('es-ES')} € de multas?`, 'Sí, pagado', async () => {
    const upd = {}, ck = newKey('caja'), now = Date.now();
    l.forEach(x => { upd[`multas/${x._key}/paid`] = true; upd[`multas/${x._key}/paidAt`] = now; });
    if (tot > 0) upd['caja/' + ck] = { tipo:'ingreso', concepto:`Multas · ${pName(k)}`, importe:tot, categoria:'Multas', date:today(), ts:now, playerKey:k, multas:l.map(x => x._key).join(',') };
    await dbUpdate(upd); toast('✅ Multas cobradas y apuntadas en la caja'); }, false); });
ACT.delMulta = needAdmin(id => { const x = S.multas?.[id]; if (!x) return;
  confirmBox(`¿Quitar la multa "${esc(fineDef(x.tipo).n)}" a ${esc(pName(x.k))}?`, 'Quitar', async () => { await dbUpdate({ ['multas/' + id]: null }); toast('Multa quitada'); }); });
ACT.multasOf = k => { const l = multasOf(k).sort((a, b) => (b.date || '').localeCompare(a.date || '')), eur = n => (+n || 0).toLocaleString('es-ES') + ' €', san = sanctionOf(k);
  openSheet(`💸 Multas · ${esc(pName(k))}`, `${san ? `<div class="alert red">⛔ <span>Sancionado: no puede jugar hasta el <b>${esc(fDate(san, { day:'numeric', month:'long' }))}</b></span></div>` : ''}
    ${l.length ? `<div class="card" style="padding:4px 14px">${l.map(x => `<div class="mov"><div style="font-size:20px">${fineDef(x.tipo).i}</div>
      <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:14px">${esc(fineDef(x.tipo).n)}${x.n > 1 ? ' ×' + x.n : ''}</div><div class="tiny mu">${fDate(x.date)}${x.sancion ? ` · ${plural(x.sancion, 'semana')} sin jugar` : ''}</div></div>
      <b style="color:${x.paid ? 'var(--ok)' : 'var(--bad)'}">${eur(x.importe)}</b>${x.paid ? '<span class="bdg ok" style="font-size:9px">PAGADA</span>' : IS_ADMIN ? `<button class="iconbtn" data-act="delMulta" data-arg="${esc(x._key)}" title="Quitar">🗑️</button>` : ''}</div>`).join('')}</div>` : '<div class="empty"><div class="i">😇</div><p>Sin multas</p></div>'}
    ${IS_ADMIN && debtOf(k) ? `<button class="btn gold full" style="margin-top:12px" data-act="payMultas" data-arg="${esc(k)}">✅ Ha pagado ${eur(debtOf(k))}</button>` : ''}`); };
function multasCaja(){
  const deb = everyone().map(p => ({ p, d: debtOf(p._key), san: sanctionOf(p._key) })).filter(x => x.d > 0 || x.san).sort((a, b) => b.d - a.d);
  const tot = deb.reduce((t, x) => t + x.d, 0), eur = n => n.toLocaleString('es-ES') + ' €';
  return `<div class="h2">💸 Multas pendientes ${tot ? `<span class="mu small" style="font-family:var(--fb);letter-spacing:0">${eur(tot)}</span>` : ''}</div>
    ${deb.length ? deb.map(({ p, d, san }) => `<div class="prow tap" data-act="multasOf" data-arg="${esc(p._key)}">${ava(p, 32)}<div class="pi"><div class="pn" style="font-size:14px">${esc(p.name)}${inv(p._key)}</div>
      <div class="ps">${san ? `⛔ Sancionado hasta el ${esc(fDate(san, { day:'numeric', month:'short' }))}` : 'Si no paga, no se apunta a la lista'}</div></div>${d ? `<b style="color:var(--bad)">${eur(d)}</b>` : ''}</div>`).join('')
      : '<p class="small mu" style="margin-bottom:6px">😇 Nadie debe nada. ¡Así da gusto!</p>'}`;
}
