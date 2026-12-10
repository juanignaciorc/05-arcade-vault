import { notFound } from "next/navigation";
import { Suspense } from "react";
import GamePlayer from "@/components/GamePlayer";
import { getGame, getGames } from "@/lib/catalog";
import type { Game } from "@/lib/games";
import { getCurrentProfile } from "@/lib/session";

// Navigation into this segment may block on `params` (8 light static pages).
export const instant = false;

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((g) => ({ id: g.id }));
}

/** Per request (cookies): tells the player whether this is a guest (SPEC 22). */
async function GamePlayerWithSession({ game }: { game: Game }) {
  const profile = await getCurrentProfile();
  return <GamePlayer game={game} signedIn={profile !== null} />;
}

export default async function PlayPage({
  params,
}: PageProps<"/games/[id]/play">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  // The session is dynamic (cacheComponents): the static shell renders the
  // same player with signedIn = null until the session streams in.
  return (
    <Suspense fallback={<GamePlayer game={game} signedIn={null} />}>
      <GamePlayerWithSession game={game} />
    </Suspense>
  );
}
