const { record, sql, sqlNum, resetDb, get, post, del, login, adminLogin, summary } = require('./lib.cjs')

const reviewCount = () => sqlNum('SELECT COUNT(*) FROM product_review')

const main = async () => {
  await resetDb({ keepAdmin: true })
  const t1 = await login('2023001')
  const t2 = await login('2023002')
  const body = (rating, content) => ({ rating, content })

  /* ================= IT-REV-01 未收货限制 ================= */
  const anon = await post('/order-items/1/review', { body: body(5, '未登录评价') })
  record('REV-01 未登录提交评价返回 40101', anon.status === 401 && anon.code === 40101,
    `HTTP=${anon.status} code=${anon.code}`)

  const before1 = reviewCount()
  const unpaid = await post('/order-items/1/review', { token: t1, body: body(5, '待支付订单评价') })
  record('REV-01 待支付明细评价返回 40003', unpaid.status === 400 && unpaid.code === 40003, `code=${unpaid.code}`)
  record('REV-01 未新增评价记录', reviewCount() === before1, `评价数=${reviewCount()}`)

  /* ================= IT-REV-02 重复评价限制 ================= */
  const origin = sql('SELECT rating,content,created_at FROM product_review WHERE order_item_id=3').out
  const before2 = reviewCount()
  const dup = await post('/order-items/3/review', { token: t2, body: body(3, '重复评价尝试') })
  const after2 = sql('SELECT rating,content,created_at FROM product_review WHERE order_item_id=3').out
  record('REV-02 重复评价返回 40003', dup.status === 400 && dup.code === 40003, `code=${dup.code}`)
  record('REV-02 原评价与总数不变', origin === after2 && reviewCount() === before2,
    `评价数=${before2}→${reviewCount()} 内容一致=${origin === after2}`)

  /* ================= IT-REV-03 订单归属隔离 ================= */
  const before3 = reviewCount()
  const cross = await post('/order-items/3/review', { token: t1, body: body(5, '越权评价') })
  const missing = await post('/order-items/99999/review', { token: t1, body: body(5, '不存在明细') })
  record('REV-03 他人明细返回 40401', cross.status === 404 && cross.code === 40401, `code=${cross.code}`)
  record('REV-03 不存在明细返回 40401', missing.status === 404 && missing.code === 40401, `code=${missing.code}`)
  record('REV-03 未新增评价记录', reviewCount() === before3, `评价数=${before3}→${reviewCount()}`)

  /* ================= IT-REV-04 参数边界校验 ================= */
  const cases = [
    ['缺失评分', { content: '只有正文' }],
    ['评分 0', body(0, '评分越界')],
    ['评分 6', body(6, '评分越界')],
    ['空白正文', body(5, '   ')],
    ['正文 501 字符', body(5, '字'.repeat(501))]
  ]
  for (const [label, payload] of cases) {
    const r = await post('/order-items/1/review', { token: t1, body: payload })
    record(`REV-04 ${label} 返回 40001`, r.status === 400 && r.code === 40001, `code=${r.code}`)
  }
  for (const rating of [1, 5]) {
    const r = await post('/order-items/1/review', { token: t1, body: body(rating, '边界评分') })
    record(`REV-04 评分 ${rating} 通过校验后返回 40003`, r.status === 400 && r.code === 40003, `code=${r.code}`)
  }

  /* ================= IT-REV-05 列表与筛选 ================= */
  const list2 = await get('/products/2/reviews')
  record('REV-05 商品 2 返回 1 条 5 分评价',
    list2.data?.total === 1 && list2.data?.list?.length === 1 && list2.data.list[0].rating === 5,
    `total=${list2.data?.total} rating=${list2.data?.list?.[0]?.rating}`)

  const filtered = await get('/products/2/reviews?rating=4')
  record('REV-05 rating=4 过滤后列表为空而统计全量',
    filtered.data?.list?.length === 0 && filtered.data?.total === 0 && filtered.data?.summary?.review_count === 1,
    `list=${filtered.data?.list?.length} total=${filtered.data?.total} summary=${JSON.stringify(filtered.data?.summary)}`)

  const overPage = await get('/products/2/reviews?page=9&page_size=10')
  record('REV-05 超页查询返回空列表', (overPage.data?.list || []).length === 0, `list=${overPage.data?.list?.length}`)

  const p3 = await get('/products/3/reviews')
  record('REV-05 无评价商品返回空列表', p3.code === 0 && (p3.data?.list || []).length === 0, `list=${p3.data?.list?.length}`)

  const ghost = await get('/products/99999/reviews')
  record('REV-05 不存在商品返回 40401', ghost.status === 404 && ghost.code === 40401, `code=${ghost.code}`)

  const badPage = await get('/products/2/reviews?page=0')
  const badSize = await get('/products/2/reviews?page_size=51')
  record('REV-05 非法分页返回 40001', badPage.code === 40001 && badSize.code === 40001,
    `page=0→${badPage.code} page_size=51→${badSize.code}`)

  /* ================= IT-MSG-01 接收人隔离 ================= */
  const m2 = await get('/messages', { token: t2 })
  const m2ids = (m2.data?.list || []).map((m) => m.message_id)
  record('MSG-01 小红仅见自己的消息', m2ids.length === 2 && m2ids.every((id) => id === 3 || id === 4), `消息=${m2ids.join(',')}`)

  const crossRead = await post('/messages/1/read', { token: t2, body: {} })
  const m1After = sql('SELECT read_at FROM user_message WHERE id=1').out
  const unread1 = await get('/messages?read_state=unread', { token: t1 })
  record('MSG-01 标记他人消息返回 40401', crossRead.status === 404 && crossRead.code === 40401, `code=${crossRead.code}`)
  record('MSG-01 小明消息状态与未读数不变', m1After === 'NULL' && unread1.data?.total === 1,
    `read_at=${m1After || '空'} 未读=${unread1.data?.total}`)

  /* ================= IT-MSG-02 分页与过滤 ================= */
  const allMsg = await get('/messages?read_state=all', { token: t1 })
  const unreadMsg = await get('/messages?read_state=unread', { token: t1 })
  const readMsg = await get('/messages?read_state=read', { token: t1 })
  record('MSG-02 all/unread/read 分别返回 2/1/1',
    allMsg.data?.total === 2 && unreadMsg.data?.total === 1 && readMsg.data?.total === 1,
    `${allMsg.data?.total}/${unreadMsg.data?.total}/${readMsg.data?.total}`)

  const badState = await get('/messages?read_state=archived', { token: t1 })
  const badPageMsg = await get('/messages?page=0', { token: t1 })
  const badSizeMsg = await get('/messages?page_size=51', { token: t1 })
  record('MSG-02 非法参数返回 40001',
    badState.code === 40001 && badPageMsg.code === 40001 && badSizeMsg.code === 40001,
    `state=${badState.code} page=${badPageMsg.code} size=${badSizeMsg.code}`)

  /* ================= IT-MSG-03 幂等标记已读 ================= */
  const r1 = await post('/messages/1/read', { token: t1, body: {} })
  const createdAt1 = sql('SELECT created_at FROM user_message WHERE id=1').out
  await new Promise((r) => setTimeout(r, 1100))
  const r2 = await post('/messages/1/read', { token: t1, body: {} })
  const createdAt2 = sql('SELECT created_at FROM user_message WHERE id=1').out
  const unreadAfter = await get('/messages?read_state=unread', { token: t1 })
  record('MSG-03 两次 read_at 完全一致',
    r1.data?.read_at && r1.data?.read_at === r2.data?.read_at, `read_at=${r1.data?.read_at}`)
  record('MSG-03 created_at 不变', createdAt1 === createdAt2, `created_at=${createdAt2}`)
  record('MSG-03 未读总数仅减少一次', unreadAfter.data?.total === 0, `未读=${unreadAfter.data?.total}`)

  /* ================= IT-MSG-04 交易事件触发 ================= */
  const cartIds = ((await get('/cart/items', { token: t1 })).data || []).map((c) => c.cart_item_id)
  const order = await post('/orders', { token: t1, body: { cart_item_ids: cartIds, address_id: 1 } })
  const msgBeforePay = sqlNum('SELECT COUNT(*) FROM user_message')
  await post(`/orders/${order.data.id}/pay`, { token: t1 })
  const payMsg = sql(`SELECT recipient_user_id,order_id,title FROM user_message WHERE order_id=${order.data.id} AND title LIKE '%支付%'`).out
  record('MSG-04 支付生成通知并关联订单',
    !!payMsg && payMsg.split('\t')[0] === '1',
    `记录=${payMsg.replace(/\t/g, ' | ') || '无'}`)
  const msgAfterPay = sqlNum('SELECT COUNT(*) FROM user_message')
  await new Promise((r) => setTimeout(r, 1100))
  await post(`/orders/${order.data.id}/pay`, { token: t1 })
  const msgAfterPay2 = sqlNum('SELECT COUNT(*) FROM user_message')
  record('MSG-04 重复支付不产生重复通知',
    msgAfterPay === msgBeforePay + 1 && msgAfterPay2 === msgAfterPay,
    `${msgBeforePay} → ${msgAfterPay} → ${msgAfterPay2}`)

  // 发货事件：正文需带承运方与运单号，重复发货不重复通知
  const adm = await adminLogin()
  const shipBody = { carrier_name: '校园驿站', tracking_no: 'YT-MSG04' }
  if (!adm) {
    record('MSG-04 发货通知', false, '未设置 IT_ADMIN_PASSWORD（阻塞）')
  } else {
    const msgBeforeShip = sqlNum('SELECT COUNT(*) FROM user_message')
    await post(`/admin/orders/${order.data.id}/ship`, { token: adm, body: shipBody })
    const shipMsg = sql(
      `SELECT recipient_user_id,order_id,title,content FROM user_message WHERE order_id=${order.data.id} AND title LIKE '%发货%'`
    ).out
    const parts = shipMsg ? shipMsg.split('\t') : []
    record('MSG-04 发货生成通知并关联订单', parts.length >= 4 && parts[0] === '1' && parts[1] === String(order.data.id),
      `记录=${parts.slice(0, 3).join(' | ') || '无'}`)
    record('MSG-04 发货通知正文含承运方与运单号',
      shipMsg.includes('校园驿站') && shipMsg.includes('YT-MSG04'),
      parts[3] ? parts[3].slice(0, 60) : '无正文')
    await new Promise((r) => setTimeout(r, 1100))
    await post(`/admin/orders/${order.data.id}/ship`, { token: adm, body: shipBody })
    const msgAfterShip2 = sqlNum('SELECT COUNT(*) FROM user_message')
    record('MSG-04 重复发货不产生重复通知',
      msgAfterShip2 === msgBeforeShip + 1, `${msgBeforeShip} → ${msgAfterShip2}`)
  }

  process.exit(summary() ? 1 : 0)
}

main().catch((e) => {
  console.log('ERR', e.message)
  process.exit(1)
})
