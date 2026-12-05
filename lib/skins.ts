// Shared skin contract for the real games (SPEC 10).
// Framework-free: engines import the types, GamePlayer uses the persistence helpers.

export type SkinId = "classic" | "neon" | "retro";

export const SKIN_IDS: readonly SkinId[] = ["classic", "neon", "retro"];

export const DEFAULT_SKIN: SkinId = "classic";

export const SKIN_NAMES: Record<SkinId, string> = {
  classic: "CLÁSICO",
  neon: "NEÓN",
  retro: "RETRO",
};

export interface SkinBase {
  name: string;
  background: string;
  /** shadowBlur for the main elements; 0 or absent = no glow. */
  glow?: number;
}

export function isSkinId(value: unknown): value is SkinId {
  return (
    typeof value === "string" && (SKIN_IDS as readonly string[]).includes(value)
  );
}

export function skinStorageKey(gameId: string) {
  return `av:skin:${gameId}`;
}

/** Same-tab notification: the native `storage` event only fires in other tabs. */
const SKIN_CHANGE_EVENT = "av:skin-change";

export function readStoredSkin(gameId: string): SkinId {
  try {
    if (typeof window === "undefined") return DEFAULT_SKIN;
    const value = window.localStorage.getItem(skinStorageKey(gameId));
    return isSkinId(value) ? value : DEFAULT_SKIN;
  } catch {
    return DEFAULT_SKIN;
  }
}

export function writeStoredSkin(gameId: string, id: SkinId) {
  if (typeof window === "undefined" || !isSkinId(id)) return;
  try {
    window.localStorage.setItem(skinStorageKey(gameId), id);
  } catch {
    // Private mode / quota: the choice just isn't persisted.
  }
  window.dispatchEvent(new Event(SKIN_CHANGE_EVENT));
}

/** Subscribe to skin changes (this tab and others). Returns the unsubscribe function. */
export function subscribeStoredSkin(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SKIN_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SKIN_CHANGE_EVENT, onChange);
  };
}
