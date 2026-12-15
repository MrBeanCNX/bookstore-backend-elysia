import { t } from 'elysia'
import { Value } from '@sinclair/typebox/value'

export const envSchema = t.Object({
  PORT: t.Number({ default: 3000 }),
  DATABASE_URL: t.String(),
  REDIS_URL: t.String(),
  JWT_SECRET: t.String(),
  FRONTEND_ORIGIN: t.String({ default: 'http://localhost:5173' }),
})

export type Env = typeof envSchema.static

const converted = Value.Convert(envSchema, { ...process.env })

if (!Value.Check(envSchema, converted)) {
  const errors = [...Value.Errors(envSchema, converted)]
    .map((error) => `- ${error.path}: ${error.message}`)
    .join('\n')

  throw new Error(`Invalid environment variables:\n${errors}`)
}

export const env: Env = converted as Env
