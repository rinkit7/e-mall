import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

const cartErrors = [CODE.STOCK_INSUFFICIENT, CODE.RULE_REJECTED, CODE.NOT_FOUND]

function normalizeItem(item) {
  return { ...item, id: item.cart_item_id ?? item.id }
}

export async function fetchCart() {
  const data = await withFallback(
    () => http.get('/cart/items'),
    () => mock.getCart()
  )
  const rows = Array.isArray(data) ? data : (data?.list ?? [])
  return rows.map(normalizeItem)
}

export const addToCart = (payload) =>
  withFallback(
    () => http.post('/cart/items', payload),
    () => mock.addToCart(payload),
    { keepCodes: cartErrors }
  )

export async function updateCartItem(id, payload) {
  const item = await withFallback(
    () => http.put(`/cart/items/${id}`, payload),
    async () => {
      const { list } = await mock.updateCartItem(id, payload)
      return list.find((row) => row.id === Number(id))
    },
    { keepCodes: cartErrors }
  )
  return normalizeItem(item)
}

export async function removeCartItem(id) {
  await withFallback(
    () => http.delete(`/cart/items/${id}`),
    () => mock.removeCartItem(id),
    { keepCodes: [CODE.NOT_FOUND] }
  )
}
