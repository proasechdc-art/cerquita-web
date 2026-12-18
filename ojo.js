// Agrega el "ojito" para ver/ocultar la contraseña en todos los campos de contraseña de la página
(function () {
  function poner(inp) {
    if (inp.dataset.ojo) return; inp.dataset.ojo = '1';
    const w = document.createElement('span'); w.style.cssText = 'position:relative;display:block';
    inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
    inp.style.paddingRight = '44px';
    const b = document.createElement('button'); b.type = 'button'; b.textContent = '👁'; b.title = 'Ver contraseña'; b.setAttribute('aria-label', 'Ver contraseña');
    b.style.cssText = 'position:absolute;right:6px;top:50%;transform:translateY(-50%);width:34px;height:34px;padding:0;border:0;background:transparent;font-size:18px;cursor:pointer;opacity:.7;color:#333';
    b.onclick = (e) => { e.preventDefault(); const ver = inp.type === 'password'; inp.type = ver ? 'text' : 'password'; b.textContent = ver ? '🙈' : '👁'; b.title = ver ? 'Ocultar contraseña' : 'Ver contraseña'; inp.focus(); };
    w.appendChild(b);
  }
  function barrer() { document.querySelectorAll('input[type="password"]').forEach(poner); }
  barrer(); new MutationObserver(barrer).observe(document.documentElement, { childList: true, subtree: true });
})();
