import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/** 订单和售后契约见 docs/api/user-web-order.md。 */

export const createOrder = (payload) =>
  withFallback(
    () => http.post('/orders', payload),
    // 入参只有 cart_item_ids 与 address_id：金额一律由服务端计算
    () => mock.createOrder(payload),
    { module: 'order', keepCodes: [CODE.STOCK_INSUFFICIENT, CODE.RULE_REJECTED, CODE.PARAM_INVALID] }
  )

/** 响应：{ list, total, page, page_size } */
export const fetchOrders = (params = {}) =>
  withFallback(
    () => http.get('/orders', { params }),
    () => mock.listOrders(params),
    { module: 'order', keepCodes: [CODE.PARAM_INVALID] }
  )

export const fetchOrderDetail = (id) =>
  withFallback(
    async () => ({ order: await http.get(`/orders/${id}`), isDemo: false }),
    async () => ({ order: await mock.getOrder(id), isDemo: true }),
    { module: 'order', keepCodes: [CODE.PARAM_INVALID, CODE.NOT_FOUND] }
  )

// 写操作始终使用详情的数据源，真实请求失败时直接返回错误。
export const cancelOrder = (id, isDemo) =>
  isDemo ? mock.cancelOrder(id) : http.post(`/orders/${id}/cancel`)

export const payOrder = (id, isDemo) =>
  isDemo ? mock.payOrder(id) : http.post(`/orders/${id}/pay`)

export const confirmReceipt = (id, isDemo) =>
  isDemo ? mock.receiveOrder(id) : http.post(`/orders/${id}/receive`)

/**
 * 演示用的发货操作，只修改内存订单。真实发货由运营后台处理。
 */
export async function shipOrderDemo(id, isDemo) {
  if (!isDemo) throw new Error('真实订单请到运营后台发货')
  return mock.shipOrder(id)
}

/** 售后 */
export const createAfterSale = (payload) =>
  withFallback(
    () => http.post('/after-sales', payload),
    () => mock.createAfterSale(payload),
    {
      module: 'order',
      keepCodes: [CODE.RULE_REJECTED, CODE.PARAM_INVALID, CODE.NOT_FOUND],
      // 缺失路由和售后订单校验共用 40401，后端分别返回「资源不存在」和「订单不存在」。
      isMissingRoute: (error) =>
        error.httpStatus === 404 && error.code === CODE.NOT_FOUND && error.rawMessage === '资源不存在'
    }
  )

export const fetchAfterSales = (params = {}) =>
  withFallback(
    () => http.get('/after-sales', { params }),
    () => mock.listAfterSales(params),
    { module: 'order' }
  )
