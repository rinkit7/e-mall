/**
 * IT-DATA-01 ~ 05：建表、种子、外键、约束与旧库迁移
 *
 * 本组断言的是「空库导入后的基线」，必须没有管理员账号，因此跑在独立库
 * （默认 `${IT_DB_NAME}_data`）而不是主测试库：主库的管理员由后端启动时
 * 初始化，若被这里清掉，后续 main / flow / revmsg 的 keepAdmin 就找不到账号
 * 可恢复，发货与收货相关断言会连锁失败。
 */
const {
  record,
  sql,
  sqlNum,
  sqlExpectError,
  resetDb,
  mysql,
  runSqlText,
  ensureDatabase,
  summary,
  REPO,
  DB,
  MARKER_TABLE
} = require('./lib.cjs')
const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const DATA_DB = process.env.IT_DATA_DB || `${DB}_data`

const main = async () => {
  console.log(`[data] 基线断言使用独立库 ${DATA_DB}（主库 ${DB} 不受影响）`)
  ensureDatabase(DATA_DB)

  /* ---------- IT-DATA-01 空库导入 ---------- */
  await resetDb({ db: DATA_DB })
  // 库归属标记表不属于业务 schema，计数时排除
  const bizTables = sqlNum(
    `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name<>'${MARKER_TABLE}'`,
    DATA_DB
  )
  record('DATA-01 生成 13 张业务表', bizTables === 13, `业务表=${bizTables}（另有 1 张库归属标记）`)

  const want = {
    user_account: 2,
    user_address: 2,
    product_category: 4,
    product: 5,
    cart_item: 3,
    orders: 3,
    sales_order_item: 5,
    after_sale_request: 1,
    product_review: 1,
    user_message: 4
  }
  const got = {}
  for (const t of Object.keys(want)) got[t] = sqlNum(`SELECT COUNT(*) FROM ${t}`, DATA_DB)
  const diff = Object.keys(want).filter((t) => want[t] !== got[t])
  record('DATA-01 基线记录数一致', diff.length === 0,
    diff.length ? diff.map((t) => `${t}=${got[t]}(期望${want[t]})`).join(' ') : Object.entries(got).map(([k, v]) => `${k}=${v}`).join(' '))
  record('DATA-01 独立库不含管理员，仅两位种子用户', got.user_account === 2 && bizTables === 13, `用户数=${got.user_account}`)

  /* ---------- IT-DATA-02 外键约束 ---------- */
  const fk1 = sqlExpectError(
    "INSERT INTO orders (order_no,user_id,status,total_amount_cent,recipient_name,recipient_phone,address_line) VALUES ('TESTFK001',999,'PENDING_PAYMENT',100,'x','13800000000','x')",
    DATA_DB
  )
  record('DATA-02 引用不存在用户被拒绝', fk1.failed && fk1.code === 1452, `错误码=${fk1.code || '无'}`)

  const fk2 = sqlExpectError('DELETE FROM user_account WHERE id=1', DATA_DB)
  record('DATA-02 删除被引用用户被拒绝', fk2.failed && [1451, 1452].includes(fk2.code), `错误码=${fk2.code || '无'}`)

  /* ---------- IT-DATA-03 购物车约束 ---------- */
  const d1 = sqlExpectError('INSERT INTO cart_item (user_id,product_id,quantity) VALUES (1,1,1)', DATA_DB)
  record('DATA-03 重复商品唯一键拒绝', d1.failed && d1.code === 1062, `错误码=${d1.code || '无'}`)

  const d2 = sqlExpectError('INSERT INTO cart_item (user_id,product_id,quantity) VALUES (2,4,0)', DATA_DB)
  record('DATA-03 quantity=0 被 CHECK 拒绝', d2.failed && d2.code === 3819, `错误码=${d2.code || '无'}`)

  /* ---------- IT-DATA-04 评价约束 ---------- */
  const r1 = sqlExpectError(
    "INSERT INTO product_review (order_item_id,rating,content) VALUES (3,5,'重复评价')",
    DATA_DB
  )
  record('DATA-04 重复评价唯一键拒绝', r1.failed && r1.code === 1062, `错误码=${r1.code || '无'}`)

  const r2 = sqlExpectError(
    "INSERT INTO product_review (order_item_id,rating,content) VALUES (4,0,'评分越界')",
    DATA_DB
  )
  record('DATA-04 rating=0 被 CHECK 拒绝', r2.failed && r2.code === 3819, `错误码=${r2.code || '无'}`)

  const r3 = sqlExpectError(
    "INSERT INTO product_review (order_item_id,rating,content) VALUES (4,6,'评分越界')",
    DATA_DB
  )
  record('DATA-04 rating=6 被 CHECK 拒绝', r3.failed && r3.code === 3819, `错误码=${r3.code || '无'}`)

  /* ---------- IT-DATA-05 旧库迁移 ---------- */
  const oldCommit = '769356f'
  let oldSchema = ''
  try {
    oldSchema = execSync(`git -C "${REPO}" show ${oldCommit}:docs/database/sql/schema.sql`, {
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024
    })
  } catch (e) {
    oldSchema = ''
  }
  if (!oldSchema.includes('CREATE TABLE')) {
    record('DATA-05 旧库迁移', false, `提交 ${oldCommit} 中未找到初版 schema.sql，无法复现迁移基线（阻塞）`)
  } else {
    // 每次运行用独立库名，且不带 IF NOT EXISTS：撞名时创建失败即停，
    // 绝不删除任何不是本次创建的库。
    const MDB = `${DATA_DB}_migrate_${Date.now().toString(36)}_${process.pid}`
    const created = mysql(['-e', `CREATE DATABASE \`${MDB}\` DEFAULT CHARACTER SET utf8mb4`])
    if (created.status !== 0) {
      record('DATA-05 创建独立临时库', false, `库名=${MDB} 错误=${created.err.slice(0, 120)}`)
      const code = summary()
      process.exit(code ? 1 : 0)
    }
    record('DATA-05 创建独立临时库', true, MDB)
    try {
      const r = runSqlText(oldSchema, MDB)
      record('DATA-05 初版 schema 导入成功', r.status === 0, r.status === 0 ? 'ok' : r.stderr.slice(0, 120))

      const before = sqlNum('SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()', MDB)
      for (const m of ['001_align_order_schema.sql', '002_integrate_platform.sql']) {
        const sqlText = fs.readFileSync(path.join(REPO, 'docs/database/sql/migrations', m), 'utf8')
        const mr = runSqlText(sqlText, MDB)
        record(`DATA-05 迁移 ${m.slice(0, 3)} 执行成功`, mr.status === 0, mr.status === 0 ? 'ok' : mr.stderr.slice(0, 150))
      }
      const after = sqlNum('SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()', MDB)
      const cols = sqlNum(
        "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='user_account' AND column_name IN ('student_no','phone','avatar_url','gender','is_verified','points','status','updated_at')",
        MDB
      )
      record('DATA-05 新增表与列齐备', after >= before && cols === 8, `表 ${before}→${after}，新增列命中=${cols}/8`)
    } finally {
      const drop = mysql(['-e', `DROP DATABASE IF EXISTS \`${MDB}\``])
      record('DATA-05 清理本次临时库', drop.status === 0, drop.status === 0 ? `${MDB} 已删除` : drop.err.slice(0, 120))
    }
  }

  const code = summary()
  process.exit(code ? 1 : 0)
}

main().catch((e) => {
  console.log('ERR', e.message)
  process.exit(1)
})
