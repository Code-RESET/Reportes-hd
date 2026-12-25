// calculo.js · Reglas del reporte: quién entra, cifras del resumen y comparativo. Sin pantalla.
import { centavos, mx } from './utilidades.js';

export const esAtrasado = r => r.estado.toUpperCase().includes('ATRAS');
const esLiquidado = r => r.estado.toUpperCase().includes('LIQUID');

export function calcularReporte(rows, fechaCobro) {
  const cobro = fechaCobro.getTime();
  const keep = [], nuevos = [], liquidados = [], posteriores = [];
  for (const r of rows) {
    const inicio = r.inicio.getTime();
    if (esLiquidado(r)) liquidados.push(r);
    else if (inicio === cobro) nuevos.push(r);     // empieza el día de cobro: va a Movimientos
    else if (inicio > cobro) posteriores.push(r);  // empieza después: se omite y se avisa
    else keep.push(r);
  }
  keep.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));

  const suma = (lista, f) => centavos(lista.reduce((a, r) => a + f(r), 0));
  const atrasados = keep.filter(esAtrasado);
  const prestado = suma(keep, r => r.monto);
  const porCobrar = suma(keep, r => r.saldo);
  const resumen = {
    cuentas: keep.length,
    prestado,
    porCobrar,
    cobro: suma(keep, r => r.pagoQ),
    ganancia: centavos(suma(keep, r => r.pagoQ * r.quincenas) - prestado),
    cobrado: suma(keep, r => r.pagoQ * r.qPag),
    atrasados: atrasados.length,
    pct: porCobrar ? suma(atrasados, r => r.saldo) / porCobrar : 0,
  };
  return { keep, nuevos, liquidados, posteriores, resumen };
}

// Los préstamos solo inician el 15 o el 30. Uno que inicia entre dos cobros trae mal la fecha.
export const fueraDeFecha = (keep, cobroAnterior) => keep.filter(r => r.inicio > cobroAnterior);

const pct1 = p => Math.round(p * 1000) / 10; // 0.0567 -> 5.7

// Renglón que se guarda en el historial (mismas columnas que historial.csv)
export const filaHistorial = D => ({
  folio: D.folio, quincena: D.titulo, datos_al: D.datosAl, cuentas: D.R.cuentas, prestado: D.R.prestado,
  por_cobrar: D.R.porCobrar, cobro_quincena: D.R.cobro, ganancia_esperada: D.R.ganancia,
  cobrado: D.R.cobrado, atrasados: D.R.atrasados, pct_atraso: pct1(D.R.pct),
});

// Las 8 cifras con su diferencia contra la quincena anterior (prev puede ser null)
export function cifras(R, prev) {
  const signo = (n, t) => (n > 0 ? '+' : '') + t;
  const cifra = (lab, v, f, antes) => {
    let delta = '';
    if (prev) {
      const n = centavos((f === '%' ? pct1(v) : v) - prev[antes]);
      delta = signo(n, f === '$' ? mx(n) : f === '%' ? n.toFixed(1) + ' pts' : String(n));
    }
    return { lab, v, f, delta };
  };
  return [
    cifra('CUENTAS', R.cuentas, '', 'cuentas'),
    cifra('TOTAL PRESTADO', R.prestado, '$', 'prestado'),
    cifra('POR COBRAR', R.porCobrar, '$', 'por_cobrar'),
    cifra('COBRO QUINCENA', R.cobro, '$', 'cobro_quincena'),
    cifra('GANANCIA ESPERADA', R.ganancia, '$', 'ganancia_esperada'),
    cifra('COBRADO A LA FECHA', R.cobrado, '$', 'cobrado'),
    cifra('ATRASADOS', R.atrasados, '', 'atrasados'),
    cifra('% SALDO EN ATRASO', R.pct, '%', 'pct_atraso'),
  ];
}

export const textoNuevos = nuevos => nuevos.map(r => `${r.nombre} ${mx(r.monto)} a ${r.plazo}`).join(';  ') || 'Ninguno';
