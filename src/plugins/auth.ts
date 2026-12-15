import { Elysia } from 'elysia'
import { jwt } from '@elysiajs/jwt'
import { env } from '../config/env'
import { fail } from '../utils/response'

// รูปร่างข้อมูล auth ที่จะถูกแทรกเข้า context ของทุก route ผ่าน .derive ด้านล่าง
type AuthContext = { customerId: string | null, role: 'customer' | 'admin' | null }

export const authPlugin = new Elysia({ name: 'auth-plugin' })
  // access token เท่านั้นที่เป็น JWT (อายุสั้น 15 นาที) — refresh token เป็น opaque random string
  // เก็บ hash ไว้ในตาราง refresh_tokens แทน (ดู modules/auth/service.ts) ไม่ต้องเซ็น/verify ด้วย jwt เลย
  .use(jwt({ name: 'jwt', secret: env.JWT_SECRET, exp: '15m' }))
  // .derive รันทุก request เพื่อ "ถอดรหัส" identity จาก header แล้วแนบเข้า context
  // as: 'scoped' = ให้ context นี้ใช้ได้กับ instance ปัจจุบันและลูกที่ .use ต่อ (ไม่ leak ไป global)
  .derive({ as: 'scoped' }, async ({ jwt, headers }): Promise<AuthContext> => {
    // access token ส่งมาทาง header "Authorization: Bearer <token>" — frontend เก็บไว้ใน memory/storage ชั่วคราวเอง
    // (คนละแนวกับ refresh token ที่ต้องเป็น httpOnly cookie เท่านั้น เพราะอายุยาวกว่าและพลาดแล้วเสี่ยงกว่ามาก)
    const token = headers.authorization?.replace('Bearer ', '')
    // ไม่มี token แปลว่าเป็น guest -> ปล่อยผ่านโดยไม่มี customerId/role (route ที่ไม่บังคับ auth ใช้ต่อได้)
    if (!token) return { customerId: null, role: null }
    // ตรวจสอบลายเซ็นและความถูกต้องของ token ด้วย secret เดียวกับตอน sign
    const payload = await jwt.verify(token)
    // token ปลอม/หมดอายุ -> jwt.verify จะ return false ให้ treat เหมือน guest
    if (!payload) return { customerId: null, role: null }
    const { id, role } = payload as { id: string, role: 'customer' | 'admin' }
    return { customerId: id, role }
  })
  // .macro สร้าง guard ที่ route อื่นเรียกใช้ผ่าน config เช่น { requireAuth: true }
  .macro({
    requireAuth: {
      // ใช้ตรวจว่า request นี้ login มาแล้วหรือยัง (มี customerId จาก .derive ด้านบน)
      resolve ({ customerId, role, status }) {
        if (!customerId) return status(401, fail(401, 'Unauthorized', 'กรุณาเข้าสู่ระบบ'))
        // คืน customerId/role ให้ handler ใช้งานต่อแบบ type-safe (ไม่เป็น null แล้ว เพราะมาคู่กันจาก .derive เสมอ)
        return { customerId, role: role as 'customer' | 'admin' }
      }
    },
    requireAdmin: {
      // เข้มกว่า requireAuth อีกขั้น: ต้อง login และต้องมี role เป็น admin เท่านั้น
      resolve ({ customerId, role, status }) {
        if (!customerId) return status(401, fail(401, 'Unauthorized', 'กรุณาเข้าสู่ระบบ'))
        if (role !== 'admin') return status(403, fail(403, 'Forbidden', 'ไม่มีสิทธิ์เข้าถึง'))
        return { customerId, role }
      }
    }
  })
