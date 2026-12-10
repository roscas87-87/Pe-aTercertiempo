// ── Pronóstico: probabilidad de que gane el equipo A según la fuerza (nivel + resultados) de cada uno
function winProb(aKeys, bKeys){
  if (!aKeys?.length || !bKeys?.length) return null;
  const sa = aKeys.reduce((t,k) => t + rating(k), 0), sb = bKeys.reduce((t,k) => t + rating(k), 0);
  const d = (sa - sb) / Math.max(1, (aKeys.length + bKeys.length) / 2);        // diferencia por jugador (escala puntos/partido)
  return Math.max(.15, Math.min(.85, 1 / (1 + Math.exp(-d * 6))));
}
function predBar(aKeys, bKeys, TA, TB, fixed){
  const pa = fixed ?? winProb(aKeys, bKeys); if (pa == null) return '';
  const a = Math.round(pa * 100), b = 100 - a, fav = Math.abs(a - 50) < 4 ? null : a > b ? TA : TB;
  return `<div class="pred"><div class="pred-h"><span>🔮 Pronóstico</span><b>${fav ? `Favorito: <span style="color:${esc(fav.color)}">${esc(fav.name)}</span>` : 'Partido igualado'}</b></div>
    <div class="balance" style="margin:6px 0 0"><span style="color:${esc(TA.color)}">${a}%</span><div class="bar"><div style="width:${a}%;background:${esc(TA.color)}"></div><div style="flex:1;background:${esc(TB.color)}"></div></div><span style="color:${esc(TB.color)}">${b}%</span></div></div>`;
}
function predVerdict(m){
  const pa = m.pred, fav = Math.abs(pa - .5) < .03 ? null : pa > .5 ? 'A' : 'B', A = teamInfo(m,'A'), B = teamInfo(m,'B');
  if (m.winner === 'draw') return { ok:false, txt:'⚖️ Empate: nadie se mojó tanto' };
  if (!fav) return { ok:false, txt:'Estaba igualado y cayó del lado del ' + esc((m.winner === 'A' ? A : B).name) };
  return fav === m.winner ? { ok:true, txt:'✅ Acertó: ganó el favorito' } : { ok:false, txt:'😱 ¡Sorpresa! Ganó el que no era favorito' };
}


