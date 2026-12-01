import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE, PRODUCT_SORT } from '@/config/api'

/**
 * B 组：商品（朱，已实现并合入 main）
 * 契约：docs/api/user-web-product.md
 */

/** B1 分类树：最多两级，children 恒为数组 */
export const fetchCategories = () =>
  withFallback(
    () => http.get('/categories'),
    () => mock.listCategories()
  )

/**
 * B2 商品列表
 * @param {{
 *   page?: number,
 *   page_size?: number,
 *   category_id?: number,
 *   keyword?: string,
 *   sort?: 'default' | 'sales_desc' | 'price_asc' | 'price_desc' | 'newest'
 * }} params
 * 响应：{ list, total, page, page_size }
 *
 * sort 只下发白名单值：空值不带该参数（后端默认 default），非法值按 default 处理。
 * category_id 传一级分类时包含其下所有子分类，传二级分类精确匹配。
 */
export const fetchProducts = (params = {}) => {
  const query = { ...params }
  if (!query.sort) {
    delete query.sort
  } else if (!Object.values(PRODUCT_SORT).includes(query.sort)) {
    query.sort = PRODUCT_SORT.DEFAULT
  }
  return withFallback(
    () => http.get('/products', { params: query }),
    () => mock.listProducts(query)
  )
}

/** B3 商品详情：下架商品仍返回 200，靠 status 置灰按钮 */
export const fetchProductDetail = (id) =>
  withFallback(
    () => http.get(`/products/${id}`),
    () => mock.getProduct(id),
    { keepCodes: [CODE.NOT_FOUND] }
  )
