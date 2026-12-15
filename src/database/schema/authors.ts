import { uuid, pgTable, varchar, timestamp } from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'
import { books } from './books'

export const authors = pgTable('authors', {
  id: uuid().primaryKey().defaultRandom(),
  name: varchar().notNull(),
  email: varchar().notNull().unique(),
  createdAt: timestamp().defaultNow().notNull(),
  updatedAt: timestamp().defaultNow().$onUpdateFn(() => new Date()).notNull(),
})

// 1 ผู้แต่ง (one) สามารถแต่งหนังสือ (to) ได้หลายเล่ม (Many)
export const authorsRelations = relations(authors, ({ many }) => ({
  books: many(books),
}))
