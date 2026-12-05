"use client";

// On-screen controls for touch screens (SPEC 11): an arcade control deck under (or beside) the CRT.
// Each button sends its action to the engine through `inputRef` (press on finger down, release
// on finger up / cancel / lost capture). Pointer Events + pointer capture give multi-touch: every
// button tracks its own pointerId, so rotate + thrust + fire can be held at once.

import { useEffect, useRef, useState, type RefObject } from "react";
import type { TouchButton, TouchLayout } from "@/components/games/types";
import type { GameInput } from "@/lib/input";

/** Auto-repeat for `repeat: true` buttons: first repeat after 170 ms, then every 50 ms. */
const REPEAT_DELAY_MS = 170;
const REPEAT_EVERY_MS = 50;

interface TouchPadProps {
  layout: TouchLayout;
  inputRef: RefObject<GameInput | null>;
}

export default function TouchPad({ layout, inputRef }: TouchPadProps) {
  // Hidden or unmounted (pause, game over, MANDO off): nothing may stay held.
  // inputRef holds the live engine (not a DOM node): reading it at cleanup time is intended.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => inputRef.current?.releaseAll();
  }, [inputRef]);

  // 4 direction buttons → a cross (SNAKE); 3 → ◀ ▶ over ▼ (TETRIS), so the deck fits 375px.
  const shape =
    layout.left.length === 4
      ? " is-cross"
      : layout.left.length === 3
        ? " is-tri"
        : "";

  return (
    <div
      className="touch-pad"
      role="group"
      aria-label="Mando táctil"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className={`touch-pad-cluster touch-pad-dir${shape}`}>
        {layout.left.map((button) => (
          <PadButton
            key={button.action}
            button={button}
            inputRef={inputRef}
            kind="dir"
          />
        ))}
      </div>
      {layout.right.length > 0 && (
        <div className="touch-pad-cluster touch-pad-act">
          {layout.right.map((button) => (
            <PadButton
              key={button.action}
              button={button}
              inputRef={inputRef}
              kind="act"
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PadButton({
  button,
  inputRef,
  kind,
}: {
  button: TouchButton;
  inputRef: RefObject<GameInput | null>;
  kind: "dir" | "act";
}) {
  const [pressed, setPressed] = useState(false);
  const pointerRef = useRef<number | null>(null);
  const delayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { action, repeat } = button;

  const stopRepeat = () => {
    if (delayRef.current !== null) clearTimeout(delayRef.current);
    if (repeatRef.current !== null) clearInterval(repeatRef.current);
    delayRef.current = null;
    repeatRef.current = null;
  };

  const end = (pointerId: number) => {
    if (pointerRef.current !== pointerId) return;
    pointerRef.current = null;
    stopRepeat();
    setPressed(false);
    inputRef.current?.release(action);
  };

  // Unmounted while held: release and stop the timers.
  useEffect(() => {
    return () => {
      if (delayRef.current !== null) clearTimeout(delayRef.current);
      if (repeatRef.current !== null) clearInterval(repeatRef.current);
      // eslint-disable-next-line react-hooks/exhaustive-deps -- live engine, not a DOM node
      if (pointerRef.current !== null) inputRef.current?.release(action);
    };
  }, [inputRef, action]);

  return (
    <button
      type="button"
      tabIndex={-1}
      className={`touch-btn touch-btn-${kind} touch-btn-${action}`}
      aria-label={button.ariaLabel}
      data-pressed={pressed || undefined}
      onPointerDown={(e) => {
        // One finger per button; no focus, no text selection, no synthetic mouse events.
        e.preventDefault();
        if (pointerRef.current !== null) return;
        pointerRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setPressed(true);
        inputRef.current?.press(action);
        if (repeat) {
          delayRef.current = setTimeout(() => {
            repeatRef.current = setInterval(
              () => inputRef.current?.press(action),
              REPEAT_EVERY_MS,
            );
          }, REPEAT_DELAY_MS);
        }
      }}
      onPointerUp={(e) => end(e.pointerId)}
      onPointerCancel={(e) => end(e.pointerId)}
      onLostPointerCapture={(e) => end(e.pointerId)}
    >
      <span className="touch-btn-face" aria-hidden="true">
        {button.label}
      </span>
    </button>
  );
}
