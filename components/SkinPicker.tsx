"use client";

// Skin picker shown on the start screen and the pause overlay (SPEC 10).
// Each option previews the skin as a tiny playfield: its background with the player
// and an enemy drawn in their colors.

import type { PlayableSkinOption } from "@/components/games/types";
import type { SkinId } from "@/lib/skins";

interface SkinPickerProps {
  skins: PlayableSkinOption[];
  value: SkinId;
  onChange(id: SkinId): void;
}

export default function SkinPicker({
  skins,
  value,
  onChange,
}: SkinPickerProps) {
  return (
    <div className="skin-picker">
      <div className="skin-picker-title" id="skin-picker-title">
        SKIN
      </div>
      <div
        className="skin-picker-options"
        role="radiogroup"
        aria-labelledby="skin-picker-title"
      >
        {skins.map((skin) => {
          const active = skin.id === value;
          const [background, player, enemy] = skin.swatch;
          return (
            <button
              key={skin.id}
              type="button"
              role="radio"
              aria-checked={active}
              className={`skin-option${active ? " is-active" : ""}`}
              onClick={(e) => {
                onChange(skin.id);
                // Mouse/touch clicks drop the focus so Space, arrows and P go back to the game.
                // Keyboard activation (detail === 0) keeps it, so Tab navigation isn't lost.
                if (e.detail > 0) e.currentTarget.blur();
              }}
            >
              <span
                className="skin-swatch"
                style={{ background }}
                aria-hidden="true"
              >
                <span
                  className="skin-swatch-player"
                  style={{ color: player }}
                />
                <span
                  className="skin-swatch-enemy"
                  style={{ borderColor: enemy }}
                />
              </span>
              <span className="skin-option-name">
                <span className="skin-option-marker" aria-hidden="true">
                  {active ? "▸" : ""}
                </span>
                {skin.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
