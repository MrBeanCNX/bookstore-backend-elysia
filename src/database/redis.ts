import { RedisClient } from 'bun'
import { env } from '../config/env'

export const redis = new RedisClient(env.REDIS_URL)

const REDIS_TIMEOUT_MS = 500

// Cache เป็นแค่ตัวเร่งความเร็ว ไม่ใช่ source of truth — Redis ล่ม/ช้า ต้องไม่ทำให้ request หลักพัง
// จึงครอบทุกคำสั่งด้วย timeout + try/catch แล้วคืน fallback แทนการ throw หรือค้าง
async function safe<T> (command: () => Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const pending = command()
  pending.catch(() => {}) // กัน unhandled rejection ตอนที่ timeout ชนะไปก่อน

  try {
    return await Promise.race([
      pending,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Redis timeout')), REDIS_TIMEOUT_MS)
      }),
    ])
  } catch (error) {
    console.warn('[redis] fallback:', error instanceof Error ? error.message : error)
    return fallback
  } finally {
    clearTimeout(timer)
  }
}

export const cache = {
  get: (key: string) => safe(() => redis.get(key), null),
  set: (key: string, value: string, ttlSeconds: number) =>
    safe(async () => {
      await redis.set(key, value)
      await redis.expire(key, ttlSeconds)
      return true
    }, false),
  incr: (key: string) => safe(() => redis.incr(key), null),
  // นับครั้งภายในหน้าต่างเวลา: ตั้ง TTL ตอนนับครั้งแรก — Redis ล่มคืน null (ผู้เรียกควรปล่อยผ่าน ไม่บล็อกผู้ใช้)
  hit: (key: string, ttlSeconds: number) =>
    safe(async () => {
      const n = await redis.incr(key)
      if (n === 1) await redis.expire(key, ttlSeconds)
      return n
    }, null),
}
