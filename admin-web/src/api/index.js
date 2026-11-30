import request from './request'

// 看板统计
export function getDashboard() {
  return request.get('/admin/dashboard')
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
export function listStock(params) {
  return request.get('/admin/products/stock', { params })
}
export function updateStock(id, quantity) {
  return request.put(`/admin/products/${id}/stock`, { quantity })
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

// 系统配置
export function listConfigs(params) {
  return request.get('/admin/configs', { params })
}
export function saveConfig(data) {
  return data.id
    ? request.put(`/admin/configs/${data.id}`, data)
    : request.post('/admin/configs', data)
}
export function deleteConfig(id) {
  return request.delete(`/admin/configs/${id}`)
}
