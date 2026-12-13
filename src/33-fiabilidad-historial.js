// ── FIABILIDAD: cuánto viene y cuánto cumple las normas
function reliability(k){
  const ms = allMatches(), i0 = ms.findIndex(m => sideOf(m, k)); if (i0 < 0) return null;
  const since = ms.slice(i0), played = since.filter(m => sideOf(m, k)).length, mm = multasOf(k), c = t => mm.filter(x => x.tipo === t).length;
  const r = { played, total: since.length, att: pct(played, since.length), noVino: c('noVino'), bajaJueves: c('bajaJueves'), noApuntado: c('noApuntado'), tarde: c('tarde'), camiseta: c('camiseta') };
  r.nota = Math.max(0, Math.min(10, 10 - r.noVino * 2.5 - r.bajaJueves - r.noApuntado - r.tarde * .5 - r.camiseta * .25 - Math.max(0, 85 - r.att) / 8));
  return r;
}
const relColor = n => n >= 8 ? 'var(--ok)' : n >= 6 ? 'var(--gold)' : 'var(--bad)';
function relHtml(k){
  const r = reliability(k); if (!r || isGuest(k)) return '';
  const it = (i, n, l) => n ? `<span class="bdg no" style="font-size:10px">${i} ${n} ${l}</span>` : '';
  const tags = [it('🚫', r.noVino, r.noVino > 1 ? 'faltas sin avisar' : 'falta sin avisar'), it('❌', r.bajaJueves, r.bajaJueves > 1 ? 'bajas en jueves' : 'baja en jueves'), it('📋', r.noApuntado, 'sin apuntarse'), it('⏰', r.tarde, r.tarde > 1 ? 'tardes' : 'tarde'), it('👕', r.camiseta, 'sin camiseta')].join('');
  return `<div class="h2">📅 Fiabilidad</div><div class="card" style="display:flex;align-items:center;gap:14px">
    <div class="center"><div style="font-family:var(--fd);font-size:44px;line-height:1;color:${relColor(r.nota)}">${r.nota.toFixed(1)}</div><div class="tiny mu">DE 10</div></div>
    <div style="flex:1;min-width:0"><div class="small">Viene al <b>${r.att}%</b> de los partidos <span class="mu">(${r.played} de ${r.total})</span></div>
      <div class="balance" style="margin:6px 0"><div class="bar"><div style="width:${r.att}%;background:${relColor(r.nota)}"></div></div></div>
      <div style="display:flex;gap:4px;flex-wrap:wrap">${tags || '<span class="tiny ok">😇 Cumple todas las normas</span>'}</div></div></div>`;
}
// ── HISTORIAL de partidos del jugador
function histHtml(k){
  const ms = allMatches().filter(m => sideOf(m, k)).reverse(); if (!ms.length) return '';
  const row = m => { const sd = sideOf(m, k), r = sideRes(m, sd), my = sd === 'A' ? m.scoreA : m.scoreB, ot = sd === 'A' ? m.scoreB : m.scoreA, T = teamInfo(m, sd);
    const g = +(m.goalScorers?.[k] || 0), a = +(m.assists?.[k] || 0), gk = person(k).pos === 'Portero';
    const extra = [g ? `⚽${g > 1 ? '×' + g : ''}` : '', a ? `🅰️${a > 1 ? '×' + a : ''}` : '', m.mvp === k ? '⭐' : '', gk && !ot ? '🧤' : '', m.yellowCards?.[k] ? '🟨' : '', m.redCards?.[k] ? '🟥' : '', (T.captain === k) ? '©' : ''].filter(Boolean).join(' ');
    return `<div class="hrow" data-act="matchDetail" data-arg="${esc(m._key)}"><span class="bdg ${r === 'V' ? 'ok' : r === 'E' ? 'warn' : 'no'}" style="width:24px;text-align:center">${r}</span>
      <span class="tiny mu" style="width:58px">${esc(fDate(m.date, { day:'numeric', month:'short' }))}</span><span class="dot" style="width:9px;height:9px;border-radius:50%;background:${esc(T.color)};flex:none"></span>
      <b style="font-family:var(--fd);font-size:18px;width:44px">${my}-${ot}</b><span class="small" style="flex:1;text-align:right">${extra}</span></div>`; };
  const n = 8, more = ms.length > n;
  return `<div class="h2">📋 Sus partidos <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${ms.length}</span></div>
    <div class="card" style="padding:4px 12px" id="hist-${esc(k)}">${ms.slice(0, n).map(row).join('')}
      ${more ? `<div class="hist-more" style="display:none">${ms.slice(n).map(row).join('')}</div><button class="btn ghost full sm" style="margin:6px 0" data-act="histMore">Ver los ${ms.length} partidos</button>` : ''}</div>`;
}


ACT.histMore = (_, el) => { const p = el?.previousElementSibling; if (p) p.style.display = 'block'; el?.remove(); };
