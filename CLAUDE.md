# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Arcade Vault — a platform for playing games online and competing for the highest score. Next.js App Router + TypeScript + Tailwind v4, with Supabase as the database (game catalog + anonymous scores) and Resend for the contact form.

Implemented so far (see `specs/01`–`16`; SPEC 13 — installable PWA — is still `Draft`; SPEC 17 — skins for TETRIS, BLOCK BUSTER and SNAKE — is `Approved` and implemented on its branch, pending review):

- Visual screens from the reference templates (`references/templates/`): home landing, library, game detail, player, hall of fame, about/contact, auth (auth is **visual only** — no session is created).
- Game catalog and leaderboard read from Supabase.
- Eight real, playable games with saved scores (details and how to add more in `references/implemented-games.md`):

  | Id             | Name         | Genre                                           | Engine              | Spec |
  | -------------- | ------------ | ----------------------------------------------- | ------------------- | ---- |
  | `rocas`        | ROCAS        | asteroids                                       | `lib/asteroids/`    | 05   |
  | `tetris`       | TETRIS       | falling blocks                                  | `lib/tetris/`       | 07   |
  | `block-buster` | BLOCK BUSTER | breakout                                        | `lib/block-buster/` | 08   |
  | `snake`        | SNAKE        | snake                                           | `lib/snake/`        | 09   |
  | `ranaria`      | RANARIA      | road-and-river crossing                         | `lib/ranaria/`      | 12   |
  | `invasores`    | INVASORES    | fixed shooter, formation pushed back by hits    | `lib/invasores/`    | 14   |
  | `duelo-pixel`  | DUELO PIXEL  | paddle duel against a ladder of CPU rivals      | `lib/duelo-pixel/`  | 15   |
  | `gloton`       | GLOTÓN       | maze chase with power cores in an original maze | `lib/gloton/`       | 16   |

- Per-game skins (SPEC 10; TETRIS, BLOCK BUSTER and SNAKE in SPEC 17 — every playable game has `classic`/`neon`/`retro`) and on-screen touch controls (SPEC 11).

No simulated games remain in the catalog; `GamePlayer` still falls back to a demo match for ids without an engine.

UI copy and specs are in Spanish; code, identifiers and comments are in English. Game names use English: always "snake"/"SNAKE", never "serpentina"; "block" not "bloque".

## Commands

```bash
npm run dev       # start dev server (Turbopack)
npm run build     # production build
npm run start     # run the production build
npm run lint      # eslint (flat config, eslint.config.mjs)
npm run db:types  # regenerate lib/supabase/database.types.ts from the remote Supabase project
```

There is no test runner configured — do not assume Jest/Vitest exist. Verify UI changes in the browser (Playwright screenshots go to `.playwright/screenshots/`, which is gitignored).

## Workflow: Spec Driven Design

Every feature is developed as a spec in `specs/NN-slug.md` (Spanish, header with `Status`, `Depends on`, `Date`, `Objective`), then implemented on its own branch and merged via PR. Unnumbered game proposals live in `specs/game-jam/<game-id>/` (`Status: Draft`) until `/add-game` turns one into a numbered spec.

### Skills (`.claude/skills/`)

- `/spec` — guided spec designer (from `Klerith/fernando-skills`, pinned in `skills-lock.json`, mirrored in `.agents/skills/`). Asks questions, writes the spec section by section; no code.
- `/spec-impl <NN-spec-name>` — implements an **Approved** spec step by step (same origin, pin and mirror as `/spec`). Configured in `specs/.spec-config.yml`: `AutoCreateBranch: true` → creates `spec-NN-slug` branch; `AutoCommitSteps: false` → never commits on its own.
- `/spec-impl-game <NN-spec-name>` — project-specific: runs `/spec-impl` (same phases, rules and config) and then the `skin-designer` and `mobile-porter` agents, sequentially (never in parallel). Agents' changes are only committed when `AutoCommitSteps: true` (`spec-NN-skins`, `spec-NN-mobile`).
- `/add-game` — project-specific: ports a game from `references/started-games/` (or designs an original one) into the Vault with a real leaderboard. Writes the spec, gets it approved, then implements it following the ROCAS pattern. Its `references/` folder holds the integration contract, leaderboard steps, generalization notes and spec skeleton — use it whenever a game is added or connected to the ranking.
- `/frontend-design` — **always** use it when building or reshaping user interfaces.

### Agents (`.claude/agents/`)

Each agent's full behavior, rules and limits are in its definition file; read it before changing or relying on its details. Persistent memory lives in `.claude/agent-memory/<agent>/MEMORY.md` (commit it).

| Agent                      | What it does                                                                                                                                                                                                        | Definition                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `game-planner`             | Recommends which game to add next (scores candidates, never repeats discarded/implemented ones); keeps `references/game-suggestions-todo.md` in sync. No code.                                                      | `.claude/agents/game-planner.md`             |
| `game-jam`                 | Given a theme, designs 3 original games and writes `spec.md` + `diseno.md` for each in `specs/game-jam/`. No code.                                                                                                  | `.claude/agents/game-jam.md`                 |
| `skin-designer`            | Audits/fixes that every playable game has `classic`/`neon`/`retro` skins with measured WCAG contrast; maintains `references/games-with-themes.md`.                                                                  | `.claude/agents/skin-designer.md`            |
| `mobile-porter`            | Audits/fixes how routes and games look and play on phones (browser and PWA standalone); writes a Draft spec for cross-cutting changes.                                                                              | `.claude/agents/mobile-porter.md`            |
| `game-performance-booster` | Measures and fixes app/game performance (bundle, caching, Web Vitals, FPS, GC, leaks) without changing visuals or gameplay.                                                                                         | `.claude/agents/game-performance-booster.md` |
| `nightly-game-builder`     | Unattended run (e.g. scheduled task): takes one still-simulated catalog game through spec → implementation → commits → PR, always choosing the recommended option.                                                  | `.claude/agents/nightly-game-builder.md`     |
| `skin-guardian`            | Unattended run: orchestrates `skin-designer` until every playable game has `classic`/`neon`/`retro` passing contrast (spec + engine wiring it can't do) → commits → PR. Must run as the main agent (needs `Agent`). | `.claude/agents/skin-guardian.md`            |

## Hooks and tooling

- `.claude/settings.json` registers a `PostToolUse` hook (`Write|Edit`) that runs `.claude/hooks/format-lint.mjs` on the touched file: ESLint `--fix` (+ `no-trailing-spaces`) for JS/TS, trailing-whitespace cleanup for CSS, then Prettier (`.prettierrc.json`, `.prettierignore`). ESLint/Prettier errors are sent back as hook feedback — fix them, don't bypass.
- `.mcp.json` configures the Supabase MCP server for project `vhppaupcvsmnxayomhxg`. Schema changes go through migration files in `supabase/migrations/` (never hand-edit the remote DB without a migration), then `npm run db:types`.

## Stack notes (non-default configuration to be aware of)

- **Next.js 16.4.6 / React 19.3** — APIs may differ from older training data; per `AGENTS.md`, consult `node_modules/next/dist/docs/` for the installed version's behavior before assuming standard Next.js conventions.
- `next.config.ts` flags that change framework behavior:
  - `cacheComponents: true` — data caching is opt-in with `'use cache'` + `cacheTag`/`cacheLife`; dynamic APIs (`cookies()`, `usePathname` on unknown params) need `Suspense` boundaries. `app/layout.tsx` wraps `<Nav />` in `Suspense` for this reason.
  - `partialPrefetching: true`
  - `experimental.agentFeedback: true`
- Tailwind CSS v4 is wired through Turbopack via a custom loader rule in `next.config.ts` (`@tailwindcss/turbopack`), not PostCSS — don't add `tailwind.config.js`/PostCSS config. `app/globals.css` imports only Tailwind's theme + utilities (**no preflight**: the template's own base styles are the reset). Theme tokens (`bg-bg`, `text-ink`, `text-neon-cyan`, `font-pixel`, …) are mapped in `@theme inline` from the `:root` variables copied from `references/templates/styles.css`. Game covers are `cover-*` classes in the same file.
- Fonts are loaded with a Google Fonts `<link>` in `app/layout.tsx`, deliberately **not** `next/font` (pixel-fidelity with the template).
- Path alias `@/*` maps to the repo root (`tsconfig.json`), not `src/`.
- Typed route helpers: `LayoutProps<"/">`, `PageProps<"/games/[id]/play">`.
- `AGENTS.md` contains auto-managed blocks regenerated by `next dev` (`nextjs-agent-rules`, `nextjs-agent-feedback`) — leave them in place and commit them.

## Environment

Copy `.env.example` to `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — public by design; data is protected by RLS. Never use the `service_role` key.
- `RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL` — contact form (server-only).

Supabase clients read env vars inside the function, never at module level, so `npm run build` works without them.

## Architecture

### Routes (`app/`)

- `/` home landing · `/games` library (category filter) · `/games/[id]` detail + leaderboard · `/games/[id]/play` player · `/hall-of-fame` · `/about` (contact form → `app/about/actions.ts`, Resend, honeypot field) · `/auth` (visual only) · `not-found.tsx`.
- `/games/[id]` pages use `generateStaticParams` from the catalog.

### Data layer (`lib/`)

- `lib/supabase/client.ts` (browser), `server.ts` (cookie-bound, per request), `public.ts` (session-less; **the one to use inside `'use cache'`** and for anonymous writes from Server Actions). All typed with `database.types.ts` (generated — don't edit by hand).
- `lib/catalog.ts` (`getGames`, `getGame`) and `lib/scores.ts` (leaderboards) are `server-only`, cached with `'use cache'` and tags `games`, `scores`, `scores:<gameId>`.
- `lib/games.ts` holds the shared types (`Game`, `ScoreRow`, `GameCategory`, `CATS`); `lib/home.ts`, `lib/about.ts`, `lib/contact.ts` hold page content/validation.
- `lib/skins.ts` (SPEC 10) — shared skin contract (`SkinId`: `classic` | `neon` | `retro`, `DEFAULT_SKIN`, localStorage persistence used by `GamePlayer` + `components/SkinPicker.tsx`). Each game's palettes live in `lib/<game>/skins.ts`.
- `lib/input.ts` (SPEC 11) — shared input contract (`GameAction`, `GameInput`): keyboard and `components/TouchPad.tsx` both drive engines through it.

### Database (`supabase/migrations/`)

- Tables `games` (catalog; `accepts_scores` flag, `sort_order`, `cover`, `color`) and `scores` (`game_id`, 3-char `initials` `^[A-Z0-9]{3}$`, `score` 0–9,999,999).
- Views `leaderboard` (rank per game; tie → oldest score wins) and `game_stats` (best, count).
- RLS: public read; anonymous insert only into games with `accepts_scores = true`. Only `game_id, initials, score` are insertable.
- Making a game score-enabled = a migration that sets `accepts_scores = true`.

### Saving scores

`saveScore` in `app/games/[id]/play/actions.ts` validates initials/score/game (same rules are enforced again in the DB), inserts via the public client, then `updateTag("scores:<id>")` + `updateTag("scores")`. It only returns fixed Spanish player-facing error messages, never raw DB errors.

### Real games (pattern from SPEC 05, used by every game)

1. **Engine** in `lib/<game>/` (`constants.ts`, `entities.ts`, `engine.ts`, `skins.ts`, …): framework-free canvas engine exposing `create<Game>Game(canvas, callbacks)` → `{ reset(), destroy(), … }`. Logical 800×600 canvas, backing store × `devicePixelRatio` (max 2). `destroy()` must cancel rAF and remove every listener (idempotent).
2. **React bridge** `components/games/<Game>Game.tsx` implementing `PlayableGameProps` (`components/games/types.ts`: `paused`, `runId`, `onStats`, `onStart`, `onGameOver`, `onPauseToggle`). Keeps callbacks in a ref so the engine never holds stale closures; safe under Strict Mode double mount.
3. **Registry** `components/games/registry.ts` (`PLAYABLE_GAMES`, keyed by catalog id; `dynamic(..., { ssr: false })`, `controls`, `startKey`, `initialStats`, touch-pad buttons, `skins`).
4. **`components/GamePlayer.tsx`** frames everything: HUD (score/lives/level, `—` when absent), start screen, skin picker, touch pad, pause (`P`/`Escape`), game-over modal with initials and save. Ids not in the registry fall back to a simulated match.
5. **Migration** setting `accepts_scores = true` for the game id.

The original game sources being ported live in `references/started-games/` and assets in `references/source-assets/`; game assets used at runtime go in `public/games/<id>/` (no game uses one yet). Games must be original in look (Vault neon palette), not copies of commercial games' art or characters.
