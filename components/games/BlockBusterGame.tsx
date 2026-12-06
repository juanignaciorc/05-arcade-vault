"use client";

import { useEffect, useRef } from "react";
import { H, W } from "@/lib/block-buster/constants";
import {
  createBlockBusterGame,
  type BlockBusterGame as Engine,
} from "@/lib/block-buster/engine";
import type { PlayableGameProps } from "./types";

const CANVAS_STYLE: React.CSSProperties = {
  position: "absolute",
  inset: 0,
  display: "block",
  width: "100%",
  height: "100%",
  // Dragging a finger on the canvas moves the paddle instead of scrolling the page (SPEC 11).
  touchAction: "none",
};

export default function BlockBusterGame({
  paused,
  runId,
  onStats,
  onStart,
  onGameOver,
  onPauseToggle,
  skin,
  inputRef,
}: PlayableGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const pausedRef = useRef(paused);
  const runIdRef = useRef(runId);
  const skinRef = useRef(skin);

  // Latest callbacks, so the engine never holds stale closures.
  const callbacksRef = useRef({ onStats, onStart, onGameOver, onPauseToggle });
  useEffect(() => {
    callbacksRef.current = { onStats, onStart, onGameOver, onPauseToggle };
  });

  // Create the engine on mount, destroy it on unmount (also when Activity hides the route).
  // Safe with Strict Mode's mount → unmount → mount: each mount gets its own engine.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Logical 800×600, backing store multiplied by devicePixelRatio (max 2) for sharpness.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    const engine = createBlockBusterGame(canvas, {
      onStats: (s) => callbacksRef.current.onStats(s),
      onStart: () => callbacksRef.current.onStart(),
      onGameOver: (score) => callbacksRef.current.onGameOver(score),
      onPauseToggle: () => callbacksRef.current.onPauseToggle(),
      skin: skinRef.current,
    });
    engine.setPaused(pausedRef.current);
    engineRef.current = engine;
    // Touch pad → engine (SPEC 11). Assigned with the engine so it never points to a destroyed one.
    if (inputRef) inputRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
      if (inputRef && inputRef.current === engine) inputRef.current = null;
    };
  }, [inputRef]);

  useEffect(() => {
    pausedRef.current = paused;
    engineRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    skinRef.current = skin;
    if (skin) engineRef.current?.setSkin(skin);
  }, [skin]);

  useEffect(() => {
    if (runIdRef.current === runId) return;
    runIdRef.current = runId;
    engineRef.current?.reset();
  }, [runId]);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      style={CANVAS_STYLE}
      role="img"
      aria-label="Partida de BLOCK BUSTER"
    />
  );
}
