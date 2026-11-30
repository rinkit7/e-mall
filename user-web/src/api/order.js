import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/**
 * 订单和售后契约见 docs/api/user-web-order.md。创建、列表和详情已接入真实后端。
 * 售后接口交付时，将 NOT_FOUND 加到 createAfterSale 的 keepCodes。
 */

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
    () => http.get(`/orders/${id}`),
    () => mock.getOrder(id),
    { module: 'order', keepCodes: [CODE.PARAM_INVALID, CODE.NOT_FOUND] }
  )

/** 仅未支付订单可取消 */
export const cancelOrder = (id) =>
  withFallback(
    () => http.post(`/orders/${id}/cancel`),
    () => mock.cancelOrder(id),
    { module: 'order', keepCodes: [CODE.PARAM_INVALID, CODE.RULE_REJECTED, CODE.NOT_FOUND] }
  )

/** 模拟支付 */
export const payOrder = (id) =>
  withFallback(
    () => http.post(`/orders/${id}/pay`),
    () => mock.payOrder(id),
    { module: 'order', keepCodes: [CODE.PARAM_INVALID, CODE.RULE_REJECTED, CODE.NOT_FOUND] }
  )

export const confirmReceipt = (id) =>
  withFallback(
    () => http.post(`/orders/${id}/receive`),
    () => mock.receiveOrder(id),
    { module: 'order', keepCodes: [CODE.RULE_REJECTED] }
  )

/**
 * 演示用的发货操作，只修改内存订单。真实发货由运营后台处理。
 */
export async function shipOrderDemo(id) {
  const { MOCK_FALLBACK } = await import('@/config/app')
  if (!MOCK_FALLBACK) throw new Error('演示模式已关闭，发货请到运营后台操作')
  return mock.shipOrder(id)
}

/** 售后 */
export const createAfterSale = (payload) =>
  withFallback(
    () => http.post('/after-sales', payload),
    () => mock.createAfterSale(payload),
    { module: 'order', keepCodes: [CODE.RULE_REJECTED, CODE.PARAM_INVALID] }
  )

export const fetchAfterSales = (params = {}) =>
  withFallback(
    () => http.get('/after-sales', { params }),
    () => mock.listAfterSales(params),
    { module: 'order' }
  )
