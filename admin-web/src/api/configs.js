import request from './request'

/** 系统配置列表：GET /api/v1/admin/configs */
export function listConfigs(config = {}) {
  return request.get('/admin/configs', config)
}

/** 按配置键更新配置值：PUT /api/v1/admin/configs/{key} */
export function updateConfig(key, value) {
  return request.put(`/admin/configs/${encodeURIComponent(key)}`, { value })
}
