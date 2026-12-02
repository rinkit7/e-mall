import request from './request'

/** 商品分页列表：GET /api/v1/admin/products */
export function listProducts(params) {
  return request.get('/admin/products', { params })
}

/** 商品详情：GET /api/v1/admin/products/{id} */
export function getProduct(id) {
  return request.get(`/admin/products/${id}`)
}

/** 新增商品：POST /api/v1/admin/products */
export function createProduct(data) {
  return request.post('/admin/products', data)
}

/** 更新商品：PUT /api/v1/admin/products/{id} */
export function updateProduct(id, data) {
  return request.put(`/admin/products/${id}`, data)
}

/** 上下架切换：PUT /api/v1/admin/products/{id}/status */
export function updateProductStatus(id, status) {
  return request.put(`/admin/products/${id}/status`, { status })
}

/** 删除商品（须先下架）：DELETE /api/v1/admin/products/{id} */
export function deleteProduct(id) {
  return request.delete(`/admin/products/${id}`)
}

/** 低库存商品列表（最多 100 条）：GET /api/v1/admin/products/low-stock */
export function listLowStock(threshold = 10) {
  return request.get('/admin/products/low-stock', { params: { threshold } })
}

/** 调整库存：PUT /api/v1/admin/products/{id}/stock */
export function updateStock(id, stock_quantity) {
  return request.put(`/admin/products/${id}/stock`, { stock_quantity })
}

export function listStockLogs(id, params) {
  return request.get(`/admin/products/${id}/stock-logs`, { params })
}
