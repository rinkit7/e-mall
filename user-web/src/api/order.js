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
 */

export const createOrder = (payload) =>
  withFallback(
    () => http.post('/orders', payload),
    // 入参只有 cart_item_ids 与 address_id：金额一律由服务端计算
    () => mock.createOrder(payload),
    { keepCodes: [CODE.STOCK_INSUFFICIENT, CODE.RULE_REJECTED, CODE.PARAM_INVALID, CODE.NOT_FOUND] }
  )

/** 响应：{ list, total, page, page_size } */
export const fetchOrders = (params = {}) =>
  withFallback(
    () => http.get('/orders', { params }),
    () => mock.listOrders(params)
  )

export const fetchOrderDetail = (id) =>
  withFallback(
    () => http.get(`/orders/${id}`),
    () => mock.getOrder(id),
    { keepCodes: [CODE.NOT_FOUND] }
  )

/** 仅未支付订单可取消 */
export const cancelOrder = (id) =>
  withFallback(
    () => http.post(`/orders/${id}/cancel`),
    () => mock.cancelOrder(id),
    { keepCodes: [CODE.RULE_REJECTED, CODE.NOT_FOUND] }
  )

/** 模拟支付 */
export const payOrder = (id) =>
  withFallback(
    () => http.post(`/orders/${id}/pay`),
    () => mock.payOrder(id),
    { keepCodes: [CODE.RULE_REJECTED, CODE.NOT_FOUND] }
  )

export const confirmReceipt = (id) =>
  withFallback(
    () => http.post(`/orders/${id}/receive`),
    () => mock.receiveOrder(id),
    { keepCodes: [CODE.RULE_REJECTED, CODE.NOT_FOUND] }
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
    { keepCodes: [CODE.RULE_REJECTED, CODE.NOT_FOUND, CODE.PARAM_INVALID] }
  )

export const fetchAfterSales = (params = {}) =>
  withFallback(
    () => http.get('/after-sales', { params }),
    () => mock.listAfterSales(params)
  )
