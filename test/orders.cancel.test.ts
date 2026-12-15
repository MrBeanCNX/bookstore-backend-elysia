import { expect, mock, test } from 'bun:test'
import { fakeChain } from './helpers'

process.env.DATABASE_URL ??= 'postgres://x'
process.env.REDIS_URL ??= 'redis://localhost:6399'
process.env.JWT_SECRET ??= 'test'

// คิวผลลัพธ์ของ tx: claim order -> select items -> update books
let txQueue: unknown[] = []
const txCalls: string[] = []
mock.module('../src/database', () => ({
  db: { transaction: async (cb: (tx: unknown) => unknown) => cb({
    update: () => fakeChain(txQueue, txCalls),
    select: () => fakeChain(txQueue, txCalls),
  }) },
}))
mock.module('../src/database/redis', () => ({ cache: { get: async () => null, set: async () => true, incr: async () => 1 } }))

const { OrderService } = await import('../src/modules/orders/service')

test('second cancel of the same order does not restore stock again', async () => {
  txQueue = [[{ id: 'o1', status: 'cancelled' }], [{ bookId: 'b1', quantity: 2 }], []]
  const first: any = await (OrderService as any).cancelAndRestoreStock('o1', false)
  const callsAfterFirst = txCalls.length

  txQueue = [[]] // คำขอที่สอง: claim ไม่ได้แถว
  const second: any = await (OrderService as any).cancelAndRestoreStock('o1', false)

  expect(first.data.status).toBe('cancelled')
  expect(second.code).toBe(400)
  // คำขอที่สองต้องหยุดที่ claim: ไม่มี select items (from) และไม่มี update books เพิ่ม
  expect(txCalls.slice(callsAfterFirst)).not.toContain('from')
})
