import { Elysia, type Cookie, ElysiaCustomStatusResponse } from 'elysia'
import { AuthModel } from './model'
import { AuthService } from './service'
import { authPlugin } from '../../plugins/auth'
import { errorPlugin } from '../../plugins/error'

// อายุ cookie ฝั่ง browser ตรงกับ TTL ของ refresh token ที่ AuthService ใช้คำนวณ expiresAt ใน DB (service.ts)
const REFRESH_TOKEN_MAX_AGE = 7 * 86400 // 7 วัน (วินาที)

// access token ไม่ตั้งเป็น cookie เลย — ส่งกลับใน response body (result.response) ให้ frontend
// เก็บไว้ใน memory/storage ชั่วคราวเอง แล้วแนบมาทาง "Authorization: Bearer" header เองทุก request
// ส่วน refresh token (อายุยาว ความเสี่ยงสูงกว่าถ้าหลุด) ตั้งเป็น httpOnly cookie เท่านั้น ไม่ให้ JS อ่านได้แม้แต่ฝั่ง frontend
function setRefreshTokenCookie (refreshTokenCookie: Cookie<unknown>, refreshToken: string) {
  refreshTokenCookie.set({
    value: refreshToken,
    httpOnly: true, // กัน JavaScript ฝั่ง client อ่าน token ผ่าน document.cookie (กัน XSS ขโมย token)
    secure: process.env.NODE_ENV === 'production', // บังคับส่งผ่าน HTTPS เท่านั้นตอน production (dev local ใช้ http ได้)
    sameSite: 'strict', // ไม่ส่ง cookie นี้ไปกับ request ข้ามไซต์เลย กัน CSRF
    maxAge: REFRESH_TOKEN_MAX_AGE,
    // จำกัด path ให้ส่งไปแค่ /api/v1/auth (login/refresh/logout) เท่านั้น
    // ลดพื้นที่เสี่ยง — route อื่นๆไม่มีเหตุผลต้องเห็น refresh token เลย
    path: '/api/v1/auth',
  })
}

export const authRoutes = new Elysia({ prefix: '/v1/auth' })
  .use(AuthModel)
  .use(authPlugin)
  .use(errorPlugin)
  .post('/login',
    async ({ body, jwt, cookie: { refresh_token } }) => {
      // jwt.sign มาจาก authPlugin ส่งเข้าไปให้ service เซ็น access token เอง ไม่ต้องให้ service รู้จัก Elysia context
      const result = await AuthService.login(body, jwt.sign as (payload: object) => Promise<string>)
      // login ไม่สำเร็จ (เช่น email/password ผิด) -> ส่ง fail(...) ต่อตรงๆ ไม่ต้องตั้ง cookie
      if (result instanceof ElysiaCustomStatusResponse) return result

      // สำเร็จ -> ตั้ง refresh_token cookie (httpOnly) ส่วน access_token ติดไปกับ result.response อยู่แล้ว
      setRefreshTokenCookie(refresh_token, result.refreshToken)

      return result.response
    },
    { body: 'auth.login', response: { 200: 'auth.loginResponse' } }
  )
  .post('/register',
    ({ body }) => AuthService.register(body),
    { body: 'auth.register', response: { 201: 'auth.profileResponse' } }
  )
  .post('/refresh',
    async ({ jwt, cookie: { refresh_token } }) => {
      // ไม่มี requireAuth ตรงนี้ เพราะจุดประสงค์คือมาขอ access token ใหม่ตอนของเดิมหมดอายุไปแล้ว
      // ตัวที่พิสูจน์ตัวตนแทนคือ refresh_token cookie (path ถูกจำกัดไว้แค่ /api/v1/auth)
      const result = await AuthService.refresh(
        refresh_token.value as string | undefined,
        jwt.sign as (payload: object) => Promise<string>
      )
      // refresh token ไม่มี/ไม่ valid/ถูก revoke ไปแล้ว -> ปฏิเสธ ต้อง login ใหม่เท่านั้น
      if (result instanceof ElysiaCustomStatusResponse) return result

      // สำเร็จ -> rotate refresh_token cookie เป็นใบใหม่ (ใบเก่าถูกลบออกจาก DB ไปแล้วใน service)
      setRefreshTokenCookie(refresh_token, result.refreshToken)

      return result.response
    },
    { response: { 200: 'auth.refreshResponse' } }
  )
  .post('/logout',
    async ({ cookie: { refresh_token } }) => {
      // revoke เฉพาะ session ของอุปกรณ์นี้ (ลบแถวที่ตรงกับ refresh token ใน cookie ออกจาก DB)
      const result = await AuthService.logout(refresh_token.value as string | undefined)
      // ลบ cookie ฝั่ง browser ด้วย
      refresh_token.remove()

      return result
    },
    { requireAuth: true, response: { 200: 'auth.nullResponse' } }
  )
  .get('/me',
    ({ customerId }) => AuthService.getMe(customerId),
    { requireAuth: true, response: { 200: 'auth.profileResponse' } }
  )
  .patch('/me',
    ({ customerId, body }) => AuthService.updateMe(customerId, body),
    { body: 'auth.updateMe', requireAuth: true, response: { 200: 'auth.profileResponse' } }
  )
  .patch('/me/password',
    ({ customerId, body }) => AuthService.changePassword(customerId, body),
    { body: 'auth.changePassword', requireAuth: true, response: { 200: 'auth.nullResponse' } }
  )
