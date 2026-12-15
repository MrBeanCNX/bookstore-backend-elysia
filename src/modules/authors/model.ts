import { Elysia, t } from 'elysia'
import { okSchema, paginatedSchema } from '../../utils/response.schema'

const authorQuery = t.Object({
  page: t.Optional(t.Integer({ minimum: 1, default: 1 })),
  limit: t.Optional(t.Integer({ minimum: 1, maximum: 100, default: 10 })),
  search: t.Optional(t.String({ minLength: 1 })),
  orderBy: t.Optional(t.Union([t.Literal('name'), t.Literal('email'), t.Literal('createdAt'), t.Literal('updatedAt')])),
  order: t.Optional(t.Union([t.Literal('asc'), t.Literal('desc')])),
})

const authorParams = t.Object({
  id: t.String({ format: 'uuid' }),
})

const createAuthor = t.Object({
  name: t.String({ minLength: 1 }),
  email: t.String({ format: 'email' }),
})

const updateAuthor = t.Partial(
  t.Object({
    name: t.String({ minLength: 1 }),
    email: t.String({ format: 'email' }),
  })
)

export type AuthorQuery = typeof authorQuery.static
export type CreateAuthor = typeof createAuthor.static
export type UpdateAuthor = typeof updateAuthor.static

const authorResource = t.Object({
  id: t.String({ format: 'uuid' }),
  name: t.String(),
  email: t.String({ format: 'email' }),
  createdAt: t.String({ format: 'date-time' }),
  updatedAt: t.String({ format: 'date-time' }),
})

export const AuthorModel = new Elysia({ name: 'AuthorModel' })
  .model({
    'author.query': authorQuery,
    'author.params': authorParams,
    'author.create': createAuthor,
    'author.update': updateAuthor,
    'author.response': okSchema(authorResource),
    'author.listResponse': okSchema(paginatedSchema(authorResource)),
  })
