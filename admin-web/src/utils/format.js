// 金额：后端一律传整数分，页面展示元
export function formatPrice(cent) {
  if (cent === null || cent === undefined) return '-'
  return `¥${(cent / 100).toFixed(2)}`
}

// 时间：ISO 8601 带时区字符串
export function formatTime(value) {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export const ROLE_TEXT = {
  USER: '普通用户',
  ADMIN: '管理员',
}

export const PRODUCT_STATUS = {
  ON_SALE: { text: '上架', type: 'success' },
  OFF_SALE: { text: '下架', type: 'info' },
}

export const USER_STATUS = {
  ACTIVE: { text: '启用', type: 'success' },
  DISABLED: { text: '禁用', type: 'danger' },
}

export const ORDER_STATUS = {
  PENDING_PAYMENT: { text: '待支付', type: 'warning' },
  PENDING_SHIPMENT: { text: '待发货', type: 'primary' },
  PENDING_RECEIPT: { text: '待收货', type: 'primary' },
  COMPLETED: { text: '已完成', type: 'success' },
  CANCELLED: { text: '已取消', type: 'info' },
  REFUNDING: { text: '退款中', type: 'warning' },
  REFUNDED: { text: '已退款', type: 'info' },
}

export const AFTER_SALE_STATUS = {
  PENDING: { text: '待处理', type: 'warning' },
  APPROVED: { text: '已同意', type: 'success' },
  REJECTED: { text: '已拒绝', type: 'danger' },
  COMPLETED: { text: '已完成', type: 'info' },
}
