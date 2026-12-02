import request from './request'

/**
 * 管理端订单分页列表：GET /api/v1/admin/orders
 * 支持 keyword（订单号 / 收货人模糊匹配）、status、user_id（下单用户正整数 ID）、
 * page、page_size。user_id 为 null 时不带该参数，归一化见 utils/domain.js 的
 * normalizeUserIdFilter。
 */
export function listOrders(params, config = {}) {
  return request.get('/admin/orders', { params, ...config })
}

/** 管理端订单详情：GET /api/v1/admin/orders/{id}（含地址、明细与物流快照） */
export function getOrder(id, config = {}) {
  return request.get(`/admin/orders/${id}`, config)
}

/**
 * 录入物流发货：POST /api/v1/admin/orders/{id}/ship
 * 请求体 carrier_name / tracking_no，去除首尾空白后各 1-64 字符。
 * 仅 PENDING_SHIPMENT 可发货；相同物流重试幂等，物流不同返回 40003。
 */
export function shipOrder(id, data) {
  return request.post(`/admin/orders/${id}/ship`, data)
}
