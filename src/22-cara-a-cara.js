// ── 4. CARA A CARA ──────────────────────────────────────────────
ACT.h2h = k => {
  const ps = everyone().filter(p => p._key !== k && career(p._key).played > 0);
  const b = openSheet(`⚔️ ${esc(pName(k))} cara a cara`, `<select class="inp" id="h2-sel"><option value="">Elige contra quién…</option>${ps.map(p => `<option value="${esc(p._key)}">${esc(p.name)}</option>`).join('')}</select><div id="h2-out" style="margin-top:12px"></div>`);
  $('#h2-sel', b).onchange = () => { const o = $('#h2-sel', b).value; $('#h2-out', b).innerHTML = o ? h2hHtml(k, o) : ''; };
};
function h2hHtml(a, o){
  const ms = allMatches().filter(m => sideOf(m, a) && sideOf(m, o));
  if (!ms.length) return `<div class="empty"><div class="i">🤷</div><p>Nunca han coincidido en un partido.</p></div>`;
  const same = ms.filter(m => sideOf(m, a) === sideOf(m, o)), vs = ms.filter(m => sideOf(m, a) !== sideOf(m, o));
  const rec = l => l.reduce((r, m) => { r[sideRes(m, sideOf(m, a))]++; return r; }, { V:0, E:0, D:0 });
  const gl = (l, k) => l.reduce((s, m) => s + +(m.goalScorers?.[k] || 0), 0), rv = rec(vs), rs = rec(same);
  const face = k => `<div style="flex:1;min-width:0">${ava({ ...person(k), _key:k }, 56)}<div style="font-weight:800;margin-top:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(pName(k))}</div></div>`;
  const verdict = !vs.length ? '' : rv.V > rv.D ? `😎 <b>${esc(pName(a))}</b> manda en este duelo` : rv.V < rv.D ? `😈 <b>${esc(pName(o))}</b> es su bestia negra` : '⚖️ Duelo igualadísimo';
  return `<div class="card center" style="display:flex;align-items:center;gap:8px">${face(a)}
      <div><div style="font-family:var(--fd);font-size:42px;line-height:1;white-space:nowrap"><span class="ok">${rv.V}</span><span class="mu" style="font-size:24px"> · ${rv.E} · </span><span style="color:var(--bad)">${rv.D}</span></div><div class="tiny mu">${vs.length ? plural(vs.length, 'duelo') : 'sin duelos'}</div></div>${face(o)}</div>
    ${verdict ? `<div class="alert info">${verdict}</div>` : ''}
    <div class="card" style="padding:4px 14px">
      ${vs.length ? `<div class="trow" style="padding:9px 0"><span style="width:26px;font-size:18px">⚽</span><span class="nm">Goles en sus duelos<div class="tiny mu" style="font-weight:500">${esc(pName(a))} ${gl(vs, a)} · ${esc(pName(o))} ${gl(vs, o)}</div></span></div>` : ''}
      <div class="trow" style="padding:9px 0"><span style="width:26px;font-size:18px">🤝</span><span class="nm">Juntos en el mismo equipo<div class="tiny mu" style="font-weight:500">${same.length ? `${plural(same.length, 'partido')} · ${rs.V}V ${rs.E}E ${rs.D}D · ganan el ${pct(rs.V, same.length)}%` : 'Nunca han jugado juntos'}</div></span></div></div>`;
}

