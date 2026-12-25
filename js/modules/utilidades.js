// utilidades.js · Texto, números, dinero y fechas. Sin pantalla.

export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto',
  'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

export const txt = v => (v == null ? '' : String(v)).trim();

// Evita que un nombre con < o & rompa la página (o inyecte código)
export const esc = s => String(s ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Celda a número. Vacía o ilegible = NaN, nunca 0: un 0 inventado pasaría inadvertido.
export function num(v) {
  if (typeof v === 'number') return v;
  const s = txt(v).replace(/[$,\s]/g, '');
  return s === '' ? NaN : Number(s);
}

// ---- Dinero ----
// 333.1 * 3 da 999.3000000000001, por eso no se compara con ===
export const igualDinero = (a, b) => Math.abs(a - b) < 0.005;
export const centavos = n => Math.round(n * 100) / 100;
const esEntero = n => igualDinero(n, Math.round(n));

export function mx(n) {
  const d = esEntero(n) ? 0 : 2; // muestra centavos solo si existen
  const abs = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  return (n <= -0.005 ? '-$' : '$') + abs;
}
export const formatoExcel = n => (esEntero(n) ? '"$"#,##0' : '"$"#,##0.00');

// ---- Fechas ----
// Acepta "dd/mm/aaaa", fecha de Excel o número de serie de Excel
export function parseFecha(v) {
  if (typeof v === 'number') v = new Date(Date.UTC(1899, 11, 30) + v * 864e5);
  if (v instanceof Date) {
    return isNaN(v) ? null : new Date(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate());
  }
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(txt(v));
  if (!m) return null;
  const d = new Date(+m[3], +m[2] - 1, +m[1]);
  return d.getDate() === +m[1] && d.getMonth() === +m[2] - 1 ? d : null; // rechaza 31/02
}

const dos = n => String(n).padStart(2, '0');
export const ddmmaaaa = d => `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}`;
export const isoDe = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
export const deIso = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
