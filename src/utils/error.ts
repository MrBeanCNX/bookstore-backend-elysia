type ElysiaErrorCode = string | number

interface ValidationErrorEntry {
  path: string
  message: string
}

interface ParsedValidationError {
  type: string
  errors: ValidationErrorEntry[]
  message?: string
}

function parseErrorMessage (error: unknown): string {
  // string โดยตรง
  if (typeof error === 'string') return error

  // null / undefined
  if (error === null || error === undefined) return 'Unknown error'

  // Error instance (รวม Elysia validation error ที่ message เป็น JSON)
  if (error instanceof Error) {
    try {
      const parsed: ParsedValidationError = JSON.parse(error.message)
      if (parsed.type === 'validation' && Array.isArray(parsed.errors)) {
        return parsed.errors
          .map(e => `${e.path || 'field'}: ${e.message}`)
          .join(', ')
      }
      if (typeof parsed.message === 'string') return parsed.message
    } catch {
      // ไม่ใช่ JSON — ใช้ message ตรงๆ
    }
    return error.message
  }

  // object ที่มี message property เช่น throw { message: '...' }
  if (typeof error === 'object' && 'message' in error) {
    const msg = (error as Record<string, unknown>).message
    if (typeof msg === 'string') return msg
  }

  // fallback — stringify ทุกอย่างที่เหลือ เช่น throw 404 หรือ throw { code: 123 }
  try {
    return JSON.stringify(error)
  } catch {
    return String(error)
  }
}

function errorMessageTh (code: ElysiaErrorCode): string {
  if (typeof code === 'number') return 'เกิดข้อผิดพลาด'

  const map: Record<string, string> = {
    VALIDATION: 'ข้อมูลไม่ถูกต้อง',
    NOT_FOUND: 'ไม่พบเส้นทางที่ร้องขอ',
    PARSE: 'ไม่สามารถอ่านข้อมูลที่ส่งมาได้',
    INTERNAL_SERVER_ERROR: 'เกิดข้อผิดพลาดภายในระบบ',
  }
  return map[code] ?? 'เกิดข้อผิดพลาดภายในระบบ'
}

function errorStatus (code: ElysiaErrorCode): number {
  if (typeof code === 'number') return code

  const map: Record<string, number> = {
    VALIDATION: 422,
    NOT_FOUND: 404,
    PARSE: 400,
  }
  return map[code] ?? 500
}

export { parseErrorMessage, errorMessageTh, errorStatus }
