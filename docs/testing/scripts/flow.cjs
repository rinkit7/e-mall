const { record, sql, sqlNum, resetDb, get, post, put, del, login, adminLogin, summary } = require('./lib.cjs')

const stockOf = (id) => sqlNum(`SELECT stock_quantity FROM product WHERE id=${id}`)
const orderCount = () => sqlNum('SELECT COUNT(*) FROM orders')
const cartOf = async (t) => (await get('/cart/items', { token: t })).data || []

async function clearCart(t) {
  for (const c of await cartOf(t)) await del(`/cart/items/${c.cart_item_id}`, { token: t })
}

const main = async () => {
  /* ================= IT-STOCK-01 库存不足 ================= */
  await resetDb({ keepAdmin: true })
  let t1 = await login('2023001')
  const overAdd = await post('/cart/items', { token: t1, body: { product_id: 5, quantity: 2 } })
  record('STOCK-01 超库存加购返回 40003', overAdd.status === 400 && overAdd.code === 40003, `code=${overAdd.code}`)

  const okAdd = await post('/cart/items', { token: t1, body: { product_id: 5, quantity: 1 } })
  record('STOCK-01 库存内加购成功', okAdd.code === 0 && okAdd.data?.quantity === 1, `quantity=${okAdd.data?.quantity}`)

  await clearCart(t1)
  await post('/cart/items', { token: t1, body: { product_id: 5, quantity: 1 } })
  sql('UPDATE product SET stock_quantity=0 WHERE id=5')
  const before = orderCount()
  const cartIds = (await cartOf(t1)).map((c) => c.cart_item_id)
  const failOrder = await post('/orders', { token: t1, body: { cart_item_ids: cartIds, address_id: 1 } })
  const stillInCart = (await cartOf(t1)).length
  record('STOCK-01 零库存下单返回 40003', failOrder.status === 400 && failOrder.code === 40003,
    `code=${failOrder.code} 购物车保留=${stillInCart} 订单数不变=${orderCount() === before}`)

  sql('UPDATE product SET stock_quantity=1 WHERE id=5')
  const okOrder = await post('/orders', { token: t1, body: { cart_item_ids: cartIds, address_id: 1 } })
  record('STOCK-01 恢复库存后下单成功且库存归零',
    okOrder.code === 0 && stockOf(5) === 0, `订单=${okOrder.data?.id} 库存=${stockOf(5)}`)

  /* ================= IT-STOCK-02 并发防超卖 ================= */
  await resetDb({ keepAdmin: true })
  t1 = await login('2023001')
  const t2 = await login('2023002')
  await clearCart(t1)
  await clearCart(t2)
  await post('/cart/items', { token: t1, body: { product_id: 5, quantity: 1 } })
  await post('/cart/items', { token: t2, body: { product_id: 5, quantity: 1 } })
  const [c1, c2] = [await cartOf(t1), await cartOf(t2)]
  const [r1, r2] = await Promise.all([
    post('/orders', { token: t1, body: { cart_item_ids: c1.map((c) => c.cart_item_id), address_id: 1 } }),
    post('/orders', { token: t2, body: { cart_item_ids: c2.map((c) => c.cart_item_id), address_id: 2 } })
  ])
  const okCount = [r1, r2].filter((r) => r.code === 0).length
  const failCount = [r1, r2].filter((r) => r.code === 40003).length
  record('STOCK-02 并发仅一笔成功', okCount === 1 && failCount === 1,
    `成功=${okCount} 失败(40003)=${failCount} 码=${r1.code}/${r2.code}`)
  record('STOCK-02 库存归零', stockOf(5) === 0, `库存=${stockOf(5)}`)
  const deduct = sqlNum("SELECT COUNT(*) FROM stock_log WHERE product_id=5 AND type='DEDUCT'")
  record('STOCK-02 仅一条 DEDUCT 流水', deduct === 1, `流水条数=${deduct}`)

  /* ================= IT-STOCK-03 下架不可购 ================= */
  await resetDb({ keepAdmin: true })
  t1 = await login('2023001')
  const addOff = await post('/cart/items', { token: t1, body: { product_id: 4, quantity: 1 } })
  record('STOCK-03 加购下架商品返回 40003', addOff.status === 400 && addOff.code === 40003, `code=${addOff.code}`)

  await clearCart(t1)
  await post('/cart/items', { token: t1, body: { product_id: 2, quantity: 1 } })
  sql("UPDATE product SET status='OFF_SALE' WHERE id=2")
  const ids = (await cartOf(t1)).map((c) => c.cart_item_id)
  const before3 = orderCount()
  const stockBefore3 = stockOf(2)
  const offOrder = await post('/orders', { token: t1, body: { cart_item_ids: ids, address_id: 1 } })
  record('STOCK-03 已加购商品下架后下单返回 40003',
    offOrder.status === 400 && offOrder.code === 40003 && orderCount() === before3 && stockOf(2) === stockBefore3,
    `code=${offOrder.code} 订单数不变=${orderCount() === before3} 库存=${stockOf(2)}`)

  /* ================= IT-CANCEL-01 待支付取消 ================= */
  await resetDb({ keepAdmin: true })
  t1 = await login('2023001')
  const stockPre = stockOf(1)
  const cart1 = (await cartOf(t1)).map((c) => c.cart_item_id)
  const order1 = await post('/orders', { token: t1, body: { cart_item_ids: cart1, address_id: 1 } })
  const oid1 = order1.data?.id
  const no1 = order1.data?.order_no
  const afterDeduct = stockOf(1)
  const cancel1 = await post(`/orders/${oid1}/cancel`, { token: t1 })
  record('CANCEL-01 取消后状态 CANCELLED', cancel1.code === 0 && cancel1.data?.status === 'CANCELLED',
    `status=${cancel1.data?.status}`)
  record('CANCEL-01 库存恢复到下单前', stockOf(1) === stockPre, `${afterDeduct} → ${stockOf(1)}（下单前 ${stockPre}）`)
  const itemCount = (await get(`/orders/${oid1}`, { token: t1 })).data?.items?.length
  const release = sqlNum(`SELECT COUNT(*) FROM stock_log WHERE order_no='${no1}' AND type='RELEASE'`)
  record('CANCEL-01 单次 RELEASE 流水（按明细各一条）', release === itemCount, `流水=${release} 明细=${itemCount}`)
  const payAfterCancel = await post(`/orders/${oid1}/pay`, { token: t1 })
  record('CANCEL-01 取消后支付返回 40003', payAfterCancel.status === 400 && payAfterCancel.code === 40003,
    `code=${payAfterCancel.code}`)

  /* ================= IT-CANCEL-02 已支付取消 ================= */
  await resetDb({ keepAdmin: true })
  t1 = await login('2023001')
  const cartA = (await cartOf(t1)).map((c) => c.cart_item_id)
  const o2 = await post('/orders', { token: t1, body: { cart_item_ids: cartA, address_id: 1 } })
  await post(`/orders/${o2.data.id}/pay`, { token: t1 })
  const stockP = stockOf(1)
  const cancel2 = await post(`/orders/${o2.data.id}/cancel`, { token: t1 })
  const after2 = await get(`/orders/${o2.data.id}`, { token: t1 })
  record('CANCEL-02 已支付订单取消返回 40003', cancel2.status === 400 && cancel2.code === 40003, `code=${cancel2.code}`)
  record('CANCEL-02 状态与库存不变',
    after2.data?.status === 'PENDING_SHIPMENT' && stockOf(1) === stockP,
    `status=${after2.data?.status} 库存=${stockOf(1)}`)

  /* ================= IT-CANCEL-03 支付超时自动关单 ================= */
  const added = await post('/cart/items', { token: t1, body: { product_id: 1, quantity: 1 } })
  const expiring = await post('/orders', { token: t1, body: { cart_item_ids: [added.data?.cart_item_id], address_id: 1 } })
  if (expiring.code !== 0 || !Number.isSafeInteger(expiring.data?.id)) {
    throw new Error('自动关单用例无法创建待支付订单')
  }
  const { id: expiringId, order_no: expiryNo, payment_expires_at: deadline, created_at: createdAt } = expiring.data
  const detail = await get(`/orders/${expiringId}`, { token: t1 })
  const unpaid = await get('/orders?status=PENDING_PAYMENT', { token: t1 })
  record('CANCEL-03 下单三分钟到期，列表与详情返回相同的支付截止时间',
    Date.parse(deadline) - Date.parse(createdAt) === 180000 &&
    detail.data?.payment_expires_at === deadline &&
    unpaid.data?.list?.some((row) => row.id === expiringId && row.payment_expires_at === deadline),
    `created=${createdAt} deadline=${deadline}`)

  // 缩短真库等待时间，仍由真实调度任务完成关单。已支付订单用同一截止时间作对照。
  sql(`UPDATE orders SET payment_expires_at = DATE_SUB(payment_expires_at, INTERVAL 4 MINUTE)
       WHERE id IN (${expiringId}, ${o2.data.id})`)
  const expiredPay = await post(`/orders/${expiringId}/pay`, { token: t1 })
  record('CANCEL-03 到期订单拒绝支付', expiredPay.status === 400 && expiredPay.code === 40003)
  let deadlineStatus
  for (let attempt = 0; attempt < 30; attempt++) {
    deadlineStatus = (await get(`/orders/${expiringId}`, { token: t1 })).data?.status
    if (deadlineStatus === 'CANCELLED') break
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  record('CANCEL-03 调度自动关单并回补库存，已支付订单保留',
    deadlineStatus === 'CANCELLED' && stockOf(1) === stockP &&
    (await get(`/orders/${o2.data.id}`, { token: t1 })).data?.status === 'PENDING_SHIPMENT',
    `status=${deadlineStatus} stock=${stockOf(1)}`)

  const expiredCancel = await post(`/orders/${expiringId}/cancel`, { token: t1 })
  record('CANCEL-03 自动关闭后重复取消只保留一次 RELEASE 流水',
    expiredCancel.code === 0 && expiredCancel.data?.status === 'CANCELLED' &&
    stockOf(1) === stockP && sqlNum(`SELECT COUNT(*) FROM stock_log WHERE order_no='${expiryNo}' AND type='RELEASE'`) === 1)

  /* ================= IT-IDEM-01 重复下单 ================= */
  await resetDb({ keepAdmin: true })
  t1 = await login('2023001')
  const ids1 = (await cartOf(t1)).map((c) => c.cart_item_id)
  const n0 = orderCount()
  const first = await post('/orders', { token: t1, body: { cart_item_ids: ids1, address_id: 1 } })
  const second = await post('/orders', { token: t1, body: { cart_item_ids: ids1, address_id: 1 } })
  const ded1 = sqlNum(`SELECT COUNT(*) FROM stock_log WHERE order_no='${first.data?.order_no}' AND type='DEDUCT'`)
  record('IDEM-01 二次提交返回 40401', second.status === 404 && second.code === 40401, `code=${second.code}`)
  record('IDEM-01 仅一笔订单与一次扣减',
    orderCount() === n0 + 1 && ded1 === 2,
    `订单 +${orderCount() - n0} 扣减流水=${ded1}`)

  /* ================= IT-IDEM-02 重复支付 ================= */
  const pay1 = await post(`/orders/${first.data.id}/pay`, { token: t1 })
  const salesAfter1 = sqlNum('SELECT sales_count FROM product WHERE id=1')
  const msgAfter1 = sqlNum('SELECT COUNT(*) FROM user_message WHERE order_id=' + first.data.id)
  await new Promise((r) => setTimeout(r, 1100))
  const pay2 = await post(`/orders/${first.data.id}/pay`, { token: t1 })
  record('IDEM-02 重复支付幂等返回当前对象',
    pay2.code === 0 && pay2.data?.status === 'PENDING_SHIPMENT' && pay2.data?.paid_at === pay1.data?.paid_at,
    `paid_at 一致=${pay2.data?.paid_at === pay1.data?.paid_at}`)
  record('IDEM-02 销量与通知不重复变更',
    sqlNum('SELECT sales_count FROM product WHERE id=1') === salesAfter1 &&
      sqlNum('SELECT COUNT(*) FROM user_message WHERE order_id=' + first.data.id) === msgAfter1,
    `销量=${salesAfter1} 通知=${msgAfter1}`)

  /* ================= IT-IDEM-03 重复取消 ================= */
  await resetDb({ keepAdmin: true })
  t1 = await login('2023001')
  const ids3 = (await cartOf(t1)).map((c) => c.cart_item_id)
  const o3 = await post('/orders', { token: t1, body: { cart_item_ids: ids3, address_id: 1 } })
  const c31 = await post(`/orders/${o3.data.id}/cancel`, { token: t1 })
  const stockC = stockOf(1)
  const rel1 = sqlNum(`SELECT COUNT(*) FROM stock_log WHERE order_no='${o3.data.order_no}' AND type='RELEASE'`)
  const c32 = await post(`/orders/${o3.data.id}/cancel`, { token: t1 })
  const rel2 = sqlNum(`SELECT COUNT(*) FROM stock_log WHERE order_no='${o3.data.order_no}' AND type='RELEASE'`)
  record('IDEM-03 重复取消幂等', c32.code === 0 && c32.data?.status === 'CANCELLED' && c31.data?.status === 'CANCELLED',
    `status=${c32.data?.status}`)
  record('IDEM-03 库存与 RELEASE 不二次变化',
    stockOf(1) === stockC && rel1 === rel2 && rel1 === 2,
    `库存=${stockOf(1)} RELEASE ${rel1}→${rel2}`)

  /* ================= IT-IDEM-04 重复收货 ================= */
  await resetDb({ keepAdmin: true })
  t1 = await login('2023001')
  const adm4 = await adminLogin()
  const ids4 = (await cartOf(t1)).map((c) => c.cart_item_id)
  const o4 = await post('/orders', { token: t1, body: { cart_item_ids: ids4, address_id: 1 } })
  await post(`/orders/${o4.data.id}/pay`, { token: t1 })
  const ship4 = await post(`/admin/orders/${o4.data.id}/ship`, {
    token: adm4,
    body: { carrier_name: '校园驿站', tracking_no: 'YT-IDEM04' }
  })
  record('IDEM-04 真实发货转待收货', ship4.code === 0 && ship4.data?.status === 'PENDING_RECEIPT', `status=${ship4.data?.status}`)
  const rec1 = await post(`/orders/${o4.data.id}/receive`, { token: t1 })
  await new Promise((r) => setTimeout(r, 1100))
  const rec2 = await post(`/orders/${o4.data.id}/receive`, { token: t1 })
  record('IDEM-04 重复收货幂等', rec2.code === 0 && rec2.data?.status === 'COMPLETED', `status=${rec2.data?.status}`)
  record('IDEM-04 保留首次 received_at', rec1.data?.received_at === rec2.data?.received_at,
    `首次=${rec1.data?.received_at} 再次=${rec2.data?.received_at}`)

  /* ================= IT-IDEM-05 重复发货 ================= */
  await resetDb({ keepAdmin: true })
  t1 = await login('2023001')
  const adm5 = await adminLogin()
  const ids5 = (await cartOf(t1)).map((c) => c.cart_item_id)
  const o5 = await post('/orders', { token: t1, body: { cart_item_ids: ids5, address_id: 1 } })
  await post(`/orders/${o5.data.id}/pay`, { token: t1 })
  const shipBody5 = { carrier_name: '校园驿站', tracking_no: 'YT-IDEM05' }
  const [s1, s2] = await Promise.all([
    post(`/admin/orders/${o5.data.id}/ship`, { token: adm5, body: shipBody5 }),
    post(`/admin/orders/${o5.data.id}/ship`, { token: adm5, body: shipBody5 })
  ])
  record('IDEM-05 并发同物流均成功', s1.code === 0 && s2.code === 0 && s1.data?.status === 'PENDING_RECEIPT',
    `code=${s1.code}/${s2.code} status=${s1.data?.status}`)
  record('IDEM-05 保留首次运单与 shipped_at',
    !!s1.data?.shipped_at && s1.data?.shipped_at === s2.data?.shipped_at && s1.data?.tracking_no === 'YT-IDEM05',
    `运单=${s1.data?.tracking_no} shipped_at 一致=${s1.data?.shipped_at === s2.data?.shipped_at}`)
  const shipMsg5 = sqlNum(`SELECT COUNT(*) FROM user_message WHERE order_id=${o5.data.id} AND title LIKE '%发货%'`)
  record('IDEM-05 发货通知仅一条', shipMsg5 === 1, `通知条数=${shipMsg5}`)

  await new Promise((r) => setTimeout(r, 1100))
  const diffShip = await post(`/admin/orders/${o5.data.id}/ship`, {
    token: adm5,
    body: { carrier_name: '顺丰速运', tracking_no: 'SF-DIFF-01' }
  })
  record('IDEM-05 不同运单重试返回 40003', diffShip.status === 400 && diffShip.code === 40003, `code=${diffShip.code}`)

  // 收货后用原物流重试：状态保持 COMPLETED，库存、销量与通知不重复变化
  const stockKeep = stockOf(1)
  const salesKeep = sqlNum('SELECT sales_count FROM product WHERE id=1')
  await post(`/orders/${o5.data.id}/receive`, { token: t1 })
  await new Promise((r) => setTimeout(r, 1100))
  const retryShip = await post(`/admin/orders/${o5.data.id}/ship`, { token: adm5, body: shipBody5 })
  record('IDEM-05 收货后用原物流重试幂等', retryShip.code === 0 && retryShip.data?.status === 'COMPLETED',
    `status=${retryShip.data?.status}`)
  const shipMsgAfter = sqlNum(`SELECT COUNT(*) FROM user_message WHERE order_id=${o5.data.id} AND title LIKE '%发货%'`)
  record('IDEM-05 库存销量通知不重复变化',
    stockOf(1) === stockKeep && sqlNum('SELECT sales_count FROM product WHERE id=1') === salesKeep && shipMsgAfter === 1,
    `库存=${stockOf(1)} 销量=${salesKeep} 发货通知=${shipMsgAfter}`)

  process.exit(summary() ? 1 : 0)
}

main().catch((e) => {
  console.log('ERR', e.message)
  process.exit(1)
})
