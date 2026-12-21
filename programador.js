// Pestaña "Programador": revisión técnica, hallazgos con diagnóstico → solución → autorización,
// e informes listos para Claude y ChatGPT. Las conexiones automáticas de pago quedan preparadas.
(function () {
  const K = 'dev';
  const pos = TABS.findIndex((t) => t[0] === 'centro');
  if (!TABS.some((x) => x[0] === K)) TABS.splice(pos < 0 ? TABS.length : pos, 0, [K, 'Programador']);
  ICONOS[K] = 'ti-code';
  const menu = document.getElementById('tabs');
  if (menu && menu.children.length && !menu.querySelector('[data-t="' + K + '"]')) {
    const a = document.createElement('a'); a.dataset.t = K;
    a.innerHTML = '<i class="ti ti-code ic"></i><span>Programador</span>'; a.onclick = () => cargar(K);
    menu.insertBefore(a, menu.querySelector('[data-t="centro"]') || null);
  }
  const ESTADO = { conectado: ['Conectado', '#1a9d4a'], listo_para_conectar: ['Listo para conectar', '#BA7517'], por_conectar: ['Por conectar', '#6b7a86'], pendiente_de_pago: ['Pendiente de pago', '#a32d2d'] };
  const FEST = { detectado: 'Detectado', propuesto: 'Solución propuesta', autorizado: 'Autorizado', rechazado: 'Rechazado', aplicado: 'Aplicado' };
  let sel = '';

  function informe(f, para) {
    const rol = para === 'claude' ? 'Eres el programador que construye la corrección. Entrega el código corregido completo y explica cómo probarlo.'
      : 'Eres el revisor de código. Revisa la solución propuesta por Claude: busca errores, riesgos de seguridad y efectos secundarios; di si se aprueba o qué cambiar.';
    return `${rol}\n\nApp: Cerquita Domicilios (Expo/React Native + Supabase, panel web en GitHub Pages).\nÁrea: ${f.area}\nProblema: ${f.title}\nDaño: ${f.damage || '—'}\nDónde: ${f.location || '—'}\nAsí está ahora: ${f.before_text || '—'}\nSolución propuesta: ${f.proposed_fix || '—'}\nAsí quedaría: ${f.after_text || '—'}\n\nRegla: no quitar botones ni funciones existentes. No incluyas contraseñas ni llaves.`;
  }

  async function vista(el) {
    const [integ, F] = await Promise.all([rpc('dev_integrations_list'), rpc('dev_findings_list')]);
    const lista = F || [];
    if (sel && !lista.some((f) => String(f.id) === sel)) sel = '';
    const f = lista.find((x) => String(x.id) === sel);
    el.innerHTML = `
    <div class="card"><b>1. Revisión de toda la app</b><div class="mut">Accesos a cada plataforma y estado de la conexión automática.</div>
      <table style="margin-top:8px"><tr><th>Plataforma</th><th>Estado</th><th>Nota</th><th></th></tr>${integ.map((i) => { const e = ESTADO[i.status] || [i.status, '#6b7a86']; return `<tr><td><b>${esc(i.label)}</b></td><td><span style="background:${e[1]};color:#fff;padding:2px 8px;border-radius:10px;font-size:12px;white-space:nowrap">${e[0]}</span></td><td class="mut">${esc(i.note || '')}</td><td>${i.url ? `<a class="btn s" style="text-decoration:none" target="_blank" rel="noopener" href="${esc(i.url)}">Abrir</a>` : ''}</td></tr>`; }).join('')}</table>
      <p class="mut" style="margin-bottom:0">Claude y ChatGPT quedarán conectados a estas plataformas cuando se contraten las llaves de API (está en la lista de pendientes de pago). Las llaves nunca se escriben aquí ni en el chat: se guardan como secretos en Supabase.</p></div>

    <div class="card"><b>2. Hallazgos por corregir</b>
      <div style="margin:8px 0;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <select id="dvSel" style="min-width:260px"><option value="">Elige un hallazgo…</option>${lista.map((x) => `<option value="${x.id}"${String(x.id) === sel ? ' selected' : ''}>#${x.id} · ${esc(x.title)} · ${FEST[x.status] || x.status}</option>`).join('')}</select>
        <button class="gr" id="dvNuevo">+ Nuevo hallazgo</button><button class="gr" id="dvImp">Traer de la autoevaluación</button></div>
      <div id="dvDet">${f ? detalle(f) : '<p class="mut">Elige un hallazgo o crea uno nuevo.</p>'}</div></div>`;
    $('#dvSel').onchange = (e) => { sel = e.target.value; vista(el); };
    $('#dvNuevo').onclick = () => { sel = ''; formulario(el, null); };
    $('#dvImp').onclick = async () => {
      const d = await rpc('admin_health'); const H = d.findings || []; if (!H.length) return alert('La autoevaluación no tiene problemas abiertos.');
      const ya = new Set(lista.map((x) => x.title)); let n = 0;
      for (const h of H) { const t = h.title + (h.where_txt ? ' · ' + h.where_txt : ''); if (ya.has(t)) continue; await sb.rpc('dev_finding_save', { p_id: null, p_area: 'operación', p_title: t, p_damage: h.what, p_location: h.where_txt || '', p_fix: h.proposal || '', p_before: '', p_after: '' }); n++; }
      alert(n + ' hallazgo(s) traído(s).'); vista(el);
    };
    if (f) enlazar(el, f);
  }
  function detalle(f) {
    const bloq = f.status === 'rechazado' || f.status === 'aplicado';
    return `<table><tr><td style="width:150px"><b>Estado</b></td><td>${FEST[f.status] || f.status}</td></tr><tr><td><b>Daño</b></td><td>${esc(f.damage || '—')}</td></tr><tr><td><b>Dónde</b></td><td>${esc(f.location || '—')}</td></tr><tr><td><b>Solución propuesta</b></td><td>${esc(f.proposed_fix || 'Aún sin solución propuesta')}</td></tr></table>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;margin-top:8px"><div class="card" style="margin:0"><b>Cómo está ahora</b><div class="mut" style="white-space:pre-wrap">${esc(f.before_text || '—')}</div></div><div class="card" style="margin:0"><b>Cómo quedaría corregido</b><div class="mut" style="white-space:pre-wrap">${esc(f.after_text || '—')}</div></div></div>
    <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><button class="gr" id="dvEd">Editar</button><button class="gr" id="dvCl">Copiar informe para Claude</button><button class="gr" id="dvCg">Copiar informe para ChatGPT</button>
    ${f.status === 'propuesto' ? '<button id="dvOk">Autorizo el arreglo</button><button class="gr" id="dvNo">No autorizo</button>' : ''}
    ${f.status === 'autorizado' ? '<button id="dvAp">Marcar como aplicado</button>' : ''}</div>
    ${f.status === 'autorizado' ? '<p class="mut">Autorizado. Cuando las conexiones de pago estén activas se aplicará sola; mientras tanto, el programador la aplica y la marca aplicada.</p>' : ''}${bloq ? '' : ''}
    ${f.decided_at ? `<p class="mut" style="margin-bottom:0">Decisión: ${new Date(f.decided_at).toLocaleString('es-CO', { timeZone: 'America/Bogota' })} · queda en Auditoría.</p>` : ''}`;
  }
  function enlazar(el, f) {
    const cop = async (t) => { try { await navigator.clipboard.writeText(t); alert('Informe copiado. Pégalo en ' + (t.startsWith('Eres el programador') ? 'Claude' : 'ChatGPT') + '.'); } catch (e) { prompt('Copia este informe:', t); } };
    $('#dvCl').onclick = () => cop(informe(f, 'claude')); $('#dvCg').onclick = () => cop(informe(f, 'chatgpt'));
    $('#dvEd').onclick = () => formulario(el, f);
    const dec = async (d, msg) => { if (!confirm(msg)) return; const { error } = await sb.rpc('dev_finding_decide', { p_id: f.id, p_decision: d }); if (error) return alert(error.message); vista(el); };
    if ($('#dvOk')) $('#dvOk').onclick = () => dec('autorizado', '¿Autorizas este arreglo? Queda registrado en Auditoría.');
    if ($('#dvNo')) $('#dvNo').onclick = () => dec('rechazado', '¿Rechazar este arreglo?');
    if ($('#dvAp')) $('#dvAp').onclick = () => dec('aplicado', '¿Confirmas que el arreglo ya fue aplicado?');
  }
  function formulario(el, f) {
    const v = (k) => esc((f && f[k]) || '');
    $('#dvDet').innerHTML = `<div style="display:grid;gap:6px"><select id="fArea"><option>app</option><option>base de datos</option><option>panel web</option><option>mapas</option><option>operación</option></select>
      <input id="fT" placeholder="Título del problema" value="${v('title')}"><textarea id="fD" rows="2" placeholder="Qué daño causa">${v('damage')}</textarea><input id="fL" placeholder="Dónde está (archivo, pantalla, tabla)" value="${v('location')}">
      <textarea id="fB" rows="3" placeholder="Cómo está ahora">${v('before_text')}</textarea><textarea id="fP" rows="2" placeholder="Solución propuesta">${v('proposed_fix')}</textarea><textarea id="fA" rows="3" placeholder="Cómo quedaría corregido">${v('after_text')}</textarea>
      <div><button id="fG">Guardar</button> <button class="gr" id="fC">Cancelar</button></div></div>`;
    if (f) $('#fArea').value = f.area || 'app';
    $('#fC').onclick = () => vista(el);
    $('#fG').onclick = async () => {
      const { data, error } = await sb.rpc('dev_finding_save', { p_id: f ? f.id : null, p_area: $('#fArea').value, p_title: $('#fT').value, p_damage: $('#fD').value, p_location: $('#fL').value, p_fix: $('#fP').value, p_before: $('#fB').value, p_after: $('#fA').value });
      if (error) return alert(error.message); sel = String(data); vista(el);
    };
  }

  VISTAS[K] = async () => '<h2>Programador</h2><div class="pg"><div id="dvBody"><p class="mut">Cargando…</p></div></div>';
  const _c = cargar;
  cargar = async function (k) {
    await _c(k);
    if (k !== K) return;
    const el = document.getElementById('dvBody'); if (!el) return;
    try { await vista(el); } catch (e) { el.innerHTML = '<p class="err">' + esc(e.message || e) + '</p>'; }
  };
})();
