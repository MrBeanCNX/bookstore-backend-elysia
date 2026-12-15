import { Elysia, t } from 'elysia'
import { okSchema, paginatedSchema } from '../../utils/response.schema'

const customerQuery = t.Object({
  page: t.Optional(t.Integer({ minimum: 1, default: 1 })),
  limit: t.Optional(t.Integer({ minimum: 1, maximum: 100, default: 10 })),
  search: t.Optional(t.String({ minLength: 1 })),
  orderBy: t.Optional(t.Union([t.Literal('name'), t.Literal('email'), t.Literal('createdAt'), t.Literal('updatedAt')])),
  order: t.Optional(t.Union([t.Literal('asc'), t.Literal('desc')])),
})

const customerParams = t.Object({
  id: t.String({ format: 'uuid' }),
})

const adminCreateCustomer = t.Object({
  name: t.String({ minLength: 1 }),
  email: t.String({ format: 'email' }),
  password: t.String({ minLength: 8 }),
  phoneNumber: t.Optional(t.String({ minLength: 10, maxLength: 10 })),
  avatar: t.Optional(t.String()),
  role: t.Union([t.Literal('customer'), t.Literal('admin')]),
})

const adminUpdateCustomer = t.Partial(
  t.Object({
    name: t.String({ minLength: 1 }),
    phoneNumber: t.String({ minLength: 10, maxLength: 10 }),
    avatar: t.String(),
  })
)

export type CustomerQuery = typeof customerQuery.static
export type AdminCreateCustomer = typeof adminCreateCustomer.static
export type AdminUpdateCustomer = typeof adminUpdateCustomer.static

// Matches customerSafeFields (database/schema/customers.ts) — the projection every service query
// in this module and in auth/service.ts uses, so password never reaches this shape at all.
// Exported for auth/model.ts to reuse: it's the same resource (a customer's own profile), not a
// different one, so it shouldn't be redeclared.
export const customerResource = t.Object({
  id: t.String({ format: 'uuid' }),
  name: t.String(),
  email: t.String({ format: 'email' }),
  phoneNumber: t.Nullable(t.String()),
  avatar: t.Nullable(t.String()),
  role: t.Union([t.Literal('customer'), t.Literal('admin')]),
  createdAt: t.String({ format: 'date-time' }),
  updatedAt: t.String({ format: 'date-time' }),
})

export const CustomerModel = new Elysia({ name: 'CustomerModel' })
  .model({
    'customer.query': customerQuery,
    'customer.params': customerParams,
    'customer.adminCreate': adminCreateCustomer,
    'customer.adminUpdate': adminUpdateCustomer,
    'customer.response': okSchema(customerResource),
    'customer.listResponse': okSchema(paginatedSchema(customerResource)),
  })
