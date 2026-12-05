# Game jams de Arcade Vault

Índice de las jams del agente `game-jam`, la más reciente arriba. Cada juego tiene una spec técnica (`spec.md`, formato SPEC 07–09, `Status: Draft`, sin número) y un documento de diseño (`diseno.md`). Para implementar uno: `/add-game <id>`.

## 2026-12-04 · Tema: "SHOOTER · fixed shooter por oleadas"

Las tres propuestas son variantes para convertir el simulado `invasores` (SHOOTER, `cover-invaders`, green, `sort_order` 5). Se elige **una sola**: cualquiera se implementa con el id de catálogo `invasores`, en `lib/invasores/` y `components/games/InvasoresGame.tsx`, y solo necesita la migración `accepts_scores = true`. El título `INVASORES`, los textos y el cover no cambian.

| Juego             | Id                | Categoría | Mecánica central                                                                                              | Costo | Archivos                                                              |
| ----------------- | ----------------- | --------- | ------------------------------------------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------- |
| INVASORES · MAREA | `invasores-marea` | SHOOTER   | La formación baja sin pausa; cada impacto la empuja hacia arriba y la altura del frente multiplica (×4 a ×1). | S/M   | [spec](invasores-marea/spec.md) · [diseño](invasores-marea/diseno.md) |
| INVASORES · CROMA | `invasores-croma` | SHOOTER   | Cañón de 3 colores (`Z`/`X`/`C`): solo destruye su color; cadena de aciertos hasta ×8; el error rebota.       | M     | [spec](invasores-croma/spec.md) · [diseño](invasores-croma/diseno.md) |
| INVASORES · LANZA | `invasores-lanza` | SHOOTER   | Filas que corren como cintas en sentidos opuestos; disparo cargado que atraviesa con puntos ×1, ×2, ×4… ×32.  | M     | [spec](invasores-lanza/spec.md) · [diseño](invasores-lanza/diseno.md) |

**Favorito del agente:** INVASORES · MAREA — es el más fiel al texto del catálogo con los controles más simples (mover y disparar), su idea central (la presión del descenso convertida en multiplicador) es original y se entiende en 10 segundos, y es la más barata de implementar.
