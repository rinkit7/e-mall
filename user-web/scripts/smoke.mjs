/**
 * 用户端冒烟测试：通过 CDP 驱动无头 Chrome 跑真实浏览器，覆盖
 *   1) 14 个页面 + 3 个异常路由均可渲染，无控制台报错
 *   2) 未登录拦截 → 登录 → 购物车 → 结算 → 下单
 *   3) 支付 → 模拟发货 → 确认收货 → 评价 → 评价出现在商品详情
 *   4) 售后申请提交
 *   5) 搜索命中与空态、消息中心
 *
 * 运行前置（两个进程）：
 *   1. npm run dev -- --port 5199 --host 127.0.0.1
 *   2. chrome --headless=new --remote-debugging-port=9222 --user-data-dir=<临时目录> about:blank
 * 然后：npm run test:smoke
 *
 * 默认代理须无法访问真实后端。8080 有真实后端时，演示账号可能命中真库同名账号，
 * 后续断言会读到真实购物车与推荐数据。每轮请用新的 --user-data-dir，
 * 避免上一轮登录态影响结果。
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
const exceptions = []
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
  if (msg.method === 'Runtime.exceptionThrown') {
    exceptions.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''))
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

async function goto(path) {
  loaded = false
  consoleErrors.length = 0
  exceptions.length = 0
  await send('Page.navigate', { url: DEV + path })
  for (let i = 0; i < 60 && !loaded; i++) await sleep(50)
  await sleep(700)
}

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text)
  return r.result.value
}

const rows = []
const record = (name, ok, detail = '') => rows.push({ name, ok, detail })

async function smokeRoutes() {
  const routes = [
    '/', '/category', '/search', '/product/2', '/product/999', '/cart', '/checkout',
    '/orders', '/orders/1', '/orders/999', '/aftersale', '/aftersale?order_id=3',
    '/messages', '/profile', '/address', '/login', '/register'
  ]
  for (const path of routes) {
    await goto(path)
    const info = await evaluate(`(() => {
      const el = document.querySelector('#app') || document.body
      return { len: (el.innerText || '').replace(/\\s+/g, ' ').trim().length,
               head: (el.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 40),
               path: location.pathname + location.search }
    })()`)
    const bad = [...exceptions, ...consoleErrors].filter(
      (e) => !/favicon|DevTools|Download the Vue/i.test(e)
    )
    record(`页面 ${path}`, info.len > 10 && bad.length === 0,
      bad.length ? bad[0].slice(0, 90) : `${info.len}字 · ${info.head} → ${info.path}`)
  }
}

async function flowAuth() {
  // 1. 未登录访问购物车应被守卫拦到登录页
  await goto('/cart')
  const guard = await evaluate(`location.pathname + location.search`)
  record('未登录访问 /cart 被拦截', guard.startsWith('/login') && guard.includes('redirect'), `落地 ${guard}`)

  // 2. 登录
  await goto('/login')
  await evaluate(`(() => {
    const inputs = document.querySelectorAll('input')
    const set = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })) }
    set(inputs[0], '2023001'); set(inputs[1], '123456')
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '登录')
    btn.click()
    return true
  })()`)
  await sleep(900)
  const afterLogin = await evaluate(`(() => ({
    path: location.pathname,
    token: localStorage.getItem('emall_user_token') ? 'yes' : 'no',
    body: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 50)
  }))()`)
  record('登录成功并写入 token', afterLogin.token === 'yes', `token=${afterLogin.token} path=${afterLogin.path}`)

  // 3. 已登录访问购物车
  await goto('/cart')
  const cart = await evaluate(`(() => {
    const t = document.body.innerText.replace(/\\s+/g, ' ')
    return { path: location.pathname, hasItem: /中性笔|蓝牙耳机|笔记本/.test(t),
             hasTotal: /合计|应付|¥/.test(t), head: t.slice(0, 60) }
  })()`)
  record('购物车显示商品与合计', cart.path === '/cart' && cart.hasItem && cart.hasTotal,
    `path=${cart.path} 商品=${cart.hasItem} 合计=${cart.hasTotal}`)
}

async function flowStorefrontCart() {
  await goto('/search?keyword=' + encodeURIComponent('中性笔'))
  const selector = '.product-grid .add-cart'
  const baseline = 2 // 小明的种子购物车已有两件中性笔
  await evaluate(`document.querySelector('${selector}').click(); document.querySelector('${selector}').click()`)
  await sleep(900)
  const stayed = await evaluate("location.pathname === '/search' && !!document.querySelector('.toast-link')")
  await evaluate("document.querySelector('.toast-link')?.click()")
  await sleep(900)
  const penRow = "[...document.querySelectorAll('.cart-item')].find(el => el.textContent.includes('中性笔'))"
  const quantity = await evaluate(`Number(${penRow}?.querySelector('.stepper span').textContent)`)
  record('搜索卡片连续点击仅加购一次', stayed && quantity === baseline + 1, `购物车数量=${quantity}`)

  await evaluate(`${penRow}?.querySelector('.cart-item__name').click()`)
  await sleep(900)
  await evaluate("document.querySelector('[aria-label=增加购买数量]').click()")
  await evaluate("document.querySelector('.add-cart').click()")
  await sleep(700)
  await evaluate("document.querySelector('.detail-actions a').click()")
  await sleep(900)
  const merged = await evaluate(`Number(${penRow}?.querySelector('.stepper span').textContent)`)
  record('详情页按选定数量合并到同一购物车条目', merged === quantity + 2, `合并后数量=${merged}`)

  await evaluate("document.querySelector('.select-all[aria-pressed=false]')?.click()")
  await evaluate("document.querySelector('.select-all').click()")
  await goto('/cart')
  const empty = await evaluate("document.querySelector('.cart-bar .btn').disabled && document.querySelector('.cart-bar__total .price').textContent === '¥0.00'")
  record('取消全选后刷新保留选择，零金额禁止结算', empty)
  await evaluate("document.querySelector('.select-all').click()")
  await goto('/product/4')
  const off = await evaluate("document.querySelector('.add-cart')?.disabled")
  record('下架商品停用加购', off)
}

async function flowCheckout() {
  // 勾选全部后去结算
  const pick = await evaluate(`(() => {
    document.querySelectorAll('.checkbox, input[type=checkbox]').forEach((el) => {
      if (!el.checked) el.click()
    })
    return document.body.innerText.replace(/\\s+/g, ' ').slice(0, 60)
  })()`)
  await sleep(300)
  const toCheckout = await evaluate(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => /结算|去下单/.test(b.textContent))
    if (!btn) return { clicked: false }
    btn.click()
    return { clicked: true, text: btn.textContent.trim() }
  })()`)
  await sleep(900)
  const checkout = await evaluate(`(() => {
    const t = document.body.innerText.replace(/\\s+/g, ' ')
    return { path: location.pathname, hasAddr: /收货|地址/.test(t), hasAmount: /¥|合计|应付/.test(t), head: t.slice(0, 60) }
  })()`)
  record('结算页可选择地址并显示金额', toCheckout.clicked && checkout.path === '/checkout' && checkout.hasAmount,
    `按钮=${toCheckout.text || '未找到'} path=${checkout.path} 金额=${checkout.hasAmount}`)

  // 提交订单
  const submit = await evaluate(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => /提交订单|确认下单/.test(b.textContent))
    if (!btn) return { clicked: false }
    btn.click(); return { clicked: true, text: btn.textContent.trim() }
  })()`)
  await sleep(1400)
  const afterSubmit = await evaluate(`(() => ({ path: location.pathname, head: document.body.innerText.replace(/\\s+/g, ' ').slice(0, 70) }))()`)
  record('提交订单后跳转订单页', submit.clicked && /^\/orders/.test(afterSubmit.path),
    `按钮=${submit.text || '未找到'} → ${afterSubmit.path} · ${afterSubmit.head}`)
}

const clickButton = (re) => `(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => ${re}.test(b.textContent.trim()))
  if (!btn) return { clicked: false, buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()) }
  if (btn.disabled) return { clicked: false, disabled: true, text: btn.textContent.trim() }
  btn.click(); return { clicked: true, text: btn.textContent.trim() }
})()`

async function clickAndWait(re, waitMs = 1200) {
  const r = await evaluate(clickButton(re))
  await sleep(waitMs)
  return r
}

/** Mock 数据在内存里，整页刷新即重置；链路验证必须走 SPA 内部跳转 */
async function spaGoto(path, waitMs = 1000) {
  await evaluate(`(() => {
    history.pushState({}, '', ${JSON.stringify(path)})
    window.dispatchEvent(new PopStateEvent('popstate'))
    return location.pathname
  })()`)
  await sleep(waitMs)
}

async function flowAfterSale() {
  // 已完成订单 → 申请售后 → 提交 → 进度显示待审核（谢的 Mock 草案枚举）
  await spaGoto('/orders/101', 1200)
  const entered = await clickAndWait(/^申请售后$/, 1600)
  const onPage = await evaluate(`location.pathname + location.search`)
  // 页面首次渲染会被售后列表请求重置，填完要回读字数确认真的写进去了
  const fillOnce = () => evaluate(`(() => {
    const ta = document.querySelector('textarea')
    if (!ta) return { ok: false, len: 0 }
    ta.value = '自测：商品外包装破损，申请退款'
    ta.dispatchEvent(new Event('input', { bubbles: true }))
    return new Promise((res) => setTimeout(() => {
      const m = (document.body.innerText.match(/(\\d+) \\/ 500/) || [])[1]
      res({ ok: Number(m) > 0, len: Number(m) || 0 })
    }, 250))
  })()`)
  let filled = await fillOnce()
  if (!filled.ok) filled = await fillOnce()
  const submitted = await clickAndWait(/^提交申请$/, 1600)
  const after = await evaluate(`document.body.innerText.replace(/\\s+/g, ' ').slice(0, 220)`)
  record('提交售后申请并显示进度', entered.clicked && filled.ok && /待审核|已提交|已受理|已申请/.test(after),
    `进入=${entered.clicked} 字数=${filled.len} 页面=${onPage} 结果=${after}`)
}

async function flowReview() {
  // 商品详情评价区（此处仍是新加载，评价区结构可校验）
  await goto('/product/2')
  for (let i = 0; i < 50 && !await evaluate("!!document.querySelector('.review-filters')"); i++) {
    await sleep(100)
  }
  const detail = await evaluate(`(() => {
    const t = document.body.innerText.replace(/\\s+/g, ' ')
    return { hasStars: /★/.test(t), hasReview: /评价/.test(t), head: t.slice(0, 80) }
  })()`)
  record('商品详情展示评价区', detail.hasReview, `星级=${detail.hasStars} · ${detail.head}`)

  // 演示路径：订单 3（已完成、明细未评价）应直接出现「评价」按钮
  await goto('/orders/3')
  const demoOrder = await evaluate(`(() => {
    const t = document.body.innerText.replace(/\\s+/g, ' ')
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '评价')
    return { status: (t.match(/订单详情 (待支付|待发货|待收货|已完成|已取消)/) || [])[1] || '', entry: Boolean(btn) }
  })()`)
  record('演示订单 3 显示评价入口', demoOrder.entry && demoOrder.status === '已完成',
    `状态=${demoOrder.status} 入口=${demoOrder.entry}`)
}

async function flowTradeChain() {
  // 从购物车一路点下去：结算 → 下单 → 支付 → 模拟发货 → 收货 → 评价，
  // 全程 SPA 内跳转，Mock 状态才能连续。
  const paid = await clickAndWait(/^去支付$/)
  const shipped = await clickAndWait(/^模拟发货/)
  const received = await clickAndWait(/^确认收货$/)
  const status = await evaluate("document.querySelector('.status')?.textContent.trim()")
  record('订单状态流转到已完成', paid.clicked && shipped.clicked && received.clicked && /已完成/.test(status),
    `支付=${paid.clicked} 发货=${shipped.clicked} 收货=${received.clicked} · ${status}`)

  const entry = await clickAndWait(/^评价$/, 900)
  const formShown = await evaluate(`/评价「/.test(document.body.innerText)`)
  record('已完成未评价订单出现评价入口', entry.clicked && formShown,
    `按钮=${entry.text || entry.buttons} 表单=${formShown}`)

  const filled = await evaluate(`(() => {
    const stars = document.querySelectorAll('.rating__item')
    if (stars[4]) stars[4].click()
    const ta = document.querySelector('textarea')
    if (!ta) return { ok: false, stars: stars.length }
    ta.value = '自测：包装完好，发货速度快，符合预期。'
    ta.dispatchEvent(new Event('input', { bubbles: true }))
    return { ok: true, stars: stars.length }
  })()`)
  await sleep(400)
  const reviewedTitle = await evaluate(`(document.body.innerText.match(/评价「([^」]+)」/) || [])[1] || ''`)
  const submitted = await clickAndWait(/^提交评价$/, 1600)
  const after = await evaluate(`(() => ({
    reviewed: /已评价/.test(document.body.innerText),
    stillForm: /评价「/.test(document.body.innerText)
  }))()`)
  record('提交评价后状态变为已评价', filled.ok && submitted.clicked && after.reviewed && !after.stillForm,
    `星数=${filled.stars} 提交=${submitted.clicked} 已评价=${after.reviewed}`)

  // 同会话内切到商品详情，确认新评价已出现在列表。
  // 购物车里有多件商品，按上面记下的商品名逐件比对。
  let found = false
  let where = ''
  for (const pid of [1, 2, 3, 4]) {
    await spaGoto(`/product/${pid}`, 1100)
    const hit = await evaluate(`(() => {
      const t = document.body.innerText.replace(/\\s+/g, ' ')
      return { seen: /包装完好/.test(t) }
    })()`)
    if (hit.seen) { found = true; where = `商品 ${pid}${reviewedTitle ? '（' + reviewedTitle + '）' : ''}`; break }
  }
  record('商品详情出现刚提交的评价', found, found ? where : `未在商品 1-4 中找到（${reviewedTitle}）`)
}

async function flowMessage() {
  await goto('/messages')
  const before = await evaluate(`(() => {
    const t = document.body.innerText.replace(/\\s+/g, ' ')
    return { hasUnread: /未读/.test(t), head: t.slice(0, 70) }
  })()`)
  const clicked = await evaluate(`(() => {
    const el = [...document.querySelectorAll('*')].find((n) => /未读/.test(n.textContent) && n.children.length === 0)
    const item = document.querySelector('.msg, .message, .list-item, li')
    if (item) { item.click(); return { clicked: true } }
    return { clicked: false }
  })()`)
  await sleep(700)
  const after = await evaluate(`document.body.innerText.replace(/\\s+/g, ' ').slice(0, 70)`)
  record('消息中心渲染并可点击', before.hasUnread && clicked.clicked, `未读=${before.hasUnread} · ${after}`)
}

async function flowSearch() {
  await goto('/search')
  await evaluate(`(() => {
    const input = document.querySelector('input')
    input.value = '笔记本'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', keyCode: 13, bubbles: true }))
    const btn = [...document.querySelectorAll('button')].find((b) => /搜索/.test(b.textContent))
    if (btn) btn.click()
    return true
  })()`)
  await sleep(900)
  const result = await evaluate(`(() => {
    const t = document.body.innerText.replace(/\\s+/g, ' ')
    return { hasResult: /笔记本/.test(t), count: (t.match(/¥/g) || []).length, head: t.slice(0, 80) }
  })()`)
  record('搜索「笔记本」返回结果', result.hasResult && result.count > 0, `命中=${result.hasResult} 价格数=${result.count}`)

  await goto('/search')
  await evaluate(`(() => {
    const input = document.querySelector('input')
    input.value = '不存在的东西xyz'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    const btn = [...document.querySelectorAll('button')].find((b) => /搜索/.test(b.textContent))
    if (btn) btn.click()
    return true
  })()`)
  await sleep(900)
  const empty = await evaluate(`document.body.innerText.replace(/\\s+/g, ' ').slice(0, 80)`)
  record('搜索无结果显示空态', /没有|未找到|无结果|换个/.test(empty), empty)
}


/* 分类两级 + 排序 + 划线价 + 地址结构化表单（对齐朱 B1/B2/B3 与 A6） */
async function flowCatalog() {
  await goto('/category')

  // 1. 一级分类下出现二级分类
  await evaluate(`(() => {
    const btn = [...document.querySelectorAll('.category__item')].find((b) => b.textContent.trim() === '文具用品')
    if (btn) btn.click()
    return true
  })()`)
  await sleep(900)
  const subs = await evaluate(`(() => {
    const chips = [...document.querySelectorAll('.chip')].map((c) => c.textContent.trim())
    return { chips, count: chips.length }
  })()`)
  record('一级分类展开二级分类', subs.count >= 3 && subs.chips.includes('笔类'), `chips=${subs.chips.join('/')}`)

  // 2. 选二级分类只显示该分类商品
  await evaluate(`(() => {
    const chip = [...document.querySelectorAll('.chip')].find((c) => c.textContent.trim() === '笔类')
    if (chip) chip.click()
    return true
  })()`)
  await sleep(900)
  const subNames = await evaluate(`[...document.querySelectorAll('.card__name')].map((n) => n.textContent.trim())`)
  record('二级分类精确筛选', subNames.length === 2 && ['中性笔 12 支装', '莫兰迪荧光笔 6 色套装'].every((name) => subNames.includes(name)), subNames.join(' / '))

  // 3. 价格降序排序生效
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

  // 4. 有 original_price_cent 的商品显示划线价
  const origin = await evaluate(`(() => {
    const el = document.querySelector('.card__origin')
    return { text: el ? el.textContent.trim() : '', count: document.querySelectorAll('.card__origin').length }
  })()`)
  record('商品卡片显示划线价', origin.count > 0, `划线价=${origin.text} 条数=${origin.count}`)

  // 5. 地址表单是结构化字段（校区/楼栋/房间）
  await goto('/address')
  await evaluate(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '新增')
    if (btn) btn.click()
    return true
  })()`)
  await sleep(500)
  const form = await evaluate(`(() => {
    const text = document.body.innerText.replace(/\\s+/g, ' ')
    const placeholders = [...document.querySelectorAll('input')].map((i) => i.placeholder || '')
    return { hasCampus: /校区/.test(text), hasBuilding: /楼栋/.test(text), hasRoom: /房间/.test(text), placeholders }
  })()`)
  record('地址表单为校区/楼栋/房间结构', form.hasCampus && form.hasBuilding && form.hasRoom,
    `校区=${form.hasCampus} 楼栋=${form.hasBuilding} 房间=${form.hasRoom}`)
}

/* 个人资料编辑（朱 A3：PUT /users/me，只支持 nickname / avatar_url / gender） */
async function flowProfileEdit() {
  await goto('/profile')

  const opened = await evaluate(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '编辑资料')
    if (btn) btn.click()
    return !!btn
  })()`)
  await sleep(400)
  const form = await evaluate(`(() => {
    const text = document.body.innerText.replace(/\\s+/g, ' ')
    return { hasNickname: /昵称/.test(text), hasGender: /性别/.test(text), hasAvatar: /头像地址/.test(text) }
  })()`)
  record('资料编辑表单展开', opened && form.hasNickname && form.hasGender && form.hasAvatar,
    `昵称=${form.hasNickname} 性别=${form.hasGender} 头像=${form.hasAvatar}`)

  const nickname = '自测昵称' + Math.floor(Math.random() * 90 + 10)
  await evaluate(`(() => {
    const input = document.querySelector('.form__input')
    if (!input) return false
    input.value = ${JSON.stringify(nickname)}
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await sleep(300)
  await evaluate(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '保存')
    if (btn) btn.click()
    return !!btn
  })()`)
  await sleep(900)

  const saved = await evaluate(`(() => {
    const name = document.querySelector('.profile-head__name')
    const editing = !!document.querySelector('.form__input')
    return { name: name ? name.textContent.trim() : '', editing }
  })()`)
  record('保存后资料即时更新', saved.name === nickname && !saved.editing,
    `显示=${saved.name} 表单已收起=${!saved.editing}`)
}

/* 商品推荐（饶 C 组）：游客热门、理由合规、条数上限、登录后个性化 */
const REASONS_BUY = '根据你的购买偏好推荐'
const REASONS_CART = '根据你的加购偏好推荐'
const REASONS_ALLOWED = [REASONS_BUY, REASONS_CART, '高评分商品', '热门商品', '新品推荐']

/** 读取首页推荐位：条数、商品名、推荐理由 */
const readRecommend = `(() => {
  const names = [...document.querySelectorAll('.recommend .card__name')].map((n) => n.textContent.trim())
  const reasons = [...document.querySelectorAll('.recommend .card__reason')].map((r) => r.textContent.trim())
  return { names, reasons, count: names.length }
})()`

async function flowRecommendationGuest() {
  const data = await evaluate(readRecommend)
  record('游客推荐位返回商品', data.count > 0, `条数=${data.count} 商品=${data.names.join(' / ')}`)
  record('推荐理由取值符合契约', data.reasons.length > 0 && data.reasons.every((r) => REASONS_ALLOWED.includes(r)),
    data.reasons.join(' / '))

  // 契约 §2.3：游客购买与加购维度均为 0，不应出现个性化理由
  const personalized = data.reasons.filter((r) => r === REASONS_BUY || r === REASONS_CART)
  record('游客不出现个性化理由', personalized.length === 0, `个性化=${personalized.join('/') || '无'}`)
  record('推荐条数不超过请求上限', data.count <= 6, `条数=${data.count} 上限=6`)
}

async function flowRecommendationPersonal() {
  await goto('/')
  await sleep(300)
  const data = await evaluate(readRecommend)
  const personalized = data.reasons.filter((r) => r === REASONS_BUY || r === REASONS_CART)
  record('登录后推荐带个性化理由', personalized.length > 0,
    `条数=${data.count} 理由=${data.reasons.join(' / ')}`)
  record('推荐位复用商品卡片字段', data.names.length === data.reasons.length && data.names.every((n) => n.length > 0),
    `商品=${data.names.join(' / ')}`)
}

/* 真实账号降级：后端不可用时不得沿用演示账号的偏好（复核意见） */
async function flowRecommendationRealTokenFallback() {
  await send('Page.navigate', { url: DEV + '/' })
  await sleep(800)
  // 构造真实账号会话：真实 JWT + 无演示登录用户号
  await evaluate(`(() => {
    localStorage.setItem('emall_user_token', 'eyJhbGciOiJIUzI1NiJ9.real-account.sig')
    localStorage.removeItem('emall_mock_user_id')
    return true
  })()`)
  await send('Page.navigate', { url: DEV + '/' })
  await sleep(1500)
  const data = await evaluate(readRecommend)
  const personalized = data.reasons.filter((r) => r === REASONS_BUY || r === REASONS_CART)
  record('真实账号降级按游客推荐', data.count > 0 && personalized.length === 0,
    `条数=${data.count} 理由=${data.reasons.join(' / ') || '无'}`)
}

await send('Page.navigate', { url: DEV + '/' })
await sleep(1200)
await evaluate(`localStorage.clear()`)
// 清空会话后重新加载，确保推荐请求按游客身份发出
await send('Page.navigate', { url: DEV + '/' })
await sleep(1500)

await flowRecommendationGuest()
await evaluate("document.querySelector('.recommend .add-cart').click()")
await sleep(350)
const guestReturn = await evaluate("location.pathname === '/login' && new URLSearchParams(location.search).get('redirect') === '/'")
record('游客点击推荐卡片加购后进入登录并保留返回地址', guestReturn)
await smokeRoutes()
await flowSearch()
await flowAuth()
await flowCheckout()
await flowTradeChain()
await flowAfterSale()
await flowReview()
await flowMessage()
await flowCatalog()
await flowProfileEdit()
await flowRecommendationPersonal()
await flowStorefrontCart()
await flowRecommendationRealTokenFallback()

ws.close()

for (const r of rows) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(28)} ${r.detail}`)
}
const bad = rows.filter((r) => !r.ok)
console.log(`\n合计：PASS ${rows.length - bad.length} / FAIL ${bad.length}`)
process.exit(bad.length ? 1 : 0)
