import { t, type TSchema } from 'elysia'

// Mirrors the envelope shape `ok()` (response.ts) actually produces at runtime — `data` is the
// only part that varies per route/resource, so it's the one parameter every module supplies.
export function okSchema<T extends TSchema> (data: T) {
  return t.Object({
    data,
    messageEn: t.String(),
    messageTh: t.String(),
    status: t.Number(),
  })
}

// Mirrors the `{ items, pagination }` shape every findAll() passes into ok() (see e.g.
// BookService.findAll).
export function paginatedSchema<T extends TSchema> (item: T) {
  return t.Object({
    items: t.Array(item),
    pagination: t.Object({
      page: t.Number(),
      limit: t.Number(),
      totalItems: t.Number(),
      totalPages: t.Number(),
      hasNextPage: t.Boolean(),
      hasPrevPage: t.Boolean(),
    }),
  })
}
