import { Elysia } from 'elysia'
import { BookModel } from './model'
import { BookService } from './service'
import { authPlugin } from '../../plugins/auth'
import { errorPlugin } from '../../plugins/error'

export const bookRoutes = new Elysia({ prefix: '/v1/books' })
  .use(BookModel)
  .use(authPlugin)
  .use(errorPlugin)
  .get('/',
    ({ query }) => BookService.findAll(query),
    { query: 'book.query', response: { 200: 'book.listResponse' } }
  )
  .get('/:id',
    ({ params: { id } }) => BookService.findById(id),
    { params: 'book.params', response: { 200: 'book.response' } }
  )
  .post('/',
    ({ body }) => BookService.create(body),
    { body: 'book.create', requireAdmin: true, response: { 201: 'book.response' } }
  )
  .patch('/:id',
    ({ params: { id }, body }) => BookService.update(id, body),
    { params: 'book.params', body: 'book.update', requireAdmin: true, response: { 200: 'book.response' } }
  )
  .delete('/:id',
    ({ params: { id } }) => BookService.delete(id),
    { params: 'book.params', requireAdmin: true, response: { 200: 'book.response' } }
  )
