// cartera.js · Convierte las filas del Excel en cuentas y revisa que cuadren. Sin pantalla.
import { txt, num, mx, igualDinero, parseFecha } from './utilidades.js';

const COLS = ['NOMBRE', 'MONTO', 'PAGO Q', 'PLAZO', 'Q PAGADAS', 'Q RESTANTES', 'SALDO', 'ESTADO', 'INICIO'];

// "12Q" -> 12 · "Pago único" -> 1 · cualquier otra cosa -> null
export function numQ(plazo) {
  const m = /^(\d+)\s*Q/i.exec(txt(plazo));
  if (m) return +m[1];
  return /^(pago\s+)?[uú]nico$/i.test(txt(plazo)) ? 1 : null;
}

// Devuelve { rows, avisos:[{nivel:'error'|'warn', msg}], quincenaExport }
export function extraerCartera(filas) {
  const avisos = [];
  const avisar = (nivel, msg) => avisos.push({ nivel, msg });

  const iHdr = filas.findIndex(r => txt(r[0]).toUpperCase() === 'NOMBRE');
  if (iHdr < 0) throw new Error('No encontré la fila de encabezados (la que empieza con NOMBRE) en la hoja "Cartera Activa".');

  const filaQ = filas.slice(0, iHdr).find(r => txt(r[0]).toUpperCase() === 'QUINCENA');
  const quincenaExport = filaQ ? txt(filaQ[1]) : '';

  // Busca cada columna por su nombre, no por su posición
  const hdr = filas[iHdr].map(h => txt(h).toUpperCase());
  const idx = Object.fromEntries(COLS.map(c => [c, hdr.indexOf(c)]));
  const faltan = COLS.filter(c => idx[c] < 0);
  if (faltan.length) throw new Error('Al Excel le faltan estas columnas: ' + faltan.join(', ') + '. ¿Cambió el formato del export?');

  const rows = [];
  let totales = null;
  for (let k = iHdr + 1; k < filas.length; k++) {
    const r = filas[k];
    const nombre = txt(r[idx.NOMBRE]);
    if (/^TOTAL(ES)?\b/i.test(nombre)) { totales = r; break; }
    if (r.every(c => txt(c) === '')) continue; // fila vacía

    const donde = `Fila ${k + 1} (${nombre || 'sin nombre'})`;
    const o = {
      nombre, plazo: txt(r[idx.PLAZO]), estado: txt(r[idx.ESTADO]),
      monto: num(r[idx.MONTO]), pagoQ: num(r[idx['PAGO Q']]), qPag: num(r[idx['Q PAGADAS']]),
      qRest: num(r[idx['Q RESTANTES']]), saldo: num(r[idx.SALDO]), inicio: parseFecha(r[idx.INICIO]),
    };
    const malos = [
      ...(nombre ? [] : ['NOMBRE']),
      ...[['MONTO', 'monto'], ['PAGO Q', 'pagoQ'], ['Q PAGADAS', 'qPag'], ['Q RESTANTES', 'qRest'], ['SALDO', 'saldo']]
        .filter(([, f]) => !Number.isFinite(o[f])).map(([c]) => c),
      ...(o.inicio ? [] : ['INICIO']),
    ];
    if (malos.length) { avisar('error', `${donde}: dato vacío o inválido en ${malos.join(', ')}. No se incluyó.`); continue; }

    // Total de quincenas del préstamo
    const q = numQ(o.plazo);
    o.quincenas = q ?? o.qPag + o.qRest;
    if (q === null) avisar('warn', `${donde}: no reconozco el plazo "${o.plazo}". Usé pagadas + restantes = ${o.quincenas} quincenas.`);
    else if (o.qPag + o.qRest !== q) avisar('warn', `${donde}: Q pagadas + restantes da ${o.qPag + o.qRest}, pero el plazo es ${o.plazo}.`);
    if (!igualDinero(o.saldo, o.pagoQ * o.qRest)) avisar('warn', `${donde}: el saldo es ${mx(o.saldo)}, pero pago Q × Q restantes da ${mx(o.pagoQ * o.qRest)}.`);
    rows.push(o);
  }

  // Comparar contra los totales del propio Excel detecta filas perdidas
  if (!totales) avisar('warn', 'No encontré la fila TOTALES; no pude comprobar que se leyeron todas las cuentas.');
  else for (const [col, f] of [['MONTO', 'monto'], ['PAGO Q', 'pagoQ'], ['SALDO', 'saldo']]) {
    const esperado = num(totales[idx[col]]);
    const suma = rows.reduce((a, r) => a + r[f], 0);
    if (!Number.isFinite(esperado)) avisar('warn', `No pude comprobar el total de ${col}: la celda de TOTALES está vacía o no trae resultado.`);
    else if (!igualDinero(esperado, suma)) avisar('error', `La suma de ${col} que leí (${mx(suma)}) no coincide con TOTALES del Excel (${mx(esperado)}). Puede faltar alguna fila.`);
  }
  if (!rows.length) avisar('error', 'No encontré ninguna cuenta en la hoja.');
  return { rows, avisos, quincenaExport };
}
