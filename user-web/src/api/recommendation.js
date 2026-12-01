import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/**
 * C 组：商品智能推荐（饶，已合入 main）
 * 契约：docs/api/user-web-recommendation.md
 *
 * 可选鉴权：不携带 token 按游客返回热门推荐，携带有效 USER token 返回个性化推荐。
 * 接口不接收 user_id 等用户标识参数，身份完全由 Authorization 头决定。
 */

/** limit 合法范围 1–50，默认 10（契约 §1） */
export const RECOMMEND_LIMIT_MIN = 1
export const RECOMMEND_LIMIT_MAX = 50
export const RECOMMEND_LIMIT_DEFAULT = 10

/**
 * 推荐商品列表
 * @param {number} [limit] 返回条数，越界由后端返回 40001
 * @returns {Promise<Array<object>>} 商品字段 + reason（推荐理由）
 *
 * 候选商品不足 limit 时返回实际数量，无候选返回空数组，页面按空态处理。
 *
 * 降级身份口径：只有本地演示会话（Mock 令牌）才会在降级时读取本人的购物车与订单；
 * 真实账号的接口不可用时按游客热门推荐展示，避免把演示账号的偏好当成当前用户的偏好。
 */
export const fetchRecommendations = (limit = RECOMMEND_LIMIT_DEFAULT) =>
  withFallback(
    () => http.get('/recommendations', { params: { limit } }),
    () => mock.listRecommendations(limit),
    { keepCodes: [CODE.PARAM_INVALID] }
  )
