import { CART_SELECTION_PREFIX } from '@/config/app'

/**
 * 购物车勾选状态（docs/database/design.md）：
 * 「勾选状态由前端按设备和登录账号保存，结算时提交勾选的购物车条目 ID」
 * —— 所以不入库，存 localStorage，键里带 userId 避免多账号串味。
 */

function key(userId) {
  return `${CART_SELECTION_PREFIX}${userId ?? 'guest'}`
}

/** @returns {number[]} 已勾选的购物车条目 id */
export function loadSelection(userId, fallback = []) {
  try {
    const raw = localStorage.getItem(key(userId))
    const parsed = raw ? JSON.parse(raw) : fallback
    return Array.isArray(parsed) ? parsed.map(Number) : fallback
  } catch {
    return fallback
  }
}

export function saveSelection(userId, ids) {
  localStorage.setItem(key(userId), JSON.stringify([...new Set(ids.map(Number))]))
}

/** 订单提交后清除本次勾选记录。 */
export function clearSelection(userId) {
  localStorage.removeItem(key(userId))
}
