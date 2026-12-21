// Pestaña "Centro de control" del panel de administración.
// Solo existe después de entrar como administrador: los enlaces salen de la base de datos (admin_links_list, solo admin).
(function () {
  const ctl = { sec: 'accesos' };
  const SEC = [['accesos', 'Accesos del proyecto'], ['vetos', 'Vetos'], ['zonas', 'Zonas y barrios']];

  if (!TABS.some((t) => t[0] === 'centro')) {
    const i = TABS.findIndex((t) => t[0] === 'auditoria');
    TABS.splice(i < 0 ? TABS.length : i, 0, ['centro', 'Centro de control']);
  }
  ICONOS.centro = 'ti-adjustments';
  // si el menú ya se dibujó antes de cargar este archivo, agrega el botón ahora
  const menu = document.getElementById('tabs');
  if (menu && menu.children.length && !menu.querySelector('[data-t="centro"]')) {
    const a = document.createElement('a');
    a.dataset.t = 'centro';
    a.innerHTML = '<i class="ti ti-adjustments ic"></i><span>Centro de control</span>';
    a.onclick = () => cargar('centro');
    const aud = menu.querySelector('[data-t="auditoria"]');
    menu.insertBefore(a, aud || null);
  }

  VISTAS.centro = async () =>
    `<h2>Centro de control</h2><div class="pg"><div class="tabs">${SEC.map(([k, t]) => `<button class="tab${ctl.sec === k ? ' on' : ''}" data-cc="${k}">${t}</button>`).join('')}</div><div id="ccBody"><p class="mut">Cargando…</p></div></div>`;

  async function pintar() {
    document.querySelectorAll('[data-cc]').forEach((b) => b.classList.toggle('on', b.dataset.cc === ctl.sec));
    const el = $('#ccBody'); if (!el) return;
    try { await ({ accesos, vetos, zonas })[ctl.sec](el); } catch (e) { el.innerHTML = `<p class="err">${esc(e.message || e)}</p>`; }
  }

  async function accesos(el) {
    const ls = await rpc('admin_links_list');
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Accesos del proyecto</h3><p class="mut">Solo tú ves estos enlaces. Para entrar a cada servicio usa tu propia cuenta y su verificación en dos pasos.</p>` +
      (ls.map((l) => `<div class="row" style="padding:8px 0;border-bottom:1px solid #EEF2F4"><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" style="font-weight:700">${esc(l.label)}</a><span><button class="gr" data-ed="${l.id}" data-l="${esc(l.label)}" data-u="${esc(l.url)}">Editar</button> <button class="rj" data-del="${l.id}">Quitar</button></span></div>`).join('') || '<p class="mut">No hay enlaces.</p>') +
      `<h3>Agregar enlace</h3><div class="fila"><div><label>Nombre</label><input id="lnN" maxlength="60"></div><div><label>Dirección (https://…)</label><input id="lnU" style="min-width:280px"></div><button id="lnG">Guardar</button></div><p class="err" id="lnE"></p></div>`;
    let editId = null;
    const guardar = async () => {
      $('#lnE').textContent = '';
      const n = $('#lnN').value.trim(), u = $('#lnU').value.trim();
      if (!n || !u) return $('#lnE').textContent = 'Escribe el nombre y la dirección.';
      const { error } = await sb.rpc('admin_link_save', { p_id: editId, p_label: n, p_url: u });
      if (error) return $('#lnE').textContent = error.message;
      pintar();
    };
    $('#lnG').onclick = guardar;
    el.querySelectorAll('[data-ed]').forEach((b) => b.onclick = () => { editId = Number(b.dataset.ed); $('#lnN').value = b.dataset.l; $('#lnU').value = b.dataset.u; $('#lnG').textContent = 'Guardar cambios'; $('#lnN').focus(); });
    el.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { if (!confirm('¿Quitar este enlace?')) return; const { error } = await sb.rpc('admin_link_delete', { p_id: Number(b.dataset.del) }); if (error) return alert(error.message); pintar(); });
  }

  async function vetos(el) {
    const { data, error } = await sb.from('vetoes').select('id,kind,barrio,reason,note,ends_at,lifted_at,store_id,courier_id,stores(name),zones(name)').order('starts_at', { ascending: false }).limit(100);
    if (error) throw error;
    const [zr] = await Promise.all([sb.from('zones').select('id,name').order('sort')]);
    const zs = zr.data || [];
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Crear veto de toda la plataforma</h3><div class="fila"><div><label>Qué vetar</label><select id="vk"><option value="barrio">Un barrio</option><option value="zone">Una zona</option></select></div>
      <div id="vbW"><label>Barrio</label><input id="vb" maxlength="80"></div><div id="vzW" hidden><label>Zona</label><select id="vz">${zs.map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join('')}</select></div>
      <div><label>Días</label><select id="vd"><option>3</option><option selected>7</option><option>15</option><option>30</option></select></div><div><label>Motivo</label><input id="vm" maxlength="200"></div><button id="vgo">Vetar</button></div></div>
      <div class="tw"><table><thead><tr><th>Alcance</th><th>Dónde</th><th>Motivo</th><th>Vence</th><th>Estado</th><th></th></tr></thead><tbody>` +
      ((data || []).map((v) => { const act = !v.lifted_at && new Date(v.ends_at) > new Date(); return `<tr><td>${esc(v.courier_id ? 'Repartidor' : v.store_id ? 'Comercio: ' + ((v.stores && v.stores.name) || '') : 'Toda la plataforma')}</td><td>${esc(v.kind === 'zone' ? 'Zona ' + ((v.zones && v.zones.name) || '') : 'Barrio ' + v.barrio)}</td><td>${esc(v.note || v.reason || '')}</td><td>${fecha(v.ends_at)}</td><td>${act ? 'Activo' : v.lifted_at ? 'Levantado' : 'Vencido'}</td><td>${act ? `<button class="gr" data-lift="${v.id}">Levantar</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="6" class="mut">Todavía no hay vetos.</td></tr>') + '</tbody></table></div>';
    $('#vk').onchange = () => { const z = $('#vk').value === 'zone'; $('#vzW').hidden = !z; $('#vbW').hidden = z; };
    $('#vgo').onclick = async () => {
      const z = $('#vk').value === 'zone';
      const { error: e } = await sb.rpc('create_veto', { p_kind: $('#vk').value, p_barrio: z ? null : $('#vb').value.trim(), p_zone: z ? $('#vz').value : null, p_reason: 'Otro', p_note: $('#vm').value.trim(), p_days: parseInt($('#vd').value, 10), p_order: null });
      if (e) return alert(e.message); pintar();
    };
    el.querySelectorAll('[data-lift]').forEach((b) => b.onclick = async () => { const { error: e } = await sb.rpc('lift_veto', { p_id: b.dataset.lift }); if (e) return alert(e.message); pintar(); });
  }

  async function zonas(el) {
    const [zr, br] = await Promise.all([sb.from('zones').select('id,name,sort').order('sort'), sb.from('barrios').select('id,name,zone_id,active').order('name')]);
    if (zr.error) throw zr.error;
    const zs = zr.data || [], bs = br.data || [];
    el.innerHTML = `<div class="card"><h3 style="margin-top:0">Agregar barrio</h3><div class="fila"><div><label>Zona</label><select id="zs">${zs.map((z) => `<option value="${z.id}">${esc(z.name)}</option>`).join('')}</select></div><div><label>Nombre del barrio</label><input id="zn" maxlength="80"></div><button id="zgo">Agregar</button></div></div>` +
      zs.map((z) => { const m = bs.filter((b) => b.zone_id === z.id); return `<div class="card"><details><summary><b>${esc(z.name)}</b> · ${m.length} barrios</summary>${m.map((b) => `<div class="row" style="padding:5px 0;border-bottom:1px solid #EEF2F4"><span>${esc(b.name)}${b.active ? '' : ' (desactivado)'}</span><button class="gr" data-bar="${b.id}" data-on="${b.active ? 1 : 0}">${b.active ? 'Desactivar' : 'Activar'}</button></div>`).join('')}</details></div>`; }).join('');
    $('#zgo').onclick = async () => { const n = $('#zn').value.trim(); if (!n) return; const { error } = await sb.from('barrios').insert({ zone_id: $('#zs').value, name: n }); if (error) return alert(error.message); pintar(); };
    el.querySelectorAll('[data-bar]').forEach((b) => b.onclick = async () => { const { error } = await sb.from('barrios').update({ active: b.dataset.on !== '1' }).eq('id', b.dataset.bar); if (error) return alert(error.message); pintar(); });
  }

  // se conecta al cargador de pestañas sin tocar su código
  // Tarjeta «Entrega grande (carro)» dentro de Ajustes
  async function tarjetaGrande() {
    const v = document.getElementById('vista'); if (!v || document.getElementById('gdCard')) return;
    const { data } = await sb.from('delivery_rates').select('key,amount').in('key', ['grande', 'grande_step', 'grande_requires_car']);
    const m = {}; (data || []).forEach((r) => { m[r.key] = r.amount; });
    const c = document.createElement('div');
    c.className = 'card'; c.id = 'gdCard'; c.style.maxWidth = '420px';
    c.innerHTML = `<h3 style="margin-top:0">Entrega grande (carro)</h3><label>Valor mínimo del domicilio (pesos, desde 25.000)</label><input id="gdMin" type="number" min="25000" step="1000" value="${m.grande ?? 25000}">
      <label>El cliente sube su oferta de a (pesos)</label><input id="gdStep" type="number" min="1000" step="1000" value="${m.grande_step ?? 5000}">
      <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="gdReq" style="width:auto"${m.grande_requires_car === 0 ? '' : ' checked'}> Mostrar «Grande» solo si hay un conductor de carro conectado</label>
      <p class="mut">Desde el mínimo, el cliente ofrece y el conductor de carro acepta o propone un valor mayor. El cliente decide. Lo que pase de la oferta se paga en efectivo al conductor y Cerquita retiene el 3 % del valor acordado.</p>
      <button id="gdGo">Guardar</button> <span id="gdMsg" class="mut"></span>`;
    v.appendChild(c);
    document.getElementById('gdGo').onclick = async () => {
      const msg = document.getElementById('gdMsg'); msg.textContent = '';
      const calls = [['grande', Number(document.getElementById('gdMin').value)], ['grande_step', Number(document.getElementById('gdStep').value)], ['grande_requires_car', document.getElementById('gdReq').checked ? 1 : 0]];
      for (const [k, a] of calls) { const { error } = await sb.rpc('admin_set_delivery_rate', { p_key: k, p_amount: a }); if (error) { msg.style.color = '#B3261E'; msg.textContent = error.message; return; } }
      msg.style.color = '#1b7f3b'; msg.textContent = 'Guardado.';
    };
  }

  const _cargar = cargar;
  cargar = async function (k) {
    await _cargar(k);
    if (k === 'ajustes') { try { await tarjetaGrande(); } catch (e) { /* no rompe Ajustes */ } return; }
    if (k !== 'centro') return;
    document.querySelectorAll('[data-cc]').forEach((b) => b.onclick = () => { ctl.sec = b.dataset.cc; pintar(); });
    pintar();
  };
})();
