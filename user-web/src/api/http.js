import axios from 'axios'
import {
  API_BASE,
  CODE,
  CODE_MESSAGE,
  REDIRECT_QUERY,
  TOKEN_KEY,
  TOKEN_PREFIX
} from '@/config/api'

/** 业务异常：页面里 catch 后可直接用 err.message 做 toast */
export class ApiError extends Error {
  constructor(code, message, httpStatus) {
    super(message || CODE_MESSAGE[code] || '请求失败')
    this.name = 'ApiError'
    this.code = code
    this.httpStatus = httpStatus
    this.rawMessage = message
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

/** 本地演示登录使用的令牌前缀。 */
export const MOCK_TOKEN_PREFIX = 'mock-token-'

/** 当前 token 是否为 Mock 令牌 */
export function isMockToken(token = getToken()) {
  return typeof token === 'string' && token.startsWith(MOCK_TOKEN_PREFIX)
}

/**
 * 40101 统一处理：清 token 并跳登录页，带回跳地址。
 * 已经在登录页时不再跳，避免死循环（朱强调的坑：登录失败走 40002，不会进这里）。
 */
let redirecting = false
function redirectToLogin() {
  const { pathname, search, hash } = window.location
  if (pathname.startsWith('/login') || redirecting) return
  redirecting = true
  clearToken()
  const current = `${pathname}${search}${hash}`
  window.location.replace(`/login?${REDIRECT_QUERY}=${encodeURIComponent(current)}`)
}

const http = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json; charset=UTF-8' }
})

http.interceptors.request.use((config) => {
  const token = getToken()
  if (!token) return config

  if (isMockToken(token)) {
    // 后端提供的开发替身（backend: MockCurrentUserProvider）：
    // 启动时设 EMALL_AUTH_MOCK_ENABLED=true，请求头带 X-Mock-User-Id 即等同登录。
    // 注意不要同时发 Authorization，否则会被真实鉴权链路判为非法 token。
    config.headers['X-Mock-User-Id'] = token.slice(MOCK_TOKEN_PREFIX.length)
  } else {
    config.headers.Authorization = `${TOKEN_PREFIX}${token}`
  }
  return config
})

/** 统一解包 { code, message, data }：成功返回 data，失败抛 ApiError */
function unwrap(body, httpStatus) {
  if (!body || typeof body !== 'object' || !('code' in body)) {
    // 非约定结构（如静态资源），原样返回
    return body
  }
  if (body.code === CODE.SUCCESS) {
    return body.data
  }
  if (body.code === CODE.UNAUTHORIZED) {
    redirectToLogin()
  }
  throw new ApiError(body.code, body.message, httpStatus)
}

http.interceptors.response.use(
  (response) => unwrap(response.data, response.status),
  (error) => {
    const { response, code: axiosCode, message } = error

    if (response) {
      const body = response.data
      // 后端按约定返回了业务码：交给 unwrap 统一处理（含 401、403、409 等）
      if (body && typeof body === 'object' && 'code' in body) {
        try {
          return Promise.resolve(unwrap(body, response.status))
        } catch (e) {
          return Promise.reject(e)
        }
      }
      return Promise.reject(
        new ApiError(
          response.status * 100,
          CODE_MESSAGE[response.status * 100] || `请求失败（HTTP ${response.status}）`,
          response.status
        )
      )
    }

    if (axiosCode === 'ECONNABORTED') {
      return Promise.reject(new ApiError(-1, '请求超时，请检查网络或后端服务'))
    }
    return Promise.reject(new ApiError(-2, message || '网络异常，请稍后再试'))
  }
)

export default http
