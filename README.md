# Reporte quincenal · HD Crédit

PWA que convierte el Excel de cartera en el reporte quincenal (PDF y Excel). HTML, CSS y JS puro, sin build.
El Excel se procesa en el dispositivo: no hay servidor, login ni Firebase.

## Uso
1. **Elegir Excel de la cartera** (hoja `Cartera Activa`). Detecta la quincena y muestra el reporte.
2. **Guardar e imprimir / PDF**.

## Archivos
| Archivo | Qué hace |
|---|---|
| `js/errores.js` | Muestra en pantalla los errores que nadie atrapó |
| `js/app.js` | Botones, navegación y arranque |
| `js/modules/utilidades.js` | Dinero, números y fechas |
| `js/modules/quincena.js` | Fecha de cobro, folio y título |
| `js/modules/cartera.js` | Lee las filas y revisa que cuadren |
| `js/modules/calculo.js` | Reglas del reporte y comparativo |
| `js/modules/historial.js` | Historial (localStorage) y CSV |
| `js/modules/excel.js` | Lee y escribe `.xlsx` |
| `js/modules/vista.js` | HTML del reporte |
| `vendor/` | ExcelJS 4.4.0 (licencia MIT) |

## Probar
- Cálculos: `node --test tests/pruebas.mjs`
- App: `python3 -m http.server` y abrir `http://localhost:8000` (con doble clic al HTML no funciona: los módulos requieren servidor).

## Publicar un cambio
Sube la versión en `js/app.js` **y** en `service-worker.js`.

## Privacidad
El repo es público: nunca subas Excel, CSV ni cifras reales de la cartera. `.gitignore` bloquea `.xlsx` y `.csv`.
