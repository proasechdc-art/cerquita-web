// Pestaña "Métricas": pedidos, ganancias de Cerquita, horas pico, comercios y cancelaciones (solo lectura)
let METP = 7;
const metTarjeta = (t, v, extra, col) => `<div class="card" style="margin:0"><div class="mut" style="font-size:13px">${t}</div><div style="font-size:24px;font-weight:800;color:${col || '#1b2a33'}">${v}</div>${extra ? `<div class="mut" style="font-size:12px">${extra}</div>` : ''}</div>`;
function metBarras(dias, campo, color, fmt) {
  if (!dias.length) return '<p class="mut">Todavía no hay datos en este periodo.</p>';
  const max = Math.max(1, ...dias.map((x) => Number(x[campo])));
  const ult = dias.slice(-14);
  return `<div style="display:flex;gap:6px;align-items:flex-end;height:170px;overflow-x:auto;padding-top:20px">${ult.map((x) => {
    const v = Number(x[campo]), h = Math.max(3, Math.round((v / max) * 120)), dd = String(x.d).slice(5).split('-').reverse().join('/');
    return `<div style="flex:1;min-width:34px;text-align:center"><div style="font-size:11px;font-weight:700;color:#1b2a33">${fmt ? fmt(v) : v}</div><div style="height:${h}px;background:${color};border-radius:5px;margin:2px 4px 0"></div><div style="font-size:11px;color:#66757f;margin-top:4px">${dd}</div></div>`;
  }).join('')}</div>`;
}
function metFilaBarra(t, n, tot, color) {
  const pc = tot ? Math.round((n / tot) * 100) : 0;
  return `<div style="margin:9px 0"><div style="display:flex;justify-content:space-between;font-size:13px"><span>${t}</span><b>${n}${tot ? ` · ${pc} %` : ''}</b></div><div style="background:#E8EDF0;border-radius:6px;height:9px"><div style="width:${pc}%;background:${color || '#0E8F5B'};height:9px;border-radius:6px"></div></div></div>`;
}
VISTAS.metricas = async () => {
  const m = await rpc('admin_metrics', { p_days: METP });
  const pr = (d, t) => `<button data-a="metPer" data-d="${d}" style="${METP === d ? '' : 'background:#E3EAEE;color:#1b2a33'}">${t}</button>`;
  const ent = Number(m.entregados), cancelPc = m.pedidos ? Math.round((m.cancelados / m.pedidos) * 100) : 0, entPc = m.pedidos ? Math.round((ent / m.pedidos) * 100) : 0;
  const h = m.horas, th = Number(h.mediodia) + Number(h.noche_pico) + Number(h.tarde_noche) + Number(h.resto);
  const c = m.cancelaciones, tc = Number(c.cliente) + Number(c.comercio) + Number(c.sistema);
  const tcom = (m.comercios || []).map((x) => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #EEF1F3"><span>${esc(x.nombre)}</span><b>${x.pedidos}</b></div>`).join('') || '<p class="mut">Sin datos.</p>';
  return `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><h2 style="margin:0">Métricas</h2><div style="display:flex;gap:6px">${pr(1, 'Hoy')}${pr(7, '7 días')}${pr(30, '30 días')}${pr(0, 'Todo')}</div></div>
<div class="kpis" style="margin-top:14px;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px">
${metTarjeta('Pedidos', m.pedidos)}${metTarjeta('Entregados', ent, `${entPc} % de los pedidos`, '#0E8F5B')}${metTarjeta('Cancelados', m.cancelados, `${cancelPc} % de los pedidos`, '#C53030')}
${metTarjeta('Ventas (productos)', money(m.ventas), 'de pedidos entregados')}${metTarjeta('Entrega promedio', m.min_entrega != null ? m.min_entrega + ' min' : '—', 'desde que se pide hasta que se entrega')}</div>
<h3 style="margin:22px 0 8px">Ganancias de Cerquita</h3>
<div class="kpis" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px">
${metTarjeta('Comisión de comercios', money(m.com_comercios), 'porcentaje sobre los productos')}${metTarjeta('Comisión de repartidores', money(m.com_repartidores), 'porcentaje sobre el domicilio')}
${metTarjeta('Promociones que paga Cerquita', '−' + money(m.promos_cerquita), 'cupones asumidos por la plataforma', '#B45309')}${metTarjeta('Ganancia neta', money(m.ganancia), ent ? 'promedio ' + money(Math.round(Number(m.ganancia) / ent)) + ' por pedido entregado' : 'sin pedidos entregados', '#0E8F5B')}</div>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px;margin-top:14px">
<div class="card" style="margin:0"><h3 style="margin-top:0">Pedidos por día</h3>${metBarras(m.dias, 'pedidos', '#0E8F5B')}</div>
<div class="card" style="margin:0"><h3 style="margin-top:0">Ganancia por día</h3>${metBarras(m.dias, 'ganancia', '#2B7DE9', (v) => money(v))}</div>
<div class="card" style="margin:0"><h3 style="margin-top:0">Horas con más pedidos</h3>${metFilaBarra('12 a 2 pm', Number(h.mediodia), th)}${metFilaBarra('6 a 9 pm', Number(h.noche_pico), th)}${metFilaBarra('9 pm a 6 am', Number(h.tarde_noche), th)}${metFilaBarra('Resto del día', Number(h.resto), th)}</div>
<div class="card" style="margin:0"><h3 style="margin-top:0">Comercios con más pedidos</h3>${tcom}</div>
<div class="card" style="margin:0"><h3 style="margin-top:0">Por qué se cancelan los pedidos</h3>${metFilaBarra('Los canceló el cliente', Number(c.cliente), tc, '#C53030')}${metFilaBarra('Los canceló el comercio', Number(c.comercio), tc, '#C53030')}${metFilaBarra('Cancelados por el sistema (nadie respondió a tiempo)', Number(c.sistema), tc, '#C53030')}</div></div>`;
};
