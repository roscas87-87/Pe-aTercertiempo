// ════════════════════════════════════════════════════════════════
//  ARRANQUE
// ════════════════════════════════════════════════════════════════
[['inicio','home'],['partidos','ball'],['clasificacion','trophy'],['jugadores','users'],['mas','grid']].forEach(([n,i]) => { const a = $(`.nav a[data-nav="${n}"] .ic`); if (a) a.innerHTML = ic(i); });
route();
setTimeout(() => { $('#splash')?.classList.add('out'); }, 9000);
setTimeout(() => { if (loaded.size < 3) $('#app').innerHTML = `<div class="alert red">⚠️ No se pudo conectar con la base de datos. Comprueba tu conexión y recarga.</div>`; }, 12000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
