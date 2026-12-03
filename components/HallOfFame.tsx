"use client";

import Link from "next/link";
import { useState } from "react";
import type { Game, ScoreRow } from "@/lib/games";

type Medal = "gold" | "silver" | "bronze";

function PodiumSlot({
  medal,
  rank,
  row,
}: {
  medal: Medal;
  rank: number;
  row: ScoreRow | undefined;
}) {
  const isGold = medal === "gold";
  return (
    <div className={`podium-slot ${medal}` + (row ? "" : " empty")}>
      {isGold && (
        <div
          className="pixel"
          style={{ fontSize: 9, color: "var(--gold)", letterSpacing: "0.18em" }}
        >
          CAMPEÓN
        </div>
      )}
      <div
        className="rank-num"
        style={isGold ? { fontSize: 36, marginTop: 4 } : undefined}
      >
        {String(rank).padStart(2, "0")}
      </div>
      <div className="name">{row ? row.name : "---"}</div>
      {/* Empty slots keep the score and date lines so the podium keeps its shape. */}
      <div
        className="score"
        style={isGold ? { fontSize: 20 } : undefined}
        aria-hidden={!row}
      >
        {row ? row.score.toLocaleString("es-ES") : "0"}
      </div>
      <div className="date" aria-hidden={!row}>
        {row ? row.date : "00/00/0000"}
      </div>
    </div>
  );
}

export default function HallOfFame({
  games,
  scores,
}: {
  games: Game[];
  scores: Record<string, ScoreRow[]>;
}) {
  const [tab, setTab] = useState(games[0]?.id ?? "");
  const rows = scores[tab] ?? [];

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel" style={{ fontSize: 10 }}>
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        {games.map((g) => (
          <button
            key={g.id}
            className={"chip" + (tab === g.id ? " active" : "")}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>

      <div className="podium">
        <PodiumSlot medal="silver" rank={2} row={rows[1]} />
        <PodiumSlot medal="gold" rank={1} row={rows[0]} />
        <PodiumSlot medal="bronze" rank={3} row={rows[2]} />
      </div>

      <div className="hall-table">
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows.length === 0 ? (
          <div className="lb-empty">
            SIN PUNTUACIONES TODAVÍA<span className="blink">_</span>
          </div>
        ) : (
          rows.map((r, i) => (
            <div
              key={`${tab}-${r.rank}`}
              className={
                "tr" +
                (i === 0 ? " top1" : i === 1 ? " top2" : i === 2 ? " top3" : "")
              }
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
              <div className="pl">{r.name}</div>
              <div className="sc">{r.score.toLocaleString("es-ES")}</div>
              <div className="dt">{r.date}</div>
            </div>
          ))
        )}
      </div>

      <div style={{ textAlign: "center", marginTop: 32 }}>
        <Link href="/games" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
