
// ════════════════════════════════════════════════════════════════
//  AVISO DE ERRORES
//  Si a alguien le falla algo en su móvil, se apunta en /errors (solo lo puede leer el admin,
//  en Ajustes → Errores de la web). Máximo 5 avisos por visita y sin repetir el mismo.
// ════════════════════════════════════════════════════════════════
const VERSION = 'v38';
const ERR = { sent: 0, seen: new Set() };
function reportError(kind, msg, stack){
  try {
    msg = String(msg || '').slice(0, 300); stack = String(stack || '');
    if (!msg || ERR.sent >= 5) return;
    if (/^Script error\.?$/i.test(msg.trim())) return; // error de otro dominio/extensión: el navegador oculta los detalles
    if (/ResizeObserver|extension:\/\/|permission[_ ]denied|Failed to fetch|NetworkError|Load failed/i.test(msg + ' ' + stack)) return; // ruido de red/extensiones
    const sig = kind + '|' + msg.slice(0, 120); if (ERR.seen.has(sig)) return; ERR.seen.add(sig); ERR.sent++;
    push(ref(db, 'errors'), { m: msg, s: stack.slice(0, 900), k: String(kind), p: (location.hash || '#/').slice(0, 60), v: VERSION,
      ua: navigator.userAgent.slice(0, 160), t: Date.now(), a: !!IS_ADMIN }).catch(() => {});
  } catch {}
}
window.addEventListener('error', e => reportError('error', e.message, e.error?.stack || `${e.filename}:${e.lineno}:${e.colno}`));
window.addEventListener('unhandledrejection', e => { const r = e.reason; reportError('promesa', r?.message || r, r?.stack); });
