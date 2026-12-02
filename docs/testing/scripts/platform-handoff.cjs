const {
  adminLogin, del, get, login, post, put, record, resetDb, sql, sqlNum, summary, verifyApiTargetsSqlDb,
} = require('./lib.cjs')

const product = '/admin/products/2'
const stockLogs = product + '/stock-logs'
const overview = '/admin/stats/overview'

async function verifyDashboard(token) {
  const baseline = await get(overview, { token })
  if (baseline.code !== 0 || !Number.isSafeInteger(baseline.data?.today_sales_amount_cent) ||
      !Number.isSafeInteger(baseline.data?.today_order_count)) {
    throw new Error('管理端总览缺少有效的交易统计字段。')
  }
  sql(`
    SET @today = DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR));
    INSERT INTO orders (order_no,user_id,status,total_amount_cent,recipient_name,recipient_phone,address_line,created_at,paid_at) VALUES
      ('IT-DASH-CROSS-DAY', 1, 'PENDING_SHIPMENT', 2198, '统计用例', '13800000000', '测试地址', DATE_SUB(@today, INTERVAL 1 MINUTE), @today),
      ('IT-DASH-CANCELLED', 1, 'CANCELLED', 1000, '统计用例', '13800000000', '测试地址', @today, NULL),
      ('IT-DASH-REFUNDED', 1, 'COMPLETED', 599, '统计用例', '13800000000', '测试地址', @today, @today),
      ('IT-DASH-TOMORROW', 1, 'PENDING_SHIPMENT', 5000, '统计用例', '13800000000', '测试地址',
          DATE_ADD(@today, INTERVAL 1 DAY), DATE_ADD(@today, INTERVAL 1 DAY));
    INSERT INTO after_sale_request (order_id,reason,status,refunded_amount_cent,created_at,resolved_at)
      SELECT id, '统计退款用例', 'REFUNDED', 599, @today, @today
      FROM orders WHERE order_no = 'IT-DASH-REFUNDED';
  `)
  const result = await get(overview, { token })
  const newSales = result.data?.today_sales_amount_cent - baseline.data.today_sales_amount_cent
  const newOrders = result.data?.today_order_count - baseline.data.today_order_count
  record('ADMIN-01 销售额按支付日统计，保留支付总额并排除次日', result.code === 0 && newSales === 2797, `差值=${newSales} 分`)
  record('ADMIN-01 订单数按创建日统计，包含当日取消订单', result.code === 0 && newOrders === 2, `差值=${newOrders} 笔`)
}

async function verifyInventory(admin, buyer) {
  const invalidAuth = await Promise.all([get(stockLogs), get(stockLogs, { token: buyer })])
  record('ADMIN-04 普通用户无法查询管理端库存流水',
    invalidAuth[0].status === 401 && invalidAuth[0].code === 40101 &&
    invalidAuth[1].status === 403 && invalidAuth[1].code === 40301)

  const list = (suffix = '') => get(stockLogs + suffix, { token: admin })
  const invalid = await Promise.all([list('?type=OTHER'), list('?page=0'), list('?page_size=51')])
  record('ADMIN-04 流水类型与分页合法性校验',
    invalid.every((reply) => reply.status === 400 && reply.code === 40001))

  const empty = await list()
  record('ADMIN-04 无流水时返回空页',
    empty.code === 0 && empty.data?.total === 0 && empty.data.list.length === 0)

  const initial = sqlNum('SELECT stock_quantity FROM product WHERE id=2')
  const adjust = (quantity) => put(product + '/stock', { token: admin, body: { stock_quantity: quantity } })
  const adjusted = await Promise.all([adjust(initial + 3), adjust(initial + 7)])
  const current = sqlNum('SELECT stock_quantity FROM product WHERE id=2')
  const adjustPage = await list('?type=ADJUST&page_size=1')
  const second = await list('?type=ADJUST&page=2&page_size=1')
  const adjustRows = [adjustPage.data?.list?.[0], second.data?.list?.[0]]
  record('ADMIN-04 并发调库的两笔差值等于实际库存净变动',
    adjusted.every((reply) => reply.code === 0) &&
    adjustPage.data?.total === 2 && second.data?.total === 2 &&
    adjustRows.every((row) => row?.product_id === 2 && row.type === 'ADJUST' &&
      row.quantity === row.stock_delta && row.created_at?.endsWith('+08:00')) &&
    adjustRows[0].id > adjustRows[1].id &&
    adjustRows[0].stock_delta + adjustRows[1].stock_delta === current - initial,
  `实际变动=${current - initial}，流水=${adjustRows.map((row) => row?.stock_delta).join(',')}`)

  await adjust(current)
  const over = await list('?type=ADJUST&page=3&page_size=1')
  record('ADMIN-04 同值调库不新增流水，超页保留总数',
    over.code === 0 && over.data?.total === 2 && over.data.list.length === 0)

  await post('/cart/items', { token: buyer, body: { product_id: 2, quantity: 1 } })
  const cart = await get('/cart/items', { token: buyer })
  const ids = cart.data?.map((item) => item.cart_item_id)
  const cancelled = await post('/orders', { token: buyer, body: { cart_item_ids: ids, address_id: 1 } })
  if (cancelled.code !== 0) throw new Error('流水用例无法创建待取消订单')
  const cancel = await post(`/orders/${cancelled.data.id}/cancel`, { token: buyer })
  const added = await post('/cart/items', { token: buyer, body: { product_id: 2, quantity: 1 } })
  const placed = await post('/orders', {
    token: buyer, body: { cart_item_ids: [added.data?.cart_item_id], address_id: 1 },
  })
  if (placed.code !== 0) throw new Error('流水用例无法创建待支付订单')
  const pay = await post(`/orders/${placed.data.id}/pay`, { token: buyer })
  const all = await list('?page_size=50')
  const events = all.data?.list ?? []
  record('ADMIN-04 下单、取消和支付的流水展示正确库存变动',
    cancel.code === 0 && pay.code === 0 && all.code === 0 &&
    events.some((row) => row.type === 'DEDUCT' && row.stock_delta === -row.quantity) &&
    events.some((row) => row.type === 'RELEASE' && row.stock_delta === row.quantity) &&
    events.some((row) => row.type === 'SALES' && row.quantity === 1 && row.stock_delta === 0))

  const off = await put(product + '/status', { token: admin, body: { status: 'OFF_SALE' } })
  const imageCount = sqlNum('SELECT COUNT(*) FROM product_image WHERE product_id=2')
  const removed = await del(product, { token: admin })
  record('ADMIN-04 被订单引用的下架商品删除返回业务错误并保留数据',
    off.code === 0 && removed.status === 400 && removed.code === 40003 &&
    sqlNum('SELECT COUNT(*) FROM product WHERE id=2') === 1 &&
    sqlNum('SELECT COUNT(*) FROM product_image WHERE product_id=2') === imageCount)
}

async function main() {
  await resetDb({ keepAdmin: true })
  await verifyApiTargetsSqlDb()
  const [admin, buyer] = await Promise.all([adminLogin(), login('2023001')])
  if (!admin || !buyer) throw new Error('请配置验收库管理员并导入种子数据')
  await verifyDashboard(admin)
  await verifyInventory(admin, buyer)
  process.exitCode = summary('平台接手集成验收') ? 1 : 0
}

main().catch((error) => {
  console.error('[IT-PLATFORM]', error.message)
  process.exitCode = 1
})
