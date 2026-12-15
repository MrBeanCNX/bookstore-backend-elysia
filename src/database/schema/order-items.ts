import { pgTable, uuid, integer, numeric } from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'
import { orders } from './orders'
import { books } from './books'

export const orderItems = pgTable('order_items', {
  id: uuid().primaryKey().defaultRandom(),
  bookId: uuid().notNull().references(() => books.id),
  orderId: uuid().notNull().references(() => orders.id),
  quantity: integer().notNull(),
  priceAtPurchase: numeric({ precision: 10, scale: 2 }).notNull(),
})

// 1 รายการสินค้าในตะกร้า (order_items) (one) อยู่บน "ใบเสร็จแม่" (orders) (to) ได้แค่ใบเดียวเท่านั้น (One)
// 1 รายการสินค้าในตะกร้า (order_items) (one) ระบุตัว "หนังสือ" (books) (to) ได้แค่เรื่องเดียว (One) (ถ้าซ้ำจะเพิ่มจำนวนแทน)
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id]
  }),
  book: one(books, {
    fields: [orderItems.bookId],
    references: [books.id]
  })
}))
