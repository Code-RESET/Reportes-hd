// historial.js · Guarda una fila por quincena en localStorage y la convierte a/desde CSV.

const CLAVE = 'hdc_historial_v1'; // la misma de la v1.0: si ya la usabas aquí, tu historial sigue
export const COLUMNAS = ['folio', 'quincena', 'datos_al', 'cuentas', 'prestado', 'por_cobrar',
  'cobro_quincena', 'ganancia_esperada', 'cobrado', 'atrasados', 'pct_atraso'];

// Si lo guardado está dañado lanza error. No devuelve [] porque el siguiente guardado borraría todo.
export function leer() {
  const s = localStorage.getItem(CLAVE);
  if (s === null) return [];
  let h;
  try { h = JSON.parse(s); } catch { h = null; }
  if (!Array.isArray(h)) throw new Error('El historial guardado en este dispositivo está dañado. No lo modifiqué.');
  return h;
}

function escribir(h) {
  h.sort((a, b) => a.folio.localeCompare(b.folio, 'es', { numeric: true }));
  localStorage.setItem(CLAVE, JSON.stringify(h)); // si no hay espacio lanza error y lo muestra quien llama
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

function separar(texto) { // respeta comas y saltos de línea dentro de comillas
  const lineas = []; let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (comillas) {
      if (ch !== '"') campo += ch;
      else if (texto[i + 1] === '"') { campo += '"'; i++; }
      else comillas = false;
    } else if (ch === '"') comillas = true;
    else if (ch === ',') { fila.push(campo); campo = ''; }
    else if (ch === '\n') { fila.push(campo); lineas.push(fila); fila = []; campo = ''; }
    else if (ch !== '\r') campo += ch;
  }
  if (campo !== '' || fila.length) { fila.push(campo); lineas.push(fila); }
  return lineas;
}

export function deCsv(texto) {
  const lineas = separar(texto);
  const hdr = (lineas[0] || []).map(h => h.trim().toLowerCase());
  const faltan = COLUMNAS.filter(c => !hdr.includes(c));
  if (faltan.length) throw new Error('Al CSV le faltan columnas: ' + faltan.join(', '));
  const filas = [];
  lineas.slice(1).forEach((l, k) => {
    if (l.every(c => c.trim() === '')) return;
    const o = {};
    for (const c of COLUMNAS) {
      const v = (l[hdr.indexOf(c)] ?? '').trim();
      if (COLUMNAS.indexOf(c) < 3) { o[c] = v; continue; } // folio, quincena y datos_al son texto
      if (v === '' || !Number.isFinite(Number(v))) throw new Error(`CSV fila ${k + 2}: "${c}" está vacío o no es número. No importé nada.`);
      o[c] = Number(v);
    }
    if (!/^HDC-\d{4}-\d{2}$/.test(o.folio)) throw new Error(`CSV fila ${k + 2}: folio inválido "${o.folio}". No importé nada.`);
    filas.push(o);
  });
  if (!filas.length) throw new Error('El CSV no trae ninguna fila.');
  return filas;
}
