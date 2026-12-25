// service-worker.js · Guarda la app en el dispositivo para usarla sin internet.
// IMPORTANTE: al cambiar CUALQUIER archivo de la app, sube VERSION. Si no, los
// dispositivos que ya la instalaron seguirán usando la versión vieja.
const VERSION = 'v2.1.0';
const PREFIJO = 'reportes-hd-';
const CACHE = PREFIJO + VERSION;
const ARCHIVOS = [
  './', './index.html', './manifest.json', './css/styles.css',
  './js/errores.js', './js/app.js',
  './js/modules/utilidades.js', './js/modules/quincena.js', './js/modules/cartera.js',
  './js/modules/calculo.js', './js/modules/historial.js', './js/modules/excel.js', './js/modules/vista.js',
  './vendor/exceljs-4.4.0.min.js',
  './assets/logo.svg', './assets/icono.svg', './assets/apple-touch-icon.png', './assets/icon-maskable-512.png', './assets/icon-192.png', './assets/icon-512.png',
];

self.addEventListener('install', e => {
  // cache:'reload' baja todo del servidor, no de la caché normal del navegador
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Solo borra versiones viejas de ESTA app: en GitHub Pages todas tus apps
  // comparten dominio, y borrar todo dejaría a las demás sin modo offline.
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIJO) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE)
    .then(c => c.match(e.request, { ignoreSearch: true }))
    .then(guardado => guardado || fetch(e.request)));
});
