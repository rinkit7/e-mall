/**
 * GUARD：重置保护与账号状态的反向用例
 *
 * 覆盖以下误操作：
 *   1. 表结构与本项目一致、但并非本脚本创建的库被误清空（GUARD-01 ~ 05）
 *   2. 停用的管理员在重置后被动启用（GUARD-06）
 *   3. init.cjs 入口把「拒绝」与「出错」混成同一个退出码（GUARD-07）
 *   4. 售后脚本的 API 指向另一套同样有种子数据的后端（GUARD-08）
 *
 * GUARD-06 会重置主测试库，脚本末尾把管理员状态恢复成运行前的值，因此
 * 需要放在执行顺序的最后（见 README）。前置：主库已由 init.cjs 接管。
 */
const { randomBytes } = require('node:crypto')
const { execFile, spawnSync } = require('node:child_process')
const { createServer } = require('node:http')
const path = require('node:path')
const { promisify } = require('node:util')
const {
  record,
  sql,
  sqlNum,
  resetDb,
  importSql,
  listTables,
  assertResettable,
  captureAdmins,
  mysql,
  summary,
  DB,
  REPO,
  MARKER_TABLE,
  ADMIN_PASSWORD,
  post
} = require('./lib.cjs')

const SCHEMA = 'docs/database/sql/schema.sql'
const SEED = 'docs/database/sql/seed.sql'
const runId = randomBytes(8).toString('hex')
const emptyDb = `emall_test_guard_empty_${runId}`
const sharedDb = `emall_test_guard_shared_${runId}`
const plainDb = `emall_guard_plain_${runId}`
const createdDatabases = []
/** lib.cjs 的 hasMarker 收的是表名数组，这里收库名，包一层免得到处写 listTables */
const dbHasMarker = (db) => listTables(db).some((t) => t.toLowerCase() === MARKER_TABLE)

function createTemporaryDatabase(db) {
  const result = mysql([
    '-e',
    `CREATE DATABASE \`${db}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`
  ])
  if (result.status !== 0) throw new Error(`创建临时库 ${db} 失败：${result.err.slice(0, 150)}`)
  createdDatabases.push(db)
}

function cleanupTemporaryDatabases() {
  const failures = []
  for (const db of createdDatabases) {
    try {
      const result = mysql(['-e', `DROP DATABASE IF EXISTS \`${db}\``])
      if (result.status !== 0) throw new Error(result.err)
    } catch (e) {
      failures.push(`${db}（${e.message.slice(0, 150)}）`)
    }
  }
  return failures
}

/** 断言某次调用被拒绝，且原因里包含期望的关键词 */
const expectReject = (fn, keyword) => {
  try {
    fn()
    return { rejected: false, msg: '未抛出异常，重置被放行' }
  } catch (e) {
    return { rejected: true, msg: e.message, matched: e.message.includes(keyword) }
  }
}

/** 记录 GUARD-06 开始前的管理员状态，异常中断时按它兜底恢复 */
let adminGuard = null // { loginName, status }

async function verifyAfterSaleWrongApi(db) {
  const seedName = sql('SELECT name FROM product WHERE id = 1', db).out
  const requests = []
  const server = createServer((req, res) => {
    requests.push(`${req.method} ${req.url}`)
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ code: 0, data: { id: 1, name: seedName } }))
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })

  try {
    const env = {
      ...process.env,
      IT_DB_NAME: db,
      IT_API_BASE: `http://127.0.0.1:${server.address().port}/api/v1`
    }
    const run = promisify(execFile)
    let failure
    try {
      await run(process.execPath, [path.join(__dirname, 'after-sales.cjs')], { cwd: REPO, env, timeout: 30000 })
    } catch (error) {
      failure = error
    }
    const nameRestored = sql('SELECT name FROM product WHERE id = 1', db).out === seedName
    record('GUARD-08 售后脚本拒绝错库 API，只发读取请求并恢复商品夹具',
      failure?.code === 1 && failure.stderr.includes('IT_API_BASE 与 SQL 测试库不匹配') &&
      requests.length === 1 && requests[0] === 'GET /api/v1/products/1' && nameRestored,
      `exit=${failure?.code ?? 0} 请求=${requests.join(', ')} 夹具恢复=${nameRestored}`)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

const main = async () => {
  /* ---------- GUARD-01 空库首次接管 ---------- */
  createTemporaryDatabase(emptyDb)
  await resetDb({ db: emptyDb })
  const t1 = sqlNum(
    `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name<>'${MARKER_TABLE}'`,
    emptyDb
  )
  record('GUARD-01 空库首次接管成功', t1 === 13 && dbHasMarker(emptyDb), `业务表=${t1} 标记=${dbHasMarker(emptyDb)}`)

  /* ---------- GUARD-02 已接管库可重复重置 ---------- */
  let again
  try {
    await resetDb({ db: emptyDb })
    again = { ok: true }
  } catch (e) {
    again = { ok: false, msg: e.message }
  }
  const t2 = sqlNum('SELECT COUNT(*) FROM product', emptyDb)
  record('GUARD-02 已接管库可重复重置', again.ok && t2 === 5, again.ok ? `商品数=${t2}` : again.msg.slice(0, 90))

  /* ---------- GUARD-03 同结构但无标记的库拒绝重置（P1 反向用例） ---------- */
  createTemporaryDatabase(sharedDb)
  importSql(SCHEMA, sharedDb)
  importSql(SEED, sharedDb)
  sql("UPDATE product SET name='共享联调库商品，不得被删' WHERE id=1", sharedDb)
  const beforeCount = sqlNum('SELECT COUNT(*) FROM product', sharedDb)

  const reject = expectReject(() => assertResettable(sharedDb), MARKER_TABLE)
  record('GUARD-03 同结构无标记库拒绝重置', reject.rejected && reject.matched,
    reject.rejected ? `原因=${reject.msg.slice(0, 70)}…` : reject.msg)

  // 拒绝必须发生在任何 DROP 之前：表结构与数据都还在
  const afterCount = sqlNum('SELECT COUNT(*) FROM product', sharedDb)
  const keptName = sql('SELECT name FROM product WHERE id=1', sharedDb).out
  record('GUARD-03 拒绝时未执行任何 DROP',
    afterCount === beforeCount && keptName.includes('共享联调库'),
    `商品数 ${beforeCount}→${afterCount}，商品名仍为「${keptName.slice(0, 10)}…」`)

  /* ---------- GUARD-04 显式确认后可接管 ---------- */
  const prevForce = process.env.IT_DB_ALLOW_RESET
  process.env.IT_DB_ALLOW_RESET = '1'
  let adopted
  try {
    await resetDb({ db: sharedDb })
    adopted = { ok: true }
  } catch (e) {
    adopted = { ok: false, msg: e.message }
  } finally {
    if (prevForce === undefined) delete process.env.IT_DB_ALLOW_RESET
    else process.env.IT_DB_ALLOW_RESET = prevForce
  }
  const adoptedName = sql('SELECT name FROM product WHERE id=1', sharedDb).out
  record('GUARD-04 显式 IT_DB_ALLOW_RESET=1 可接管',
    adopted.ok && dbHasMarker(sharedDb) && !adoptedName.includes('共享联调库'),
    adopted.ok ? `已接管并写入标记，商品名复原为「${adoptedName.slice(0, 8)}」` : adopted.msg.slice(0, 100))

  /* ---------- GUARD-05 库名与系统库校验 ---------- */
  const nameReject = expectReject(() => assertResettable(plainDb), 'test')
  const sysReject = expectReject(() => assertResettable('mysql'), '系统库')
  record('GUARD-05 库名不含 test 被拒绝', nameReject.rejected && nameReject.matched,
    nameReject.rejected ? nameReject.msg.slice(0, 56) : nameReject.msg)
  record('GUARD-05 系统库被拒绝', sysReject.rejected && sysReject.matched,
    sysReject.rejected ? sysReject.msg.slice(0, 40) : sysReject.msg)

  /* ---------- GUARD-06 停用管理员重置后仍不可登录（P2 反向用例） ---------- */
  const originals = captureAdmins(DB)
  if (!ADMIN_PASSWORD || !originals.length) {
    record('GUARD-06 停用管理员重置后仍不可登录', false,
      !originals.length ? '主库无 ADMIN 账号，请先执行 init.cjs（阻塞）' : '未设置 IT_ADMIN_PASSWORD（阻塞）')
  } else {
    const loginName = originals[0][0]
    const originalStatus = originals[0][3] || 'ACTIVE'
    adminGuard = { loginName, status: originalStatus }
    const setStatus = (s) => sql(`UPDATE user_account SET status='${s}' WHERE login_name='${loginName}'`, DB)
    const tryLogin = () => post('/admin/auth/login', { body: { username: loginName, password: ADMIN_PASSWORD } })
    try {
      await resetDb({ db: DB, keepAdmin: true })
      setStatus('ACTIVE')
      const baseline = await tryLogin()
      record('GUARD-06 基线启用状态可登录', baseline.code === 0, `账号=${loginName} code=${baseline.code}`)

      setStatus('DISABLED')
      const disabled = await tryLogin()
      record('GUARD-06 停用后登录返回 40302', disabled.code === 40302, `HTTP=${disabled.status} code=${disabled.code}`)

      // 带 keepAdmin 重置：状态必须原样保留，不能被恢复语句写成 ACTIVE
      await resetDb({ db: DB, keepAdmin: true })
      const statusAfter = sql(`SELECT status FROM user_account WHERE login_name='${loginName}'`, DB).out
      const relogin = await tryLogin()
      record('GUARD-06 重置后状态保持 DISABLED', statusAfter === 'DISABLED', `状态=${statusAfter}`)
      record('GUARD-06 重置后仍返回 40302', relogin.code === 40302, `HTTP=${relogin.status} code=${relogin.code}`)
    } finally {
      setStatus(originalStatus)
      adminGuard = null
    }
    const restored = await tryLogin()
    record('GUARD-06 收尾恢复原状态可登录', restored.code === 0, `状态已恢复为 ${originalStatus}`)
  }

  /* ---------- GUARD-07 init.cjs 入口：退出码区分「拒绝」与「出错」 ---------- */
  // 之前 init 自己抄了一份归属判定，只抄了一半：「有表无标记」exit 2，
  // 而「库名不带 test」「系统库」落进 assertResettable 被 catch 成 exit 1，
  // 调用方无法靠退出码区分「被策略拒绝」和「执行失败」。这里直接验入口行为。
  const runInit = (db) => {
    const env = { ...process.env, IT_DB_NAME: db }
    delete env.IT_DB_ALLOW_RESET
    const r = spawnSync(process.execPath, [path.join(__dirname, 'init.cjs')], {
      cwd: REPO,
      env,
      encoding: 'utf8',
      timeout: 180000
    })
    return { status: r.status, output: `${r.stdout || ''}${r.stderr || ''}`.trim().replace(/\s+/g, ' ') }
  }

  const initEmptyDb = `emall_test_guard_init_${runId}`
  createTemporaryDatabase(initEmptyDb)
  const initEmpty = runInit(initEmptyDb)
  const initTables = sqlNum(
    `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name<>'${MARKER_TABLE}'`,
    initEmptyDb
  )
  record(
    'GUARD-07 init 入口空库接管成功（exit 0）',
    initEmpty.status === 0 && initTables === 13 && dbHasMarker(initEmptyDb),
    initEmpty.status === 0
      ? `exit=0 业务表=${initTables} 标记=${dbHasMarker(initEmptyDb)}`
      : `exit=${initEmpty.status} ${initEmpty.output.slice(-90)}`
  )

  const initPlainDb = `emall_test_guard_initplain_${runId}`
  createTemporaryDatabase(initPlainDb)
  importSql(SCHEMA, initPlainDb)
  const plainTablesBefore = sqlNum(
    'SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()',
    initPlainDb
  )
  const initRefused = runInit(initPlainDb)
  const plainTablesAfter = sqlNum(
    'SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()',
    initPlainDb
  )
  record(
    'GUARD-07 init 入口无标记库拒绝且 exit 2（非 1）、表未动',
    initRefused.status === 2 && plainTablesAfter === plainTablesBefore && !dbHasMarker(initPlainDb),
    `exit=${initRefused.status} 表数 ${plainTablesBefore}→${plainTablesAfter}`
  )

  /* ---------- GUARD-08 验证售后入口遇到错库 API 时只读 ---------- */
  await verifyAfterSaleWrongApi(initEmptyDb)

  /* ---------- 清理 ---------- */
  const cleanupFailures = cleanupTemporaryDatabases()
  record('GUARD 清理临时库', cleanupFailures.length === 0,
    cleanupFailures.length ? `未删除 ${cleanupFailures.join('、')}` : `已删除本次创建的 ${createdDatabases.length} 个库`)

  const code = summary()
  process.exit(code ? 1 : 0)
}

main().catch((e) => {
  console.log('ERR', e.message)
  // 兜底：异常中断时把管理员恢复到运行前状态，避免主库停在 DISABLED
  try {
    if (adminGuard) {
      mysql([DB, '-e', `UPDATE user_account SET status='${adminGuard.status}' WHERE login_name='${adminGuard.loginName}'`])
      console.log(`[guard] 已恢复 ${adminGuard.loginName} 为 ${adminGuard.status}`)
    }
  } catch {}
  const cleanupFailures = cleanupTemporaryDatabases()
  if (cleanupFailures.length) console.log('ERR 未删除临时库', cleanupFailures.join('、'))
  process.exit(1)
})
