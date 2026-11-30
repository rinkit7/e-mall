import http from './http'
import { withFallback, usingMockFor, forceMockFor } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/**
 * 商品评价（饶负责，契约已定稿 v0.3，后端已实现）
 * 依据 docs/api/review-message-api.md 4.1 / 4.2
 *
 * 评价挂在订单明细上。订单模块走 Mock 时，真实后端必然查不到明细（40401），
 * 所以评价必须与订单同源：订单 Mock → 评价也走 Mock（仅内存，刷新即丢失）。
 */

/**
 * 提交评价
 * @param {number} orderItemId 订单明细 id（sales_order_item.id）
 * @param {{ rating: number, content: string }} payload
 * 错误码：40001 参数非法 / 40401 明细不存在或非本人 / 40003 未收货或重复评价
 */
export const submitReview = (orderItemId, payload) => {
  if (usingMockFor('order')) {
    forceMockFor('review')
    return mock.submitReview(orderItemId, payload)
  }
  return withFallback(
    () => http.post(`/order-items/${orderItemId}/review`, payload),
    () => mock.submitReview(orderItemId, payload),
    // 这三个码必须让用户看见，不能被 Mock 吞掉
    { module: 'review', keepCodes: [CODE.PARAM_INVALID, CODE.RULE_REJECTED, CODE.NOT_FOUND] }
  )
}

/**
 * 查询商品评价（公开只读，未登录可查）
 * @param {number} productId
 * @param {{ page?: number, page_size?: number, rating?: number }} params
 * 响应：{ page, page_size, total, summary: { average_rating, review_count }, list }
 * 注意：total 按 rating 过滤结果统计，summary 始终按该商品全部评价计算
 */
export const listProductReviews = (productId, params = {}) => {
  // 本次会话已提交过 Mock 评价时，列表也要从 Mock 读，否则刚提交的评价看不到
  if (usingMockFor('review')) return mock.listProductReviews(productId, params)
  return withFallback(
    () => http.get(`/products/${productId}/reviews`, { params }),
    () => mock.listProductReviews(productId, params),
    { module: 'review', keepCodes: [CODE.PARAM_INVALID] }
  )
}
