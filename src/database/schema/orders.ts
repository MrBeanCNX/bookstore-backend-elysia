import { pgTable, uuid, timestamp, pgEnum } from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'
import { customers } from './customers'
import { orderItems } from './order-items'

export const orderStatusEnum = pgEnum('order_status', ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'])

export const orders = pgTable('orders', {
  id: uuid().primaryKey().defaultRandom(),
  customerId: uuid().notNull().references(() => customers.id),
  status: orderStatusEnum().notNull().default('pending'),
  createdAt: timestamp().defaultNow().notNull(),
  updatedAt: timestamp().defaultNow().$onUpdateFn(() => new Date()).notNull(),
})

// 1 ออเดอร์ (one) สามารถมีสินค้า (to) หลายรายการ (Many)
export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  items: many(orderItems)
}))
