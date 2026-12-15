```ts
// ✓ correct
const { price, ...rest } = data

const payload = {
  ...rest,
  ...(price !== undefined ? { price: String(price) } : {}),
}

const [book] = await db.update(books).set(payload).where(eq(books.id, id)).returning()
if (!book) return fail(404, 'Book not found', 'ไม่พบหนังสือ')

return ok(book, 'Book updated successfully', 'อัปเดตหนังสือสำเร็จ')

// ✗ wrong — blank line before guard clause breaks its pairing with the DB call
const [book] = await db.update(books).set(payload).where(eq(books.id, id)).returning()

if (!book) return fail(404, 'Book not found', 'ไม่พบหนังสือ')

return ok(book, 'Book updated successfully', 'อัปเดตหนังสือสำเร็จ')
```
