/**
 * 初始化/接管测试库
 *
 * resetDb() 只对「空库」或「已写入归属标记的库」放行；对已有数据但没有标记的库
 * 会拒绝，因为共享联调库的表结构可能与本项目完全一致，无法凭结构判断可清空。
 * 首次把本脚本指向一个已有的测试库时，用本入口显式确认一次：
 *
 *   IT_DB_ALLOW_RESET=1 IT_DB_PASSWORD=*** node init.cjs
 *
 * 成功后会写入 `it_reset_marker`，之后再跑 data / main / flow / revmsg / guard
 * 就不再需要设置 IT_DB_ALLOW_RESET。
 */
const { DB, ADMIN_PASSWORD, resetDb } = require('./lib.cjs')

if (process.env.IT_DB_ALLOW_RESET !== '1') {
  console.error(
    `拒绝初始化 ${DB}：本脚本会执行含 DROP TABLE 的 schema.sql。\n` +
      '确认该库是专用测试库、其中的数据可以丢弃后，重新执行：\n' +
      '  IT_DB_ALLOW_RESET=1 node init.cjs'
  )
  process.exit(2)
}

resetDb({ db: DB, keepAdmin: Boolean(ADMIN_PASSWORD) })
  .then(() => {
    console.log(`[init] ${DB} 已重置为基线夹具并写入归属标记${ADMIN_PASSWORD ? '（管理员已保留）' : ''}`)
    console.log('[init] 后续可直接执行 data.cjs / main.cjs / flow.cjs / revmsg.cjs / guard.cjs')
  })
  .catch((e) => {
    console.error('[init] 失败：', e.message)
    process.exit(1)
  })
