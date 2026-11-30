import http from './http'

/** B 组：商品（朱提供，3 个接口） */

export const fetchCategories = () => http.get('/categories')

/**
 * 商品列表
 * @param {{ page?: number, page_size?: number, category_id?: number, keyword?: string }} params
 * 响应：{ list, total, page, page_size }
 */
export const fetchProducts = (params = {}) => http.get('/products', { params })

export const fetchProductDetail = (id) => http.get(`/products/${id}`)
