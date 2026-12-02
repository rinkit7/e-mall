import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  formatCountdown,
  isPaymentExpired,
  secondsUntil
} from '../src/utils/paymentCountdown.js'

const at = (iso) => Date.parse(iso)

test('secondsUntil 只认后端给的截止时间', () => {
  const now = at('2026-12-02T17:00:00+08:00')
  assert.equal(secondsUntil('2026-12-02T17:03:00+08:00', now), 180)
  assert.equal(secondsUntil('2026-12-02T17:00:01+08:00', now), 1)
  // 到期与已过期都归零，不返回负数
  assert.equal(secondsUntil('2026-12-02T17:00:00+08:00', now), 0)
  assert.equal(secondsUntil('2026-12-02T16:59:00+08:00', now), 0)
})

test('secondsUntil 对缺失或非法截止时间返回 null', () => {
  assert.equal(secondsUntil(null), null)
  assert.equal(secondsUntil(''), null)
  assert.equal(secondsUntil(undefined), null)
  assert.equal(secondsUntil('not-a-time'), null)
})

test('剩余秒数向上取整，避免刚进页面就显示 02:59', () => {
  const now = at('2026-12-02T17:00:00.000+08:00')
  assert.equal(secondsUntil('2026-12-02T17:02:59.400+08:00', now), 180)
})

test('formatCountdown 输出 mm:ss，超过一小时带小时', () => {
  assert.equal(formatCountdown(180), '03:00')
  assert.equal(formatCountdown(179), '02:59')
  assert.equal(formatCountdown(59), '00:59')
  assert.equal(formatCountdown(0), '00:00')
  assert.equal(formatCountdown(3600), '1:00:00')
  assert.equal(formatCountdown(3725), '1:02:05')
  assert.equal(formatCountdown(null), '')
})

test('isPaymentExpired 不把旧订单的无截止时间当成超时', () => {
  const now = at('2026-12-02T17:00:00+08:00')
  assert.equal(isPaymentExpired({ payment_expires_at: null }, now), false)
  assert.equal(isPaymentExpired({}, now), false)
  assert.equal(isPaymentExpired({ payment_expires_at: '2026-12-02T17:01:00+08:00' }, now), false)
  assert.equal(isPaymentExpired({ payment_expires_at: '2026-12-02T16:59:59+08:00' }, now), true)
})

const view = (name) =>
  readFileSync(fileURLToPath(new URL(`../src/views/${name}`, import.meta.url)), 'utf8')

test('订单详情与列表都按下发的截止时间渲染倒计时', () => {
  for (const name of ['OrderDetailView.vue', 'OrderListView.vue']) {
    const source = view(name)
    assert.match(source, /@\/utils\/paymentCountdown/, `${name} 应复用倒计时工具`)
    assert.match(source, /formatCountdown/, `${name} 应展示倒计时文案`)
    assert.match(source, /onBeforeUnmount\(/, `${name} 卸载时应停掉定时器`)
    assert.match(source, /stopTicker\(\)/, `${name} 应清理定时器`)
  }
})

test('详情页到期停用支付，并在有限窗口内回读确认关单', () => {
  const detail = view('OrderDetailView.vue')
  assert.match(detail, /:disabled="acting \|\| paymentExpired"/)
  assert.match(detail, /refreshedFor === key/, '同一截止时间只自动刷新一次')
  assert.match(detail, /CONFIRM_WINDOW_MS = \d+/, '确认要有明确上限，不无限轮询')
  assert.match(detail, /Date\.now\(\) < deadline/, '按截止时刻退出确认循环')
  assert.match(detail, /restartConfirm/, '自动轮次用尽后点「刷新状态」仍应生效')
  const list = view('OrderListView.vue')
  assert.match(list, /MAX_RELOAD_ATTEMPTS = 3/, '列表每笔订单最多回读三次')
  assert.match(list, /RELOAD_GAP_MS = \d+/, '回读之间要留出后端扫描间隔')
})

test('演示数据也带支付截止时间，与后端表现一致', () => {
  const mock = readFileSync(
    fileURLToPath(new URL('../src/mock/service.js', import.meta.url)),
    'utf8'
  )
  assert.match(mock, /payment_expires_at: new Date\(Date\.now\(\) \+ PAYMENT_WINDOW_MS\)/)
  assert.match(mock, /订单支付已超时，请重新下单/)
})
