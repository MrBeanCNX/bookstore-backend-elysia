import { expect, mock, test } from 'bun:test'
import { fakeChain } from './helpers'

process.env.DATABASE_URL ??= 'postgres://x'
process.env.REDIS_URL ??= 'redis://localhost:6399'
process.env.JWT_SECRET ??= 'test'

const inserted: unknown[] = []
mock.module('../src/database', () => ({
  db: {
    select: () => fakeChain([[]]),
    insert: () => ({ values: (v: unknown) => { inserted.push(v); return fakeChain([[{ id: '1' }]]) } }),
  },
}))
mock.module('../src/database/redis', () => ({ cache: { hit: async () => null } }))

const { AuthService } = await import('../src/modules/auth/service')

test('register ignores extra fields such as role', async () => {
  await AuthService.register({ name: 'a', email: 'a@a.com', password: '12345678', role: 'admin' } as any)

  expect(Object.keys(inserted[0] as object).sort()).toEqual(['email', 'name', 'password'])
})
