import { randomBytes, createHash } from 'crypto'
import { and, eq, isNull, lt } from 'drizzle-orm'
import { db } from '../../database'
import { cache } from '../../database/redis'
import { customers, customerSafeFields as safeFields } from '../../database/schema/customers'
import { refreshTokens } from '../../database/schema/refresh-tokens'
import { ok, fail } from '../../utils/response'
import type { Register, Login, UpdateMe, ChangePassword } from './model'

const REFRESH_TOKEN_TTL_MS = 7 * 86400 * 1000 // 7 วัน — คู่กับ maxAge ของ refresh_token cookie ที่ controller
// token ที่เพิ่งถูก rotate ไปไม่กี่วินาที แล้วมี request คู่ขนานมาใช้ซ้ำ ถือเป็นเรื่องปกติของ frontend (หลาย request 401 พร้อมกัน)
// ไม่ใช่ token รั่ว — เกินช่วงนี้ถึงจะนับว่าโดนขโมยแล้วเตะทุก session
const REFRESH_REUSE_GRACE_MS = 10_000
const LOGIN_MAX_ATTEMPTS = 10
const LOGIN_WINDOW_SECONDS = 15 * 60
// hash หลอกไว้ verify ตอนไม่พบ email เพื่อให้เวลาตอบเท่ากับกรณีพบ email (กันเดาว่า email ไหนมีในระบบ)
const DUMMY_PASSWORD_HASH = await Bun.password.hash('dummy-password-for-timing')

// refresh token เป็น opaque random string (ไม่ใช่ JWT) เพราะต้อง query DB มาเช็คอยู่แล้วทุกครั้งที่ใช้
// (ดู AuthService.refresh) จึงไม่ได้ประโยชน์จากความ stateless ของ JWT เลย ใช้ string สุ่มล้วนๆง่ายกว่าและปลอดภัยกว่า
// (ไม่มี payload ให้ใครแกะอ่านได้แม้ไม่ verify signature)
function generateRefreshToken () {
  return randomBytes(32).toString('hex')
}

// เก็บแค่ hash ลง DB (เผื่อ DB หลุดก็เอา token ไปใช้ต่อไม่ได้) ใช้ sha256 ธรรมดา ไม่ใช่ Bun.password.hash
// เพราะ token สุ่ม 256 บิตมี entropy สูงพออยู่แล้ว ไม่ต้อง salt/slow-hash แบบรหัสผ่าน และต้อง deterministic
// เพื่อให้ query "WHERE token_hash = ?" หาแถวที่ตรงได้ตรงๆ โดยไม่ต้องไล่เทียบทุกแถวเหมือน Bun.password.verify
function hashToken (token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export abstract class AuthService {
  // signAccessToken รับมาจาก controller (jwt.sign ของ authPlugin) เพื่อให้ service ไม่ต้องรู้จัก Elysia context
  static async login (data: Login, signAccessToken: (payload: object) => Promise<string>) {
    // จำกัดจำนวนครั้งต่ออีเมลต่อหน้าต่างเวลา (Redis ล่มได้ null -> ปล่อยผ่าน ไม่บล็อกผู้ใช้จริง)
    const attempts = await cache.hit(`login:attempts:${data.email.toLowerCase()}`, LOGIN_WINDOW_SECONDS)
    if (attempts !== null && attempts > LOGIN_MAX_ATTEMPTS) return fail(429, 'Too many login attempts', 'พยายามเข้าสู่ระบบบ่อยเกินไป กรุณาลองใหม่ภายหลัง')

    const [customer] = await db.select().from(customers).where(eq(customers.email, data.email))
    if (!customer) {
      await Bun.password.verify(data.password, DUMMY_PASSWORD_HASH)
      return fail(401, 'Invalid credentials', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง')
    }

    const valid = await Bun.password.verify(data.password, customer.password)
    if (!valid) return fail(401, 'Invalid credentials', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง')

    // access token: ส่งกลับใน response body ให้ frontend เก็บเอง แล้วแนบมาทาง Authorization header
    const accessToken = await signAccessToken({ id: customer.id, role: customer.role })

    // refresh token: สร้าง session ใหม่ 1 แถวต่อการ login 1 ครั้ง — login หลายอุปกรณ์พร้อมกันได้
    // เพราะแต่ละอุปกรณ์มีแถวของตัวเอง ไม่ทับกันเหมือนตอนเก็บเป็น column เดียวใน customers
    const refreshToken = generateRefreshToken()
    await db.insert(refreshTokens).values({
      customerId: customer.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    })
    // เก็บกวาด session หมดอายุของลูกค้าคนนี้ตอน login ไม่ต้องมี cron — ตารางไม่โตไม่หยุด
    await db.delete(refreshTokens).where(and(eq(refreshTokens.customerId, customer.id), lt(refreshTokens.expiresAt, new Date())))

    // ตัด password ออกก่อนส่งกลับ client ไม่ให้หลุดไปกับ response
    const { password: _, ...profile } = customer

    // refresh token ไม่ใส่ใน response เลย (จะถูกตั้งเป็น httpOnly cookie ที่ controller แทน)
    // จึงคืนเป็น object แยกให้ controller ไปจัดการ cookie เอง ไม่ใช้ ok()/fail() ตรงๆ แบบ method อื่น
    return {
      refreshToken,
      response: ok({ profile, accessToken }, 'Login successful', 'เข้าสู่ระบบสำเร็จ'),
    }
  }

  // เรียกตอน access token หมดอายุ (15 นาที) แต่ refresh token (7 วัน) ของอุปกรณ์นี้ยังไม่หมด
  // ใช้ขอ access token ใหม่โดยไม่ต้อง login ซ้ำ — ระบุ session ด้วย hash ของ refresh token ตรงๆ ไม่ต้องรู้ customerId ล่วงหน้า
  static async refresh (token: string | undefined, signAccessToken: (payload: object) => Promise<string>) {
    // ไม่มี refresh token cookie ส่งมาเลย
    if (!token) return fail(401, 'Unauthorized', 'กรุณาเข้าสู่ระบบ')

    const [session] = await db.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, hashToken(token)))
    // ไม่เคย login เลย หรือ session ถูก logout ไปแล้ว (logout ลบแถวทิ้งจริง ไม่ใช่แค่ mark)
    if (!session) return fail(401, 'Unauthorized', 'กรุณาเข้าสู่ระบบ')

    // token ใบนี้ถูก rotate ไปแล้วก่อนหน้า แต่มีคนเอามาใช้ซ้ำ (reuse) — แปลว่า token รั่วไปอยู่ในมือคนอื่นแล้ว
    // ตอบสนองแบบเดียวกับเจ้าใหญ่: revoke ทุก session ของลูกค้าคนนี้ทันที บีบให้ login ใหม่ทุกอุปกรณ์
    if (session.revokedAt) {
      if (Date.now() - session.revokedAt.getTime() > REFRESH_REUSE_GRACE_MS) {
        await db.delete(refreshTokens).where(eq(refreshTokens.customerId, session.customerId))
      }
      return fail(401, 'Unauthorized', 'กรุณาเข้าสู่ระบบ')
    }

    if (session.expiresAt < new Date()) return fail(401, 'Unauthorized', 'กรุณาเข้าสู่ระบบ')

    const [customer] = await db.select().from(customers).where(eq(customers.id, session.customerId))
    if (!customer) return fail(401, 'Unauthorized', 'กรุณาเข้าสู่ระบบ')

    // rotation: mark ใบเดิมว่า "ใช้แล้ว" แทนการลบทิ้ง (เก็บไว้เป็นหลักฐานเผื่อมีคนเอามาใช้ซ้ำในรอบหน้า ตรวจจับได้ที่เช็คด้านบน)
    // "ยึด" ใบนี้แบบ atomic (WHERE revoked_at IS NULL) — request คู่ขนานจะได้แถวกลับมาแค่ตัวเดียว
    const [claimed] = await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.id, session.id), isNull(refreshTokens.revokedAt)))
      .returning({ id: refreshTokens.id })
    if (!claimed) return fail(401, 'Unauthorized', 'กรุณาเข้าสู่ระบบ')

    const accessToken = await signAccessToken({ id: customer.id, role: customer.role })
    const refreshToken = generateRefreshToken()
    await db.insert(refreshTokens).values({
      customerId: customer.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    })

    return {
      refreshToken,
      response: ok({ accessToken }, 'Token refreshed successfully', 'ต่ออายุ token สำเร็จ'),
    }
  }

  // logout เฉพาะอุปกรณ์/session ปัจจุบัน (ลบแค่แถวที่ตรงกับ refresh token ของ request นี้)
  // session ของอุปกรณ์อื่นที่ login ไว้ไม่กระทบ — ตรงตามจุดประสงค์ login หลายที่พร้อมกัน
  static async logout (token: string | undefined) {
    if (token) await db.delete(refreshTokens).where(eq(refreshTokens.tokenHash, hashToken(token)))

    return ok(null, 'Logged out successfully', 'ออกจากระบบสำเร็จ')
  }

  static async register (data: Register) {
    const [existing] = await db.select({ id: customers.id }).from(customers).where(eq(customers.email, data.email))
    if (existing) return fail(409, 'Email already exists', 'อีเมลนี้ถูกใช้งานแล้ว')

    const hashed = await Bun.password.hash(data.password)
    // ระบุ field ทีละตัว ห้าม spread body — normalize:false ทำให้ field เกิน (เช่น role) หลุดมาถึงตรงนี้ได้
    const [customer] = await db
      .insert(customers)
      .values({ name: data.name, email: data.email, password: hashed })
      .returning(safeFields)

    return ok(customer, 'Registered successfully', 'สมัครสมาชิกสำเร็จ', 201)
  }

  static async getMe (id: string) {
    const [customer] = await db.select(safeFields).from(customers).where(eq(customers.id, id))
    if (!customer) return fail(404, 'Customer not found', 'ไม่พบข้อมูลผู้ใช้')

    return ok(customer, 'Profile fetched successfully', 'ดึงข้อมูลโปรไฟล์สำเร็จ')
  }

  static async updateMe (id: string, data: UpdateMe) {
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
    if (!customer) return fail(404, 'Customer not found', 'ไม่พบข้อมูลผู้ใช้')

    return ok(customer, 'Profile updated successfully', 'อัปเดตโปรไฟล์สำเร็จ')
  }

  static async changePassword (id: string, data: ChangePassword) {
    const [customer] = await db.select().from(customers).where(eq(customers.id, id))
    if (!customer) return fail(404, 'Customer not found', 'ไม่พบข้อมูลผู้ใช้')

    const valid = await Bun.password.verify(data.currentPassword, customer.password)
    if (!valid) return fail(401, 'Invalid current password', 'รหัสผ่านปัจจุบันไม่ถูกต้อง')

    const hashed = await Bun.password.hash(data.newPassword)
    await db.update(customers).set({ password: hashed }).where(eq(customers.id, id))

    return ok(null, 'Password changed successfully', 'เปลี่ยนรหัสผ่านสำเร็จ')
  }
}
