const sb = supabase.createClient('https://rlaxqsuxemawtiizvicq.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJsYXhxc3V4ZW1hd3RpaXp2aWNxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA3NzI1MjIsImV4cCI6MjEwNjM0ODUyMn0.Ksk2OUtHzACWDOpl6FD26zmR-hnJfiPZCotQCGMpb0Y');
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + Number(n || 0).toLocaleString('es-CO');
const fecha = (d) => d ? new Date(d).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'short', timeStyle: 'short' }) : '—';
const ESTADO = { awaiting_payment: 'Esperando pago', pending: 'Pendiente', preparing: 'En preparación', ready: 'Listo para recoger', on_way: 'En camino', delivered: 'Entregado', cancelled: 'Cancelado' };
const ROL = { cliente: 'Cliente', comercio: 'Comercio', repartidor: 'Repartidor', admin: 'Administrador' };
const MOTIVO = { missing_item: 'Falta un producto', bad_condition: 'Mal estado', wrong_order: 'Pedido equivocado', not_received: 'No le llegó', other: 'Otro' };
const AUD = {
  payment_created: 'Pago creado', payment_approved: 'Pago aprobado (Wompi)', payment_declined: 'Pago rechazado', payment_failed: 'Pago fallido', payment_cancelled: 'Pago anulado',
  payment_amount_mismatch: 'El monto no coincide', payment_event_after_approved: 'Aviso posterior a pago aprobado', payment_approved_after_cancel: 'Pago recibido de un pedido cancelado',
  order_delivered_ledger: 'Pedido entregado: dinero registrado', order_cancelled: 'Pedido cancelado', settlement_created: 'Liquidación creada', settlement_approved: 'Liquidación aprobada',
  payout_paid: 'Pago al beneficiario confirmado', settlement_closed: 'Liquidación cerrada', settlement_cancelled: 'Liquidación cancelada', refund_confirmed: 'Reembolso confirmado',
  claim_created: 'Reclamo creado', claim_approved: 'Reclamo aprobado', claim_rejected: 'Reclamo rechazado', settings_changed: 'Tarifas o reglas cambiadas',
  admin_role_assigned: 'Rol de administrador asignado', account_deleted: 'Cuenta eliminada', terms_accepted: 'Términos aceptados',
};
let tabActual = 'resumen';
const cache = {};

function aviso(t, mal) {
  const a = $('#aviso'); a.textContent = t; a.className = 'aviso ' + (mal ? 'mal' : 'ok'); a.hidden = false;
  clearTimeout(aviso.t); aviso.t = setTimeout(() => { a.hidden = true; }, 4500);
}
async function rpc(n, a) { const { data, error } = await sb.rpc(n, a); if (error) throw error; return data; }
const tabla = (cols, rows, vacio) => rows && rows.length
  ? `<div class="tw"><table><thead><tr>${cols.map((c) => `<th>${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td>${c[1](r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
  : `<p class="mut">${vacio || 'Sin datos.'}</p>`;
const kpi = (t, v, s) => `<div class="kpi"><div class="v">${v}</div><div class="t">${esc(t)}</div>${s ? `<div class="s">${esc(s)}</div>` : ''}</div>`;
const quien = (x) => esc(x.name && x.name.trim() ? `${x.name} (${x.email || ''})` : x.email || '—');

function barras(rows) {
  const max = Math.max(1, ...rows.map((r) => Number(r.sales)));
  const w = 700, h = 170, bw = w / rows.length;
  return `<div class="tw" style="padding:12px"><svg viewBox="0 0 ${w} ${h + 26}" width="100%">${rows.map((r, i) => {
    const bh = Math.round((Number(r.sales) / max) * h), d = String(r.day);
    return `<g><title>${esc(d)}: ${money(r.sales)} · ${r.orders} pedidos</title><rect x="${i * bw + 6}" y="${h - bh}" width="${bw - 12}" height="${bh}" rx="4" fill="#1DB954"/><text x="${i * bw + bw / 2}" y="${h + 16}" text-anchor="middle" font-size="10" fill="#667">${d.slice(8, 10)}/${d.slice(5, 7)}</text></g>`;
  }).join('')}</svg></div>`;
}
function csv(nombre, cols, rows) {
  const t = [cols.map((c) => c[0]).join(',')].concat(rows.map((r) => cols.map((c) => '"' + String(c[1](r) ?? '').replace(/"/g, '""') + '"').join(','))).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv;charset=utf-8' })); a.download = nombre; a.click();
}
const COLS_PED = [
  ['Fecha', (r) => fecha(r.created_at)], ['Comercio', (r) => esc(r.store_name)], ['Cliente', (r) => esc(r.customer_email)],
  ['Repartidor', (r) => esc(r.courier_email || '—')], ['Estado', (r) => esc(ESTADO[r.status] || r.status)],
  ['Pago', (r) => (r.payment_method === 'cash' ? 'Efectivo' : 'Electrónico')], ['Productos', (r) => money(r.subtotal)],
  ['Domicilio', (r) => money(r.delivery_fee)], ['Comisión', (r) => money(r.commission_amount)], ['Total', (r) => `<b>${money(r.total)}</b>`],
];
function filtrarPedidos() {
  const q = ($('#q') ? $('#q').value : '').toLowerCase(), e = $('#fe') ? $('#fe').value : '';
  return (cache.pedidos || []).filter((r) => (!e || r.status === e) && (!q || `${r.store_name} ${r.customer_email} ${r.courier_email || ''}`.toLowerCase().includes(q)));
}

const VISTAS = {
  async pagos() { return PagosAdmin.html(); },
  async resumen() {
    const [s, dias, est, notas, cl, pq, pn] = await Promise.all([rpc('admin_summary'), rpc('admin_daily_sales', { p_days: 14 }), rpc('admin_status_counts'), rpc('admin_ratings').catch(() => []), rpc('admin_claims').catch(() => []), rpc('admin_payout_queue').catch(() => null), rpc('admin_panic_list').catch(() => [])]);
    if (!s) throw new Error('Esta cuenta no es administradora.');
    const tot = dias.reduce((a, d) => a + Number(d.sales), 0), n = dias.reduce((a, d) => a + Number(d.orders), 0);
    const hoy = dias[dias.length - 1], ayer = dias[dias.length - 2];
    const delta = (a, b) => { if (!b || Number(b) === 0) return a > 0 ? '<div class="dl up">▲ nuevo vs ayer</div>' : '<div class="dl eq">= igual que ayer</div>'; const d = Math.round(((a - b) / b) * 100); return `<div class="dl ${d > 0 ? 'up' : d < 0 ? 'dn' : 'eq'}">${d > 0 ? '▲' : d < 0 ? '▼' : '='} ${Math.abs(d)}% vs ayer</div>`; };
    const dk = (ic, cl2, t, v, sub, extra) => `<div class="dkc"><div class="bd ${cl2}"><i class="ti ${ic}"></i></div><div><div class="v">${v}</div><div class="t">${esc(t)}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ''}${extra || ''}</div></div>`;
    const sol = pq ? (pq.solicitudes || []).filter((x) => x.status === 'SOLICITADA').length : 0;
    const cta = pq ? (pq.cuentas || []).filter((x) => x.status === 'PENDIENTE').length : 0;
    const abiertos = (cl || []).filter((c) => c.status === 'OPEN').length;
    const alertas = (notas || []).filter((x) => x.alerta).length;
    const panico = (pn || []).filter((x) => x.status === 'ACTIVA').length;
    const item = (ic, txt, num, k, sub, rj) => `<div class="at${rj ? ' rj' : ''}" data-a="ir" data-k="${k}"${sub ? ` data-sub="${sub}"` : ''}><i class="ti ${ic} ic"></i><span>${esc(txt)}</span><span class="n">${num}</span></div>`;
    const lista = [
      panico ? item('ti-alert-triangle', 'Alertas de pánico activas', panico, 'sos', '', true) : '',
      sol ? item('ti-cash', 'Solicitudes de pago por revisar', sol, 'pagos', 'pend') : '',
      cta ? item('ti-id', 'Cuentas por verificar', cta, 'pagos', 'cta') : '',
      abiertos ? item('ti-message-report', 'Reclamos abiertos', abiertos, 'reclamos') : '',
      alertas ? item('ti-star-off', 'Calificaciones con alerta', alertas, 'gente') : '',
    ].join('');
    return `<div class="dh"><h2>Resumen</h2><span class="f">Hoy: ${money(hoy ? hoy.sales : 0)} · ${hoy ? hoy.orders : 0} pedidos</span></div>
<div class="dk">${dk('ti-coin', 'g1', 'Ingresos de Cerquita', money(s.cerquita_revenue))}${dk('ti-chart-line', 'g2', 'Ventas totales', money(s.sales_total), '', hoy ? delta(Number(hoy.sales), ayer ? Number(ayer.sales) : 0) : '')}${dk('ti-package', 'g1', 'Pedidos entregados', s.orders_delivered, '', hoy ? delta(Number(hoy.orders), ayer ? Number(ayer.orders) : 0) : '')}${dk('ti-motorbike', 'g3', 'Efectivo en la calle', money(s.cash_pending), 'por conciliar con repartidores')}${dk('ti-user-dollar', 'g4', 'Por pagar a repartidores', money(s.couriers_pending))}${dk('ti-building-store', 'g4', 'Por pagar a comercios', money(s.merchants_pending))}</div>
<div class="dg"><div class="dp"><h3>Ventas de los últimos 14 días <small class="h">(${money(tot)} · ${n} pedidos)</small></h3>${barras(dias)}</div>
<div class="dp"><h3>Requiere tu atención</h3>${lista || '<div class="at ok"><i class="ti ti-circle-check ic"></i><span>Todo al día. No hay nada pendiente.</span></div>'}</div></div>
<div class="dg"><div class="dp"><h3>Calificaciones <small class="h">(⚠ = menor a 3,5, solo es un aviso)</small></h3><div class="chips">${(notas || []).length ? notas.slice().sort((a, b) => (b.alerta ? 1 : 0) - (a.alerta ? 1 : 0) || (a.stars ?? 9) - (b.stars ?? 9)).map((n) => `<span class="chip"${n.alerta ? ' style="color:#D32F2F"' : ''}>${n.kind === 'repartidor' ? '🛵' : '🏪'} ${esc(n.name)}: <b>${n.stars ? String(n.stars).replace('.', ',') + ' ★' : 'Nuevo'}</b> (${n.rating_count})${n.alerta ? ' ⚠' : ''}</span>`).join('') : '<span class="mut">Aún no hay calificaciones.</span>'}</div></div>
<div class="dp"><h3>Pedidos por estado</h3><div class="chips">${est.length ? est.map((e) => `<span class="chip">${esc(ESTADO[e.status] || e.status)}: <b>${e.n}</b></span>`).join('') : '<span class="mut">Sin pedidos todavía.</span>'}</div></div></div>`;
  },
  async pedidos() {
    cache.pedidos = await rpc('admin_orders', { p_limit: 300 });
    return `<h2>Pedidos <small class="h">(los 300 más recientes)</small></h2><div class="barra"><input id="q" placeholder="Buscar comercio o correo…"><select id="fe"><option value="">Todos los estados</option>${Object.entries(ESTADO).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select><button class="nv" data-a="csvPedidos">Descargar CSV</button></div><div id="tp">${tabla(COLS_PED, cache.pedidos)}</div>`;
  },
  async dinero() {
    const [pend, sets, refs] = await Promise.all([rpc('admin_pending'), rpc('admin_settlements'), rpc('admin_refunds')]);
    const rp = refs.filter((r) => r.status === 'PENDING');
    const acc = (x) => {
      let h = '';
      if (x.status === 'CALCULADA') h = `<button data-a="aprobar" data-id="${x.id}">Aprobar</button> <button class="rj" data-a="cancelarLiq" data-id="${x.id}">Cancelar</button>`;
      if (x.status === 'APROBADA') {
        if (x.payout_status === 'PENDING') h += `<button data-a="pagar" data-p="${x.payout_id}">Confirmar pago</button> `;
        if (Number(x.net_amount) <= 0) h += `<button data-a="cerrar" data-id="${x.id}">Cerrar (efectivo recibido)</button> `;
        h += `<button class="rj" data-a="cancelarLiq" data-id="${x.id}">Cancelar</button>`;
      }
      return h;
    };
    return `<h2>Dinero</h2><div class="card fila"><div><label>Referencia del pago o comprobante (opcional)</label><input id="ref" placeholder="Ej: transferencia 0001"></div><span class="mut">Se usa al confirmar pagos, cerrar liquidaciones y confirmar reembolsos.</span></div>
<h3>Pendiente por liquidar</h3>${tabla([
      ['Persona', (r) => quien(r)], ['Rol', (r) => esc(ROL[r.role] || r.role)],
      ['Ganancias o ventas', (r) => money(r.role === 'repartidor' ? r.earnings_pending : r.merchant_pending)], ['Efectivo pendiente', (r) => money(r.cash_pending)],
      ['Neto', (r) => `<b>${money(r.role === 'repartidor' ? Number(r.earnings_pending) - Number(r.cash_pending) : r.merchant_pending)}</b>`],
      ['', (r) => `<button data-a="liq" data-id="${r.party_id}" data-t="${r.role === 'repartidor' ? 'courier' : 'merchant'}">Crear liquidación</button>`],
    ], pend, 'No hay movimientos pendientes por liquidar.')}
<h3>Reembolsos pendientes</h3>${tabla([
      ['Fecha', (r) => fecha(r.created_at)], ['Cliente', (r) => esc(r.email)], ['Monto', (r) => `<b>${money(r.amount)}</b>`], ['Motivo', (r) => esc(r.reason)], ['Referencia Wompi', (r) => esc(r.reference)],
      ['', (r) => `<button data-a="reembolso" data-id="${r.id}">Ya reembolsé: confirmar</button>`],
    ], rp, 'No hay reembolsos pendientes.')}
<h3>Liquidaciones</h3>${tabla([
      ['Fecha', (r) => fecha(r.created_at)], ['Persona', (r) => quien(r)], ['Tipo', (r) => (r.party_type === 'courier' ? 'Repartidor' : 'Comercio')],
      ['Bruto', (r) => money(r.gross_amount)], ['Efectivo', (r) => money(r.cash_applied)], ['Neto', (r) => `<b>${money(r.net_amount)}</b>`], ['Estado', (r) => esc(r.status)], ['', acc],
    ], sets, 'Aún no hay liquidaciones.')}`;
  },
  async reclamos() {
    const cl = await rpc('admin_claims');
    if (!cl.length) return '<h2>Reclamos</h2><p class="mut">No hay reclamos.</p>';
    return `<h2>Reclamos</h2>${cl.map((c) => `<div class="card"><div class="fila" style="justify-content:space-between"><b>${esc(MOTIVO[c.reason] || c.reason)}</b><span>${c.status === 'OPEN' ? '🟠 ABIERTO' : c.status === 'APPROVED' ? '🟢 APROBADO' : '⚪ RECHAZADO'}</span></div>
<p>${esc(c.store_name)} · cliente ${esc(c.email)} · pedido ${money(c.order_total)}${c.courier_email ? ' · repartidor ' + esc(c.courier_email) : ''}</p>${c.description ? `<p>“${esc(c.description)}”</p>` : ''}<p class="mut">${fecha(c.created_at)}</p>
${c.status !== 'OPEN' ? `<p class="mut">Reembolso ${money(c.refund_amount)} · asume: ${esc(c.fault)}${c.admin_note ? ' · ' + esc(c.admin_note) : ''}</p>` : `<div class="fila">
<div><label>Valor a reembolsar (0 = rechazar)</label><input id="m-${c.id}" type="number" min="0" max="${c.order_total}" value="${c.order_total}"></div>
<div><label>¿Quién asume el costo?</label><select id="f-${c.id}"><option value="merchant">Comercio</option><option value="courier">Repartidor</option><option value="cerquita">Cerquita</option></select></div>
<div><label>Nota</label><input id="n-${c.id}" placeholder="Opcional"></div><button data-a="resolver" data-id="${c.id}">Guardar decisión</button></div>`}</div>`).join('')}`;
  },
  async gente() {
    const [us, st] = await Promise.all([rpc('admin_users'), rpc('admin_stores')]);
    return `<h2>Usuarios <small class="h">(${us.length})</small></h2>${tabla([
      ['Correo', (r) => esc(r.email || '(eliminado)')], ['Nombre', (r) => esc(r.name)], ['Rol', (r) => esc(ROL[r.role] || r.role)], ['Creado', (r) => fecha(r.created_at)], ['Último ingreso', (r) => fecha(r.last_sign_in_at)], ['Estado', (r) => (r.deleted_at ? 'Eliminada' : 'Activa')],
    ], us)}<h3>Comercios <small class="h">(${st.length})</small></h3>${tabla([
      ['Nombre', (r) => esc(r.name)], ['Categoría', (r) => esc(r.category)], ['Dueño', (r) => esc(r.owner_email || '—')], ['Abierto', (r) => (r.is_open ? 'Sí' : 'No')], ['Productos', (r) => r.products], ['Pedidos', (r) => r.orders], ['Calificación', (r) => (r.rating ? '★ ' + r.rating : '—')], ['Estado', (r) => (r.deleted_at ? 'Eliminado' : 'Activo')],
    ], st)}`;
  },
  async ajustes() {
    const { data: f, error } = await sb.from('finance_settings').select('*').eq('id', 1).maybeSingle();
    if (error) throw error;
    return `<h2>Ajustes</h2><div class="card"><h3 style="margin-top:0">Tarifas, domicilio por distancia, recargos y reglas de pagos</h3>
<p class="mut">Todo lo que es plata (comisiones, domicilio, recargos y reglas para reclamar dinero) está en Pagos.</p>
<button data-a="irTarifas">Abrir Pagos › Tarifas y reglas</button></div>
<div class="card"><h3 style="margin-top:0">Reglas de cancelación</h3><div class="fila">
<div><label>Minutos para que el comercio acepte</label><input id="s-acc" type="number" value="${esc(f.accept_timeout_minutes)}"></div>
<div><label>Minutos para completar el pago</label><input id="s-pay" type="number" value="${esc(f.payment_timeout_minutes)}"></div>
<div><label>Minutos para conseguir repartidor</label><input id="s-cou" type="number" value="${esc(f.courier_timeout_minutes)}"></div>
<div><label>Minutos de gracia tras aceptar</label><input id="s-gra" type="number" value="${esc(f.cancel_grace_minutes)}"></div>
<div><label>El cliente cancela tras aceptar</label><select id="s-aft"><option value="false" ${f.client_cancel_after_accept ? '' : 'selected'}>No</option><option value="true" ${f.client_cancel_after_accept ? 'selected' : ''}>Sí</option></select></div>
<button data-a="reglas">Guardar reglas</button></div></div>
${await seguridadCard()}
<div class="card" id="cuentaCard"><h3 style="margin-top:0">Mi cuenta de administrador</h3>
<p>Estás entrando como: <b>${esc(((await sb.auth.getUser()).data.user || {}).email || '')}</b></p>
<div style="max-width:380px">
<label>1. Tu contraseña de ahora</label><input id="c-act" type="password" autocomplete="current-password">
<label>2. Correo nuevo <span class="mut">(déjalo vacío si no lo quieres cambiar)</span></label><input id="c-mail" type="email" placeholder="nuevo@correo.com" autocomplete="off">
<label>3. Contraseña nueva <span class="mut">(déjala vacía si no la quieres cambiar)</span></label><input id="c-n1" type="password" autocomplete="new-password">
<button data-a="cuentaCambiar" style="margin-top:10px">Guardar cambios</button></div>
<div id="cuentaRes"></div>
</div>
<div id="ajExtra" style="margin-top:14px"></div>`;
  },
  async auditoria() {
    const { data, error } = await sb.from('audit_log').select('*').order('id', { ascending: false }).limit(200);
    if (error) throw error;
    return `<h2>Auditoría <small class="h">(últimos 200 movimientos)</small></h2>${tabla([
      ['Fecha', (r) => fecha(r.at)], ['Acción', (r) => `<b>${esc(AUD[r.action] || r.action)}</b>`], ['Entidad', (r) => esc(r.entity || '')], ['Detalle', (r) => `<span class="mut">${esc(JSON.stringify(r.detail || {}).slice(0, 140))}</span>`],
    ], data || [])}`;
  },
};
const ICONOS = { resumen: 'ti-layout-dashboard', pedidos: 'ti-shopping-cart', dinero: 'ti-coin', pagos: 'ti-wallet', metricas: 'ti-chart-bar', reclamos: 'ti-message-report', gente: 'ti-users', ajustes: 'ti-settings', auditoria: 'ti-shield-check' };
const TABS = [['resumen', 'Resumen'], ['pedidos', 'Pedidos'], ['dinero', 'Dinero'], ['pagos', 'Pagos'], ['metricas', 'Métricas'], ['reclamos', 'Reclamos'], ['gente', 'Usuarios y comercios'], ['ajustes', 'Ajustes'], ['auditoria', 'Auditoría']];

function irA(k) { cargar(k); }
async function seguridadCard() {
  const { data } = await sb.auth.mfa.listFactors();
  const ver = ((data && data.totp) || []).filter((x) => x.status === 'verified');
  if (ver.length) return `<div class="card"><h3 style="margin-top:0">Seguridad de mi cuenta</h3><p>Verificación en dos pasos: <b style="color:#0E8F5B">ACTIVADA</b></p><p class="mut">Al entrar al panel te pedimos el código de 6 números de tu app Google Authenticator.</p><button data-a="dp2Quitar" data-f="${ver[0].id}" style="background:#E3EAEE;color:#1b2a33">Desactivar</button></div>`;
  return `<div class="card"><h3 style="margin-top:0">Seguridad de mi cuenta</h3><p>Verificación en dos pasos: <b style="color:#B45309">NO activada</b></p><p class="mut">Protege tu cuenta con un código de 6 números que cambia cada 30 segundos.</p><div id="dp2Area"><button data-a="dp2Activar">Activar verificación en dos pasos</button></div></div>`;
}
async function cargar(k) {
  tabActual = k;
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a.dataset.t === k));
  const v = $('#vista'); v.innerHTML = '<p class="mut">Cargando…</p>';
  try { v.innerHTML = await VISTAS[k](); if (k === 'pagos') { PagosAdmin.bind(); PagosAdmin.init(); } else if (k === 'ajustes') { PagosAdmin.mount('ajExtra', ['sello', 'puntos', 'cuadrantes'], true, []); } else if (k === 'ciudades') { PagosAdmin.mount('ciuBox', ['ciudades'], false); } } catch (e) { v.innerHTML = `<p class="err">${esc(e.message || e)}</p>`; }
}
async function hacer(p, ok) {
  try { await p; aviso(ok); await cargar(tabActual); } catch (e) { aviso(e.message || String(e), true); }
}
const refTxt = () => ($('#ref') && $('#ref').value.trim()) || 'manual';
const A = {
  csvPedidos() { csv('pedidos-cerquita.csv', COLS_PED.map((c) => [c[0], (r) => String(c[1](r)).replace(/<[^>]*>/g, '')]), filtrarPedidos()); },
  liq(d) { if (confirm('¿Crear la liquidación de esta persona?')) hacer(rpc('create_settlement', { p_party: d.id, p_type: d.t }), 'Liquidación creada'); },
  aprobar(d) { if (confirm('¿Aprobar esta liquidación?')) hacer(rpc('approve_settlement', { p_id: d.id }), 'Liquidación aprobada'); },
  cancelarLiq(d) { if (confirm('¿Cancelar esta liquidación? Los movimientos quedan libres para liquidarse otra vez.')) hacer(rpc('cancel_settlement', { p_id: d.id }), 'Liquidación cancelada'); },
  pagar(d) { if (confirm('¿Confirmas que el pago ya se hizo?')) hacer(rpc('confirm_payout', { p_payout: d.p, p_ref: refTxt() }), 'Pago confirmado'); },
  cerrar(d) { if (confirm('¿Confirmas que ya recibiste el efectivo?')) hacer(rpc('close_settlement', { p_id: d.id, p_ref: refTxt() }), 'Liquidación cerrada'); },
  reembolso(d) { if (confirm('¿Confirmas que ya devolviste este dinero al cliente?')) hacer(rpc('confirm_refund', { p_refund: d.id, p_ref: refTxt() }), 'Reembolso registrado'); },
  resolver(d) {
    const m = parseInt($('#m-' + d.id).value, 10) || 0;
    if (!confirm(m > 0 ? `¿Aprobar un reembolso de ${money(m)}?` : '¿Rechazar este reclamo?')) return;
    hacer(rpc('resolve_claim', { p_claim: d.id, p_refund: m, p_fault: m > 0 ? $('#f-' + d.id).value : 'none', p_note: $('#n-' + d.id).value.trim() || null }), 'Decisión guardada');
  },
  async cuentaCambiar() {
    const act = $('#c-act').value, mail = $('#c-mail').value.trim(), pw = $('#c-n1').value;
    if (!act) return aviso('Escribe tu contraseña de ahora', true);
    if (!mail && !pw) return aviso('Escribe el correo nuevo, la contraseña nueva, o los dos', true);
    if (mail && !/^\S+@\S+\.\S+$/.test(mail)) return aviso('Escribe un correo nuevo válido', true);
    if (pw && pw.length < 8) return aviso('La contraseña nueva debe tener al menos 8 caracteres', true);
    if (!confirm('¿Cambiar tus datos de administrador?')) return;
    try {
      const cur = ((await sb.auth.getUser()).data.user || {}).email || '';
      await rpc('admin_change_my_credentials', { p_email_actual: '', p_password_actual: act, p_email_nuevo: mail, p_password_nueva: pw });
      PagosAdmin.stop();
      $('#cuentaRes').innerHTML = `<div class="card" style="background:#E8F7EE;margin-top:12px"><b>¡Listo! Estos son tus datos nuevos. Anótalos:</b>
<div class="fila" style="margin-top:8px"><div><label>Tu nuevo correo</label><input readonly value="${esc(mail || cur)}" style="min-width:260px"></div>
<div><label>Tu nueva contraseña</label><input id="c-ver" type="${pw ? 'password' : 'text'}" readonly value="${esc(pw || '(la misma de antes)')}" style="min-width:260px"></div></div>
<button id="c-ent" style="margin-top:10px">Entrar de nuevo con estos datos</button></div>`;
      $('#c-ent').onclick = async () => { await sb.auth.signOut(); mostrarLogin('Entra con tu correo y contraseña nuevos.'); };
      ['#c-act', '#c-mail', '#c-n1'].forEach((i) => { $(i).value = ''; });
    } catch (e) { aviso(e.message || String(e), true); }
  },
  metPer(ds) { METP = Number(ds.d); cargar('metricas'); },
  async dp2Activar() {
    try {
      const { data: l } = await sb.auth.mfa.listFactors();
      for (const f of ((l && l.all) || []).filter((x) => x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });
      const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Cerquita admin ' + Date.now() });
      if (error) return aviso(/disabled|not enabled/i.test(error.message) ? 'La verificación en dos pasos está apagada en Supabase (Authentication › Multi-Factor). Hay que encenderla primero.' : error.message, true);
      $('#dp2Area').innerHTML = `<p>1. Instala la app gratuita <b>Google Authenticator</b> (o Microsoft Authenticator).</p><p>2. Toca <b>+</b> y escanea este cuadro:</p>
<img src="${data.totp.qr_code}" alt="Código QR" style="width:190px;height:190px;background:#fff;border:1px solid #E5E9EC;border-radius:10px;padding:6px">
<p class="mut">Si no puedes escanear, escribe este código en la app:</p><p><b style="letter-spacing:1px;user-select:all">${esc(data.totp.secret)}</b></p>
<p class="mut"><b>Guarda este código en un lugar seguro</b>: si pierdes el celular, lo necesitarás para recuperar el acceso.</p>
<p>3. Escribe el código de 6 números que muestra la app:</p>
<div style="max-width:260px"><input id="dp2c" inputmode="numeric" maxlength="6" placeholder="6 números" autocomplete="off"><button data-a="dp2Confirmar" data-f="${data.id}" style="margin-top:8px">Activar</button></div>`;
    } catch (e) { aviso(e.message || String(e), true); }
  },
  async dp2Confirmar(ds) {
    const code = ($('#dp2c').value || '').trim();
    if (!/^\d{6}$/.test(code)) return aviso('Escribe los 6 números que muestra la app', true);
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: ds.f, code });
    if (error) return aviso('Código incorrecto o vencido. Escribe el que muestra la app ahora.', true);
    aviso('¡Listo! La verificación en dos pasos quedó activada.'); cargar('ajustes');
  },
  async dp2Quitar(ds) {
    if (!confirm('¿Quitar la verificación en dos pasos? Tu cuenta quedará protegida solo con la contraseña.')) return;
    const { error } = await sb.auth.mfa.unenroll({ factorId: ds.f });
    if (error) return aviso(error.message, true);
    aviso('Verificación en dos pasos desactivada.'); cargar('ajustes');
  },
  ir(d) { if (d.sub && window.PagosAdmin) PagosAdmin.sub(d.sub); cargar(d.k); },
  irTarifas() { PagosAdmin.sub('aj'); cargar('pagos'); },
  tarifas() { if (confirm('¿Cambiar las tarifas?')) hacer(rpc('set_finance_settings', { p_commission: parseFloat($('#s-com').value), p_fee: parseInt($('#s-fee').value, 10) }), 'Tarifas actualizadas'); },
  reglas() {
    if (!confirm('¿Cambiar las reglas de cancelación?')) return;
    hacer(rpc('set_cancel_settings', { p_accept: parseInt($('#s-acc').value, 10), p_payment: parseInt($('#s-pay').value, 10), p_courier: parseInt($('#s-cou').value, 10), p_grace: parseInt($('#s-gra').value, 10) || 0, p_after: $('#s-aft').value === 'true' }), 'Reglas actualizadas');
  },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b.dataset); });
document.addEventListener('input', (e) => { if (e.target.id === 'q' || e.target.id === 'fe') $('#tp').innerHTML = tabla(COLS_PED, filtrarPedidos(), 'Nada coincide con la búsqueda.'); });

function mostrarLogin(msg) { $('#app').hidden = true; $('#login').hidden = false; $('#fm').hidden = true; $('#fl').hidden = false; $('#le').textContent = msg || ''; }
function mostrarCodigo() { $('#app').hidden = true; $('#login').hidden = false; $('#fl').hidden = true; $('#fm').hidden = false; $('#me').textContent = ''; $('#mc').value = ''; $('#mc').focus(); }
async function necesitaCodigo() {
  const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  return !!(data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2');
}
async function iniciar() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return mostrarLogin();
  if (await necesitaCodigo()) return mostrarCodigo();
  const { data: p } = await sb.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
  if (!p || p.role !== 'admin') { await sb.auth.signOut(); return mostrarLogin('Esta cuenta no tiene permisos de administrador.'); }
  $('#login').hidden = true; $('#app').hidden = false; $('#quien').textContent = session.user.email;
  $('#tabs').innerHTML = TABS.map(([k, t]) => `<a data-t="${k}"><i class="ti ${ICONOS[k] || 'ti-point'} ic"></i><span>${t}</span></a>`).join('');
  document.querySelectorAll('nav a').forEach((a) => { a.onclick = () => cargar(a.dataset.t); });
  PagosAdmin.start();
  cargar('resumen');
}
$('#fl').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#le').textContent = '';
  const { error } = await sb.auth.signInWithPassword({ email: $('#em').value.trim(), password: $('#pw').value });
  if (error) { $('#le').textContent = 'Correo o contraseña incorrectos.'; return; }
  iniciar();
});
$('#fm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#me').textContent = '';
  const { data: fs } = await sb.auth.mfa.listFactors();
  const f = ((fs && fs.totp) || []).find((x) => x.status === 'verified');
  if (!f) return mostrarLogin('No se encontró la verificación en dos pasos.');
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code: $('#mc').value.trim() });
  if (error) { $('#me').textContent = 'Código incorrecto o vencido. Revisa el que muestra la app e inténtalo de nuevo.'; return; }
  iniciar();
});
$('#mcancel').addEventListener('click', async () => { await sb.auth.signOut(); mostrarLogin(); });
$('#salir').addEventListener('click', async () => { PagosAdmin.stop(); await sb.auth.signOut(); mostrarLogin(); });
iniciar();
