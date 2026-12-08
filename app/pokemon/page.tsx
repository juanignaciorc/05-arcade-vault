import type { Metadata } from "next";
import PokemonCounter from "@/components/PokemonCounter";

export const metadata: Metadata = {
  title: "Contador Pokémon · Arcade Vault",
};

export default function PokemonPage() {
  return (
    <div className="fade-in">
      <section
        className="av-hero"
        style={{ paddingTop: 64, paddingBottom: 64 }}
      >
        <h1 className="flicker">CONTADOR POKÉMON</h1>
        <div className="sub">
          CADA CLICK, UN POKÉMON NUEVO <span className="blink">_</span>
        </div>
        <PokemonCounter />
      </section>
    </div>
  );
}
