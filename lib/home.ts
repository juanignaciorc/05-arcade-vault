// Mock data for the Home (landing page), ported from
// references/templates/home-about/home-about/home.jsx.
import type { GameColor } from "@/lib/games";

export type FeatureIconKind = "GAMEPAD" | "FREE" | "TROPHY" | "ROCKET";

export interface Feature {
  icon: FeatureIconKind;
  title: string; // "JUEGOS CLÁSICOS"
  desc: string;
  color: GameColor; // feature-card class: "cyan"
}

export interface HomeStat {
  value: string; // "8"
  unit: string; // "JUEGOS"
  sub: string; // "Y CONTANDO"
}

export interface RecentScore {
  player: string; // "NEONFOX"
  game: string; // "Tetris"
  score: number; // 184220
  ago: string; // "hace 2 min"
  color: GameColor;
}

export interface TopPlayer {
  rank: number;
  player: string;
  score: number;
}

export interface FaqItem {
  q: string;
  a: string;
}

export const FEATURES: Feature[] = [
  {
    icon: "GAMEPAD",
    title: "JUEGOS CLÁSICOS",
    desc: "Bloque Buster, Tetris, Serpentina y muchos más. Los mejores arcades de todos los tiempos en un solo lugar.",
    color: "cyan",
  },
  {
    icon: "FREE",
    title: "100% GRATIS",
    desc: "Sin suscripciones, sin pagos ocultos. Todos los juegos disponibles de forma gratuita.",
    color: "yellow",
  },
  {
    icon: "TROPHY",
    title: "LADDER BOARDS",
    desc: "Compite con jugadores de todo el mundo. Escala el ranking y demuestra quién es el mejor.",
    color: "magenta",
  },
  {
    icon: "ROCKET",
    title: "SIEMPRE CRECIENDO",
    desc: "Agregamos nuevos juegos constantemente. Vuelve seguido, siempre habrá algo nuevo que jugar.",
    color: "green",
  },
];

// The game count comes from the catalog in Supabase (getGames()).
export function homeStats(gameCount: number): HomeStat[] {
  return [
    { value: String(gameCount), unit: "JUEGOS", sub: "Y CONTANDO" },
    { value: "MILES", unit: "DE PARTIDAS", sub: "JUGADAS CADA DÍA" },
    { value: "GLOBAL", unit: "RANKING", sub: "COMPITE CON EL MUNDO" },
  ];
}

export const RECENT_SCORES: RecentScore[] = [
  {
    player: "NEONFOX",
    game: "Tetris",
    score: 184220,
    ago: "hace 2 min",
    color: "magenta",
  },
  {
    player: "PX_KAI",
    game: "Glotón",
    score: 96400,
    ago: "hace 5 min",
    color: "yellow",
  },
  {
    player: "Z3R0COOL",
    game: "Invasores",
    score: 54190,
    ago: "hace 8 min",
    color: "green",
  },
  {
    player: "VAULT_07",
    game: "Rocas",
    score: 41200,
    ago: "hace 12 min",
    color: "cyan",
  },
  {
    player: "GLITCHA",
    game: "Bloque Buster",
    score: 28450,
    ago: "hace 18 min",
    color: "cyan",
  },
  {
    player: "ARKADYA",
    game: "Serpentina",
    score: 7820,
    ago: "hace 24 min",
    color: "green",
  },
  {
    player: "CYBER_LU",
    game: "Ranaria",
    score: 18900,
    ago: "hace 31 min",
    color: "yellow",
  },
];

export const TOP_PLAYERS: TopPlayer[] = [
  { rank: 1, player: "NEONFOX", score: 312840 },
  { rank: 2, player: "PX_KAI", score: 248110 },
  { rank: 3, player: "M00NRYU", score: 196720 },
  { rank: 4, player: "VAULT_07", score: 154300 },
  { rank: 5, player: "GLITCHA", score: 138900 },
];

export const PRICING_PERKS: string[] = [
  "✔ Acceso a todos los juegos",
  "✔ Ranking global y salón de la fama",
  "✔ Sin anuncios entre partidas",
  "✔ Guarda tus puntuaciones",
  "✔ Nuevos juegos cada mes",
  "✔ Funciona en cualquier navegador",
];

export const FAQ: FaqItem[] = [
  {
    q: "¿REALMENTE ES GRATIS?",
    a: 'Sí. Arcade Vault es un proyecto sin fines de lucro hecho por amor a los clásicos. No hay versión "premium" escondida.',
  },
  {
    q: "¿NECESITO CREAR CUENTA?",
    a: "No. Puedes jugar como invitado. Si quieres guardar tu puntuación y aparecer en el ranking, regístrate en 10 segundos.",
  },
  {
    q: "¿CÓMO SOBREVIVEN SIN COBRAR?",
    a: "Es un proyecto comunitario. Si te gusta, compártelo. Esa es toda la moneda que aceptamos.",
  },
];

export const HOME_RAIL_COUNT = 6;
