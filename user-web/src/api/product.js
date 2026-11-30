import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/** B 组：商品（朱提供，3 个接口）—— 后端未实现，带 Mock 降级 */

export const fetchCategories = () =>
  withFallback(
    () => http.get('/categories'),
    () => mock.listCategories()
  )

/**
 * 商品列表
 * @param {{ page?: number, page_size?: number, category_id?: number, keyword?: string }} params
 * 响应：{ list, total, page, page_size }
 */
export const fetchProducts = (params = {}) =>
  withFallback(
    () => http.get('/products', { params }),
    () => mock.listProducts(params)
  )

export const fetchProductDetail = (id) =>
  withFallback(
    () => http.get(`/products/${id}`),
    () => mock.getProduct(id),
    { keepCodes: [CODE.NOT_FOUND] }
  )
