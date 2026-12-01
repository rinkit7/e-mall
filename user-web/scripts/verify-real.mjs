/**
 * 关闭 Mock 复验（VITE_USE_MOCK=false + 真实后端）
 * 覆盖：首页推荐（游客 / 登录）、分类两级筛选、价格排序、资料编辑。
 */
const DEV = process.env.SMOKE_BASE || 'http://127.0.0.1:5199'
const CDP = process.env.SMOKE_CDP || 'http://127.0.0.1:9222'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const targets = await (await fetch(`${CDP}/json/list`)).json()
const page = targets.find((t) => t.type === 'page')
if (!page) throw new Error('找不到页面调试目标')

const ws = new WebSocket(page.webSocketDebuggerUrl)
let seq = 0
const pending = new Map()
const consoleErrors = []
let loaded = false

ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data)
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id)
    pending.delete(msg.id)
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result)
    return
  }
  if (msg.method === 'Page.loadEventFired') loaded = true
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description ?? a.type).join(' '))
  }
})

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })

await new Promise((r) => ws.addEventListener('open', r))
await send('Page.enable')
await send('Runtime.enable')

// 控制台错误全程累积，按页归集：中途某页报错不会因为后续导航而被清掉
const pageReports = []
let currentPath = '(未导航)'
let pageStart = 0

async function goto(path) {
  pageReports.push({ path: currentPath, errors: consoleErrors.slice(pageStart) })
  currentPath = path
  pageStart = consoleErrors.length
  loaded = false
  await send('Page.navigate', { url: DEV + path })
  for (let i = 0; i < 60 && !loaded; i++) await sleep(50)
  await sleep(800)
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text)
  return r.result.value
}

const rows = []
const record = (name, ok, detail = '') => {
  rows.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(30)} ${detail}`)
}

const readRecommend = `(() => {
  const names = [...document.querySelectorAll('.recommend .card__name')].map((n) => n.textContent.trim())
  const reasons = [...document.querySelectorAll('.recommend .card__reason')].map((r) => r.textContent.trim())
  const banner = document.body.innerText.includes('演示数据')
  return { names, reasons, count: names.length, banner }
})()`

/* 1. 游客首页推荐：走真实接口 */
await goto('/')
await evaluate(`localStorage.clear()`)
await goto('/')
const guest = await evaluate(readRecommend)
record('游客推荐来自真实接口', guest.count > 0 && !guest.banner,
  `条数=${guest.count} 演示提示=${guest.banner} 理由=${guest.reasons.join(' / ')}`)
record('游客不出现个性化理由',
  !guest.reasons.some((r) => r.includes('购买偏好') || r.includes('加购偏好')),
  guest.reasons.join(' / '))
record('真实算法产出新品推荐理由', guest.reasons.includes('新品推荐'),
  guest.reasons.filter((r) => r === '新品推荐').length + ' 条')
record('推荐条数不超过上限 6', guest.count <= 6, `条数=${guest.count}`)

/* 2. 登录后个性化 */
await goto('/login')
await evaluate(`(() => {
  const inputs = document.querySelectorAll('input')
  const set = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })) }
  set(inputs[0], '2023001'); set(inputs[1], '123456')
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '登录')
  btn.click()
  return true
})()`)
await sleep(1200)
const token = await evaluate(`localStorage.getItem('emall_user_token') || ''`)
record('真实登录写入 JWT', token.split('.').length === 3, `段数=${token.split('.').length}`)

await goto('/')
const mine = await evaluate(readRecommend)
record('登录后推荐带个性化理由',
  mine.reasons.some((r) => r.includes('购买偏好') || r.includes('加购偏好')),
  `条数=${mine.count} 理由=${mine.reasons.join(' / ')}`)

/* 3. 分类两级筛选 */
await goto('/category')
await evaluate(`(() => {
  const btn = [...document.querySelectorAll('.category__item')].find((b) => b.textContent.trim() === '文具用品')
  if (btn) btn.click()
  return true
})()`)
await sleep(900)
const subs = await evaluate(`[...document.querySelectorAll('.chip')].map((c) => c.textContent.trim())`)
record('一级分类展开二级分类', subs.includes('笔类') && subs.includes('本册'), subs.join('/'))

await evaluate(`(() => {
  const chip = [...document.querySelectorAll('.chip')].find((c) => c.textContent.trim() === '笔类')
  if (chip) chip.click()
  return true
})()`)
await sleep(900)
const subNames = await evaluate(`[...document.querySelectorAll('.card__name')].map((n) => n.textContent.trim())`)
record('二级分类精确筛选', subNames.length > 0 && subNames.every((n) => n.includes('中性笔')),
  subNames.join(' / ') || '（空）')

/* 4. 价格降序 */
await evaluate(`(() => {
  const all = [...document.querySelectorAll('.category__item')].find((b) => b.textContent.trim() === '全部')
  if (all) all.click()
  return true
})()`)
await sleep(900)
await evaluate(`(() => {
  const btn = [...document.querySelectorAll('.sort-btn')].find((b) => b.textContent.trim() === '价格↓')
  if (btn) btn.click()
  return true
})()`)
await sleep(900)
const sorted = await evaluate(`(() => ({
  names: [...document.querySelectorAll('.card__name')].map((n) => n.textContent.trim()),
  prices: [...document.querySelectorAll('.card__price')].map((p) => p.textContent.trim())
}))()`)
record('商品列表按价格降序', sorted.names[0] === '蓝牙耳机 校园版',
  `首条=${sorted.names[0]} 价格=${sorted.prices.join(',')}`)

/* 5. 资料编辑保存（PUT /users/me） */
const nickname = '联调' + Date.now().toString().slice(-6)
await goto('/profile')
await evaluate(`(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '编辑资料')
  if (btn) btn.click()
  return !!btn
})()`)
await sleep(600)
const entered = await evaluate(`(() => {
  const input = document.querySelector('.form__input[type="text"]')
  if (!input) return false
  input.value = '${nickname}'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  return true
})()`)
record('资料编辑表单可展开', entered, `输入框=${entered}`)
await sleep(300)
await evaluate(`(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '保存')
  if (btn) btn.click()
  return true
})()`)
await sleep(1200)
const saved = await evaluate(`(() => {
  const name = document.querySelector('.profile-head__name')
  return { name: name ? name.textContent.trim() : '', editing: !!document.querySelector('.form__input') }
})()`)
record('资料保存后即时更新', saved.name === nickname && !saved.editing,
  `显示=${saved.name} 表单已收起=${!saved.editing}`)

// 回写数据库核验
const persisted = await evaluate(`fetch('/api/v1/users/me', {
  headers: { Authorization: 'Bearer ' + (localStorage.getItem('emall_user_token') || '') }
}).then((r) => r.json()).then((b) => b?.data?.nickname || '')`)
record('数据库中的昵称已更新', persisted === nickname, `接口返回=${persisted}`)

// 还原夹具昵称，避免影响后续用例
const restored = await evaluate(`fetch('/api/v1/users/me', {
  method: 'PUT',
  headers: {
    'Content-Type': 'application/json',
    Authorization: 'Bearer ' + (localStorage.getItem('emall_user_token') || '')
  },
  body: JSON.stringify({ nickname: '小明' })
}).then((r) => r.json()).then((b) => b?.data?.nickname || '')`)
record('夹具昵称已还原', restored === '小明', `当前=${restored}`)

pageReports.push({ path: currentPath, errors: consoleErrors.slice(pageStart) })
const badPages = pageReports.filter((p) => p.errors.length)
record('各页面均无控制台报错', badPages.length === 0,
  badPages.length
    ? badPages.map((p) => `${p.path}: ${p.errors[0]}`).join(' | ')
    : `${pageReports.length} 次页面加载均无报错`)

ws.close()
const bad = rows.filter((r) => !r.ok)
console.log(`\n合计：PASS ${rows.length - bad.length} / FAIL ${bad.length}`)
process.exit(bad.length ? 1 : 0)
