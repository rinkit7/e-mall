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
 *   IT_DB_ALLOW_RESET  设为 1 时跳过库名与外来表校验（仅限明确知道目标库可被覆盖时使用）
 *   IT_MYSQL_BIN     mysql 客户端路径，默认取 PATH 中的 mysql
 *   IT_API_BASE      后端地址，默认 http://127.0.0.1:8080/api/v1
 *   IT_ADMIN_USER    管理员账号，默认 admin
 *   IT_ADMIN_PASSWORD 管理员密码，缺省时跳过管理端相关断言
 */
const { spawnSync } = require('child_process')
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

const SYSTEM_DBS = new Set(['mysql', 'information_schema', 'performance_schema', 'sys'])
/** 只允许重置名字里带 test 标识的库，避免误指向有真实数据的库 */
const TEST_DB_PATTERN = /(^|[_-])test($|[_-])/i
const SCHEMA_FILE = 'docs/database/sql/schema.sql'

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

/**
 * 重置会执行含 DROP TABLE 的 schema.sql，落库前必须确认目标是专用测试库。
 * 三道校验：不允许系统库、库名需带 test 标识、库中不应存在本项目以外的表。
 * 确需覆盖时设 IT_DB_ALLOW_RESET=1。
 */
function assertResettable(db = DB) {
  if (!/^[A-Za-z0-9_]+$/.test(db)) throw new Error(`库名 ${db} 含非法字符，拒绝执行重置`)
  if (SYSTEM_DBS.has(db.toLowerCase())) throw new Error(`拒绝重置系统库 ${db}`)

  const force = process.env.IT_DB_ALLOW_RESET === '1'
  if (!TEST_DB_PATTERN.test(db) && !force) {
    throw new Error(
      `拒绝重置 ${db}：库名不含 test 标识。请把 IT_DB_NAME 指向专用测试库（如 emall_test）；` +
        '确认目标库可被覆盖后再设 IT_DB_ALLOW_RESET=1 强制执行。'
    )
  }

  const schemaText = fs.readFileSync(path.join(REPO, SCHEMA_FILE), 'utf8')
  const known = new Set(
    [...schemaText.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?(\w+)`?/gi)].map((m) => m[1].toLowerCase())
  )
  const foreign = listTables(db).filter((t) => !known.has(t.toLowerCase()))
  if (foreign.length && !force) {
    throw new Error(
      `拒绝重置 ${db}：库中存在 ${SCHEMA_FILE} 未定义的表（${foreign.slice(0, 5).join(', ')}），` +
        '疑似不是专用测试库。请换库；确认这些表可被删除后再设 IT_DB_ALLOW_RESET=1。'
    )
  }

  const host = process.env.IT_DB_HOST || '127.0.0.1'
  const port = process.env.IT_DB_PORT || '3306'
  console.log(`[reset] 目标库 ${db} @${host}:${port}${force ? '（IT_DB_ALLOW_RESET=1 强制）' : ''}`)
}

/** 备份 ADMIN 账号：重置会清表，而管理员由后端启动时初始化，不重置就无法再次登录 */
function captureAdmins() {
  const r = mysql(['-N', '-B', DB, '-e', "SELECT login_name, password_hash FROM user_account WHERE role='ADMIN'"])
  if (r.status !== 0 || !r.out) return []
  return r.out
    .split('\n')
    .map((line) => line.split('\t'))
    .filter((parts) => parts.length === 2 && parts[0] && parts[1])
}

function restoreAdmins(rows) {
  for (const [loginName, hash] of rows) {
    const esc = (v) => v.replace(/'/g, "''")
    mysql([
      DB,
      '-e',
      "INSERT INTO user_account (login_name,password_hash,display_name,role,gender,is_verified,points,status) VALUES " +
        `('${esc(loginName)}','${esc(hash)}','管理员','ADMIN','UNKNOWN',1,0,'ACTIVE')`
    ])
  }
  if (rows.length) console.log(`[reset] 已恢复 ${rows.length} 个管理员账号`)
}

/**
 * 重置为基线夹具：先建表再灌种子数据
 * @param {{ keepAdmin?: boolean }} [opts] keepAdmin 为 true 时保留 ADMIN 账号（管理端断言需要）
 */
async function resetDb({ keepAdmin = false } = {}) {
  assertResettable(DB)
  const admins = keepAdmin ? captureAdmins() : []
  importSql(SCHEMA_FILE)
  importSql('docs/database/sql/seed.sql')
  restoreAdmins(admins)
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
  ADMIN_PASSWORD,
  rows,
  record,
  sql,
  sqlNum,
  sqlExpectError,
  mysql,
  listTables,
  assertResettable,
  importSql,
  runSqlText,
  resetDb,
  api,
  get,
  post,
  put,
  del,
  login,
  adminLogin,
  summary
}
