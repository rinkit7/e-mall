/**
 * 待支付倒计时。口径见 docs/api/user-web-order.md#待支付订单三分钟自动关闭。
 *
 * 截止时间只信后端返回的 `payment_expires_at`，本地不做「下单时间 + 3 分钟」推算：
 * 服务端才是判定依据，前端算出来的时间一旦与服务端有偏差，会出现界面显示可支付、
 * 请求却被判超时的矛盾。
 */

/** 后端支付窗口，仅用于文案，不参与判定。 */
export const PAYMENT_WINDOW_MINUTES = 3

/**
 * 距离支付截止还剩多少秒。
 * @returns {number|null} 无截止时间（非待支付或旧订单）返回 null；已到期返回 0。
 */
export function secondsUntil(isoString, nowMs = Date.now()) {
  if (!isoString) return null
  const target = Date.parse(isoString)
  if (Number.isNaN(target)) return null
  return Math.max(0, Math.ceil((target - nowMs) / 1000))
}

/** 秒数转 `mm:ss`，超过一小时用 `h:mm:ss`。 */
export function formatCountdown(seconds) {
  if (seconds === null || seconds === undefined) return ''
  const total = Math.max(0, Math.floor(seconds))
  const pad = (value) => String(value).padStart(2, '0')
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const rest = total % 60
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${pad(minutes)}:${pad(rest)}`
}

/**
 * 订单是否已过支付截止时间。
 * 无截止时间（旧订单或非待支付）一律按「未超时」处理，避免把旧数据误判成超时。
 */
export function isPaymentExpired(order, nowMs = Date.now()) {
  if (!order?.payment_expires_at) return false
  const seconds = secondsUntil(order.payment_expires_at, nowMs)
  return seconds === 0
}
