import request from './request'

export function login(data) {
  return request.post('/admin/auth/login', data)
}

export function logout() {
  return request.post('/admin/auth/logout')
}

export function getAdminProfile() {
  return request.get('/admin/auth/me')
}
