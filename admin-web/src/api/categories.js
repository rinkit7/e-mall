import request from './request'

/** 分类树（管理端包含全部启用/停用节点）：GET /api/v1/admin/categories */
export function listCategories() {
  return request.get('/admin/categories')
}

/** 新增分类：POST /api/v1/admin/categories */
export function createCategory(data) {
  return request.post('/admin/categories', data)
}

/** 更新分类：PUT /api/v1/admin/categories/{id} */
export function updateCategory(id, data) {
  return request.put(`/admin/categories/${id}`, data)
}

/** 删除分类：DELETE /api/v1/admin/categories/{id} */
export function deleteCategory(id) {
  return request.delete(`/admin/categories/${id}`)
}
