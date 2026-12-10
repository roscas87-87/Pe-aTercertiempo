// ── Imagen de la alineación (convocatoria) para el grupo
async function lineupCanvas(m){
  const A = teamInfo(m,'A'), B = teamInfo(m,'B'), W = 1080, H = 1350, { cv, x } = await baseCanvas(W, H), c = cfg();
  await headAt(x, W, `${fDay(m.date)} · ${m.time || c.time} h`);
  x.fillStyle = '#fff'; x.font = `84px ${CFD}`; x.fillText('CONVOCATORIA', W / 2, 248);
  // leyenda de equipos
  x.font = `800 26px ${CFB}`; const la = `${A.name.toUpperCase()} · ${A.players.length}`, lb = `${B.name.toUpperCase()} · ${B.players.length}`;
  const wa_ = x.measureText(la).width + 44, wb = x.measureText(lb).width + 44, gap = 20, lx = (W - wa_ - wb - gap) / 2;
  rrect(x, lx, 268, wa_, 40, 20, A.color); rrect(x, lx + wa_ + gap, 268, wb, 40, 20, B.color);
  x.fillStyle = '#111'; x.fillText(la, lx + wa_ / 2, 297); x.fillText(lb, lx + wa_ + gap + wb / 2, 297);
  { const pa = m.pred ?? winProb(A.players, B.players); if (pa != null){ const p1 = Math.round(pa * 100); x.font = `700 22px ${CFB}`; x.fillStyle = '#f5c22b'; x.textAlign = 'right'; x.fillText(`🔮 ${p1}% – ${100 - p1}%`, W - 60, 297); x.textAlign = 'center'; } }
  const PX = 50, PY = 324, PW = W - 100, PH = (m.bajas?.length ? 930 : 966) - (hasSponsors() ? 74 : 0);
  const g = x.createLinearGradient(0, PY, 0, PY + PH); g.addColorStop(0, '#14532d'); g.addColorStop(1, '#0f3d22'); rrect(x, PX, PY, PW, PH, 30, g);
  x.save(); x.clip(); x.fillStyle = 'rgba(255,255,255,.035)'; for (let i = 0; i < 10; i += 2) x.fillRect(PX, PY + i * PH / 10, PW, PH / 10); x.restore();
  x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 4; x.strokeRect(PX + 24, PY + 24, PW - 48, PH - 48);
  x.beginPath(); x.moveTo(PX + 24, PY + PH / 2); x.lineTo(PX + PW - 24, PY + PH / 2); x.stroke(); x.beginPath(); x.arc(W / 2, PY + PH / 2, 70, 0, Math.PI * 2); x.stroke();
  x.strokeRect(W / 2 - 160, PY + 24, 320, 90); x.strokeRect(W / 2 - 160, PY + PH - 114, 320, 90);
  const rowsOf = keys => POS.map(p => keys.filter(k => (S.players[k]?.pos || 'Centrocampista') === p)).filter(l => l.length);
  const span = PH / 2 - 150;
  const half = async (T, top) => { const rows = rowsOf(T.players), n = rows.length;
    for (let ri = 0; ri < n; ri++){ const t = n > 1 ? ri / (n - 1) : .5, y = top ? PY + 66 + t * span : PY + PH - 84 - t * span, r = rows[ri];
      for (let ci = 0; ci < r.length; ci++){ const k = r[ci], cx = PX + PW / (r.length + 1) * (ci + 1);
        await faceAt(x, k, cx, y - 8, 36, T.color);
        x.font = `800 23px ${CFB}`; x.textAlign = 'center'; const nm = pName(k) + (T.captain === k ? ' (C)' : ''), w = Math.min(200, x.measureText(nm).width + 24);
        rrect(x, cx - w / 2, y + 30, w, 34, 17, 'rgba(0,0,0,.65)'); x.fillStyle = '#fff'; x.fillText(nm, cx, y + 55, 184); } } };
  await half(A, true); await half(B, false);
  if (m.bajas?.length){ x.fillStyle = '#ff8a8f'; x.font = `700 26px ${CFB}`; x.textAlign = 'center'; x.fillText('❌ Bajas: ' + m.bajas.join(', '), W / 2, PY + PH + 38, W - 90); }
  await footAt(x, W, H); return cv;
}
ACT.lineupImg = async () => { const m = S.activeMatch; if (!m) return; toast('🖼️ Preparando la imagen…', 1500);
  await showCanvas(await lineupCanvas(m), '📋 Alineación', `alineacion-${m.date || today()}.png`); };
ACT.bLineupImg = async () => { const b = UI.builder; if (!b.A.length || !b.B.length) return; toast('🖼️ Preparando la imagen…', 1500);
  await showCanvas(await lineupCanvas({ ...draftMatch(), time: b.time, bajas: b.bajas }), '📋 Alineación', `alineacion-${b.date || today()}.png`); };


