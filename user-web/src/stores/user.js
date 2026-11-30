import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  fetchCurrentUser,
  login as loginApi,
  register as registerApi,
  updateProfile as updateProfileApi
} from '@/api/auth'
import { clearToken, getToken, setToken } from '@/api/http'

/**
 * 登录态
 * 注意：守卫只判断有没有 token，不解析 JWT、不判断过期；
 * 过期由后端返回 401 + 40101 触发统一登出（见 src/api/http.js）。
 */
export const useUserStore = defineStore('user', () => {
  const token = ref(getToken())
  const profile = ref(null)

  function applySession(data) {
    // 朱的口径：成功返回 token 与 expires_in（604800 秒）
    token.value = data?.token || ''
    setToken(token.value)
    profile.value = data?.user ?? null
  }

  async function login(payload) {
    const data = await loginApi(payload)
    applySession(data)
    return data
  }

  async function register(payload) {
    const data = await registerApi(payload)
    if (data?.token) applySession(data)
    return data
  }

  async function loadProfile() {
    if (!token.value) return null
    profile.value = await fetchCurrentUser()
    return profile.value
  }

  /** 更新资料后以后端返回的 User 覆盖本地，避免页面自己拼状态 */
  async function updateProfile(payload) {
    const updated = await updateProfileApi(payload)
    profile.value = { ...(profile.value || {}), ...updated }
    return profile.value
  }

  function logout() {
    clearToken()
    token.value = ''
    profile.value = null
  }

  return { token, profile, login, register, loadProfile, updateProfile, logout }
})
