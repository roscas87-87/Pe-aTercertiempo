// ── Normas de la peña (texto que edita el admin; {dia}, {hora}, {cuota} se rellenan solos)
const NORMAS_DEFAULT = `## 🏛️ La directiva
- La directiva tiene pleno dominio para actuar.
- Ante la falta de actividad de cualquier miembro se podrá rescindir su contrato.

## 💰 Cuota
- La cuota es de 140 €, dividida en dos pagos: septiembre y enero.

## 📋 La lista
- La lista se pone el lunes en el grupo. Fecha máxima para apuntarse: el miércoles por la mañana.
- Es obligatorio apuntarse en la lista, ya sea en altas o en bajas. Si no: multa de 5 € y no se puede asistir la semana siguiente.
- Quitarse de la lista el jueves: multa de 5 €.
- No asistir estando apuntado: multa de 20 € y dos semanas de sanción.

## ⏰ Puntualidad
- A las 20:55 h hay que estar cambiado y en el campo.
- Llegar tarde: multa de 5 €. Se abona antes de poner la siguiente lista; si no se abona, no podrá apuntarse.

## 👕 Equipación
- No traer las camisetas de la peña: multa de 3 €.`;
function normasHtml(txt){
  const c = cfg(), fill = t => t.replace(/\{dia\}/g, DAYS[c.day]).replace(/\{hora\}/g, c.time).replace(/\{cuota\}/g, String(c.cuota).replace('.', ','))
    .replace(/\{equipoA\}/g, c.teamA.name).replace(/\{equipoB\}/g, c.teamB.name);
  let h = '', list = false;
  const close = () => { if (list){ h += '</ul>'; list = false; } };
  fill(txt).split('\n').forEach(raw => { const l = raw.trim();
    if (!l){ close(); return; }
    if (l.startsWith('## ')){ close(); h += `</div><div class="card"><h3 style="font-family:var(--fd);font-size:24px;letter-spacing:.6px;font-weight:400;margin-bottom:8px">${esc(l.slice(3))}</h3>`; return; }
    if (l.startsWith('- ')){ if (!list){ h += '<ul style="padding-left:18px;margin:0">'; list = true; } h += `<li style="margin:6px 0;line-height:1.55;font-size:14px;color:#e6d9dc">${esc(l.slice(2))}</li>`; return; }
    close(); h += `<p style="margin:6px 0;line-height:1.55;font-size:14px;color:#e6d9dc">${esc(l)}</p>`; });
  close();
  return ('<div>' + h + '</div>').replace(/^<div><\/div>/, '');
}
PAGES.normas = () => {
  const txt = S.config.normas || NORMAS_DEFAULT;
  return `<div class="h1">Normas de la peña</div>
    <p class="mu small" style="margin:-6px 0 14px">${esc(cfg().name)} · actualizadas ${S.config.normasFecha ? fDate(S.config.normasFecha) : 'hoy'}</p>
    ${normasHtml(txt)}
    <button class="btn wa full" style="margin-top:4px" data-act="shareNormas">📲 Mandar las normas al grupo</button>
    ${IS_ADMIN ? `<button class="btn ghost full" style="margin-top:8px" data-act="editNormas">✏️ Editar normas</button>` : ''}`;
};
ACT.shareNormas = () => { const c = cfg(); wa(`📜 *Normas de la ${c.name}*\n\nLas tenéis aquí, ¡léelas! 👇\n${location.origin}/#/normas`); };
ACT.editNormas = needAdmin(() => {
  const b = openSheet('✏️ Editar normas', `<p class="mu small" style="margin-bottom:10px">Cada título empieza por <b>##</b> y cada norma por <b>-</b>. Puedes usar {dia}, {hora}, {cuota}, {equipoA} y {equipoB} y se rellenan solos con los ajustes.</p>
    <textarea class="inp" id="nm-t" style="min-height:50vh;font-size:14px;font-family:ui-monospace,Menlo,monospace">${esc(S.config.normas || NORMAS_DEFAULT)}</textarea>
    <div class="row2" style="margin-top:10px"><button class="btn ghost" id="nm-reset">↺ Las originales</button><button class="btn primary" id="nm-save">💾 Guardar</button></div>`);
  $('#nm-reset', b).onclick = () => { $('#nm-t', b).value = NORMAS_DEFAULT; toast('Puestas las normas originales. Pulsa Guardar para confirmar'); };
  $('#nm-save', b).onclick = async () => { await update(ref(db, 'config'), { normas: $('#nm-t', b).value.trim() || null, normasFecha: today() }); closeSheet(); toast('✅ Normas guardadas'); };
});

