# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Arcade Vault — a platform for playing games online and competing for the highest score. Next.js App Router + TypeScript + Tailwind v4, with Supabase as the database (game catalog + scores) and auth (email/password + Google/GitHub), and Resend for the contact form (and, via Supabase's custom SMTP, the auth emails).

Implemented so far (see `specs/01`–`16`; SPEC 13 — installable PWA — is still `Draft`; SPEC 17 — skins for TETRIS, BLOCK BUSTER and SNAKE — is `Approved` and implemented on its branch, pending review; SPEC 18 — real authentication — is `Approved` and implemented on its branch, pending review; SPEC 21 — donations with Mercado Pago — is `Approved` and implemented on its branch, pending review; SPEC 22 — play as a guest — is `Implemented`):

- Visual screens from the reference templates (`references/templates/`): home landing, library, game detail, player, hall of fame, about/contact, auth.
- Real authentication (SPEC 18) with Supabase Auth: sign-up with alias + email + password (email confirmation required), login with password or Google/GitHub (OAuth PKCE), password recovery, sign-out. The Nav shows the alias + `SALIR`. Everything is public, including playing (SPEC 22: guests play without an account). Saving a score requires a session: guests see a start-screen notice and a game-over modal with `CREAR CUENTA` / `INICIAR SESIÓN` (`/auth?mode=signup|…&next=/games/<id>/play`) instead of the initials form. Saved scores store `user_id`. Dashboard setup (providers, SMTP, templates, redirect URLs) is manual: `references/supabase-auth-setup.md`.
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

- Donations with Mercado Pago Checkout Pro (SPEC 21): `DONAR` in the Nav → `/donar` (ARS presets + free amount) → Mercado Pago → `/donar/gracias`. Approved payments are recorded in `public.donations` by the webhook, linked to the donor's account when they had a session. Manual setup (app, credentials, webhook, secret): `references/mercadopago-setup.md`. Donor benefits (dashboard, Hall of Fame badge) are future specs that read `donations`.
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

| Agent                      | What it does                                                                                                                                                                                                                                                                                                                                                                          | Definition                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `game-planner`             | Recommends which game to add next (scores candidates, never repeats discarded/implemented ones); keeps `references/game-suggestions-todo.md` in sync. No code.                                                                                                                                                                                                                        | `.claude/agents/game-planner.md`             |
| `game-jam`                 | Given a theme, designs 3 original games and writes `spec.md` + `diseno.md` for each in `specs/game-jam/`. No code.                                                                                                                                                                                                                                                                    | `.claude/agents/game-jam.md`                 |
| `skin-designer`            | Audits/fixes that every playable game has `classic`/`neon`/`retro` skins with measured WCAG contrast; maintains `references/games-with-themes.md`.                                                                                                                                                                                                                                    | `.claude/agents/skin-designer.md`            |
| `mobile-porter`            | Audits/fixes how routes and games look and play on phones (browser and PWA standalone); writes a Draft spec for cross-cutting changes.                                                                                                                                                                                                                                                | `.claude/agents/mobile-porter.md`            |
| `game-performance-booster` | Measures and fixes app/game performance (bundle, caching, Web Vitals, FPS, GC, leaks) without changing visuals or gameplay.                                                                                                                                                                                                                                                           | `.claude/agents/game-performance-booster.md` |
| `nightly-game-builder`     | Unattended run (e.g. scheduled task): takes one still-simulated catalog game through spec → implementation → commits → PR, always choosing the recommended option.                                                                                                                                                                                                                    | `.claude/agents/nightly-game-builder.md`     |
| `skin-guardian`            | Unattended run: orchestrates `skin-designer` until every playable game has `classic`/`neon`/`retro` passing contrast (spec + engine wiring it can't do) → commits → PR. Must run as the main agent (needs `Agent`).                                                                                                                                                                   | `.claude/agents/skin-guardian.md`            |
| `security-guardian`        | Audits DB security (RLS, policies, column grants, `SECURITY DEFINER` functions, views, Supabase advisors, migration drift — read-only SQL) and app security (Server Actions, `safeNext`/redirects, secrets, XSS, headers, `npm audit`); fixes small app issues, writes (never applies) migrations, specs for cross-cutting changes; keeps `references/security/checklist.md` current. | `.claude/agents/security-guardian.md`        |

## Hooks and tooling

- `.claude/settings.json` registers a `PostToolUse` hook (`Write|Edit`) that runs `.claude/hooks/format-lint.mjs` on the touched file: ESLint `--fix` (+ `no-trailing-spaces`) for JS/TS, trailing-whitespace cleanup for CSS, then Prettier (`.prettierrc.json`, `.prettierignore`). ESLint/Prettier errors are sent back as hook feedback — fix them, don't bypass.
- `.mcp.json` configures the Supabase MCP server for project `vhppaupcvsmnxayomhxg` — the **dev** project, the only one Claude may access. Production is a separate Supabase project that a human manages by hand (migrations with `supabase db push --db-url` from their own terminal, dashboard config, env vars in the hosting); never link, push to, or ask for credentials of prod. Runbook: `references/production-deploy.md`. `.claude/settings.json` denies `supabase link`, `supabase db push` and `--db-url`. Every change to the dev database goes through a migration — see "Changing the database" below.

## Stack notes (non-default configuration to be aware of)

- **Next.js 16.4.6 / React 19.3** — APIs may differ from older training data; per `AGENTS.md`, consult `node_modules/next/dist/docs/` for the installed version's behavior before assuming standard Next.js conventions.
- `next.config.ts` flags that change framework behavior:
  - `cacheComponents: true` — data caching is opt-in with `'use cache'` + `cacheTag`/`cacheLife`; dynamic APIs (`cookies()`, `usePathname` on unknown params) need `Suspense` boundaries. `app/layout.tsx` wraps `<Nav />` in `Suspense` for this reason (it also reads the session); `/auth` and `/auth/reset` wrap their search-param/session readers the same way.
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
- `SITE_URL` — base URL without trailing slash (server-only, e.g. `http://localhost:3000`); builds the auth links (email confirmation, recovery, OAuth `redirectTo`) and the redirects of `/auth/confirm`, `/auth/callback` and the proxy (`lib/site-url.ts`), never the request's `Host`. Must match Supabase's Redirect URLs.
- `RATE_LIMIT_SECRET` — server-only HMAC secret for the per-player rate limits (SPEC 19). Missing → the limiter fails open and logs an error. The player's IP is read from `x-forwarded-for` (first value) or `x-real-ip`: the host must set them (Vercel or a reverse proxy) and **overwrite** `x-forwarded-for`, not append to it (otherwise the per-IP buckets can be spoofed; `sign_in_email` still caps each account), or every request shares the `"unknown"` bucket.
- `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `DONATIONS_WEBHOOK_SECRET` — server-only, donations (SPEC 21). Mercado Pago access token (TEST credentials in dev), the webhook signing secret from the Mercado Pago app, and the shared secret that lets the webhook call `record_donation` (its sha256 goes by hand in `private.app_secrets` of each Supabase project). Setup: `references/mercadopago-setup.md`. Missing → `/donar` shows "no disponibles" and the webhook answers 500 (Mercado Pago retries).

Supabase clients read env vars inside the function, never at module level, so `npm run build` works without them.

## Architecture

### Routes (`app/`)

- `/` home landing · `/games` library (category filter) · `/games/[id]` detail + leaderboard · `/games/[id]/play` player · `/hall-of-fame` · `/about` (contact form → `app/about/actions.ts`, Resend, honeypot field) · `/auth` (login / sign-up / forgot views; `?next=` internal path validated by `safeNext`, `?error=link|oauth`, `?mode=forgot`) · `/auth/confirm` (route handler: forwards email links without using their token — sign-up → `/auth/activate`, recovery → `/auth/reset?token_hash=…`) · `/auth/activate` (ACTIVAR CUENTA button → `activateAccount` Server Action → `verifyOtp`; the token is only used on the click, because mail scanners/prefetch GET the link first) · `/auth/callback` (route handler: OAuth code → session) · `/auth/reset` (with `?token_hash=`: CONTINUAR button → `verifyRecoveryLink` creates the recovery session; then the new-password form, which needs that session) · `/donar` (public; `createDonation` Server Action in `app/donar/actions.ts` → Checkout Pro preference → redirect to Mercado Pago) · `/donar/gracias` (Checkout Pro `back_urls`; shows the payment state fetched from the Mercado Pago API, never the query's `status`) · `/api/mercadopago/webhook` (POST: validates `x-signature`, re-fetches the payment, records it with `record_donation`; 401 bad signature, 500 → Mercado Pago retries) · `not-found.tsx`.
- Auth Server Actions live in `app/auth/actions.ts` (`signIn`, `signUp`, `signInWithOAuth`, `requestPasswordReset`, `updatePassword`, `signOut`). Like `saveScore`, they return only fixed Spanish messages (`lib/auth.ts`), never raw Supabase errors.
- `proxy.ts` (Next 16's renamed middleware) → `lib/supabase/proxy.ts` `updateSession`: refreshes the Supabase session cookies on every page request (`getClaims()`) and applies the route table in `lib/route-access.ts`: `GUEST_ONLY_ROUTES` (`/auth`, exact — `/auth/reset`, `/auth/confirm`, `/auth/callback` must stay reachable with a session) redirect to `next`/`/games` when signed in; `PROTECTED_ROUTES` (empty since SPEC 22 made playing public; `"/path"` exact, trailing `"/path/*"` subtree, a `*` segment elsewhere = exactly one segment) redirect to `/auth?next=…` when not. Optimistic UX only: RLS and the Server Actions remain the real checks. To require a session on a new page, add it to `PROTECTED_ROUTES`.
- `/games/[id]` pages use `generateStaticParams` from the catalog.

### Data layer (`lib/`)

- `lib/supabase/client.ts` (browser), `server.ts` (cookie-bound, per request), `public.ts` (session-less; **the one to use inside `'use cache'`** and for anonymous writes from Server Actions). All typed with `database.types.ts` (generated — don't edit by hand).
- `lib/catalog.ts` (`getGames`, `getGame`) and `lib/scores.ts` (leaderboards) are `server-only`, cached with `'use cache'` and tags `games`, `scores`, `scores:<gameId>`.
- `lib/games.ts` holds the shared types (`Game`, `ScoreRow`, `GameCategory`, `CATS`); `lib/home.ts`, `lib/about.ts`, `lib/contact.ts` hold page content/validation.
- `lib/skins.ts` (SPEC 10) — shared skin contract (`SkinId`: `classic` | `neon` | `retro`, `DEFAULT_SKIN`, localStorage persistence used by `GamePlayer` + `components/SkinPicker.tsx`). Each game's palettes live in `lib/<game>/skins.ts`.
- `lib/auth.ts` (SPEC 18) — framework-free auth rules shared by forms and actions: `ALIAS_RE`, `PASSWORD_MIN` (8), `safeNext`, validators, `AUTH_ERRORS`/`AUTH_NOTICES`, Supabase error-code mapping.
- `lib/session.ts` (SPEC 18, `server-only`) — `getCurrentProfile()` → `{ alias } | null`. Per request (cookies + `await connection()`, because `getClaims()` reads `Date.now()`): never inside `'use cache'`. `components/Nav.tsx` is a Server Component that calls it and renders the client `components/NavView.tsx`.
- `lib/rate-limit.ts` (SPEC 19, `server-only`) — `rateLimit(bucket, value)` + `clientIp()`; limits in `RATE_LIMITS`. Called at the start of `signIn`, `signUp`, `requestPasswordReset` and `sendContactMessage` (after validation, before Supabase/Resend); over the limit they return `AUTH_ERRORS.rateLimit` / contact `reason: "rate"`. Fails open. Supabase Auth's own rate limits only see the server's IP, so they are just a global ceiling.
- `lib/donations.ts` (SPEC 21, framework-free) — `DONATION_PRESETS_ARS`, min/max, `validateDonationAmount`, `formatArs`, `DONATION_ERRORS`. `lib/mercadopago.ts` (SPEC 21, `server-only`) — `createDonationPreference()` and `getDonationPayment(id)` (official `mercadopago` SDK; returns null unless the payment is one of our donations). `createDonation` is rate limited with the `donation_ip` bucket.
- `lib/input.ts` (SPEC 11) — shared input contract (`GameAction`, `GameInput`): keyboard and `components/TouchPad.tsx` both drive engines through it.

### Database (`supabase/migrations/`)

- Tables `games` (catalog; `accepts_scores` flag, `sort_order`, `cover`, `color`), `scores` (`game_id`, 3-char `initials` `^[A-Z0-9]{3}$`, `score` 0–9,999,999, nullable `user_id` → `auth.users` `on delete set null`) and `profiles` (SPEC 18: `id` → `auth.users`, unique `alias` `^[a-z0-9_]{3,16}$`).
- `profiles` rows are created only by the `on_auth_user_created` trigger (`handle_new_user`): the alias chosen at sign-up, or one auto-generated for OAuth users (`_2`, `_3`… suffix on collision; it never fails). `is_alias_available(text)` (security definer, callable by `anon`) backs the sign-up check.
- Rate limits (SPEC 19): table `private.rate_limits` (schema not exposed by the API; RLS on, no policies) written only by `public.rate_limit_consume(bucket, key, max, window_seconds)` (security definer, executable by `anon`/`authenticated`; keys are 64-hex HMACs, so no IP/email is stored).
- Donations (SPEC 21): table `donations` (`mp_payment_id` unique, `external_ref`, nullable `user_id` → `auth.users` `on delete set null`, `amount_ars` 1,000–1,000,000, `status`, `approved_at`). No public read: `authenticated` reads only its own rows and only `id, amount_ars, status, approved_at, created_at`. Written only by `public.record_donation(...)` (security definer, executable by `anon`/`authenticated`, rejects any call without the shared secret whose sha256 is in `private.app_secrets` row `donations_webhook`; upsert by `mp_payment_id`). That row is loaded by hand per environment, never by a migration. A "donor" = a user with at least one `approved` row.
- Views `leaderboard` (rank per game; tie → oldest score wins) and `game_stats` (best, count).
- RLS: public read of `games`/`scores`; `scores` read is granted **per column, without `user_id`** (never `select *` on `scores`). Insert only by `authenticated` (SPEC 22: `anon` has no insert), only into games with `accepts_scores = true`, and `user_id` must be `auth.uid()`. Insertable: `game_id, initials, score, user_id`. Old rows with `user_id` null stay in the rankings. `profiles`: each user reads only their own row.
- Making a game score-enabled = a migration that sets `accepts_scores = true`.

### Changing the database (dev → prod)

**Every** change to the dev database is a migration file, so a human can later replay the same files on prod (`references/production-deploy.md`, phase 2). This covers schema (tables, columns, constraints, indexes), RLS/policies, grants, functions, triggers, views, extensions, and reference data that prod also needs (catalog rows in `games`, flags such as `accepts_scores`).

1. Write `supabase/migrations/<UTC yyyymmddhhmmss>_<english_snake_slug>.sql`: header comment explaining why, idempotent where possible (`if not exists`, `create or replace`, `on conflict`), and safe on a fresh prod database (no dependence on dev-only rows, ids or users).
2. Apply it to dev with `mcp__supabase__apply_migration` (same `name` as the slug, `query` = the file's exact contents).
3. `mcp__supabase__list_migrations`: the MCP stamps its own version. If it differs from the file's timestamp, rename the local file to `<version>_<name>.sql`, so repo and dev history stay identical (prod's `db push` relies on that).
4. `npm run db:types` if the schema changed; `mcp__supabase__get_advisors` (security) for new warnings.
5. Commit the migration with the code that needs it.

Never: `mcp__supabase__execute_sql` that writes (DDL or DML), SQL Editor changes, Table Editor edits, or editing/deleting a migration that is already applied — fix forward with a new one. `execute_sql` is for read-only checks. The only exception is throwaway test data created by using the app in dev (test scores, test users): it must **not** become a migration (it would run on prod); delete it only with the user's explicit permission. Auth/dashboard settings can't be migrated: document them in `references/supabase-auth-setup.md` and apply them by hand on both projects.

### Saving scores

`saveScore` in `app/games/[id]/play/actions.ts` validates initials/score/game (same rules are enforced again in the DB), requires a session (no session → `INICIA SESIÓN PARA GUARDAR TU PUNTUACIÓN`, nothing inserted), then inserts via the cookie-bound `server.ts` client with `user_id` from `getClaims()` (RLS checks it; it never comes from the browser). Then `updateTag("scores:<id>")` + `updateTag("scores")`. It only returns fixed Spanish player-facing error messages, never raw DB errors.

### Real games (pattern from SPEC 05, used by every game)

1. **Engine** in `lib/<game>/` (`constants.ts`, `entities.ts`, `engine.ts`, `skins.ts`, …): framework-free canvas engine exposing `create<Game>Game(canvas, callbacks)` → `{ reset(), destroy(), … }`. Logical 800×600 canvas, backing store × `devicePixelRatio` (max 2). `destroy()` must cancel rAF and remove every listener (idempotent).
2. **React bridge** `components/games/<Game>Game.tsx` implementing `PlayableGameProps` (`components/games/types.ts`: `paused`, `runId`, `onStats`, `onStart`, `onGameOver`, `onPauseToggle`). Keeps callbacks in a ref so the engine never holds stale closures; safe under Strict Mode double mount.
3. **Registry** `components/games/registry.ts` (`PLAYABLE_GAMES`, keyed by catalog id; `dynamic(..., { ssr: false })`, `controls`, `startKey`, `initialStats`, touch-pad buttons, `skins`).
4. **`components/GamePlayer.tsx`** frames everything: HUD (score/lives/level, `—` when absent), start screen, skin picker, touch pad, pause (`P`/`Escape`), game-over modal with initials and save. Ids not in the registry fall back to a simulated match.
5. **Migration** setting `accepts_scores = true` for the game id.

The original game sources being ported live in `references/started-games/` and assets in `references/source-assets/`; game assets used at runtime go in `public/games/<id>/` (no game uses one yet). Games must be original in look (Vault neon palette), not copies of commercial games' art or characters.
