'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = 'C:\\carpetaproyectos\\Cerquita-Control-Center-inicial';
const current = path.resolve(process.cwd());
if (current.toLowerCase() !== ROOT.toLowerCase()) {
  console.error('DETENIDO: abre la terminal integrada de Visual en la carpeta Control Center.');
  console.error('Carpeta esperada: ' + ROOT);
  console.error('Carpeta actual:   ' + current);
  process.exit(1);
}
const source = path.join(ROOT, 'Cerquita-Control-Center-Puntos-1-6-Conexiones-mejoradas.html');
const target = path.join(ROOT, 'index.html');
if (!fs.existsSync(source) || !fs.existsSync(target)) {
  console.error('DETENIDO: falta index.html o el archivo HTML mejorado del paquete.');
  process.exit(1);
}
const newHtml = fs.readFileSync(source, 'utf8');
if (!newHtml.includes('CERQUITA_CC_ADDON_START') || !newHtml.includes('data-connector-state')) {
  console.error('DETENIDO: el archivo nuevo no contiene los marcadores esperados.');
  process.exit(1);
}
const backupDir = path.join(ROOT, 'RESPALDO-CONEXIONES-MEJORADAS-' + new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'));
fs.mkdirSync(backupDir, {recursive:true});
fs.copyFileSync(target, path.join(backupDir, 'index.html'));
fs.writeFileSync(target, newHtml, 'utf8');
console.log('INSTALACIÓN COMPLETADA');
console.log('Archivo actualizado: ' + target);
console.log('Respaldo creado: ' + path.join(backupDir, 'index.html'));
console.log('Mejoras: estado manual por servicio y notas locales sin guardar secretos.');
console.log('No se modificó workspace\\cerquita ni el proyecto móvil.');
console.log('Recarga el panel en el navegador con Ctrl+F5.');
