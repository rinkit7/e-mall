import http from './http'

/**
 * 订单与售后（谢负责，路径待其契约定稿后校对）
 * 依据 docs/api/user-web-assumptions.md 第六节：
 * - 库存不足返回 HTTP 409 + code 40911
 * - 应付金额由后端计算，前端只提交选中的购物车条目 ID 与收货地址 ID
 * - 售后状态 Mock 草案：PENDING / REJECTED / REFUNDED
 */

export const createOrder = (payload) => http.post('/orders', payload)

/** 响应：{ list, total, page, page_size } */
export const fetchOrders = (params = {}) => http.get('/orders', { params })

export const fetchOrderDetail = (id) => http.get(`/orders/${id}`)

/** 仅未支付订单可取消 */
export const cancelOrder = (id) => http.post(`/orders/${id}/cancel`)

/** 模拟支付 */
export const payOrder = (id) => http.post(`/orders/${id}/pay`)

export const confirmReceipt = (id) => http.post(`/orders/${id}/receive`)

/** 售后 */
export const createAfterSale = (payload) => http.post('/after-sales', payload)

export const fetchAfterSales = (params = {}) => http.get('/after-sales', { params })
