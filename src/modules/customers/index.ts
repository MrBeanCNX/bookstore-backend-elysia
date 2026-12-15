import { Elysia } from 'elysia'
import { CustomerModel } from './model'
import { CustomerService } from './service'
import { authPlugin } from '../../plugins/auth'
import { errorPlugin } from '../../plugins/error'

export const customerRoutes = new Elysia({ prefix: '/v1/customers' })
  .use(CustomerModel)
  .use(authPlugin)
  .use(errorPlugin)
  .get('/',
    ({ query }) => CustomerService.findAll(query),
    { query: 'customer.query', requireAdmin: true, response: { 200: 'customer.listResponse' } }
  )
  .get('/:id',
    ({ params: { id } }) => CustomerService.findById(id),
    { params: 'customer.params', requireAdmin: true, response: { 200: 'customer.response' } }
  )
  .post('/',
    ({ body }) => CustomerService.create(body),
    { body: 'customer.adminCreate', requireAdmin: true, response: { 201: 'customer.response' } }
  )
  .patch('/:id',
    ({ params: { id }, body }) => CustomerService.update(id, body),
    { params: 'customer.params', body: 'customer.adminUpdate', requireAdmin: true, response: { 200: 'customer.response' } }
  )
  .delete('/:id',
    ({ params: { id } }) => CustomerService.delete(id),
    { params: 'customer.params', requireAdmin: true, response: { 200: 'customer.response' } }
  )
