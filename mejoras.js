// Mejoras del panel de administración: Pedidos (filtros, archivo, borrar cancelados) y Auditoría (por fecha, guardar).
// Se carga al final; reemplaza solo las vistas "pedidos" y "auditoria" y no toca las demás.
(function () {
  const css = document.createElement('style'); css.textContent = '#app>main{min-width:0}'; document.head.appendChild(css);
  const hoyBog = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  const restaDias = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - n); return x.toLocaleDateString('en-CA'); };
  const opt = (v, t, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(t)}</option>`;
  const bajar = (nombre, cols, rows) => {
    const t = [cols.map((c) => c[0]).join(',')].concat(rows.map((r) => cols.map((c) => '"' + String(c[1](r) ?? '').replace(/<[^>]*>/g, '').replace(/"/g, '""') + '"').join(','))).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv;charset=utf-8' })); a.download = nombre; a.click();
  };

  // ======================= PEDIDOS =======================
  const P = { dep: '', city: '', store: '', status: '', from: '', to: '', arch: false, q: '', rows: [], sel: new Set(), geo: [] };
  const COLS = [
    ['Fecha', (r) => fecha(r.created_at)], ['Departamento', (r) => esc(r.department)], ['Ciudad', (r) => esc(r.city)], ['Comercio', (r) => esc(r.store_name)],
    ['Cliente', (r) => esc(r.customer_email)], ['Repartidor', (r) => esc(r.courier_email || '—')], ['Estado', (r) => esc(ESTADO[r.status] || r.status)],
    ['Pago', (r) => (r.payment_method === 'cash' ? 'Efectivo' : 'Electrónico')], ['Productos', (r) => money(r.subtotal)],
    ['Domicilio', (r) => money(r.delivery_fee)], ['Comisión', (r) => money(r.commission_amount)], ['Total', (r) => money(r.total)],
  ];
  const visibles = () => {
    const q = P.q.toLowerCase();
    return P.rows.filter((r) => !q || `${r.store_name} ${r.customer_email} ${r.courier_email || ''} ${r.city}`.toLowerCase().includes(q));
  };
  async function traer() {
    P.rows = await rpc('admin_orders_v2', {
      p_dept: P.dep || null, p_city: P.city || null, p_store: P.store || null, p_status: P.status || null,
      p_from: P.from || null, p_to: P.to || null, p_archived: P.arch, p_limit: 1000,
    });
    P.sel = new Set();
  }
  function pintarTabla() {
    const rows = visibles();
    const todos = rows.length && rows.every((r) => P.sel.has(r.id));
    const cab = '<th><input type="checkbox" id="pdAll"' + (todos ? ' checked' : '') + ' aria-label="Elegir todos"></th>' + COLS.map((c) => `<th>${esc(c[0])}</th>`).join('');
    const filas = rows.map((r) => `<tr><td><input type="checkbox" data-pd="${r.id}"${P.sel.has(r.id) ? ' checked' : ''}></td>${COLS.map((c, i) => `<td>${i === 11 ? '<b>' + c[1](r) + '</b>' : c[1](r)}</td>`).join('')}</tr>`).join('');
    $('#pdTabla').innerHTML = rows.length ? `<div class="tw"><table><thead><tr>${cab}</tr></thead><tbody>${filas}</tbody></table></div>` : '<p class="mut">No hay pedidos con estos filtros.</p>';
    const n = P.sel.size;
    $('#pdSel').textContent = n ? n + ' seleccionado(s)' : 'Marca los pedidos que quieras archivar o borrar';
    $('#pdArch').disabled = !n; $('#pdDel').disabled = !n;
    $('#pdArch').textContent = P.arch ? 'Sacar del archivo' : 'Archivar seleccionados';
    $('#pdCont').textContent = rows.length + ' pedido(s)' + (P.rows.length >= 1000 ? ' (se muestran los 1000 más recientes: acota las fechas)' : '');
    const all = $('#pdAll'); if (all) all.onchange = () => { rows.forEach((r) => (all.checked ? P.sel.add(r.id) : P.sel.delete(r.id))); pintarTabla(); };
    document.querySelectorAll('[data-pd]').forEach((c) => { c.onchange = () => { c.checked ? P.sel.add(c.dataset.pd) : P.sel.delete(c.dataset.pd); const n2 = P.sel.size; $('#pdSel').textContent = n2 ? n2 + ' seleccionado(s)' : 'Marca los pedidos que quieras archivar o borrar'; $('#pdArch').disabled = !n2; $('#pdDel').disabled = !n2; }; });
  }
  function llenarGeo() {
    const d = P.geo.find((x) => x.department === P.dep);
    $('#pdDep').innerHTML = opt('', 'Todos los departamentos', !P.dep) + P.geo.map((x) => opt(x.department, x.department, x.department === P.dep)).join('');
    $('#pdCiu').innerHTML = opt('', d ? 'Todas las ciudades' : 'Elige un departamento', !P.city) + (d ? d.ciudades.map((c) => opt(c.id, c.name, c.id === P.city)).join('') : ''); $('#pdCiu').disabled = !d;
    const c = d && d.ciudades.find((x) => x.id === P.city);
    $('#pdCom').innerHTML = opt('', c ? 'Todos los comercios' : 'Elige una ciudad', !P.store) + (c ? c.stores.map((s) => opt(s.id, s.name, s.id === P.store)).join('') : ''); $('#pdCom').disabled = !c;
  }
  async function recargar() {
    try { await traer(); pintarTabla(); } catch (e) { aviso(e.message || String(e), true); }
  }
  function cablear() {
    llenarGeo();
    $('#pdDep').onchange = () => { P.dep = $('#pdDep').value; P.city = ''; P.store = ''; llenarGeo(); recargar(); };
    $('#pdCiu').onchange = () => { P.city = $('#pdCiu').value; P.store = ''; llenarGeo(); recargar(); };
    $('#pdCom').onchange = () => { P.store = $('#pdCom').value; recargar(); };
    $('#pdEst').onchange = () => { P.status = $('#pdEst').value; recargar(); };
    $('#pdD1').onchange = () => { P.from = $('#pdD1').value; recargar(); };
    $('#pdD2').onchange = () => { P.to = $('#pdD2').value; recargar(); };
    $('#pdQ').oninput = () => { P.q = $('#pdQ').value; pintarTabla(); };
    $('#pdVer').onclick = () => { P.arch = !P.arch; cargar('pedidos'); };
    $('#pdCsv').onclick = () => { const r = visibles(); if (!r.length) return aviso('No hay pedidos para guardar', true); bajar('pedidos-cerquita-' + hoyBog() + '.csv', COLS, r); aviso('Archivo descargado (ábrelo con Excel)'); };
    $('#pdArch').onclick = async () => {
      const ids = [...P.sel]; if (!ids.length) return;
      if (!confirm(P.arch ? '¿Sacar ' + ids.length + ' pedido(s) del archivo?' : '¿Archivar ' + ids.length + ' pedido(s)? Dejan de salir en esta lista pero se conservan, y siguen contando en Dinero y Métricas.')) return;
      try { await rpc('admin_orders_archive', { p_ids: ids, p_on: !P.arch }); aviso(P.arch ? 'Pedidos sacados del archivo' : 'Pedidos archivados'); await recargar(); } catch (e) { aviso(e.message || String(e), true); }
    };
    $('#pdDel').onclick = async () => {
      const ids = [...P.sel]; if (!ids.length) return;
      const cancel = P.rows.filter((r) => P.sel.has(r.id) && r.status === 'cancelled').length;
      if (!cancel) return aviso('Solo se pueden borrar pedidos CANCELADOS. Los demás se archivan.', true);
      const t = prompt('Se borrarán para siempre los pedidos CANCELADOS que no tengan movimientos de dinero (' + cancel + ' de los ' + ids.length + ' marcados). Escribe BORRAR para confirmar:');
      if (t === null) return;
      if (t.trim().toUpperCase() !== 'BORRAR') return aviso('No se borró nada: debes escribir BORRAR', true);
      try {
        const r = await rpc('admin_orders_delete', { p_ids: ids });
        aviso(r.borrados + ' pedido(s) borrado(s)' + (r.bloqueados ? '. ' + r.bloqueados + ' no se pueden borrar (no están cancelados o ya movieron dinero): archívalos.' : ''));
        await recargar();
      } catch (e) { aviso(e.message || String(e), true); }
    };
    $('#pdViejos').onclick = async () => {
      const lim = $('#pdLim').value; if (!lim) return aviso('Elige la fecha límite', true);
      if (lim >= hoyBog()) return aviso('Elige una fecha anterior a hoy', true);
      try {
        const rows = (await rpc('admin_orders_v2', { p_to: restaDias(lim, 0), p_archived: false, p_limit: 2000 })).filter((r) => r.status === 'delivered' || r.status === 'cancelled');
        if (!rows.length) return aviso('No hay pedidos entregados o cancelados hasta esa fecha.', true);
        if (!confirm('Se descargarán a Excel y se archivarán ' + rows.length + ' pedidos entregados o cancelados hasta el ' + lim + '. ¿Continuar?')) return;
        bajar('pedidos-antiguos-hasta-' + lim + '.csv', COLS, rows);
        await rpc('admin_orders_archive', { p_ids: rows.map((r) => r.id), p_on: true });
        aviso(rows.length + ' pedidos guardados en el archivo y archivados'); await recargar();
      } catch (e) { aviso(e.message || String(e), true); }
    };
    pintarTabla();
  }
  VISTAS.pedidos = async () => {
    P.geo = await rpc('admin_geo_filters'); await traer();
    setTimeout(cablear, 0);
    return `<h2>Pedidos${P.arch ? ' archivados' : ''}</h2>
<div class="card" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">
 <div><label>Departamento</label><select id="pdDep" style="min-width:190px"></select></div>
 <div><label>Ciudad</label><select id="pdCiu" style="min-width:190px"></select></div>
 <div><label>Comercio</label><select id="pdCom" style="min-width:230px"></select></div>
 <div><label>Estado</label><select id="pdEst"><option value="">Todos</option>${Object.entries(ESTADO).map(([k, v]) => opt(k, v, k === P.status)).join('')}</select></div>
 <div><label>Desde</label><input type="date" id="pdD1" value="${P.from}"></div>
 <div><label>Hasta</label><input type="date" id="pdD2" value="${P.to}"></div>
 <div><label>Buscar</label><input id="pdQ" placeholder="Comercio o correo…" value="${esc(P.q)}"></div>
</div>
<div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
 <span class="mut" id="pdCont"></span> <span class="mut">·</span> <span class="mut" id="pdSel"></span>
 <span style="flex:1"></span>
 <button class="gr" id="pdCsv">Guardar en Excel (CSV)</button>
 <button id="pdArch" disabled>Archivar seleccionados</button>
 <button class="rj" id="pdDel" disabled>Borrar cancelados marcados</button>
 <button class="gr" id="pdVer">${P.arch ? '← Volver a los pedidos' : 'Ver archivados'}</button>
</div>
${P.arch ? '' : `<div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b>Guardar los pedidos antiguos:</b> <span class="mut">descarga a Excel y archiva los entregados y cancelados hasta el</span> <input type="date" id="pdLim" value="${restaDias(hoyBog(), 90)}"> <button id="pdViejos">Guardar y archivar</button></div>`}
<p class="mut">Archivar solo esconde el pedido de esta lista: se conserva y sigue contando en Dinero y Métricas. Borrar solo funciona con pedidos cancelados que no movieron dinero.</p>
<div id="pdTabla"></div>`;
  };

  // ======================= AUDITORÍA =======================
  const AU = { per: 'rec', from: '', to: '', accion: '', resumen: null, rows: [] };
  const rango = () => {
    if (AU.per === 'rec') return [restaDias(hoyBog(), 90), null];
    if (AU.per === 'rng') return [AU.from || null, AU.to || null];
    const [y, m] = AU.per.slice(2).split('-').map(Number);
    const fin = new Date(y, m, 0).getDate();
    return [`${y}-${String(m).padStart(2, '0')}-01`, `${y}-${String(m).padStart(2, '0')}-${String(fin).padStart(2, '0')}`];
  };
  const COLS_AUD = [
    ['Fecha', (r) => fecha(r.at)], ['Quién', (r) => esc(r.actor_email || 'Sistema')], ['Acción', (r) => `<b>${esc(AUD[r.action] || r.action)}</b>`],
    ['Entidad', (r) => esc(r.entity || '')], ['Detalle', (r) => `<span class="mut">${esc(JSON.stringify(r.detail || {}).slice(0, 160))}</span>`],
  ];
  async function traerAud() {
    const [d, h] = rango();
    AU.rows = await rpc('admin_audit_list', { p_from: d, p_to: h, p_action: AU.accion || null, p_limit: 2000 });
    $('#auTabla').innerHTML = tabla(COLS_AUD, AU.rows, 'No hay movimientos en este periodo.');
    $('#auCont').textContent = AU.rows.length + ' movimiento(s)' + (AU.rows.length >= 2000 ? ' (los 2000 más recientes del periodo)' : '');
  }
  function cablearAud() {
    $('#auPer').onchange = () => { AU.per = $('#auPer').value; $('#auRng').hidden = AU.per !== 'rng'; traerAud().catch((e) => aviso(e.message, true)); };
    $('#auD1').onchange = () => { AU.from = $('#auD1').value; traerAud().catch((e) => aviso(e.message, true)); };
    $('#auD2').onchange = () => { AU.to = $('#auD2').value; traerAud().catch((e) => aviso(e.message, true)); };
    $('#auAcc').onchange = () => { AU.accion = $('#auAcc').value; traerAud().catch((e) => aviso(e.message, true)); };
    $('#auGuardar').onclick = () => { if (!AU.rows.length) return aviso('No hay movimientos para guardar', true); bajar('auditoria-cerquita-' + (AU.per === 'rec' ? 'ultimos-90-dias' : AU.per === 'rng' ? 'rango' : AU.per.slice(2)) + '.csv', [['Fecha', (r) => fecha(r.at)], ['Quién', (r) => r.actor_email || 'Sistema'], ['Acción', (r) => AUD[r.action] || r.action], ['Entidad', (r) => r.entity || ''], ['Detalle', (r) => JSON.stringify(r.detail || {})]], AU.rows); aviso('Archivo descargado (ábrelo con Excel)'); };
    traerAud().catch((e) => aviso(e.message, true));
  }
  VISTAS.auditoria = async () => {
    AU.resumen = await rpc('admin_audit_summary');
    const s = AU.resumen;
    const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const nom = (m) => MES[Number(m.slice(5)) - 1] + ' ' + m.slice(0, 4);
    setTimeout(cablearAud, 0);
    return `<h2>Auditoría</h2>
<div class="card"><b>Registro de todo lo importante que pasa en la plataforma</b> <span class="mut">(quién cambió qué y cuándo).</span>
<div class="mut" style="margin-top:4px">${s.total} movimientos guardados${s.oldest ? ' desde el ' + fecha(s.oldest).split(',')[0] : ''}. Lo de más de 90 días se guarda solo en el archivo: lo ves eligiendo el mes. La auditoría no se puede borrar: es la prueba de quién hizo qué.</div></div>
<div class="card" style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">
 <div><label>Periodo</label><select id="auPer" style="min-width:230px">${opt('rec', 'Últimos 90 días', AU.per === 'rec')}${s.months.map((m) => opt('m:' + m.m, 'Archivo · ' + nom(m.m) + ' (' + m.n + ')', AU.per === 'm:' + m.m)).join('')}${opt('rng', 'Elegir fechas…', AU.per === 'rng')}</select></div>
 <div id="auRng" style="display:flex;gap:10px"${AU.per === 'rng' ? '' : ' hidden'}><div><label>Desde</label><input type="date" id="auD1" value="${AU.from}"></div><div><label>Hasta</label><input type="date" id="auD2" value="${AU.to}"></div></div>
 <div><label>Tipo de movimiento</label><select id="auAcc" style="min-width:230px">${opt('', 'Todos', !AU.accion)}${s.actions.map((a) => opt(a, AUD[a] || a, a === AU.accion)).join('')}</select></div>
 <button id="auGuardar">Guardar en Excel (CSV)</button> <span class="mut" id="auCont"></span>
</div>
<div id="auTabla"><p class="mut">Cargando…</p></div>`;
  };
  // ======================= CIUDADES (pestaña propia) =======================
  (function () {
    const i = TABS.findIndex((t) => t[0] === 'ajustes');
    if (!TABS.some((x) => x[0] === 'ciudades')) TABS.splice(i < 0 ? TABS.length : i, 0, ['ciudades', 'Ciudades']);
    ICONOS.ciudades = 'ti-map-pin';
    // Si el menú ya se dibujó antes de cargar este archivo, se agrega el enlace a mano.
    const nav = document.getElementById('tabs');
    if (nav && nav.children.length && !nav.querySelector('[data-t="ciudades"]')) {
      const a = document.createElement('a'); a.dataset.t = 'ciudades';
      a.innerHTML = '<i class="ti ti-map-pin ic"></i><span>Municipios</span>';
      a.onclick = () => window.cargar('ciudades');
      const ref = nav.querySelector('[data-t="ajustes"]'); nav.insertBefore(a, ref);
    }
    VISTAS.ciudades = async () => '<h2>Municipios</h2><div id="ciuBox"><p class="mut">Cargando…</p></div>';
  })();
})();
