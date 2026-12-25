// Pruebas de los cálculos. Correr con:  node --test tests/pruebas.mjs   (datos ficticios)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mx, num, igualDinero, parseFecha } from '../js/modules/utilidades.js';
import * as Q from '../js/modules/quincena.js';
import { extraerCartera, numQ, situacionDe } from '../js/modules/cartera.js';
import { calcularReporte, cifras, fueraDeFecha } from '../js/modules/calculo.js';
import { aCsv, deCsv, COLUMNAS } from '../js/modules/historial.js';

const HDR = ['NOMBRE', 'MONTO', 'PAGO Q', 'PLAZO', 'Q PAGADAS', 'Q RESTANTES', 'SALDO', 'ESTADO', 'INICIO'];
const base = () => [
  ['Cliente B', 3000, 500, '8Q', 7, 1, 500, 'Atrasado', '30/08/2026'],
  ['Cliente A', 5000, 625, '12Q', 4, 8, 5000, 'Al corriente', '15/10/2026'],
  ['Cliente C', 2000, 400, '8Q', 0, 8, 3200, 'Al corriente', '30/12/2026'],
  ['Cliente D', 1000, 300, '4Q', 0, 4, 1200, 'Al corriente', '15/01/2027'],
];
const hoja = (filas, tot) => {
  const s = i => filas.reduce((a, r) => a + r[i], 0);
  return [['QUINCENA', 'Segunda de Diciembre 2026'], [], HDR, ...filas, tot || ['TOTALES', s(1), s(2), '', '', '', s(6)]];
};
const niveles = r => r.avisos.map(a => a.nivel);

test('dinero y fechas', () => {
  assert.ok(igualDinero(333.1 * 3, 999.3));
  assert.equal(mx(1234), '$1,234'); assert.equal(mx(-1234.5), '-$1,234.50');
  assert.equal(parseFecha('31/02/2026'), null);
  assert.equal(parseFecha(46371).getTime(), new Date(2026, 11, 15).getTime());
});
test('quincena, cobro y folio', () => {
  const q = Q.leerQuincena('segunda de diciembre 2026');
  assert.deepEqual(q, { tipo: 'Segunda', mes: 12, anio: 2026 });
  assert.equal(Q.folioDe(q), 'HDC-2026-24');
  assert.equal(Q.folioAnterior({ tipo: 'Primera', mes: 1, anio: 2027 }), 'HDC-2026-24');
  assert.equal(Q.fechaCobroDe({ tipo: 'Segunda', mes: 2, anio: 2027 }).getDate(), 28);
  assert.equal(Q.leerQuincena('otra cosa'), null);
});
test('cartera correcta: sin avisos y cifras calculadas a mano', () => {
  const c = extraerCartera(hoja(base()));
  assert.deepEqual(c.avisos, []);
  const r = calcularReporte(c.rows, new Date(2026, 11, 30));
  assert.deepEqual(r.keep.map(x => x.nombre), ['Cliente A', 'Cliente B']);
  assert.deepEqual([r.nuevos.length, r.posteriores.length], [1, 1]);
  assert.deepEqual(r.resumen, { cuentas: 2, prestado: 8000, porCobrar: 5500, cobro: 1125,
    ganancia: 3500, cobrado: 6000, atrasados: 1, pct: 500 / 5500 }); // 625×12 + 500×8 − 8000 = 3500
});
test('centavos no dan falsa alarma', () => {
  const f = base(); f[0] = ['Cliente B', 2000, 333.1, '8Q', 5, 3, 999.3, 'Atrasado', '30/08/2026'];
  assert.deepEqual(extraerCartera(hoja(f)).avisos, []);
});
test('lo que antes fallaba en silencio ahora avisa', () => {
  assert.deepEqual(niveles(extraerCartera(hoja(base(), ['TOTALES', null, null, '', '', '', null]))), ['warn', 'warn', 'warn']);
  assert.deepEqual(niveles(extraerCartera(hoja(base(), ['TOTALES', 1, 1825, '', '', '', 9900]))), ['error']);
  const m = base(); m[1][3] = '6 meses';
  const c = extraerCartera(hoja(m));
  assert.equal(numQ('6 meses'), null); assert.equal(numQ('Pago único'), 1);
  assert.deepEqual(niveles(c), ['warn']); assert.equal(c.rows[1].quincenas, 12);
  const s = base(); s[1][8] = '';
  assert.ok(niveles(extraerCartera(hoja(s))).includes('error'));
});
test('solo 15 y 30: avisa del que inicia entre dos cobros', () => {
  const previo = q => Q.fechaCobroDe(Q.anterior(q)).getTime();
  assert.equal(previo({ tipo: 'Primera', mes: 1, anio: 2027 }), new Date(2026, 11, 30).getTime());
  assert.equal(previo({ tipo: 'Primera', mes: 3, anio: 2027 }), new Date(2027, 1, 28).getTime());
  const f = base(); f[0][8] = '20/12/2026'; f[1][8] = '15/12/2026';
  const r = calcularReporte(extraerCartera(hoja(f)).rows, new Date(2026, 11, 30));
  assert.deepEqual(fueraDeFecha(r.keep, new Date(2026, 11, 15)).map(x => x.nombre), ['Cliente B']);
});
test('faltan columnas: error claro', () => {
  assert.throws(() => extraerCartera([['NOMBRE', 'MONTO']]), /faltan estas columnas/);
});
test('CSV ida y vuelta, y celda vacía rechazada', () => {
  const f = Object.fromEntries(COLUMNAS.map((c, i) => [c, i < 3 ? 'x, "y"' : i + 0.5])); f.folio = 'HDC-2026-01';
  assert.deepEqual(deCsv(aCsv([f])), [f]);
  assert.throws(() => deCsv(COLUMNAS.join(',') + '\nHDC-2026-01,x,y,,1,1,1,1,1,1,1'), /vacío/);
});
test('comparativo', () => {
  const R = { cuentas: 2, prestado: 100, porCobrar: 1, cobro: 1, ganancia: 1, cobrado: 1, atrasados: 0, pct: 0.05 };
  const p = { cuentas: 3, prestado: 50, por_cobrar: 1, cobro_quincena: 1, ganancia_esperada: 1, cobrado: 1, atrasados: 0, pct_atraso: 3.1 };
  assert.deepEqual(cifras(R, p).map(c => c.delta), ['-1', '+$50', '$0', '$0', '$0', '$0', '0', '+1.9 pts']);
  assert.equal(cifras(R, null)[0].delta, '');
});

// ---- Fallas encontradas en la auditoría de la v2.2.1 ----
test('un cliente llamado "Total ..." no corta la lectura', () => {
  const f = base(); f.splice(1, 0, ['Total Soluciones', 3000, 500, '8Q', 7, 1, 500, 'Al corriente', '30/08/2026']);
  const c = extraerCartera(hoja(f));
  assert.equal(c.rows.length, 5); assert.deepEqual(c.avisos, []);
});
test('estados: negaciones y desconocidos', () => {
  const casos = { 'Atrasado': 'atrasado', 'EN ATRASO': 'atrasado', 'Liquidado': 'liquidado', 'Al corriente': 'corriente', 'Al día': 'corriente',
    'Sin atraso': 'corriente', 'No atrasado': 'corriente', 'Por liquidar': null, 'No liquidado': null, 'Vencido': null, '': null };
  for (const [t, s] of Object.entries(casos)) assert.equal(situacionDe(t), s, t);
  const f = base(); f[0][7] = 'Vencido';
  assert.deepEqual(niveles(extraerCartera(hoja(f))), ['warn']);
});
test('cuenta terminada sin liquidar, negativos y filas tras TOTALES avisan', () => {
  const a = base(); a[0] = ['Cliente B', 3000, 500, '8Q', 8, 0, 0, 'Al corriente', '30/08/2026'];
  assert.deepEqual(niveles(extraerCartera(hoja(a))), ['warn']);
  const b = base(); b[0][1] = -3000;
  assert.deepEqual(niveles(extraerCartera(hoja(b))), ['error']);
  assert.deepEqual(niveles(extraerCartera([...hoja(base()), base()[0]])), ['error']);
});
test('importes de texto: coma decimal se rechaza', () => {
  assert.equal(num('$1,234.50'), 1234.5); assert.equal(num('-$500'), -500);
  for (const t of ['1234,50', '1.234,50', '1,23', '', 'abc']) assert.ok(Number.isNaN(num(t)), t);
});
test('año fuera de rango y fecha de 1900 no se aceptan', () => {
  assert.equal(Q.leerQuincena('Primera de Enero 9926'), null);
  assert.equal(parseFecha(15), null);
});
test('CSV: punto y coma sí; repetidos, folio ajeno y fórmulas no', () => {
  const l = (folio, q) => [folio, q, 'x', 1, 2, 3, 4, 5, 6, 7, 3.1];
  const csv = (sep, ...f) => [COLUMNAS, ...f].map(x => x.join(sep)).join('\r\n');
  assert.equal(deCsv(csv(';', l('HDC-2026-23', 'Primera de Diciembre 2026')))[0].pct_atraso, 3.1);
  assert.throws(() => deCsv(csv(',', l('HDC-2026-01', 'a'), l('HDC-2026-01', 'b'))), /repetido/);
  assert.throws(() => deCsv(csv(',', l('HDC-2026-22', 'Primera de Diciembre 2026'))), /no corresponde/);
  assert.throws(() => deCsv(csv(',', l('HDC-2026-99', 'a'))), /folio/);
  assert.throws(() => deCsv(csv(',', l('HDC-2026-01', '=1+1'))), /fórmula/);
});
