// Catalog types. The data itself lives in Supabase (tables `games`, `scores`);
// read it through lib/catalog.ts and lib/scores.ts.

export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export interface Game {
  id: string; // slug used in the URL: "bloque-buster"
  title: string; // "BLOQUE BUSTER"
  short: string; // card description
  long: string; // detail description
  cat: GameCategory;
  cover: string; // CSS class from globals.css: "cover-bricks"
  color: GameColor; // PLAY button color
  acceptsScores: boolean; // only games with a real engine can save scores
  best: number | null; // best saved score; null when there are none
  scoreCount: number; // number of saved scores
}

export interface ScoreRow {
  rank: number;
  name: string; // initials
  score: number;
  date: string; // "DD/MM/YYYY", formatted in UTC
}

export const CATS = [
  "TODOS",
  "ARCADE",
  "PUZZLE",
  "SHOOTER",
  "VERSUS",
] as const satisfies readonly ["TODOS", ...GameCategory[]];

export type CatFilter = (typeof CATS)[number];
