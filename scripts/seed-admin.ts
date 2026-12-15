import { eq } from 'drizzle-orm'
import { db } from '../src/database'
import { customers, customerSafeFields as safeFields } from '../src/database/schema/customers'

// รันครั้งเดียวตอน bootstrap ระบบ เพื่อสร้าง admin คนแรก (ไม่มี endpoint สาธารณะให้เลือก role เองได้ — กันคนสมัครเองแล้วยกตัวเองเป็น admin)
// ใช้: bun run scripts/seed-admin.ts --name "Bean" --email bean@example.com --password "secret123"
function parseArgs () {
  const args = process.argv.slice(2)
  const get = (flag: string) => {
    const index = args.indexOf(flag)
    return index === -1 ? undefined : args[index + 1]
  }

  const name = get('--name')
  const email = get('--email')
  const password = get('--password')
  if (!name || !email || !password) {
    throw new Error('Usage: bun run scripts/seed-admin.ts --name "<name>" --email "<email>" --password "<password>"')
  }

  return { name, email, password }
}

async function seedAdmin () {
  const { name, email, password } = parseArgs()

  const [existing] = await db.select({ id: customers.id }).from(customers).where(eq(customers.email, email))
  if (existing) throw new Error(`Email "${email}" already exists`)

  const hashed = await Bun.password.hash(password)
  const [admin] = await db
    .insert(customers)
    .values({ name, email, password: hashed, role: 'admin' })
    .returning(safeFields)

  console.log('Admin created:', admin)
}

await seedAdmin()
process.exit(0)
