// cartera.js · Convierte las filas del Excel en cuentas y revisa que cuadren. Sin pantalla.
import { txt, num, mx, igualDinero, parseFecha } from './utilidades.js';

const COLS = ['NOMBRE', 'MONTO', 'PAGO Q', 'PLAZO', 'Q PAGADAS', 'Q RESTANTES', 'SALDO', 'ESTADO', 'INICIO'];

// "12Q" -> 12 · "Pago único" -> 1 · cualquier otra cosa -> null
export function numQ(plazo) {
  const m = /^(\d+)\s*Q/i.exec(txt(plazo));
  if (m) return +m[1];
  return /^(pago\s+)?[uú]nico$/i.test(txt(plazo)) ? 1 : null;
}

// Situación según el texto de ESTADO. null = no lo reconozco (se avisa y cuenta como activo).
export function situacionDe(estado) {
  const t = txt(estado).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // sin acentos
  if (/\b(SIN|NO)\b.*ATRAS/.test(t)) return 'corriente';
  if (/\b(NO|SIN|POR)\b/.test(t)) return null; // "Por liquidar" no es "Liquidado"
  if (t.includes('ATRAS')) return 'atrasado';
  if (t.includes('LIQUID')) return 'liquidado';
  return /CORRIENTE|AL DIA|\bACTIV[OA]\b|VIGENTE/.test(t) ? 'corriente' : null;
}

const es = (celda, titulo) => txt(celda).toUpperCase() === titulo;

// Devuelve { rows, avisos:[{nivel:'error'|'warn', msg}], quincenaExport }
export function extraerCartera(filas) {
  const avisos = [];
  const avisar = (nivel, msg) => avisos.push({ nivel, msg });

  const iHdr = filas.findIndex(r => r.some(c => es(c, 'NOMBRE')));
  if (iHdr < 0) throw new Error('No encontré la fila de encabezados (la que trae NOMBRE) en la hoja "Cartera Activa".');

  const filaQ = filas.slice(0, iHdr).find(r => r.some(c => es(c, 'QUINCENA')));
  const quincenaExport = filaQ ? txt(filaQ[filaQ.findIndex(c => es(c, 'QUINCENA')) + 1]) : '';

  // Busca cada columna por su nombre, no por su posición
  const hdr = filas[iHdr].map(h => txt(h).toUpperCase());
  const idx = Object.fromEntries(COLS.map(c => [c, hdr.indexOf(c)]));
  const faltan = COLS.filter(c => idx[c] < 0);
  if (faltan.length) throw new Error('Al Excel le faltan estas columnas: ' + faltan.join(', ') + '. ¿Cambió el formato del export?');

  const rows = [];
  let totales = null;
  const raros = new Map(); // estado no reconocido -> nombres
  for (let k = iHdr + 1; k < filas.length; k++) {
    const r = filas[k];
    const nombre = txt(r[idx.NOMBRE]);
    if (r.every(c => txt(c) === '')) continue; // fila vacía
    if (es(nombre, 'NOMBRE') && es(r[idx.MONTO], 'MONTO')) continue; // encabezado repetido
    // Un cliente puede llamarse "Total Soluciones": la fila de totales no trae estado ni inicio
    const esTotales = /^TOTAL(ES)?\b/i.test(nombre) && !txt(r[idx.ESTADO]) && !txt(r[idx.INICIO]);
    if (totales) {
      if (!esTotales && nombre && parseFecha(r[idx.INICIO])) avisar('error', `Fila ${k + 1} (${nombre}): está después de TOTALES. No se incluyó.`);
      continue;
    }
    if (esTotales) { totales = r; continue; }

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

    o.situacion = situacionDe(o.estado) ?? 'corriente';
    if (situacionDe(o.estado) === null) raros.set(o.estado, [...(raros.get(o.estado) || []), nombre]);
    if ([o.monto, o.pagoQ, o.qPag, o.qRest, o.saldo].some(n => n < 0)) avisar('error', `${donde}: trae una cantidad negativa. Se incluyó tal cual; corrígela en tu app.`);
    if (!Number.isInteger(o.qPag) || !Number.isInteger(o.qRest)) avisar('warn', `${donde}: Q pagadas o restantes no es un número entero.`);
    if (o.qRest === 0 && o.situacion !== 'liquidado') avisar('warn', `${donde}: ya no le quedan quincenas, pero no dice "Liquidado". Su pago de ${mx(o.pagoQ)} sigue contando en el cobro.`);

    // Total de quincenas del préstamo
    const q = numQ(o.plazo);
    o.quincenas = q ?? o.qPag + o.qRest;
    if (q === null) avisar('warn', `${donde}: no reconozco el plazo "${o.plazo}". Usé pagadas + restantes = ${o.quincenas} quincenas.`);
    else if (o.qPag + o.qRest !== q) avisar('warn', `${donde}: Q pagadas + restantes da ${o.qPag + o.qRest}, pero el plazo es ${o.plazo}.`);
    if (!igualDinero(o.saldo, o.pagoQ * o.qRest)) avisar('warn', `${donde}: el saldo es ${mx(o.saldo)}, pero pago Q × Q restantes da ${mx(o.pagoQ * o.qRest)}.`);
    rows.push(o);
  }

  for (const [estado, nombres] of raros) avisar('warn', `No reconozco el estado "${estado || '(vacío)'}" de ${nombres.join(', ')}. Se contó como activo sin atraso.`);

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
