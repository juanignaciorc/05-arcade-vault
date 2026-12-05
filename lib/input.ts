// Shared input contract for the real games (SPEC 11).
// Framework-free: engines implement GameInput, the touch pad and the keyboard both call it.

/** What the player does, independent of how (key or touch button). */
export type GameAction =
  | "left"
  | "right"
  | "up"
  | "down"
  | "rotate"
  | "thrust"
  | "fire"
  | "drop"
  | "launch"
  | "start";

export interface GameInput {
  press(action: GameAction): void;
  release(action: GameAction): void;
  /** Releases every held action (blur, pause, pad hidden). */
  releaseAll(): void;
}

/** Touch pad preference: forced on/off, or "auto" (shown on touch-primary devices). */
export type TouchPref = "on" | "off" | "auto";

export const TOUCH_PREF_KEY = "av:touch-controls";

/** Same-tab notification: the native `storage` event only fires in other tabs. */
const TOUCH_PREF_EVENT = "av:touch-controls-change";

export function readTouchPref(): TouchPref {
  try {
    if (typeof window === "undefined") return "auto";
    const value = window.localStorage.getItem(TOUCH_PREF_KEY);
    return value === "on" || value === "off" ? value : "auto";
  } catch {
    return "auto";
  }
}

export function writeTouchPref(value: "on" | "off") {
  if (typeof window === "undefined") return;
  if (value !== "on" && value !== "off") return;
  try {
    window.localStorage.setItem(TOUCH_PREF_KEY, value);
  } catch {
    // Private mode / quota: the choice just isn't persisted.
  }
  window.dispatchEvent(new Event(TOUCH_PREF_EVENT));
}

/** Subscribe to preference changes (this tab and others). Returns the unsubscribe function. */
export function subscribeTouchPref(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(TOUCH_PREF_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(TOUCH_PREF_EVENT, onChange);
  };
}
