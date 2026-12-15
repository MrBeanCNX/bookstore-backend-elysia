import { Elysia } from 'elysia'
import { AuthorModel } from './model'
import { AuthorService } from './service'
import { authPlugin } from '../../plugins/auth'
import { errorPlugin } from '../../plugins/error'

export const authorRoutes = new Elysia({ prefix: '/v1/authors' })
  .use(AuthorModel)
  .use(authPlugin)
  .use(errorPlugin)
  .get('/',
    ({ query }) => AuthorService.findAll(query),
    { query: 'author.query', response: { 200: 'author.listResponse' } }
  )
  .get('/:id',
    ({ params: { id } }) => AuthorService.findById(id),
    { params: 'author.params', response: { 200: 'author.response' } }
  )
  .post('/',
    ({ body }) => AuthorService.create(body),
    { body: 'author.create', requireAdmin: true, response: { 201: 'author.response' } }
  )
  .patch('/:id',
    ({ params: { id }, body }) => AuthorService.update(id, body),
    { params: 'author.params', body: 'author.update', requireAdmin: true, response: { 200: 'author.response' } }
  )
  .delete('/:id',
    ({ params: { id } }) => AuthorService.delete(id),
    { params: 'author.params', requireAdmin: true, response: { 200: 'author.response' } }
  )
