// app.js · Une todo: escucha los botones, llama a los módulos y pinta el resultado.
import { MESES, ddmmaaaa, isoDe, deIso } from './modules/utilidades.js';
import * as Q from './modules/quincena.js';
import { extraerCartera } from './modules/cartera.js';
import { calcularReporte, filaHistorial, fueraDeFecha } from './modules/calculo.js';
import * as Historial from './modules/historial.js';
import { leerExcel, crearExcel } from './modules/excel.js';
import { htmlAvisos, htmlReporte, htmlHistorial } from './modules/vista.js';

const VERSION = 'v2.3.0'; // al cambiarla, cambia también VERSION en service-worker.js
const $ = id => document.getElementById(id);

let cartera = null; // lo leído del Excel; solo vive en memoria
let actual = null;  // el reporte que está en pantalla
let datosAlManual = ''; // día en que se cambió a mano "Datos al"
const TITULO = document.title;
const hoy = () => isoDe(new Date());

// Ejecuta una acción de botón; si falla, el error se ve en pantalla
const accion = (que, fn) => async (...args) => {
  window.limpiarErrores();
  try { await fn(...args); } catch (e) { window.mostrarError(`${que}: ${e.message}`); }
};

// ---------- Navegación por hash ----------
function navegar() {
  const ruta = location.hash === '#/historial' ? 'historial' : 'reporte';
  $('vista-reporte').hidden = ruta !== 'reporte';
  $('vista-historial').hidden = ruta !== 'historial';
  document.querySelectorAll('nav a').forEach(a => {
    if (a.dataset.ruta === ruta) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (ruta === 'historial') pintarHistorial();
}

// ---------- Quincena ----------
const quincena = () => ({ tipo: $('tipo').value, mes: +$('mes').value, anio: +$('anio').value });

function ponerQuincena(q) {
  $('tipo').value = q.tipo; $('mes').value = q.mes; $('anio').value = q.anio;
  $('resumenQuincena').textContent = `${Q.tituloDe(q)} · cobro ${ddmmaaaa(Q.fechaCobroDe(q))}`;
}

function cambiarQuincena() {
  if (Q.anioValido(quincena().anio)) ponerQuincena(quincena());
  generar();
}

// ---------- Reporte ----------
function ocultarResultado() { actual = null; $('resultado').hidden = true; }

async function abrirExcel(e) {
  const archivo = e.target.files[0];
  if (!archivo) return;
  cartera = null; ocultarResultado();
  $('btnElegir').disabled = true;
  $('estadoArchivo').textContent = 'Leyendo ' + archivo.name + '…';
  try {
    const leida = extraerCartera(await leerExcel(await archivo.arrayBuffer()));
    const q = Q.leerQuincena(leida.quincenaExport);
    if (q) ponerQuincena(q);
    else {
      leida.avisos.push({ nivel: 'warn', msg: `El Excel no dice una quincena que yo entienda ("${leida.quincenaExport}"). Usé la que está elegida; revísala.` });
      $('ajustes').open = true;
    }
    cartera = leida;
    $('estadoArchivo').textContent = 'Archivo: ' + archivo.name;
    $('btnElegir').textContent = 'Elegir otro Excel';
    // La app instalada puede quedar abierta días: la fecha se renueva, salvo que la hayas cambiado hoy
    if (datosAlManual !== hoy()) $('datosal').value = hoy();
    generar();
  } catch (err) {
    if (!cartera) $('estadoArchivo').textContent = 'No se generó ningún reporte.';
    throw err;
  } finally {
    $('btnElegir').disabled = false;
    e.target.value = ''; // permite volver a elegir el mismo archivo ya corregido
  }
}

function generar() {
  ocultarResultado(); // si algo falla abajo, no queda a la vista un reporte viejo
  if (!Q.anioValido(quincena().anio)) throw new Error('el año debe estar entre 2020 y 2100.');
  if (!cartera) return;
  if (!$('datosal').value) throw new Error('falta la fecha de "Datos al".');
  const q = quincena(), fCobro = Q.fechaCobroDe(q), folio = Q.folioDe(q), titulo = Q.tituloDe(q);
  const { resumen, posteriores, ...listas } = calcularReporte(cartera.rows, fCobro);
  const avisos = [...cartera.avisos];
  let prev = null, histOk = true;
  try { prev = Historial.leer().find(f => f.folio === Q.folioAnterior(q)) || null; }
  catch (e) { histOk = false; avisos.push({ nivel: 'warn', msg: `El reporte sale sin comparativo: ${e.message}` }); }
  const qExcel = Q.leerQuincena(cartera.quincenaExport);
  if (qExcel && Q.folioDe(qExcel) !== folio) avisos.push({ nivel: 'warn', msg: `El Excel es de "${cartera.quincenaExport}" y elegiste "${titulo}".` });
  const raros = fueraDeFecha(listas.keep, Q.fechaCobroDe(Q.anterior(q)));
  if (raros.length) avisos.push({ nivel: 'warn', msg: `Los préstamos solo inician el 15 o el 30 (en febrero, el último día). Corrige la fecha en tu app: ${raros.map(r => `${r.nombre} (${ddmmaaaa(r.inicio)})`).join(', ')}. Por ahora sí cuentan en el cobro de esta quincena.` });
  if (posteriores.length) avisos.push({ nivel: 'info', msg: `Omití ${posteriores.length} préstamo(s) que inician después del ${ddmmaaaa(fCobro)}: ${posteriores.map(r => r.nombre).join(', ')}.` });
  if (!prev && histOk) avisos.push({ nivel: 'info', msg: `No hay ${Q.folioAnterior(q)} en el historial, así que el comparativo sale "sin dato".` });

  actual = { q, folio, titulo, prev, R: resumen, ...listas,
    datosAl: ddmmaaaa(deIso($('datosal').value)), impreso: ddmmaaaa(new Date()),
    conErrores: avisos.some(a => a.nivel === 'error') };
  $('avisos').innerHTML = htmlAvisos(avisos);
  $('reporte').innerHTML = htmlReporte(actual);
  $('pieImpresion').textContent = `@page{@bottom-center{content:"Folio ${folio} · Página " counter(page) " de " counter(pages);font-size:8pt;color:#666}}`;
  $('estadoHist').textContent = '';
  $('resultado').hidden = false;
}

// Devuelve false si la persona cancela
function guardarEnHistorial() {
  if (actual.conErrores && !confirm('El reporte tiene errores marcados en rojo. ¿Guardarlo de todos modos?')) return false;
  const fila = filaHistorial(actual);
  const previa = Historial.leer().find(f => f.folio === fila.folio);
  if (previa && !Historial.iguales(previa, fila) && !confirm(`${fila.folio} ya está en el historial con otros datos. ¿Reemplazarlo?`)) return false;
  Historial.guardar([fila]);
  $('estadoHist').textContent = `✓ ${fila.folio} guardado en el historial.`;
  return true;
}

function guardarEImprimir() {
  try { if (!guardarEnHistorial()) return; }
  catch (e) { window.mostrarError(`El reporte se imprime, pero no quedó en el historial: ${e.message}`); }
  document.title = Q.nombreArchivo(actual.q); // el navegador lo usa como nombre del PDF
  setTimeout(() => { document.title = TITULO; }, 2000);
  window.print();
}

function descargar(contenido, nombre, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido], { type }));
  a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// ---------- Historial ----------
async function importarCsv(e) {
  const archivo = e.target.files[0];
  if (!archivo) return;
  $('estadoCsv').textContent = '';
  try {
    const filas = Historial.deCsv(await archivo.text());
    const actuales = Historial.leer();
    const pisa = filas.filter(f => actuales.some(x => x.folio === f.folio && !Historial.iguales(x, f)));
    if (pisa.length && !confirm(`El CSV cambia datos ya guardados de: ${pisa.map(f => f.folio).join(', ')}. ¿Reemplazarlos?`)) return;
    Historial.guardar(filas);
    refrescarHistorial();
    $('estadoCsv').textContent = `✓ Importé ${filas.length} fila(s).`;
  } finally { e.target.value = ''; }
}

function borrarFila(e) {
  const folio = e.target.dataset.borrar;
  if (!folio || !confirm(`¿Borrar ${folio} del historial?`)) return;
  Historial.borrar(folio);
  refrescarHistorial();
}

function pintarHistorial() {
  $('btnReparar').hidden = true;
  $('tablaHist').innerHTML = '';
  try { $('tablaHist').innerHTML = htmlHistorial(Historial.leer()); }
  catch (e) { $('btnReparar').hidden = false; throw e; }
}

function repararHistorial() {
  const copia = Historial.crudo();
  if (!confirm('Se descargará una copia de lo guardado y se quitarán solo las filas dañadas. ¿Continuar?')) return;
  descargar(copia ?? '', 'historial_danado.txt', 'text/plain');
  const n = Historial.reparar();
  refrescarHistorial();
  $('estadoCsv').textContent = `✓ Historial reparado: quedaron ${n} fila(s). Si falta alguna, importa tu CSV de respaldo.`;
}

function refrescarHistorial() {
  pintarHistorial();
  generar(); // el comparativo pudo cambiar
}

// ---------- Arranque ----------
$('ver').textContent = VERSION;
MESES.forEach((m, i) => $('mes').add(new Option(m, i + 1)));
const pie = document.createElement('style'); pie.id = 'pieImpresion'; document.head.appendChild(pie);
$('datosal').value = hoy();
ponerQuincena(Q.quincenaDeHoy(new Date()));

$('btnElegir').addEventListener('click', () => $('archivo').click());
$('archivo').addEventListener('change', accion('No pude leer el Excel', abrirExcel));
for (const id of ['tipo', 'mes', 'anio']) $(id).addEventListener('change', accion('No pude cambiar la quincena', cambiarQuincena));
$('datosal').addEventListener('change', accion('No pude generar el reporte', () => { datosAlManual = hoy(); generar(); }));
$('btnListo').addEventListener('click', accion('No pude guardar o imprimir', guardarEImprimir));
$('btnGuardar').addEventListener('click', accion('No pude guardar en el historial', guardarEnHistorial));
$('btnExcel').addEventListener('click', accion('No pude crear el Excel', async () => {
  const D = actual;
  descargar(await crearExcel(D), Q.nombreArchivo(D.q) + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}));
$('btnExportCsv').addEventListener('click', accion('No pude exportar el CSV', () => descargar(Historial.aCsv(Historial.leer()), 'historial.csv', 'text/csv')));
$('btnImportCsv').addEventListener('click', () => $('importCsv').click());
$('importCsv').addEventListener('change', accion('No pude importar el CSV', importarCsv));
$('tablaHist').addEventListener('click', accion('No pude borrar', borrarFila));
$('btnReparar').addEventListener('click', accion('No pude reparar el historial', repararHistorial));
$('btnActualizar').addEventListener('click', () => location.reload());
// Otra pestaña guardó en el historial: actualiza tabla y comparativo
window.addEventListener('storage', accion('No pude leer el historial', refrescarHistorial));

const irA = accion('No pude abrir la sección', navegar);
window.addEventListener('hashchange', irA);
irA();

// Pide al navegador no borrar el historial cuando falte espacio (puede negarse)
navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator) {
  const yaInstalada = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { $('avisoVersion').hidden = !yaInstalada; });
  navigator.serviceWorker.register('service-worker.js')
    .catch(e => window.mostrarError('No se activó el modo sin internet: ' + e.message));
}
