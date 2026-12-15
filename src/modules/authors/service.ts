import { count, eq, ilike, or, and, ne, asc, desc } from 'drizzle-orm'
import { db } from '../../database'
import { authors } from '../../database/schema/authors'
import { fail, ok, paginate } from '../../utils/response'
import type { AuthorQuery, CreateAuthor, UpdateAuthor } from './model'

export abstract class AuthorService {
  static async findAll ({ page = 1, limit = 10, search, orderBy = 'name', order = 'asc' }: AuthorQuery) {
    const offset = (page - 1) * limit

    const where = search
      ? or(ilike(authors.name, `%${search}%`), ilike(authors.email, `%${search}%`))
      : undefined
    const orderFn = order === 'desc' ? desc : asc
    const orderColMap = {
      name: authors.name,
      email: authors.email,
      createdAt: authors.createdAt,
      updatedAt: authors.updatedAt,
    }
    const orderCol = orderColMap[orderBy]

    const [items, [{ total }]] = await Promise.all([
      db.select().from(authors).where(where).orderBy(orderFn(orderCol)).limit(limit).offset(offset),
      db.select({ total: count() }).from(authors).where(where)
    ])

    return ok(
      paginate(items, total, page, limit),
      'Authors fetched successfully',
      'ดึงข้อมูลผู้เขียนสำเร็จ',
    )
  }

  static async findById (id: string) {
    const [author] = await db.select().from(authors).where(eq(authors.id, id))
    if (!author) return fail(404, 'Author not found', 'ไม่พบผู้เขียน')

    return ok(author, 'Author fetched successfully', 'ดึงข้อมูลผู้เขียนสำเร็จ')
  }

  static async create (data: CreateAuthor) {
    const [existing] = await db.select({ id: authors.id }).from(authors).where(eq(authors.email, data.email))
    if (existing) return fail(409, 'Email already exists', 'อีเมลนี้ถูกใช้งานแล้ว')

    const [author] = await db
      .insert(authors)
      .values(data)
      .returning()

    return ok(author, 'Author created successfully', 'สร้างผู้เขียนสำเร็จ', 201)
  }

  static async update (id: string, data: UpdateAuthor) {
    if (data.email) {
      const [existing] = await db.select({ id: authors.id }).from(authors).where(and(eq(authors.email, data.email), ne(authors.id, id)))
      if (existing) return fail(409, 'Email already exists', 'อีเมลนี้ถูกใช้งานแล้ว')
    }

    const [author] = await db
      .update(authors)
      .set(data)
      .where(eq(authors.id, id))
      .returning()
    if (!author) return fail(404, 'Author not found', 'ไม่พบผู้เขียน')

    return ok(author, 'Author updated successfully', 'อัปเดตผู้เขียนสำเร็จ')
  }

  static async delete (id: string) {
    const [author] = await db.delete(authors).where(eq(authors.id, id)).returning()
    if (!author) return fail(404, 'Author not found', 'ไม่พบผู้เขียน')

    return ok(author, 'Author deleted successfully', 'ลบผู้เขียนสำเร็จ')
  }
}
