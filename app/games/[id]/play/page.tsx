import { notFound } from "next/navigation";
import GamePlayer from "@/components/GamePlayer";
import { getGame, getGames } from "@/lib/catalog";

// Navigation into this segment may block on `params` (8 light static pages).
export const instant = false;

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((g) => ({ id: g.id }));
}

export default async function PlayPage({
  params,
}: PageProps<"/games/[id]/play">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
