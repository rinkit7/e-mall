import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { createRenderer, h, ssrContextKey } from 'vue'
import { routeLocationKey, routerKey } from 'vue-router'
import { createServer } from 'vite'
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
  assert.match(detail, /Date\.now\(\) < confirmationDeadline/, '按截止时刻退出确认循环')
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

function deferred() {
  let resolve
  let reject
  const promise = new Promise((ok, error) => { resolve = ok; reject = error })
  return { resolve, reject, promise }
}

async function until(condition, description) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (condition()) return
    await delay(10)
  }
  assert.fail(description)
}

test('订单超时和回读行为', async (t) => {
  const previousMock = process.env.VITE_USE_MOCK
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  process.env.VITE_USE_MOCK = 'false'
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => 'mock-token-1' }
  })
  t.after(() => {
    if (previousMock === undefined) delete process.env.VITE_USE_MOCK
    else process.env.VITE_USE_MOCK = previousMock
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage)
    else delete globalThis.localStorage
  })

  const vite = await createServer({
    appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false }
  })
  t.after(() => vite.close())
  const { default: http } = await vite.ssrLoadModule('/src/api/http.js')
  const { default: detailView } = await vite.ssrLoadModule('/src/views/OrderDetailView.vue')
  const { default: listView } = await vite.ssrLoadModule('/src/views/OrderListView.vue')
  const { listOrders } = await vite.ssrLoadModule('/src/mock/service.js')
  const renderer = createRenderer({
    insert() {}, remove() {}, createComment: () => ({}),
    parentNode: () => null, nextSibling: () => null
  })
  function mount(subtest, view, route = {}) {
    const vnode = h({ ...view, render: () => null })
    const app = renderer.createApp({ render: () => vnode })
    app.provide(ssrContextKey, {})
    app.provide(routeLocationKey, route)
    app.provide(routerKey, {})
    app.mount({})
    subtest.after(() => app.unmount())
    return vnode.component.setupState
  }

  const readClock = Date.now
  const realTimers = { setTimeout, clearTimeout, setInterval, clearInterval }
  const retries = new Map()
  const tickers = new Map()
  let now = readClock()
  function schedule(timers, callback) {
    const timer = {}
    timers.set(timer, callback)
    return timer
  }
  globalThis.setTimeout = (callback, ms, ...args) => ms === 4000
    ? schedule(retries, () => callback(...args))
    : realTimers.setTimeout(callback, ms, ...args)
  globalThis.clearTimeout = (timer) => {
    if (!retries.delete(timer)) realTimers.clearTimeout(timer)
  }
  globalThis.setInterval = (callback, ms, ...args) => ms === 1000
    ? schedule(tickers, () => callback(...args))
    : realTimers.setInterval(callback, ms, ...args)
  globalThis.clearInterval = (timer) => {
    if (!tickers.delete(timer)) realTimers.clearInterval(timer)
  }
  Date.now = () => now
  t.after(() => {
    Date.now = readClock
    Object.assign(globalThis, realTimers)
  })

  const pending = (id, cutoff) => ({
    id, status: 'PENDING_PAYMENT', payment_expires_at: new Date(cutoff).toISOString(), items: []
  })
  const ok = (config, data) => ({ config, status: 200, data: { code: 0, message: 'OK', data } })
  const tick = () => [...tickers.values()].forEach(callback => callback())

  await t.test('到期回读期间支付失败，仍可刷新到已取消', async (subtest) => {
    const cutoff = now + 2000
    const payment = deferred()
    let paymentSent = false
    let reads = 0
    let closed = false
    http.defaults.adapter = async (config) => {
      if (config.url === '/orders/3/pay') {
        paymentSent = true
        return payment.promise
      }
      assert.equal(config.url, '/orders/3')
      reads++
      return ok(config, { ...pending(3, cutoff), status: closed ? 'CANCELLED' : 'PENDING_PAYMENT' })
    }
    const detail = mount(subtest, detailView, { params: { id: '3' } })
    await until(() => detail.order?.id === 3 && tickers.size === 1, '详情页应启动倒计时')
    const paying = detail.onPay()
    await until(() => paymentSent, '支付应在到期前发出')
    now = cutoff + 10
    tick()
    await until(() => reads === 2 && retries.size === 1, '到期回读应进入下一轮等待')
    payment.reject(Object.assign(new Error('支付超时'), {
      response: { status: 400, data: { code: 40003, message: '订单支付已超时，请重新下单' } }
    }))
    await paying
    await until(() => reads === 3, '支付失败后应回读详情')

    detail.onRefreshStatus()
    await until(() => reads === 4 && retries.size === 1, '等待中的手动刷新应立即回读')
    now += 20001
    for (const resume of [...retries.values()]) resume()
    await delay(0)

    closed = true
    await detail.onRefreshStatus()
    await until(() => detail.order.status === 'CANCELLED', '手动刷新应读到已取消')
    assert.equal(reads, 5)
    assert.equal(retries.size, 0)
    assert.equal(tickers.size, 0)
  })

  await t.test('自动回读让手动翻页先完成', async (subtest) => {
    const requests = []
    const nextPage = deferred()
    let nextPageConfig
    http.defaults.adapter = async (config) => {
      assert.equal(config.url, '/orders')
      requests.push(config.params.page)
      if (config.params.page === 2) {
        nextPageConfig = config
        return nextPage.promise
      }
      return ok(config, { list: [pending(7, now - 5000)], page: 1, total: 21 })
    }
    const list = mount(subtest, listView)
    await until(() => list.orders[0]?.id === 7 && tickers.size === 1, '第 1 页应含到期订单')
    const turnPage = list.load(2)
    await until(() => nextPageConfig, '第 2 页请求应已发出')
    tick()
    nextPage.resolve(ok(nextPageConfig, { list: [pending(9, now + 60000)], page: 2, total: 21 }))
    await turnPage
    assert.deepEqual(requests, [1, 2])
    assert.equal(list.page, 2)
    assert.equal(list.orders[0].id, 9)
  })

  await t.test('演示订单先处理到期，再按状态筛选', async () => {
    now = readClock() + 4 * 60000
    const cancelled = await listOrders({ status: 'CANCELLED' })
    const pendingPage = await listOrders({ status: 'PENDING_PAYMENT' })
    assert.ok(cancelled.list.some(order => order.id === 1 && order.status === 'CANCELLED'))
    assert.equal(pendingPage.list.some(order => order.id === 1), false)
  })
})
