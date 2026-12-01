/**
 * 售后用户端接口集成验收：IT-AFTER-01 与 IT-AFTER-02（含驳回夹具防重申）
 *
 * 覆盖：
 *   - 鉴权隔离（未登录 40101、管理员凭证访问用户端 40301）
 *   - 申请资格与归属（未完成订单 40003、他人或不存在订单 40401、空白/超长/非法参数 40001）
 *   - 同单并发申请只成功一笔、重复申请返回 40003、驳回后再次申请返回 40003
 *   - 本人列表、超页、非法分页、详情归属隔离与订单详情内嵌售后字段口径
 */
const { record, resetDb, get, post, login, adminLogin, sql, sqlNum, summary } = require('./lib.cjs')

const AFTER_SALES = '/after-sales'

async function main() {
  await resetDb({ keepAdmin: true })

  const xiaoming = await login('2023001')
  const xiaohong = await login('2023002')
  if (!xiaoming || !xiaohong) {
    throw new Error('种子用户登录失败，请确认后端连接了已导入 seed.sql 的独立测试库。')
  }
  const adminToken = await adminLogin()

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

  if (adminToken) {
    const adminOnUser = await get(AFTER_SALES, { token: adminToken })
    record('AFTER-01 管理员凭证访问用户端列表返回 40301',
      adminOnUser.status === 403 && adminOnUser.code === 40301,
      `HTTP=${adminOnUser.status} code=${adminOnUser.code}`)
  }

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

  // ---------- 5. IT-AFTER-02 驳回夹具防重申（审核接口交付前预验） ----------
  sql("UPDATE after_sale_request SET status = 'REJECTED', resolved_at = NOW() WHERE id = 1")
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

  process.exitCode = summary('IT-AFTER-01 ~ 02 用户端售后申请与查询') ? 1 : 0
}

main().catch((error) => {
  console.error(`[IT-AFTER] ${error.message}`)
  process.exitCode = 1
})
