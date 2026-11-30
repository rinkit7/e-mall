import http from './http'
import { withFallback } from './adapter'
import * as mock from '@/mock/service'
import { CODE } from '@/config/api'

/** 站内消息契约见 docs/api/review-message-api.md。 */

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

/** 标记已读，重复调用保留首次 read_at。 */
export const markMessageRead = (messageId) =>
  withFallback(
    () => http.post(`/messages/${messageId}/read`),
    () => mock.markMessageRead(messageId)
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
