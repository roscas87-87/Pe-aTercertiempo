// ── 11. FOTOS DE CADA JORNADA ───────────────────────────────────
// Se guardan aparte (gallery/<partido>) y solo se descargan al abrir el partido.
async function galleryLoad(k){
  const box = $('#gal-box'); if (!box) return;
  const n = +S.matches[k]?.photos || 0; if (!n && !IS_ADMIN) return;
  box.innerHTML = `<div class="h2">📸 Fotos</div>${n ? '<div class="gal"><div class="skel" style="height:90px;margin:0"></div></div>' : ''}`;
  let ph = {}; try { ph = n ? (await get(ref(db, 'gallery/' + k))).val() || {} : {}; } catch {}
  if (!document.body.contains(box)) return;
  const list = Object.entries(ph).sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0));
  box.innerHTML = `<div class="h2">📸 Fotos <span class="mu small" style="font-family:var(--fb);letter-spacing:0">${list.length || ''}</span></div>
    ${list.length ? `<div class="gal">${list.map(([pk, v]) => `<div class="gal-it"><img src="${esc(v.src)}" alt="" loading="lazy" data-full="${esc(pk)}">${IS_ADMIN ? `<button data-del="${esc(pk)}">✕</button>` : ''}</div>`).join('')}</div>` : '<p class="tiny mu">Aún no hay fotos de esta jornada.</p>'}
    ${IS_ADMIN && list.length < 8 ? `<button class="btn ghost full sm" id="gal-add" style="margin-top:8px">➕ Añadir fotos</button>` : ''}`;
  box.onclick = e => {
    const im = e.target.closest('[data-full]'); if (im){ const ov = document.createElement('div'); ov.className = 'gal-full'; ov.innerHTML = `<img src="${esc(ph[im.dataset.full].src)}" alt="">`; ov.onclick = () => ov.remove(); document.body.appendChild(ov); return; }
    const del = e.target.closest('[data-del]'); if (del) confirmBox('¿Borrar esta foto?', 'Borrar', async () => { await dbUpdate({ [`gallery/${k}/${del.dataset.del}`]: null, [`matches/${k}/photos`]: Math.max(0, list.length - 1) || null }); toast('🗑️ Foto borrada'); galleryLoad(k); });
    if (e.target.id === 'gal-add'){ const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
      inp.onchange = async () => { const fs = [...inp.files].slice(0, 8 - list.length); if (!fs.length) return; toast(`⏳ Subiendo ${plural(fs.length, 'foto')}…`, 4000);
        const upd = {}; for (const f of fs){ try { upd[`gallery/${k}/${newKey('gallery/' + k)}`] = { src: await resizeImg(f, 1280), ts: Date.now() }; } catch {} }
        upd[`matches/${k}/photos`] = list.length + Object.keys(upd).length;
        try { await dbUpdate(upd); toast('✅ Fotos subidas'); } catch (er){ toast('⚠️ ' + er.message, 4000); } galleryLoad(k); };
      inp.click(); }
  };
}


