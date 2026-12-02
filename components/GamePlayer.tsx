"use client";

import Link from "next/link";
import {
  useEffect,
  useLayoutEffect,
  useReducer,
  useState,
  useSyncExternalStore,
} from "react";
import { PLAYABLE_GAMES } from "@/components/games/registry";
import type { PlayableStats } from "@/components/games/types";
import type { Game } from "@/lib/games";

// Score and level live together so the level-up rule runs in the same update
// as the score change. Level goes up once each time the score crosses a
// multiple of 2500 (2.500, 5.000, …).
type Progress = { score: number; level: number };
type ProgressAction = { type: "tick"; points: number } | { type: "reset" };

const INITIAL_PROGRESS: Progress = { score: 0, level: 1 };
const INITIAL_STATS: PlayableStats = { score: 0, lives: 3, level: 1 };

function progressReducer(state: Progress, action: ProgressAction): Progress {
  switch (action.type) {
    case "tick": {
      const score = state.score + action.points;
      const crossed = Math.floor(score / 2500) - Math.floor(state.score / 2500);
      const level = state.level + crossed;
      return { score, level };
    }
    case "reset":
      return INITIAL_PROGRESS;
  }
}

// Touch-only devices (no keyboard expected). False on the server to avoid hydration mismatches.
const TOUCH_QUERY = "(hover: none) and (pointer: coarse)";
function subscribeTouch(onChange: () => void) {
  const mql = window.matchMedia(TOUCH_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}
const getTouchSnapshot = () => window.matchMedia(TOUCH_QUERY).matches;
const getTouchServerSnapshot = () => false;

export default function GamePlayer({ game }: { game: Game }) {
  // Real game for this id, if any; otherwise the simulated match from SPEC 01.
  const RealGame = PLAYABLE_GAMES[game.id];
  const isReal = RealGame !== undefined;

  const [progress, dispatch] = useReducer(progressReducer, INITIAL_PROGRESS);
  const [simLives, setSimLives] = useState(3);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [name, setName] = useState("INVITADO");
  const [saved, setSaved] = useState(false);

  // Real-game state (SPEC 05).
  const [stats, setStats] = useState<PlayableStats>(INITIAL_STATS);
  const [started, setStarted] = useState(false);
  const [runId, setRunId] = useState(0);
  const isTouch = useSyncExternalStore(
    subscribeTouch,
    getTouchSnapshot,
    getTouchServerSnapshot,
  );

  const score = isReal ? stats.score : progress.score;
  const level = isReal ? stats.level : progress.level;
  const lives = isReal ? stats.lives : simLives;

  // Simulated match: every 220 ms add 10–99 points while playing.
  useEffect(() => {
    if (isReal || over || paused) return;
    const t = setInterval(
      () =>
        dispatch({ type: "tick", points: Math.floor(10 + Math.random() * 90) }),
      220,
    );
    return () => clearInterval(t);
  }, [isReal, over, paused]);

  // Real game: with cacheComponents, Activity hides this route instead of unmounting it and keeps
  // its state, while the engine is destroyed and recreated. Reset when hidden so returning shows a
  // fresh match whose HUD matches the new engine.
  useLayoutEffect(() => {
    if (!isReal) return;
    return () => {
      setStats(INITIAL_STATS);
      setStarted(false);
      setPaused(false);
      setOver(false);
      setSaved(false);
    };
  }, [isReal]);

  // Real game: auto-pause when the tab is hidden or the window loses focus, only while a match is
  // running (not on the start screen nor with the game-over modal open).
  useEffect(() => {
    if (!isReal || !started || over) return;
    const pause = () => setPaused(true);
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", pause);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", pause);
    };
  }, [isReal, started, over]);

  const restart = () => {
    dispatch({ type: "reset" });
    setSimLives(3);
    setPaused(false);
    setOver(false);
    setSaved(false);
    if (isReal) {
      setStats(INITIAL_STATS);
      setStarted(false);
      setRunId((r) => r + 1);
    }
  };

  const handleGameOver = (finalScore: number) => {
    setStats((s) => ({ ...s, score: finalScore }));
    setOver(true);
  };

  // P / Escape from the game: toggle PAUSE, only while the modal is closed.
  const handlePauseToggle = () => {
    if (!over) setPaused((p) => !p);
  };

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button className="btn yellow" onClick={() => setPaused((p) => !p)}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button className="btn magenta" onClick={() => setOver(true)}>
            FIN
          </button>
          <Link href={`/games/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {RealGame ? (
            <RealGame
              paused={paused || over}
              runId={runId}
              onStats={setStats}
              onStart={() => setStarted(true)}
              onGameOver={handleGameOver}
              onPauseToggle={handlePauseToggle}
            />
          ) : (
            <div className="game-arena">
              <div className="grid-floor"></div>
              <div className="enemy e1"></div>
              <div className="enemy e2"></div>
              <div className="enemy e3"></div>
              <div className="player-ship"></div>
            </div>
          )}
          {isReal && !started && !paused && !over && (
            <div
              className="crt-content"
              style={{ background: "rgba(0,0,0,0.55)", zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-cyan" style={{ fontSize: 26 }}>
                  {game.title}
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 16,
                    letterSpacing: "0.16em",
                    lineHeight: 2,
                  }}
                >
                  ← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA
                </div>
                <div
                  className="pixel neon-yellow"
                  style={{ fontSize: 13, marginTop: 20 }}
                >
                  PULSA ESPACIO PARA EMPEZAR
                </div>
                {isTouch && (
                  <div
                    className="mono neon-magenta"
                    style={{
                      fontSize: 11,
                      marginTop: 14,
                      letterSpacing: "0.16em",
                    }}
                  >
                    ESTE JUEGO REQUIERE TECLADO
                  </div>
                )}
              </div>
            </div>
          )}
          {paused && (
            <div
              className="crt-content"
              style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 10,
                    letterSpacing: "0.16em",
                  }}
                >
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {over && (
        <div className="modal-bd">
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-over-title"
          >
            <h2 id="game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {!saved ? (
              <div className="input-row">
                <input
                  value={name}
                  onChange={(e) =>
                    setName(e.target.value.toUpperCase().slice(0, 10))
                  }
                  placeholder="TUS INICIALES"
                  aria-label="Tus iniciales"
                />
                {/* Visual only: nothing is persisted in this MVP. */}
                <button className="btn yellow" onClick={() => setSaved(true)}>
                  GUARDAR PUNTUACIÓN
                </button>
              </div>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/games" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
