import { Elysia, t } from 'elysia'
import { okSchema, paginatedSchema } from '../../utils/response.schema'

const bookQuery = t.Object({
  page: t.Optional(t.Integer({ minimum: 1, default: 1 })),
  limit: t.Optional(t.Integer({ minimum: 1, maximum: 100, default: 10 })),
  search: t.Optional(t.String({ minLength: 1 })),
  orderBy: t.Optional(t.Union([t.Literal('title'), t.Literal('price'), t.Literal('createdAt'), t.Literal('updatedAt')])),
  order: t.Optional(t.Union([t.Literal('asc'), t.Literal('desc')])),
})

const bookParams = t.Object({
  id: t.String({ format: 'uuid' }),
})

const createBook = t.Object({
  title: t.String({ minLength: 1 }),
  price: t.Number({ minimum: 0 }),
  stock: t.Optional(t.Integer({ minimum: 0, default: 0 })),
  image: t.Optional(t.String()),
  detail: t.Optional(t.String()),
  authorId: t.String({ format: 'uuid' }),
})

const updateBook = t.Partial(
  t.Object({
    title: t.String({ minLength: 1 }),
    price: t.Number({ minimum: 0 }),
    stock: t.Integer({ minimum: 0 }),
    image: t.String(),
    detail: t.String(),
    authorId: t.String({ format: 'uuid' }),
  })
)

export type BookQuery = typeof bookQuery.static
export type CreateBook = typeof createBook.static
export type UpdateBook = typeof updateBook.static

// Wire shape of a book as it actually leaves ok() — price/timestamps are Drizzle's raw return
// types (numeric -> string, timestamp -> Date), not the frontend's BookModel.
const bookResource = t.Object({
  id: t.String({ format: 'uuid' }),
  title: t.String(),
  price: t.String(),
  stock: t.Number(),
  image: t.Nullable(t.String()),
  detail: t.Nullable(t.String()),
  authorId: t.String({ format: 'uuid' }),
  createdAt: t.String({ format: 'date-time' }),
  updatedAt: t.String({ format: 'date-time' }),
})

export const BookModel = new Elysia({ name: 'BookModel' })
  .model({
    'book.query': bookQuery,
    'book.params': bookParams,
    'book.create': createBook,
    'book.update': updateBook,
    'book.response': okSchema(bookResource),
    'book.listResponse': okSchema(paginatedSchema(bookResource)),
  })
