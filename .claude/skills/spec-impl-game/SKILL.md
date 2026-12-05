---
name: spec-impl-game
description: Implements an approved game spec exactly like /spec-impl (same phases, same rules — it reads and follows .claude/skills/spec-impl/SKILL.md), and when the implementation is done runs the skin-designer agent and then the mobile-porter agent, one after the other, never in parallel.
disable-model-invocation: true
argument-hint: <NN-spec-name>
allowed-tools: Read, Glob, Grep, Edit, Write, AskUserQuestion, Agent, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(git add:*), Bash(git commit:*), Bash(git show:*), Bash(cat:*), Bash(ls:*), Bash(npm run lint:*), Bash(npm run build:*), Bash(npx tsc:*)
---

# /spec-impl-game — /spec-impl + skins audit + mobile audit

## Session context

Current repository state:
!`git status --short`

Current branch:
!`git branch --show-current`

Specs available in this folder:
!`ls specs/ 2>/dev/null || echo "The specs/ folder does not exist"`

Workflow config:
!`cat specs/.spec-config.yml 2>/dev/null || echo "No config file — defaults apply: AutoCreateBranch: true, AutoCommitSteps: false"`

---

## Instructions

Talk to the user in Spanish. Code, identifiers and comments in English. Game names in English ("SNAKE", never "serpentina"; "BLOCK BUSTER", "block" not "bloque").

This command has five phases. Phases 1–4 are **not** redefined here: they are the phases of `/spec-impl`, which is the single source of truth. Phase 5 is what this command adds.

---

### Phases 1–4 — Run `/spec-impl`

1. Read `.claude/skills/spec-impl/SKILL.md` with the Read tool **before doing anything else**.
2. Execute its **Phases 1, 2, 3 and 4 exactly as written there**, treating `$ARGUMENTS` as the argument it receives and the session context above as its session context. That includes every rule and every stop:
   - identify the spec (ask if `$ARGUMENTS` is empty or does not match);
   - only continue if its state means **Approved** (show its standard error message otherwise);
   - dirty working-tree check, `AutoCreateBranch`, branch `spec-NN-slug`, resume logic;
   - spec summary, explicit confirmation before Step 1, one step at a time with a pause after each;
   - `AutoCommitSteps` rules (default `false`: never commit), ambiguities → stop and offer options, out-of-scope requests → do not implement.
3. If `/spec-impl` stops (spec not found, not Approved, the user does not confirm, etc.), **this command stops too**. Do not launch any agent.
4. **Replace** `/spec-impl`'s final "All steps of the plan are implemented" message with Phase 5 below.

---

### Phase 5 — Post-implementation audits (sequential)

When the last step of the plan is implemented and the user has reviewed it, say:

```
✅ Todos los pasos del plan están implementados.

Ahora corro las auditorías post-implementación, una después de la otra:
  1. skin-designer   — 3 skins (classic / neon / retro) y contraste en modo oscuro
  2. mobile-porter   — web móvil y PWA: desbordes, táctil, safe areas, TouchPad

¿Arranco con skin-designer?
```

Wait for explicit confirmation. If the user declines, skip to **Closing**.

#### 5.0 Gather context (once)

- Spec file path and number `NN`, active branch.
- Game id: from the spec (catalog id) and confirmed in `components/games/registry.ts` (`PLAYABLE_GAMES`). If the spec is not about a playable game (no id in the registry), tell the user and ask whether to run the audits anyway.
- Files touched on this branch: `git diff --name-only master...HEAD` plus `git status --short`.

#### 5a. skin-designer

Launch **one** `Agent` call with `subagent_type: "skin-designer"` (foreground; never `run_in_background`). The prompt must be self-contained and include:

- that spec `specs/NN-slug.md` was just implemented on branch `spec-NN-slug`, for game `<id>`;
- the list of files touched (from 5.0);
- the request: run its full audit with special focus on `<id>` — it must have `classic` (default), `neon` and `retro` in `lib/<engine-folder>/skins.ts`, with measured WCAG contrast; fix palettes only inside `skins.ts` (and `lib/skins.ts` for types); report engine/GamePlayer issues as pending instead of fixing them; run `npm run lint` and `npx tsc --noEmit` and report the real result; update its memory and `references/games-with-themes.md`;
- that it must not commit.

**Wait for it to finish.** Then show the user a short summary in Spanish: the audit table, worst contrast cases, files changed, verification result, pending items. Record the list of files it changed.

#### 5b. mobile-porter

Only **after** 5a has finished — never in the same message as 5a, never in parallel, never in the background. Launch **one** `Agent` call with `subagent_type: "mobile-porter"`. The prompt must include:

- the same spec / branch / game id / touched-files context;
- "skin-designer already ran and changed: `<files>` — do not touch skins";
- the request: run its full audit with special focus on `/games/<id>` and `/games/<id>/play` (canvas scaling, HUD, start/pause/game-over with virtual keyboard, `SkinPicker`, `TouchPad` per the registry's `touchLayout`) across its viewports and standalone; fix only scoped CSS/layout; write a Draft spec for cross-cutting changes; run lint + tsc; screenshots in `.playwright/screenshots/mobile/`; update its memory;
- that it must not commit.

Wait for it to finish, then show the user its summary in Spanish (table, problems by severity, changes, verification, pending).

#### 5c. Rules for both agents

- Exactly two `Agent` calls, in this order: skin-designer, then mobile-porter. One per message.
- If an agent wrote a **new spec** (pending-spec) instead of code, list it as a next step (`/spec-impl NN-…` after the user approves it). Do not implement it on this branch.
- If an agent fails or cannot verify something, say so; do not retry silently and do not claim it passed.
- Commits follow `AutoCommitSteps`:
  - `false` (default): do not commit. The agents' changes stay in the working tree for the user to review.
  - `true`: after each agent, stage only the files it changed (`git add -- <files>`, never `-A`/`.`) and commit with message `spec-NN-skins` (after 5a) or `spec-NN-mobile` (after 5b). If it fails, show the error; never `--no-verify`; never push.

---

### Closing

```
✅ Implementación y auditorías terminadas.

Spec:          specs/NN-slug.md   (rama spec-NN-slug)
skin-designer: <resumen de una línea + pendientes>
mobile-porter: <resumen de una línea + pendientes>
Specs nuevas:  <lista o "ninguna">

Próximo paso: verificar los criterios de aceptación de la spec uno por uno.
Si pasan todos, cambiá el estado a "Implemented" y hacé el commit final
antes de mergear la rama.
```

---

## Summary of expected behavior

```
/spec-impl-game 12-frogger

  Phases 1–4  →  exactly /spec-impl (read from .claude/skills/spec-impl/SKILL.md)
                 Approved check → branch spec-12-frogger → step by step with pauses
  Phase 5a    →  Agent skin-designer   (waits for the result, shows summary)
  Phase 5b    →  Agent mobile-porter   (only after 5a, shows summary)
  Closing     →  acceptance criteria → Implemented → final commit

/spec-impl-game 13-foo  (state: Draft)

  Phases 1–2  →  /spec-impl's standard error → stop. No branch, no code, no agents.
```
