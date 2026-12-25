# Code-Reset — Contexto del proyecto

Desarrollador: Ing. Luis Ángel Díaz Bernal. Empresa: CODE-RESET.

## Stack fijo (no cambiar sin que Angel lo pida)
- HTML + CSS + JS puro, ES6 modules. Sin build step, sin npm install para correr.
- Debe correr sin instalar nada en Chrome, Safari (iOS), Samsung Internet, Firefox.
- PWA: manifest.json + service-worker.js + ícono personalizado.
- Backend: Firebase (Auth + Firestore).
- Arquitectura modular: un archivo por función en /js y /js/modules.
- Navegación por routing (hash), sin recargar la página.
- Responsive: PC, tablet, iPhone, Android.

## Pantalla de login obligatoria
Logo pequeño (`assets/logo-code-reset.png`, triángulo azul) + "Desarrollado por: Ing. Luis Ángel Díaz Bernal" + "Compañía: CODE-RESET".

## Logo de Code-Reset
- Usar siempre `assets/logo-code-reset.png`. Nunca el relojito verde del esqueleto viejo (`logo.svg`).
- En PNG, no SVG: el modo oscuro de algunos navegadores cambia los colores del SVG.
- Los íconos de instalación (`icon-192.png`, `icon-512.png`) son los de cada app o cliente; si no hay, el de Code-Reset.

## Cómo agregar un módulo nuevo
1. Copiar js/modules/dashboard.js y renombrar.
2. Escribir su render(container, user).
3. Registrarlo en el arreglo MODULES de js/router.js.

## Antes de dar por terminado un proyecto
- Probar en Chrome, Safari iOS, Samsung Internet.
- Escribir y probar Firestore security rules (cuidado: en NEXORA hubo un bug donde puede()
  existía pero nunca se llamaba, y todos terminaban con acceso admin).
- Confirmar que la app es instalable como PWA en Android e iOS.
- Actualizar CACHE_VERSION en service-worker.js si se tocó el shell base.

## Estilo de trabajo con Angel
Angel es el arquitecto/product owner: revisa, prueba y despliega, pero no escribe todo
el código a mano. Explica brevemente el "por qué" de las decisiones técnicas.
