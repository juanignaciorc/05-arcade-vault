import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Share image for every route (file-based metadata is inherited by nested
// segments): what WhatsApp, X, Discord, Slack… show when a link is shared.
// Generated once at build time. Colors are the :root tokens of globals.css;
// the font is the same Press Start 2P the UI loads from Google Fonts, vendored
// in assets/fonts (OFL) because ImageResponse needs the TTF bytes.

export const alt =
  "Arcade Vault — juega online y compite por la puntuación más alta";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BG = "#0a0a0f";
const INK = "#e6e9ff";
const INK_DIM = "#8a8fb5";
const CYAN = "#00f5ff";
const MAGENTA = "#ff006e";

const GAMES = [
  "ROCAS",
  "TETRIS",
  "BLOCK BUSTER",
  "SNAKE",
  "RANARIA",
  "INVASORES",
  "DUELO PIXEL",
  "GLOTÓN",
];

export default async function Image() {
  const pixel = await readFile(
    join(process.cwd(), "assets/fonts/PressStart2P-Regular.ttf"),
  );

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        background: BG,
        fontFamily: "Press Start 2P",
        color: INK,
      }}
    >
      {/* glow washes, as in .av-bg */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          backgroundImage: `radial-gradient(90% 70% at 15% 0%, rgba(255,0,110,0.22), transparent 70%), radial-gradient(90% 70% at 85% 100%, rgba(0,245,255,0.2), transparent 70%)`,
        }}
      />
      {/* floor grid */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 260,
          display: "flex",
          backgroundImage: `linear-gradient(to right, rgba(0,245,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,245,255,0.22) 1px, transparent 1px)`,
          backgroundSize: "60px 60px",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 260,
          display: "flex",
          backgroundImage: `linear-gradient(to bottom, ${BG}, rgba(10,10,15,0.35) 55%, ${BG})`,
        }}
      />

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "84px 88px 0",
          flexGrow: 1,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          {/* .logo-mark, scaled up */}
          <div
            style={{
              width: 150,
              height: 150,
              display: "flex",
              backgroundImage: `linear-gradient(135deg, ${MAGENTA} 50%, ${CYAN} 50%)`,
              border: "3px solid rgba(255,255,255,0.25)",
              boxShadow: `0 0 48px rgba(0,245,255,0.55), 0 0 90px rgba(255,0,110,0.35)`,
            }}
          />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 26,
              fontSize: 84,
              letterSpacing: 6,
            }}
          >
            <div
              style={{
                color: CYAN,
                textShadow: `0 0 18px rgba(0,245,255,0.8), 0 0 40px rgba(0,245,255,0.45)`,
              }}
            >
              ARCADE
            </div>
            <div
              style={{
                color: MAGENTA,
                textShadow: `0 0 18px rgba(255,0,110,0.8), 0 0 40px rgba(255,0,110,0.45)`,
              }}
            >
              VAULT
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            marginTop: 56,
            fontSize: 24,
            lineHeight: 1.6,
            color: INK,
          }}
        >
          Juega online y compite por la puntuación más alta.
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "14px 18px",
          padding: "0 88px 56px",
          fontSize: 15,
          color: INK_DIM,
        }}
      >
        {GAMES.map((name, i) => (
          <div
            key={name}
            style={{ display: "flex", alignItems: "center", gap: 18 }}
          >
            {i > 0 && (
              <div
                style={{
                  width: 8,
                  height: 8,
                  display: "flex",
                  background: i % 2 ? MAGENTA : CYAN,
                }}
              />
            )}
            {name}
          </div>
        ))}
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Press Start 2P", data: pixel, style: "normal", weight: 400 },
      ],
    },
  );
}
