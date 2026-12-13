ACT.delMatch = needAdmin(k => confirmBox('¿Borrar este partido? Se quitará de la clasificación y sus multas sin pagar.', 'Borrar', async () => {
  await dbUpdate({ ['matches/' + k]: null, ['gallery/' + k]: null, ...multasUpd(k, [], today()) }); closeAllSheets(); toast('🗑️ Partido borrado');
}));

function resultText(m){
  const c = cfg(), A = teamInfo(m,'A'), B = teamInfo(m,'B');
  const s = m.seasonId ? seasonObj(m.seasonId) : null, j = matchesOf(s).findIndex(x => x._key === m._key) + 1 + jPrev(s);
  const g = Object.entries(m.goalScorers||{}).filter(([,n]) => n>0).sort((a,b)=>b[1]-a[1]).map(([k,n]) => pName(k) + (n>1?' ×'+n:'')).join(', ');
  const t = table(s).slice(0, 5);
  return `⚽ *${c.name}*${j ? ` — Jornada ${j}` : ''}\n📅 ${fDay(m.date)}\n\n`
    + `*${A.name} ${m.scoreA ?? 0} - ${m.scoreB ?? 0} ${B.name}*\n`
    + (g ? `\n⚽ ${g}` : '') + (m.mvp ? `\n⭐ MVP: ${pName(m.mvp)}` : '')
    + (t.length ? `\n\n🏆 *Clasificación*\n` + t.map((p,i) => `${['🥇','🥈','🥉'][i] || (i+1)+'.'} ${p.name}${isGuest(p._key) ? ' (inv.)' : ''} — ${p.pts} pts`).join('\n') : '')
    + `\n\n👉 ${location.origin}`;
}
ACT.shareResult = k => wa(resultText({...S.matches[k], _key:k}));

// Tarjeta del resultado en imagen (1080×1350, formato vertical que queda bien en WhatsApp e Instagram)
function rrect(x, X, Y, w, h, r, fill, stroke){
  x.beginPath(); x.moveTo(X+r, Y); x.arcTo(X+w, Y, X+w, Y+h, r); x.arcTo(X+w, Y+h, X, Y+h, r); x.arcTo(X, Y+h, X, Y, r); x.arcTo(X, Y, X+w, Y, r); x.closePath();
  if (fill){ x.fillStyle = fill; x.fill(); } if (stroke){ x.lineWidth = 3; x.strokeStyle = stroke; x.stroke(); }
}
async function resultCanvas(m){
  const c = cfg(), A = teamInfo(m,'A'), B = teamInfo(m,'B');
  const s = m.seasonId ? seasonObj(m.seasonId) : null, j = matchesOf(s).findIndex(x => x._key === m._key) + 1 + jPrev(s);
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  try { await Promise.all([document.fonts.load('100px "Bebas Neue"'), document.fonts.load('700 40px Inter'), document.fonts.load('800 40px Inter')]); } catch {}
  const FD = '"Bebas Neue", Impact, "Arial Narrow", sans-serif', FB = 'Inter, system-ui, sans-serif';
  // fondo con las rayas del escudo
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#300b10'); g.addColorStop(.55, '#170709'); g.addColorStop(1, '#0c0809');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = .08; x.fillStyle = '#e2272f'; for (let i = 0; i < W; i += 136) x.fillRect(i, 0, 68, H); x.globalAlpha = 1;
  g = x.createRadialGradient(W/2, 200, 10, W/2, 200, 560); g.addColorStop(0, 'rgba(245,194,43,.28)'); g.addColorStop(1, 'rgba(245,194,43,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // escudo
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = '/logo.jpg?v=33'; });
  if (img){ x.save(); x.beginPath(); x.arc(W/2, 175, 112, 0, Math.PI*2); x.clip(); x.drawImage(img, W/2-112, 63, 224, 224); x.restore();
    x.lineWidth = 9; x.strokeStyle = '#f5c22b'; x.beginPath(); x.arc(W/2, 175, 114, 0, Math.PI*2); x.stroke(); }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#fff'; x.font = `78px ${FD}`; x.fillText(c.name.toUpperCase(), W/2, 368, W-120);
  x.fillStyle = '#f5c22b'; x.font = `700 30px ${FB}`; x.fillText((j ? `JORNADA ${j} · ` : '') + fDay(m.date).toUpperCase(), W/2, 416, W-120);
  // marcador
  rrect(x, 60, 452, W-120, 330, 40, 'rgba(0,0,0,.42)', 'rgba(245,194,43,.4)');
  const side = (T, cx, win) => { x.globalAlpha = (m.winner === 'draw' || win) ? 1 : .55;
    x.fillStyle = T.color; x.beginPath(); x.arc(cx, 505, 15, 0, Math.PI*2); x.fill();
    x.fillStyle = '#fff'; x.font = `800 36px ${FB}`; x.fillText(T.name.toUpperCase(), cx, 562, 360); x.globalAlpha = 1; };
  side(A, 280, m.winner === 'A'); side(B, W-280, m.winner === 'B');
  x.fillStyle = '#fff'; x.font = `210px ${FD}`; x.fillText(String(m.scoreA ?? 0), 280, 768); x.fillText(String(m.scoreB ?? 0), W-280, 768);
  x.fillStyle = 'rgba(255,255,255,.45)'; x.font = `130px ${FD}`; x.fillText('–', W/2, 725);
  // ganador
  x.fillStyle = '#f5c22b'; x.font = `64px ${FD}`;
  x.fillText(m.winner === 'draw' ? '⚖️  EMPATE' : `🏆  GANA ${(m.winner === 'A' ? A.name : B.name).toUpperCase()}`, W/2, 862, W-120);
  // goleadores por equipo
  const goalsOf = T => T.players.map(k => [k, +(m.goalScorers?.[k] || 0)]).filter(([,n]) => n > 0).sort((a,b) => b[1]-a[1]);
  const col = (T, cx) => { const l = goalsOf(T); x.font = `600 32px ${FB}`; x.fillStyle = '#e9dcdf';
    l.slice(0, 5).forEach(([k,n], i) => x.fillText(`⚽ ${pName(k)}${n > 1 ? ' ×' + n : ''}`, cx, 930 + i*46, 440));
    if (l.length > 5){ x.fillStyle = '#a7959a'; x.fillText(`+${l.length - 5} más`, cx, 930 + 5*46, 440); } };
  const anyGoals = goalsOf(A).length || goalsOf(B).length;
  if (anyGoals){ col(A, 290); col(B, W-290); }
  // MVP y podio
  const lines = Math.min(6, Math.max(goalsOf(A).length, goalsOf(B).length));
  let y = anyGoals ? 930 + lines*46 + 70 : 960;
  if (m.mvp){ rrect(x, W/2-300, y-52, 600, 74, 37, 'rgba(245,194,43,.16)', 'rgba(245,194,43,.55)');
    x.fillStyle = '#f5c22b'; x.font = `800 36px ${FB}`; x.fillText(`⭐ MVP: ${pName(m.mvp)}`, W/2, y-4, 560); y += 70; }
  const t = table(s).slice(0, 3);
  if (t.length && y < (hasSponsors() ? 1220 : 1290)){ x.fillStyle = '#e9dcdf'; x.font = `600 30px ${FB}`;
    x.fillText(t.map((p,i) => `${['🥇','🥈','🥉'][i]} ${p.name} ${p.pts}`).join('    '), W/2, y + 10, W-100); }
  await footAt(x, W, H);
  return cv;
}
async function seasonCanvas(s){
  const c = cfg(), sum = s.table?.length ? s : { ...s, ...summary(s) }, t = (sum.table || []).slice(0, 3);
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  try { await Promise.all([document.fonts.load('100px "Bebas Neue"'), document.fonts.load('800 40px Inter')]); } catch {}
  const FD = '"Bebas Neue", Impact, "Arial Narrow", sans-serif', FB = 'Inter, system-ui, sans-serif';
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#300b10'); g.addColorStop(.6, '#170709'); g.addColorStop(1, '#0c0809'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = .08; x.fillStyle = '#e2272f'; for (let i = 0; i < W; i += 136) x.fillRect(i, 0, 68, H); x.globalAlpha = 1;
  g = x.createRadialGradient(W/2, 470, 10, W/2, 470, 520); g.addColorStop(0, 'rgba(245,194,43,.35)'); g.addColorStop(1, 'rgba(245,194,43,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = '/logo.jpg?v=33'; });
  if (img){ x.save(); x.beginPath(); x.arc(W/2, 140, 84, 0, Math.PI*2); x.clip(); x.drawImage(img, W/2-84, 56, 168, 168); x.restore();
    x.lineWidth = 7; x.strokeStyle = '#f5c22b'; x.beginPath(); x.arc(W/2, 140, 86, 0, Math.PI*2); x.stroke(); }
  x.textAlign = 'center';
  x.fillStyle = '#f5c22b'; x.font = `700 30px ${FB}`; x.fillText(c.name.toUpperCase(), W/2, 272, W-120);
  x.fillStyle = '#fff'; x.font = `86px ${FD}`; x.fillText(String(s.name).toUpperCase(), W/2, 356, W-100);
  x.fillStyle = '#a7959a'; x.font = `600 28px ${FB}`; x.fillText(`${plural(sum.totalMatches || 0, 'jornada')}${s.endDate ? ' · ' + fDate(s.startDate) + ' → ' + fDate(s.endDate) : ''}`, W/2, 400, W-120);
  // campeón
  x.font = `120px ${FD}`; x.fillText('🏆', W/2, 540);
  x.fillStyle = '#f5c22b'; x.font = `800 30px ${FB}`; x.fillText('CAMPEÓN', W/2, 594);
  x.fillStyle = '#fff'; x.font = `120px ${FD}`; x.fillText(String(t[0]?.name || sum.champion || '—').toUpperCase(), W/2, 704, W-120);
  if (t[0]) { x.fillStyle = '#f5c22b'; x.font = `56px ${FD}`; x.fillText(`${t[0].pts} PUNTOS`, W/2, 762); }
  // podio 2º y 3º
  const pod = (r, cx, medal) => { if (!r) return; rrect(x, cx-210, 810, 420, 130, 26, 'rgba(0,0,0,.4)', 'rgba(255,255,255,.12)');
    x.fillStyle = '#fff'; x.font = `800 34px ${FB}`; x.fillText(`${medal} ${r.name}`, cx, 866, 380); x.fillStyle = '#a7959a'; x.font = `600 28px ${FB}`; x.fillText(`${r.pts} pts · ${r.played} PJ`, cx, 912); };
  pod(t[1], 290, '🥈'); pod(t[2], W-290, '🥉');
  // premios
  const awards = [['⚽', 'Pichichi', sum.topScorer], ['⭐', 'Más MVP', sum.topMvp]];
  const best = f => { const r = [...(sum.table || [])].sort((a,b) => (b[f]||0) - (a[f]||0))[0]; return r && r[f] > 0 ? r.name : null; };
  const asis = best('assists'); if (asis) awards.push(['🅰️', 'Asistente', asis]);
  const list = awards.filter(a => a[2]), w = (W - 120) / Math.max(1, list.length);
  list.forEach(([i, l, n], idx) => { const cx = 60 + w*idx + w/2; x.font = `64px ${FD}`; x.fillStyle = '#fff'; x.fillText(i, cx, 1060);
    x.fillStyle = '#a7959a'; x.font = `700 24px ${FB}`; x.fillText(l.toUpperCase(), cx, 1102); x.fillStyle = '#fff'; x.font = `800 34px ${FB}`; x.fillText(n, cx, 1148, w - 20); });
  x.fillStyle = 'rgba(255,255,255,.4)'; x.font = `600 24px ${FB}`; x.fillText(location.host || '3tiemposfc.es', W/2, H-30);
  return cv;
}
async function showCanvas(cv, title, fname){
  const url = cv.toDataURL('image/png'), blob = await new Promise(r => cv.toBlob(r, 'image/png')), file = new File([blob], fname, { type:'image/png' });
  const can = !!navigator.canShare?.({ files:[file] });
  const b = openSheet(title, `<img src="${url}" alt="" style="width:100%;border-radius:14px;border:1px solid var(--b2);display:block">
    <div class="stack" style="margin-top:12px">${can ? `<button class="btn wa full" id="ci-share">📲 Mandar al grupo de WhatsApp</button>
      <p class="tiny mu center" style="margin:-2px 0 2px">Se abre el menú de compartir: elige <b>WhatsApp</b> → el grupo → enviar.</p>` : ''}
      <button class="btn ghost full" id="ci-dl">⬇️ Descargar imagen</button>
      ${can ? '' : '<p class="tiny mu center">Desde el ordenador: descárgala y arrástrala al chat del grupo en WhatsApp Web.</p>'}</div>`);
  $('#ci-share', b)?.addEventListener('click', async () => { try { await navigator.share({ files:[file] }); } catch {} });
  $('#ci-dl', b).onclick = () => { const a = document.createElement('a'); a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); };
}
ACT.seasonImg = async k => { const s = seasonObj(k); if (!s) return; toast('🖼️ Preparando la imagen…', 1500);
  await showCanvas(await seasonCanvas(s), `🏆 ${esc(s.name)}`, `resumen-${String(s.name).replace(/\s+/g,'-').toLowerCase()}.png`); };
ACT.resultImg = async k => {
  const m = {...S.matches[k], _key:k}; if (!S.matches[k]) return;
  toast('🖼️ Preparando la imagen…', 1500);
  await showCanvas(await resultCanvas(m), '🖼️ Imagen del resultado', `resultado-${m.date || today()}.png`);
};

