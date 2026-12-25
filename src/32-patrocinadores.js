// ── PATROCINADORES ──────────────────────────────────────────────
const sponsorsList = () => Object.entries(S.sponsors || {}).map(([k, v]) => ({ ...v, _key:k })).filter(x => x.logo).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt || 0) - (b.createdAt || 0));
const hasSponsors = () => sponsorsList().length > 0;
const spLink = u => !u ? '' : /^https?:\/\//i.test(u) ? u : 'https://' + u.replace(/^@/, 'instagram.com/');
function sponsorsHome(){
  const sp = sponsorsList(); if (!sp.length) return IS_ADMIN ? `<div class="h2">🤝 Patrocinadores</div><div class="card tap center" data-act="go" data-arg="patrocinadores"><span class="mu small">Aún no hay patrocinadores. <b style="color:var(--gold)">Añadir →</b></span></div>` : '';
  return `<div class="h2">🤝 Nos patrocinan<button class="more" data-act="go" data-arg="patrocinadores">Ver →</button></div>
    <div class="sp-strip">${sp.map(x => `<button class="sp-tile" data-act="sponsor" data-arg="${esc(x._key)}" title="${esc(x.name)}"><img src="${esc(x.logo)}" alt="${esc(x.name)}" loading="lazy"></button>`).join('')}</div>`;
}
PAGES.patrocinadores = () => {
  const sp = sponsorsList();
  let h = `<div class="h1">Patrocinadores${IS_ADMIN ? `<button class="btn primary sm" style="margin-left:auto" data-act="sponsorEdit">➕ Añadir</button>` : ''}</div>
    <p class="mu small" style="margin:-6px 0 14px">Gracias a ellos la peña sigue rodando. ¡Apoyadles! 🍻</p>`;
  if (!sp.length) return h + `<div class="empty"><div class="i">🤝</div><p>${IS_ADMIN ? 'Añade el primer patrocinador con su logo.' : 'Aún no hay patrocinadores.'}</p></div>`;
  return h + `<div class="sp-grid">${sp.map((x, i) => `<div class="sp-card" data-act="sponsor" data-arg="${esc(x._key)}">
      <div class="sp-logo"><img src="${esc(x.logo)}" alt="${esc(x.name)}" loading="lazy"></div>
      <div class="sp-name">${esc(x.name)}</div>${x.desc ? `<div class="tiny mu">${esc(x.desc)}</div>` : ''}
      ${IS_ADMIN ? `<div class="sp-adm">${i ? `<button data-act="sponsorMove" data-arg="${esc(x._key)}|-1">◀</button>` : ''}<button data-act="sponsorEdit" data-arg="${esc(x._key)}">✏️</button>${i < sp.length - 1 ? `<button data-act="sponsorMove" data-arg="${esc(x._key)}|1">▶</button>` : ''}</div>` : ''}</div>`).join('')}</div>
    ${IS_ADMIN ? '<p class="tiny mu center" style="margin-top:12px">Los logos salen en la portada y al pie de todas las imágenes que mandáis al grupo.</p>' : ''}`;
};
ACT.sponsor = k => { const x = S.sponsors?.[k]; if (!x) return; const url = spLink(x.url), tel = String(x.tel || '').replace(/[^\d+]/g, '');
  openSheet('', `<div class="center"><div class="sp-logo big"><img src="${esc(x.logo)}" alt=""></div>
    <div style="font-family:var(--fd);font-size:30px;margin-top:12px">${esc(x.name)}</div>${x.desc ? `<div class="mu small">${esc(x.desc)}</div>` : ''}
    <p class="small" style="margin:12px 0 16px;color:var(--gold)">🤝 Patrocinador de ${esc(cfg().name)}</p></div>
    <div class="stack">${url ? `<a class="btn primary full" href="${esc(url)}" target="_blank" rel="noopener">🌐 ${/instagram/i.test(url) ? 'Ver su Instagram' : 'Ver su web'}</a>` : ''}
      ${tel ? `<a class="btn ghost full" href="tel:${esc(tel)}">📞 Llamar</a>` : ''}
      ${x.addr ? `<a class="btn ghost full" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.addr)}" target="_blank" rel="noopener">📍 Cómo llegar</a>` : ''}</div>`);
  $('.sheet:last-of-type .sheet-t')?.remove(); };
// Logo: se ajusta a 400 px sobre fondo blanco (los PNG transparentes no se ponen negros)
function resizeLogo(file){ return new Promise((res, rej) => { const r = new FileReader();
  r.onload = ev => { const img = new Image(); img.onload = () => { const k = Math.min(1, 400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    res(c.toDataURL('image/jpeg', .8)); }; img.onerror = rej; img.src = ev.target.result; };
  r.onerror = rej; r.readAsDataURL(file); }); }
ACT.sponsorEdit = needAdmin(k => {
  const x = (k && S.sponsors?.[k]) || {}; let logo = x.logo || '';
  const b = openSheet(k ? '✏️ Editar patrocinador' : '🤝 Nuevo patrocinador', `
    <div class="sp-logo big" id="sp-prev" style="cursor:pointer">${logo ? `<img src="${esc(logo)}" alt="">` : '<span class="mu small">📷 Toca para subir el logo</span>'}</div>
    <div class="fg" style="margin-top:12px"><label class="fl">Nombre</label><input class="inp" id="sp-name" value="${esc(x.name || '')}" placeholder="Bar Manolo"></div>
    <div class="fg"><label class="fl">Qué es <span style="text-transform:none;letter-spacing:0;font-weight:600">· opcional</span></label><input class="inp" id="sp-desc" value="${esc(x.desc || '')}" placeholder="Bar · Armilla"></div>
    <div class="fg"><label class="fl">Web o Instagram <span style="text-transform:none;letter-spacing:0;font-weight:600">· opcional</span></label><input class="inp" id="sp-url" value="${esc(x.url || '')}" placeholder="www.ejemplo.es o @usuario"></div>
    <div class="grid2"><div class="fg"><label class="fl">Teléfono</label><input class="inp" id="sp-tel" inputmode="tel" value="${esc(x.tel || '')}"></div>
      <div class="fg"><label class="fl">Dirección</label><input class="inp" id="sp-addr" value="${esc(x.addr || '')}"></div></div>
    <div class="sheet-foot"><button class="btn gold full" id="sp-save">💾 Guardar</button>${k ? `<button class="btn danger full sm" style="margin-top:8px" id="sp-del">🗑️ Quitar patrocinador</button>` : ''}</div>`);
  $('#sp-prev', b).onclick = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => { if (!inp.files[0]) return; try { logo = await resizeLogo(inp.files[0]); $('#sp-prev', b).innerHTML = `<img src="${logo}" alt="">`; } catch { toast('⚠️ No se pudo leer la imagen'); } }; inp.click(); };
  $('#sp-save', b).onclick = async () => { const name = $('#sp-name', b).value.trim();
    if (!name){ toast('⚠️ Pon el nombre'); return; } if (!logo){ toast('⚠️ Falta el logo'); return; }
    const v = { name, logo, desc: $('#sp-desc', b).value.trim() || null, url: $('#sp-url', b).value.trim() || null, tel: $('#sp-tel', b).value.trim() || null, addr: $('#sp-addr', b).value.trim() || null,
      order: x.order ?? sponsorsList().length, createdAt: x.createdAt || Date.now() };
    try { await dbUpdate({ ['sponsors/' + (k || newKey('sponsors'))]: v }); closeSheet(); toast('✅ Patrocinador guardado'); } catch (e){ toast('⚠️ ' + e.message, 4000); } };
  $('#sp-del', b)?.addEventListener('click', () => confirmBox(`¿Quitar a ${esc(x.name)} de patrocinadores?`, 'Quitar', async () => { await dbUpdate({ ['sponsors/' + k]: null }); closeAllSheets(); toast('Patrocinador quitado'); }));
});
ACT.sponsorMove = needAdmin(arg => { const [k, d] = arg.split('|'), l = sponsorsList(), i = l.findIndex(x => x._key === k), j = i + +d; if (j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j], l[i]]; dbUpdate(Object.fromEntries(l.map((x, n) => [`sponsors/${x._key}/order`, n]))); });
// Franja de logos al pie de las imágenes para WhatsApp
async function sponsorStrip(x, W, H){
  const sp = sponsorsList(); if (!sp.length) return false;
  const imgs = (await Promise.all(sp.map(s => loadImg(s.logo)))).filter(Boolean); if (!imgs.length) return false;
  const th = 76, pad = 8, gap = 12, label = 'PATROCINAN';
  let items = imgs.map(im => ({ im, w: Math.max(th * 1.25, Math.min(190, im.width / im.height * (th - pad * 2) + pad * 2)) }));
  x.font = `800 19px ${CFB}`; const lw = x.measureText(label).width + 20;
  let total = lw + items.reduce((t, o) => t + o.w + gap, -gap); const sc = Math.min(1, (W - 70) / total);
  let cx = (W - total * sc) / 2; const y = H - 26 - th * sc;
  x.textAlign = 'left'; x.fillStyle = 'rgba(255,255,255,.5)'; x.fillText(label, cx, y + th * sc / 2 + 6); cx += lw * sc;
  for (const o of items){ const w = o.w * sc, h = th * sc; rrect(x, cx, y, w, h, 10 * sc, '#fff');
    const iw = w - pad * 2 * sc, ih = h - pad * 2 * sc, k = Math.min(iw / o.im.width, ih / o.im.height);
    x.drawImage(o.im, cx + (w - o.im.width * k) / 2, y + (h - o.im.height * k) / 2, o.im.width * k, o.im.height * k); cx += w + gap * sc; }
  x.textAlign = 'center'; return true;
}



// Los logos antiguos se guardaron con más calidad de la necesaria: al entrar el admin se aligeran una vez
let logosMigrating = false;
async function migrateLogos(){
  if (!IS_ADMIN || logosMigrating || !S.sponsors) return;
  const big = Object.entries(S.sponsors).filter(([, x]) => (x?.logo || '').length > 45000); if (!big.length) return;
  logosMigrating = true; const upd = {};
  try {
    for (const [k, x] of big){
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = x.logo; });
      const r = Math.min(1, 360 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const small = c.toDataURL('image/jpeg', .8); if (small.length < x.logo.length * .85) upd['sponsors/' + k + '/logo'] = small;
    }
    if (Object.keys(upd).length) await dbUpdate(upd);
  } catch (e) { console.warn('logos', e); } finally { logosMigrating = false; }
}
