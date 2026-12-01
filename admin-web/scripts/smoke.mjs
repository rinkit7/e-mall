/**
 * 运营后台启动冒烟：通过 CDP 驱动无头 Chrome 跑构建产物，覆盖
 *   1) 产物可直接启动，登录页渲染出账号与密码表单
 *   2) 未登录访问受保护路由被路由守卫重定向到 /login?redirect=...
 *   3) 未知路由先命中 catch-all，再被守卫拦到登录页
 *   4) 深链接在静态托管下回退到 index.html（history 模式），刷新不白屏
 *   5) 全程（登录页 + 4 个受保护路由 + 1 个未知路由，共 6 次导航）无控制台报错与未捕获异常
 *
 * 本脚本不需要后端：只验证「能从干净环境构建启动」，不覆盖登录后的数据页。
 * 数据页用例（IT-ADMIN-01 ~ 08）需要独立 MySQL 与后端，见
 * docs/testing/admin-regression-checklist.md。
 *
 * 运行前置（两个进程）：
 *   1. npm run build && npm run preview -- --port 4174 --strictPort
 *   2. chrome --headless=new --remote-debugging-port=9222 --user-data-dir=<临时目录> about:blank
 * 然后：npm run smoke
 *
 * 环境变量：
 *   SMOKE_BASE  被测地址，默认 http://localhost:4174（vite preview）
 *   SMOKE_CDP   调试端口，默认 http://127.0.0.1:9222
 */
const BASE = process.env.SMOKE_BASE || 'http://localhost:4174'
const CDP = process.env.SMOKE_CDP || 'http://127.0.0.1:9222'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 先确认被测地址可达，避免把「忘了起服务」报成一堆断言失败
try {
  const probe = await fetch(`${BASE}/login`, { signal: AbortSignal.timeout(5000) })
  if (!probe.ok) throw new Error(`HTTP ${probe.status}`)
} catch (err) {
  console.error(`连不上被测地址 ${BASE}（${err.message}）。请先构建并启动产物预览：`)
  console.error('  npm run build && npm run preview -- --port 4174 --strictPort')
  process.exit(1)
}

let targets
try {
  targets = await (await fetch(`${CDP}/json/list`)).json()
} catch {
  console.error(`连不上 CDP ${CDP}。请先启动无头 Chrome：`)
  console.error('  chrome --headless=new --remote-debugging-port=9222 --user-data-dir=<临时目录> about:blank')
  process.exit(1)
}

const page = targets.find((t) => t.type === 'page')
if (!page) throw new Error('找不到页面调试目标')

const ws = new WebSocket(page.webSocketDebuggerUrl)
let seq = 0
const pending = new Map()
// 全程累积，不按导航清空：任何一步报错都要带到第 5 项断言里
const consoleErrors = []
const exceptions = []
let loaded = false
let currentPath = '(启动前)'
const visited = []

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
    const text = msg.params.args.map((a) => a.value ?? a.description ?? a.type).join(' ')
    consoleErrors.push(`${currentPath} :: ${text}`)
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails
    exceptions.push(`${currentPath} :: ${d.text} ${d.exception?.description || ''}`)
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
// Runtime.enable 会把连接前缓冲的 console 消息补发一遍，且补发发生在收到 enable
// 结果之前，discardConsoleEntries 只能清后端缓冲、追不回已经发出的那批。同一浏览器
// 实例重跑时，上一轮（尤其是反向验证故意造错的那些）就会混进本轮。这里等补发落地后
// 把本地记录清一次：此刻还没开始导航，不会吞掉本轮的报错。
await send('Runtime.discardConsoleEntries').catch(() => {})
await sleep(200)
consoleErrors.length = 0
exceptions.length = 0

async function goto(path) {
  loaded = false
  // 记请求路径而不是落地 URL：被守卫重定向后 location 已经变成 /login，
  // 若记落地值，每条报错都指向 /login，反而看不出是哪个入口出的问题
  currentPath = path
  visited.push(path)
  await send('Page.navigate', { url: BASE + path })
  for (let i = 0; i < 60 && !loaded; i++) await sleep(50)
  await sleep(700)
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text)
  return r.result.value
}

/** 等路由守卫完成跳转，最长 5 秒 */
async function waitForPath(test, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs
  let current = ''
  while (Date.now() < deadline) {
    current = await evaluate('location.pathname + location.search')
    if (test(current)) return current
    await sleep(100)
  }
  return current
}

const rows = []
const record = (name, ok, detail = '') => rows.push({ name, ok, detail })

// 1. 登录页渲染
await goto('/login')
const login = await evaluate(`(() => {
  const placeholders = [...document.querySelectorAll('input')].map((i) => i.placeholder)
  const buttons = [...document.querySelectorAll('button')].map((b) => b.innerText.trim())
  const text = (document.querySelector('#app')?.innerText || '').replace(/\\s+/g, ' ')
  return { placeholders, buttons, text, title: document.title }
})()`)
record(
  '登录页渲染账号与密码表单',
  login.placeholders.includes('请输入管理员账号') &&
    login.placeholders.includes('请输入密码') &&
    login.buttons.includes('登录') &&
    login.text.includes('运营后台'),
  `${login.placeholders.join(' / ')} · 按钮=${login.buttons.join('/')} · 标题=${login.title}`
)

// 2. 受保护路由：未登录应带 redirect 回到登录页
for (const path of ['/dashboard', '/order/list', '/product/stock', '/order/after-sale']) {
  await goto(path)
  const landed = await waitForPath((p) => p.startsWith('/login'))
  record(
    `未登录访问 ${path} 被拦截`,
    landed.startsWith('/login') && landed.includes(`redirect=${path}`),
    `落地 ${landed}`
  )
}

// 3. 未知路由：catch-all 重定向后再被守卫拦到登录页（不是白屏）
await goto('/no-such-page')
const unknown = await waitForPath((p) => p.startsWith('/login'))
record('未知路由回落到登录页', unknown.startsWith('/login'), `落地 ${unknown}`)

// 4. 深链接直接刷新（history 模式依赖静态托管回退到 index.html）
const deepRes = await fetch(`${BASE}/order/list`)
const deepHtml = await deepRes.text()
record(
  '深链接回退到 index.html',
  deepRes.ok && /<div id="app">/.test(deepHtml) && /<script[^>]+type="module"/.test(deepHtml),
  `HTTP ${deepRes.status} · ${deepHtml.length} 字节`
)

// 5. 控制台与未捕获异常：登录页与 5 次导航（4 个受保护路由 + 1 个未知路由）
//    全程累积，只在这里判定一次。标为「启动前」的是连接瞬间补发的历史消息，不算本轮。
const bad = [...exceptions, ...consoleErrors].filter(
  (e) => !e.startsWith('(启动前) :: ') && !/favicon|DevTools|Download the Vue/i.test(e)
)
record(
  '全程无控制台报错与未捕获异常',
  bad.length === 0,
  bad.length
    ? `${bad.length} 条，首条 ${bad[0].slice(0, 140)}`
    : `0 条，覆盖 ${visited.length} 次导航`
)

ws.close()

for (const r of rows) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(34)} ${r.detail}`)
}
const failed = rows.filter((r) => !r.ok)
console.log(`\n合计：PASS ${rows.length - failed.length} / FAIL ${failed.length}`)
process.exit(failed.length ? 1 : 0)
