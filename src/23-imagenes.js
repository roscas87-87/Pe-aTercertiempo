// ── 5. IMÁGENES (utilidades comunes) ────────────────────────────
async function baseCanvas(W, H){
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  try { await Promise.all([document.fonts.load('100px "Bebas Neue"'), document.fonts.load('700 40px Inter'), document.fonts.load('800 40px Inter')]); } catch {}
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#300b10'); g.addColorStop(.55, '#170709'); g.addColorStop(1, '#0c0809'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = .08; x.fillStyle = '#e2272f'; for (let i = 0; i < W; i += 136) x.fillRect(i, 0, 68, H); x.globalAlpha = 1; x.textAlign = 'center';
  return { cv, x };
}
const loadImg = src => new Promise(r => { if (!src) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
function glowAt(x, cx, cy, r, a = .3){ const g = x.createRadialGradient(cx, cy, 10, cx, cy, r); g.addColorStop(0, `rgba(245,194,43,${a})`); g.addColorStop(1, 'rgba(245,194,43,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
async function logoAt(x, cx, cy, r){ const img = await loadImg('/logo.jpg?v=33'); if (!img) return;
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip(); x.drawImage(img, cx - r, cy - r, r * 2, r * 2); x.restore();
  x.lineWidth = Math.max(4, r / 14); x.strokeStyle = '#f5c22b'; x.beginPath(); x.arc(cx, cy, r + 2, 0, Math.PI * 2); x.stroke(); }
async function faceAt(x, k, cx, cy, r, ring = '#f5c22b'){
  const p = person(k), img = await loadImg(p.photo);
  x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.closePath();
  if (img){ x.clip(); const s = Math.max(2 * r / img.width, 2 * r / img.height); x.drawImage(img, cx - img.width * s / 2, cy - img.height * s / 2, img.width * s, img.height * s); }
  else { x.fillStyle = '#241216'; x.fill(); x.fillStyle = AV_COLORS[hashStr(k) % AV_COLORS.length]; x.font = `${Math.round(r * .95)}px ${CFD}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText((p.name || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(), cx, cy + r * .06); x.textBaseline = 'alphabetic'; }
  x.restore(); x.lineWidth = Math.max(3, r / 12); x.strokeStyle = ring; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
}
async function footAt(x, W, H){ if (await sponsorStrip(x, W, H)) return; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.4)'; x.font = `600 24px ${CFB}`; x.fillText(location.host || '3tiemposfc.es', W / 2, H - 30); }
async function headAt(x, W, sub){ await logoAt(x, 104, 104, 56); const c = cfg();
  x.textAlign = 'left'; x.fillStyle = '#f5c22b'; x.font = `800 28px ${CFB}`; x.fillText(c.name.toUpperCase(), 186, 96, W - 230);
  x.fillStyle = '#a7959a'; x.font = `600 26px ${CFB}`; x.fillText(sub, 186, 134, W - 230); x.textAlign = 'center'; }

// ── 6. JUGADOR DE LA JORNADA (imagen del MVP en su cromo) ───────
async function mvpCanvas(m){
  const k = m.mvp, W = 1080, H = 1350, { cv, x } = await baseCanvas(W, H), p = person(k);
  const s = m.seasonId ? seasonObj(m.seasonId) : null, j = matchesOf(s).findIndex(q => q._key === m._key) + 1 + jPrev(s);
  glowAt(x, W / 2, 700, 640, .38);
  await headAt(x, W, (j ? `Jornada ${j} · ` : '') + fDay(m.date));
  x.fillStyle = '#fff'; x.font = `108px ${CFD}`; x.fillText('JUGADOR DE LA JORNADA', W / 2, 290, W - 70);
  const cw = 600, ch = 820, X0 = (W - cw) / 2, Y0 = 340, ink = '#2b1d00';
  const g = x.createLinearGradient(X0, Y0, X0 + cw, Y0 + ch); g.addColorStop(0, '#fff3b0'); g.addColorStop(.45, '#f5c22b'); g.addColorStop(1, '#a77d07');
  x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 50; x.shadowOffsetY = 18; rrect(x, X0, Y0, cw, ch, 48, g); x.shadowColor = 'transparent';
  x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.7)'; x.stroke();
  x.fillStyle = ink; x.textAlign = 'center'; x.font = `128px ${CFD}`; x.fillText(String(ovr(k)), X0 + 105, Y0 + 150);
  x.font = `44px ${CFD}`; x.fillText(POS_AB[p.pos] || 'MED', X0 + 105, Y0 + 198);
  x.font = `60px ${CFB}`; x.fillText('⭐', X0 + 105, Y0 + 280);
  await faceAt(x, k, X0 + cw / 2 + 60, Y0 + 260, 185, 'rgba(43,29,0,.5)');
  x.fillStyle = ink; x.font = `96px ${CFD}`; x.fillText(String(p.name || '').toUpperCase(), W / 2, Y0 + 565, cw - 60);
  x.fillStyle = 'rgba(43,29,0,.35)'; x.fillRect(X0 + 60, Y0 + 588, cw - 120, 3);
  const sd = sideOf(m, k), r = sd ? sideRes(m, sd) : '', mine = sd === 'B' ? `${m.scoreB}-${m.scoreA}` : `${m.scoreA}-${m.scoreB}`, gk = p.pos === 'Portero';
  const cells = [[gk ? String(+(sd === 'A' ? m.scoreB : m.scoreA) || 0) : String(+(m.goalScorers?.[k] || 0)), gk ? 'ENCAJADOS' : 'GOLES'],
    [String(+(m.assists?.[k] || 0)), 'ASIST.'], [mine, r === 'V' ? 'VICTORIA' : r === 'E' ? 'EMPATE' : 'DERROTA'], [String(career(k).mvp), 'MVP TOTAL']];
  cells.forEach(([v, l], i) => { const cx = X0 + 75 + i * (cw - 150) / 3; x.fillStyle = ink; x.font = `78px ${CFD}`; x.fillText(v, cx, Y0 + 685); x.font = `800 20px ${CFB}`; x.fillText(l, cx, Y0 + 718); });
  x.fillStyle = 'rgba(43,29,0,.6)'; x.font = `700 24px ${CFB}`; x.fillText(cfg().name.toUpperCase(), W / 2, Y0 + 785, cw - 80);
  await footAt(x, W, H); return cv;
}
ACT.mvpImg = async k => { const m = S.matches[k]; if (!m?.mvp) return; toast('🖼️ Preparando la imagen…', 1500);
  await showCanvas(await mvpCanvas({ ...m, _key:k }), '⭐ Jugador de la jornada', `mvp-${m.date || today()}.png`); };

