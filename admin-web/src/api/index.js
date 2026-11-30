import request from './request'

// 看板统计（对应后端 /admin/stats/overview、/admin/stats/categories）
export function getDashboard() {
  return request.get('/admin/stats/overview')
}
export function getCategoryStats() {
  return request.get('/admin/stats/categories')
}

// 用户与权限
export function listUsers(params) {
  return request.get('/admin/users', { params })
}
export function updateUserStatus(id, status) {
  return request.put(`/admin/users/${id}/status`, { status })
}
export function updateUserRole(id, role) {
  return request.put(`/admin/users/${id}/role`, { role })
}

// 分类
export function listCategories() {
  return request.get('/admin/categories')
}
export function saveCategory(data) {
  return data.id
    ? request.put(`/admin/categories/${data.id}`, data)
    : request.post('/admin/categories', data)
}
export function deleteCategory(id) {
  return request.delete(`/admin/categories/${id}`)
}

// 商品
export function listProducts(params) {
  return request.get('/admin/products', { params })
}
// 商品详情：编辑时拉取完整字段（description / original_price_cent 等列表不返回）
export function getProduct(id) {
  return request.get(`/admin/products/${id}`)
}
export function saveProduct(data) {
  return data.id
    ? request.put(`/admin/products/${data.id}`, data)
    : request.post('/admin/products', data)
}
export function updateProductStatus(id, status) {
  return request.put(`/admin/products/${id}/status`, { status })
}
export function deleteProduct(id) {
  return request.delete(`/admin/products/${id}`)
}
// 库存列表复用商品分页接口；后端无独立 /admin/products/stock
export function listStock(params) {
  return request.get('/admin/products', { params })
}
// 低库存商品：后端 GET /admin/products/low-stock?threshold=
export function listLowStock(threshold = 10) {
  return request.get('/admin/products/low-stock', { params: { threshold } })
}
// 调整库存：后端 StockAdjustRequest 要求字段 stock_quantity
export function updateStock(id, stock_quantity) {
  return request.put(`/admin/products/${id}/stock`, { stock_quantity })
}
export function listStockLogs(params) {
  return request.get('/admin/stock-logs', { params })
}

// 订单与售后
export function listOrders(params) {
  return request.get('/admin/orders', { params })
}
export function getOrder(id) {
  return request.get(`/admin/orders/${id}`)
}
export function shipOrder(id, data) {
  return request.put(`/admin/orders/${id}/ship`, data)
}
export function cancelOrder(id, data) {
  return request.put(`/admin/orders/${id}/cancel`, data || {})
}
export function listAfterSales(params) {
  return request.get('/admin/after-sales', { params })
}
export function handleAfterSale(id, data) {
  return request.put(`/admin/after-sales/${id}/handle`, data)
}

// 优惠券
export function listCoupons(params) {
  return request.get('/admin/coupons', { params })
}
export function saveCoupon(data) {
  return data.id
    ? request.put(`/admin/coupons/${data.id}`, data)
    : request.post('/admin/coupons', data)
}
export function updateCouponStatus(id, status) {
  return request.put(`/admin/coupons/${id}/status`, { status })
}

// 消息
export function listMessages(params) {
  return request.get('/admin/messages', { params })
}
export function sendMessage(data) {
  return request.post('/admin/messages', data)
}

// 系统配置：后端仅支持列表 + 按 config_key 更新 value，无新增/删除
export function listConfigs() {
  return request.get('/admin/configs')
}
// key 为 config_key，请求体只传 { value }
export function saveConfig(key, value) {
  return request.put(`/admin/configs/${key}`, { value })
}
