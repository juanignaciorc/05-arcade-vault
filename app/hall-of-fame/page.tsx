import type { Metadata } from "next";
import HallOfFame from "@/components/HallOfFame";
import { getGames } from "@/lib/catalog";
import { getHallOfFameScores } from "@/lib/scores";

export const metadata: Metadata = {
  title: "Salón de la Fama · Arcade Vault",
};

export default async function HallOfFamePage() {
  const [games, scores] = await Promise.all([
    getGames(),
    getHallOfFameScores(12),
  ]);
  return <HallOfFame games={games} scores={scores} />;
}
