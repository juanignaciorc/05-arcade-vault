# SPEC 13 — Arcade Vault como app instalable (PWA) y juego a pantalla completa en el teléfono

> **Status:** Draft
> **Depends on:** SPEC 01, SPEC 10, SPEC 11, SPEC 12, SPEC 14, SPEC 15, SPEC 16
> **Date:** 2026-12-05
> **Objective:** Que el Vault se pueda instalar en la pantalla de inicio (Android e iOS) y abrir como app a pantalla completa, respetando notch y barra de inicio, y que en el teléfono la partida (CRT + mando) se vea entera al entrar al Reproductor, sin tener que desplazar la página.

## Por qué existe esta spec

Auditoría mobile del 2026-12-05 (agente `mobile-porter`, Playwright con Chrome del sistema, viewports `se` 320×568, `iphone` 390×844, `android` 412×915, `iphone-land` 844×390, `tablet` 768×1024, con `isMobile` + `hasTouch`). Capturas en `.playwright/screenshots/mobile/<viewport>/`.

Hallazgos que no son un ajuste de CSS acotado y por eso se diseñan aquí:

1. **No es instalable.** No hay `app/manifest.ts` (ni `<link rel="manifest">`), ni íconos de app (solo `app/favicon.ico`; no existe `public/`), ni `apple-touch-icon`, ni `appleWebApp` en `metadata`. Emulando `display-mode: standalone` no hay ninguna regla que cambie: el CSS no tiene `@media (display-mode: standalone)`.
2. **Sin `export const viewport`.** El `<meta name="viewport">` es el que Next pone por defecto (`width=device-width, initial-scale=1`): sin `viewport-fit=cover`, sin `theme-color` (la barra del navegador queda blanca/gris sobre un sitio negro) y sin `color-scheme`.
3. **Sin safe areas.** `app/globals.css` no usa `env(safe-area-inset-*)` en ningún lado. Con `viewport-fit=cover` (necesario para que la app use toda la pantalla en iOS standalone) el nav quedaría bajo el notch y, en horizontal, la cruceta del mando bajo la isla/notch lateral.
4. **El juego no entra al abrir el Reproductor en vertical.** En `iphone` el HUD mide 248 px de alto (stats en dos filas + 4 botones en dos filas); el CRT empieza en y=388 y el mando termina en y≈900 con 844 px de pantalla: el ▼ de la cruceta (SNAKE, RANARIA) queda fuera hasta que el jugador desplaza la página a mano. Cabe todo una vez desplazado (512 px de los 778 libres bajo el nav), así que es un problema de orden/compacidad del layout, no de tamaño. Re-medido con INVASORES (SPEC 14) el 2026-12-05: HUD 254 px; el mando (`◀ ▶` + `FUEGO`, una sola fila) termina en y=740 con 568 px en `se` (fuera), y en y=805/821 en `iphone`/`android` (dentro, justo); en `iphone-land` el CRT empieza en y=252 de 390 y hay que desplazar 173 px antes de jugar. Re-medido con DUELO PIXEL (SPEC 15) el 2026-12-05: el mando (`▲ ▼` en una fila) termina en y=724 con 568 px en `se` (fuera), y en y=785/801 en `iphone`/`android` (dentro); en `iphone-land` el CRT ocupa y=258–557 de 390 y hay que desplazar ~180 px. Re-medido con GLOTÓN (SPEC 16) el 2026-12-05: HUD 254 px; la cruceta (3 filas de 60 px, 56 en `se`) termina en y=839 con 568 px en `se`, y en y=906/922 en `iphone`/`android`: el ▼ queda fuera **incluso en `iphone` y `android`**; en `iphone-land` el CRT ocupa y=252–563 de 390 (desplazar ~173 px).
5. **Selector de skins dentro del CRT con objetivos de 24 px** de alto y 4 px de separación en teléfonos (ROCAS, RANARIA, INVASORES, DUELO PIXEL, GLOTÓN: 88×24, 71×24 y 77×24 px en `iphone`). En `se` el overlay de inicio de DUELO PIXEL (título en dos líneas a 26 px + controles + aviso + skins) mide 202 px en una pantalla de 201 px: el título toca el borde superior. No se puede agrandar sin desbordar el overlay de inicio en 320 px.
6. **Instrucciones de teclado en el inicio táctil**: con el mando visible, el overlay sigue mostrando `← ↑ → ↓ / WASD SALTAR · P PAUSA` (texto de `entry.controls`).

## Scope

**In:**

- **Manifest** `app/manifest.ts` (convención de metadata de Next 16, ver `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/manifest.md`):
  - `name: "Arcade Vault"`, `short_name: "Vault"`, `description` igual a la de `metadata`.
  - `start_url: "/"`, `scope: "/"`, `display: "standalone"`, `orientation: "any"` (no se bloquea: los juegos se juegan en vertical y en horizontal).
  - `background_color` y `theme_color` = `--bg` (`#0a0a0f`).
  - `icons`: 192×192 y 512×512 `purpose: "any"`, y 512×512 `purpose: "maskable"` (logo dentro del 80 % central).
  - `categories: ["games", "entertainment"]`, `lang: "es"`.
- **Íconos** generados con `ImageResponse` (`next/og`), sin assets binarios nuevos: `app/icon.tsx` (512), `app/apple-icon.tsx` (180) y los del manifest (192, 512, maskable 512). El dibujo es el `logo-mark` del nav (triángulos magenta/cian sobre `--bg`) con el brillo neón del template; nada de texto pixel en el ícono.
- **Viewport** en `app/layout.tsx` con `export const viewport: Viewport` (no dentro de `metadata`, ver `generate-viewport.md`): `width: "device-width"`, `initialScale: 1`, `viewportFit: "cover"`, `themeColor: "#0a0a0f"`, `colorScheme: "dark"`. **No** se usa `maximumScale`/`userScalable: false` (accesibilidad: el zoom manual sigue permitido; el doble toque ya está cubierto por `touch-action`).
- **`metadata.appleWebApp`**: `capable: true`, `title: "Arcade Vault"`, `statusBarStyle: "black-translucent"`. Sin `startupImage` (fuera de alcance).
- **Safe areas** en `app/globals.css`:
  - `.av-nav`: `padding-top: max(<actual>, env(safe-area-inset-top))` y lo mismo a izquierda/derecha.
  - Footer (`components/Footer.tsx`, hoy con estilos inline): pasa a una clase `.av-footer` en `globals.css` con `padding-bottom` que suma `env(safe-area-inset-bottom)`. Mismo aspecto, el texto (11 px) sube a 12 px.
  - `.av-player` y `.touch-pad`: el mando nunca bajo la barra de inicio (`env(safe-area-inset-bottom)`).
  - Horizontal (`(orientation: landscape) and (max-height: 520px)`): las columnas laterales del mando suman `env(safe-area-inset-left/right)`.
  - `.av-mobile-panel` y `.modal-bd`: padding con los insets.
- **Modo standalone** (`@media (display-mode: standalone)` en CSS; en JS no hace falta):
  - Sin botón atrás del navegador: todas las pantallas deben poder volver desde la UI. Se verifica que existan: Reproductor → `SALIR`; detalle → link a la Biblioteca; Biblioteca/Salón/Acerca/Auth → nav; 404 → botón al inicio. Si alguna no lo tiene, se agrega un link "← VOLVER" con el estilo `btn ghost`.
  - `overscroll-behavior-y: none` en `html` para que el "pull to refresh" no recargue la app en medio de una partida.
- **Reproductor en teléfono (vertical, ≤ 480 px)** — mismo template, más compacto:
  - HUD en una sola banda: las 4 stats en una fila (`grid` de 4 columnas, valores a 12–14 px) y las acciones en una fila de 4 botones de 44 px de alto. Objetivo: CRT + mando visibles sin desplazar al entrar, en `se`, `iphone` y `android`.
  - Al empezar la partida (primer toque en el overlay) la página se coloca con el CRT bajo el nav (`scrollIntoView({ block: "start" })` en `GamePlayer`), para el caso en que igual no entre.
  - Con el mando visible, el overlay de inicio no muestra `entry.controls` (texto de teclado); muestra solo el título, `TOCA LA PANTALLA PARA EMPEZAR` y el selector.
  - `SkinPicker` en teléfonos: fuera del CRT (debajo, en el mismo bloque que el mando) o en el overlay con opciones de ≥ 44 px de alto y ≥ 8 px de separación — decisión abajo.
- **Fuera de una partida**, nada cambia en escritorio.

**Out of scope (para specs futuras):**

- Service worker, modo offline, caché de assets, notificaciones push, "instalar" con botón propio (`beforeinstallprompt`).
- `startupImage` de iOS (splash screens por resolución).
- Bloqueo de orientación (`screen.orientation.lock`) y Fullscreen API.
- Cambios en motores, `TouchPad`, skins o base de datos.

## Data model

Sin cambios en Supabase. Sin estado nuevo en el cliente.

## Estructura de archivos

| Archivo                              | Cambio                                                                                              |
| ------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `app/manifest.ts`                    | Nuevo.                                                                                              |
| `app/icon.tsx`, `app/apple-icon.tsx` | Nuevos (`ImageResponse`).                                                                           |
| `app/icons/[variant]/route.tsx`      | Nuevo: PNG 192 / 512 / maskable para el manifest.                                                   |
| `app/layout.tsx`                     | `export const viewport`, `metadata.appleWebApp`.                                                    |
| `app/globals.css`                    | Safe areas, `display-mode: standalone`, HUD compacto ≤ 480 px, `.av-footer`.                        |
| `components/Footer.tsx`              | Estilos inline → clase `.av-footer`.                                                                |
| `components/GamePlayer.tsx`          | Ocultar `controls` con mando; `scrollIntoView` al empezar; ubicación del `SkinPicker` en teléfonos. |

## Implementation plan

1. Viewport + `appleWebApp` en `app/layout.tsx`; comprobar el `<meta>` generado.
2. Íconos (`icon.tsx`, `apple-icon.tsx`, rutas del manifest) y `app/manifest.ts`; comprobar `/manifest.webmanifest` y que Chrome DevTools → Application → Manifest no tenga errores.
3. Safe areas en `globals.css` (nav, footer, player, mando vertical y horizontal, panel móvil, modal).
4. Reglas `display-mode: standalone` + revisión de "volver" en cada ruta.
5. HUD compacto ≤ 480 px y cambios del overlay de inicio en `GamePlayer`.
6. Re-auditoría con `mobile-porter` en los 5 viewports + standalone emulado.

## Acceptance criteria

- [ ] `GET /manifest.webmanifest` devuelve los campos de arriba; Chrome lo marca instalable (Lighthouse/DevTools sin errores de manifest).
- [ ] El `<head>` tiene `viewport` con `viewport-fit=cover`, `theme-color` `#0a0a0f`, `color-scheme` `dark`, `apple-touch-icon` y `apple-mobile-web-app-capable`/`mobile-web-app-capable`.
- [ ] Con `env(safe-area-inset-*)` simulados (top 47, bottom 34, left/right 47 en horizontal) ningún botón del nav, del HUD, del mando ni del modal queda dentro del área insegura. Capturas `iphone` e `iphone-land`.
- [ ] En `se`, `iphone` y `android` vertical, al abrir `/games/<id>/play` de los 8 juegos reales (incluidos INVASORES, DUELO PIXEL y GLOTÓN), el CRT completo y todos los botones del mando están dentro de la pantalla sin desplazar (medido: `pad.bottom ≤ innerHeight`).
- [ ] Objetivos del selector de skins ≥ 44 × 44 px con ≥ 8 px de separación en todos los viewports.
- [ ] En standalone emulado, cada ruta tiene una acción visible para volver.
- [ ] Sin scroll horizontal en ninguna ruta × viewport; `npm run lint` y `npx tsc --noEmit` sin errores.
- [ ] Capturas antes/después en `.playwright/screenshots/mobile/<viewport>/`.

## Decisions

- **`orientation: "any"`**: el usuario no pidió bloquear; SPEC 11 ya soporta las dos orientaciones.
- **Íconos por código (`ImageResponse`)** y no PNG en `public/`: no existe `public/` y así el ícono sigue la paleta del template.
- **Sin `userScalable: false`**: no se bloquea el zoom de accesibilidad.
- **A decidir por el usuario antes de aprobar:** ubicación del `SkinPicker` en teléfonos — (a) fuera del CRT, junto al mando (recomendado: libera el overlay y los botones pueden medir 44 px), o (b) dentro del overlay con botones grandes (en 320 px obliga a ocultar el título del juego).
- **A decidir:** `short_name` `"Vault"` o `"Arcade Vault"` (el segundo puede truncarse bajo el ícono en Android).

## Risks

- `viewport-fit=cover` sin safe areas completas tapa contenido con el notch: los pasos 1 y 3 van juntos en la misma PR.
- `statusBarStyle: "black-translucent"` superpone la barra de estado al nav en iOS: depende de `safe-area-inset-top`.
- Cambiar el HUD toca el template del Reproductor: solo ≤ 480 px, escritorio idéntico.

## What is **not** in this spec

Offline/service worker, splash screens, notificaciones, botón propio de instalación, bloqueo de orientación, pantalla completa por API, cambios de motores/skins/DB.
