/**
 * Pixel-art heart drawn with SVG rects. Used inline in pixel-font text,
 * where the font has no "♥" glyph and the browser's fallback looks tiny.
 * Sized in `em`, so it follows the surrounding font size.
 */
const ROWS = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];

export default function PixelHeart() {
  return (
    <svg
      className="pixel-heart"
      viewBox="0 0 7 6"
      role="img"
      aria-label="corazón"
      shapeRendering="crispEdges"
    >
      {ROWS.flatMap((row, y) =>
        [...row].map((cell, x) =>
          cell === "X" ? (
            <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />
          ) : null,
        ),
      )}
    </svg>
  );
}
