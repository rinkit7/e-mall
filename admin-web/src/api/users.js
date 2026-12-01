import request from './request'

/** 用户分页列表：GET /api/v1/admin/users */
export function listUsers(params) {
  return request.get('/admin/users', { params })
}

/** 更新用户状态：PUT /api/v1/admin/users/{id}/status */
export function updateUserStatus(id, status) {
  return request.put(`/admin/users/${id}/status`, { status })
}
