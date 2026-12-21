// Pestañas nuevas del administrador: Comercios en vivo, Emergencias SOS, Soporte y Autoevaluación.
// Se carga después de panel.js y no modifica sus pestañas: solo agrega.
(function () {
  const NUEVAS = [['vivo', 'Comercios en vivo', 'ti-map-pin'], ['sos', 'Emergencias SOS', 'ti-alert-triangle'], ['soporte', 'Soporte', 'ti-headset'], ['auto', 'Autoevaluación', 'ti-heartbeat']];
  const st = { map: null, layer: null, timer: null, chan: null, sel: { vivo: '', sos: '', soporte: '' } };
  const bogota = (d) => d ? new Date(d).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'short', timeStyle: 'short' }) : '—';
  const hace = (d) => { const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 60000)); return m < 1 ? 'hace segundos' : m < 60 ? 'hace ' + m + ' min' : 'hace ' + Math.round(m / 60) + ' h'; };

  // ---- agregar al menú ----
  const pos = TABS.findIndex((t) => t[0] === 'centro');
  NUEVAS.forEach(([k, t, ic], i) => { if (!TABS.some((x) => x[0] === k)) TABS.splice((pos < 0 ? TABS.length : pos) + i, 0, [k, t]); ICONOS[k] = ic; });
  const menu = document.getElementById('tabs');
  if (menu && menu.children.length) {
    const ref = menu.querySelector('[data-t="centro"]') || menu.querySelector('[data-t="auditoria"]');
    NUEVAS.forEach(([k, t, ic]) => {
      if (menu.querySelector('[data-t="' + k + '"]')) return;
      const a = document.createElement('a'); a.dataset.t = k;
      a.innerHTML = '<i class="ti ' + ic + ' ic"></i><span>' + t + '</span>';
      a.onclick = () => cargar(k);
      menu.insertBefore(a, ref || null);
    });
  }

  // ---- mapa (Leaflet, el mismo del resto del panel) ----
  function leaflet(cb) {
    if (window.L) return cb();
    if (!document.getElementById('lfcss2')) { const l = document.createElement('link'); l.id = 'lfcss2'; l.rel = 'stylesheet'; l.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(l); }
    if (window.__lfq2) { window.__lfq2.push(cb); return; }
    window.__lfq2 = [cb];
    const sc = document.createElement('script'); sc.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    sc.onload = () => { window.__lfq2.forEach((f) => f()); window.__lfq2 = null; }; document.head.appendChild(sc);
  }
  function mapa(elId, puntos) {
    leaflet(() => {
      const el = document.getElementById(elId); if (!el) return;
      if (st.map && st.map._container !== el) { st.map.remove(); st.map = null; }
      if (!st.map) { st.map = L.map(el).setView([5.69, -76.65], 14); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(st.map); st.layer = L.layerGroup().addTo(st.map); }
      st.layer.clearLayers();
      const pts = puntos.filter((p) => p.lat != null && p.lng != null);
      pts.forEach((p) => L.marker([p.lat, p.lng], { icon: L.divIcon({ className: '', html: '<div style="background:' + p.color + ';color:#fff;font:700 12px Arial;padding:3px 8px;border-radius:12px;white-space:nowrap;transform:translate(-50%,-100%);box-shadow:0 1px 4px #0006">' + p.txt + '</div>' }) }).addTo(st.layer));
      if (pts.length) st.map.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 16 });
      setTimeout(() => st.map && st.map.invalidateSize(), 150);
    });
  }
  const parar = () => { if (st.timer) { clearInterval(st.timer); st.timer = null; } if (st.chan) { sb.removeChannel(st.chan); st.chan = null; } if (st.map) { st.map.remove(); st.map = null; } };

  // ================= COMERCIOS EN VIVO =================
  async function vivo(el) {
    const ls = await rpc('admin_stores_list');
    el.innerHTML = `<div class="card"><label>Elige un comercio</label><select id="vvSel" style="width:100%;max-width:420px"><option value="">Selecciona un comercio de la lista…</option>${ls.map((s) => `<option value="${s.id}"${st.sel.vivo === s.id ? ' selected' : ''}>${esc(s.name)}${s.is_open ? '' : ' (cerrado)'}</option>`).join('')}</select></div><div id="vvBody"></div>`;
    const pintar = async () => {
      const id = $('#vvSel').value; st.sel.vivo = id; const b = $('#vvBody');
      if (st.timer) { clearInterval(st.timer); st.timer = null; }
      if (!id) { b.innerHTML = '<p class="mut">Elige un comercio para ver sus datos y a sus repartidores en vivo.</p>'; return; }
      const s = ls.find((x) => x.id === id);
      b.innerHTML = `<div class="grid2" style="display:grid;grid-template-columns:minmax(280px,380px) 1fr;gap:12px"><div class="card"><h3 style="margin-top:0">${esc(s.name)} <small class="mut">${s.is_open ? '· abierto' : '· cerrado'}</small></h3>
        ${[['Dueño', s.owner], ['Correo', s.email], ['Teléfono', s.phone], ['Dirección', s.address], ['Barrio', s.barrio], ['Categoría', s.category], ['Pedidos hoy', s.orders_today], ['Pedidos activos', s.active_orders], ['Calificación', s.rating ? '★ ' + Number(s.rating).toFixed(1).replace('.', ',') : 'Nuevo']].map(([k, v]) => `<div class="row" style="padding:5px 0;border-bottom:1px solid #EEF2F4"><span class="mut">${k}</span><span>${esc(v ?? '—')}</span></div>`).join('')}
        <div style="margin-top:10px">${s.phone ? `<a class="btn" style="text-decoration:none" href="tel:${esc(s.phone)}">Llamar</a> <a class="btn s" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/${String(s.phone).replace(/\D/g, '').replace(/^(\d{10})$/, '57$1')}">WhatsApp</a>` : '<span class="mut">Sin teléfono registrado</span>'}</div></div>
        <div><div id="vvMap" style="height:480px;border-radius:12px;overflow:hidden;background:#dce8d8"></div><p class="mut" id="vvInfo"></p></div></div>`;
      const refrescar = async () => {
        const os = await rpc('admin_store_live', { p_store: id });
        const pts = [{ lat: s.lat, lng: s.lng, color: '#1DB954', txt: '🏪 ' + esc(s.name) }];
        os.forEach((o) => { if (o.courier_lat != null) pts.push({ lat: o.courier_lat, lng: o.courier_lng, color: '#1565C0', txt: '🛵 ' + esc(o.courier || 'Repartidor') }); if (o.dest_lat != null && o.status === 'on_way') pts.push({ lat: o.dest_lat, lng: o.dest_lng, color: '#F26B21', txt: '📍 ' + esc(o.address || 'Entrega') }); });
        mapa('vvMap', pts);
        const i = $('#vvInfo'); if (i) i.textContent = os.length ? os.length + ' pedido(s) activo(s). Se actualiza solo cada 10 segundos.' : 'No hay pedidos activos ahora. Se actualiza solo cada 10 segundos.';
      };
      await refrescar(); st.timer = setInterval(refrescar, 10000);
    };
    $('#vvSel').onchange = pintar; pintar();
  }

  // ================= EMERGENCIAS SOS =================
  async function sos(el) {
    const ls = await rpc('admin_panic_list');
    const act = ls.filter((x) => x.status === 'ACTIVA');
    if (!st.sel.sos || !ls.some((x) => x.id === st.sel.sos)) st.sel.sos = (act[0] || ls[0] || {}).id || '';
    const x = ls.find((a) => a.id === st.sel.sos);
    el.innerHTML = (act.length ? `<div class="card" style="background:#D32F2F;color:#fff;font-weight:800">🚨 ${act.length} emergencia(s) SOS activa(s). La alarma suena en el panel mientras haya alguna sin atender.</div>` : '<div class="card mut">No hay emergencias activas.</div>') +
      `<div class="card"><label>Emergencia</label><select id="ssSel" style="width:100%;max-width:520px">${ls.map((a) => `<option value="${a.id}"${a.id === st.sel.sos ? ' selected' : ''}>${a.status === 'ACTIVA' ? '🚨 ACTIVA' : a.status === 'ATENDIDA' ? 'Atendida' : 'Falsa alarma'} · ${a.kind === 'repartidor' ? 'Repartidor' : 'Comercio'}: ${esc(a.person_name || a.store_name || '')} · ${bogota(a.created_at)}</option>`).join('')}</select></div><div id="ssBody"></div>`;
    $('#ssSel').onchange = () => { st.sel.sos = $('#ssSel').value; parar(); sos(el); };
    const b = $('#ssBody'); if (!x) { b.innerHTML = ''; return; }
    const quien = x.person_name || x.store_name || '', tipo = x.kind === 'repartidor' ? 'REPARTIDOR' : 'COMERCIO';
    const msg = 'EMERGENCIA Cerquita. ' + tipo + ': ' + quien + '.' + (x.address ? ' Lugar: ' + [x.address, x.barrio].filter(Boolean).join(' · ') + '.' : '') + (x.lat != null ? ' Ubicación: https://www.google.com/maps?q=' + x.lat + ',' + x.lng + ' (coordenadas ' + (+x.lat).toFixed(5) + ', ' + (+x.lng).toFixed(5) + ').' : '');
    const activa = x.status === 'ACTIVA';
    b.innerHTML = `<div class="grid2" style="display:grid;grid-template-columns:1fr minmax(300px,380px);gap:12px"><div><div id="ssMap" style="height:380px;border-radius:12px;overflow:hidden;background:#dce8d8"></div>
      <p class="mut">${x.lat != null ? 'Coordenadas exactas: <b>' + (+x.lat).toFixed(5) + ', ' + (+x.lng).toFixed(5) + '</b>' + (x.loc_updated_at ? ' · actualizada ' + hace(x.loc_updated_at) : '') : 'Sin ubicación (no dio permiso o no hay señal).'}</p>
      <div class="card"><b>${esc(quien)}</b> <span class="mut">· ${tipo} · ${hace(x.created_at)}</span><div class="mut">${esc([x.address, x.barrio].filter(Boolean).join(' · '))}</div><div class="mut">Tel. ${esc(x.phone || 'sin teléfono')}</div></div></div>
      <div><div class="card"><b style="display:block;margin-bottom:8px">Hablar con la persona</b><div style="margin:6px 0 10px">${x.phone ? `<a class="btn" style="text-decoration:none" href="tel:${esc(x.phone)}">Llamar</a> <a class="btn s" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/${String(x.phone).replace(/\D/g, '').replace(/^(\d{10})$/, '57$1')}">WhatsApp</a>` : ''}</div>
        <div id="ssChat" style="height:170px;overflow:auto;background:#F3F6F8;border-radius:10px;padding:8px"></div><div style="display:flex;gap:6px;margin-top:6px"><input id="ssMsg" placeholder="Escribe un mensaje…" style="flex:1" maxlength="500"><button id="ssEnv">Enviar</button></div><div class="mut" style="font-size:12px">La persona ve tus mensajes en la app mientras tenga la alerta abierta.</div></div>
        ${activa ? `<div class="card" style="border:2px solid #D32F2F"><b>Policía</b><p class="mut">Cerquita no se conecta sola a la policía. Estos botones te preparan todo para que tú la contactes:</p>
          <a class="btn" style="background:#D32F2F;text-decoration:none" href="tel:123">📞 Llamar al 123</a>${x.cuadrante ? ` <a class="btn s" style="text-decoration:none" href="tel:${esc(x.cuadrante.phone)}">Llamar al cuadrante (${esc(x.cuadrante.name)})</a>` : ''}
          <a class="btn" style="background:#F26B21;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">Enviar ubicación por WhatsApp</a> <button class="gr" id="ssCopy">Copiar mensaje con coordenadas</button>
          ${x.lat != null ? ` <a class="btn s" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lng}">Abrir en Google Maps</a>` : ''}</div>
          <button id="ssOk">Marcar como atendida</button> <button class="gr" id="ssFa">Falsa alarma</button>` : `<div class="card mut">Estado: ${x.status === 'ATENDIDA' ? 'Atendida' : 'Falsa alarma'}${x.note ? ' · ' + esc(x.note) : ''}</div>`}</div></div>`;
    mapa('ssMap', [{ lat: x.lat, lng: x.lng, color: '#D32F2F', txt: '🆘 ' + esc(quien) }]);
    // chat en vivo
    const pintarChat = async () => {
      const { data } = await sb.from('panic_messages').select('*').eq('alert_id', x.id).order('created_at');
      const c = $('#ssChat'); if (!c) return;
      c.innerHTML = (data || []).map((m) => `<div style="display:flex;justify-content:${m.sender_id === x.owner_id || m.sender_id === x.courier_id ? 'flex-start' : 'flex-end'}"><div style="max-width:80%;margin:4px 0;padding:6px 10px;border-radius:12px;background:${m.sender_id === x.owner_id || m.sender_id === x.courier_id ? '#fff' : '#D8F3E2'};border:1px solid #DCE4E9;font-size:14px">${esc(m.body)}<div style="font-size:10px;color:#5B6B77">${bogota(m.created_at)}</div></div></div>`).join('') || '<span class="mut">Aún no hay mensajes.</span>';
      c.scrollTop = c.scrollHeight;
    };
    await pintarChat();
    st.chan = sb.channel('sos' + x.id + Math.random()).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'panic_messages', filter: 'alert_id=eq.' + x.id }, pintarChat).subscribe();
    const env = async () => { const t = $('#ssMsg').value.trim(); if (!t) return; const { error } = await sb.rpc('panic_msg_send', { p_alert: x.id, p_body: t }); if (error) return alert(error.message); $('#ssMsg').value = ''; };
    $('#ssEnv').onclick = env; $('#ssMsg').onkeydown = (e) => { if (e.key === 'Enter') env(); };
    if ($('#ssCopy')) $('#ssCopy').onclick = () => { navigator.clipboard.writeText(msg).then(() => alert('Mensaje copiado. Pégalo donde lo necesites.')); };
    const cerrar = async (falsa) => { const n = prompt(falsa ? 'Nota (opcional)' : '¿Qué se hizo? (nota opcional)') || ''; const { error } = await sb.rpc('panic_resolve', { p_id: x.id, p_note: n, p_false: falsa }); if (error) return alert(error.message); parar(); sos(el); };
    if ($('#ssOk')) { $('#ssOk').onclick = () => cerrar(false); $('#ssFa').onclick = () => cerrar(true); }
    st.timer = setInterval(async () => { const nl = await rpc('admin_panic_list'); const nx = nl.find((a) => a.id === x.id); if (nx && nx.lat != null) mapa('ssMap', [{ lat: nx.lat, lng: nx.lng, color: '#D32F2F', txt: '🆘 ' + esc(quien) }]); }, 10000);
  }

  // ================= SOPORTE =================
  async function soporte(el) {
    const ls = await rpc('admin_support_list');
    const ET = { nuevo: ['Nuevo', 'r'], en_curso: ['En curso', ''], resuelto: ['Resuelto', 'v'] };
    el.innerHTML = `<p class="mut">Llegan desde el botón «Soporte» del comercio, del repartidor y del cliente.</p><div class="tw"><table><thead><tr><th>Quién</th><th>Rol</th><th>Asunto</th><th>Estado</th><th>Actualizado</th><th></th></tr></thead><tbody>` +
      (ls.map((t) => `<tr><td>${esc(t.who)}</td><td>${esc(t.role)}</td><td>${esc(t.subject)}</td><td>${ET[t.status][0]}</td><td>${hace(t.updated_at)}</td><td><button class="${t.id === st.sel.soporte ? '' : 'gr'}" data-t="${t.id}">Abrir</button></td></tr>`).join('') || '<tr><td colspan="6" class="mut">Todavía no hay solicitudes.</td></tr>') + '</tbody></table></div><div id="spBody"></div>';
    el.querySelectorAll('button[data-t]').forEach((b) => b.onclick = () => { st.sel.soporte = b.dataset.t; hilo(ls.find((t) => t.id === b.dataset.t)); });
    if (st.sel.soporte && ls.some((t) => t.id === st.sel.soporte)) hilo(ls.find((t) => t.id === st.sel.soporte));
    async function hilo(t) {
      const b = $('#spBody'); if (!b) return;
      const { data } = await sb.from('support_messages').select('*').eq('ticket_id', t.id).order('created_at');
      b.innerHTML = `<div class="card"><b>${esc(t.who)} · ${esc(t.subject)}</b> <span class="mut">${esc(t.email || '')}${t.phone ? ' · ' + esc(t.phone) : ''}</span>
        <div style="max-height:300px;overflow:auto;margin:8px 0">${(data || []).map((m) => `<div style="display:flex;justify-content:${m.sender_id === t.created_by_id ? 'flex-start' : 'flex-end'}"><div style="max-width:75%;margin:4px 0;padding:7px 11px;border-radius:12px;background:${m.sender_id === t.created_by_id ? '#EEF2F4' : '#D8F3E2'}">${esc(m.body)}<div style="font-size:10px;color:#5B6B77">${bogota(m.created_at)}</div></div></div>`).join('')}</div>
        <div style="display:flex;gap:6px"><input id="spMsg" placeholder="Responder…" style="flex:1" maxlength="1000"><button id="spEnv">Enviar</button></div>
        <div style="margin-top:8px">${t.status !== 'resuelto' ? '<button class="gr" id="spOk">Marcar resuelto</button>' : '<button class="gr" id="spRe">Reabrir</button>'}</div></div>`;
      $('#spEnv').onclick = async () => { const m = $('#spMsg').value.trim(); if (!m) return; const { error } = await sb.rpc('support_reply', { p_ticket: t.id, p_body: m }); if (error) return alert(error.message); soporte(el); };
      const sset = async (s) => { const { error } = await sb.rpc('support_set_status', { p_ticket: t.id, p_status: s }); if (error) return alert(error.message); soporte(el); };
      if ($('#spOk')) $('#spOk').onclick = () => sset('resuelto'); if ($('#spRe')) $('#spRe').onclick = () => sset('en_curso');
    }
  }

  // ================= AUTOEVALUACIÓN =================
  async function auto(el) {
    const d = await rpc('admin_health');
    const F = d.findings || [];
    el.innerHTML = `<div class="card"><b>${F.length ? '⚠ ' + F.length + ' problema(s) encontrado(s)' : '✔ Todo en orden'}</b><div class="mut">Se revisa sola cada 5 minutos · última revisión ${d.last_run ? hace(d.last_run) : 'aún no'} · <b>nunca corrige nada sin tu aprobación</b>.</div><div style="margin-top:8px"><button id="auRev">Revisar ahora</button></div><p class="mut" style="margin-bottom:0">Revisa: pedidos atascados, pagos sin confirmar, comercios que no responden, alertas SOS sin atender y tareas automáticas que fallan. Las correcciones disponibles son operativas. Los errores de código se detectan aquí pero se corrigen con una nueva versión de la app.</p></div>` +
      F.map((f) => `<div class="card" style="border-left:6px solid #F26B21"><b>${esc(f.title)}</b><table style="margin-top:6px"><tr><td style="width:150px"><b>Qué pasó</b></td><td>${esc(f.what)}</td></tr><tr><td><b>Dónde</b></td><td>${esc(f.where_txt || '')}</td></tr><tr><td><b>Solución propuesta</b></td><td>${esc(f.proposal || '')}</td></tr></table><div style="margin-top:8px">${f.fix_action ? `<button data-ap="${f.id}">Aprobar y corregir</button> ` : '<span class="mut">Requiere tu revisión · </span>'}<button class="gr" data-ig="${f.id}">Ignorar</button></div></div>`).join('');
    $('#auRev').onclick = async () => { $('#auRev').disabled = true; await rpc('admin_health_scan_now'); auto(el); };
    el.querySelectorAll('[data-ap]').forEach((b) => b.onclick = async () => { if (!confirm('¿Aprobar y aplicar esta corrección?')) return; const { error } = await sb.rpc('admin_health_apply', { p_id: b.dataset.ap, p_ignore: false }); if (error) return alert(error.message); auto(el); });
    el.querySelectorAll('[data-ig]').forEach((b) => b.onclick = async () => { const { error } = await sb.rpc('admin_health_apply', { p_id: b.dataset.ig, p_ignore: true }); if (error) return alert(error.message); auto(el); });
  }

  const T = { vivo: ['Comercios en vivo', vivo], sos: ['Emergencias SOS', sos], soporte: ['Soporte · quejas y reclamos', soporte], auto: ['Autoevaluación de la aplicación', auto] };
  NUEVAS.forEach(([k]) => { VISTAS[k] = async () => `<h2>${T[k][0]}</h2><div class="pg"><div id="nvBody"><p class="mut">Cargando…</p></div></div>`; });

  const _cargar = cargar;
  cargar = async function (k) {
    parar();
    await _cargar(k);
    if (!T[k]) return;
    const el = document.getElementById('nvBody'); if (!el) return;
    try { await T[k][1](el); } catch (e) { el.innerHTML = '<p class="err">' + esc(e.message || e) + '</p>'; }
  };
})();
