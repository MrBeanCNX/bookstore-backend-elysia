import { count, eq, ilike, or, asc, desc } from 'drizzle-orm'
import { db } from '../../database'
import { customers, customerSafeFields as safeFields } from '../../database/schema/customers'
import { ok, fail, paginate } from '../../utils/response'
import type { CustomerQuery, AdminCreateCustomer, AdminUpdateCustomer } from './model'

export abstract class CustomerService {
  static async findAll ({ page = 1, limit = 10, search, orderBy = 'createdAt', order = 'desc' }: CustomerQuery) {
    const offset = (page - 1) * limit

    const where = search
      ? or(ilike(customers.name, `%${search}%`), ilike(customers.email, `%${search}%`))
      : undefined
    const orderFn = order === 'desc' ? desc : asc
    const orderColMap = {
      name: customers.name,
      email: customers.email,
      createdAt: customers.createdAt,
      updatedAt: customers.updatedAt,
    }
    const orderCol = orderColMap[orderBy]

    const [items, [{ total }]] = await Promise.all([
      db.select(safeFields).from(customers).where(where).orderBy(orderFn(orderCol)).limit(limit).offset(offset),
      db.select({ total: count() }).from(customers).where(where)
    ])

    return ok(
      paginate(items, total, page, limit),
      'Customers fetched successfully',
      'ดึงข้อมูลลูกค้าสำเร็จ',
    )
  }

  static async findById (id: string) {
    const [customer] = await db.select(safeFields).from(customers).where(eq(customers.id, id))
    if (!customer) return fail(404, 'Customer not found', 'ไม่พบข้อมูลลูกค้า')

    return ok(customer, 'Customer fetched successfully', 'ดึงข้อมูลลูกค้าสำเร็จ')
  }

  static async create (data: AdminCreateCustomer) {
    const [existing] = await db.select({ id: customers.id }).from(customers).where(eq(customers.email, data.email))
    if (existing) return fail(409, 'Email already exists', 'อีเมลนี้ถูกใช้งานแล้ว')

    const hashed = await Bun.password.hash(data.password)
    const [customer] = await db
      .insert(customers)
      .values({
        name: data.name,
        email: data.email,
        password: hashed,
        phoneNumber: data.phoneNumber,
        avatar: data.avatar,
        role: data.role,
      })
      .returning(safeFields)

    return ok(customer, 'Customer created successfully', 'สร้างข้อมูลลูกค้าสำเร็จ', 201)
  }

  static async update (id: string, data: AdminUpdateCustomer) {
    const { name, phoneNumber, avatar } = data

    const payload: { name?: string, phoneNumber?: string, avatar?: string } = {
      ...(name !== undefined ? { name } : {}),
      ...(phoneNumber !== undefined ? { phoneNumber } : {}),
      ...(avatar !== undefined ? { avatar } : {}),
    }

    const [customer] = await db
      .update(customers)
      .set(payload)
      .where(eq(customers.id, id))
      .returning(safeFields)
    if (!customer) return fail(404, 'Customer not found', 'ไม่พบข้อมูลลูกค้า')

    return ok(customer, 'Customer updated successfully', 'อัปเดตข้อมูลลูกค้าสำเร็จ')
  }

  static async delete (id: string) {
    const [customer] = await db.delete(customers).where(eq(customers.id, id)).returning(safeFields)
    if (!customer) return fail(404, 'Customer not found', 'ไม่พบข้อมูลลูกค้า')

    return ok(customer, 'Customer deleted successfully', 'ลบข้อมูลลูกค้าสำเร็จ')
  }
}
