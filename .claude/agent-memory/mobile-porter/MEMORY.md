# Memoria — mobile-porter

_Última actualización: 2026-12-05 (2.ª corrida nocturna, rama `spec-14-invasores-juego-real`, foco INVASORES; 1.ª: SPEC 12 RANARIA)_

## Cómo medir (lo que funcionó)

- Dev server en :3000. Playwright 1.65.2 del cache npx (`C:/Users/Usuario/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright`) con `chromium.launch({ channel: "chrome" })`; sin dependencias nuevas.
- OJO: con `isMobile: true` el layout viewport se ensancha si hay desborde (innerWidth = scrollWidth, p. ej. 372/372 en 320). Para el culpable de scroll horizontal medir con un contexto **sin** `isMobile` a 320 px.
- En horizontal `.touch-pad` es `display: contents` → su rect es 0×0; medir los `.touch-btn`.
- Teclado virtual: aproximado achicando el viewport (55 % vertical / 45 % horizontal). Standalone: override de `matchMedia` (no hay CSS que dependa de `display-mode`).
- Corridas nocturnas: puede haber un build de producción ya levantado (p. ej. :4517); usarlo. El script completo (8 rutas × 5 viewports + standalone + partida) tarda ~4 min: correrlo en segundo plano.
- Ediciones de CSS hechas con `sed`/heredoc a veces no disparan el HMR de Turbopack: tocar el archivo con Edit.

## Estado por ruta (2026-12-05, después de las correcciones)

| Ruta                              | se                                | iphone | android | iphone-land | tablet | standalone            |
| --------------------------------- | --------------------------------- | ------ | ------- | ----------- | ------ | --------------------- |
| `/`                               | ok (era +52px)                    | ok     | ok      | ok          | ok     | falla (no instalable) |
| `/games` (+ filtro)               | ok                                | ok     | ok      | ok          | ok     | falla                 |
| `/games/ranaria`, `/games/gloton` | ok                                | ok     | ok      | ok          | ok     | falla                 |
| `/hall-of-fame`                   | ok (era +66px, cabecera solapada) | ok     | ok      | ok          | ok     | falla                 |
| `/about`                          | ok                                | ok     | ok      | ok          | ok     | falla                 |
| `/auth`, 404                      | ok                                | ok     | ok      | ok          | ok     | falla                 |

## Estado por juego (2026-12-05)

- Canvas 4:3 sin recortes en los 5 juegos y 5 viewports (aspect 1.33, backing 1600×1200).
- Vertical: CRT + mando caben bajo el nav **una vez desplazado** (iphone 512/778 px), pero al entrar el ▼ queda fuera (HUD 248 px) → pendiente-spec 13.
- Horizontal (844×390): mando a los costados, CRT 399×299 entero bajo el nav: ok. Rotar con botón mantenido no lo deja pegado al soltar: ok.
- Modal de iniciales: `inputMode`/`autoCapitalize`/`maxLength=3` ok, input a 16 px; con teclado (emulado) input y GUARDAR visibles, el título queda cortado arriba (se/iphone-land). Probé `.modal-bd` con `overflow-y: auto` + `align-items: flex-start` y empeoró (el input quedaba fuera en iphone-land): revertido, no repetir.
- SkinPicker en el CRT (ROCAS, RANARIA): opciones de 24 px de alto, 4 px de separación en ≤ 480 px → falla, pendiente-spec 13.
- Overlay de inicio táctil muestra instrucciones de teclado (`entry.controls`) → pendiente-spec 13 (lógica de GamePlayer).
- Canvas sin `touch-action: none` (salvo BLOCK BUSTER): arrastrar sobre el CRT desplaza la página. No se corrigió (en horizontal dejaría casi sin zona para desplazar): pendiente, preguntar al usuario.

## INVASORES (2026-12-05, sin cambios de código)

- Sin scroll horizontal en `/games/invasores` ni `/play` (5 viewports + standalone emulado); detalle sin objetivos < 44 px.
- Canvas 4:3 ok en todos. Mando `◀ ▶` 60 px (56 en se) con 10 px (8 en se) de separación, `FUEGO` 80 px (72 en se): ok. Mantener ▶+FUEGO a la vez: ambos `data-pressed`, no desplaza la página, se sueltan bien.
- Modal iniciales ok (16 px, `characters`, maxLength 3).
- Fallas heredadas (ya en SPEC 13, actualizada con medidas de INVASORES): en se el mando termina en y=740/568 al entrar; iphone/android entra justo (805/844, 821/915); iphone-land hay que desplazar 173 px; SkinPicker 24 px en ≤ 480; overlay de inicio muestra controles de teclado.
- Menor (motor, fuera de alcance): etiquetas `×4…×1` del canvas quedan ~7 px CSS en iphone-land/se.

## Corregido el 2026-12-05 (`app/globals.css`)

`.activity-grid`/`.contact-grid` a `minmax(0,1fr)`, `.pc-stamp` ≤ 400 px, `.hall-table` ≤ 420 px (3 columnas + fecha debajo; la regla de 720 px subía la cabecera a 12 px), `.crt` padding 10 px ≤ 480 px, `pointer: coarse` → `.btn/.chip/.lb-link/.auth-tabs button/.logo` ≥ 44 px, buscador entero clickeable e inputs a 16 px, `hover: none` sin lift de cards, separación 8 px en la cruceta/▼ de TETRIS (SPEC 11 pide ≥ 8), `100svh` en `.home-hero`, grilla de fondo pausada durante la partida y sin animación con reduced-motion.

## Decisiones del usuario

_(ninguna todavía; en SPEC 13 quedan dos por decidir: ubicación del SkinPicker en teléfonos y `short_name`)_

## Pendientes

- **SPEC 13 (`specs/13-pwa-app-instalable.md`, Draft 2026-12-05; ahora depende también de SPEC 14 y cubre 6 juegos)**: manifest, íconos, `export const viewport` (sin `viewport-fit`/`theme-color` hoy), `appleWebApp`, safe areas (ningún `env(safe-area-inset-*)` en el CSS), standalone, HUD compacto en teléfono, SkinPicker ≥ 44 px, ocultar `controls` con mando. Siguiente: aprobación → `/spec-impl 13-pwa-app-instalable`.
- Textos < 12 px en contenido (labels del HUD 10 px mono, `crt-bottom` 8 px pixel, `FUEGO`/`ROTAR` 8 px pixel, fechas 10–11 px): herencia del template; no corregido, evaluar con el usuario.
- Decidir `touch-action` del canvas en juegos con mando.
