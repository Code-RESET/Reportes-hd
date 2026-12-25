// errores.js · Aviso de errores silenciosos.
// Todo error que nadie atrapó termina visible en pantalla, no solo en la consola.
// Es un script normal (no módulo) para que funcione aunque los módulos no carguen.
(function () {
  const pendientes = [];

  function pintar(msg) {
    const caja = document.getElementById('errores');
    if (!caja) { pendientes.push(msg); return; } // la página aún no termina de cargar
    const p = document.createElement('div');
    p.textContent = '⚠ ' + msg; // textContent: nunca interpreta HTML
    caja.appendChild(p);
    caja.hidden = false;
  }

  window.mostrarError = pintar;
  window.limpiarErrores = function () {
    const caja = document.getElementById('errores');
    caja.textContent = '';
    caja.hidden = true;
  };

  // "true" (fase de captura): los errores de carga de <script> no suben hasta window sin esto
  window.addEventListener('error', e => {
    const t = e.target;
    if (t && t !== window && (t.src || t.href)) {
      pintar('No se pudo cargar ' + (t.src || t.href).split('/').pop() + '. Abre la app desde su dirección web, con internet, y recarga.');
    } else {
      pintar('Error inesperado: ' + (e.message || e.error));
    }
  }, true);
  window.addEventListener('unhandledrejection', e =>
    pintar('Error inesperado: ' + ((e.reason && e.reason.message) || e.reason)));
  document.addEventListener('DOMContentLoaded', () => pendientes.splice(0).forEach(pintar));
})();
