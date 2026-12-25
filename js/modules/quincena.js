// quincena.js · Todo lo que depende de "qué quincena es": cobro, folio y título.
import { MESES } from './utilidades.js';

// "Segunda de Diciembre 2026" -> {tipo, mes, anio}. null si no se entiende.
export function leerQuincena(texto) {
  const m = /^(primera|segunda)\s+(?:quincena\s+)?de\s+([a-z]+)\s+(?:de[l]?\s+)?(\d{4})$/i.exec(String(texto ?? '').trim());
  if (!m) return null;
  const mes = MESES.findIndex(x => x.toLowerCase() === m[2].toLowerCase()) + 1;
  if (!mes) return null;
  return { tipo: m[1].toLowerCase() === 'primera' ? 'Primera' : 'Segunda', mes, anio: +m[3] };
}

export const quincenaDeHoy = hoy =>
  ({ tipo: hoy.getDate() <= 15 ? 'Primera' : 'Segunda', mes: hoy.getMonth() + 1, anio: hoy.getFullYear() });

// Cobro el 15 o el 30; en febrero, el último día del mes
export function fechaCobroDe({ tipo, mes, anio }) {
  const ultimo = new Date(anio, mes, 0).getDate();
  return new Date(anio, mes - 1, tipo === 'Primera' ? 15 : Math.min(30, ultimo));
}

const numero = ({ tipo, mes }) => (mes - 1) * 2 + (tipo === 'Primera' ? 1 : 2); // 1 a 24
const armarFolio = (anio, n) => `HDC-${anio}-${String(n).padStart(2, '0')}`;

export const folioDe = q => armarFolio(q.anio, numero(q));
export const folioAnterior = q => (numero(q) > 1 ? armarFolio(q.anio, numero(q) - 1) : armarFolio(q.anio - 1, 24));
export const tituloDe = q => `${q.tipo} de ${MESES[q.mes - 1]} ${q.anio}`;
export const nombreArchivo = q => `HDCredit_Reporte_${q.tipo}_${MESES[q.mes - 1]}_${q.anio}`;
