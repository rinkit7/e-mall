import request from './request'

/** 管理员登录：POST /api/v1/admin/auth/login */
export function login(data) {
  return request.post('/admin/auth/login', data)
}
