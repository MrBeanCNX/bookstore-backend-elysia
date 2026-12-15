import { uuid, integer, numeric, pgTable, varchar, text, timestamp } from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'
import { authors } from './authors'

export const books = pgTable('books', {
  id: uuid().primaryKey().defaultRandom(),
  title: varchar().notNull(),
  price: numeric({ precision: 10, scale: 2 }).notNull(),
  stock: integer().notNull().default(0),
  image: varchar(),
  detail: text(),
  authorId: uuid().notNull().references(() => authors.id),
  createdAt: timestamp().defaultNow().notNull(),
  updatedAt: timestamp().defaultNow().$onUpdateFn(() => new Date()).notNull(),
})

// หนังสือ 1 เล่ม (one) ถูกแต่งได้ (to) จากผู้แต่งเพียงคนเดียว (one)
export const booksRelations = relations(books, ({ one }) => ({
  author: one(authors, {
    fields: [books.authorId],
    references: [authors.id]
  })
}))
