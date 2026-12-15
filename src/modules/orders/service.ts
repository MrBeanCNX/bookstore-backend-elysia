import { count, eq, ne, and, inArray, asc, desc, sql } from 'drizzle-orm'
import { db } from '../../database'
import { orders } from '../../database/schema/orders'
import { orderItems } from '../../database/schema/order-items'
import { books } from '../../database/schema/books'
import { BookService } from '../books/service'
import { ok, fail, paginate } from '../../utils/response'
import type { OrderQuery, CreateOrder, UpdateOrderStatus } from './model'

// คลาส error แยกไว้เพื่อแยกแยะ error ทางธุรกิจ (business-level failure แบบสต๊อกไม่พอ/ไม่มีหนังสือนี้)
// ออกจาก error อื่นที่ไม่ได้คาดไว้ (unexpected error) ที่อาจหลุดออกมาจาก transaction ด้านล่าง
class OutOfStockError extends Error {}
class CannotCancelError extends Error {}

export abstract class OrderService {
  // query's own `customerId` (admin filtering by a specific customer) is aliased to
  // `filterCustomerId` — the un-aliased name would collide with this method's own `customerId`
  // param (the authenticated caller).
  static async findAll (customerId: string, role: 'customer' | 'admin', { page = 1, limit = 10, status, customerId: filterCustomerId, orderBy = 'createdAt', order = 'desc' }: OrderQuery) {
    const offset = (page - 1) * limit

    // จำกัดสิทธิ์การมองเห็นข้อมูลตามบทบาท (role-based scoping): customer ถูกล็อกให้เห็นแค่ order ของตัวเองเสมอ
    // ส่วน admin เห็นทุก order (จะกรองเจาะจงลูกค้ารายใดรายหนึ่งผ่าน filterCustomerId ก็ได้)
    const scopeFilter = role === 'admin'
      ? (filterCustomerId ? eq(orders.customerId, filterCustomerId) : undefined)
      : eq(orders.customerId, customerId)
    const statusFilter = status ? eq(orders.status, status) : undefined
    const where = and(scopeFilter, statusFilter)
    const orderFn = order === 'desc' ? desc : asc
    const orderColMap = {
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
      status: orders.status,
    }
    const orderCol = orderColMap[orderBy]

    const [items, [{ total }]] = await Promise.all([
      db.select().from(orders).where(where).orderBy(orderFn(orderCol)).limit(limit).offset(offset),
      db.select({ total: count() }).from(orders).where(where)
    ])

    return ok(
      paginate(items, total, page, limit),
      'Orders fetched successfully',
      'ดึงข้อมูลคำสั่งซื้อสำเร็จ',
    )
  }

  static async findById (customerId: string, role: 'customer' | 'admin', id: string) {
    const [order] = await db.select().from(orders).where(eq(orders.id, id))
    if (!order) return fail(404, 'Order not found', 'ไม่พบคำสั่งซื้อ')
    // ไม่ใช่เจ้าของและไม่ใช่ admin -> ตอบ 404 แทน 403 (ตอบเหมือนไม่พบ ไม่ใช่บอกว่าไม่มีสิทธิ์)
    // เพื่อไม่ให้ผู้เรียกรู้ได้ว่า order id นี้มีอยู่จริงสำหรับคนอื่น
    if (role !== 'admin' && order.customerId !== customerId) return fail(404, 'Order not found', 'ไม่พบคำสั่งซื้อ')

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id))

    return ok({ ...order, items }, 'Order fetched successfully', 'ดึงข้อมูลคำสั่งซื้อสำเร็จ')
  }

  static async create (customerId: string, data: CreateOrder) {
    try {
      // รวม quantity ของเล่มเดียวกันที่อาจถูกส่งมาเป็นหลาย item แยกกันไว้ก่อน เพื่อให้ตัด stock ต่อเล่มแค่ครั้งเดียว
      const quantityByBookId = new Map<string, number>()
      for (const item of data.items) {
        quantityByBookId.set(item.bookId, (quantityByBookId.get(item.bookId) ?? 0) + item.quantity)
      }
      const bookIds = [...quantityByBookId.keys()]

      // db.transaction รวมทุกคำสั่งใน callback ให้เป็นหน่วยเดียว (all-or-nothing) — ถ้าทำสำเร็จหมดก็ commit
      // (บันทึกจริง) ทั้งหมด แต่ถ้ามี throw เกิดขึ้นที่ไหนก็ตาม Drizzle จะ rollback (ย้อนกลับ) ทุกการเขียนที่ทำไปแล้วในนี้ทันที
      const { order, items } = await db.transaction(async (tx) => {
        // ตัด stock ของหนังสือ "ทุกเล่มในออเดอร์" ด้วย UPDATE คำสั่งเดียว ไม่ loop ทีละเล่มแบบเดิม — สำคัญมาก
        // ตอนสั่งซื้อจำนวนมาก (เช่นร้านหนังสือสั่งซื้อต่อหลายร้อยรายการ) เพราะลด round-trip ไปฐานข้อมูล
        // จาก N ครั้ง (1 ครั้งต่อเล่ม) ให้เหลือแค่ 1 ครั้งเสมอ ไม่ว่าจะสั่งกี่เล่มก็ตาม
        // CASE WHEN ทำหน้าที่ "ลด stock ตามจำนวนที่ตรงกับ id เล่มนั้นๆ" รวมทุกเล่มไว้ในคำสั่งเดียว
        const stockCases = sql.join(
          bookIds.map(bookId => sql`WHEN ${books.id} = ${bookId} THEN ${books.stock} - ${quantityByBookId.get(bookId)}`),
          sql` `
        )
        // เงื่อนไขของแต่ละเล่ม: ต้องเป็น id เล่มนั้น "และ" stock ต้อง >= จำนวนที่สั่งของเล่มนั้นโดยเฉพาะ
        // (เช็คในฐานข้อมูลจริง ณ ขณะเขียน กัน race condition เหมือนเดิม) แล้วรวมเงื่อนไขของทุกเล่มด้วย OR
        const stockGuards = sql.join(
          bookIds.map(bookId => sql`(${books.id} = ${bookId} AND ${books.stock} >= ${quantityByBookId.get(bookId)})`),
          sql` OR `
        )

        const updatedBooks = await tx
          .update(books)
          .set({ stock: sql`CASE ${stockCases} ELSE ${books.stock} END` })
          .where(and(inArray(books.id, bookIds), sql`(${stockGuards})`))
          .returning()

        // จำนวนแถวที่อัปเดตได้ต้องเท่ากับจำนวนเล่มที่สั่งทั้งหมด ถ้าน้อยกว่านั้นแปลว่ามีเล่มที่ไม่พบ หรือ stock ไม่พอสำหรับเล่มนั้น
        if (updatedBooks.length !== bookIds.length) throw new OutOfStockError()
        const bookById = new Map(updatedBooks.map(book => [book.id, book]))

        const [order] = await tx.insert(orders).values({ customerId }).returning()
        const items = await tx
          .insert(orderItems)
          .values(data.items.map(item => ({
            orderId: order.id,
            bookId: item.bookId,
            quantity: item.quantity,
            priceAtPurchase: bookById.get(item.bookId)!.price,
          })))
          .returning()

        return { order, items }
      })

      // stock เปลี่ยนแล้ว — list ของหนังสือที่ cache ไว้ (มี stock) ต้องหลุด
      await BookService.invalidateListCache()

      return ok({ ...order, items }, 'Order created successfully', 'สั่งซื้อสำเร็จ', 201)
    } catch (err) {
      // ดัก error ตรงนี้เองแทนปล่อยให้ errorPlugin จับ เพราะเป็น error ทางธุรกิจที่คาดไว้แล้ว
      // (expected business error) ต้องการ message/status เจาะจงผ่าน fail() ไม่ใช่ error 500 ทั่วไป
      if (err instanceof OutOfStockError) return fail(400, 'One or more books are out of stock', 'หนังสือบางรายการมีสต๊อกไม่พอ')
      throw err
    }
  }

  static async updateStatus (id: string, data: UpdateOrderStatus) {
    const [existing] = await db.select().from(orders).where(eq(orders.id, id))
    if (!existing) return fail(404, 'Order not found', 'ไม่พบคำสั่งซื้อ')

    // แยกเส้นทางการเปลี่ยนเป็น "cancelled" ออกมาต่างหาก เพราะต้องคืน stock ด้วย — ใช้ฟังก์ชันร่วมกับ
    // cancelOwn() ผ่าน cancelAndRestoreStock() กันยกเลิกซ้ำ (guard against cancelling twice)
    // ไม่งั้น stock จะถูกคืนสองรอบจาก order เดียวกัน
    // order ที่ยกเลิกแล้วเปลี่ยนสถานะอื่นไม่ได้เด็ดขาด: stock ถูกคืนไปแล้ว การชุบชีวิตจะทำให้ stock ไม่ตรงกับของที่จองไว้
    if (existing.status === 'cancelled') return fail(400, 'Order is already cancelled', 'คำสั่งซื้อนี้ถูกยกเลิกไปแล้ว')
    if (data.status === 'cancelled') return OrderService.cancelAndRestoreStock(id, false)

    // เงื่อนไข ne(cancelled) ใน WHERE กันกรณีมีคนยกเลิกแทรกระหว่างเช็คกับเขียน
    const [order] = await db.update(orders).set({ status: data.status }).where(and(eq(orders.id, id), ne(orders.status, 'cancelled'))).returning()
    if (!order) return fail(400, 'Order is already cancelled', 'คำสั่งซื้อนี้ถูกยกเลิกไปแล้ว')

    return ok(order, 'Order status updated successfully', 'อัปเดตสถานะคำสั่งซื้อสำเร็จ')
  }

  static async cancelOwn (customerId: string, id: string) {
    const [order] = await db.select().from(orders).where(eq(orders.id, id))
    if (!order || order.customerId !== customerId) return fail(404, 'Order not found', 'ไม่พบคำสั่งซื้อ')
    // ยกเลิกเองได้แค่ตอนยังเป็น "pending" (self-cancel) — ถ้าเลย confirmed ขึ้นไปแล้วถือว่าร้าน
    // เริ่มดำเนินการแล้ว ต้องให้ admin เป็นคนจัดการยกเลิกแทน
    if (order.status !== 'pending') return fail(400, 'Only pending orders can be cancelled', 'ยกเลิกได้เฉพาะคำสั่งซื้อที่ยังไม่ดำเนินการ')

    return OrderService.cancelAndRestoreStock(id, true)
  }

  // ใช้ร่วมกันทั้ง admin cancel (updateStatus) และ customer self-cancel (cancelOwn)
  // db.transaction ตรงนี้ทำให้การคืน stock กับการเปลี่ยน status เป็นหน่วยเดียวกัน (atomic unit
  // คือสำเร็จพร้อมกันทั้งคู่หรือไม่สำเร็จเลยทั้งคู่) กันกรณี crash กลางทางแล้ว stock คืนไปแล้ว
  // แต่ order ยังไม่ถูกเปลี่ยนเป็น cancelled (หรือกลับกัน)
  // "ยึด" order ด้วย UPDATE ที่มีเงื่อนไขสถานะเป็นอย่างแรกใน transaction (ownOnly = ลูกค้ายกเลิกเองได้เฉพาะ pending)
  // คำขอที่มาพร้อมกันจะได้แถวกลับมาแค่คำขอเดียว ที่เหลือ rollback — stock จึงถูกคืนไม่เกินหนึ่งครั้ง
  private static async cancelAndRestoreStock (id: string, ownOnly: boolean) {
    try {
      return await OrderService.runCancel(id, ownOnly)
    } catch (err) {
      if (err instanceof CannotCancelError) return fail(400, 'Order can no longer be cancelled', 'คำสั่งซื้อนี้ไม่สามารถยกเลิกได้แล้ว')
      throw err
    }
  }

  private static async runCancel (id: string, ownOnly: boolean) {
    const order = await db.transaction(async (tx) => {
      const [claimed] = await tx
        .update(orders)
        .set({ status: 'cancelled' })
        .where(and(eq(orders.id, id), ownOnly ? eq(orders.status, 'pending') : ne(orders.status, 'cancelled')))
        .returning()
      if (!claimed) throw new CannotCancelError()

      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id))

      // รวม quantity ต่อเล่มก่อนคืน stock ด้วยเหตุผลเดียวกับตอนสร้าง order (ดู create()):
      // ลดจาก N round-trip (1 ครั้งต่อเล่ม) ให้เหลือ UPDATE คำสั่งเดียว ไม่ว่า order นี้จะมีกี่รายการก็ตาม
      const quantityByBookId = new Map<string, number>()
      for (const item of items) {
        quantityByBookId.set(item.bookId, (quantityByBookId.get(item.bookId) ?? 0) + item.quantity)
      }
      const bookIds = [...quantityByBookId.keys()]

      if (bookIds.length > 0) {
        const stockCases = sql.join(
          bookIds.map(bookId => sql`WHEN ${books.id} = ${bookId} THEN ${books.stock} + ${quantityByBookId.get(bookId)}`),
          sql` `
        )
        await tx
          .update(books)
          .set({ stock: sql`CASE ${stockCases} ELSE ${books.stock} END` })
          .where(inArray(books.id, bookIds))
      }

      return claimed
    })

    await BookService.invalidateListCache()

    return ok(order, 'Order cancelled successfully', 'ยกเลิกคำสั่งซื้อสำเร็จ')
  }
}
