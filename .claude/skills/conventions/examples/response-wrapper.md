```ts
// 1. Pagination metadata schema used strictly for list/get-all endpoints
export interface PaginationMeta {
  page: number
  limit: number
  totalItems: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

// 2. Core generic wrapper for the root response
export interface StandardResponse<T> {
  data: T | null             // The main payload (null in case of absolute errors)
  messageEn: string         // Localized English message for developers/clients
  messageTh: string         // Localized Thai message for direct UI display
  status: number             // Internal business status code or HTTP status shortcut
}

// 3. Specialized type for dynamic list/get-all queries
export interface PaginatedPayload<T> {
  items: T[]                 // Array of requested entities (formerly nested 'data')
  pagination: PaginationMeta // Pagination metadata
}
```