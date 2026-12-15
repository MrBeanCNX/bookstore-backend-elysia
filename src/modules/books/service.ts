import { count, eq, ilike, asc, desc } from 'drizzle-orm'
import { db } from '../../database'
import { cache } from '../../database/redis'
import { books } from '../../database/schema/books'
import { fail, ok, paginate } from '../../utils/response'
import type { BookQuery, CreateBook, UpdateBook } from './model'

const CACHE_TTL_SECONDS = 60
// นับ version แทนการ DEL key ทีละตัว เพราะ key ของ findAll มีได้หลายชุดตามค่า query (page/search/order)
// bump version เดียวก็ทำให้ cache เก่าทุกชุด "หลุด" พร้อมกันโดยไม่ต้องไล่ลบ
const CACHE_LIST_VERSION_KEY = 'books:list:version'

export abstract class BookService {
  // ทุกจุดที่เปลี่ยนข้อมูลที่โชว์ใน list (รวม stock จาก orders) ต้องเรียกตัวนี้
  static invalidateListCache () {
    return cache.incr(CACHE_LIST_VERSION_KEY)
  }

  static async findAll ({ page = 1, limit = 10, search, orderBy = 'createdAt', order = 'desc' }: BookQuery) {
    const offset = (page - 1) * limit
    const version = await cache.get(CACHE_LIST_VERSION_KEY) ?? '0'
    const cacheKey = `books:list:v${version}:${page}:${limit}:${search ?? ''}:${orderBy}:${order}`
    const cached = await cache.get(cacheKey)
    if (cached) return JSON.parse(cached)

    const where = search ? ilike(books.title, `%${search}%`) : undefined
    const orderFn = order === 'desc' ? desc : asc
    const orderColMap = {
      title: books.title,
      price: books.price,
      createdAt: books.createdAt,
      updatedAt: books.updatedAt,
    }
    const orderCol = orderColMap[orderBy]

    const [items, [{ total }]] = await Promise.all([
      db.select().from(books).where(where).orderBy(orderFn(orderCol)).limit(limit).offset(offset),
      db.select({ total: count() }).from(books).where(where)
    ])

    const totalPages = Math.ceil(total / limit)
    const result = ok(
      {
        items,
        pagination: {
          page,
          limit,
          totalItems: total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      },
      'Books fetched successfully',
      'ดึงข้อมูลหนังสือสำเร็จ',
    )

    await cache.set(cacheKey, JSON.stringify(result), CACHE_TTL_SECONDS)

    return result
  }

  static async findById (id: string) {
    const [book] = await db.select().from(books).where(eq(books.id, id))
    if (!book) return fail(404, 'Book not found', 'ไม่พบหนังสือ')

    return ok(book, 'Book fetched successfully', 'ดึงข้อมูลหนังสือสำเร็จ')
  }

  static async create (data: CreateBook) {
    const [book] = await db
      .insert(books)
      .values({
        title: data.title,
        price: String(data.price),
        stock: data.stock,
        image: data.image,
        detail: data.detail,
        authorId: data.authorId,
      })
      .returning()

    await BookService.invalidateListCache()

    return ok(book, 'Book created successfully', 'สร้างหนังสือสำเร็จ', 201)
  }

  static async update (id: string, data: UpdateBook) {
    const { title, price, stock, image, detail, authorId } = data

    const payload: {
      title?: string
      price?: string
      stock?: number
      image?: string
      detail?: string
      authorId?: string
    } = {
      ...(title !== undefined ? { title } : {}),
      ...(price !== undefined ? { price: String(price) } : {}),
      ...(stock !== undefined ? { stock } : {}),
      ...(image !== undefined ? { image } : {}),
      ...(detail !== undefined ? { detail } : {}),
      ...(authorId !== undefined ? { authorId } : {}),
    }

    const [book] = await db
      .update(books)
      .set(payload)
      .where(eq(books.id, id))
      .returning()
    if (!book) return fail(404, 'Book not found', 'ไม่พบหนังสือ')

    await BookService.invalidateListCache()

    return ok(book, 'Book updated successfully', 'อัปเดตหนังสือสำเร็จ')
  }

  static async delete (id: string) {
    const [book] = await db.delete(books).where(eq(books.id, id)).returning()
    if (!book) return fail(404, 'Book not found', 'ไม่พบหนังสือ')

    await BookService.invalidateListCache()

    return ok(book, 'Book deleted successfully', 'ลบหนังสือสำเร็จ')
  }
}
