// ── 2. LOGROS ───────────────────────────────────────────────────
const ACH = [
  ['gol1','⚽','Primer gol','Marcar un gol'], ['doblete','✌️','Doblete','2 goles en un partido'], ['hat','🎩','Hat-trick','3 goles en un partido'],
  ['poker','🃏','Póker','4 goles en un partido'], ['gol10','🔟','10 goles','10 goles en total'], ['gol25','👟','25 goles','25 goles en total'],
  ['gol50','🥇','50 goles','50 goles en total'], ['asis10','🅰️','Asistente','10 asistencias'], ['mvp1','⭐','Primer MVP','Ser MVP de un partido'],
  ['mvp5','🌟','Estrella','5 veces MVP'], ['pj10','🏃','Habitual','10 partidos'], ['pj50','🏅','Veterano','50 partidos'], ['pj100','💯','Centenario','100 partidos'],
  ['racha3','🔥','En racha','3 victorias seguidas'], ['racha5','🚀','Imparable','5 victorias seguidas'], ['invicto','🛡️','Invicto','8 partidos seguidos sin perder'],
  ['fijo','📅','El Fijo','10 jornadas seguidas sin faltar'], ['muro','🧱','El Muro','Portero: 3 porterías a cero'], ['paliza','💥','Paliza','Ganar por 5 goles o más'],
  ['cap5','🎖️','Capitán','Capitán 5 veces'], ['limpio','😇','Caballero','20 partidos seguidos sin tarjeta'], ['campeon','🏆','Campeón','Ganar una temporada'],
].map(([id, i, n, d]) => ({ id, i, n, d }));
// Logros de k contando los partidos hasta la posición "end" (incluida) de la lista de todos los partidos
function achOf(k, end){
  const ms = allMatches(); if (end == null) end = ms.length - 1;
  const mk = 'ach|' + k + '|' + end; if (memo.has(mk)) return memo.get(mk);
  const car = career(k), all = blank(); ms.forEach(m => addMatch(all, m, k));
  const t = blank(); for (const f of Object.keys(t)) if (f !== 'form') t[f] = Math.max(0, car[f] - all[f]); // lo metido a mano al empezar temporada
  let maxG = 0, w = 0, bw = 0, u = 0, bu = 0, att = 0, ba = 0, big = 0, nc = 0, bnc = 0;
  ms.slice(0, end + 1).forEach(m => { const sd = sideOf(m, k); if (!sd){ att = 0; return; }
    addMatch(t, m, k); ba = Math.max(ba, ++att); maxG = Math.max(maxG, +(m.goalScorers?.[k] || 0));
    const r = sideRes(m, sd); w = r === 'V' ? w + 1 : 0; u = r !== 'D' ? u + 1 : 0; bw = Math.max(bw, w); bu = Math.max(bu, u);
    if (r === 'V') big = Math.max(big, Math.abs((+m.scoreA || 0) - (+m.scoreB || 0)));
    nc = (+(m.yellowCards?.[k] || 0) + +(m.redCards?.[k] || 0)) ? 0 : nc + 1; bnc = Math.max(bnc, nc); });
  const ok = { gol1: t.goals >= 1, doblete: maxG >= 2, hat: maxG >= 3, poker: maxG >= 4, gol10: t.goals >= 10, gol25: t.goals >= 25, gol50: t.goals >= 50,
    asis10: t.assists >= 10, mvp1: t.mvp >= 1, mvp5: t.mvp >= 5, pj10: t.played >= 10, pj50: t.played >= 50, pj100: t.played >= 100,
    racha3: bw >= 3, racha5: bw >= 5, invicto: bu >= 8, fijo: ba >= 10, muro: person(k).pos === 'Portero' && t.clean >= 3, paliza: big >= 5,
    cap5: t.captained >= 5, limpio: bnc >= 20, campeon: seasonsArr().some(s => s.endDate && s.table?.[0]?.key === k) };
  const res = new Set(ACH.filter(a => ok[a.id]).map(a => a.id)); memo.set(mk, res); return res;
}
function newAch(m){ // logros que se estrenan en este partido
  const i = allMatches().findIndex(x => x._key === m._key); if (i < 0) return [];
  const out = []; [...(m.teamA?.players || []), ...(m.teamB?.players || [])].forEach(k => { const now = achOf(k, i), before = achOf(k, i - 1);
    ACH.forEach(a => { if (a.id !== 'campeon' && now.has(a.id) && !before.has(a.id)) out.push({ k, a }); }); });
  return out;
}

