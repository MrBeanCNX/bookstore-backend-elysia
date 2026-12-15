import { Elysia } from 'elysia'
import { OrderModel } from './model'
import { OrderService } from './service'
import { authPlugin } from '../../plugins/auth'
import { errorPlugin } from '../../plugins/error'

export const orderRoutes = new Elysia({ prefix: '/v1/orders' })
  .use(OrderModel)
  .use(authPlugin)
  .use(errorPlugin)
  .get('/',
    ({ query, customerId, role }) => OrderService.findAll(customerId, role, query),
    { query: 'order.query', requireAuth: true, response: { 200: 'order.listResponse' } }
  )
  .get('/:id',
    ({ params: { id }, customerId, role }) => OrderService.findById(customerId, role, id),
    { params: 'order.params', requireAuth: true, response: { 200: 'order.withItemsResponse' } }
  )
  .post('/',
    ({ body, customerId }) => OrderService.create(customerId, body),
    { body: 'order.create', requireAuth: true, response: { 201: 'order.withItemsResponse' } }
  )
  .patch('/:id/status',
    ({ params: { id }, body }) => OrderService.updateStatus(id, body),
    { params: 'order.params', body: 'order.updateStatus', requireAdmin: true, response: { 200: 'order.response' } }
  )
  .patch('/:id/cancel',
    ({ params: { id }, customerId }) => OrderService.cancelOwn(customerId, id),
    { params: 'order.params', requireAuth: true, response: { 200: 'order.response' } }
  )
