/**
 * IT-REC-01 ~ IT-REC-05 商品推荐联调用例
 *
 * 环境变量：见 lib.cjs。另需 IT_JWT_SECRET（与后端 EMALL_JWT_SECRET 一致）才能构造过期令牌；
 * 未设置时跳过「过期 JWT」一条，其余照常执行。
 */
const crypto = require('crypto')
const { record, sql, sqlNum, resetDb, get, login, summary } = require('./lib.cjs')

const SECRET = process.env.IT_JWT_SECRET || ''
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')

function signToken(payload) {
  const head = b64({ alg: 'HS256', typ: 'JWT' })
  const body = b64(payload)
  const sig = crypto.createHmac('sha256', SECRET).update(`${head}.${body}`).digest('base64url')
  return `${head}.${body}.${sig}`
}

const reasonOf = (list) => list.map((p) => `${p.name}｜${p.reason}`).join(' / ')
const idsOf = (list) => list.map((p) => p.id)

const main = async () => {
  // 保留管理员：后续 guard 组要用它验证停用账号在重置后的状态
  await resetDb({ keepAdmin: true })

  /* ---------- IT-REC-01 冷启动推荐 ---------- */
  const guest = await get('/recommendations?limit=10')
  const gl = guest.data || []
  record('REC-01 游客返回热门推荐', guest.status === 200 && guest.code === 0 && gl.length > 0,
    `条数=${gl.length} ${reasonOf(gl)}`)
  record('REC-01 排除下架商品', !idsOf(gl).includes(4), `含商品4=${idsOf(gl).includes(4)}`)
  record('REC-01 游客无个性化理由',
    !gl.some((p) => p.reason.includes('购买偏好') || p.reason.includes('加购偏好')), reasonOf(gl))

  /* ---------- IT-REC-02 个性化与隔离 ---------- */
  const t1 = await login('2023001')
  const t2 = await login('2023002')
  const r1 = (await get('/recommendations?limit=10', { token: t1 })).data
  const r2 = (await get('/recommendations?limit=10', { token: t2 })).data
  record('REC-02 小明命中购买偏好', r1.some((p) => p.reason.includes('购买偏好')), reasonOf(r1))
  record('REC-02 小红命中购买偏好', r2.some((p) => p.reason.includes('购买偏好')), reasonOf(r2))
  record('REC-02 两人排序存在差异', JSON.stringify(idsOf(r1)) !== JSON.stringify(idsOf(r2)),
    `小明=${idsOf(r1)} 小红=${idsOf(r2)}`)

  /* ---------- IT-REC-03 商品与分类过滤 ---------- */
  sql("INSERT INTO product (id,name,category_id,price_cent,stock_quantity,sales_count,status) VALUES (900,'联调零库存商品',11,100,0,999,'ON_SALE'),(901,'联调禁用分类商品',12,100,5,999,'ON_SALE')")
  sql('UPDATE product_category SET status=0 WHERE id=12')
  try {
    const f = (await get('/recommendations?limit=50')).data
    const ids = idsOf(f)
    record('REC-03 排除零库存', !ids.includes(900), `含900=${ids.includes(900)}`)
    record('REC-03 排除禁用分类商品', !ids.includes(901) && !ids.includes(2),
      `含901=${ids.includes(901)} 含2=${ids.includes(2)}`)
    record('REC-03 无重复商品', new Set(ids).size === ids.length, `总数=${ids.length} 去重=${new Set(ids).size}`)
  } finally {
    sql('DELETE FROM product WHERE id IN (900,901)')
    sql('UPDATE product_category SET status=1 WHERE id=12')
  }

  /* ---------- IT-REC-04 参数边界 ---------- */
  for (const v of ['0', '51', 'abc']) {
    const r = await get(`/recommendations?limit=${v}`)
    record(`REC-04 limit=${v} 返回 40001`, r.status === 400 && r.code === 40001, `HTTP=${r.status} code=${r.code}`)
  }
  const two = (await get('/recommendations?limit=2')).data
  record('REC-04 limit=2 最多 2 条', two.length <= 2, `条数=${two.length}`)
  const many = (await get('/recommendations?limit=50')).data
  const total = sqlNum("SELECT COUNT(*) FROM product WHERE status='ON_SALE' AND stock_quantity>0")
  record('REC-04 候选不足返回实际数量', many.length === total, `返回=${many.length} 库内候选=${total}`)

  /* ---------- IT-REC-05 可选与无效鉴权 ---------- */
  const noAuth = await get('/recommendations?limit=3')
  record('REC-05 缺少头返回游客结果', noAuth.status === 200 && noAuth.code === 0, `HTTP=${noAuth.status}`)

  const tampered = await get('/recommendations?limit=3', {
    token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.bad-signature'
  })
  record('REC-05 篡改 JWT 返回 40101', tampered.status === 401 && tampered.code === 40101,
    `HTTP=${tampered.status} code=${tampered.code}`)

  if (SECRET.length >= 32) {
    const expired = signToken({ iss: 'e-mall', sub: '1', role: 'USER', iat: 1700000000, exp: 1700003600 })
    const expRes = await get('/recommendations?limit=3', { token: expired })
    record('REC-05 过期 JWT 返回 40101', expRes.status === 401 && expRes.code === 40101,
      `HTTP=${expRes.status} code=${expRes.code}`)
  } else {
    record('REC-05 过期 JWT 返回 40101', false, '未设置 IT_JWT_SECRET，跳过（阻塞）')
  }

  if (SECRET.length >= 32) {
    // 用同一密钥自签 ADMIN 角色令牌：重置夹具后管理员账号不在库内，直接构造更稳定
    const now = Math.floor(Date.now() / 1000)
    const adminToken = signToken({ iss: 'e-mall', sub: '999', role: 'ADMIN', iat: now, exp: now + 3600 })
    const adminRes = await get('/recommendations?limit=3', { token: adminToken })
    record('REC-05 ADMIN 凭证返回 40301', adminRes.status === 403 && adminRes.code === 40301,
      `HTTP=${adminRes.status} code=${adminRes.code}`)
  } else {
    record('REC-05 ADMIN 凭证返回 40301', false, '未设置 IT_JWT_SECRET，跳过（阻塞）')
  }

  process.exit(summary() ? 1 : 0)
}

main().catch((e) => {
  console.log('ERR', e.message)
  process.exit(1)
})
