# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A Bun + ElysiaJS backend (`bun create elysia`), currently at an early/template stage. Entry point is [src/index.ts](src/index.ts).

## Commands

- Install deps: `bun install`
- Run dev server (watch mode): `bun run dev` — serves on http://localhost:3000
- Run a file directly: `bun run src/index.ts`
- Tests: not yet configured (`bun test` is the standard runner for Bun/Elysia projects once test files exist under `test/`)

## Architecture

This project follows the ElysiaJS skill guidance at [.claude/skills/elysiajs/SKILL.md](.claude/skills/elysiajs/SKILL.md), which should be consulted for routing, validation, plugins, and integration patterns. Key conventions from that skill:

- **Feature-based, domain-driven structure**: each feature gets its own folder under `src/modules/<feature>/` with `index.ts` (routes/controller), `service.ts` (business logic), and `model.ts` (TypeBox schemas + derived types).
- **MVC pattern** (see [.claude/skills/elysiajs/patterns/mvc.md](.claude/skills/elysiajs/patterns/mvc.md)):
  - **Controller**: an Elysia instance itself acts as the controller (1 instance = 1 controller). Don't pass the whole `Context` to external functions — destructure what's needed.
  - **Service**: business logic as a class (prefer `abstract class` with `static` methods for non-request-dependent logic). Request-dependent services should be Elysia instances using `.decorate`/`.macro`. Return `status(...)` for errors rather than throwing.
  - **Model**: define schemas with `t.Object(...)` (TypeBox) and derive types via `typeof schema.static`. Register models on an Elysia instance via `.model({...})` and reference them by name (e.g. `body: 'auth.Sign'`) rather than passing the schema object directly.
- **Type inference requires inline handlers** — keep route handlers as inline functions passed to `.get`/`.post`/etc. so Elysia can infer `Context` types; delegate to controller/service functions by destructuring `body`, `params`, etc.
- **Encapsulation**: lifecycle hooks (`onBeforeHandle`, etc.) are local to an instance by default; use `{ as: 'scoped' | 'global' }` to widen scope intentionally.
- **Plugins must be `.use()`-d explicitly** to get their decorated types/state — nothing is implicitly global except things like CORS/logging that add no types.

When adding new features, check `.claude/skills/elysiajs/` for relevant plugin/integration docs (e.g. `plugins/jwt.md`, `plugins/cors.md`, `integrations/drizzle.md`) before introducing new dependencies.

The database is Postgres hosted on Supabase (see `DATABASE_URL` in `.env`, accessed via `drizzle-orm/postgres-js`). Consult these reference skills before touching schema, migrations, or queries:
- [.claude/skills/supabase/SKILL.md](.claude/skills/supabase/SKILL.md) — Supabase platform conventions (Auth/RLS, migrations, CLI/MCP usage); Supabase changes frequently, so verify against this over training data.
- [.claude/skills/supabase-postgres-best-practices/SKILL.md](.claude/skills/supabase-postgres-best-practices/SKILL.md) — Postgres performance rules (query performance, connection management, indexing) for writing or reviewing schema/queries.

**Project overrides for the supabase skill** (this project diverges from that skill's default assumptions):
- **Migrations go through Drizzle Kit, not the Supabase CLI.** Schema lives in `src/database/schema/`; run `bunx drizzle-kit generate` then `bunx drizzle-kit migrate`. Migration files live in `/drizzle/`, not `supabase/migrations/`. Do not use `supabase db pull`, `supabase migration new`, or `supabase db diff` — this project has no Supabase CLI project initialized.
- **Auth is fully custom, not Supabase Auth.** There is no `auth.uid()`, no GoTrue sessions, no RLS policies — login/sessions are implemented from scratch with the `customers`/`refresh_tokens` tables and `@elysiajs/jwt` (see [src/plugins/auth.ts](src/plugins/auth.ts), [src/modules/auth/](src/modules/auth/)). Ignore the supabase skill's RLS/`auth.jwt()`/session-invalidation guidance unless Supabase Auth is explicitly introduced later.

## Rules

Project-specific response rules (standard response wrapper, camelCase response data keys, blank-line phase grouping) are defined as a skill at [.claude/skills/conventions/SKILL.md](.claude/skills/conventions/SKILL.md), auto-consulted when writing or reviewing service methods and API responses.

Git branching, commit message, rebase/squash, and merge-direction rules (Conventional Commits + Git Flow with `main`/`develop`/`feature`/`bugfix`/`release`/`hotfix`) are defined at [.claude/skills/git-workflow/SKILL.md](.claude/skills/git-workflow/SKILL.md), auto-consulted before any commit, branch, rebase, squash, merge, or push.
