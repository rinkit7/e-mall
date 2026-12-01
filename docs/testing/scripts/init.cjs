/**
 * 初始化/接管测试库
 *
 * resetDb() 只对「空库」或「已写入归属标记的库」放行；对已有数据但没有标记的库
 * 会拒绝，因为共享联调库的表结构可能与本项目完全一致，无法凭结构判断可清空。
 *
 * 三种情况：
 *   - 空库：直接接管，执行后写入 `it_reset_marker`
 *   - 已有归属标记：直接重置，无需任何额外开关
 *   - 有数据但无标记：拒绝，首次接管须显式确认一次
 *
 *       IT_DB_ALLOW_RESET=1 IT_DB_PASSWORD=*** node init.cjs
 */
const { DB, ADMIN_PASSWORD, MARKER_TABLE, ensureDatabase, listTables, resetDb } = require('./lib.cjs')

ensureDatabase(DB)
const tables = listTables(DB)
const owned = tables.some((t) => t.toLowerCase() === MARKER_TABLE)
const empty = tables.length === 0

if (!owned && !empty && process.env.IT_DB_ALLOW_RESET !== '1') {
  console.error(
    `拒绝初始化 ${DB}：该库已有 ${tables.length} 张表但缺少归属标记 ${MARKER_TABLE}，` +
      '无法确认它由本项目的测试创建。\n' +
      '本脚本会执行含 DROP TABLE 的 schema.sql。确认该库是专用测试库、其中的数据可以丢弃后，重新执行：\n' +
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
