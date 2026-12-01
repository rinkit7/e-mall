/**
 * 初始化/接管测试库
 *
 * 归属判定只有一处真相：lib.cjs 的 assertResettable（resetDb 内部会调用）。
 * 本文件不重复实现判定，只把结果翻译成退出码，供人工与将来的 CI 区分：
 *
 *   exit 0  重置成功
 *   exit 2  策略性拒绝（库名不含 test、系统库、有表无标记但未确认）——库未被改动
 *   exit 1  执行出错（连不上 MySQL、导入 SQL 失败等）
 *
 * 三种情况：
 *   - 空库：直接接管，执行后写入 `it_reset_marker`
 *   - 已有归属标记：直接重置，无需任何额外开关
 *   - 有数据但无标记：拒绝（exit 2），首次接管须显式确认一次
 *
 *       IT_DB_ALLOW_RESET=1 IT_DB_PASSWORD=*** node init.cjs
 */
const { DB, ADMIN_PASSWORD, resetDb } = require('./lib.cjs')

resetDb({ db: DB, keepAdmin: Boolean(ADMIN_PASSWORD) })
  .then((restored) => {
    const adminNote = restored ? `（保留 ${restored} 个管理员账号）` : ''
    console.log(`[init] ${DB} 已重置为基线夹具并写入归属标记${adminNote}`)
    console.log('[init] 后续可执行 admin-orders.cjs / data.cjs / main.cjs / flow.cjs / revmsg.cjs / guard.cjs')
  })
  .catch((e) => {
    if (e.code === 'REFUSED') {
      // assertResettable 的消息自带「拒绝重置 <库>：」前缀，这里不再重复库名
      console.error(`[init] ${e.message}`)
      process.exit(2)
    }
    console.error('[init] 失败：', e.message)
    process.exit(1)
  })
