import request from './request'

/** 看板总览指标：GET /api/v1/admin/stats/overview */
export function getOverviewStats(config = {}) {
  return request.get('/admin/stats/overview', config)
}

/** 各分类上架商品统计：GET /api/v1/admin/stats/categories */
export function getCategoryStats(config = {}) {
  return request.get('/admin/stats/categories', config)
}
