// historial.js · Guarda una fila por quincena en localStorage y la convierte a/desde CSV.

import { leerQuincena, folioDe } from './quincena.js';

const CLAVE = 'hdc_historial_v1'; // la misma de la v1.0: si ya la usabas aquí, tu historial sigue
export const COLUMNAS = ['folio', 'quincena', 'datos_al', 'cuentas', 'prestado', 'por_cobrar',
  'cobro_quincena', 'ganancia_esperada', 'cobrado', 'atrasados', 'pct_atraso'];
const NUMERICAS = COLUMNAS.slice(3); // las tres primeras son texto

// Si lo guardado está dañado lanza error. No devuelve [] porque el siguiente guardado borraría todo.
export function leer() {
  const h = interpretar(crudo());
  if (!h || !h.every(filaSana)) throw new Error('el historial guardado en este dispositivo está dañado. No lo modifiqué; ve a Historial para repararlo.');
  return h;
}

export function crudo() {
  try { return localStorage.getItem(CLAVE); }
  catch { throw new Error('el navegador no permite guardar datos en este sitio (¿modo privado o datos bloqueados?).'); }
}
function interpretar(s) {
  if (s === null) return [];
  try { const h = JSON.parse(s); return Array.isArray(h) ? h : null; } catch { return null; }
}
const filaSana = f => !!f && typeof f.folio === 'string' && NUMERICAS.every(c => Number.isFinite(f[c]));

// Conserva las filas buenas y quita las dañadas. Antes hay que descargar crudo() como copia.
export function reparar() {
  const buenas = (interpretar(crudo()) || []).filter(filaSana);
  escribir(buenas);
  return buenas.length;
}

function escribir(h) {
  h.sort((a, b) => a.folio.localeCompare(b.folio, 'es', { numeric: true }));
  try { localStorage.setItem(CLAVE, JSON.stringify(h)); }
  catch { throw new Error('no se pudo guardar: el dispositivo no tiene espacio o el navegador lo bloquea.'); }
}

// Agrega filas; si el folio ya existe, lo reemplaza
export function guardar(nuevas) {
  const porFolio = new Map(leer().map(f => [f.folio, f]));
  for (const f of nuevas) porFolio.set(f.folio, f);
  escribir([...porFolio.values()]);
}

export const borrar = folio => escribir(leer().filter(f => f.folio !== folio));
export const iguales = (a, b) => COLUMNAS.every(c => a[c] === b[c]);

// ---- CSV ----
export function aCsv(filas) {
  const q = v => { const s = String(v ?? ''); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [COLUMNAS.join(','), ...filas.map(f => COLUMNAS.map(c => q(f[c])).join(','))].join('\n') + '\n';
}

function separar(texto, sep) { // respeta comas y saltos de línea dentro de comillas
  const lineas = []; let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (comillas) {
      if (ch !== '"') campo += ch;
      else if (texto[i + 1] === '"') { campo += '"'; i++; }
      else comillas = false;
    } else if (ch === '"') comillas = true;
    else if (ch === sep) { fila.push(campo); campo = ''; }
    else if (ch === '\n') { fila.push(campo); lineas.push(fila); fila = []; campo = ''; }
    else if (ch !== '\r') campo += ch;
  }
  if (campo !== '' || fila.length) { fila.push(campo); lineas.push(fila); }
  return lineas;
}

export function deCsv(texto) {
  const primera = texto.split('\n', 1)[0];
  const lineas = separar(texto, primera.includes(';') && !primera.includes(',') ? ';' : ','); // Excel a veces guarda con ;
  const hdr = (lineas[0] || []).map(h => h.trim().toLowerCase());
  const faltan = COLUMNAS.filter(c => !hdr.includes(c));
  if (faltan.length) throw new Error('Al CSV le faltan columnas: ' + faltan.join(', '));
  const filas = [];
  lineas.slice(1).forEach((l, k) => {
    if (l.every(c => c.trim() === '')) return;
    const o = {};
    for (const c of COLUMNAS) {
      const v = (l[hdr.indexOf(c)] ?? '').trim();
      if (!NUMERICAS.includes(c)) {
        if (/^[=+@-]/.test(v)) throw new Error(`CSV fila ${k + 2}: "${c}" parece una fórmula. No importé nada.`);
        o[c] = v; continue;
      }
      if (v === '' || !Number.isFinite(Number(v))) throw new Error(`CSV fila ${k + 2}: "${c}" está vacío o no es número. No importé nada.`);
      o[c] = Number(v);
    }
    if (!/^HDC-20\d\d-(0[1-9]|1\d|2[0-4])$/.test(o.folio)) throw new Error(`CSV fila ${k + 2}: folio inválido "${o.folio}". No importé nada.`);
    const q = leerQuincena(o.quincena);
    if (q && folioDe(q) !== o.folio) throw new Error(`CSV fila ${k + 2}: "${o.quincena}" no corresponde a ${o.folio}. No importé nada.`);
    if (filas.some(f => f.folio === o.folio)) throw new Error(`CSV fila ${k + 2}: ${o.folio} está repetido. No importé nada.`);
    filas.push(o);
  });
  if (!filas.length) throw new Error('El CSV no trae ninguna fila.');
  return filas;
}
