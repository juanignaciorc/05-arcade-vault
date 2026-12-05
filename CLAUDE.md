# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Arcade Vault — a platform for playing games online and competing for the highest score. Next.js App Router + TypeScript + Tailwind v4, with Supabase as the database (game catalog + anonymous scores) and Resend for the contact form.

Implemented so far (see `specs/01`–`15`):

- Visual screens from the reference templates (`references/templates/`): home landing, library, game detail, player, hall of fame, about/contact, auth (auth is **visual only** — no session is created).
- Game catalog and leaderboard read from Supabase.
- Eight real, playable games with saved scores: **ROCAS** (`rocas`, asteroids), **TETRIS** (`tetris`), **BLOCK BUSTER** (`block-buster`, breakout), **SNAKE** (`snake`), **RANARIA** (`ranaria`, road-and-river crossing, `lib/ranaria/`) and **INVASORES** (`invasores`, fixed shooter whose descending formation is pushed back by hits, `lib/invasores/`, SPEC 14) and **DUELO PIXEL** (`duelo-pixel`, paddle duel against a ladder of CPU rivals, `lib/duelo-pixel/`, SPEC 15) and **GLOTÓN** (`gloton`, maze chase with power cores in an original maze, `lib/gloton/`, SPEC 16). No simulated games remain in the catalog; `GamePlayer` still falls back to a demo match for ids without an engine.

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

Every feature is developed as a spec in `specs/NN-slug.md` (Spanish, header with `Status`, `Depends on`, `Date`, `Objective`), then implemented on its own branch and merged via PR.

Skills installed in this repo (`.claude/skills/`, mirrored in `.agents/skills/`; versions pinned in `skills-lock.json`):

- `/spec` — guided spec designer (from `Klerith/fernando-skills`). Asks questions, writes the spec section by section; no code.
- `/spec-impl <NN-spec-name>` — implements an **Approved** spec step by step. Behavior is configured in `specs/.spec-config.yml` (`AutoCreateBranch: true` → creates `spec-NN-slug` branch; `AutoCommitSteps: false` → never commits on its own).
- `/spec-impl-game <NN-spec-name>` — project-specific: runs `/spec-impl` (reads and follows its Phases 1–4, same rules and config) and, once the plan is implemented, runs the `skin-designer` agent and then the `mobile-porter` agent, sequentially (never in parallel). Agents' changes are not committed unless `AutoCommitSteps: true` (`spec-NN-skins`, `spec-NN-mobile`).
- `/add-game` — project-specific skill to port a game from `references/started-games/` (or design a new original one) into the Vault with a real leaderboard. It writes the game's spec, gets it approved, then implements it following the ROCAS pattern. Its `references/` folder holds the integration contract, leaderboard steps and spec skeleton — use this skill whenever a game is added or connected to the ranking.

Subagents (`.claude/agents/`):

- `game-planner` — plans and decides which game to add next (reads the catalog, `references/implemented-games.md`, `specs/` and `references/started-games/`; scores 3–5 candidates and recommends one, ending with `/add-game <id>`). Writes no code or specs. Keeps a persistent memory of past suggestions in `.claude/agent-memory/game-planner/MEMORY.md` (never re-proposes discarded/implemented games) and maintains the human-facing to-do `references/game-suggestions-todo.md` (Pendientes / En curso / Hechos / Descartados). Both files must stay in sync; commit them.
- `game-jam` — given a theme, designs 3 original games and writes, for each, `specs/game-jam/<game-id>/spec.md` (technical spec in the SPEC 07–09 format, `Status: Draft`, unnumbered) and `diseno.md` (game design doc), plus an index in `specs/game-jam/README.md`. Writes no code. A chosen game goes to `/add-game <id>`, which turns it into a numbered spec.
- `skin-designer` — audits that every playable game (ids in `PLAYABLE_GAMES`) has at least 3 skins — `classic` (default, the current `COLORS`), `neon`, `retro` — in `lib/<game>/skins.ts`, and that each passes measured WCAG contrast minimums on a dark background. While no skin system exists it writes the spec (`specs/NN-skins-por-juego.md`, Draft) instead of code; once it exists it fixes palettes only inside `skins.ts`. Memory in `.claude/agent-memory/skin-designer/MEMORY.md`.
- `mobile-porter` — audits that every route and every playable game looks and plays well on phones, both in the mobile browser and installed as an app (PWA standalone): measures horizontal overflow, tap targets (≥ 44px), safe areas, `dvh`, orientation, virtual keyboard and the `TouchPad` (SPEC 11) across fixed viewports, with screenshots in `.playwright/screenshots/mobile/`. Fixes scoped CSS/layout issues directly; for cross-cutting changes (PWA manifest, viewport/theme color, standalone behavior) it writes a Draft spec instead. Never touches engines, `GamePlayer`/`TouchPad` logic, DB or skins. Memory in `.claude/agent-memory/mobile-porter/MEMORY.md`.
- `game-performance-booster` — audits and mitigates performance problems in the app (bundle per route, `'use client'` boundaries, `'use cache'` tags, Suspense, Core Web Vitals, CSS animations) and in every playable game (FPS / p95 frame time under 4× CPU throttling, long tasks, per-frame allocations/GC, rAF/listener leaks in `destroy()`, `shadowBlur` cost → cached offscreen sprites, DPR). Measures before/after on a production build (Playwright + CDP, results in `.playwright/screenshots/perf/`). Applies scoped optimizations that keep visuals and gameplay identical; writes a Draft spec for cross-cutting changes (shared sprite cache, fixed-step loop, workers). Never touches DB, game rules, skin palettes or mobile layout. Memory in `.claude/agent-memory/game-performance-booster/MEMORY.md`.

## SKills

Usa siempre /frontend-design para hacer interfaces de usuario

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

- `/` home landing · `/games` library (category filter) · `/games/[id]` detail + leaderboard · `/games/[id]/play` player · `/hall-of-fame` · `/about` (contact form → `app/about/actions.ts`, Resend, honeypot field) · `/auth` (visual only).
- `/games/[id]` pages use `generateStaticParams` from the catalog.
  (see `references/implemented-games.md`) when you need to check which games are implemented and how to implement new ones.

### Data layer (`lib/`)

- `lib/supabase/client.ts` (browser), `server.ts` (cookie-bound, per request), `public.ts` (session-less; **the one to use inside `'use cache'`** and for anonymous writes from Server Actions). All typed with `database.types.ts` (generated — don't edit by hand).
- `lib/catalog.ts` (`getGames`, `getGame`) and `lib/scores.ts` (leaderboards) are `server-only`, cached with `'use cache'` and tags `games`, `scores`, `scores:<gameId>`.
- `lib/games.ts` holds the shared types (`Game`, `ScoreRow`, `GameCategory`, `CATS`); `lib/home.ts`, `lib/about.ts`, `lib/contact.ts` hold page content/validation.

### Database (`supabase/migrations/`)

- Tables `games` (catalog; `accepts_scores` flag, `sort_order`, `cover`, `color`) and `scores` (`game_id`, 3-char `initials` `^[A-Z0-9]{3}$`, `score` 0–9,999,999).
- Views `leaderboard` (rank per game; tie → oldest score wins) and `game_stats` (best, count).
- RLS: public read; anonymous insert only into games with `accepts_scores = true`. Only `game_id, initials, score` are insertable.
- Making a game score-enabled = a migration that sets `accepts_scores = true`.

### Saving scores

`saveScore` in `app/games/[id]/play/actions.ts` validates initials/score/game (same rules are enforced again in the DB), inserts via the public client, then `updateTag("scores:<id>")` + `updateTag("scores")`. It only returns fixed Spanish player-facing error messages, never raw DB errors.

### Real games (pattern from SPEC 05, used by every game)

1. **Engine** in `lib/<game>/` (`constants.ts`, `entities.ts`, `engine.ts`, …): framework-free canvas engine exposing `create<Game>Game(canvas, callbacks)` → `{ reset(), destroy(), … }`. Logical 800×600 canvas, backing store × `devicePixelRatio` (max 2). `destroy()` must cancel rAF and remove every listener (idempotent).
2. **React bridge** `components/games/<Game>Game.tsx` implementing `PlayableGameProps` (`components/games/types.ts`: `paused`, `runId`, `onStats`, `onStart`, `onGameOver`, `onPauseToggle`). Keeps callbacks in a ref so the engine never holds stale closures; safe under Strict Mode double mount.
3. **Registry** `components/games/registry.ts` (`PLAYABLE_GAMES`, keyed by catalog id; `dynamic(..., { ssr: false })`, `controls`, `startKey`, `initialStats`).
4. **`components/GamePlayer.tsx`** frames everything: HUD (score/lives/level, `—` when absent), start screen, pause (`P`/`Escape`), game-over modal with initials and save. Ids not in the registry fall back to a simulated match.
5. **Migration** setting `accepts_scores = true` for the game id.

The original game sources being ported live in `references/started-games/` and assets in `references/source-assets/`; game assets used at runtime go in `public/games/<id>/`. Games must be original in look (Vault neon palette), not copies of commercial games' art or characters.
