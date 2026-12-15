import { Elysia, t } from 'elysia'
import { okSchema, paginatedSchema } from '../../utils/response.schema'

// enum สถานะ order ใช้ร่วมกันทั้ง orderQuery (filter) และ updateOrderStatus (เปลี่ยนสถานะ) เลยประกาศไว้บนสุด
const orderStatus = t.Union([
  t.Literal('pending'),
  t.Literal('confirmed'),
  t.Literal('shipped'),
  t.Literal('delivered'),
  t.Literal('cancelled'),
])

const orderQuery = t.Object({
  page: t.Optional(t.Integer({ minimum: 1, default: 1 })),
  limit: t.Optional(t.Integer({ minimum: 1, maximum: 100, default: 10 })),
  status: t.Optional(orderStatus),
  customerId: t.Optional(t.String({ format: 'uuid' })),
  orderBy: t.Optional(t.Union([t.Literal('createdAt'), t.Literal('updatedAt'), t.Literal('status')])),
  order: t.Optional(t.Union([t.Literal('asc'), t.Literal('desc')])),
})

const orderParams = t.Object({
  id: t.String({ format: 'uuid' }),
})

const orderItemInput = t.Object({
  bookId: t.String({ format: 'uuid' }),
  quantity: t.Integer({ minimum: 1 }),
})

const createOrder = t.Object({
  // maxItems เป็นแค่ safety net กัน request ผิดปกติ/พลาด ไม่ใช่ข้อจำกัดทางธุรกิจ — ออกแบบให้รองรับ
  // ออเดอร์จำนวนมาก (เช่นร้านหนังสือสั่งซื้อต่อ) ได้จริงผ่าน batched stock update ใน OrderService.create
  items: t.Array(orderItemInput, { minItems: 1, maxItems: 1000 }),
})

const updateOrderStatus = t.Object({
  status: orderStatus,
})

export type OrderQuery = typeof orderQuery.static
export type CreateOrder = typeof createOrder.static
export type UpdateOrderStatus = typeof updateOrderStatus.static

// Bare order row — what findAll (list) and updateStatus/cancelOwn (status changes) return.
const orderResource = t.Object({
  id: t.String({ format: 'uuid' }),
  customerId: t.String({ format: 'uuid' }),
  status: orderStatus,
  createdAt: t.String({ format: 'date-time' }),
  updatedAt: t.String({ format: 'date-time' }),
})

const orderItemResource = t.Object({
  id: t.String({ format: 'uuid' }),
  bookId: t.String({ format: 'uuid' }),
  orderId: t.String({ format: 'uuid' }),
  quantity: t.Number(),
  priceAtPurchase: t.String(),
})

// findById and create() both return `{ ...order, items }` (see OrderService) — a distinct, larger
// shape from orderResource, not the same one reused.
const orderWithItemsResource = t.Object({
  id: t.String({ format: 'uuid' }),
  customerId: t.String({ format: 'uuid' }),
  status: orderStatus,
  createdAt: t.String({ format: 'date-time' }),
  updatedAt: t.String({ format: 'date-time' }),
  items: t.Array(orderItemResource),
})

export const OrderModel = new Elysia({ name: 'OrderModel' })
  .model({
    'order.query': orderQuery,
    'order.params': orderParams,
    'order.create': createOrder,
    'order.updateStatus': updateOrderStatus,
    'order.response': okSchema(orderResource),
    'order.listResponse': okSchema(paginatedSchema(orderResource)),
    'order.withItemsResponse': okSchema(orderWithItemsResource),
  })
