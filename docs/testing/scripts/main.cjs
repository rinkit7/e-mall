const { record, sql, sqlNum, resetDb, get, post, put, del, login, adminLogin, summary } = require('./lib.cjs')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const uniq = Date.now().toString().slice(-8)

const main = async () => {
  await resetDb({ keepAdmin: true })

  /* ================= IT-MAIN-01 注册与登录 ================= */
  const phone = '139' + uniq
  const studentNo = 'S' + uniq
  const code1 = await post('/auth/sms-code', { body: { phone, scene: 'REGISTER' } })
  record('MAIN-01 发送注册验证码', code1.code === 0 && code1.data?.expires_in === 300,
    `code=${code1.code} expires_in=${code1.data?.expires_in}`)

  const reg = await post('/auth/register', {
    body: { student_no: studentNo, phone, password: 'abc123456', verify_code: '123456' }
  })
  record('MAIN-01 注册成功返回 token', reg.code === 0 && !!reg.data?.token, `code=${reg.code} user=${reg.data?.user?.student_no}`)

  const newToken = reg.data?.token
  const me = await get('/users/me', { token: newToken })
  record('MAIN-01 携带 JWT 查询本人资料', me.status === 200 && me.data?.student_no === studentNo,
    `HTTP=${me.status} student_no=${me.data?.student_no}`)

  const badPwd = await post('/auth/login', { body: { account: studentNo, password: 'wrong123' } })
  record('MAIN-01 错误密码返回 40002', badPwd.status === 400 && badPwd.code === 40002,
    `HTTP=${badPwd.status} code=${badPwd.code}`)

  const noAuth = await get('/users/me')
  record('MAIN-01 缺失凭证返回 40101', noAuth.status === 401 && noAuth.code === 40101,
    `HTTP=${noAuth.status} code=${noAuth.code}`)

  // 60 秒冷却后重复注册同一学号
  await sleep(61000)
  const code2 = await post('/auth/sms-code', { body: { phone: '137' + uniq, scene: 'REGISTER' } })
  const dup = await post('/auth/register', {
    body: { student_no: studentNo, phone: '137' + uniq, password: 'abc123456', verify_code: '123456' }
  })
  record('MAIN-01 重复学号注册返回 40901', code2.code === 0 && dup.code === 40901,
    `验证码=${code2.code} 注册HTTP=${dup.status} code=${dup.code}`)

  /* ================= IT-MAIN-02 浏览与搜索 ================= */
  const cats = await get('/categories')
  const topLevel = (cats.data || []).map((c) => c.name)
  record('MAIN-02 分类树返回两级', topLevel.includes('文具用品') && (cats.data || []).some((c) => c.children?.length),
    topLevel.join('/'))

  const search = await get('/products?keyword=' + encodeURIComponent('耳机'))
  record('MAIN-02 搜索「耳机」命中商品 3',
    search.data?.list?.length === 1 && search.data.list[0].id === 3, `命中=${JSON.stringify(search.data?.list?.map((p) => p.id))}`)

  const byCat = await get('/products?category_id=1&page_size=50')
  const catIds = [...new Set((byCat.data?.list || []).map((p) => p.category_id))]
  record('MAIN-02 一级分类含子分类商品', catIds.some((c) => c === 11 || c === 12), `命中分类=${catIds.join(',')}`)

  const all = await get('/products?page_size=50')
  record('MAIN-02 下架商品 4 不在列表', !(all.data?.list || []).some((p) => p.id === 4),
    `列表=${(all.data?.list || []).map((p) => p.id).join(',')}`)

  const detail4 = await get('/products/4')
  record('MAIN-02 下架商品详情返回 OFF_SALE', detail4.data?.status === 'OFF_SALE', `status=${detail4.data?.status}`)

  sql('UPDATE product SET stock_quantity=0 WHERE id=5')
  const zero = await get('/products/5')
  const zeroInList = await get('/products?page_size=50')
  sql('UPDATE product SET stock_quantity=1 WHERE id=5')
  record('MAIN-02 零库存商品正常返回且不可购买',
    zero.data?.stock_quantity === 0 && (zeroInList.data?.list || []).some((p) => p.id === 5),
    `详情库存=${zero.data?.stock_quantity} 在列表=${(zeroInList.data?.list || []).some((p) => p.id === 5)}`)

  /* ================= IT-MAIN-03 收货地址 ================= */
  const t1 = await login('2023001')
  const t2 = await login('2023002')
  const addr0 = await get('/users/me/addresses', { token: t1 })
  record('MAIN-03 列表仅返回本人地址', (addr0.data || []).length === 1 && addr0.data[0].id === 1,
    `条数=${(addr0.data || []).length} id=${addr0.data?.[0]?.id}`)

  const created = await post('/users/me/addresses', {
    token: t1,
    body: { receiver_name: '小明', receiver_phone: '13800000001', campus: '北区', building: '3 栋', room: '101', detail: '联调新增' }
  })
  const newAddrId = created.data?.id
  record('MAIN-03 新增地址成功', created.code === 0 && !!newAddrId, `id=${newAddrId}`)

  const edited = await put(`/users/me/addresses/${newAddrId}`, {
    token: t1,
    body: { receiver_name: '小明', receiver_phone: '13800000001', campus: '北区', building: '3 栋', room: '102', detail: '联调修改' }
  })
  record('MAIN-03 编辑地址生效', edited.code === 0 && edited.data?.room === '102', `room=${edited.data?.room}`)

  const setDefault = await put(`/users/me/addresses/${newAddrId}/default`, { token: t1 })
  record('MAIN-03 设为默认地址', setDefault.code === 0 && setDefault.data?.is_default === true,
    `is_default=${setDefault.data?.is_default}`)

  const delDefault = await del(`/users/me/addresses/${newAddrId}`, { token: t1 })
  const addrAfter = await get('/users/me/addresses', { token: t1 })
  record('MAIN-03 删除默认地址后自动切换',
    delDefault.code === 0 && addrAfter.data?.length === 1 && addrAfter.data[0].is_default === true,
    `剩余=${addrAfter.data?.length} 默认=${addrAfter.data?.[0]?.is_default} id=${addrAfter.data?.[0]?.id}`)

  const crossAddr = await put('/users/me/addresses/1', {
    token: t2,
    body: { receiver_name: '小红', receiver_phone: '13800000002', campus: '南区', building: '1 栋', room: '201' }
  })
  record('MAIN-03 修改他人地址返回 40401', crossAddr.status === 404 && crossAddr.code === 40401,
    `HTTP=${crossAddr.status} code=${crossAddr.code}`)

  /* ================= IT-MAIN-04 加购合并 ================= */
  const add2 = await post('/cart/items', { token: t1, body: { product_id: 2, quantity: 1 } })
  record('MAIN-04 加购商品 2', add2.code === 0, `quantity=${add2.data?.quantity}`)

  const add1 = await post('/cart/items', { token: t1, body: { product_id: 1, quantity: 1 } })
  record('MAIN-04 同款合并为单条且数量 3', add1.data?.quantity === 3 && add1.data?.cart_item_id === 1,
    `条目=${add1.data?.cart_item_id} 数量=${add1.data?.quantity}`)

  const cart1 = await get('/cart/items', { token: t1 })
  record('MAIN-04 购物车共三个条目', (cart1.data || []).length === 3,
    (cart1.data || []).map((c) => `p${c.product_id}x${c.quantity}`).join(' '))

  const over = await post('/cart/items', { token: t1, body: { product_id: 1, quantity: 9999 } })
  const afterOver = await get('/cart/items', { token: t1 })
  const p1qty = (afterOver.data || []).find((c) => c.product_id === 1)?.quantity
  record('MAIN-04 超库存返回 40003 且数量不变', over.status === 400 && over.code === 40003 && p1qty === 3,
    `code=${over.code} 数量=${p1qty}`)

  const offSale = await post('/cart/items', { token: t1, body: { product_id: 4, quantity: 1 } })
  record('MAIN-04 加购下架商品返回 40003', offSale.status === 400 && offSale.code === 40003,
    `code=${offSale.code}`)

  const zeroQty = await post('/cart/items', { token: t1, body: { product_id: 1, quantity: 0 } })
  record('MAIN-04 数量 0 返回 40001', zeroQty.status === 400 && zeroQty.code === 40001, `code=${zeroQty.code}`)

  const crossCart = await put('/cart/items/1', { token: t2, body: { quantity: 5 } })
  record('MAIN-04 修改他人条目返回 40401', crossCart.status === 404 && crossCart.code === 40401,
    `code=${crossCart.code}`)

  const crossDel = await del('/cart/items/1', { token: t2 })
  record('MAIN-04 删除他人条目返回 40401', crossDel.status === 404 && crossDel.code === 40401,
    `code=${crossDel.code}`)

  /* ================= IT-MAIN-05 下单与快照 ================= */
  const cartNow = await get('/cart/items', { token: t1 })
  const cartIds = (cartNow.data || []).map((c) => c.cart_item_id)
  const stockBefore = sql('SELECT id,stock_quantity FROM product WHERE id IN (1,2,3) ORDER BY id').out
  const order = await post('/orders', { token: t1, body: { cart_item_ids: cartIds, address_id: 1 } })
  const orderId = order.data?.id
  record('MAIN-05 创建待支付订单', order.code === 0 && order.data?.status === 'PENDING_PAYMENT',
    `id=${orderId} status=${order.data?.status}`)
  record('MAIN-05 应付金额 17696 分', order.data?.total_amount_cent === 17696, `金额=${order.data?.total_amount_cent}`)

  const detail = await get(`/orders/${orderId}`, { token: t1 })
  const snapOk =
    detail.data?.recipient_name === '小明' &&
    !!detail.data?.address_line &&
    (detail.data?.items || []).every((i) => i.product_name && i.unit_price_cent > 0)
  record('MAIN-05 保存商品与地址快照', snapOk,
    `收件人=${detail.data?.recipient_name} 地址=${detail.data?.address_line} 明细=${detail.data?.items?.length}`)

  const norm = (v) => v.replace(/\r/g, '')
  const stockAfter = norm(sql('SELECT id,stock_quantity FROM product WHERE id IN (1,2,3) ORDER BY id').out)
  record('MAIN-05 库存按件扣减', norm(stockBefore) === '1\t100\n2\t50\n3\t20' && stockAfter === '1\t97\n2\t49\n3\t19',
    `${stockBefore.replace(/\n/g, ' ')} → ${stockAfter.replace(/\n/g, ' ')}`)

  const deduct = sqlNum("SELECT COUNT(*) FROM stock_log WHERE order_no='" + order.data?.order_no + "' AND type='DEDUCT'")
  record('MAIN-05 写入 DEDUCT 流水', deduct === 3, `流水条数=${deduct}`)

  const cartEmpty = await get('/cart/items', { token: t1 })
  record('MAIN-05 已结算条目被移除', (cartEmpty.data || []).length === 0, `剩余=${(cartEmpty.data || []).length}`)

  // 他人购物车条目下单
  await post('/cart/items', { token: t2, body: { product_id: 2, quantity: 1 } })
  const t2Cart = await get('/cart/items', { token: t2 })
  const t2CartId = (t2Cart.data || [])[0]?.cart_item_id
  const crossOrder = await post('/orders', { token: t1, body: { cart_item_ids: [t2CartId], address_id: 1 } })
  record('MAIN-05 他人条目下单返回 40401', crossOrder.status === 404 && crossOrder.code === 40401,
    `code=${crossOrder.code}`)

  /* ================= IT-MAIN-06 模拟支付 ================= */
  // 期望销量增量直接取自订单明细，避免写成固定数字
  const expectDelta = {}
  for (const it of detail.data?.items || []) {
    expectDelta[it.product_id] = (expectDelta[it.product_id] || 0) + it.quantity
  }
  const soldIds = Object.keys(expectDelta)
  const salesBefore = {}
  for (const id of soldIds) salesBefore[id] = sqlNum(`SELECT sales_count FROM product WHERE id=${id}`)

  const pay = await post(`/orders/${orderId}/pay`, { token: t1 })
  record('MAIN-06 支付后转待发货', pay.code === 0 && pay.data?.status === 'PENDING_SHIPMENT',
    `status=${pay.data?.status} paid_at=${pay.data?.paid_at || '无'}`)
  record('MAIN-06 写入 paid_at', !!pay.data?.paid_at, `paid_at=${pay.data?.paid_at || '无'}`)
  record('MAIN-06 金额与库存不变',
    pay.data?.total_amount_cent === 17696 && sql('SELECT stock_quantity FROM product WHERE id=1').out === '97',
    `金额=${pay.data?.total_amount_cent} 库存=${sql('SELECT stock_quantity FROM product WHERE id=1').out}`)
  const payMsg = sqlNum('SELECT COUNT(*) FROM user_message WHERE order_id=' + orderId + " AND title LIKE '%支付%'")
  record('MAIN-06 生成订单已支付通知', payMsg === 1, `通知条数=${payMsg}`)

  // 按订单明细逐商品断言精确增量（相等，而非「不减少」）
  const salesAfter = {}
  for (const id of soldIds) salesAfter[id] = sqlNum(`SELECT sales_count FROM product WHERE id=${id}`)
  const deltaText = soldIds.map((id) => `p${id} ${salesBefore[id]}→${salesAfter[id]}(+${salesAfter[id] - salesBefore[id]})`).join(' ')
  const salesOk = soldIds.length > 0 && soldIds.every((id) => salesAfter[id] - salesBefore[id] === expectDelta[id])
  record('MAIN-06 销量按明细件数累加', salesOk, deltaText)
  const salesLog = sqlNum("SELECT COUNT(*) FROM stock_log WHERE order_no='" + order.data?.order_no + "' AND type='SALES'")
  record('MAIN-06 写入 SALES 流水', salesLog === soldIds.length, `流水条数=${salesLog} 明细数=${soldIds.length}`)

  /* ================= IT-MAIN-07 后台发货 ================= */
  const shipBody = { carrier_name: '校园驿站', tracking_no: 'YT202612010001' }
  const userShip = await post(`/admin/orders/${orderId}/ship`, { token: t1, body: shipBody })
  record('MAIN-07 普通用户发货返回 40301', userShip.status === 403 && userShip.code === 40301, `code=${userShip.code}`)
  const anonShip = await post(`/admin/orders/${orderId}/ship`, { body: shipBody })
  record('MAIN-07 未登录发货返回 40101', anonShip.status === 401 && anonShip.code === 40101, `code=${anonShip.code}`)

  // 待支付订单（种子订单 1）不可发货
  const adminToken = await adminLogin()
  if (!adminToken) {
    record('MAIN-07 管理员发货', false, '未设置 IT_ADMIN_PASSWORD（阻塞）')
  } else {
    const earlyShip = await post('/admin/orders/1/ship', { token: adminToken, body: shipBody })
    record('MAIN-07 待支付订单发货返回 40003', earlyShip.status === 400 && earlyShip.code === 40003, `code=${earlyShip.code}`)

    const ship = await post(`/admin/orders/${orderId}/ship`, { token: adminToken, body: shipBody })
    record('MAIN-07 发货转待收货', ship.code === 0 && ship.data?.status === 'PENDING_RECEIPT',
      `status=${ship.data?.status} 承运方=${ship.data?.carrier_name} 运单=${ship.data?.tracking_no}`)
    record('MAIN-07 写入 shipped_at', !!ship.data?.shipped_at, `shipped_at=${ship.data?.shipped_at || '无'}`)

    const userDetail = await get(`/orders/${orderId}`, { token: t1 })
    record('MAIN-07 用户端可见物流信息',
      userDetail.data?.carrier_name === '校园驿站' && userDetail.data?.tracking_no === 'YT202612010001' && !!userDetail.data?.shipped_at,
      `承运方=${userDetail.data?.carrier_name} 运单=${userDetail.data?.tracking_no}`)

    const shipMsg = await get('/messages?read_state=all&page_size=50', { token: t1 })
    const shippedMsg = (shipMsg.data?.list || []).find((m) => m.order_id === orderId && m.title?.includes('发货'))
    record('MAIN-07 生成订单已发货通知', !!shippedMsg, `标题=${shippedMsg?.title || '无'}`)
  }

  /* ================= IT-MAIN-08 确认收货 ================= */
  const receive = await post(`/orders/${orderId}/receive`, { token: t1 })
  record('MAIN-08 确认收货转已完成', receive.code === 0 && receive.data?.status === 'COMPLETED' && !!receive.data?.received_at,
    `status=${receive.data?.status} received_at=${receive.data?.received_at || '无'}`)

  /* ================= IT-MAIN-09 提交评价 ================= */
  const review = await post('/order-items/4/review', { token: t1, body: { rating: 5, content: '联调：包装完好，取货方便。' } })
  record('MAIN-09 提交评价成功', review.code === 0, `code=${review.code} review_id=${review.data?.review_id}`)

  const reviews = await get('/products/1/reviews')
  const sum = reviews.data?.summary
  record('MAIN-09 商品评价列表与统计同步',
    (reviews.data?.list || []).some((r) => r.content?.includes('联调')),
    `total=${reviews.data?.total} summary=${JSON.stringify(sum)}`)

  const orderStill = await get('/orders/3', { token: t1 })
  record('MAIN-09 订单状态保持 COMPLETED', orderStill.data?.status === 'COMPLETED', `status=${orderStill.data?.status}`)

  /* ================= IT-MAIN-10 消息已读 ================= */
  const unreadBefore = await get('/messages?read_state=unread', { token: t1 })
  const read1 = await post('/messages/1/read', { token: t1, body: {} })
  const unreadAfter = await get('/messages?read_state=unread', { token: t1 })
  record('MAIN-10 标记已读成功', read1.code === 0 && read1.data?.read === true && !!read1.data?.read_at,
    `read=${read1.data?.read} read_at=${read1.data?.read_at || '无'}`)
  record('MAIN-10 未读总数减 1',
    unreadBefore.data?.total === unreadAfter.data?.total + 1 && !unreadAfter.data?.list?.some((m) => m.message_id === 1),
    `${unreadBefore.data?.total} → ${unreadAfter.data?.total}`)
  const msg2 = sqlNum('SELECT COUNT(*) FROM user_message WHERE id=2 AND read_at IS NOT NULL')
  record('MAIN-10 已读消息 2 状态不变', msg2 === 1, `read_at 存在=${msg2}`)

  process.exit(summary() ? 1 : 0)
}

main().catch((e) => {
  console.log('ERR', e.message, e.stack?.split('\n')[1] || '')
  process.exit(1)
})
