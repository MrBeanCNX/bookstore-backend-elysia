import { Elysia, t } from 'elysia'
import { customerResource } from '../customers/model'
import { okSchema } from '../../utils/response.schema'

const register = t.Object({
  name: t.String({ minLength: 1 }),
  email: t.String({ format: 'email' }),
  password: t.String({ minLength: 8 }),
})

const login = t.Object({
  email: t.String({ format: 'email' }),
  password: t.String({ minLength: 1 }),
})

const updateMe = t.Partial(
  t.Object({
    name: t.String({ minLength: 1 }),
    phoneNumber: t.String({ minLength: 10, maxLength: 10 }),
    avatar: t.String(),
  })
)

const changePassword = t.Object({
  currentPassword: t.String({ minLength: 1 }),
  newPassword: t.String({ minLength: 8 }),
})

export type Register = typeof register.static
export type Login = typeof login.static
export type UpdateMe = typeof updateMe.static
export type ChangePassword = typeof changePassword.static

// login() returns `ok({ profile, accessToken }, ...)` (see utils/response.ts).
const loginResponseData = t.Object({
  profile: customerResource,
  accessToken: t.String(),
})

// refresh() returns `ok({ accessToken }, ...)` — no profile, just a fresh token.
const refreshResponseData = t.Object({
  accessToken: t.String(),
})

export const AuthModel = new Elysia({ name: 'AuthModel' })
  .model({
    'auth.register': register,
    'auth.login': login,
    'auth.updateMe': updateMe,
    'auth.changePassword': changePassword,
    'auth.loginResponse': okSchema(loginResponseData),
    'auth.refreshResponse': okSchema(refreshResponseData),
    'auth.profileResponse': okSchema(customerResource),
    'auth.nullResponse': okSchema(t.Null()),
  })
