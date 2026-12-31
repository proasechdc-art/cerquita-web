// Pestaña "Página web": logo, imágenes, videos y textos de la página pública
(function () {
  const K = 'web';
  const IMGS = [['logo', 'Logo'], ['banner', 'Banner principal'], ['afiche', 'Afiche']];
  const TXT = [['titulo', 'Título principal'], ['subtitulo', 'Texto de portada'], ['telefono', 'WhatsApp (10 dígitos)'], ['play', 'Enlace de Google Play'], ['zonas', 'Zonas de cobertura'], ['horario', 'Horario de atención'], ['instagram', 'Enlace de Instagram'], ['facebook', 'Enlace de Facebook'], ['tiktok', 'Enlace de TikTok'], ['youtube', 'Enlace de YouTube']];
  let D = {};
  const e = (s) => String(s || '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');

  async function leer() {
    const { data, error } = await sb.from('web_config').select('data').eq('id', 1).single();
    if (error) throw error;
    D = data.data || {};
  }
  async function guardar() {
    const { error } = await sb.from('web_config').update({ data: D, updated_at: new Date().toISOString() }).eq('id', 1).select().single();
    if (error) throw error;
  }
  async function subir(file) {
    if (!/^(image\/(jpeg|png|webp)|video\/(mp4|webm))$/.test(file.type)) throw new Error('Usa JPG, PNG, WEBP, MP4 o WEBM');
    if (file.size > 50 * 1024 * 1024) throw new Error('El archivo pesa más de 50 MB');
    const path = Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.' + file.type.split('/')[1];
    const { error } = await sb.storage.from('web').upload(path, file, { contentType: file.type });
    if (error) throw error;
    return { url: sb.storage.from('web').getPublicUrl(path).data.publicUrl, path, video: file.type.startsWith('video/') };
  }

  const media = (v, titulo, tipos) => `<div class="card"><h3 style="margin-top:0">${titulo}</h3><input id="wcap${+v}" placeholder="Descripción (opcional)" maxlength="100"><input type="file" data-wgal="${+v}" accept="${tipos}">
<div class="chips">${(D.galeria || []).map((m, i) => !!m.video === v ? `<div class="chip">${e(m.texto) || 'Sin descripción'} <button class="rj" data-wdel="${i}">Quitar</button></div>` : '').join('')}</div></div>`;

  VISTAS[K] = async () => {
    await leer();
    return `<h2>Página web</h2><p class="mut">Los cambios se ven al recargar la página pública.</p>
<div class="card"><h3 style="margin-top:0">Logo e imágenes</h3>${IMGS.map(([k, t]) => `<p><b>${t}</b><br>${D[k] ? `<img src="${e(D[k])}" alt="" style="max-height:90px;max-width:100%">` : '<span class="mut">Se usa la imagen original</span>'}<input type="file" accept="image/jpeg,image/png,image/webp" data-wimg="${k}"></p>`).join('')}</div>
${media(true, '🎬 Videos (MP4 o WEBM, máx. 50 MB)', 'video/mp4,video/webm')}${media(false, '🖼️ Fotos (JPG, PNG o WEBP)', 'image/jpeg,image/png,image/webp')}
<div class="card"><h3 style="margin-top:0">Textos y contacto</h3>${TXT.map(([k, t]) => `<label>${t}<input data-wt="${k}" value="${e(D[k])}"></label>`).join('')}<button id="wsave">Guardar textos</button></div>`;
  };

  async function hacerWeb(fn, ok) {
    try { aviso('Guardando…'); await leer(); await fn(); await guardar(); aviso(ok); await cargar(K); }
    catch (x) { aviso(x.message || String(x), true); }
  }
  document.addEventListener('change', (ev) => {
    const t = ev.target, f = t.files && t.files[0];
    if (!f) return;
    if (t.dataset.wimg) {
      if (!f.type.startsWith('image/')) return aviso('Aquí solo van imágenes', true);
      hacerWeb(async () => { D[t.dataset.wimg] = (await subir(f)).url; }, 'Imagen actualizada');
    } else if (t.dataset.wgal) {
      if (f.type.startsWith('video/') !== (t.dataset.wgal === '1')) return aviso('Ese archivo va en la otra sección', true);
      const texto = $('#wcap' + t.dataset.wgal).value.trim();
      hacerWeb(async () => { D.galeria = [...(D.galeria || []), { ...(await subir(f)), texto }]; }, 'Agregado a la galería');
    }
  });
  document.addEventListener('click', (ev) => {
    if (ev.target.id === 'wsave') {
      const v = [...document.querySelectorAll('[data-wt]')].map((i) => [i.dataset.wt, i.value.trim()]);
      hacerWeb(async () => { v.forEach(([k, x]) => { D[k] = x; }); }, 'Textos guardados');
    } else if (ev.target.dataset.wdel !== undefined && confirm('¿Quitar este archivo de la galería?')) {
      const m = (D.galeria || [])[ev.target.dataset.wdel];
      hacerWeb(async () => { D.galeria = (D.galeria || []).filter((x) => x.path !== m.path); await sb.storage.from('web').remove([m.path]); }, 'Quitado');
    }
  });

  if (!TABS.some((t) => t[0] === K)) TABS.push([K, 'Página web']);
  ICONOS[K] = 'ti-world';
  const menu = document.getElementById('tabs');
  if (menu && menu.children.length && !menu.querySelector('[data-t="web"]')) {
    const a = document.createElement('a');
    a.dataset.t = K;
    a.innerHTML = '<i class="ti ti-world ic"></i><span>Página web</span>';
    a.onclick = () => cargar(K);
    menu.appendChild(a);
  }
})();
