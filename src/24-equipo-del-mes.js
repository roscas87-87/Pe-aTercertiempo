// ── 7. EQUIPO DEL MES ───────────────────────────────────────────
function teamOfMonth(ym){
  const ms = allMatches().filter(m => (m.date || '').startsWith(ym)); if (!ms.length) return null;
  const sc = {};
  ms.forEach(m => ['A', 'B'].forEach(sd => ((sd === 'A' ? m.teamA?.players : m.teamB?.players) || []).forEach(k => {
    const r = sideRes(m, sd), o = sc[k] ||= { k, n:0, s:0, g:0, a:0, mvp:0, v:0 }, against = +(sd === 'A' ? m.scoreB : m.scoreA) || 0, g = +(m.goalScorers?.[k] || 0), a = +(m.assists?.[k] || 0);
    o.n++; o.g += g; o.a += a; if (m.mvp === k) o.mvp++; if (r === 'V') o.v++;
    o.s += (r === 'V' ? 3 : r === 'E' ? 1 : 0) + g * .8 + a * .5 + (m.mvp === k ? 2 : 0) + (person(k).pos === 'Portero' ? Math.max(0, 2 - against * .4) : 0); })));
  const minN = Math.max(1, Math.ceil(ms.length / 2));
  const list = Object.values(sc).filter(o => o.n >= minN && S.players[o.k]).map(o => ({ ...o, score: o.s / o.n * (.75 + .25 * o.n / ms.length) })).sort((a, b) => b.score - a.score);
  const gk = list.find(o => person(o.k).pos === 'Portero') || null, order = { Defensa:0, Centrocampista:1, Delantero:2 };
  const field = list.filter(o => o !== gk).slice(0, gk ? 6 : 7).sort((a, b) => (order[person(a.k).pos] ?? 1) - (order[person(b.k).pos] ?? 1));
  return { ms, gk, field, best: list[0] };
}
function tomHtml(){
  const months = [...new Set(allMatches().map(m => (m.date || '').slice(0, 7)).filter(Boolean))].sort().reverse();
  if (!months.length) return '';
  if (!months.includes(UI.tom)) UI.tom = months[0];
  const t = teamOfMonth(UI.tom); if (!t) return '';
  const row = (o, tag) => `<div class="rk" data-act="profile" data-arg="${esc(o.k)}"><span class="p" style="font-size:12px;width:34px;color:var(--gold)">${tag}</span>${ava({ ...person(o.k), _key:o.k }, 34)}
    <div style="flex:1;min-width:0"><b>${esc(pName(o.k))}</b>${o === t.best ? ' <span class="bdg warn" style="padding:1px 6px;font-size:9px">MEJOR DEL MES</span>' : ''}<div class="tiny mu">${plural(o.n, 'partido')} · ${o.v}V · ${o.g} goles${o.mvp ? ` · ${o.mvp}⭐` : ''}</div></div></div>`;
  return `<div class="h2">🌟 Equipo del mes <select class="sel" style="margin-left:auto" data-change="tom">${months.map(x => `<option value="${x}" ${x === UI.tom ? 'selected' : ''}>${monthName(x)}</option>`).join('')}</select></div>
    <p class="tiny mu" style="margin:-4px 0 8px">Los 7 mejores de ${plural(t.ms.length, 'partido')} del mes: puntos, goles, asistencias, MVP y porterías a cero.</p>
    ${t.gk ? row(t.gk, 'POR') : ''}${t.field.map(o => row(o, POS_AB[person(o.k).pos] || 'MED')).join('')}
    <button class="btn gold full sm" style="margin-top:4px" data-act="tomImg">🖼️ Imagen del equipo del mes</button>`;
}
async function tomCanvas(ym){
  const t = teamOfMonth(ym), W = 1080, H = 1350, { cv, x } = await baseCanvas(W, H);
  await headAt(x, W, plural(t.ms.length, 'partido') + ' jugados');
  x.fillStyle = '#fff'; x.font = `104px ${CFD}`; x.fillText('EQUIPO DEL MES', W / 2, 282); x.fillStyle = '#f5c22b'; x.font = `56px ${CFD}`; x.fillText(monthName(ym).toUpperCase(), W / 2, 340);
  const PX = 70, PY = 380, PW = W - 140, PH = hasSponsors() ? 810 : 880;
  const g = x.createLinearGradient(0, PY, 0, PY + PH); g.addColorStop(0, '#14321c'); g.addColorStop(1, '#0d2414'); rrect(x, PX, PY, PW, PH, 36, g);
  x.save(); x.clip(); x.fillStyle = 'rgba(255,255,255,.035)'; for (let i = 0; i < 8; i += 2) x.fillRect(PX, PY + i * PH / 8, PW, PH / 8); x.restore();
  x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 4; x.strokeRect(PX + 30, PY + 30, PW - 60, PH - 60);
  x.beginPath(); x.moveTo(PX + 30, PY + PH / 2); x.lineTo(PX + PW - 30, PY + PH / 2); x.stroke(); x.beginPath(); x.arc(W / 2, PY + PH / 2, 90, 0, Math.PI * 2); x.stroke();
  x.strokeRect(W / 2 - 170, PY + PH - 30 - 130, 340, 130); x.strokeRect(W / 2 - 170, PY + 30, 340, 130);
  const f = t.field, rows = f.length >= 7 ? [3, 3, 1] : f.length === 6 ? [2, 3, 1] : [f.length];
  const ys = (rows.length === 1 ? [PY + PH * .45] : [PY + PH * .67, PY + PH * .405, PY + PH * .15]).slice(0, rows.length); let idx = 0; const spots = [];
  rows.forEach((n, ri) => { for (let i = 0; i < n && idx < f.length; i++, idx++) spots.push([f[idx], PX + PW * (i + 1) / (n + 1), ys[ri]]); });
  if (t.gk) spots.push([t.gk, W / 2, PY + PH - 125]);
  for (const [o, cx, cy] of spots){ await faceAt(x, o.k, cx, cy - 18, 66, o === t.best ? '#f5c22b' : 'rgba(255,255,255,.85)');
    rrect(x, cx - 100, cy + 56, 200, 44, 22, 'rgba(0,0,0,.65)'); x.fillStyle = '#fff'; x.font = `800 25px ${CFB}`; x.textAlign = 'center'; x.fillText(pName(o.k), cx, cy + 87, 184); }
  await footAt(x, W, H); return cv;
}
ACT.tomImg = async () => { if (!UI.tom) return; toast('🖼️ Preparando la imagen…', 1500); await showCanvas(await tomCanvas(UI.tom), '🌟 Equipo del mes', `equipo-del-mes-${UI.tom}.png`); };

