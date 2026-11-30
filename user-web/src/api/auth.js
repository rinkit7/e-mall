import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/** 认证、资料和地址契约见 docs/api/user-web-auth-user.md。 */

export const sendSmsCode = (payload) =>
  withFallback(
    () => http.post('/auth/sms-code', payload),
    async () => ({ sent: true, dev_code: '123456' }),
    { keepCodes: [CODE.PARAM_INVALID, CODE.TOO_MANY_REQUESTS] }
  )

export const register = (payload) =>
  withFallback(
    () => http.post('/auth/register', payload),
    () => mock.register(payload),
    { keepCodes: [CODE.PARAM_INVALID, CODE.ALREADY_REGISTERED, CODE.RULE_REJECTED] }
  )

/** 返回 { token, expires_in, user } */
export const login = (payload) =>
  withFallback(
    () => http.post('/auth/login', payload),
    () => mock.login(payload),
    // 登录失败是 40002，不是 40101（朱强调）
    { keepCodes: [CODE.BAD_CREDENTIALS, CODE.PARAM_INVALID, CODE.ACCOUNT_DISABLED] }
  )

export const fetchCurrentUser = () =>
  withFallback(
    () => http.get('/users/me'),
    () => mock.getProfile()
  )

/**
 * 更新个人资料（朱 A3）
 * 请求体只放要改的字段：nickname（1-20 字符）、avatar_url（≤255）、gender（MALE/FEMALE/UNKNOWN）。
 * 省略的字段由后端保持原值，因此页面不传空值。
 */
export const updateProfile = (payload) =>
  withFallback(
    () => http.put('/users/me', payload),
    () => mock.updateProfile(payload),
    { keepCodes: [CODE.PARAM_INVALID, CODE.NOT_FOUND] }
  )

/* ---------------- 收货地址 ---------------- */

/** 朱 A5 返回 receiver_name / receiver_phone；页面沿用 recipient_* 命名，这里补齐两种写法 */
function normalizeAddress(address) {
  return {
    ...address,
    recipient_name: address.recipient_name ?? address.receiver_name,
    recipient_phone: address.recipient_phone ?? address.receiver_phone
  }
}

export async function fetchAddresses() {
  const list = await withFallback(
    () => http.get('/users/me/addresses'),
    () => mock.listAddresses()
  )
  return (Array.isArray(list) ? list : (list?.list ?? [])).map(normalizeAddress)
}

export const createAddress = (payload) =>
  withFallback(
    () => http.post('/users/me/addresses', payload),
    () => mock.createAddress(payload),
    { keepCodes: [CODE.PARAM_INVALID, CODE.RULE_REJECTED] }
  )

export const updateAddress = (id, payload) =>
  withFallback(
    () => http.put(`/users/me/addresses/${id}`, payload),
    () => mock.updateAddress(id, payload),
    { keepCodes: [CODE.PARAM_INVALID, CODE.NOT_FOUND] }
  )

export const deleteAddress = (id) =>
  withFallback(
    () => http.delete(`/users/me/addresses/${id}`),
    () => mock.removeAddress(id),
    { keepCodes: [CODE.NOT_FOUND] }
  )

export const setDefaultAddress = (id) =>
  withFallback(
    () => http.put(`/users/me/addresses/${id}/default`),
    () => mock.setDefaultAddress(id),
    { keepCodes: [CODE.NOT_FOUND] }
  )
