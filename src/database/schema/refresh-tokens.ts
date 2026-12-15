import { pgTable, uuid, text, timestamp } from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'
import { customers } from './customers'

export const refreshTokens = pgTable('refresh_tokens', {
  id: uuid().primaryKey().defaultRandom(),
  customerId: uuid().notNull().references(() => customers.id),
  tokenHash: text().notNull().unique(),
  expiresAt: timestamp().notNull(),
  // null = ยังไม่ถูกใช้ (active) — ตั้งตอน rotate แทนการลบทิ้ง เพื่อให้ตรวจจับ reuse ได้ถ้ามีคนเอา token ใบนี้มาใช้อีกหลังจากนี้
  revokedAt: timestamp(),
  createdAt: timestamp().defaultNow().notNull(),
})

// ลูกค้า 1 คน (one) มี refresh token (to) ได้หลายตัว (many) — 1 ตัวต่ออุปกรณ์/session ที่ login ไว้
export const refreshTokensRelations = relations(refreshTokens, ({ one }) => ({
  customer: one(customers, {
    fields: [refreshTokens.customerId],
    references: [customers.id],
  })
}))
