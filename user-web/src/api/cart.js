import http from './http'

/**
 * 购物车（谢负责，路径待其契约定稿后校对）
 * 依据 docs/api/user-web-assumptions.md 第六节
 */

export const fetchCart = () => http.get('/cart/items')

export const addToCart = (payload) => http.post('/cart/items', payload)

export const updateCartItem = (id, payload) => http.put(`/cart/items/${id}`, payload)

export const removeCartItem = (id) => http.delete(`/cart/items/${id}`)
