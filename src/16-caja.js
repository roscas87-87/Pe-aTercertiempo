// ── Caja
PAGES.caja = () => {
  const c = cfg(), movs = arr(S.caja).sort((a,b) => (b.date||'').localeCompare(a.date||'') || (b.ts||0) - (a.ts||0));
  const ing = movs.filter(m => m.tipo === 'ingreso').reduce((s,m) => s + (+m.importe||0), 0);
  const gas = movs.filter(m => m.tipo === 'gasto').reduce((s,m) => s + (+m.importe||0), 0);
  const ps = players(), paid = ps.filter(p => p.pay === 'pagado').length, freq = {1:'mes',3:'trimestre',6:'semestre',12:'año'}[c.freq] || 'mes';
  const eur = n => (Math.round(n*100)/100).toLocaleString('es-ES') + ' €';
  let h = `<div class="h1">Caja</div>
    <div class="card ${ing-gas >= 0 ? 'goldish' : 'redish'} center"><div class="tiny mu" style="font-weight:800;letter-spacing:.6px">SALDO</div>
      <div style="font-family:var(--fd);font-size:52px;line-height:1.1;color:${ing-gas >= 0 ? 'var(--gold)' : 'var(--bad)'}">${eur(ing-gas)}</div>
      <div class="small mu">Ingresos <b class="ok">${eur(ing)}</b> · Gastos <b style="color:var(--bad)">${eur(gas)}</b></div></div>
    <div class="h2">Cuotas · ${esc(periodLabel(curPeriod()))} <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${c.cuota} € / ${freq} · ${paid} de ${ps.length}</span><button class="more" data-act="cuotaHist">Historial →</button></div>
    <div class="balance" style="margin-top:0"><div class="bar"><div style="width:${ps.length ? paid/ps.length*100 : 0}%;background:var(--ok)"></div></div></div>
    ${IS_ADMIN ? '<p class="tiny mu" style="margin-bottom:8px">Toca un jugador para cambiar su estado. Al marcarlo como pagado se apunta la cuota como ingreso.</p>' : ''}
    ${ps.map(p => `<div class="prow ${IS_ADMIN?'tap':''}" ${IS_ADMIN ? `data-act="togglePay" data-arg="${esc(p._key)}"` : ''}>${ava(p,32)}<div class="pi"><div class="pn" style="font-size:14px">${esc(p.name)}</div></div>
      ${IS_ADMIN && p.phone && p.pay !== 'pagado' ? `<button class="iconbtn" data-act="remind" data-arg="${esc(p._key)}" title="Recordar por WhatsApp">📲</button>` : ''}${payBadge(p.pay)}</div>`).join('')}
    ${IS_ADMIN && paid ? `<button class="btn ghost full sm" style="margin-top:6px" data-act="newPeriod">🔄 Nuevo periodo: todos a pendiente</button>` : ''}
    ${multasCaja()}
    <div class="h2">Movimientos</div>`;
  h += movs.length ? `<div class="card" style="padding:4px 14px">${movs.map(m => `<div class="mov"><div style="font-size:22px">${m.tipo==='gasto'?'💸':'💰'}</div>
      <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:14px">${esc(m.concepto)}</div><div class="tiny mu">${fDate(m.date)} · ${esc(m.categoria||'General')}</div></div>
      <b style="color:${m.tipo==='gasto'?'var(--bad)':'var(--ok)'}">${m.tipo==='gasto'?'−':'+'}${eur(+m.importe||0)}</b>
      ${IS_ADMIN ? `<button class="iconbtn" data-act="delMov" data-arg="${esc(m._key)}">🗑️</button>` : ''}</div>`).join('')}</div>`
    : `<div class="empty"><div class="i">💰</div><p>Sin movimientos</p></div>`;
  if (IS_ADMIN) h += `<button class="fab" data-act="addMov" aria-label="Añadir movimiento">+</button>`;
  return h;
};
// Periodos de cuota: cada uno se identifica por su mes de inicio (AAAA-MM)
const curPeriod = () => S.config.periodo || today().slice(0, 7);
const periodLabel = id => { const [y, mo] = String(id).split('-').map(Number); if (!y || !mo) return String(id);
  const d = new Date(y, mo - 1, 1), m = d.toLocaleDateString('es-ES', { month:'short' }).replace('.', '');
  return cfg().freq === 12 ? String(y) : `${m} ${String(y).slice(2)}`; };
const movPeriod = m => m.periodo || (m.date || '').slice(0, 7);
function cuotaPaid(k, per){ // ¿pagó k en ese periodo?
  if (per === curPeriod() && S.players[k]?.pay === 'pagado') return 'pagado';
  if (per === curPeriod() && S.players[k]?.pay === 'parcial') return 'parcial';
  return arr(S.caja).some(m => m.categoria === 'Cuotas' && m.playerKey === k && movPeriod(m) === per) ? 'pagado' : null;
}
function periodsList(n=6){
  const set = new Set([curPeriod()]);
  arr(S.caja).filter(m => m.categoria === 'Cuotas' && m.playerKey).forEach(m => set.add(movPeriod(m)));
  return [...set].filter(Boolean).sort().reverse().slice(0, n);
}
ACT.cuotaHist = () => {
  const ps = players(), pers = periodsList(6), eur = n => (Math.round(n*100)/100).toLocaleString('es-ES') + ' €';
  const cell = (k, per) => { const v = cuotaPaid(k, per); return `<td style="font-size:16px">${v === 'pagado' ? '✅' : v === 'parcial' ? '⚠️' : '<span style="opacity:.55">❌</span>'}</td>`; };
  const totals = pers.map(per => arr(S.caja).filter(m => m.categoria === 'Cuotas' && movPeriod(m) === per).reduce((t,m) => t + (+m.importe||0), 0));
  openSheet('📅 Historial de cuotas', `<p class="mu small" style="margin-bottom:10px">Quién ha pagado en cada periodo. El primero es el actual.</p>
    <div class="ini-t" style="max-height:60vh"><table class="lt"><thead><tr><th class="nm" style="padding-left:8px">Jugador</th>${pers.map((p,i) => `<th style="${i===0?'color:var(--gold)':''}">${esc(periodLabel(p))}</th>`).join('')}</tr></thead><tbody>
      ${ps.map(p => `<tr style="cursor:default"><td class="nm" style="padding-left:8px"><div class="nmw">${ava(p,22)}<div class="nmt" style="max-width:86px">${esc(p.name)}</div></div></td>${pers.map(per => cell(p._key, per)).join('')}</tr>`).join('')}
      <tr style="cursor:default"><td class="nm" style="padding-left:8px"><b class="small">Cobrado</b></td>${totals.map(t => `<td class="tiny" style="font-weight:800;color:var(--ok)">${t ? eur(t) : '—'}</td>`).join('')}</tr>
    </tbody></table></div>`);
};
ACT.togglePay = needAdmin(async (k, el, e) => {
  if (e.target.closest('[data-act=remind]')) return;
  const p = S.players[k]; if (!p) return; const c = cfg(), per = curPeriod();
  const next = p.pay === 'pagado' ? 'pendiente' : 'pagado', upd = { [`players/${k}/pay`]: next };
  if (!S.config.periodo) upd['config/periodo'] = per;
  if (next === 'pagado'){
    upd['caja/' + newKey('caja')] = { tipo:'ingreso', concepto:`Cuota ${periodLabel(per)} · ${p.name}`, importe:c.cuota, categoria:'Cuotas', date:today(), ts:Date.now(), playerKey:k, periodo:per };
  } else {
    const last = arr(S.caja).filter(m => m.playerKey === k && m.categoria === 'Cuotas' && movPeriod(m) === per).sort((a,b) => (b.ts||0) - (a.ts||0))[0];
    if (last) upd['caja/' + last._key] = null;
  }
  await dbUpdate(upd); toast(next === 'pagado' ? `✅ ${esc(p.name)}: pagado (+${c.cuota} €)` : `↩️ ${esc(p.name)}: pendiente`);
});
ACT.newPeriod = needAdmin(() => {
  const cur = curPeriod(), [y, mo] = cur.split('-').map(Number), nx = new Date(y, mo - 1 + cfg().freq, 1);
  const def = `${nx.getFullYear()}-${String(nx.getMonth()+1).padStart(2,'0')}`, max = today().slice(0,7) > def ? today().slice(0,7) : def;
  const b = openSheet('🔄 Nuevo periodo de cuotas', `<p class="mu small" style="margin-bottom:12px">Ahora estáis en <b>${esc(periodLabel(cur))}</b>. Al empezar el nuevo, todos pasan a <b>pendiente</b>. Lo pagado hasta ahora queda en el historial.</p>
    <div class="fg"><label class="fl">Nuevo periodo empieza en</label><input class="inp" type="month" id="np-m" value="${max}"></div>
    <button class="btn primary full" id="np-go">Empezar periodo</button>`);
  $('#np-go', b).onclick = async () => {
    const per = $('#np-m', b).value || max; if (per <= cur){ toast('⚠️ Tiene que ser posterior a ' + periodLabel(cur)); return; }
    const upd = { 'config/periodo': per }; players().forEach(p => upd[`players/${p._key}/pay`] = 'pendiente');
    // los ingresos antiguos sin periodo se quedan en el periodo anterior
    arr(S.caja).filter(m => m.categoria === 'Cuotas' && m.playerKey && !m.periodo).forEach(m => upd[`caja/${m._key}/periodo`] = cur);
    await dbUpdate(upd); closeSheet(); toast(`🔄 Periodo ${esc(periodLabel(per))} empezado`);
  };
});
ACT.addMov = needAdmin(() => {
  let tipo = 'gasto';
  const b = openSheet('💰 Nuevo movimiento', `
    <div class="fg"><div class="seg" id="mv-t"><button class="on badd" data-v="gasto">💸 Gasto</button><button class="okk" data-v="ingreso">💰 Ingreso</button></div></div>
    <div class="fg"><label class="fl">Concepto</label><input class="inp" id="mv-c" placeholder="Alquiler del campo…"></div>
    <div class="grid2"><div class="fg"><label class="fl">Importe (€)</label><input class="inp" id="mv-i" type="text" inputmode="decimal" placeholder="0,00" autocomplete="off"></div>
      <div class="fg"><label class="fl">Fecha</label><input class="inp" id="mv-d" type="date" value="${today()}"></div></div>
    <div class="fg"><label class="fl">Categoría</label><select class="inp" id="mv-cat">${['Campo','Material','Equipación','Celebración','Cuotas','Otro'].map(x => `<option>${x}</option>`).join('')}</select></div>
    <button class="btn primary full" id="mv-save">Añadir</button>`);
  $('#mv-t', b).onclick = e => { const t = e.target.closest('button'); if (!t) return; tipo = t.dataset.v; $$('#mv-t button', b).forEach(x => x.classList.toggle('on', x === t)); };
  setTimeout(() => $('#mv-c', b).focus(), 300);
  $('#mv-save', b).onclick = async () => {
    const concepto = $('#mv-c', b).value.trim(), importe = parseFloat(String($('#mv-i', b).value).replace(',', '.'));
    if (!concepto || !(importe > 0)){ toast('⚠️ Pon concepto e importe'); return; }
    await push(ref(db, 'caja'), { tipo, concepto, importe, categoria: $('#mv-cat', b).value, date: $('#mv-d', b).value || today(), ts: Date.now() });
    closeSheet(); toast('✅ Movimiento añadido');
  };
});
ACT.delMov = needAdmin((k, el, e) => { e.stopPropagation(); confirmBox('¿Borrar este movimiento?', 'Borrar', async () => { await remove(ref(db, 'caja/' + k)); toast('🗑️ Borrado'); }); });

