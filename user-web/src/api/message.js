import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/**
 * 站内消息（饶负责，契约已定稿 v0.3，后端未实现，当前由 Mock 驱动）
 * 依据 docs/api/review-message-api.md 4.3 / 4.4
 */

/**
 * 消息列表
 * @param {{ page?: number, page_size?: number, read_state?: 'all'|'unread'|'read' }} params
 * 响应：{ page, page_size, total, list: [{ message_id, title, content, order_id, read, read_at, created_at }] }
 */
export const listMessages = (params = {}) =>
  withFallback(
    () => http.get('/messages', { params }),
    () => mock.listMessages(params),
    { keepCodes: [CODE.PARAM_INVALID] }
  )

/** 标记已读（幂等：重复调用 read_at 不刷新） */
export const markMessageRead = (messageId) =>
  withFallback(
    () => http.post(`/messages/${messageId}/read`),
    () => mock.markMessageRead(messageId),
    { keepCodes: [CODE.NOT_FOUND] }
  )

/**
 * 未读数：契约 4.3 明确首版不提供独立接口，用 read_state=unread 的 total。
 */
export const fetchUnreadCount = () => withFallback(
  async () => {
    const data = await http.get('/messages', { params: { read_state: 'unread', page: 1, page_size: 1 } })
    return data?.total ?? 0
  },
  () => mock.unreadCount()
)
