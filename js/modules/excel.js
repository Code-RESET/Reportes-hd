// excel.js · Único archivo que conoce ExcelJS: lee el export y escribe el reporte.
import { ddmmaaaa, formatoExcel } from './utilidades.js';
import { cifras, esAtrasado, pct1, textoNuevos } from './calculo.js';

function libro() {
  if (typeof ExcelJS === 'undefined') throw new Error('no se cargó la librería de Excel. Recarga la página con internet.');
  return new ExcelJS.Workbook();
}

// Celda de ExcelJS a valor simple (fórmulas, texto con formato, hipervínculos)
function simple(v) {
  if (v == null || typeof v !== 'object' || v instanceof Date) return v ?? null;
  if ('result' in v) return simple(v.result);
  if (v.richText) return v.richText.map(t => t.text).join('');
  if ('text' in v) return simple(v.text);
  return null; // fórmula sin resultado o celda con error (#REF!)
}

export async function leerExcel(buffer) {
  const wb = libro();
  try { await wb.xlsx.load(buffer); }
  catch { throw new Error('el archivo está dañado o no es un .xlsx.'); }
  const ws = wb.getWorksheet('Cartera Activa');
  if (!ws) throw new Error('no trae la hoja "Cartera Activa". Hojas encontradas: ' + (wb.worksheets.map(w => w.name).join(', ') || 'ninguna'));
  const filas = [], totalF = ws.rowCount, totalC = ws.columnCount; // leerlos en cada vuelta es muy lento
  for (let f = 1; f <= totalF; f++) {
    const fila = [];
    for (let c = 1; c <= totalC; c++) fila.push(simple(ws.getCell(f, c).value));
    filas.push(fila);
  }
  return filas;
}

export async function crearExcel(D) {
  const { folio, titulo, datosAl, impreso, R, keep, nuevos, liquidados, prev } = D;
  const wb = libro();
  const ws = wb.addWorksheet('Reporte');
  const NAVY = 'FF1F3864', GRIS = 'FF555555';
  const linea = { style: 'thin', color: { argb: 'FF999999' } };
  const borde = { left: linea, right: linea, top: linea, bottom: linea };
  const relleno = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
  // Escribe una celda; si se da "hasta", combina el rango
  const poner = (celda, value, font, hasta) => {
    if (hasta) ws.mergeCells(`${celda}:${hasta}`);
    const c = ws.getCell(celda); c.value = value; c.font = font; return c;
  };
  const dinero = (c, v) => { c.numFmt = formatoExcel(v); };

  poner('A1', 'HD Crédit · Reporte de Cartera Activa', { bold: true, size: 16, color: { argb: NAVY } }, 'G1');
  poner('H1', 'Folio ' + folio, { bold: true, size: 12, color: { argb: NAVY } }, 'J1').alignment = { horizontal: 'right' };
  poner('A2', `Quincena: ${titulo}   ·   Datos al: ${datosAl}   ·   Impreso: ${impreso}`, { bold: true, size: 11 }, 'J2');

  const bloques = [['A', 'B'], ['C', 'D'], ['E', 'F'], ['G', 'J']];
  cifras(R, prev).forEach((it, k) => {
    const f = k < 4 ? 4 : 7, [a, b] = bloques[k % 4];
    poner(a + f, it.lab, { size: 9, bold: true, color: { argb: GRIS } }, b + f);
    const c = poner(a + (f + 1), it.f === '%' ? pct1(it.v) / 100 : it.v, { bold: true, size: 13 }, b + (f + 1));
    c.alignment = { horizontal: 'left' };
    if (it.f === '$') dinero(c, it.v);
    if (it.f === '%') c.numFmt = '0.0%';
    poner(a + (f + 2), it.delta ? 'vs ant.: ' + it.delta : '', { size: 8, color: { argb: GRIS } }, b + (f + 2));
  });
  poner('A10', prev ? `Comparativo contra ${prev.folio} (${prev.quincena}).` : 'vs. quincena anterior: sin dato (no está en el historial).',
    { italic: true, size: 8, color: { argb: GRIS } });

  const HR = 11; // fila de encabezados
  ['NOMBRE', 'MONTO', 'PAGO Q', 'PLAZO', 'Q PAG.', 'Q REST.', 'PAGADO', 'SALDO', 'ESTADO', 'INICIO'].forEach((h, i) => {
    const c = ws.getCell(HR, i + 1);
    c.value = h; c.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
    c.fill = relleno(NAVY); c.alignment = { horizontal: 'center' }; c.border = borde;
  });
  const COL_DINERO = [2, 3, 7, 8];
  keep.forEach((r, j) => {
    [r.nombre, r.monto, r.pagoQ, r.plazo, r.qPag, r.qRest, r.pagoQ * r.qPag, r.saldo, r.estado, ddmmaaaa(r.inicio)].forEach((v, i) => {
      const c = ws.getCell(HR + 1 + j, i + 1);
      c.value = v; c.border = borde; c.font = { size: 10 };
      if (COL_DINERO.includes(i + 1)) dinero(c, v);
      if (i > 0) c.alignment = { horizontal: 'center' };
      if (esAtrasado(r)) { c.fill = relleno('FFF8CBAD'); c.font = { size: 10, bold: true, color: { argb: 'FF9C0006' } }; }
      else if (r.qRest === 1) c.fill = relleno('FFE2EFDA');
      else if (j % 2) c.fill = relleno('FFF2F2F2');
    });
  });

  const T = HR + 1 + keep.length;
  const tot = { 1: `TOTALES (${keep.length} cuentas)`, 2: R.prestado, 3: R.cobro, 7: R.cobrado, 8: R.porCobrar };
  for (let i = 1; i <= 10; i++) {
    const c = ws.getCell(T, i);
    c.value = tot[i] ?? null; c.border = borde; c.fill = relleno('FFD9E1F2'); c.font = { bold: true };
    if (COL_DINERO.includes(i)) { dinero(c, tot[i]); c.alignment = { horizontal: 'center' }; }
  }

  const M = T + 2;
  const parrafo = (fila, texto, font) => {
    const c = poner('A' + fila, texto, font, 'J' + fila);
    c.alignment = { wrapText: true, vertical: 'top' };
    ws.getRow(fila).height = 13 * Math.ceil(texto.length / 110); // Excel no ajusta solo el alto de celdas combinadas
  };
  poner('A' + M, 'MOVIMIENTOS DE LA QUINCENA', { bold: true, size: 11, color: { argb: NAVY } });
  poner('A' + (M + 1), 'Préstamos nuevos (inician esta quincena, no pagan aún):', { bold: true, size: 9 });
  parrafo(M + 2, textoNuevos(nuevos), { size: 9 });
  poner('A' + (M + 3), 'Liquidados esta quincena:', { bold: true, size: 9 });
  if (liquidados.length) parrafo(M + 4, liquidados.map(r => r.nombre).join(';  ') + '  (los que el export marca como liquidados)', { size: 9 });
  else parrafo(M + 4, 'Sin dato: el export de la app no trae los liquidados.', { size: 9, italic: true, color: { argb: 'FF9C0006' } });
  poner('A' + (M + 6), 'Rojo: atrasado · Verde: le falta 1 pago · Orden alfabético · Pagado = Q pagadas × pago Q', { italic: true, size: 8, color: { argb: GRIS } });

  [22, 11, 11, 10, 7, 7, 11, 11, 14, 11].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  ws.pageSetup = {
    paperSize: 1, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 },
    printArea: `A1:J${M + 6}`, printTitlesRow: `${HR}:${HR}`,
  };
  ws.headerFooter.oddFooter = `&CFolio ${folio} · Página &P de &N`;
  return wb.xlsx.writeBuffer();
}
