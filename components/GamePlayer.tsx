"use client";

import Link from "next/link";
import {
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { saveScore } from "@/app/games/[id]/play/actions";
import SkinPicker from "@/components/SkinPicker";
import TouchPad from "@/components/TouchPad";
import { PLAYABLE_GAMES } from "@/components/games/registry";
import type { PlayableStats } from "@/components/games/types";
import type { Game } from "@/lib/games";
import {
  readTouchPref,
  subscribeTouchPref,
  writeTouchPref,
  type GameInput,
  type TouchPref,
} from "@/lib/input";
import {
  DEFAULT_SKIN,
  readStoredSkin,
  subscribeStoredSkin,
  writeStoredSkin,
  type SkinId,
} from "@/lib/skins";

// Score and level live together so the level-up rule runs in the same update
// as the score change. Level goes up once each time the score crosses a
// multiple of 2500 (2.500, 5.000, …).
type Progress = { score: number; level: number };
type ProgressAction = { type: "tick"; points: number } | { type: "reset" };

const INITIAL_PROGRESS: Progress = { score: 0, level: 1 };
// Only used by simulated games, whose HUD does not read `stats`.
const NO_STATS: PlayableStats = { score: 0 };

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

// Touch pad preference (SPEC 11): "auto" on the server, localStorage on the client.
const getTouchPrefServerSnapshot = (): TouchPref => "auto";

// Chosen skin (SPEC 10): DEFAULT_SKIN on the server, localStorage on the client.
const getSkinServerSnapshot = () => DEFAULT_SKIN;

export type GamePlayerProps = {
  game: Game;
  /**
   * SPEC 22: true = signed in, false = guest (can play, cannot save),
   * null = not known yet (Suspense fallback; behaves as signed in, saveScore
   * still rejects a guest).
   */
  signedIn: boolean | null;
};

export default function GamePlayer({ game, signedIn }: GamePlayerProps) {
  // Real game for this id, if any; otherwise the simulated match from SPEC 01.
  const entry = PLAYABLE_GAMES[game.id];
  const RealGame = entry?.component;
  const isReal = entry !== undefined;
  const initialStats = entry?.initialStats ?? NO_STATS;
  // Only real games whose catalog entry accepts scores can save them (SPEC 06).
  const canSave = isReal && game.acceptsScores;
  // SPEC 22: guests play but cannot save. Unknown (null) behaves as signed in.
  const isGuest = canSave && signedIn === false;
  // After login/sign-up, come back to this game.
  const authNext = encodeURIComponent(`/games/${game.id}/play`);

  const [progress, dispatch] = useReducer(progressReducer, INITIAL_PROGRESS);
  const [simLives, setSimLives] = useState(3);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [name, setName] = useState(""); // initials: 3 chars A-Z0-9
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  // Real-game state (SPEC 05).
  const [stats, setStats] = useState<PlayableStats>(initialStats);
  const [started, setStarted] = useState(false);
  const [runId, setRunId] = useState(0);
  const isTouch = useSyncExternalStore(
    subscribeTouch,
    getTouchSnapshot,
    getTouchServerSnapshot,
  );
  // Touch pad (SPEC 11): automatic on touch-primary devices, or forced with the MANDO button.
  const touchLayout = entry?.touch;
  const touchPref = useSyncExternalStore(
    subscribeTouchPref,
    readTouchPref,
    getTouchPrefServerSnapshot,
  );
  const showPad =
    touchLayout !== undefined &&
    (touchPref === "on" || (touchPref === "auto" && isTouch));
  // The bridge fills it with the live engine; the pad and the tap-to-start overlay use it.
  const inputRef = useRef<GameInput | null>(null);
  const skins = entry?.skins;
  const skin = useSyncExternalStore(
    subscribeStoredSkin,
    () => readStoredSkin(game.id),
    getSkinServerSnapshot,
  );
  const chooseSkin = (id: SkinId) => writeStoredSkin(game.id, id);
  const skinPicker = skins ? (
    <SkinPicker skins={skins} value={skin} onChange={chooseSkin} />
  ) : null;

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
      setStats(initialStats);
      setStarted(false);
      setPaused(false);
      setOver(false);
      setSaved(false);
      setSaveError(null);
    };
  }, [isReal, initialStats]);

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

  // Pause or game over: nothing held by the pad (or the keyboard) may survive the resume.
  useEffect(() => {
    if (paused || over) inputRef.current?.releaseAll();
  }, [paused, over]);

  // Tap/click on the start screen = the engine's "start" action (same as Space).
  const startFromOverlay = () => {
    inputRef.current?.press("start");
    inputRef.current?.release("start");
  };

  const restart = () => {
    dispatch({ type: "reset" });
    setSimLives(3);
    setPaused(false);
    setOver(false);
    setSaved(false);
    setSaveError(null);
    if (isReal) {
      setStats(initialStats);
      setStarted(false);
      setRunId((r) => r + 1);
    }
  };

  const handleSave = () => {
    if (name.length !== 3 || saving) return;
    setSaveError(null);
    startSaving(async () => {
      try {
        const result = await saveScore({
          gameId: game.id,
          initials: name,
          score,
        });
        if (result.ok) setSaved(true);
        else setSaveError(result.error);
      } catch {
        // Network down or the action could not be reached: the score stays, retry is allowed.
        setSaveError("NO SE PUDO GUARDAR. INTÉNTALO DE NUEVO");
      }
    });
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
              {name || "INVITADO"}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">
              {lives === undefined ? "—" : "♥ ".repeat(lives).trim() || "—"}
            </div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">
              {level === undefined ? "—" : String(level).padStart(2, "0")}
            </div>
          </div>
        </div>
        <div className="hud-actions">
          <button className="btn yellow" onClick={() => setPaused((p) => !p)}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button className="btn magenta" onClick={() => setOver(true)}>
            FIN
          </button>
          {touchLayout && (
            <button
              type="button"
              className="btn ghost"
              aria-pressed={showPad}
              onClick={(e) => {
                writeTouchPref(showPad ? "off" : "on");
                // Pointer clicks drop the focus so Space, arrows and P go back to the game.
                if (e.detail > 0) e.currentTarget.blur();
              }}
            >
              MANDO
            </button>
          )}
          <Link href={`/games/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className={`play-stage${showPad ? " has-pad" : ""}`}>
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
                skin={skins ? skin : undefined}
                inputRef={inputRef}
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
                onClick={startFromOverlay}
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
                    {entry?.controls}
                  </div>
                  <div
                    className="pixel neon-yellow"
                    style={{ fontSize: 13, marginTop: 20 }}
                  >
                    {showPad
                      ? "TOCA LA PANTALLA PARA EMPEZAR"
                      : `PULSA ${entry?.startKey} PARA EMPEZAR`}
                  </div>
                  {isGuest && (
                    <div
                      className="mono"
                      style={{
                        fontSize: 11,
                        color: "var(--ink-dim)",
                        marginTop: 14,
                        letterSpacing: "0.16em",
                        lineHeight: 1.8,
                      }}
                    >
                      JUGANDO COMO INVITADO — INICIA SESIÓN PARA GUARDAR TU
                      PUNTUACIÓN
                    </div>
                  )}
                  {/* Choosing a skin must not start the match. */}
                  <div onClick={(e) => e.stopPropagation()}>{skinPicker}</div>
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
                  {isReal && skinPicker}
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
        {showPad && touchLayout && !over && (
          <TouchPad layout={touchLayout} inputRef={inputRef} />
        )}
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
            {!canSave ? (
              <div className="demo-note">
                MODO DEMO · ESTA PUNTUACIÓN NO SE GUARDA
              </div>
            ) : isGuest ? (
              <>
                <div className="demo-note">
                  CREA UNA CUENTA PARA GUARDAR TU PUNTUACIÓN Y ENTRAR AL RANKING
                </div>
                <div className="actions">
                  <Link
                    href={`/auth?mode=signup&next=${authNext}`}
                    className="btn yellow"
                  >
                    CREAR CUENTA
                  </Link>
                  <Link href={`/auth?next=${authNext}`} className="btn ghost">
                    INICIAR SESIÓN
                  </Link>
                </div>
              </>
            ) : !saved ? (
              <>
                <form
                  className="input-row"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSave();
                  }}
                >
                  <input
                    value={name}
                    onChange={(e) =>
                      setName(
                        e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, "")
                          .slice(0, 3),
                      )
                    }
                    maxLength={3}
                    autoComplete="off"
                    autoCapitalize="characters"
                    inputMode="text"
                    spellCheck={false}
                    placeholder="TUS INICIALES"
                    aria-label="Tus iniciales (3 letras o números)"
                    aria-invalid={saveError !== null}
                    aria-describedby={saveError ? "save-error" : undefined}
                    disabled={saving}
                  />
                  <button
                    type="submit"
                    className="btn yellow"
                    disabled={name.length !== 3 || saving}
                  >
                    {saving ? "GUARDANDO…" : "GUARDAR PUNTUACIÓN"}
                  </button>
                </form>
                {saveError && (
                  <div id="save-error" className="save-error" role="alert">
                    {saveError}
                  </div>
                )}
              </>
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
