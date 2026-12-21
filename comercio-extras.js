/* Panel del comercio · mejoras: Estadísticas, Zonas y vetos, detalle/chat de pedidos, datos extra y eliminar cuenta.
   Se carga DESPUÉS del script principal de comercio.html y no quita nada: solo agrega y envuelve funciones. */
(function () {
  const TITULOS = { estadisticas: 'Estadísticas', zonas: 'Zonas y vetos' };
  const EXTRA = {};
  let flags = {};
  let chatChan = null;

  function nav() {
    const aside = document.querySelector('aside');
    if (!aside || aside.querySelector('[data-v="estadisticas"]')) return;
    const ref = aside.querySelector('.nav[data-v="micomercio"]');
    [['estadisticas', 'Estadísticas'], ['zonas', 'Zonas y vetos']].forEach(([v, t]) => {
      const b = document.createElement('button');
      b.className = 'nav'; b.dataset.v = v; b.textContent = t;
      b.onclick = () => go(v);
      ref.parentNode.insertBefore(b, ref);
    });
  }
  nav();

  // ---- go / pintar envueltos ----
  const _go = go, _pintar = pintar;
  go = function (v) {
    if (!EXTRA[v]) return _go(v);
    if (map) { map.remove(); map = null }
    view = v;
    document.querySelectorAll('.nav[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    $('vt').textContent = TITULOS[v]; $('topx').innerHTML = '';
    EXTRA[v]();
  };
  pintar = function () { if (EXTRA[view]) EXTRA[view](); else { _pintar(); ganchos() } };

  // ---- tarjetas de pedido: botón "Detalle y chat" ----
  const _card = card;
  card = function (o) {
    const h = _card(o), i = h.lastIndexOf('</div>');
    const g = o.delivery_type === 'grande' ? '<div class="m" style="margin-top:6px;color:#B35A00;font-weight:700">Entrega grande (carro)' + (o.cargo ? ': ' + esc(o.cargo) : '') + (o.agreed_fee ? ' · acordado ' + money(o.agreed_fee) : ' · precio por acordar con el conductor') + '</div>' : '';
    return h.slice(0, i) + g + '<div class="acts" style="margin-top:6px"><button class="btn s" data-x="det" data-id="' + o.id + '">Detalle y chat</button></div>' + h.slice(i);
  };
  function ganchos() {
    document.querySelectorAll('[data-x="det"]').forEach(b => b.onclick = () => detalle(b.dataset.id));
  }

  // ---- ventana base (queda por debajo del botón SOS) ----
  function ventana(html) {
    cerrar();
    const m = document.createElement('div');
    m.id = 'xmodal'; m.className = 'modal show'; m.style.zIndex = 8000;
    m.innerHTML = '<div class="mb" style="max-width:640px;width:100%;max-height:90vh;overflow:auto;position:relative">' + html + '</div>';
    m.addEventListener('click', e => { if (e.target === m) cerrar() });
    document.body.appendChild(m);
    return m;
  }
  function cerrar() {
    if (chatChan) { sb.removeChannel(chatChan); chatChan = null }
    const m = document.getElementById('xmodal'); if (m) m.remove();
  }

  // ---- detalle + chat + vetar + guardar/ocultar + imprimir ----
  async function detalle(id) {
    const o = orders.find(x => x.id === id); if (!o) return;
    if (!Object.keys(flags).length) await cargarFlags();
    const f = flags[id] || {};
    const it = (Array.isArray(o.items) ? o.items : []).map(i => '<tr><td>' + esc(i.qty || 1) + ' × ' + esc(i.name || 'Producto') + '</td><td style="text-align:right">' + money((i.price || 0) * (i.qty || 1)) + '</td></tr>').join('');
    const m = ventana(
      '<h3 style="margin-top:0">Pedido #' + esc(o.id.slice(0, 4).toUpperCase()) + '</h3>' +
      '<table>' + it + '<tr><td><b>Subtotal</b></td><td style="text-align:right"><b>' + money(o.subtotal) + '</b></td></tr></table>' +
      '<div class="m" style="margin:6px 0">' + esc(o.barrio || '') + (o.address ? ' · ' + esc(o.address) : '') + '</div>' +
      '<div class="acts" style="margin:8px 0">' +
      (o.barrio ? '<button class="btn r" id="xveto">Vetar barrio o zona</button>' : '') +
      '<button class="btn s" id="xsave">' + (f.saved ? '★ Guardado' : '☆ Guardar') + '</button>' +
      '<button class="btn s" id="xhide">Ocultar</button>' +
      '<button class="btn s" id="xprint">Reimprimir recibo</button></div>' +
      '<h3>Chat del pedido</h3><div id="xchat" style="max-height:240px;overflow:auto;background:#F3F6F8;border-radius:10px;padding:8px"></div>' +
      '<div style="display:flex;gap:8px;margin-top:8px"><input id="xmsg" placeholder="Escribe un mensaje…" style="flex:1" maxlength="500"><button class="btn" id="xsend">Enviar</button></div>' +
      '<div style="text-align:right;margin-top:10px"><button class="btn s" id="xclose">Cerrar</button></div>');
    $('xclose').onclick = cerrar;
    $('xsave').onclick = async () => { const n = !f.saved; const { error } = await sb.rpc('set_order_flag', { p_order: id, p_saved: n, p_hidden: !!f.hidden }); if (error) return toast(error.message); flags[id] = { saved: n, hidden: !!f.hidden }; $('xsave').textContent = n ? '★ Guardado' : '☆ Guardar' };
    $('xhide').onclick = async () => { if (!confirm('¿Ocultar este pedido de tu lista?')) return; const { error } = await sb.rpc('set_order_flag', { p_order: id, p_saved: !!f.saved, p_hidden: true }); if (error) return toast(error.message); flags[id] = { saved: !!f.saved, hidden: true }; toast('Pedido ocultado'); cerrar() };
    $('xprint').onclick = () => {
      const w = window.open('', '_blank'); if (!w) return toast('Permite las ventanas emergentes para imprimir.');
      w.document.write('<html><head><meta charset="utf-8"><title>Recibo</title></head><body style="font-family:Arial;padding:24px"><h2>' + esc(store.name) + '</h2><p>Pedido #' + esc(o.id.slice(0, 4).toUpperCase()) + ' · ' + fdt(o.created_at) + '</p><table style="width:100%">' + it + '</table><h3>Total productos: ' + money(o.subtotal) + '</h3><p>' + esc(o.barrio || '') + ' ' + esc(o.address || '') + '</p><button onclick="window.print()">Imprimir o guardar como PDF</button></body></html>');
      w.document.close();
    };
    if ($('xveto')) $('xveto').onclick = () => vetar(o);
    cargarChat(id);
  }
  async function cargarFlags() {
    const { data } = await sb.from('order_flags').select('order_id,saved,hidden').eq('user_id', me.id);
    flags = {}; (data || []).forEach(r => { flags[r.order_id] = { saved: r.saved, hidden: r.hidden } });
    if (!Object.keys(flags).length) flags = { _: {} };
  }
  function burbuja(m) {
    const mio = m.sender_id === me.id;
    return '<div style="display:flex;justify-content:' + (mio ? 'flex-end' : 'flex-start') + '"><div style="max-width:75%;margin:4px 0;padding:7px 11px;border-radius:12px;background:' + (mio ? '#D8F3E2' : '#fff') + ';border:1px solid #DCE4E9;font-size:14px">' + esc(m.body) + '<div style="font-size:10px;color:#5B6B77">' + fdt(m.created_at) + '</div></div></div>';
  }
  async function cargarChat(id) {
    const box = $('xchat');
    const { data } = await sb.from('order_messages').select('*').eq('order_id', id).order('created_at', { ascending: true });
    box.innerHTML = (data || []).map(burbuja).join('') || '<div class="empty">Aún no hay mensajes.</div>';
    box.scrollTop = box.scrollHeight;
    chatChan = sb.channel('xm' + id + Math.random()).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'order_messages', filter: 'order_id=eq.' + id }, p => {
      const b = $('xchat'); if (!b) return;
      if (b.querySelector('.empty')) b.innerHTML = '';
      b.insertAdjacentHTML('beforeend', burbuja(p.new)); b.scrollTop = b.scrollHeight;
    }).subscribe();
    const enviar = async () => {
      const t = $('xmsg').value.trim(); if (!t) return;
      $('xsend').disabled = true;
      const { error } = await sb.rpc('send_order_message', { p_order: id, p_body: t });
      $('xsend').disabled = false;
      if (error) return toast(error.message);
      $('xmsg').value = '';
    };
    $('xsend').onclick = enviar; $('xmsg').onkeydown = e => { if (e.key === 'Enter') enviar() };
  }

  // ---- vetar ----
  async function vetar(o) {
    const { data: bz } = await sb.from('barrios').select('zone_id,zones(name)').ilike('name', String(o.barrio).trim()).limit(1);
    const zona = bz && bz[0] ? { id: bz[0].zone_id, name: bz[0].zones && bz[0].zones.name } : null;
    ventana('<h3 style="margin-top:0">Vetar barrio o zona</h3>' +
      '<label>Qué vetar</label><select id="vk" style="width:100%"><option value="barrio">Barrio ' + esc(o.barrio) + '</option>' + (zona ? '<option value="zone">Zona ' + esc(zona.name) + '</option>' : '') + '</select>' +
      '<label>Vetar por</label><select id="vd" style="width:100%"><option value="3">3 días</option><option value="7" selected>7 días</option><option value="15">15 días</option><option value="30">30 días</option></select>' +
      '<label>Motivo (opcional)</label><input id="vn" style="width:100%" maxlength="200">' +
      '<p class="m">Este veto solo vale para ti. Durante esos días no recibirás ni harás domicilios a ese lugar. Puedes quitarlo cuando quieras en «Zonas y vetos».</p>' +
      '<div class="acts"><button class="btn r" id="vok">Vetar</button><button class="btn s" id="vno">Cancelar</button></div>');
    $('vno').onclick = cerrar;
    $('vok').onclick = async () => {
      const k = $('vk').value, d = Number($('vd').value);
      const { error } = await sb.rpc('create_veto', { p_kind: k, p_barrio: k === 'barrio' ? o.barrio : null, p_zone: k === 'zone' ? zona.id : null, p_reason: 'Otro', p_note: $('vn').value.trim(), p_days: d, p_order: o.id });
      if (error) return toast(error.message);
      toast(k === 'barrio' ? 'Vetaste el barrio ' + o.barrio + ' por ' + d + ' días.' : 'Vetaste la zona ' + zona.name + ' por ' + d + ' días.');
      cerrar();
    };
  }

  // ---- Estadísticas ----
  EXTRA.estadisticas = async function () {
    $('view').innerHTML = '<div class="empty">Cargando…</div>';
    const [r, s, st, bal] = await Promise.all([sb.rpc('my_rating'), sb.rpc('my_seal'), sb.rpc('store_stats'), sb.rpc('my_balance')]);
    const d = r.data || {}, sl = s.data || {}, b = bal.data || {};
    const rt = (st.data || []).find(x => x.store_id === store.id) || {};
    const stars = d.stars ? String(d.stars).replace('.', ',') : null;
    const dias = [];
    for (let i = 6; i >= 0; i--) {
      const dd = new Date(Date.now() - 5 * 3600e3 - i * 864e5).toISOString().slice(0, 10);
      const l = orders.filter(o => new Date(new Date(o.created_at).getTime() - 5 * 3600e3).toISOString().slice(0, 10) === dd);
      dias.push([dd, l.length, l.filter(o => o.status === 'delivered').reduce((a, o) => a + Number(o.subtotal || 0), 0), l.filter(o => o.status === 'cancelled').length]);
    }
    const k = (t, v) => '<div class="card kpi"><small>' + t + '</small><b>' + v + '</b></div>';
    $('view').innerHTML = '<div class="k4">' + k('Calificación', stars ? '★ ' + stars : 'Nuevo') + k('Sello de confianza', sl.has ? 'Verificado' : 'Aún no') + k('Saldo pendiente por liquidar', money(b.merchant_pending || 0)) + k('Tiempo promedio', rt.avg_minutes ? Math.round(rt.avg_minutes) + ' min' : '—') + '</div>' +
      '<div class="k4">' + k('Ventas', money(b.merchant_sales || 0)) + k('Comisiones', money(b.merchant_commissions || 0)) + k('Neto', money(b.merchant_net || 0)) + k('Liquidado', money(b.merchant_settled || 0)) + '</div>' +
      '<div class="card"><h3 style="margin-top:0">Últimos 7 días</h3><table><thead><tr><th>Día</th><th>Pedidos</th><th>Ventas entregadas</th><th>Cancelados</th></tr></thead><tbody>' +
      dias.map(x => '<tr><td>' + x[0] + '</td><td>' + x[1] + '</td><td>' + money(x[2]) + '</td><td>' + x[3] + '</td></tr>').join('') + '</tbody></table></div>' +
      '<div class="card"><h3 style="margin-top:0">Lo que dicen tus clientes</h3>' +
      ((d.comments || []).map(c => '<div style="margin:6px 0">' + '★'.repeat(c.rating || 0) + ' ' + esc((c.tags || []).join(' · ')) + (c.comment ? ' «' + esc(c.comment) + '»' : '') + '</div>').join('') || '<div class="empty">Aún no hay comentarios.</div>') +
      '<div class="m">' + (d.count || 0) + ' calificaciones · ' + (d.points || 0) + ' puntos. No ves quién escribió cada comentario.</div></div>';
  };

  // ---- lista de barrios (para los menús desplegables) ----
  let BARRIOS = null;
  async function barrios() {
    if (BARRIOS) return BARRIOS;
    let q = sb.from('barrios').select('name,zone_id,zones(name)').eq('active', true).order('name').limit(2000);
    if (store.municipio_id) q = q.eq('municipio_id', store.municipio_id);
    const { data } = await q; BARRIOS = data || []; return BARRIOS;
  }
  async function munName() {
    if (!store.municipio_id) return 'sin definir';
    const { data } = await sb.from('municipios').select('name').eq('id', store.municipio_id).single();
    return (data && data.name) || 'sin definir';
  }
  const opcionesBarrio = (lista, sel) => '<option value="">Elige un barrio…</option>' + lista.map(b => '<option value="' + esc(b.name) + '"' + (b.name === sel ? ' selected' : '') + '>' + esc(b.name) + (b.zones && b.zones.name ? ' · ' + esc(b.zones.name) : '') + '</option>').join('');

  // ---- Zonas y vetos ----
  EXTRA.zonas = async function () {
    $('view').innerHTML = '<div class="empty">Cargando…</div>';
    let zq = sb.from('zones').select('id,name').eq('active', true).order('sort');
    if (store.municipio_id) zq = zq.eq('municipio_id', store.municipio_id);
    const [z, v] = await Promise.all([zq, sb.from('vetoes').select('id,kind,barrio,zone_id,ends_at,zones(name)').eq('created_by', me.id).is('lifted_at', null).gt('ends_at', new Date().toISOString())]);
    const LISTA = await barrios();
    const MN = await munName();
    let zid = store.zone_id || null, bar = (store.no_delivery_barrios || []).slice();
    const pintarZ = () => {
      $('view').innerHTML = '<div class="card fm"><h3 style="margin-top:0">Zona y barrios donde NO haces domicilio</h3>' +
        '<p class="m">Municipio de tu negocio: <b>' + esc(MN) + '</b> (según la ubicación del negocio). Solo ves las zonas y barrios de ese municipio.' + (LISTA.length ? '' : ' Todavía no hay barrios cargados para este municipio.') + '</p>' +
        '<label>Zona de tu tienda</label>' + ((z.data || []).length ? '<select id="zsel" style="width:100%"><option value="">Elige tu zona…</option>' + (z.data || []).map(x => '<option value="' + x.id + '"' + (zid === x.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select>' : '<span class="m">No hay zonas cargadas para tu municipio.</span>') +
        '<label>Barrios sin domicilio</label><div class="chips">' + (bar.map(b => '<button class="chip" data-b="' + esc(b) + '" style="background:#FDE2E2">' + esc(b) + ' ✕</button>').join('') || '<span class="m">Ninguno</span>') + '</div>' +
        '<label>Agregar un barrio donde no haces domicilio</label><select id="zb" style="width:100%">' + opcionesBarrio(LISTA.filter(b => !bar.includes(b.name))) + '</select><button class="btn s" id="zadd" style="margin-top:6px">Agregar</button>' +
        '<p class="m">Tus clientes verán este aviso en tu tienda y no podrán pedir desde esos barrios.</p><button class="btn" id="zsave">Guardar</button></div>' +
        '<div class="card"><h3 style="margin-top:0">Mis vetos activos</h3>' + ((v.data || []).map(x => '<div class="row"><span>' + (x.kind === 'barrio' ? 'Barrio ' + esc(x.barrio) : 'Zona ' + esc(x.zones && x.zones.name)) + ' · hasta ' + fdt(x.ends_at) + '</span><button class="btn s" data-l="' + x.id + '">Quitar veto</button></div>').join('') || '<div class="empty">No tienes vetos activos. Para vetar, abre un pedido y pulsa «Vetar barrio o zona».</div>') + '</div>';
      if ($('zsel')) $('zsel').onchange = () => { zid = $('zsel').value || null; };
      document.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { bar = bar.filter(x => x !== b.dataset.b); pintarZ() });
      document.querySelectorAll('[data-l]').forEach(b => b.onclick = async () => { const { error } = await sb.rpc('lift_veto', { p_id: b.dataset.l }); if (error) return toast(error.message); toast('Veto quitado'); EXTRA.zonas() });
      $('zadd').onclick = () => { const q = $('zb').value.trim(); if (!q) return toast('Elige un barrio de la lista'); if (!bar.includes(q)) bar.push(q); pintarZ() };
      $('zsave').onclick = async () => { const { data, error } = await sb.from('stores').update({ zone_id: zid, no_delivery_barrios: bar }).eq('id', store.id).select().single(); if (error) return toast(error.message); store = data; toast('Guardado') };
    };
    pintarZ();
  };

  // ---- Mi comercio: datos extra, teléfono, eliminar cuenta ----
  const _pm = pMiComercio;
  pMiComercio = async function () {
    _pm();
    const v = $('view'); if (!v || $('xextra')) return;
    await barrios();
    const d = document.createElement('div');
    d.id = 'xextra'; d.className = 'card fm';
    const MN2 = await munName();
    d.innerHTML = '<h3 style="margin-top:0">Ubicación del negocio</h3><p class="m">Municipio actual: <b id="xmun">' + esc(MN2) + '</b>. Las zonas y barrios que ves dependen de la ubicación de tu negocio. Si estás en el local, pulsa el botón para actualizarla.</p><button class="btn s" id="xloc">Usar mi ubicación actual</button><div class="err" id="xle"></div>' +
      '<hr style="border:0;border-top:1px solid var(--l);margin:16px 0"><h3 style="margin-top:0">Datos adicionales</h3>' +
      '<label>Barrio del negocio</label><select id="xb" style="width:100%">' + opcionesBarrio(BARRIOS || [], store.barrio) + (store.barrio && !(BARRIOS || []).some(b => b.name === store.barrio) ? '<option selected>' + esc(store.barrio) + '</option>' : '') + '</select>' +
      '<label style="display:flex;gap:8px;align-items:center;font-size:14px;color:var(--t)"><input type="checkbox" id="xsd" style="width:auto"' + (store.sin_direccion ? ' checked' : '') + '> Mi negocio no tiene dirección fija</label>' +
      '<label>Teléfono de la policía (para el botón SOS)</label><input id="xpol" maxlength="20" value="' + esc(store.police_phone || '') + '">' +
      '<div class="err" id="xe"></div><button class="btn" id="xgo">Guardar datos adicionales</button>' +
      '<hr style="border:0;border-top:1px solid var(--l);margin:16px 0"><h3 style="margin:0 0 6px">Mi teléfono</h3><input id="xph" maxlength="20" placeholder="300 000 0000"><button class="btn s" id="xphb" style="margin-top:6px">Guardar mi teléfono</button>' +
      '<hr style="border:0;border-top:1px solid var(--l);margin:16px 0"><h3 style="margin:0 0 6px;color:#B3261E">Eliminar mi cuenta</h3><p class="m">Se borra tu cuenta y no se puede deshacer. Escribe <b>ELIMINAR</b> para confirmar.</p><input id="xdel" placeholder="ELIMINAR"><button class="btn r" id="xdelb" style="margin-top:6px">Eliminar mi cuenta</button>';
    v.appendChild(d);
    $('xloc').onclick = () => {
      $('xle').textContent = '';
      if (!navigator.geolocation) return $('xle').textContent = 'Tu navegador no permite usar la ubicación.';
      navigator.geolocation.getCurrentPosition(async (p) => {
        const { data, error } = await sb.from('stores').update({ lat: p.coords.latitude, lng: p.coords.longitude }).eq('id', store.id).select().single();
        if (error) return $('xle').textContent = error.message;
        store = data; BARRIOS = null;
        const n = await munName(); $('xmun').textContent = n;
        toast('Ubicación actualizada. Municipio: ' + n);
      }, () => { $('xle').textContent = 'No pude obtener tu ubicación. Activa el permiso de ubicación del navegador.'; }, { enableHighAccuracy: true, timeout: 15000 });
    };
    $('xgo').onclick = async () => {
      $('xe').textContent = '';
      const { data, error } = await sb.from('stores').update({ barrio: $('xb').value.trim() || null, sin_direccion: $('xsd').checked, police_phone: $('xpol').value.trim() || null }).eq('id', store.id).select().single();
      if (error) return $('xe').textContent = error.message; store = data; toast('Datos guardados');
    };
    $('xphb').onclick = async () => { const n = $('xph').value.trim(); if (!n) return toast('Escribe tu teléfono'); const { error } = await sb.rpc('set_my_phone', { p_phone: n }); toast(error ? error.message : 'Teléfono guardado') };
    $('xdelb').onclick = async () => {
      if ($('xdel').value.trim() !== 'ELIMINAR') return toast('Escribe ELIMINAR para confirmar.');
      if (!confirm('¿Seguro? Tu cuenta se eliminará de forma definitiva.')) return;
      const { error } = await sb.rpc('delete_my_account'); if (error) return toast(error.message);
      await sb.auth.signOut(); location.reload();
    };
    sb.from('profiles').select('phone').eq('id', me.id).maybeSingle().then(({ data }) => { if (data && data.phone && $('xph')) $('xph').value = data.phone });
  };

  // ---- el botón SOS siempre arriba de todo ----
  const st = document.createElement('style');
  st.textContent = '#pansos{z-index:9500!important}#xmodal{z-index:8000}';
  document.head.appendChild(st);
  if (typeof store !== 'undefined' && store && view === 'pedidos') pintar();
})();

// Solo queda el botón "Salir" de arriba: se oculta el de abajo.
(function () {
  const st = document.createElement('style');
  st.textContent = '@media(min-width:901px){aside{overflow-y:auto}}aside .me #out{display:none}';
  document.head.appendChild(st);
})();

// "Salir" también arriba, siempre visible en la barra superior.
(function () {
  const top = document.querySelector('.top');
  if (!top || document.getElementById('outTop')) return;
  const b = document.createElement('button'); b.id = 'outTop'; b.textContent = 'Salir';
  b.style.cssText = 'margin-left:auto;background:#d33;color:#fff;border:0;border-radius:8px;padding:8px 16px;font-weight:700;cursor:pointer';
  b.onclick = () => document.getElementById('out').click();
  top.appendChild(b);
})();
