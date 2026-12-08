"use client";

import { useEffect, useState } from "react";

// National Pokédex size: past the last one the counter wraps back to #1.
const MAX_POKEMON = 1025;

const artworkUrl = (id: number) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;

export default function PokemonCounter() {
  const [count, setCount] = useState(1);
  // Name of the last species fetched; only shown while it matches `count`.
  const [species, setSpecies] = useState<{ id: number; name: string }>();
  const name = species?.id === count ? species.name : undefined;

  useEffect(() => {
    const controller = new AbortController();
    fetch(`https://pokeapi.co/api/v2/pokemon-species/${count}`, {
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data: { name: string }) =>
        setSpecies({ id: count, name: data.name }),
      )
      .catch(() => {});
    return () => controller.abort();
  }, [count]);

  return (
    <div className="mt-9 flex flex-col items-center gap-6">
      <div
        className="font-pixel text-neon-cyan text-5xl [text-shadow:0_0_12px_var(--cyan)]"
        aria-live="polite"
      >
        #{String(count).padStart(4, "0")}
      </div>

      <div className="grid size-70 place-items-center border border-line bg-bg-2 shadow-[0_0_24px_rgba(0,245,255,0.12)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- remote sprite, no optimization needed */}
        <img
          key={count}
          src={artworkUrl(count)}
          alt={name ?? `Pokémon #${count}`}
          width={240}
          height={240}
          className="fade-in"
        />
      </div>

      <div className="font-pixel text-ink text-base min-h-5 uppercase">
        {name ?? "..."}
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          className="btn lg"
          onClick={() => setCount((c) => (c % MAX_POKEMON) + 1)}
        >
          +1
        </button>
        <button type="button" className="btn" onClick={() => setCount(1)}>
          REINICIAR
        </button>
      </div>
    </div>
  );
}
