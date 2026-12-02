/**
 * 集成测试脚本公共库
 *
 * 前置：
 *   1. 独立测试库已按 docs/database/sql/schema.sql 与 seed.sql 初始化
 *   2. 后端以 mysql,dev 档启动在 8080
 *
 * 环境变量（除 IT_DB_PASSWORD 外均有默认值）：
 *   IT_DB_HOST       数据库主机，默认 127.0.0.1
 *   IT_DB_PORT       数据库端口，默认 3306
 *   IT_DB_USER       数据库账号，默认 root
 *   IT_DB_PASSWORD   数据库密码，必填
 *   IT_DB_NAME       测试库名，默认 emall_test（库名必须带 test 标识，否则拒绝重置）
 *   IT_DATA_DB       DATA 组专用库，默认 `${IT_DB_NAME}_data`，与主库隔离，避免清掉管理员
 *   IT_DB_ALLOW_RESET  设为 1 时跳过库归属校验（仅限明确知道目标库可被覆盖时使用）
 *   IT_MYSQL_BIN     mysql 客户端路径，默认取 PATH 中的 mysql
 *   IT_API_BASE      后端地址，默认 http://127.0.0.1:8080/api/v1
 *   IT_ADMIN_USER    管理员账号，默认 admin
 *   IT_ADMIN_PASSWORD 管理员密码，缺省时跳过管理端相关断言
 */
const { spawnSync } = require('child_process')
const { randomUUID } = require('node:crypto')
const fs = require('fs')
const path = require('path')

const REPO = path.resolve(__dirname, '../../..')
const BASE = process.env.IT_API_BASE || 'http://127.0.0.1:8080/api/v1'
const MYSQL = process.env.IT_MYSQL_BIN || 'mysql'
const DB = process.env.IT_DB_NAME || 'emall_test'
const DB_USER = process.env.IT_DB_USER || 'root'
const DB_PASSWORD = process.env.IT_DB_PASSWORD || ''
const ADMIN_USER = process.env.IT_ADMIN_USER || 'admin'
const ADMIN_PASSWORD = process.env.IT_ADMIN_PASSWORD || ''

if (!DB_PASSWORD) {
  console.error('缺少 IT_DB_PASSWORD，请先设置数据库密码后再执行。')
  process.exit(2)
}

const mysqlArgs = (...rest) => [
  '-h',
  process.env.IT_DB_HOST || '127.0.0.1',
  '-P',
  process.env.IT_DB_PORT || '3306',
  '-u',
  DB_USER,
  '--default-character-set=utf8mb4',
  ...rest
]

const rows = []
const record = (name, ok, detail = '') => {
  rows.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(34)} ${detail}`)
}

function mysql(args, input) {
  const r = spawnSync(MYSQL, mysqlArgs(...args), {
    env: { ...process.env, MYSQL_PWD: DB_PASSWORD },
    encoding: 'utf8',
    input
  })
  if (r.error) throw new Error(`无法执行 mysql 客户端（${MYSQL}）：${r.error.message}`)
  return { status: r.status, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() }
}

/**
 * 执行 SQL 并返回行（制表符分隔，NULL 显示为 NULL）
 *
 * 退出码非 0 直接抛错：查询失败时 mysql 客户端的 stdout 为空，
 * 若继续把空串交给 Number() 会得到 0，断言就可能误判通过。
 */
const sql = (q, db = DB) => {
  const r = mysql(['-N', '-B', db, '-e', q])
  if (r.status !== 0) {
    throw new Error(`SQL 执行失败（库 ${db}）：${r.err.slice(0, 200)}\n  ${q.replace(/\s+/g, ' ').slice(0, 180)}`)
  }
  return r
}

/** 执行返回单个数字的 SQL；空输出或非数字直接报错，不做隐式转换 */
const sqlNum = (q, db = DB) => {
  const out = sql(q, db).out
  if (out === '') throw new Error(`SQL 无输出，无法断言：${q}`)
  const n = Number(out)
  if (!Number.isFinite(n)) throw new Error(`SQL 输出不是数字（${out.slice(0, 60)}）：${q}`)
  return n
}

/** 执行 SQL，返回是否报错与错误码（预期失败的场景专用，不抛错） */
function sqlExpectError(q, db = DB) {
  const r = mysql(['-N', '-B', db, '-e', q])
  if (r.status === 0) return { failed: false }
  const m = /ERROR (\d+)/.exec(r.err)
  return { failed: true, code: m ? Number(m[1]) : 0, msg: r.err }
}

function importSql(file, db = DB) {
  const abs = path.join(REPO, file)
  const r = spawnSync(MYSQL, mysqlArgs(db), {
    env: { ...process.env, MYSQL_PWD: DB_PASSWORD },
    encoding: 'utf8',
    input: fs.readFileSync(abs, 'utf8')
  })
  if (r.status !== 0) throw new Error(`${file} 导入失败：${r.stderr}`)
}

/** 把一段 SQL 文本灌进指定库（用于迁移脚本与临时库） */
function runSqlText(text, db) {
  return spawnSync(MYSQL, mysqlArgs(db), {
    env: { ...process.env, MYSQL_PWD: DB_PASSWORD },
    encoding: 'utf8',
    input: text
  })
}

/* ---------- 重置目标校验 ---------- */

/**
 * 「策略性拒绝」与「执行出错」是两件事，调用方需要靠退出码区分。
 * 拒绝统一抛 RefusedError（code='REFUSED'），入口脚本据此返回 2；其余异常返回 1。
 */
class RefusedError extends Error {
  constructor(message) {
    super(message)
    this.name = 'RefusedError'
    this.code = 'REFUSED'
  }
}

const SYSTEM_DBS = new Set(['mysql', 'information_schema', 'performance_schema', 'sys'])
/** 只允许重置名字里带 test 标识的库，避免误指向有真实数据的库 */
const TEST_DB_PATTERN = /(^|[_-])test($|[_-])/i
const SCHEMA_FILE = 'docs/database/sql/schema.sql'
/**
 * 库归属标记表：本脚本首次接管某个库时写入，之后不再要求显式确认。
 *
 * 仅靠「库名带 test + 表都是本项目定义」并不足以证明可清空：共享联调库
 * 往往也是这个形状。所以要求库里有本脚本自己的标记，否则一律拒绝。
 */
const MARKER_TABLE = 'it_reset_marker'

function listTables(db) {
  const r = mysql(['-N', '-B', '-e', `SHOW TABLES FROM \`${db}\``])
  if (r.status !== 0) {
    if (/Unknown database/i.test(r.err)) {
      throw new Error(`库 ${db} 不存在，请先创建：CREATE DATABASE \`${db}\` DEFAULT CHARACTER SET utf8mb4`)
    }
    throw new Error(`无法读取库 ${db} 的表清单：${r.err.slice(0, 150)}`)
  }
  return r.out ? r.out.split('\n').map((s) => s.trim()).filter(Boolean) : []
}

const assertDbName = (db) => {
  if (!/^[A-Za-z0-9_]+$/.test(db)) throw new RefusedError(`库名 ${db} 含非法字符，拒绝执行重置`)
}

/** 建库（不存在时创建），返回是否本次新建 */
function ensureDatabase(db) {
  assertDbName(db)
  const existed = mysql(['-N', '-B', '-e', `SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name='${db}'`])
  if (existed.status !== 0) throw new Error(`无法查询库 ${db} 是否存在：${existed.err.slice(0, 150)}`)
  const created = mysql(['-e', `CREATE DATABASE IF NOT EXISTS \`${db}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`])
  if (created.status !== 0) throw new Error(`创建库 ${db} 失败：${created.err.slice(0, 150)}`)
  const isNew = existed.out === '0'
  // 库名拼错时会静默建一个空库并初始化进去，日志与正常重置几乎一样；这一行便于回溯
  if (isNew) console.log(`[db] 库 ${db} 不存在，已新建空库——请确认 IT_DB_NAME 没有拼错`)
  return isNew
}

/** 写入/刷新库归属标记；schema.sql 只用 DROP TABLE 删它自己那 13 张表，标记会保留 */
function writeMarker(db) {
  const host = process.env.IT_DB_HOST || '127.0.0.1'
  const sqlText =
    `CREATE TABLE IF NOT EXISTS \`${db}\`.\`${MARKER_TABLE}\` (` +
    'id TINYINT NOT NULL PRIMARY KEY, created_at DATETIME NOT NULL, host VARCHAR(64) NOT NULL, note VARCHAR(128) NOT NULL' +
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;' +
    `INSERT IGNORE INTO \`${db}\`.\`${MARKER_TABLE}\` VALUES (1, NOW(), '${host}', 'emall integration test runner')`
  const r = mysql(['-e', sqlText])
  if (r.status !== 0) throw new Error(`写入库归属标记失败（${db}）：${r.err.slice(0, 150)}`)
}

const hasMarker = (tables) => tables.some((t) => t.toLowerCase() === MARKER_TABLE)

/**
 * 重置会执行含 DROP TABLE 的 schema.sql，落库前必须确认目标是本次测试专用的库。
 *
 * 四道校验：库名合法、非系统库、库名带 test 标识、库由本脚本接管过（有标记表）。
 * 空库视为首次接管，重置后写入标记；已有数据却没有标记的库一律拒绝，
 * 因为它可能是共享联调库——即使表结构与本项目完全一致。
 * 确需覆盖时设 IT_DB_ALLOW_RESET=1，日志会标注「强制」，重置后同样写入标记。
 */
function assertResettable(db = DB) {
  assertDbName(db)
  if (SYSTEM_DBS.has(db.toLowerCase())) throw new RefusedError(`拒绝重置系统库 ${db}`)

  const force = process.env.IT_DB_ALLOW_RESET === '1'
  if (!TEST_DB_PATTERN.test(db) && !force) {
    throw new RefusedError(
      `拒绝重置 ${db}：库名不含 test 标识。请把 IT_DB_NAME 指向专用测试库（如 emall_test）；` +
        '确认目标库可被覆盖后再设 IT_DB_ALLOW_RESET=1 强制执行。'
    )
  }

  ensureDatabase(db)
  const tables = listTables(db)
  const mine = hasMarker(tables)
  const nonEmpty = tables.length > 0

  if (nonEmpty && !mine && !force) {
    throw new RefusedError(
      `拒绝重置 ${db}：库中已有 ${tables.length} 张表（${tables.slice(0, 5).join(', ')}…）` +
        `但缺少本脚本的归属标记表 ${MARKER_TABLE}，无法确认该库由测试创建，` +
        '共享联调库的表结构可能与本项目完全一致。请新建专用测试库；' +
        '确认该库可被清空后再设 IT_DB_ALLOW_RESET=1 接管一次（之后会写入标记，无需再设）。'
    )
  }

  const host = process.env.IT_DB_HOST || '127.0.0.1'
  const port = process.env.IT_DB_PORT || '3306'
  const state = !nonEmpty ? '空库，首次接管' : mine ? `已接管（${MARKER_TABLE}）` : '无标记，强制接管'
  console.log(`[reset] 目标库 ${db} @${host}:${port}（${state}${force ? '，IT_DB_ALLOW_RESET=1' : ''}）`)
}

/**
 * 备份 ADMIN 账号：重置会清表，而管理员由后端启动时初始化，不备份就无法再次登录。
 * 连同 status 一起备份——写死 ACTIVE 会把停用的账号悄悄启用。
 */
function captureAdmins(db = DB) {
  const r = mysql([
    '-N',
    '-B',
    db,
    '-e',
    "SELECT login_name,password_hash,display_name,status FROM user_account WHERE role='ADMIN'"
  ])
  if (r.status !== 0 || !r.out) return []
  return r.out
    .split('\n')
    .map((line) => line.split('\t'))
    .filter((parts) => parts.length === 4 && parts[0] && parts[1])
}

function restoreAdmins(rows, db = DB) {
  const esc = (v) => v.replace(/'/g, "''")
  for (const [loginName, hash, displayName, status] of rows) {
    const r = mysql([
      db,
      '-e',
      'INSERT INTO user_account (login_name,password_hash,display_name,role,gender,is_verified,points,status) VALUES ' +
        `('${esc(loginName)}','${esc(hash)}','${esc(displayName || '管理员')}','ADMIN','UNKNOWN',1,0,'${esc(status || 'ACTIVE')}')`
    ])
    if (r.status !== 0) throw new Error(`恢复管理员 ${loginName} 失败：${r.err.slice(0, 150)}`)
  }
  if (rows.length) {
    const off = rows.filter((r) => r[3] !== 'ACTIVE').map((r) => r[0])
    console.log(`[reset] 已恢复 ${rows.length} 个管理员账号${off.length ? `（其中 ${off.join('、')} 保持原状态非 ACTIVE）` : ''}`)
  }
}

/**
 * 重置为基线夹具：先建表再灌种子数据
 * @param {{ keepAdmin?: boolean, db?: string }} [opts]
 *   keepAdmin 为 true 时备份并写回 ADMIN 账号（管理端断言需要），保留原 status
 *   db 指定目标库，默认 IT_DB_NAME；DATA 组用独立库以免清掉主库管理员
 */
async function resetDb({ keepAdmin = false, db = DB } = {}) {
  assertResettable(db)
  const admins = keepAdmin ? captureAdmins(db) : []
  importSql(SCHEMA_FILE, db)
  importSql('docs/database/sql/seed.sql', db)
  restoreAdmins(admins, db)
  writeMarker(db)
  return admins.length
}

async function api(method, p, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const r = await fetch(BASE + p, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  let json = null
  try {
    json = await r.json()
  } catch {
    json = null
  }
  return { status: r.status, body: json, data: json?.data, code: json?.code }
}

const get = (p, o) => api('GET', p, o)
const post = (p, o) => api('POST', p, o)
const put = (p, o) => api('PUT', p, o)
const del = (p, o) => api('DELETE', p, o)

async function verifyApiTargetsSqlDb() {
  // 写入每轮独有的名称，以同一件种子商品区分内容相同的两套数据库。
  const originalName = sql('SELECT HEX(name) FROM product WHERE id = 1').out
  if (!/^(?:[0-9A-F]{2})+$/.test(originalName)) {
    throw new Error('无法读取种子商品 1 的名称，已在任何 API 写请求前停止。')
  }
  const marker = `it-db-probe-${randomUUID()}`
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

async function login(account, password = '123456') {
  const r = await post('/auth/login', { body: { account, password } })
  return r.data?.token
}

async function adminLogin() {
  if (!ADMIN_PASSWORD) return null
  const r = await post('/admin/auth/login', { body: { username: ADMIN_USER, password: ADMIN_PASSWORD } })
  return r.data?.token
}

function summary(label = '') {
  const bad = rows.filter((r) => !r.ok)
  if (label) console.log(`\n${label}`)
  console.log(`合计：PASS ${rows.length - bad.length} / FAIL ${bad.length}`)
  return bad.length
}

module.exports = {
  REPO,
  BASE,
  DB,
  MARKER_TABLE,
  ADMIN_PASSWORD,
  RefusedError,
  rows,
  record,
  sql,
  sqlNum,
  sqlExpectError,
  mysql,
  listTables,
  hasMarker,
  ensureDatabase,
  writeMarker,
  assertResettable,
  captureAdmins,
  restoreAdmins,
  importSql,
  runSqlText,
  resetDb,
  verifyApiTargetsSqlDb,
  api,
  get,
  post,
  put,
  del,
  login,
  adminLogin,
  summary
}
