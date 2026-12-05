# SPEC 10 — Skins por juego: CLÁSICO, NEÓN y RETRO (piloto en ROCAS)

> **Status:** Implemented
> **Depends on:** SPEC 05, SPEC 07
> **Date:** 2026-12-05
> **Objective:** Crear el sistema de skins de los juegos reales (tipo compartido, paletas por juego, selector en el Reproductor y persistencia de la elección) y estrenarlo en ROCAS con tres skins (`classic`, `neon`, `retro`) que pasan los mínimos de contraste medidos sobre fondo oscuro.

## Por qué existe esta spec

Cada motor pinta hoy con un único `COLORS` fijo en `lib/<game>/constants.ts`. El usuario quiere que todo juego jugable tenga al menos tres skins, y que todas se vean bien en el modo oscuro del Vault. Es un cambio transversal (motor, puente React, registro, `GamePlayer` y persistencia), así que se diseña primero aquí.

El usuario pidió empezar por el juego de asteroides: **ROCAS** (`rocas`, motor en `lib/asteroids/`, importado por `components/games/AsteroidsGame.tsx`). Esta spec deja el contrato listo para los demás juegos, pero solo conecta ROCAS. TETRIS, BLOCK BUSTER y SNAKE reciben sus skins en una spec siguiente que reutiliza este contrato.

`classic` es la paleta actual de ROCAS, migrada sin cambios: un jugador que nunca toca el selector no nota ninguna diferencia.

## Scope

**In:**

- **Tipos compartidos** en `lib/skins.ts` (nuevo, sin dependencias de React):
  - `SkinId = "classic" | "neon" | "retro"`, `SKIN_IDS` (en ese orden) y `DEFAULT_SKIN: SkinId = "classic"`.
  - `SKIN_NAMES: Record<SkinId, string>` = `CLÁSICO`, `NEÓN`, `RETRO`.
  - `SkinBase = { name: string; background: string; glow?: number }`. Cada juego extiende `SkinBase` con sus claves de color.
  - `isSkinId(value: unknown): value is SkinId`.
  - `skinStorageKey(gameId)` → `av:skin:<gameId>`.
  - `readStoredSkin(gameId): SkinId` y `writeStoredSkin(gameId, id)`. Usan `localStorage` dentro de `try/catch`: si no hay `window`, si `localStorage` lanza o si el valor guardado no es un `SkinId` válido, devuelven `DEFAULT_SKIN` sin error en la consola.
- **Paletas de ROCAS** en `lib/asteroids/skins.ts` (nuevo):
  - `AsteroidsSkin = SkinBase & { ship; asteroid; powerUp; bullet; flame; particle }`, todos `#rrggbb`.
  - `SKINS: Record<SkinId, AsteroidsSkin>` con las tres paletas de la tabla de abajo, y `DEFAULT_SKIN` reexportado.
  - Las tres skins tienen exactamente las mismas claves. Lo garantiza el tipo (`Record<SkinId, AsteroidsSkin>` sin claves opcionales salvo `glow`).
- **Motor de ROCAS:**
  - `COLORS` y `GLOW_BLUR` salen de `lib/asteroids/constants.ts`: sus valores pasan a `SKINS.classic`.
  - `createAsteroidsGame(canvas, { ...callbacks, skin?: SkinId })`. Sin `skin`, usa `DEFAULT_SKIN`.
  - El objeto devuelto suma `setSkin(id: SkinId)`: cambia la paleta activa **sin reiniciar la partida** (no toca puntuación, vidas, nivel, entidades ni fase) y pide un redibujo (`needsDraw = true`), así el cambio se ve también en pausa. Un `id` inválido se ignora.
  - `entities.ts` deja de importar colores: cada `draw(ctx, skin)` recibe la skin activa. `glow(ctx, color, blur)` usa `skin.glow ?? 0`; con `0` deja `shadowBlur = 0`.
  - Las partículas se pintan con `ctx.globalAlpha = alpha` y `strokeStyle = skin.particle` (en lugar de la cadena `rgba(255, 0, 110, a)`). El resultado visual en `classic` es idéntico.
  - El fondo se pinta con `skin.background`; el texto del temporizador `3x  N.Ns` y la etiqueta `3x` usan `skin.powerUp`.
  - Ningún literal de color (`#…`, `rgb(`, `rgba(`) queda en `engine.ts` ni en `entities.ts`.
- **Contrato de juegos** (`components/games/types.ts`):
  - `PlayableGameProps.skin?: SkinId`.
  - `PlayableGameEntry.skins?: { id: SkinId; name: string; swatch: string[] }[]` — lista para el selector, con 3 colores de muestra por skin (fondo, jugador, enemigo). Si una entrada no tiene `skins`, el selector no aparece.
- **Registro:** la entrada `rocas` suma `skins` derivado de `lib/asteroids/skins.ts` (`[background, ship, asteroid]` como muestra).
- **Puente React** `components/games/AsteroidsGame.tsx`: pasa `skin` al crear el motor y llama a `engine.setSkin(skin)` en un efecto cuando la prop cambia (mismo patrón que `paused`, con ref para el valor inicial).
- **Selector en `components/GamePlayer.tsx`** (diseñado con `/frontend-design`):
  - Aparece en la **pantalla de inicio** y en el overlay **EN PAUSA**, solo si `entry.skins` existe. No aparece en el modal de fin ni en juegos simulados.
  - Título `SKIN` y tres opciones `CLÁSICO` / `NEÓN` / `RETRO`, cada una con su muestra de 3 colores. Es un `role="radiogroup"` con `aria-checked` en la opción activa; la activa se distingue por algo más que el color (borde + marcador `▸`).
  - Estética del Vault: `font-pixel` para el título, `font-mono` para las opciones, borde `--line`, activa en `--cyan`. Cabe sin scroll en el CRT a 375 px de ancho.
  - Al hacer clic, la opción pierde el foco (`blur()`), para que ESPACIO, flechas y `P` sigan yendo al juego.
  - Elegir una skin la aplica al instante en el canvas (la pantalla de inicio ya dibuja el campo de rocas quieto, así que se ve el cambio) y la guarda con `writeStoredSkin(game.id, id)`.
- **Persistencia:** `GamePlayer` lee la skin con `useSyncExternalStore` (mismo patrón que `isTouch`): snapshot de servidor `DEFAULT_SKIN`, snapshot de cliente `readStoredSkin(game.id)`, suscripción al evento `storage` (y a un evento propio al escribir), así no hay warnings de hidratación y dos pestañas quedan sincronizadas.
- **Paletas de ROCAS:** ver la sección siguiente.

**Out of scope (para specs futuras):**

- Skins de TETRIS, BLOCK BUSTER y SNAKE (siguiente spec, con el mismo contrato).
- Skins de juegos simulados.
- Cambiar el look del sitio, el CRT, el HUD o los modales según la skin.
- Scanlines propias del canvas: el `.crt-screen::after` ya dibuja scanlines para todas las skins.
- Guardar la skin en Supabase o asociarla al jugador.
- Skins desbloqueables, de pago o por puntuación.
- Sonido.
- Tests automatizados.

## Paletas de ROCAS

Medidas con la fórmula de contraste WCAG 2.x (luminancia relativa sRGB) contra el `background` de cada skin. Mínimos: jugador (nave) ≥ 7:1; asteroides, power-up, balas, llama y texto en canvas ≥ 4,5:1; decoración (partículas) entre 1,5:1 y 3:1. Distinguibles: tono ≥ 25° o ratio de luminancia entre ellos ≥ 1,5:1.

| Clave        | Rol                     | `classic` (CLÁSICO) | ratio   | `neon` (NEÓN)           | ratio   | `retro` (RETRO) | ratio   |
| ------------ | ----------------------- | ------------------- | ------- | ----------------------- | ------- | --------------- | ------- |
| `background` | fondo                   | `#000000`           | —       | `#0a0a0f` (`--bg`)      | —       | `#050a06`       | —       |
| `ship`       | jugador                 | `#00f5ff`           | 15,50:1 | `#00f5ff` (`--cyan`)    | 14,58:1 | `#c4ffc9`       | 17,57:1 |
| `asteroid`   | enemigo                 | `#ff006e`           | 5,48:1  | `#00ff88` (`--green`)   | 14,73:1 | `#2e9e45`       | 5,79:1  |
| `powerUp`    | power-up + texto `3x`   | `#f5ff00`           | 19,19:1 | `#ff006e` (`--magenta`) | 5,15:1  | `#6fdc80`       | 11,62:1 |
| `bullet`     | proyectil               | `#e6e9ff`           | 17,46:1 | `#f5ff00` (`--yellow`)  | 18,05:1 | `#c4ffc9`       | 17,57:1 |
| `flame`      | llama del propulsor     | `#f5ff00`           | 19,19:1 | `#ff006e` (`--magenta`) | 5,15:1  | `#6fdc80`       | 11,62:1 |
| `particle`   | partículas (decoración) | `#ff006e`           | 5,48:1* | `#00663b`               | 2,79:1  | `#1a5c29`       | 2,48:1  |
| `glow`       | `shadowBlur`            | `8`                 |         | `16`                    |         | `0` (sin glow)  |         |

\* `classic` conserva las partículas magenta de hoy (5,48:1 al nacer, por encima del rango de decoración). Se desvanecen con el alfa hasta 0, y cambiarlas rompería la regla de que `classic` es idéntica a la paleta actual. Excepción aceptada solo para `classic`.

Distinguibilidad (pares con significado distinto):

| Par                  | `classic`     | `neon`        | `retro`         |
| -------------------- | ------------- | ------------- | --------------- |
| nave / asteroide     | 152° · 2,83:1 | 30° · 1,01:1  | 7° · **3,04:1** |
| nave / power-up      | 120° · 1,24:1 | 152° · 2,83:1 | 4° · **1,51:1** |
| asteroide / power-up | 88° · 3,50:1  | 178° · 2,86:1 | 3° · **2,01:1** |
| asteroide / bala     | 101° · 3,19:1 | 90° · 1,23:1  | 7° · **3,04:1** |
| power-up / bala      | 170° · 1,10:1 | 88° · 3,50:1  | 4° · **1,51:1** |

Todos pasan. `retro` es monocromo verde fósforo: los elementos se separan solo por luminancia (en negrita), con 5 colores en total (fondo, `#c4ffc9`, `#6fdc80`, `#2e9e45`, `#1a5c29`). La nave y sus balas comparten el tono más brillante; el power-up y la llama, el intermedio.

Notas de diseño:

- **CLÁSICO:** los `COLORS` actuales 1:1, incluido el fondo `#000` del canvas y el glow de 8.
- **NEÓN:** tokens de `:root` sobre `--bg`, con los roles reordenados para que se vea distinta de `classic`: rocas verdes, power-up magenta, balas amarillas y glow doble (16). El glow nunca es la única señal: todos los colores base pasan el contraste sin él. Las partículas son verde oscuro para no competir con las rocas.
- **RETRO:** monitor vectorial de fósforo verde, sin glow y sin blanco puro. Paleta original, no copiada de ningún juego comercial.

## Data model

No hay cambios en Supabase. Estructuras nuevas en el cliente:

```ts
// lib/skins.ts
export type SkinId = "classic" | "neon" | "retro";
export const SKIN_IDS: readonly SkinId[] = ["classic", "neon", "retro"];
export const DEFAULT_SKIN: SkinId = "classic";
export const SKIN_NAMES: Record<SkinId, string> = {
  classic: "CLÁSICO",
  neon: "NEÓN",
  retro: "RETRO",
};
export interface SkinBase {
  name: string;
  background: string;
  /** shadowBlur for the main elements; 0 or absent = no glow. */
  glow?: number;
}
```

```ts
// lib/asteroids/skins.ts
export interface AsteroidsSkin extends SkinBase {
  ship: string;
  asteroid: string;
  powerUp: string;
  bullet: string;
  flame: string;
  particle: string;
}

export const SKINS: Record<SkinId, AsteroidsSkin> = {
  classic: {
    name: SKIN_NAMES.classic,
    background: "#000000",
    ship: "#00f5ff", // --cyan
    asteroid: "#ff006e", // --magenta
    powerUp: "#f5ff00", // --yellow
    bullet: "#e6e9ff", // --ink
    flame: "#f5ff00", // --yellow
    particle: "#ff006e", // --magenta, alpha fades in the engine
    glow: 8,
  },
  neon: {
    name: SKIN_NAMES.neon,
    background: "#0a0a0f", // --bg
    ship: "#00f5ff", // --cyan
    asteroid: "#00ff88", // --green
    powerUp: "#ff006e", // --magenta
    bullet: "#f5ff00", // --yellow
    flame: "#ff006e", // --magenta
    particle: "#00663b",
    glow: 16,
  },
  retro: {
    name: SKIN_NAMES.retro,
    background: "#050a06",
    ship: "#c4ffc9",
    asteroid: "#2e9e45",
    powerUp: "#6fdc80",
    bullet: "#c4ffc9",
    flame: "#6fdc80",
    particle: "#1a5c29",
    glow: 0,
  },
};
```

`localStorage`: clave `av:skin:rocas`, valor `"classic" | "neon" | "retro"`. Cualquier otro valor se trata como `classic`.

## Estructura de archivos

```
lib/skins.ts                          (nuevo: SkinId, SkinBase, nombres, persistencia)
lib/asteroids/skins.ts                (nuevo: AsteroidsSkin, SKINS, DEFAULT_SKIN)
lib/asteroids/constants.ts            (modificado: sin COLORS ni GLOW_BLUR)
lib/asteroids/entities.ts             (modificado: draw(ctx, skin), glow con skin.glow)
lib/asteroids/engine.ts               (modificado: opción skin, setSkin, fondo/texto desde la skin)
components/games/types.ts             (modificado: PlayableGameProps.skin, PlayableGameEntry.skins)
components/games/registry.ts          (modificado: skins de rocas)
components/games/AsteroidsGame.tsx    (modificado: prop skin → motor)
components/GamePlayer.tsx             (modificado: selector + persistencia)
components/SkinPicker.tsx             (nuevo, opcional: el selector como componente aparte)
app/globals.css                       (modificado solo si el selector necesita clases propias)
```

Los motores de TETRIS, BLOCK BUSTER y SNAKE, sus puentes, `saveScore`, Supabase y las migraciones no cambian.

## Implementation plan

1. `npm run build` pasa antes de empezar. Consultar `node_modules/next/dist/docs/` solo si algo difiere de SPEC 05–09.
2. Crear `lib/skins.ts` y `lib/asteroids/skins.ts` con los valores exactos de esta spec. `npx tsc --noEmit` y `npm run lint` pasan.
3. Migrar el motor de ROCAS a la skin activa (`entities.ts`, `engine.ts`, `constants.ts`), con `skin` opcional y `setSkin`. Con `classic`, ROCAS se ve idéntico a antes (comparar capturas). `npm run build` pasa.
4. Ampliar `types.ts`, el registro y `AsteroidsGame.tsx`. `npm run build` pasa.
5. Diseñar el selector con `/frontend-design` y montarlo en `GamePlayer` (inicio y pausa) con la persistencia en `localStorage`. `npm run build` y `npm run lint` pasan.
6. Verificar los criterios de aceptación en el navegador y guardar las capturas en `.playwright/screenshots/skins/`.
7. Pasar el agente `skin-designer` para que vuelva a medir las paletas desde `lib/asteroids/skins.ts` y marque ROCAS como `ok` en `references/games-with-themes.md`.

## Acceptance criteria

- [x] `npm run build`, `npm run lint` y `npx tsc --noEmit` terminan sin errores.
- [x] Sin nada en `localStorage`, `/games/rocas/play` se ve igual que antes de esta spec (captura `rocas-classic.png` vs. una captura de `master`): fondo negro, nave cyan, rocas magenta, glow suave.
  - Verificado: `SKINS.classic` copia 1:1 los `COLORS`/`GLOW_BLUR` previos y el canvas pinta `#000000` sin `localStorage`; captura `rocas-classic.png`. No se hizo una comparación píxel a píxel contra `master` (las rocas se generan al azar).
- [x] La pantalla de inicio de ROCAS muestra el selector `SKIN` con `CLÁSICO` (activa), `NEÓN` y `RETRO`, cada una con su muestra de colores, sin tapar `PULSA ESPACIO PARA EMPEZAR` ni hacer scroll a 375 px de ancho.
- [x] Elegir `NEÓN` cambia al instante el campo de rocas a fondo `#0a0a0f`, rocas verdes y glow más intenso. Elegir `RETRO` lo pasa a verde fósforo sin glow. Capturas `rocas-neon.png` y `rocas-retro.png` en `.playwright/screenshots/skins/`.
- [x] Tras elegir una skin, ESPACIO empieza la partida (el botón del selector no se queda con el foco).
- [x] En pausa aparece el mismo selector. Cambiar de skin en pausa redibuja el canvas con la nueva paleta y, al reanudar, la puntuación, las vidas, el nivel, la nave y las rocas siguen exactamente igual.
- [x] Recargar la página conserva la skin elegida (`localStorage["av:skin:rocas"]`), sin warnings de hidratación en la consola.
- [x] Con `localStorage["av:skin:rocas"] = "xyz"`, la página carga en `CLÁSICO` sin errores.
- [x] El selector es accesible: `role="radiogroup"`, una opción con `aria-checked="true"`, navegable con Tab, y la opción activa se reconoce sin depender del color.
- [x] `engine.ts` y `entities.ts` de ROCAS no contienen literales de color (`grep -E "#[0-9a-fA-F]{3,8}|rgba?\(" lib/asteroids/engine.ts lib/asteroids/entities.ts` no devuelve nada).
- [x] Las tres skins de `lib/asteroids/skins.ts` tienen las mismas claves y los valores de la tabla de esta spec.
- [x] `/games/tetris/play`, `/games/block-buster/play` y `/games/snake/play` se ven y se comportan igual que antes y no muestran selector.
- [x] Un juego simulado (p. ej. `/games/gloton/play`) sigue igual y no muestra selector.

## Decisions

- **Yes:** tres skins por juego: `classic` (default, paleta actual), `neon` y `retro`. Decisión del usuario.
- **Yes:** empezar por ROCAS como piloto. Fue el juego que pidió el usuario; el contrato ya sirve para los demás.
- **Yes:** `classic` idéntica a los `COLORS` actuales, incluidas las partículas magenta aunque superen el rango de decoración.
- **Yes:** `neon` reordena los tokens del Vault (rocas verdes, power-up magenta) para diferenciarse de `classic`, que ya es neón.
- **Yes:** `retro` en verde fósforo monocromo (5 colores). Separar por luminancia es el compromiso de una paleta limitada; todos los pares pasan el ratio ≥ 1,5:1.
- **Yes:** cambiar de skin sin reiniciar la partida (`setSkin`), también en pausa.
- **Yes:** persistencia por juego en `localStorage` (`av:skin:<gameId>`), no en Supabase: no hay sesión real.
- **Yes:** partículas con `globalAlpha` y color hex, en lugar de la cadena `"r, g, b"`. Todas las claves de la skin quedan en el mismo formato y se pueden medir.
- **No:** selector en el modal de fin de partida. Ahí el foco es guardar las iniciales.
- **No:** scanlines dibujadas en el canvas para `retro`: el CRT ya las tiene.

## Risks

| Risk                                                                    | Mitigation                                                                                         |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `classic` cambia sin querer al migrar (glow, alfa de partículas, fondo) | Valores copiados 1:1 en la tabla y comparación de capturas contra `master`.                        |
| Hydration mismatch al leer `localStorage` en el render                  | `useSyncExternalStore` con snapshot de servidor `DEFAULT_SKIN`.                                    |
| `localStorage` lanza (modo privado, cuota)                              | `try/catch` en `readStoredSkin`/`writeStoredSkin`; fallback a `classic`.                           |
| El botón del selector se queda con el foco y ESPACIO/flechas lo activan | `blur()` tras el clic; el motor ya hace `preventDefault` de ESPACIO y flechas durante la partida.  |
| `shadowBlur = 16` en `neon` baja los FPS con muchas rocas               | Glow solo en nave, rocas, power-up y llama (como hoy). Si baja de 60 FPS, reducir a 12 y re-medir. |
| El selector no cabe en el CRT a 375 px                                  | Diseño compacto (una fila, muestras pequeñas); criterio de aceptación a 375 px.                    |

## What is **not** in this spec

- Skins de TETRIS, BLOCK BUSTER y SNAKE.
- Temas para el sitio, el HUD o los modales.
- Skins guardadas en Supabase o por usuario.
- Skins desbloqueables.
- Tests automatizados.

Cada uno de estos puntos, si llega, va en su propia spec.
