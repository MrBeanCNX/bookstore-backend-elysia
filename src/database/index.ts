import { drizzle } from 'drizzle-orm/postgres-js'
import { env } from '../config/env'
import postgres from 'postgres'

const client = postgres(env.DATABASE_URL, { prepare: false })
export const db = drizzle({ client, casing: 'snake_case' })
