import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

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
