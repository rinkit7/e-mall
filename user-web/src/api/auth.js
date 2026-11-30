import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/**
 * A 组：认证与用户（朱提供，9 个接口）
 * 契约：docs/api/user-web-assumptions.md 第四节（朱的文档尚未提交到 docs/api/）
 *
 * 后端未实现这些接口，全部带 Mock 降级；keepCodes 声明的业务码会原样抛给页面。
 */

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
