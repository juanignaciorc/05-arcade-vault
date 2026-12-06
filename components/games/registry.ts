"use client";

// Registry of real games, by catalog id. GamePlayer mounts the game if its id is here
// and falls back to the simulated match otherwise.
// `ssr: false` is only allowed from Client Components, hence "use client".

import dynamic from "next/dynamic";
import { SKINS as ASTEROIDS_SKINS } from "@/lib/asteroids/skins";
import { SKINS as BLOCK_BUSTER_SKINS } from "@/lib/block-buster/skins";
import { SKINS as DUELO_PIXEL_SKINS } from "@/lib/duelo-pixel/skins";
import { SKINS as GLOTON_SKINS } from "@/lib/gloton/skins";
import { SKINS as INVASORES_SKINS } from "@/lib/invasores/skins";
import { SKINS as RANARIA_SKINS } from "@/lib/ranaria/skins";
import { SKIN_IDS } from "@/lib/skins";
import { SKINS as SNAKE_SKINS } from "@/lib/snake/skins";
import { SKINS as TETRIS_SKINS } from "@/lib/tetris/skins";
import type { PlayableGameEntry, TouchButton } from "./types";

// On-screen controls (SPEC 11). Shared buttons first, then each game's layout.
const LEFT: TouchButton = {
  action: "left",
  label: "◀",
  ariaLabel: "Izquierda",
};
const RIGHT: TouchButton = {
  action: "right",
  label: "▶",
  ariaLabel: "Derecha",
};

export const PLAYABLE_GAMES: Partial<Record<string, PlayableGameEntry>> = {
  rocas: {
    component: dynamic(() => import("./AsteroidsGame"), { ssr: false }),
    controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · P PAUSA",
    startKey: "ESPACIO",
    initialStats: { score: 0, lives: 3, level: 1 },
    touch: {
      left: [
        { ...LEFT, ariaLabel: "Rotar a la izquierda" },
        { ...RIGHT, ariaLabel: "Rotar a la derecha" },
      ],
      right: [
        { action: "thrust", label: "▲", ariaLabel: "Propulsar" },
        { action: "fire", label: "FUEGO", ariaLabel: "Disparar" },
      ],
    },
    skins: SKIN_IDS.map((id) => {
      const skin = ASTEROIDS_SKINS[id];
      return {
        id,
        name: skin.name,
        swatch: [skin.background, skin.ship, skin.asteroid],
      };
    }),
  },
  tetris: {
    component: dynamic(() => import("./TetrisGame"), { ssr: false }),
    controls: "← → MOVER · ↑ / X ROTAR · ↓ BAJAR · ESPACIO CAÍDA · P PAUSA",
    startKey: "ESPACIO",
    initialStats: { score: 0, level: 1 },
    touch: {
      left: [
        { ...LEFT, ariaLabel: "Mover a la izquierda", repeat: true },
        { ...RIGHT, ariaLabel: "Mover a la derecha", repeat: true },
        { action: "down", label: "▼", ariaLabel: "Bajar", repeat: true },
      ],
      right: [
        { action: "rotate", label: "ROTAR", ariaLabel: "Rotar pieza" },
        { action: "drop", label: "CAÍDA", ariaLabel: "Caída rápida" },
      ],
    },
    skins: SKIN_IDS.map((id) => {
      const skin = TETRIS_SKINS[id];
      return {
        id,
        name: skin.name,
        swatch: [skin.background, skin.pieces[1], skin.pieces[5]],
      };
    }),
  },
  "block-buster": {
    component: dynamic(() => import("./BlockBusterGame"), { ssr: false }),
    controls: "← → / RATÓN MOVER · P PAUSA",
    startKey: "ESPACIO",
    initialStats: { score: 0, lives: 3, level: 1 },
    touch: {
      left: [
        { ...LEFT, ariaLabel: "Mover la paleta a la izquierda" },
        { ...RIGHT, ariaLabel: "Mover la paleta a la derecha" },
      ],
      right: [
        { action: "launch", label: "LANZAR", ariaLabel: "Lanzar la bola" },
      ],
    },
    skins: SKIN_IDS.map((id) => {
      const skin = BLOCK_BUSTER_SKINS[id];
      return {
        id,
        name: skin.name,
        swatch: [skin.background, skin.paddle, skin.blocks.red],
      };
    }),
  },
  snake: {
    component: dynamic(() => import("./SnakeGame"), { ssr: false }),
    controls: "← ↑ → ↓ / WASD MOVER · P PAUSA",
    startKey: "ESPACIO",
    initialStats: { score: 0, level: 1 },
    // Rendered as a cross: up, left, down, right.
    touch: {
      left: [
        { action: "up", label: "▲", ariaLabel: "Girar arriba" },
        { ...LEFT, ariaLabel: "Girar a la izquierda" },
        { action: "down", label: "▼", ariaLabel: "Girar abajo" },
        { ...RIGHT, ariaLabel: "Girar a la derecha" },
      ],
      right: [],
    },
    skins: SKIN_IDS.map((id) => {
      const skin = SNAKE_SKINS[id];
      return {
        id,
        name: skin.name,
        swatch: [skin.background, skin.snake, skin.core],
      };
    }),
  },
  ranaria: {
    component: dynamic(() => import("./RanariaGame"), { ssr: false }),
    controls: "← ↑ → ↓ / WASD SALTAR · P PAUSA",
    startKey: "ESPACIO",
    initialStats: { score: 0, lives: 3, level: 1 },
    // Cross like SNAKE: one tap = one hop.
    touch: {
      left: [
        { action: "up", label: "▲", ariaLabel: "Saltar arriba" },
        { ...LEFT, ariaLabel: "Saltar a la izquierda" },
        { action: "down", label: "▼", ariaLabel: "Saltar abajo" },
        { ...RIGHT, ariaLabel: "Saltar a la derecha" },
      ],
      right: [],
    },
    skins: SKIN_IDS.map((id) => {
      const skin = RANARIA_SKINS[id];
      return {
        id,
        name: skin.name,
        swatch: [skin.background, skin.frog, skin.car],
      };
    }),
  },
  invasores: {
    component: dynamic(() => import("./InvasoresGame"), { ssr: false }),
    controls: "← → / A D MOVER · ESPACIO DISPARAR · P PAUSA",
    startKey: "ESPACIO",
    initialStats: { score: 0, lives: 3, level: 1 },
    // Like ROCAS: hold ◀ ▶ to move, hold FUEGO for continuous fire.
    touch: {
      left: [
        { ...LEFT, ariaLabel: "Mover a la izquierda" },
        { ...RIGHT, ariaLabel: "Mover a la derecha" },
      ],
      right: [{ action: "fire", label: "FUEGO", ariaLabel: "Disparar" }],
    },
    skins: SKIN_IDS.map((id) => {
      const skin = INVASORES_SKINS[id];
      return {
        id,
        name: skin.name,
        swatch: [skin.background, skin.cannon, skin.drone],
      };
    }),
  },
  "duelo-pixel": {
    component: dynamic(() => import("./DueloPixelGame"), { ssr: false }),
    controls: "↑ ↓ / W S MOVER · P PAUSA",
    startKey: "ESPACIO",
    initialStats: { score: 0, lives: 3, level: 1 },
    // Vertical paddle only: hold ▲ ▼ to move, no action buttons.
    touch: {
      left: [
        { action: "up", label: "▲", ariaLabel: "Subir la paleta" },
        { action: "down", label: "▼", ariaLabel: "Bajar la paleta" },
      ],
      right: [],
    },
    skins: SKIN_IDS.map((id) => {
      const skin = DUELO_PIXEL_SKINS[id];
      return {
        id,
        name: skin.name,
        swatch: [skin.background, skin.player, skin.cpu],
      };
    }),
  },
  gloton: {
    component: dynamic(() => import("./GlotonGame"), { ssr: false }),
    controls: "← ↑ → ↓ / WASD MOVER · P PAUSA",
    startKey: "ESPACIO",
    initialStats: { score: 0, lives: 3, level: 1 },
    // Cross like SNAKE: one tap sets the remembered direction.
    touch: {
      left: [
        { action: "up", label: "▲", ariaLabel: "Ir arriba" },
        { ...LEFT, ariaLabel: "Ir a la izquierda" },
        { action: "down", label: "▼", ariaLabel: "Ir abajo" },
        { ...RIGHT, ariaLabel: "Ir a la derecha" },
      ],
      right: [],
    },
    skins: SKIN_IDS.map((id) => {
      const skin = GLOTON_SKINS[id];
      return {
        id,
        name: skin.name,
        swatch: [skin.background, skin.player, skin.hunter],
      };
    }),
  },
};
