import http from '@/api/http'

export const assistantRoutes = new Map([
  ['search', '搜索商品'],
  ['category', '浏览分类'],
  ['cart', '打开购物车'],
  ['orders', '查看我的订单'],
  ['aftersale', '打开售后中心'],
  ['messages', '查看消息'],
  ['address', '管理收货地址'],
  ['profile', '打开个人中心']
])

export function chatWithAssistant(messages, signal) {
  return http.post('/assistant/chat', { messages }, { signal })
}
