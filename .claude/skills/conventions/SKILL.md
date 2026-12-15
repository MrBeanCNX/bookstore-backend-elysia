---
name: conventions
description: Mandatory project-specific coding rules for this Elysia/Bun bookstore backend — standard response wrapper shape (data/messageEn/messageTh/status via ok()/fail()), camelCase response data keys (including nested), blank-line phase grouping (Prepare/Execute/Derive/Return) in service methods, and GET/POST/PATCH/DELETE route ordering in controllers. Always check this skill before writing new code, editing existing code, refactoring, or cleaning up code anywhere in this repository — not limited to service methods or response shapes specifically.
user-invocable: false
---

# Project Conventions

Project-specific rules. Follow without exception.

## Rule 1 — Standard Response Wrapper

Every response must be wrapped in `StandardResponse<T>` / `PaginationMeta` / `PaginatedPayload<T>` — see `examples/response-wrapper.md` for the full type definitions.

## Rule 2 — camelCase Keys

All response `data` payload keys must be `camelCase`, including nested objects — this matches Drizzle's own column naming (`authorId`, `createdAt`, etc.) and the frontend's native convention, so there is no casing conversion anywhere in the stack (backend or frontend). The only exception is the envelope's own `messageEn`/`messageTh` fields (see `StandardResponse<T>` in `examples/response-wrapper.md`) — those two field names stay as-is, they are not part of the `data` payload.

## Rule 3 — Blank Lines in Service Methods

Blank lines separate **logical phases**, not individual statements.

Typical phases in a service method:
1. **Prepare** — transform/destructure input
2. **Execute** — async DB operation
3. **Derive** — compute values from the result
4. **Return** — happy path response

Rules:
- Add a blank line between different phases.
- No blank line between a DB call and its guard clause — they belong to the same phase.
- Same phase but a multi-line block (e.g. a complex `payload` object) — a blank line before it is acceptable for readability.

See `examples/blank-line-phases.md` for a correct vs. incorrect comparison.

## Rule 4 — Sensitive Field Projection

Tables with sensitive columns (password hashes, token hashes, etc.) must never be queried or returned raw. Define one shared safe-field projection object next to the table schema (e.g. `customerSafeFields` in `src/database/schema/customers.ts`) and import it everywhere that table is selected, updated, or deleted with `.returning()`. Never copy-paste the column list into individual service files — that's how a newly added sensitive column quietly leaks.

See `src/database/schema/customers.ts` (the `customerSafeFields` export) and its usage in `src/modules/customers/service.ts` and `src/modules/auth/service.ts` for the canonical example.

## Rule 5 — List Endpoint Recipe

Every paginated list endpoint (`findAll`) follows the same shape:
1. Destructure `{ page = 1, limit = 10, search, orderBy, order }` from the query with sane defaults.
2. Compute `offset = (page - 1) * limit`.
3. Build an optional `where` clause (`ilike` over searchable text columns) only when `search` is provided.
4. Map `orderBy` to a real column via an `orderColMap` object, and `order` to `asc`/`desc` via the `drizzle-orm` functions.
5. Fetch `items` and `total` count in parallel with `Promise.all`.
6. Compute `totalPages`, `hasNextPage`, `hasPrevPage` and return via `ok()` wrapped in `PaginatedPayload`.

See `src/modules/books/service.ts` (`BookService.findAll`) for the canonical example — copy that shape for any new list endpoint rather than inventing a new structure.

## Rule 6 — Shared Plugins, Don't Repeat Lifecycle Hooks

Cross-cutting Elysia lifecycle hooks (error handling, auth derivation, etc.) live once in `src/plugins/` and get pulled in via `.use(...)` — never re-declare the same `.onError(...)`/`.derive(...)` body inline in multiple controllers. Currently:
- `errorPlugin` (`src/plugins/error.ts`) — every controller must `.use(errorPlugin)` instead of writing its own `onError`.
- `authPlugin` (`src/plugins/auth.ts`) — provides `customerId`/`role` context plus the `requireAuth`/`requireAdmin` macros.

## Rule 7 — Route Order in Controllers, Mirrored in Model and Service

Within a module's `index.ts`, chain route declarations top-to-bottom ordered by HTTP method: `GET` → `POST` → `PUT`/`PATCH` → `DELETE`. Multiple routes of the same method keep their natural grouping (e.g. `GET /` before `GET /:id`; `PATCH /:id/status` before `PATCH /:id/cancel`) but the method blocks themselves must not interleave.

`model.ts` and `service.ts` must mirror that same order, not invent their own:
- **`service.ts`**: order the class's static methods to match the route order in `index.ts` (typically `findAll` → `findById` → `create` → `update`/`updateX` → `delete`/`cancelX`). Private helper methods used by multiple public methods go last, after every public method.
- **`model.ts`**: order both the `t.Object(...)` schema declarations and the keys inside the trailing `.model({...})` call to match the same route order (typically query schema → params schema → create body → update body). A schema that's a shared building block for a later one (e.g. an enum reused across multiple schemas) is declared immediately above its first use, ahead of the route-order schemas.

See `src/modules/authors/index.ts` + `src/modules/authors/service.ts` and `src/modules/orders/index.ts` + `src/modules/orders/service.ts` / `model.ts` for the canonical order.

### examples/
- `response-wrapper.md` - Type definitions for Rule 1 (PaginationMeta, StandardResponse, PaginatedPayload)
- `blank-line-phases.md` - Correct vs. incorrect comparison for Rule 3
