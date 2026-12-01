import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/**
 * 订单和售后契约见 docs/api/user-web-order.md。创建、列表和详情已接入真实后端。
 *
 * 售后写操作的 keepCodes 必须含 NOT_FOUND：非本人或不存在的订单返回 40401，
 * 属于「页面要展示的业务结论」而不是「接口没就绪」。漏掉时会降级到 Mock，
 * 而 Mock 的订单 id 与真实库容易撞号，界面会显示一条假的申请成功。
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
    { module: 'order', keepCodes: [CODE.RULE_REJECTED, CODE.PARAM_INVALID, CODE.NOT_FOUND] }
  )

export const fetchAfterSales = (params = {}) =>
  withFallback(
    () => http.get('/after-sales', { params }),
    () => mock.listAfterSales(params),
    { module: 'order' }
  )
