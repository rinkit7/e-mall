import http from './http'

/** A 组：认证与用户（朱提供，9 个接口） */

export const sendSmsCode = (payload) => http.post('/auth/sms-code', payload)

export const register = (payload) => http.post('/auth/register', payload)

/** 返回 { token, expires_in, user } */
export const login = (payload) => http.post('/auth/login', payload)

export const fetchCurrentUser = () => http.get('/users/me')

/** 收货地址 */
export const fetchAddresses = () => http.get('/users/me/addresses')

export const createAddress = (payload) => http.post('/users/me/addresses', payload)

export const updateAddress = (id, payload) => http.put(`/users/me/addresses/${id}`, payload)

export const deleteAddress = (id) => http.delete(`/users/me/addresses/${id}`)

export const setDefaultAddress = (id) => http.put(`/users/me/addresses/${id}/default`)
