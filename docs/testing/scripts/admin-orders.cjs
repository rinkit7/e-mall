const { record, get, login, adminLogin, sql, summary } = require('./lib.cjs')

const orders = '/admin/orders'

async function main() {
  const adminToken = await adminLogin()
  if (!adminToken) {
    throw new Error('管理员登录失败，请核对 IT_ADMIN_USER、IT_ADMIN_PASSWORD 和后端初始化结果。')
  }
  const buyerToken = await login('2023001')
  if (!buyerToken) {
    throw new Error('种子用户登录失败，请确认后端连接了已导入 seed.sql 的独立测试库。')
  }

  const checkPage = async (label, params, expectedIds, total, page = 1, pageSize = 10) => {
    const query = new URLSearchParams({ ...params, page, page_size: pageSize })
    const result = await get(`${orders}?${query}`, { token: adminToken })
    const data = result.data
    const list = Array.isArray(data?.list) ? data.list : null
    const ids = list?.map((order) => order.id)
    const userIds = list?.map((order) => order.user_id)
    const ownersMatch = userIds?.every((id) =>
      Number.isInteger(id) && id > 0 && (params.user_id === undefined || id === params.user_id))
    record(`ADMIN-07 ${label}`,
      result.status === 200 && result.code === 0 && ids?.join(',') === expectedIds.join(',') && ownersMatch &&
      data.total === total && data.page === page && data.page_size === pageSize,
      `HTTP=${result.status} code=${result.code} total=${data?.total} page=${data?.page} size=${data?.page_size} ids=${JSON.stringify(ids)} user_ids=${JSON.stringify(userIds)}`)
  }

  // 分页断言用种子订单号限定范围，收货人可能同时匹配后来创建的订单。
  const checkRecipientSearch = async (label, params, condition) => {
    const actual = sql(`SELECT id FROM orders WHERE ${condition} ORDER BY created_at DESC, id DESC`).out
    const expected = actual ? actual.split(/\r?\n/).map(Number) : []
    await checkPage(label, params, expected.slice(0, 10), expected.length)
  }

  const seed = { keyword: 'EM2026112' }
  await checkPage('跨用户分页与时间倒序', seed, [3, 2], 3, 1, 2)
  await checkPage('第二页保留总数', seed, [1], 3, 2, 2)
  await checkPage('超出页数返回空列表', seed, [], 3, 3, 2)
  await checkPage('订单号片段搜索去除空白', { keyword: ' 11210002 ' }, [2], 1)
  await checkRecipientSearch('收货人姓名片段搜索', { keyword: '小' }, "recipient_name LIKE '%小%'")
  await checkRecipientSearch('状态与收货人筛选同时生效', { keyword: '明', status: 'COMPLETED' },
    "recipient_name LIKE '%明%' AND status = 'COMPLETED'")
  await checkPage('状态与订单号筛选同时生效', { keyword: '11210002', status: 'PENDING_PAYMENT' }, [], 0)
  await checkPage('待支付状态筛选排除已完成订单', { ...seed, status: 'PENDING_PAYMENT' }, [1], 1)
  await checkPage('按下单用户筛选', { ...seed, user_id: 1 }, [3, 1], 2)
  await checkPage('按下单用户与状态筛选', { ...seed, user_id: 1, status: 'COMPLETED' }, [3], 1)
  await checkPage('订单号命中其他用户时返回空页', { keyword: '11210002', user_id: 1 }, [], 0)

  const firstOrder = await get(`${orders}/1`, { token: adminToken })
  const first = firstOrder.data
  record('ADMIN-07 小明订单的下单快照',
    firstOrder.status === 200 && firstOrder.code === 0 && first?.id === 1 && first.user_id === 1 &&
    first.order_no === 'EM202611200001' && first.recipient_name === '小明' &&
    first.recipient_phone === '13800000001' && first.address_line === '南区宿舍 6 栋 302' &&
    first.status === 'PENDING_PAYMENT' && first.total_amount_cent === 15498 &&
    first.tracking_no === null && Array.isArray(first.items) && first.items.length === 2 && first.items.some((item) =>
      item.id === 1 && item.product_id === 1 && item.product_name === '中性笔 12 支装' &&
      item.unit_price_cent === 1299 && item.quantity === 2 && item.reviewed === false),
    `HTTP=${firstOrder.status} user_id=${first?.user_id} status=${first?.status} amount=${first?.total_amount_cent} items=${first?.items?.length}`)

  const secondOrder = await get(`${orders}/2`, { token: adminToken })
  const second = secondOrder.data
  record('ADMIN-07 小红订单的商品和物流快照',
    secondOrder.status === 200 && secondOrder.code === 0 && second?.id === 2 && second.user_id === 2 &&
    second.order_no === 'EM202611210002' && second.recipient_name === '小红' &&
    second.address_line === '北区宿舍 3 栋 108' && second.status === 'COMPLETED' &&
    second.total_amount_cent === 899 && second.carrier_name === '校园驿站' &&
    second.tracking_no === 'SD20261122000012' && Array.isArray(second.items) && second.items.length === 1 &&
    second.items[0].id === 3 && second.items[0].product_name === 'B5 笔记本 3 本装' &&
    second.items[0].unit_price_cent === 899 && second.items[0].quantity === 1 && second.items[0].reviewed === true,
    `HTTP=${secondOrder.status} user_id=${second?.user_id} status=${second?.status} amount=${second?.total_amount_cent} items=${second?.items?.length}`)

  const errors = [
    ['普通用户查询列表', orders, buyerToken, 403, 40301],
    ['普通用户查询本人订单详情', `${orders}/1`, buyerToken, 403, 40301],
    ['未登录查询列表', orders, undefined, 401, 40101],
    ['未登录查询详情', `${orders}/1`, undefined, 401, 40101],
    ['管理员查询不存在的订单', `${orders}/999999999`, adminToken, 404, 40401],
    ['页码小于 1', `${orders}?page=0`, adminToken, 400, 40001],
    ['每页超过 50 条', `${orders}?page_size=51`, adminToken, 400, 40001],
    ['未知订单状态', `${orders}?status=UNKNOWN`, adminToken, 400, 40001],
    ['用户 ID 小于 1', `${orders}?user_id=0`, adminToken, 400, 40001]
  ]
  for (const [label, path, token, http, code] of errors) {
    const result = await get(path, { token })
    record(`ADMIN-07 ${label}`, result.status === http && result.code === code,
      `HTTP=${result.status} code=${result.code}`)
  }

  process.exitCode = summary('IT-ADMIN-07 管理端订单查询') ? 1 : 0
}

main().catch((error) => {
  console.error(`[IT-ADMIN-07] ${error.message}`)
  process.exitCode = 1
})
