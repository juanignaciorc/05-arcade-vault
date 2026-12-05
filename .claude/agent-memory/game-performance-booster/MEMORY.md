# Memoria — game-performance-booster

_Última actualización: 2026-12-05 (creación del agente, sin auditorías todavía)_

## Estado conocido (lectura estática al crear el agente, sin medir)

- Juegos jugables: `rocas` (lib/asteroids), `tetris`, `block-buster`, `snake`, `ranaria`. Todos con un único rAF y `onStats` "only when a value changes".
- Uso intensivo de `ctx.shadowBlur` por entidad en todos los motores (candidato principal: sprites con glow cacheados).
- `app/globals.css` tiene varias animaciones infinitas (`gridscroll`, `flicker`, `pulse`, `blink`, `bob`, `drift`), `backdrop-filter: blur(8px)` y varios `filter: drop-shadow`.

## Líneas base medidas

_(vacío: completar en la primera auditoría)_

## Estado por ruta / juego

_(vacío)_

## Decisiones del usuario

_(ninguna todavía)_

## Pendientes

_(ninguno todavía)_
