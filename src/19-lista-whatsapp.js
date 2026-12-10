// ════════════════════════════════════════════════════════════════
//  v19 · EXTRAS DE PEÑA: lista de WhatsApp, logros, crónica, cara a cara,
//  equipo del mes, salón de la fama, gala de premios, resumen del año y fotos
// ════════════════════════════════════════════════════════════════
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const CFD = '"Bebas Neue", Impact, "Arial Narrow", sans-serif', CFB = 'Inter, system-ui, sans-serif';
const listY = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
const MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const monthName = ym => MONTHS[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);

// ── 1. LISTA DE WHATSAPP → CONVOCATORIA ─────────────────────────
// Entiende listas tipo:  "🧤 1. Juanjo / 2. Antonio / … / ❌ BAJAS / Alberto…"
function parseWaList(txt){
  const out = { date:null, time:null, list:[], bajas:[], reservas:[] };
  const dm = txt.match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
  if (dm){ let y = +dm[3]; if (y < 100) y += 2000; const mo = +dm[2], d = +dm[1];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) out.date = `${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`; }
  const tm = txt.match(/\b(\d{1,2})[.:](\d{2})\s*h/i); if (tm && +tm[1] < 24) out.time = `${tm[1].padStart(2,'0')}:${tm[2]}`;
  let sec = 'list';
  for (const raw of txt.split(/\r?\n/)){
    const plain = raw.replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍⃣*_~]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!plain) continue;
    const head = norm(plain);
    if (/^(bajas?|no (vienen|pueden|van|juegan)|ausentes|no)$/.test(head)){ sec = 'bajas'; continue; }
    if (/^(reservas?|suplentes?|lista de espera|en espera|banquillo)$/.test(head)){ sec = 'reservas'; continue; }
    const gk = /🧤|\(\s*p(or)?\s*\)|\bportero\b/i.test(raw);
    const m = plain.match(/^(\d{1,2})\s*[.)\-:]?\s*(\p{L}.*)$/u);
    if (!m && sec === 'list') continue;
    let name = m ? m[2] : plain;
    if (!/^\p{L}/u.test(name)) continue;
    name = name.replace(/\([^)]*\)/g, ' ').replace(/\bportero\b/ig, ' ').replace(/[^\p{L}\p{M}\d .'\-]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!name || name.length > 30 || /\d{1,2}[\/.:]\d{2}/.test(name)) continue;
    out[sec].push({ name, gk });
  }
  return out;
}
// Busca al jugador por nombre, por apodo guardado o por el principio del nombre ("Alex G" → "Alex García")
function matchName(n){
  const q = norm(n); if (!q) return null;
  const all = everyone(), one = l => l.length === 1 ? l[0]._key : null, qt = q.split(' ');
  return one(all.filter(p => norm(p.name) === q))
    ?? one(all.filter(p => String(p.alias || '').split(',').map(norm).includes(q)))
    ?? one(all.filter(p => { const nt = norm(p.name).split(' '); return qt.length <= nt.length && qt.every((t, i) => nt[i].startsWith(t)); }))
    ?? (qt.length === 1 ? one(all.filter(p => norm(p.name).split(' ').includes(q))) : null);
}
ACT.waImport = needAdmin(() => {
  if (S.activeMatch && !S.activeMatch.scheduled){ toast('⚠️ Hay un partido en juego'); return; }
  const b = openSheet('📋 Pegar lista de WhatsApp', `
    <p class="mu small" style="margin-bottom:10px">En WhatsApp mantén pulsado el mensaje de la lista → <b>Copiar</b>, y pégalo aquí. Reconozco a los apuntados, los porteros 🧤, las bajas, el día y la hora.</p>
    <textarea class="inp" id="wa-txt" rows="9" style="resize:vertical;font-size:14px;line-height:1.4" placeholder="🧤 1. Juanjo&#10;2. Antonio&#10;3. Alex G&#10;…&#10;&#10;❌ BAJAS&#10;Alberto"></textarea>
    <div class="row2" style="margin-top:10px"><button class="btn ghost" id="wa-paste">📋 Pegar</button><button class="btn primary" id="wa-read">🔍 Leer lista</button></div>`);
  $('#wa-paste', b).onclick = async () => { try { $('#wa-txt', b).value = await navigator.clipboard.readText(); } catch { toast('Mantén pulsado el cuadro y elige Pegar'); $('#wa-txt', b).focus(); } };
  $('#wa-read', b).onclick = () => { const r = parseWaList($('#wa-txt', b).value);
    if (!r.list.length){ toast('⚠️ No encuentro nombres numerados (1. Juan, 2. Pepe…)', 3500); return; }
    closeSheet(); waReview(r); };
});
function waReview(r){
  const items = r.list.map(it => ({ ...it, key: matchName(it.name) })), seen = new Set();
  items.forEach(it => { if (it.key && seen.has(it.key)) it.key = null; else if (it.key) seen.add(it.key); });
  const known = items.filter(i => i.key).length, opts = everyone();
  const sel = it => `<select class="inp wa-sel"><option value="__guest" ${!it.key ? 'selected' : ''}>➕ Nuevo invitado</option><option value="__member">➕ Nuevo de la peña</option><option value="__skip">🚫 No cuenta</option>
    <optgroup label="Ya están en la app">${opts.map(p => `<option value="${esc(p._key)}" ${it.key === p._key ? 'selected' : ''}>${esc(p.name)}${p.rol === 'invitado' ? ' (inv.)' : ''}</option>`).join('')}</optgroup></select>`;
  const b = openSheet('✅ Revisa la lista', `
    <div class="card goldish" style="display:flex;justify-content:space-around;text-align:center;padding:12px">
      <div><b style="font-family:var(--fd);font-size:30px">${items.length}</b><div class="tiny mu">APUNTADOS</div></div>
      <div><b style="font-family:var(--fd);font-size:30px" class="ok">${known}</b><div class="tiny mu">RECONOCIDOS</div></div>
      <div><b style="font-family:var(--fd);font-size:30px" class="gold">${items.length - known}</b><div class="tiny mu">NUEVOS</div></div></div>
    ${r.date ? `<div class="small mu" style="margin:-2px 0 10px">📅 <b class="cap" style="color:var(--tx)">${fDay(r.date)}</b>${r.time ? ' · ' + esc(r.time) + ' h' : ''}</div>` : ''}
    ${items.length - known ? `<p class="tiny mu" style="margin-bottom:10px">Los que no reconozco entran como <b>invitados</b>. Si alguno es de la peña con otro nombre, elígelo en su lista: me lo apunto y la próxima vez lo reconozco solo.</p>` : ''}
    <p class="tiny mu" style="margin-bottom:8px">Toca 🧤 para marcar o quitar porteros: se ponen uno en cada equipo.</p>
    ${items.map((it, i) => `<div class="wa-row ${it.key ? '' : 'new'}" data-i="${i}"><button class="wa-gk ${it.gk ? 'on' : ''}" type="button">🧤</button>
      <div style="flex:1;min-width:0"><div class="wa-n">${i + 1}. ${esc(it.name)} ${it.key ? '<span class="ok tiny">✓</span>' : '<span class="gold tiny">nuevo</span>'}</div>
        ${it.key && sanctionOf(it.key) ? `<div class="tiny" style="color:var(--bad);font-weight:700;margin-bottom:4px">⛔ Sancionado hasta el ${esc(fDate(sanctionOf(it.key), { day:'numeric', month:'short' }))}</div>` : ''}
        ${it.key && debtOf(it.key) ? `<div class="tiny gold" style="font-weight:700;margin-bottom:4px">⚠️ Debe ${debtOf(it.key).toLocaleString('es-ES')} € de multas</div>` : ''}${sel(it)}</div></div>`).join('')}
    ${r.reservas.length ? `<div class="alert info" style="margin-top:10px">⏳ <span><b>Reservas</b> (no entran): ${r.reservas.map(x => esc(x.name)).join(', ')}</span></div>` : ''}
    ${r.bajas.length ? `<div class="alert red" style="margin-top:10px">❌ <span><b>Bajas:</b> ${r.bajas.map(x => esc(x.name)).join(', ')}<br><span class="tiny">Saldrán en la convocatoria de la web.</span></span></div>` : ''}
    <div class="sheet-foot"><button class="btn primary full" id="wa-go">⚽ Hacer equipos</button></div>`);
  b.addEventListener('click', e => { const g = e.target.closest('.wa-gk'); if (g) g.classList.toggle('on'); });
  b.addEventListener('change', e => { const s = e.target.closest('.wa-sel'); if (s) s.closest('.wa-row').classList.toggle('new', s.value.startsWith('__')); });
  $('#wa-go', b).onclick = async () => {
    const upd = {}, keys = [], gks = new Set(), act = activeSeason(); let nNew = 0;
    $$('.wa-row', b).forEach(row => {
      const it = items[+row.dataset.i], v = $('select', row).value, gk = $('.wa-gk', row).classList.contains('on'); let k = v;
      if (v === '__skip') return;
      if (v === '__guest' || v === '__member'){ k = newKey('players'); nNew++;
        upd['players/' + k] = { name: it.name, pos: gk ? 'Portero' : 'Centrocampista', pay:'pendiente', createdAt: Date.now(), ...(v === '__guest' ? { rol:'invitado' } : {}) };
        if (v === '__member' && act?.roster) upd[`seasons/${act._key}/roster/${k}`] = true; }
      else if (matchName(it.name) !== k){ // nombre distinto en WhatsApp: se guarda como apodo
        const al = String(S.players[k]?.alias || '').split(',').map(x => x.trim()).filter(Boolean);
        if (!al.some(a => norm(a) === norm(it.name))){ al.push(it.name); upd[`players/${k}/alias`] = al.join(', '); } }
      if (keys.includes(k)) return; keys.push(k); if (gk) gks.add(k);
    });
    if (keys.length < 2){ toast('⚠️ Hacen falta al menos 2 jugadores'); return; }
    $('#wa-go', b).disabled = true;
    try { if (Object.keys(upd).length) await dbUpdate(upd); } catch (e){ toast('⚠️ ' + e.message, 4000); $('#wa-go', b).disabled = false; return; }
    const B = UI.builder; B.sel = new Set(keys); B.gk = gks; if (r.date) B.date = r.date; if (r.time) B.time = r.time;
    B.bajas = r.bajas.map(x => { const k = matchName(x.name); return k ? pName(k) : x.name; });
    if (S.activeMatch?.scheduled) B.editing = true;
    [B.A, B.B] = makeTeams(keys, B.method); B.capA = pickCap(B.A); B.capB = pickCap(B.B); B.built = true;
    closeAllSheets(); UI.partidosTab = 'nuevo'; if (location.hash !== '#/partidos') location.hash = '#/partidos'; render(true);
    toast(`✅ ${keys.length} convocados${nNew ? ` · ${nNew} nuevo${nNew > 1 ? 's' : ''}` : ''}`, 3000);
  };
}

