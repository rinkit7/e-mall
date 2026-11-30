import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/**
 * 购物车（谢负责，路径待其契约定稿后校对）
 * 依据 docs/api/user-web-assumptions.md、docs/database/design.md
 * 后端未实现，带 Mock 降级。
 */

export const fetchCart = () =>
  withFallback(
    () => http.get('/cart/items'),
    () => mock.getCart()
  )

export const addToCart = (payload) =>
  withFallback(
    () => http.post('/cart/items', payload),
    () => mock.addToCart(payload),
    { keepCodes: [CODE.STOCK_INSUFFICIENT, CODE.RULE_REJECTED, CODE.NOT_FOUND] }
  )

export const updateCartItem = (id, payload) =>
  withFallback(
    () => http.put(`/cart/items/${id}`, payload),
    () => mock.updateCartItem(id, payload),
    { keepCodes: [CODE.STOCK_INSUFFICIENT, CODE.NOT_FOUND] }
  )

export const removeCartItem = (id) =>
  withFallback(
    () => http.delete(`/cart/items/${id}`),
    () => mock.removeCartItem(id),
    { keepCodes: [CODE.NOT_FOUND] }
  )
