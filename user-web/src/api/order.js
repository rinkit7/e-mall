import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/**
 * 订单与售后（谢负责，路径与契约均未交付，当前全部 Mock 驱动）
 * 依据 docs/api/user-web-assumptions.md 第六节：
 * - 库存不足返回 HTTP 409 + code 40911
 * - 应付金额由后端计算，前端只提交选中的购物车条目 ID 与收货地址 ID
 * - 售后状态 Mock 草案：PENDING / REJECTED / REFUNDED
 *
 * 路由未交付期间真实后端对未知路径统一返回 code 40401（资源不存在），
 * 与「订单不存在」无法区分，因此这里不把 40401 作为业务码抛出，统一走 Mock 降级。
 * 谢的订单接口合入后，需要把 fetchOrderDetail / createAfterSale 的 NOT_FOUND 加回 keepCodes。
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
    { module: 'order' }
  )

export const fetchOrderDetail = (id) =>
  withFallback(
    () => http.get(`/orders/${id}`),
    () => mock.getOrder(id),
    { module: 'order' }
  )

/** 仅未支付订单可取消 */
export const cancelOrder = (id) =>
  withFallback(
    () => http.post(`/orders/${id}/cancel`),
    () => mock.cancelOrder(id),
    { module: 'order', keepCodes: [CODE.RULE_REJECTED] }
  )

/** 模拟支付 */
export const payOrder = (id) =>
  withFallback(
    () => http.post(`/orders/${id}/pay`),
    () => mock.payOrder(id),
    { module: 'order', keepCodes: [CODE.RULE_REJECTED] }
  )

export const confirmReceipt = (id) =>
  withFallback(
    () => http.post(`/orders/${id}/receive`),
    () => mock.receiveOrder(id),
    { module: 'order', keepCodes: [CODE.RULE_REJECTED] }
  )

/**
 * 仅演示用：模拟发货。
 * 发货是运营后台（张）的动作，用户端没有对应接口；
 * 缺了它用户端永远到不了 COMPLETED，评价功能无法演示与自测。
 * 真实接口就绪后（MOCK_FALLBACK=false）本函数直接拒绝，不会误用。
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
