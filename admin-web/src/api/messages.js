import request from './request'

/**
 * 管理端站内消息分页列表：GET /api/v1/admin/messages
 * 支持 keyword（标题/接收人/用户 ID，上限 128 字符）、read_state（all / unread / read）、
 * page（默认 1）、page_size（默认 10，上限 50）。
 * 结果按 created_at 与 message_id 倒序，返回 { list, total, page, page_size }。
 */
export function listMessages(params, config = {}) {
  return request.get('/admin/messages', { params, ...config })
}

/**
 * 向单个活跃普通用户发送站内通知：POST /api/v1/admin/messages
 * 请求体仅允许 { recipient_user_id, title, content } 三个字段。
 */
export function sendMessage(payload) {
  return request.post('/admin/messages', payload)
}
