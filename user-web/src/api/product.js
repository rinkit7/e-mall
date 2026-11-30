import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/** 分类与商品契约见 docs/api/user-web-product.md。 */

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
