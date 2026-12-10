// ── Música de la portada: solo suena si alguien pulsa el botón (y se puede silenciar)
// La canción se guarda aparte (media/himno) y solo se descarga al darle a play.
const MUSIC = { on:false, loading:false, audio:null };
try { MUSIC.pref = localStorage.getItem('p3t_music'); } catch {}
async function musicStart(){
  if (MUSIC.loading) return;
  if (!MUSIC.audio || MUSIC.ts !== S.config.himno?.ts){
    MUSIC.loading = true; render(true);
    let src = null; try { src = (await get(ref(db, 'media/himno'))).val(); } catch {}
    MUSIC.loading = false;
    if (!src){ toast('⚠️ No se pudo cargar la música'); render(true); return; }
    MUSIC.audio?.pause(); MUSIC.audio = new Audio(src); MUSIC.audio.loop = true; MUSIC.audio.volume = .7; MUSIC.ts = S.config.himno?.ts;
  }
  try { await MUSIC.audio.play(); MUSIC.on = true; } catch { MUSIC.on = false; toast('Toca otra vez para poner la música'); }
  render(true);
}
function musicStop(save = true){ MUSIC.audio?.pause(); MUSIC.on = false; if (save) try { localStorage.setItem('p3t_music', 'off'); } catch {} render(true); }
ACT.music = () => { if (MUSIC.on) musicStop(); else { try { localStorage.setItem('p3t_music', 'on'); } catch {} musicStart(); } };
// Si la última vez la dejó puesta, vuelve a sonar en cuanto toque la pantalla de la portada
document.addEventListener('pointerdown', function once(e){
  if (MUSIC.pref !== 'on' || !S.config.himno || UI.page !== 'inicio' || MUSIC.on || e.target.closest('[data-act=music]')) return;
  document.removeEventListener('pointerdown', once); MUSIC.pref = null; musicStart();
});
ACT.himnoUp = needAdmin(() => {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'audio/*,.mp3';
  inp.onchange = async () => { const f = inp.files[0]; if (!f) return;
    if (f.size > 6 * 1048576){ toast('⚠️ Ocupa demasiado (máx. 6 MB). Prueba con un MP3 más corto.', 4000); return; }
    toast('⏳ Subiendo la canción…', 6000);
    const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
    try { await dbUpdate({ 'media/himno': data, 'config/himno': { name: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(), size: f.size, ts: Date.now() } });
      toast('✅ Canción subida: ya sale el botón 🔊 en la portada', 3500); } catch (e){ toast('⚠️ No se pudo subir: ' + e.message, 4000); } };
  inp.click();
});
ACT.himnoDel = needAdmin(() => confirmBox('¿Quitar la música de la portada?', 'Quitar', async () => { musicStop(false); MUSIC.audio = null; await dbUpdate({ 'media/himno': null, 'config/himno': null }); toast('Música quitada'); }));


