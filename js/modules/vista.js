// vista.js · Convierte datos en HTML. No calcula ni guarda nada.
import { esc, mx, ddmmaaaa } from './utilidades.js';
import { cifras, esAtrasado, pct1, textoNuevos } from './calculo.js';

const NIVELES = { error: 'Revisa antes de imprimir:', warn: 'Atención:', info: 'Nota:' };

export function htmlAvisos(avisos) {
  const cajas = Object.entries(NIVELES).map(([nivel, tit]) => {
    const l = avisos.filter(a => a.nivel === nivel);
    return l.length ? `<div class="aviso ${nivel}"><b>${tit}</b><ul>${l.map(a => `<li>${esc(a.msg)}</li>`).join('')}</ul></div>` : '';
  }).join('');
  const limpio = !avisos.some(a => a.nivel !== 'info'); // solo se afirma si de verdad se comprobó
  return (limpio ? '<div class="aviso ok">✓ El Excel se leyó completo y los totales cuadran.</div>' : '') + cajas;
}

export function htmlReporte({ folio, titulo, datosAl, impreso, R, keep, nuevos, liquidados, prev }) {
  const valor = it => (it.f === '$' ? mx(it.v) : it.f === '%' ? pct1(it.v).toFixed(1) + '%' : it.v);
  const resumen = cifras(R, prev).map(it => `<div><div class="lab">${it.lab}</div><div class="val">${valor(it)}</div>
    <div class="delta">${it.delta ? 'vs ant.: ' + it.delta : '&nbsp;'}</div></div>`).join('');
  const td = celdas => celdas.map(c => `<td>${esc(c)}</td>`).join('');
  const filas = keep.map((r, j) => {
    const clase = esAtrasado(r) ? 'rojo' : r.qRest === 1 ? 'verde' : j % 2 ? 'zebra' : '';
    return `<tr class="${clase}">${td([r.nombre, mx(r.monto), mx(r.pagoQ), r.plazo, r.qPag, r.qRest,
      mx(r.pagoQ * r.qPag), mx(r.saldo), r.estado, ddmmaaaa(r.inicio)])}</tr>`;
  }).join('');
  return `<article class="hoja">
    <div class="titulo"><h1>HD Crédit · Reporte de Cartera Activa</h1><span class="folio">Folio ${esc(folio)}</span></div>
    <div class="sub">Quincena: ${esc(titulo)} · Datos al: ${esc(datosAl)} · Impreso: ${esc(impreso)}</div>
    <div class="resumen">${resumen}</div>
    <div class="nota">${prev ? `Comparativo contra ${esc(prev.folio)} (${esc(prev.quincena)}).` : 'vs. quincena anterior: sin dato (no está en el historial).'}</div>
    <table class="rep"><thead><tr><th>NOMBRE</th><th>MONTO</th><th>PAGO Q</th><th>PLAZO</th><th>Q PAG.</th><th>Q REST.</th><th>PAGADO</th><th>SALDO</th><th>ESTADO</th><th>INICIO</th></tr></thead>
    <tbody>${filas}<tr class="tot">${td([`TOTALES (${keep.length} cuentas)`, mx(R.prestado), mx(R.cobro), '', '', '', mx(R.cobrado), mx(R.porCobrar), '', ''])}</tr></tbody></table>
    <div class="mov"><h3>MOVIMIENTOS DE LA QUINCENA</h3>
      <p><b>Préstamos nuevos (inician esta quincena, no pagan aún):</b><br>${esc(textoNuevos(nuevos))}</p>
      <p><b>Liquidados esta quincena:</b><br>${liquidados.length
        ? esc(liquidados.map(r => r.nombre).join(';  ')) + ' (los que el export marca como liquidados)'
        : '<span class="sindato">Sin dato: el export de la app no trae los liquidados.</span>'}</p>
    </div>
    <div class="leyenda">Rojo: atrasado · Verde: le falta 1 pago · Orden alfabético · Pagado = Q pagadas × pago Q</div>
  </article>`;
}

export function htmlHistorial(filas) {
  if (!filas.length) return '<tr><td>Aún no hay quincenas guardadas. Si tienes un historial.csv, impórtalo.</td></tr>';
  const th = ['Folio', 'Quincena', 'Cuentas', 'Prestado', 'Por cobrar', 'Cobro Q', 'Atr.', '% atr.', ''];
  return `<tr>${th.map(t => `<th>${t}</th>`).join('')}</tr>` + filas.map(f =>
    `<tr>${[f.folio, f.quincena, f.cuentas, mx(f.prestado), mx(f.por_cobrar), mx(f.cobro_quincena), f.atrasados, f.pct_atraso + '%']
      .map(c => `<td>${esc(c)}</td>`).join('')}<td><button class="sec chico" data-borrar="${esc(f.folio)}">Borrar</button></td></tr>`).join('');
}
