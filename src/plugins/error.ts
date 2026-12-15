import { Elysia } from 'elysia'
import { fail } from '../utils/response'
import { parseErrorMessage, errorMessageTh, errorStatus } from '../utils/error'

// as: 'scoped' ให้ hook นี้ใช้ได้กับ instance ที่ .use() ปลั๊กอินนี้ด้วย ไม่ใช่แค่ภายใน plugin เอง
// (controller ทุกตัว .use(errorPlugin) แล้วประกาศ route ของตัวเองต่อ ไม่ใช่ route ที่อยู่ใน errorPlugin)
export const errorPlugin = new Elysia({ name: 'error-plugin' })
  .onError({ as: 'scoped' }, ({ error, code }) => fail(errorStatus(code), parseErrorMessage(error), errorMessageTh(code)))
