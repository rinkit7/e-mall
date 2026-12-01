import axios from 'axios'
import router from '@/router'
import { ElMessage } from 'element-plus'
import { useAdminStore } from '@/stores/admin'
import { cleanQueryParams } from '@/utils/format'

export class ApiError extends Error {
  constructor(code, message, httpStatus) {
    super(message || '请求失败')
    this.name = 'ApiError'
    this.code = code
    this.httpStatus = httpStatus
  }
}

const request = axios.create({
  baseURL: '/api/v1',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json; charset=UTF-8' },
})

request.interceptors.request.use((config) => {
  const { token } = useAdminStore()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  if (config.params && typeof config.params === 'object' && !(config.params instanceof URLSearchParams)) {
    config.params = cleanQueryParams(config.params)
  }
  return config
})

let redirecting = false

function handleAuthFailure(code, message, silent) {
  useAdminStore().clearAuth()
  const current = router.currentRoute.value
  const isLoginPage = current.path === '/login'
  if (!silent && (!isLoginPage || code === 40302)) {
    ElMessage.error(message || (code === 40302 ? '账号已被禁用' : '登录已失效，请重新登录'))
  }
  if (!isLoginPage && !redirecting) {
    redirecting = true
    Promise.resolve(
      router.replace({ path: '/login', query: { redirect: current.fullPath } })
    ).finally(() => {
      redirecting = false
    })
  }
}

function handleBody(body, config, httpStatus) {
  if (!body || typeof body !== 'object' || !('code' in body)) {
    return body
  }
  if (body.code === 0) {
    return body.data
  }

  const silent = Boolean(config?.silent)
  if (body.code === 40101 || body.code === 40302) {
    handleAuthFailure(body.code, body.message, silent)
  } else if (!silent) {
    const fallback = body.code === 40301 ? '无权限操作' : '操作失败'
    ElMessage.error(body.message || fallback)
  }

  return Promise.reject(new ApiError(body.code, body.message || '操作失败', httpStatus))
}

request.interceptors.response.use(
  (res) => handleBody(res.data, res.config, res.status),
  (err) => {
    const body = err.response?.data
    if (body && typeof body === 'object' && 'code' in body) {
      return handleBody(body, err.config, err.response.status)
    }

    const silent = Boolean(err.config?.silent)
    const msg =
      err.code === 'ECONNABORTED'
        ? '请求超时，请检查网络或后端服务'
        : err.response?.status
          ? `请求失败（HTTP ${err.response.status}）`
          : '网络异常，请稍后重试'

    if (!silent) {
      ElMessage.error(msg)
    }

    const code = err.response?.status ? err.response.status * 100 : -1
    return Promise.reject(new ApiError(code, msg, err.response?.status))
  }
)

export default request
