import request from './request'

/**
 * 管理端售后分页列表：GET /api/v1/admin/after-sales
 * status 可选 PENDING / REJECTED / REFUNDED，空字符串表示查全部；
 * page 从 1 开始，page_size 默认 10、上限 50。按创建时间与售后 ID 倒序，
 * 返回 { list, total, page, page_size }，超页时保留 total、list 为空数组。
 */
export function listAfterSales(params, config = {}) {
  return request.get('/admin/after-sales', { params, ...config })
}

/**
 * 审核售后：POST /api/v1/admin/after-sales/{id}/resolve
 * 请求体只有 status：REJECTED（驳回）或 REFUNDED（批准并全额模拟退款）。
 * 退款金额由后端按原订单实付金额计算，前端不传金额、不自行计算。
 * 仅 PENDING 可审核；相同结论重试幂等返回原记录，改判另一结论返回 40003。
 */
export function resolveAfterSale(id, status) {
  return request.post(`/admin/after-sales/${id}/resolve`, { status })
}
