import { status } from 'elysia'

// Drizzle already returns camelCase field names (see database/schema/*.ts) and the wire format is
// camelCase end to end now (no frontend casing interceptor either) — so the only real work left
// here is serializing Date instances to ISO strings before they reach the `response:` schema
// check, since TypeBox's t.Date() (needed for a raw Date) has no clean JSON Schema representation
// (openapi-typescript renders it as an unreadable union). Declaring timestamp fields as
// t.String({ format: 'date-time' }) in each module's model.ts avoids that, but only holds true if
// the value is actually a string by the time it reaches the schema check.
function serializeDates (obj: unknown): unknown {
  if (Array.isArray(obj)) return obj.map(serializeDates)
  if (obj instanceof Date) return obj.toISOString()
  if (obj !== null && typeof obj === 'object') {
    return Object.fromEntries(
      Object.entries(obj).map(([k, v]) => [k, serializeDates(v)])
    )
  }
  return obj
}

// `data` and the return type are deliberately `any`, not `unknown` — every route declares a
// `response:` TypeBox schema (see response.schema.ts) as its real static AND runtime contract,
// and Elysia checks a handler's return value against that schema both ways. `unknown` would make
// this return type unassignable to every one of those schema-inferred types; `any` is the honest
// way to say "this function doesn't participate in static typing, the response schema does" while
// runtime validation still catches real drift.
export function ok (data: any, messageEn: string, messageTh: string, httpStatus = 200): any {
  return {
    data: serializeDates(data),
    messageEn,
    messageTh,
    status: httpStatus,
  }
}

export function fail (httpStatus: number, messageEn: string, messageTh: string) {
  return status(httpStatus, {
    data: null,
    messageEn,
    messageTh,
    status: httpStatus,
  })
}

export function paginate (items: unknown[], total: number, page: number, limit: number) {
  const totalPages = Math.ceil(total / limit)

  return {
    items,
    pagination: {
      page,
      limit,
      totalItems: total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  }
}
