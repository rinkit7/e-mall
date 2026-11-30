import axios from 'axios'
import router from '@/router'
import { ElMessage } from 'element-plus'
import { useAdminStore } from '@/stores/admin'

const request = axios.create({
  baseURL: '/api/v1',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})

request.interceptors.request.use((config) => {
  const { token } = useAdminStore()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

function handleBody(body) {
  if (body.code === 0) return body.data

  if (body.code === 40101) {
    useAdminStore().clearAuth()
    const current = router.currentRoute.value
    if (current.path !== '/login') {
      router.replace({ path: '/login', query: { redirect: current.fullPath } })
    }
  } else if (body.code === 40301) {
    ElMessage.error(body.message || '无权限操作')
  } else {
    ElMessage.error(body.message || '操作失败')
  }
  return Promise.reject(Object.assign(new Error(body.message), { code: body.code }))
}

request.interceptors.response.use(
  (res) => handleBody(res.data),
  (err) => {
    const body = err.response?.data
    if (body && typeof body.code === 'number') return handleBody(body)
    ElMessage.error('网络异常，请稍后重试')
    return Promise.reject(err)
  }
)

export default request
