/** 金额：后端一律传整数分，页面展示元 */
export function formatPrice(cent) {
  if (cent === null || cent === undefined) return '-'
  return `¥${(Number(cent) / 100).toFixed(2)}`
}

export function yuanToCent(yuan) {
  if (yuan === null || yuan === undefined || yuan === '') return null
  return Math.round(Number(yuan) * 100)
}

export function centToYuan(cent) {
  if (cent === null || cent === undefined) return null
  return Number(cent) / 100
}

/** 指标数值格式化：未返回时显示「—」，不以 0 冒充 */
export function formatMetric(value, unit = '') {
  if (value === null || value === undefined) return '—'
  return `${value}${unit}`
}

/**
 * 看板「交易指标」取值。口径见 docs/project-status.md 中饶定下的三条规则：
 * 今日销售额按 `paid_at` 汇总（整数分）、今日订单数按 `created_at` 统计、
 * 待处理售后统计所有 `PENDING`。三项都由后端 `stats/overview` 给。
 *
 * 三种降级要分清楚，否则演示时最容易被问住：
 * - 总览接口没拿到 → 「—」（不是 0，也不是「未接入」）；
 * - 接口正常但没这个字段 → 有回退来源就用回退值，否则「未接入」；
 * - 字段返回 0 → 照实显示 0（0 笔 / ¥0.00，表示今天真的没有）。
 */
export function formatDashboardMetric({
  type = 'count',
  overviewLoaded,
  fieldPresent,
  value,
  fallbackValue = null,
  unit = ' 笔',
}) {
  const present = (raw) => raw !== null && raw !== undefined
  const render = (raw) => (type === 'money' ? formatPrice(raw) : formatMetric(raw, unit))

  if (overviewLoaded && fieldPresent && present(value)) return render(value)
  // 回退来源（如售后列表 total）与总览是两条路，总览挂了也可能拿得到
  if (present(fallbackValue)) return render(fallbackValue)
  if (!overviewLoaded) return '—'
  return '未接入'
}

/** 时间：ISO 8601 带时区字符串 */
export function formatTime(value) {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

/** 清理查询参数中的空字符串、null 和 undefined，避免后端按空串筛选 */
export function cleanQueryParams(params) {
  if (!params || typeof params !== 'object') return params
  const cleaned = {}
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue
    if (typeof value === 'string') {
      const trimmed = value.trim()
      if (!trimmed) continue
      cleaned[key] = trimmed
      continue
    }
    cleaned[key] = value
  }
  return cleaned
}

export const PRODUCT_STATUS = {
  ON_SALE: { text: '上架', type: 'success' },
  OFF_SALE: { text: '下架', type: 'info' },
}

export const USER_STATUS = {
  ACTIVE: { text: '启用', type: 'success' },
  DISABLED: { text: '禁用', type: 'danger' },
}

export const USER_GENDER = {
  MALE: '男',
  FEMALE: '女',
  UNKNOWN: '未知',
}

export const CATEGORY_STATUS = {
  1: { text: '启用', type: 'success' },
  0: { text: '停用', type: 'info' },
}

export const ORDER_STATUS = {
  PENDING_PAYMENT: { text: '待支付', type: 'warning' },
  PENDING_SHIPMENT: { text: '待发货', type: 'primary' },
  PENDING_RECEIPT: { text: '待收货', type: 'primary' },
  COMPLETED: { text: '已完成', type: 'success' },
  CANCELLED: { text: '已取消', type: 'info' },
}

/** 售后状态：文案与 `after_sale_request.status` 注释、用户端保持一致（待审核 / 已驳回 / 已退款） */
export const AFTER_SALE_STATUS = {
  PENDING: { text: '待审核', type: 'warning' },
  REJECTED: { text: '已驳回', type: 'danger' },
  REFUNDED: { text: '已退款', type: 'success' },
}
