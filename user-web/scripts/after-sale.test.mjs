import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { createRenderer, h, nextTick, reactive, ssrContextKey } from 'vue'
import { routeLocationKey, routerKey } from 'vue-router'

async function setup(t, useMock) {
  const previousSetting = process.env.VITE_USE_MOCK
  process.env.VITE_USE_MOCK = String(useMock)
  t.after(() => {
    if (previousSetting === undefined) delete process.env.VITE_USE_MOCK
    else process.env.VITE_USE_MOCK = previousSetting
  })

  const storage = new Map()
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value))
    }
  })
  t.after(() => {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage)
    else delete globalThis.localStorage
  })

  const vite = await createServer({
    root: fileURLToPath(new URL('../', import.meta.url)),
    appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false }
  })
  t.after(() => vite.close())

  const { default: http, setToken } = await vite.ssrLoadModule('/src/api/http.js')
  const { usingMock, mockReason } = await vite.ssrLoadModule('/src/api/adapter.js')
  const { createAfterSale } = await vite.ssrLoadModule('/src/api/order.js')
  const { listAfterSales, listOrders } = await vite.ssrLoadModule('/src/mock/service.js')
  setToken('after-sale-test-session')

  const { list } = await listOrders()
  const order = list.find((item) => item.status === 'COMPLETED' && !item.after_sale)
  assert.ok(order, '测试夹具须有一笔已完成且未申请售后的演示订单')

  const requests = []
  function respondWithNotFound(message) {
    http.defaults.adapter = async ({ method, url }) => {
      requests.push([method, url])
      throw Object.assign(new Error('模拟后端响应'), {
        response: { status: 404, data: { code: 40401, message, data: null } }
      })
    }
  }

  return {
    vite, http,
    createAfterSale, listAfterSales, mockReason, respondWithNotFound, requests, usingMock,
    payload: { order_id: order.id, reason: '售后回归测试' }
  }
}

test('开启降级时区分订单不可访问和售后路由缺失', async (t) => {
  const fixture = await setup(t, true)
  const { createAfterSale, listAfterSales, mockReason, payload, requests, respondWithNotFound, usingMock } = fixture

  await t.test('订单不存在的 40401 原样返回且没有新增 Mock 记录', async () => {
    respondWithNotFound('订单不存在')
    await assert.rejects(createAfterSale(payload), {
      code: 40401, httpStatus: 404, message: '订单不存在'
    })
    assert.equal(usingMock.value, false)
    assert.equal(mockReason.value, '')
    assert.equal((await listAfterSales()).list.some((record) => record.order_id === payload.order_id), false)
  })

  await t.test('缺少原始文案的 40401 仍作为业务错误处理', async () => {
    respondWithNotFound(undefined)
    await assert.rejects(createAfterSale(payload), {
      code: 40401, httpStatus: 404, message: '资源不存在'
    })
    assert.equal(usingMock.value, false)
  })

  await t.test('后端的缺路由 40401 可降级到 Mock 并返回待审核记录', async () => {
    respondWithNotFound('资源不存在')
    const result = await createAfterSale(payload)
    assert.equal(result.order_id, payload.order_id)
    assert.equal(result.status, 'PENDING')
    assert.equal(usingMock.value, true)
    assert.match(mockReason.value, /接口未就绪/)
  })

  assert.deepEqual(requests, Array.from({ length: 3 }, () => ['post', '/after-sales']))
})

test('关闭降级时缺路由的 40401 原样返回', async (t) => {
  const { createAfterSale, payload, requests, respondWithNotFound, usingMock } = await setup(t, false)
  respondWithNotFound('资源不存在')
  await assert.rejects(createAfterSale(payload), {
    code: 40401, httpStatus: 404, message: '资源不存在'
  })
  assert.equal(usingMock.value, false)
  assert.deepEqual(requests, [['post', '/after-sales']])
})

const renderer = createRenderer({
  createComment: () => ({}),
  insert() {},
  remove() {},
  parentNode: () => null,
  nextSibling: () => null
})

async function mountView(t, vite, name, route, router) {
  const { default: view } = await vite.ssrLoadModule(`/src/views/${name}.vue`)
  const vnode = h({ ...view, render: () => null })
  const app = renderer.createApp({ render: () => vnode })
  app.provide(ssrContextKey, {})
  app.provide(routeLocationKey, route)
  app.provide(routerKey, router)
  app.mount({})
  t.after(() => app.unmount())
  return vnode.component.setupState
}

async function waitFor(condition) {
  for (let i = 0; i < 100; i++) {
    if (condition()) return
    await delay(20)
  }
  assert.fail('页面数据未在 2 秒内加载完成')
}

test('订单详情入口只向对应订单提交售后', async (t) => {
  const { vite, http, payload, listAfterSales } = await setup(t, true)
  const requests = []
  const submissions = []
  const orders = Array.from({ length: 51 }, (_, index) => ({
    id: 51 - index,
    order_no: `ORDER-${51 - index}`,
    status: 'COMPLETED',
    after_sale: null
  }))
  const oldest = orders.at(-1)
  const records = []
  let detailUnavailable = false
  let submitUnavailable = false
  const history = { state: {} }
  const saleRoute = reactive({ query: {} })
  const router = {
    options: { history },
    push({ name, query, state }) {
      assert.equal(name, 'aftersale')
      history.state = state
      saleRoute.query = { order_id: String(query.order_id) }
    }
  }

  function reject(status, code, message) {
    throw Object.assign(new Error(message), { response: { status, data: { code, message } } })
  }

  http.defaults.adapter = async (config) => {
    const { url, method } = config
    requests.push([method, url])
    let data
    if (url.startsWith('/orders/')) {
      if (detailUnavailable) reject(503, 50001, '服务不可用')
      data = orders.find((order) => order.id === Number(url.split('/').at(-1)))
      if (!data) reject(404, 40401, '订单不存在')
      data = { ...data }
    } else if (url === '/orders') {
      data = { list: orders.slice(0, 50), total: orders.length }
    } else if (url === '/after-sales' && method === 'post') {
      if (submitUnavailable) reject(404, 40401, '资源不存在')
      const application = JSON.parse(config.data)
      submissions.push(application)
      data = { ...application, id: 1, status: 'PENDING', order_no: oldest.order_no }
      oldest.after_sale = data
      records.push(data)
    } else {
      assert.equal(url, '/after-sales')
      data = { list: [...records] }
    }
    return { config, status: 200, data: { code: 0, message: 'OK', data } }
  }

  const detailRoute = { params: { id: String(oldest.id) } }
  const detail = await mountView(t, vite, 'OrderDetailView', detailRoute, router)
  await waitFor(() => detail.order)
  assert.equal(detail.canAfterSale, true)
  detail.openAfterSale()
  assert.deepEqual(saleRoute.query, { order_id: '1' })
  assert.equal(history.state.afterSaleOrderIsDemo, false)
  const sale = await mountView(t, vite, 'AfterSaleView', saleRoute, router)
  await waitFor(() => !sale.loading)

  await t.test('第 51 笔订单正确预选，提交后入口消失', async () => {
    assert.deepEqual(sale.availableOrders.map((order) => order.id), [oldest.id])
    assert.equal(sale.orderId, oldest.id)
    assert.equal(requests.some(([, url]) => url === '/orders'), false)
    sale.reason = ' 售后回归测试 '
    await sale.submit()
    assert.deepEqual(submissions, [{ order_id: oldest.id, reason: '售后回归测试' }])
    assert.equal(sale.records[0].status, 'PENDING')
    assert.equal(sale.orderId, null)
    await detail.load()
    assert.equal(detail.canAfterSale, false)
  })

  async function openTarget(rawId) {
    saleRoute.query = { order_id: rawId }
    await nextTick()
    await waitFor(() => !sale.loading)
  }

  await t.test('订单不存在、格式不合法或未完成时阻止提交', async () => {
    orders[0].status = 'PENDING_PAYMENT'
    for (const rawId of ['999', '1e2', '51']) {
      await openTarget(rawId)
      assert.ok(sale.orderLoadError)
      assert.equal(sale.orderId, null)
      sale.reason = '不能提交'
      await sale.submit()
    }
    assert.equal(requests.filter(([method]) => method === 'post').length, 1)
    assert.equal(requests.some(([, url]) => url === '/orders'), false)
  })

  await t.test('真实订单不会改用同 ID 的演示订单或写入演示售后', async () => {
    detailUnavailable = true
    await openTarget(String(payload.order_id))
    assert.match(sale.orderLoadError, /订单数据来源已变化/)
    assert.equal(sale.orderId, null)
    detailUnavailable = false

    submitUnavailable = true
    await openTarget(String(payload.order_id + 1))
    await openTarget(String(payload.order_id))
    assert.equal(sale.orderId, payload.order_id)
    sale.reason = '真实接口不可用'
    await sale.submit()
    assert.equal((await listAfterSales()).list.some((record) => record.order_id === payload.order_id), false)
    assert.equal(submissions.length, 1)
  })

  await t.test('演示订单提交后可查询对应的演示售后', async () => {
    await openTarget('999')
    detailUnavailable = true
    history.state = { afterSaleOrderIsDemo: true }
    await openTarget(String(payload.order_id))
    assert.equal(sale.orderId, payload.order_id)
    sale.reason = '演示订单'
    const realPostCount = requests.filter(([method]) => method === 'post').length
    await sale.submit()
    assert.equal(requests.filter(([method]) => method === 'post').length, realPostCount)
    assert.equal(sale.records.find((record) => record.order_id === payload.order_id)?.status, 'PENDING')
    assert.equal(sale.orderId, null)
  })
})
