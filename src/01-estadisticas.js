// ════════════════════════════════════════════════════════════════
//  MOTOR DE ESTADÍSTICAS
//  Todo se calcula a partir de los partidos guardados + los puntos
//  iniciales de la temporada. No hay contadores que se descuadren.
// ════════════════════════════════════════════════════════════════
const memo = new Map();
const rMemo = new Map();
const clearMemo = () => { memo.clear(); rMemo.clear(); };
const seasonsArr = () => arr(S.seasons);
function seasonObj(id){ const s = id && S.seasons[id]; return s ? {...s, _key:id} : null; }
function activeSeason(){ const s = seasonObj(S.config.activeSeason); return s && !s.endDate ? s : null; }
function matchesOf(s){
  const k = 'm|' + (s?._key || '-');
  if (!memo.has(k)) memo.set(k, arr(S.matches).filter(m => s ? m.seasonId === s._key : !m.seasonId)
    .sort((a,b) => (a.date||'').localeCompare(b.date||'') || (a.savedAt||0) - (b.savedAt||0)));
  return memo.get(k);
}
const allMatches = () => arr(S.matches).sort((a,b) => (a.date||'').localeCompare(b.date||'') || (a.savedAt||0) - (b.savedAt||0));
const sideOf = (m, k) => (m.teamA?.players||[]).includes(k) ? 'A' : (m.teamB?.players||[]).includes(k) ? 'B' : null;
function blank(){ return { pts:0, played:0, wins:0, draws:0, losses:0, goals:0, assists:0, mvp:0, yellow:0, red:0, captained:0, conceded:0, clean:0, form:[] }; }
function addMatch(st, m, k){
  const side = sideOf(m, k); if (!side) return;
  st.played++;
  if (m.winner === 'draw'){ st.draws++; st.pts += 1; st.form.push('E'); }
  else if (m.winner === side){ st.wins++; st.pts += 3; st.form.push('V'); }
  else { st.losses++; st.form.push('D'); }
  st.goals += +(m.goalScorers?.[k] || 0);
  const against = +(side === 'A' ? m.scoreB : m.scoreA) || 0; st.conceded += against; if (!against) st.clean++;  // para porteros
  st.assists += +(m.assists?.[k] || 0);
  st.yellow += +(m.yellowCards?.[k] || 0);
  st.red += +(m.redCards?.[k] || 0);
  if (m.mvp === k) st.mvp++;
  if (m.teamA?.captain === k || m.teamB?.captain === k) st.captained++;
}
// s = temporada (objeto) o null = partidos sin temporada
function stats(k, s = activeSeason()){
  const key = 's|' + k + '|' + (s?._key || '-');
  if (memo.has(key)) return memo.get(key);
  const st = blank(); const ini = s?.initial?.[k] || {};
  st.pts = +ini.pts || 0; st.played = +ini.played || 0; st.wins = +ini.wins || 0; st.draws = +ini.draws || 0;
  st.losses = Math.max(0, st.played - st.wins - st.draws); st.goals = +ini.goals || 0; st.mvp = +ini.mvp || 0;
  for (const m of matchesOf(s)) addMatch(st, m, k);
  if (!s || s._key === S.config.activeSeason) st.pts += +(S.players[k]?.bonusPoints || 0); // ajuste antiguo
  memo.set(key, st); return st;
}
function career(k){
  const tot = blank();
  for (const s of [null, ...seasonsArr()]){
    const st = stats(k, s);
    for (const f of Object.keys(tot)) if (f !== 'form') tot[f] += st[f];
  }
  return tot;
}
const rankSort = (a,b) => b.pts - a.pts || b.wins - a.wins || b.goals - a.goals || (a.name||'').localeCompare(b.name||'', 'es');
// Plantilla de la temporada: si no tiene lista (temporadas antiguas) cuentan todos
const inRoster = (s, k) => !s?.roster || !!s.roster[k];
const rosterSize = s => s?.roster ? Object.keys(s.roster).filter(k => S.players[k]).length : players().length;
function table(s = activeSeason()){
  // Los invitados también salen (con la etiqueta "inv."), pero solo si han jugado o tienen puntos
  return everyone().map(p => ({...p, ...stats(p._key, s)})).filter(r => r.played > 0 || r.pts !== 0 || (r.rol !== 'invitado' && s?.roster && s.roster[r._key])).sort(rankSort);
}
function streak(k, s = activeSeason()){ const f = stats(k, s).form; let n = 0; for (let i=f.length-1; i>=0 && f[i]==='V'; i--) n++; return n; }
function summary(s){
  const t = table(s).map(r => ({ key:r._key, name:r.name, pts:r.pts, played:r.played, wins:r.wins, draws:r.draws, losses:r.losses, goals:r.goals, assists:r.assists, mvp:r.mvp }));
  const best = f => { const r = [...t].sort((a,b) => b[f]-a[f])[0]; return r && r[f] > 0 ? r.name : null; };
  return { totalMatches: matchesOf(s).length, champion: t[0]?.name || null, topScorer: best('goals'), topMvp: best('mvp'), table: t };
}
const backupOld = () => !S.config.lastBackup || (Date.now() - dt(S.config.lastBackup).getTime()) / 864e5 > 30;
// Media del cromo (pública): solo con resultados reales, sin el nivel secreto del admin
function ovr(k){ return ovrOf(k, career(k)); }
function ovrOf(k, c){
  const n = c.played; if (!n) return 60;
  const gk = (person(k).pos || '') === 'Portero', ppg = c.pts / n;
  const perf = ppg + Math.min(.3, c.mvp / n * 1.2) + (gk
    ? Math.min(.6, Math.max(0, (3 - c.conceded / n) * .2)) + Math.min(.3, c.clean / n * .9)   // portero: encajar poco y porterías a cero
    : Math.min(.6, c.goals / n * .25) + Math.min(.25, c.assists / n * .15));
  const r = (1.5 * 3 + perf * n) / (3 + n);
  return Math.max(45, Math.min(99, Math.round(52 + r * 14)));
}
// Cuánto ha subido/bajado la media en la última jornada (solo si la jugó)
function ovrTrend(k){
  const last = allMatches().slice(-1)[0]; if (!last || !sideOf(last, k)) return 0;
  const c = {...career(k)}, x = blank(); addMatch(x, last, k); for (const f of Object.keys(x)) if (f !== 'form') c[f] -= x[f];
  return ovr(k) - ovrOf(k, c);
}
const POS_AB = { Portero:'POR', Defensa:'DEF', Centrocampista:'MED', Delantero:'DEL' };
function lastMvp(){ const m = allMatches().slice(-1)[0]; return m?.mvp || null; }
function futCard(p, big=false){
  const k = p._key, o = ovr(k), act = activeSeason(), st = stats(k, act), car = career(k), guest = p.rol === 'invitado';
  const tier = lastMvp() === k ? 'mvp' : guest ? 'guest' : o >= 80 ? '' : o >= 70 ? 'silver' : 'bronze';
  const pv = st.played ? Math.round(st.wins / st.played * 100) : (car.played ? Math.round(car.wins / car.played * 100) : 0);
  const ini = (p.name || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0,2).toUpperCase();
  const tag = tier === 'mvp' ? 'MVP DE LA JORNADA' : guest ? 'INVITADO' : '';
  return `<div class="fut ${tier} ${big ? 'big' : ''}" data-act="profile" data-arg="${esc(k)}">
    ${tag ? `<div class="fut-tag">${tag}</div>` : ''}
    <div class="fut-top"><div class="fut-ovr">${big ? cnt(o) : o}</div>${(() => { const tr = ovrTrend(k); return tr ? `<div class="fut-tr ${tr > 0 ? 'up' : 'dn'}">${tr > 0 ? '▲' : '▼'}${Math.abs(tr)}</div>` : ''; })()}<div class="fut-pos">${POS_AB[p.pos] || 'MED'}</div>${p.num ? `<div class="fut-ic" style="font-family:var(--fd);font-size:15px">#${esc(p.num)}</div>` : ''}<img class="fut-club" src="/logo-256.jpg?v=33" alt=""></div>
    <div class="fut-band"></div>
    <div class="fut-ph">${p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy">` : `<div class="ini">${esc(ini)}</div>`}</div>
    <div class="fut-name">${esc(p.name)}</div>
    <div class="fut-at">
      <div><b>${st.pts}</b>PTS</div>${p.pos === 'Portero' ? `<div><b>${car.conceded}</b>ENC</div>` : `<div><b>${car.goals}</b>GOL</div>`}
      <div><b>${car.played}</b>PJ</div>${p.pos === 'Portero' ? `<div><b>${car.clean}</b>P0</div>` : `<div><b>${car.assists}</b>ASI</div>`}
      <div><b>${pv}</b>%V</div><div><b>${car.mvp}</b>MVP</div></div>
    ${(p.lesionado || p.sancionado || streak(k, act) >= 3) ? `<div class="fut-st">${p.lesionado ? '🤕' : ''}${p.sancionado ? '🟥' : ''}${streak(k, act) >= 3 ? '🔥' : ''}</div>` : ''}
  </div>`;
}
const BADGES = [
  { i:'⚽', n:'Primer gol',  t:c => c.goals >= 1 },
  { i:'🎩', n:'10 goles',    t:c => c.goals >= 10 },
  { i:'👟', n:'25 goles',    t:c => c.goals >= 25 },
  { i:'🅰️', n:'Asistente',   t:c => c.assists >= 10 },
  { i:'⭐', n:'Estrella',    t:c => c.mvp >= 3 },
  { i:'🏅', n:'Veterano',    t:c => c.played >= 25 },
  { i:'🌟', n:'Leyenda',     t:c => c.wins >= 25 },
  { i:'🎖️', n:'Capitán',     t:c => c.captained >= 5 },
];

