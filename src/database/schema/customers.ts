import { pgTable, uuid, text, varchar, timestamp, pgEnum } from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'
import { orders } from './orders'
import { refreshTokens } from './refresh-tokens'

export const customerRoleEnum = pgEnum('customer_role', ['customer', 'admin'])

export const customers = pgTable('customers', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  email: varchar({ length: 255 }).notNull().unique(),
  password: text().notNull(),
  phoneNumber: varchar({ length: 10 }),
  avatar: varchar(),
  role: customerRoleEnum().notNull().default('customer'),
  createdAt: timestamp().defaultNow().notNull(),
  updatedAt: timestamp().defaultNow().$onUpdateFn(() => new Date()).notNull(),
})

// ลูกค้า 1 คน (one) สามารถสั่งซื้อหนังสือ (to) ได้หลายออเดอร์ (many)
// และ login พร้อมกันได้หลายอุปกรณ์ (to) จึงมี refresh token ได้หลายตัว (many)
export const customersRelations = relations(customers, ({ many }) => ({
  orders: many(orders),
  refreshTokens: many(refreshTokens),
}))

// single source of truth สำหรับ select/returning ที่ต้องตัด password ออก —
// ใช้ตัวนี้ทุกที่ที่ query ตาราง customers แทนการ list คอลัมน์ซ้ำในแต่ละ service
export const customerSafeFields = {
  id: customers.id,
  name: customers.name,
  email: customers.email,
  phoneNumber: customers.phoneNumber,
  avatar: customers.avatar,
  role: customers.role,
  createdAt: customers.createdAt,
  updatedAt: customers.updatedAt,
}
