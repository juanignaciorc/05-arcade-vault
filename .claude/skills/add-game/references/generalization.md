# Generalización del Reproductor (se hace una sola vez)

SPEC 05 dejó el registro preparado para más juegos, pero dos cosas de `GamePlayer` quedaron pensadas para ROCAS:

1. La pantalla de inicio tiene hardcodeados los controles (`← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA`) y `PULSA ESPACIO PARA EMPEZAR`.
2. `PlayableStats` exige `lives` y `level`, aunque hay juegos sin vidas (tetris) o sin niveles.

El usuario decidió **generalizar el contrato** la primera vez que un juego lo necesite, dentro de la spec de ese juego, en lugar de forzar cada juego a fingir datos o de agregar un `switch` por id en `GamePlayer`.

## Cómo saber si ya está hecho

Mira el código, no esta nota: `components/games/registry.ts` y `components/games/types.ts`. Si el registro ya guarda entradas con metadatos y `lives`/`level` ya son opcionales, la generalización está hecha. Úsala y no la rehagas. Si una spec posterior la hizo de otra forma, sigue esa forma.

## El cambio

```ts
// components/games/types.ts
export interface PlayableStats {
  score: number;
  lives?: number; // ausente → el HUD muestra "—"
  level?: number; // ausente → el HUD muestra "—"
}

export interface PlayableGameEntry {
  component: ComponentType<PlayableGameProps>;
  /** Línea de controles de la pantalla de inicio, en mayúsculas, separada por " · ". */
  controls: string;
  /** Nombre visible de la tecla de inicio: "ESPACIO", "ENTER"… */
  startKey: string;
}
```

```ts
// components/games/registry.ts
export const PLAYABLE_GAMES: Partial<Record<string, PlayableGameEntry>> = {
  rocas: {
    component: dynamic(() => import("./AsteroidsGame"), { ssr: false }),
    controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA",
    startKey: "ESPACIO",
  },
  // …
};
```

En `GamePlayer`:

- `const entry = PLAYABLE_GAMES[game.id]; const RealGame = entry?.component;`. `isReal` y `canSave` no cambian de significado.
- La pantalla de inicio usa `entry.controls` y `PULSA {entry.startKey} PARA EMPEZAR`.
- HUD: si `lives` no está definido, `Vidas` muestra `—`; si `level` no está definido, `Nivel` muestra `—`. Para ROCAS y para los simulados, el HUD debe verse **idéntico** a como se ve hoy.
- `INITIAL_STATS` se define por juego o con los campos que el juego reporte. Lo importante es que, tras `JUGAR DE NUEVO`, el HUD no muestre valores del juego anterior.

Alternativa aceptable si la spec la justifica: ocultar la celda (`Vidas`/`Nivel`) en lugar de mostrar `—`. Decídelo en la spec y sé consistente.

## Regresión obligatoria

Esta generalización toca el Reproductor de todos los juegos. La spec incluye estos criterios:

- [ ] `/games/rocas/play` muestra los mismos controles, `PULSA ESPACIO PARA EMPEZAR` y el mismo HUD que antes.
- [ ] Un juego simulado sigue igual: puntuación que sube sola, 3 vidas, sin pantalla de inicio.
- [ ] `npm run build` y `npm run lint` pasan.

Agrega una entrada en la sección Decisions de la spec: **Yes:** generalizar registro y stats, y por qué (el juego X no tiene vidas, sus controles son otros). **No:** `switch` por id en `GamePlayer` ni reportar vidas falsas.
