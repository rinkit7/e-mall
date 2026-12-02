/**
 * 售后接口集成验收：IT-AFTER-01 ~ 05
 *
 * 覆盖：
 *   - 鉴权隔离（未登录 40101、管理员凭证访问用户端 40301）
 *   - 申请资格与归属（未完成订单 40003、他人或不存在订单 40401、空白/超长/非法参数 40001）
 *   - 同单并发申请只成功一笔、重复申请返回 40003、驳回后再次申请返回 40003
 *   - 本人列表、超页、非法分页、详情归属隔离与订单详情内嵌售后字段口径
 *   - 管理端分页审核、全额退款、并发幂等、通知去重与失败回滚
 */
const { randomUUID } = require('node:crypto')
const { record, resetDb, get, post, login, adminLogin, sql, sqlNum, summary } = require('./lib.cjs')

const AFTER_SALES = '/after-sales'
const ADMIN_AFTER_SALES = '/admin/after-sales'

async function verifyApiTargetsSqlDb() {
  // 写入每轮独有的名称，以同一件种子商品区分内容相同的两套数据库。
  const originalName = sql('SELECT HEX(name) FROM product WHERE id = 1').out
  if (!/^(?:[0-9A-F]{2})+$/.test(originalName)) {
    throw new Error('无法读取种子商品 1 的名称，已在任何 API 写请求前停止。')
  }
  const marker = `it-after-sale-${randomUUID()}`
  sql(`UPDATE product SET name = '${marker}', updated_at = updated_at WHERE id = 1`)
  try {
    const result = await get('/products/1')
    if (result.status !== 200 || result.code !== 0 || result.data?.id !== 1 || result.data.name !== marker) {
      throw new Error('IT_API_BASE 与 SQL 测试库不匹配，已在任何 API 写请求前停止。')
    }
  } finally {
    sql(`UPDATE product SET name = CONVERT(UNHEX('${originalName}') USING utf8mb4),
         updated_at = updated_at WHERE id = 1 AND name = '${marker}'`)
  }
}

async function main() {
  await resetDb({ keepAdmin: true })
  await verifyApiTargetsSqlDb()

  const xiaoming = await login('2023001')
  const xiaohong = await login('2023002')
  if (!xiaoming || !xiaohong) {
    throw new Error('种子用户登录失败，请确认后端连接了已导入 seed.sql 的独立测试库。')
  }
  const adminToken = await adminLogin()
  if (!adminToken) {
    throw new Error('管理员登录失败，请配置有效的 IT_ADMIN_USER 和 IT_ADMIN_PASSWORD。')
  }

  // ---------- 1. 鉴权与角色隔离 ----------
  const noAuthPost = await post(AFTER_SALES, { body: { order_id: 3, reason: '未登录测试' } })
  record('AFTER-01 未登录提交售后返回 40101',
    noAuthPost.status === 401 && noAuthPost.code === 40101,
    `HTTP=${noAuthPost.status} code=${noAuthPost.code}`)

  const noAuthList = await get(AFTER_SALES)
  record('AFTER-01 未登录查询列表返回 40101',
    noAuthList.status === 401 && noAuthList.code === 40101,
    `HTTP=${noAuthList.status} code=${noAuthList.code}`)

  const noAuthDetail = await get(`${AFTER_SALES}/1`)
  record('AFTER-01 未登录查询详情返回 40101',
    noAuthDetail.status === 401 && noAuthDetail.code === 40101,
    `HTTP=${noAuthDetail.status} code=${noAuthDetail.code}`)

  const adminOnUser = await get(AFTER_SALES, { token: adminToken })
  record('AFTER-01 管理员凭证访问用户端列表返回 40301',
    adminOnUser.status === 403 && adminOnUser.code === 40301,
    `HTTP=${adminOnUser.status} code=${adminOnUser.code}`)

  // ---------- 2. 资格、归属与参数校验 ----------
  const uncompleted = await post(AFTER_SALES, {
    token: xiaoming,
    body: { order_id: 1, reason: '未支付订单尝试申请' }
  })
  record('AFTER-01 本人未完成订单申请返回 40003',
    uncompleted.status === 400 && uncompleted.code === 40003,
    `HTTP=${uncompleted.status} code=${uncompleted.code}`)

  const othersOrder = await post(AFTER_SALES, {
    token: xiaoming,
    body: { order_id: 2, reason: '访问小红订单' }
  })
  record('AFTER-01 访问他人订单申请返回 40401',
    othersOrder.status === 404 && othersOrder.code === 40401,
    `HTTP=${othersOrder.status} code=${othersOrder.code}`)

  const missingOrder = await post(AFTER_SALES, {
    token: xiaoming,
    body: { order_id: 999999999, reason: '不存在的订单' }
  })
  record('AFTER-01 不存在的订单申请返回 40401',
    missingOrder.status === 404 && missingOrder.code === 40401,
    `HTTP=${missingOrder.status} code=${missingOrder.code}`)

  const blankReason = await post(AFTER_SALES, {
    token: xiaoming,
    body: { order_id: 3, reason: '   \t\n  ' }
  })
  record('AFTER-01 空白申请理由返回 40001',
    blankReason.status === 400 && blankReason.code === 40001,
    `HTTP=${blankReason.status} code=${blankReason.code}`)

  const tooLongReason = await post(AFTER_SALES, {
    token: xiaoming,
    body: { order_id: 3, reason: '长'.repeat(501) }
  })
  record('AFTER-01 超长 501 字符理由返回 40001',
    tooLongReason.status === 400 && tooLongReason.code === 40001,
    `HTTP=${tooLongReason.status} code=${tooLongReason.code}`)

  const invalidOrderId = await post(AFTER_SALES, {
    token: xiaoming,
    body: { order_id: 0, reason: '非法订单 ID' }
  })
  record('AFTER-01 非正整数 order_id 返回 40001',
    invalidOrderId.status === 400 && invalidOrderId.code === 40001,
    `HTTP=${invalidOrderId.status} code=${invalidOrderId.code}`)

  // ---------- 3. IT-AFTER-02 并发提交同一已完成订单 ----------
  const [raceA, raceB] = await Promise.all([
    post(AFTER_SALES, { token: xiaoming, body: { order_id: 3, reason: '  中性笔笔帽开裂  ' } }),
    post(AFTER_SALES, { token: xiaoming, body: { order_id: 3, reason: '  中性笔笔帽开裂  ' } })
  ])
  const winners = [raceA, raceB].filter((r) => r.status === 200 && r.code === 0)
  const losers = [raceA, raceB].filter((r) => r.status === 400 && r.code === 40003)
  const order3Count = sqlNum('SELECT COUNT(*) FROM after_sale_request WHERE order_id = 3')
  const order3Status = sql('SELECT status FROM orders WHERE id = 3').out
  record('AFTER-02 同单并发申请仅成功一笔',
    winners.length === 1 && losers.length === 1 && order3Count === 1 && order3Status === 'COMPLETED',
    `winners=${winners.length} losers=${losers.length} dbCount=${order3Count} orderStatus=${order3Status}`)

  const created = winners[0]?.data
  record('AFTER-01 申请返回 PENDING、去空白与 order_no',
    Boolean(created) && Number.isInteger(created.id) && created.id > 1 &&
    created.order_id === 3 && created.order_no === 'EM202611240003' &&
    created.status === 'PENDING' && created.reason === '中性笔笔帽开裂' &&
    created.refunded_amount_cent === null && created.resolved_at === null &&
    typeof created.created_at === 'string' && created.created_at.length > 0,
    `id=${created?.id} status=${created?.status} reason=${JSON.stringify(created?.reason)} order_no=${created?.order_no}`)

  const repeatApply = await post(AFTER_SALES, {
    token: xiaoming,
    body: { order_id: 3, reason: '再次提交同一订单' }
  })
  record('AFTER-02 已申请订单再次提交返回 40003',
    repeatApply.status === 400 && repeatApply.code === 40003 &&
    sqlNum('SELECT COUNT(*) FROM after_sale_request WHERE order_id = 3') === 1,
    `HTTP=${repeatApply.status} code=${repeatApply.code}`)

  // ---------- 4. 列表、详情、分页与归属隔离 ----------
  const mingList = await get(`${AFTER_SALES}?page=1&page_size=10`, { token: xiaoming })
  record('AFTER-01 小明列表仅见本人记录且含 order_no',
    mingList.status === 200 && mingList.code === 0 && mingList.data?.total === 1 &&
    Array.isArray(mingList.data.list) && mingList.data.list.length === 1 &&
    mingList.data.list[0].id === created?.id && mingList.data.list[0].order_no === 'EM202611240003',
    `total=${mingList.data?.total} ids=${JSON.stringify(mingList.data?.list?.map((x) => x.id))}`)

  const overPage = await get(`${AFTER_SALES}?page=99&page_size=10`, { token: xiaoming })
  record('AFTER-01 超页保留 total 并返回空列表',
    overPage.status === 200 && overPage.code === 0 && overPage.data?.total === 1 &&
    Array.isArray(overPage.data.list) && overPage.data.list.length === 0,
    `total=${overPage.data?.total} len=${overPage.data?.list?.length}`)

  const badPage = await get(`${AFTER_SALES}?page=0`, { token: xiaoming })
  const badSize = await get(`${AFTER_SALES}?page_size=51`, { token: xiaoming })
  record('AFTER-01 非法分页参数返回 40001',
    badPage.status === 400 && badPage.code === 40001 && badSize.status === 400 && badSize.code === 40001,
    `page=0:${badPage.code} size=51:${badSize.code}`)

  const mingDetail = await get(`${AFTER_SALES}/${created?.id}`, { token: xiaoming })
  record('AFTER-01 本人详情返回完整售后对象与 order_no',
    mingDetail.status === 200 && mingDetail.code === 0 &&
    mingDetail.data?.id === created?.id && mingDetail.data.order_id === 3 &&
    mingDetail.data.order_no === 'EM202611240003' && mingDetail.data.status === 'PENDING',
    `HTTP=${mingDetail.status} id=${mingDetail.data?.id} order_no=${mingDetail.data?.order_no}`)

  const badDetailId = await get(`${AFTER_SALES}/0`, { token: xiaoming })
  record('AFTER-01 非正整数售后 ID 返回 40001',
    badDetailId.status === 400 && badDetailId.code === 40001,
    `HTTP=${badDetailId.status} code=${badDetailId.code}`)

  const crossDetail = await get(`${AFTER_SALES}/1`, { token: xiaoming })
  record('AFTER-01 小明访问小红售后详情返回 40401',
    crossDetail.status === 404 && crossDetail.code === 40401,
    `HTTP=${crossDetail.status} code=${crossDetail.code}`)

  const hongList = await get(AFTER_SALES, { token: xiaohong })
  const hongCross = await get(`${AFTER_SALES}/${created?.id}`, { token: xiaohong })
  record('AFTER-01 小红列表与详情隔离正常',
    hongList.status === 200 && hongList.data?.total === 1 && hongList.data.list[0]?.id === 1 &&
    hongCross.status === 404 && hongCross.code === 40401,
    `hongTotal=${hongList.data?.total} hongCross=${hongCross.status}/${hongCross.code}`)

  const orderDetail = await get('/orders/3', { token: xiaoming })
  const embedded = orderDetail.data?.after_sale
  record('AFTER-01 订单详情内嵌 after_sale 且省略 order_no',
    orderDetail.status === 200 && embedded?.id === created?.id &&
    embedded.status === 'PENDING' && !('order_no' in embedded),
    `embeddedId=${embedded?.id} hasOrderNo=${embedded ? 'order_no' in embedded : 'null'}`)

  if (!Number.isInteger(created?.id) || created.id <= 1) {
    throw new Error('缺少订单 3 的申请记录，无法继续审核。')
  }
  await verifyAdminAfterSales(adminToken, xiaoming, xiaohong, created.id)
  process.exitCode = summary('IT-AFTER-01 ~ 05 售后申请、审核与模拟退款') ? 1 : 0
}

async function verifyAdminAfterSales(adminToken, xiaoming, xiaohong, applicationId) {
  const list = (query = '') => get(ADMIN_AFTER_SALES + query, { token: adminToken })
  const resolve = (id, status, token = adminToken) =>
    post(`${ADMIN_AFTER_SALES}/${id}/resolve`, { token, body: { status } })

  const noAdminList = await get(ADMIN_AFTER_SALES)
  const noAdminResolve = await resolve(1, 'REJECTED', null)
  record('AFTER-03 未登录查询与审核均返回 40101',
    [noAdminList, noAdminResolve].every((r) => r.status === 401 && r.code === 40101))

  const userList = await get(ADMIN_AFTER_SALES, { token: xiaoming })
  const userResolve = await resolve(1, 'REJECTED', xiaoming)
  record('AFTER-03 普通用户查询与审核均返回 40301',
    [userList, userResolve].every((r) => r.status === 403 && r.code === 40301))

  const firstPage = await list('?status=PENDING&page_size=1')
  const secondPage = await list('?status=PENDING&page=2&page_size=1')
  record('AFTER-03 后台状态筛选与分页返回不同买家的申请',
    [firstPage, secondPage].every((r) => r.status === 200 && r.code === 0 &&
      r.data?.total === 2 && r.data.page_size === 1 && r.data.list?.length === 1) &&
    firstPage.data?.page === 1 && firstPage.data.list[0]?.id === applicationId &&
    firstPage.data.list[0]?.order_no === 'EM202611240003' &&
    secondPage.data?.page === 2 && secondPage.data.list[0]?.id === 1)

  const overPage = await list('?page=5')
  record('AFTER-03 后台列表超页保留总数，默认每页 10 条',
    overPage.status === 200 && overPage.code === 0 && overPage.data?.total === 2 &&
    overPage.data.page_size === 10 && overPage.data.list?.length === 0)

  const invalidList = await Promise.all([list('?status=COMPLETED'), list('?page=0'), list('?page_size=51')])
  record('AFTER-03 非法售后状态及分页返回 40001',
    invalidList.every((r) => r.status === 400 && r.code === 40001))

  const invalidReview = await Promise.all([
    resolve(0, 'REJECTED'),
    resolve(1, 'PENDING'),
    resolve(1, 'refunded'),
    resolve(1, undefined)
  ])
  record('AFTER-03 非法审核 ID 或请求状态返回 40001',
    invalidReview.every((r) => r.status === 400 && r.code === 40001))

  const missing = await resolve(999999999, 'REJECTED')
  record('AFTER-03 审核不存在的售后返回 40401', missing.status === 404 && missing.code === 40401)

  const rejected = await resolve(1, 'REJECTED')
  const rejectRetry = await resolve(1, 'REJECTED')
  const rejectConflict = await resolve(1, 'REFUNDED')
  record('AFTER-03 驳回返回处理时间且退款金额为空',
    rejected.status === 200 && rejected.code === 0 && rejected.data?.id === 1 &&
    rejected.data.order_no === 'EM202611210002' && rejected.data.status === 'REJECTED' &&
    typeof rejected.data.resolved_at === 'string' && rejected.data.refunded_amount_cent === null)
  record('AFTER-03 相同驳回重试返回首次结果，改为退款返回 40003',
    rejectRetry.status === 200 && rejectRetry.code === 0 &&
    JSON.stringify(rejectRetry.data) === JSON.stringify(rejected.data) &&
    rejectConflict.status === 400 && rejectConflict.code === 40003)

  const afterReject = await post(AFTER_SALES, {
    token: xiaohong,
    body: { order_id: 2, reason: '驳回后尝试再次申请' }
  })
  const order2Count = sqlNum('SELECT COUNT(*) FROM after_sale_request WHERE order_id = 2')
  const order2AfterStatus = sql('SELECT status FROM after_sale_request WHERE id = 1').out
  record('AFTER-02 驳回后再次申请返回 40003 且保留原记录',
    afterReject.status === 400 && afterReject.code === 40003 &&
    order2Count === 1 && order2AfterStatus === 'REJECTED',
    `HTTP=${afterReject.status} code=${afterReject.code} dbCount=${order2Count} status=${order2AfterStatus}`)

  const stockSnapshot = 'SELECT id, stock_quantity, sales_count FROM product ORDER BY id'
  const stockBefore = sql(stockSnapshot).out
  const stockLogBefore = sqlNum('SELECT COUNT(*) FROM stock_log')
  const paidAmount = sqlNum('SELECT total_amount_cent FROM orders WHERE id = 3')

  // 仅在可重置的独立库中制造真实消息写入失败，确保监测到的回滚包含已执行的审核更新。
  sql(`CREATE TRIGGER it_after_sale_fail_message BEFORE INSERT ON user_message
       FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'IT-AFTER-05 message failure'`)
  try {
    const failedReview = await resolve(applicationId, 'REFUNDED')
    const pending = sql(`SELECT status, refunded_amount_cent, resolved_at
                        FROM after_sale_request WHERE id = ${applicationId}`).out
    record('AFTER-05 通知写入失败返回 50001，审核状态、金额和时间回滚',
      failedReview.status === 500 && failedReview.code === 50001 && pending === 'PENDING\tNULL\tNULL' &&
      sqlNum("SELECT COUNT(*) FROM user_message WHERE order_id = 3 AND title = '售后已处理'") === 0)
  } finally {
    sql('DROP TRIGGER it_after_sale_fail_message')
  }

  const [refundA, refundB] = await Promise.all([
    resolve(applicationId, 'REFUNDED'),
    resolve(applicationId, 'REFUNDED')
  ])
  record('AFTER-04 故障恢复后并发批准均返回同一首次全额退款',
    [refundA, refundB].every((r) => r.status === 200 && r.code === 0 && r.data?.id === applicationId &&
      r.data.status === 'REFUNDED' && r.data.refunded_amount_cent === paidAmount &&
      typeof r.data.resolved_at === 'string') &&
    JSON.stringify(refundA.data) === JSON.stringify(refundB.data))

  const refundedOrder = await get('/orders/3', { token: xiaoming })
  record('AFTER-04 退款金额持久化，订单保持完成且库存、销量与流水原样保留',
    refundedOrder.status === 200 && refundedOrder.data?.status === 'COMPLETED' &&
    refundedOrder.data.after_sale?.status === 'REFUNDED' &&
    refundedOrder.data.after_sale.refunded_amount_cent === paidAmount &&
    sql(stockSnapshot).out === stockBefore && sqlNum('SELECT COUNT(*) FROM stock_log') === stockLogBefore)

  const [refundedList, rejectedList, pendingList] = await Promise.all([
    list('?status=REFUNDED'), list('?status=REJECTED'), list('?status=PENDING')
  ])
  record('AFTER-03 审核后列表按终态筛选，待审核列表为空',
    [refundedList, rejectedList, pendingList].every((r) => r.status === 200 && r.code === 0) &&
    refundedList.data?.total === 1 && refundedList.data.list?.[0]?.id === applicationId &&
    rejectedList.data?.total === 1 && rejectedList.data.list?.[0]?.id === 1 && pendingList.data?.total === 0)

  const messageSnapshot = sql(`SELECT recipient_user_id, order_id, content FROM user_message
    WHERE title = '售后已处理' ORDER BY order_id, id`).out
  record('AFTER-05 两笔申请只各通知一次原下单人，正文包含结论',
    messageSnapshot.replaceAll('\r\n', '\n') === '2\t2\t售后申请 已驳回\n1\t3\t售后申请 已退款',
    messageSnapshot)
}

main().catch((error) => {
  console.error(`[IT-AFTER] ${error.message}`)
  process.exitCode = 1
})
