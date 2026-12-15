import { Elysia } from 'elysia'
import { openapi } from '@elysiajs/openapi'
import { env } from './config/env'
import { bookRoutes } from './modules/books'
import { authRoutes } from './modules/auth'
import { authorRoutes } from './modules/authors'
import { customerRoutes } from './modules/customers'
import { orderRoutes } from './modules/orders'
import cors from '@elysiajs/cors'

const app = new Elysia({ prefix: '/api', normalize: false })
  .use(cors({
    origin: env.FRONTEND_ORIGIN,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }))
  // Spec is built entirely from the `body`/`query`/`params`/`response` TypeBox schemas already
  // declared on every route (see each module's model.ts) — no extra annotation needed here.
  // Exposed at /api/openapi (docs UI) and /api/openapi/json (the spec openapi-typescript consumes).
  .use(openapi())
  .use(bookRoutes)
  .use(authRoutes)
  .use(authorRoutes)
  .use(customerRoutes)
  .use(orderRoutes)
  .listen(env.PORT)

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`
)
