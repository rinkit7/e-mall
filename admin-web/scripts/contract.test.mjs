import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  AFTER_SALE_RESOLVE_STATUS,
  afterSaleActionHint,
  buildCategoryNameMap,
  buildCategoryTreeOptions,
  buildProductSavePayload,
  canResolveAfterSale,
  clampPageSize,
  createEmptyOverviewStats,
  createLatestRequestGuard,
  getUserDisplayLabel,
  isShippableStatus,
  MESSAGE_CONTENT_MAX_LENGTH,
  MESSAGE_TITLE_MAX_LENGTH,
  normalizeAdminMessagePayload,
  normalizeCategoryPayload,
  normalizeCategoryStatus,
  normalizeShipPayload,
  normalizeUserIdFilter,
  parseTargetStock,
  safeRedirectPath,
  SHIP_FIELD_MAX_LENGTH,
} from '../src/utils/domain.js'
import {
  AFTER_SALE_STATUS,
  centToYuan,
  cleanQueryParams,
  formatMetric,
  formatPrice,
  yuanToCent,
} from '../src/utils/format.js'
import { usePagedList } from '../src/composables/usePagedList.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const adminWebRoot = path.resolve(__dirname, '..')
const repoRoot = path.resolve(adminWebRoot, '..')

function walkFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const out = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...walkFiles(full))
    } else {
      out.push(full)
    }
  }
  return out
}

test('buildProductSavePayload omits stock_quantity, status, images, and unchanged cover_url on edit', () => {
  const payload = buildProductSavePayload(
    {
      id: 12,
      name: '  中性笔  ',
      category_id: 5,
      priceYuan: 12.5,
      originalPriceYuan: 15,
      stock_quantity: 10,
      cover_url: ' https://img.example.com/pen.png ',
      description: '<p>好写</p>',
    },
    { isEdit: true, originalStock: 10, originalCoverUrl: 'https://img.example.com/pen.png' }
  )

  assert.equal(payload.name, '中性笔')
  assert.equal(payload.category_id, 5)
  assert.equal(payload.price_cent, 1250)
  assert.equal(payload.original_price_cent, 1500)
  assert.equal(payload.description, '<p>好写</p>')
  assert.equal('cover_url' in payload, false)
  assert.equal('stock_quantity' in payload, false)
  assert.equal('status' in payload, false)
  assert.equal('images' in payload, false)
})

test('buildProductSavePayload sends explicit empty cover_url when clearing existing cover and includes changed stock', () => {
  const payload = buildProductSavePayload(
    {
      id: 12,
      name: '笔记本',
      category_id: 6,
      priceYuan: 9.9,
      originalPriceYuan: null,
      stock_quantity: 25,
      cover_url: '   ',
      description: '',
    },
    { isEdit: true, originalStock: 10, originalCoverUrl: 'https://img.example.com/old.png' }
  )

  assert.equal(payload.stock_quantity, 25)
  assert.equal(payload.original_price_cent, null)
  assert.equal(payload.cover_url, '')
  assert.equal('status' in payload, false)
})

test('parseTargetStock rejects empty/invalid inputs and allows explicit 0 or positive integers', () => {
  assert.equal(parseTargetStock(null).valid, false)
  assert.equal(parseTargetStock(undefined).valid, false)
  assert.equal(parseTargetStock('').valid, false)
  assert.equal(parseTargetStock(-1).valid, false)
  assert.equal(parseTargetStock(1.5).valid, false)
  assert.equal(parseTargetStock('abc').valid, false)

  assert.deepEqual(parseTargetStock(0), { valid: true, value: 0 })
  assert.deepEqual(parseTargetStock(12), { valid: true, value: 12 })
})

test('createEmptyOverviewStats resets all overview metrics to null', () => {
  const empty = createEmptyOverviewStats()
  assert.deepEqual(empty, {
    user_count: null,
    today_new_user_count: null,
    product_count: null,
    on_sale_count: null,
    off_sale_count: null,
    low_stock_count: null,
    category_count: null,
    address_count: null,
    today_sales_amount_cent: null,
    today_order_count: null,
  })
})

test('createLatestRequestGuard ignores stale edit detail after opening create dialog or closing', () => {
  const guard = createLatestRequestGuard()
  const editToken = guard.next()
  assert.equal(guard.isCurrent(editToken), true)

  // 在编辑详情返回前点击「新增商品」
  const createToken = guard.next()
  assert.equal(guard.isCurrent(editToken), false)
  assert.equal(guard.isCurrent(createToken), true)

  // 关闭弹窗使所有在途请求失效
  guard.invalidate()
  assert.equal(guard.isCurrent(createToken), false)
})

test('buildProductSavePayload includes default stock and ON_SALE status on create', () => {
  const payload = buildProductSavePayload(
    {
      name: '台灯',
      category_id: 3,
      priceYuan: 49.99,
      originalPriceYuan: '',
      stock_quantity: 8,
      cover_url: '',
      description: '护眼',
    },
    { isEdit: false }
  )

  assert.equal(payload.price_cent, 4999)
  assert.equal(payload.original_price_cent, null)
  assert.equal(payload.stock_quantity, 8)
  assert.equal(payload.status, 'ON_SALE')
})

test('category helpers normalize parent_id=0 and integer status 1/0', () => {
  assert.equal(normalizeCategoryStatus(1), 1)
  assert.equal(normalizeCategoryStatus('1'), 1)
  assert.equal(normalizeCategoryStatus('ENABLED'), 1)
  assert.equal(normalizeCategoryStatus(0), 0)
  assert.equal(normalizeCategoryStatus('DISABLED'), 0)
  assert.equal(normalizeCategoryStatus(null), 0)

  const rootPayload = normalizeCategoryPayload({
    name: '  文具  ',
    parent_id: null,
    icon_url: '  ',
    sort: 2,
    status: 'ENABLED',
  })
  assert.deepEqual(rootPayload, {
    name: '文具',
    parent_id: 0,
    icon_url: null,
    sort: 2,
    status: 1,
  })

  const childPayload = normalizeCategoryPayload({
    name: '笔类',
    parent_id: 1,
    icon_url: '/icons/pen.png',
    sort: 0,
    status: 0,
  })
  assert.deepEqual(childPayload, {
    name: '笔类',
    parent_id: 1,
    icon_url: '/icons/pen.png',
    sort: 0,
    status: 0,
  })
})

test('buildCategoryTreeOptions disables self and descendants and buildCategoryNameMap flattens all levels', () => {
  const tree = [
    {
      id: 1,
      name: '文具',
      children: [
        {
          id: 2,
          name: '笔类',
          children: [{ id: 3, name: '中性笔', children: [] }],
        },
        { id: 4, name: '本册', children: [] },
      ],
    },
    { id: 5, name: '数码', children: [] },
  ]

  const options = buildCategoryTreeOptions(tree, 2)
  assert.equal(options[0].disabled, false)
  assert.equal(options[0].children[0].disabled, true)
  assert.equal(options[0].children[0].children[0].disabled, true)
  assert.equal(options[0].children[1].disabled, false)
  assert.equal(options[1].disabled, false)

  const nameMap = buildCategoryNameMap(tree)
  assert.equal(nameMap.get(1), '文具')
  assert.equal(nameMap.get(2), '笔类')
  assert.equal(nameMap.get(3), '中性笔')
  assert.equal(nameMap.get(4), '本册')
  assert.equal(nameMap.get(5), '数码')
})

test('user display, pagination clamp, formatting, query cleaning, and redirect guards behave cleanly', () => {
  assert.equal(getUserDisplayLabel({ id: 1, nickname: '小明', student_no: '2023001' }), '小明')
  assert.equal(getUserDisplayLabel({ id: 1, nickname: '', student_no: '2023001' }), '2023001')
  assert.equal(getUserDisplayLabel({ id: 9 }), '#9')
  assert.equal(getUserDisplayLabel(null), '该用户')

  assert.equal(clampPageSize(100), 50)
  assert.equal(clampPageSize(0), 10)
  assert.equal(clampPageSize(20), 20)

  assert.equal(yuanToCent(19.9), 1990)
  assert.equal(yuanToCent(null), null)
  assert.equal(centToYuan(1990), 19.9)
  assert.equal(centToYuan(null), null)
  assert.equal(formatPrice(1990), '¥19.90')
  assert.equal(formatMetric(null, ' 个'), '—')
  assert.equal(formatMetric(0, ' 个'), '0 个')

  assert.deepEqual(
    cleanQueryParams({ page: 1, keyword: '  ', status: '', category_id: null, valid: 'ok' }),
    { page: 1, valid: 'ok' }
  )

  assert.equal(safeRedirectPath('/product/list'), '/product/list')
  assert.equal(safeRedirectPath('//evil.example'), '/dashboard')
  assert.equal(safeRedirectPath('/login?redirect=/users'), '/dashboard')
  assert.equal(safeRedirectPath(undefined), '/dashboard')
})

test('normalizeUserIdFilter only keeps positive integer user ids', () => {
  assert.equal(normalizeUserIdFilter(null), null)
  assert.equal(normalizeUserIdFilter(undefined), null)
  assert.equal(normalizeUserIdFilter(''), null)
  assert.equal(normalizeUserIdFilter(0), null)
  assert.equal(normalizeUserIdFilter(-3), null)
  assert.equal(normalizeUserIdFilter(1.5), null)
  assert.equal(normalizeUserIdFilter('abc'), null)

  assert.equal(normalizeUserIdFilter(1), 1)
  assert.equal(normalizeUserIdFilter('12'), 12)
})

test('user id filter lets 0 and negatives fall through as empty instead of clamping to 1', () => {
  const orderPage = fs.readFileSync(path.join(adminWebRoot, 'src/views/order/Index.vue'), 'utf8')
  // 控件 min 若为 1，输入 0 会被 el-input-number 夹成 1，normalizeUserIdFilter 拿到的就是 1：
  // 用户以为清空了筛选，实际查到的是用户 1 的订单。min 必须为 0，让 0/负数在归一化层被丢弃。
  assert.match(orderPage, /:min="0"/)
  assert.equal(orderPage.includes(':min="1"'), false)
  assert.equal(normalizeUserIdFilter(0), null)
  assert.equal(normalizeUserIdFilter(-3), null)
})

test('isShippableStatus only allows PENDING_SHIPMENT', () => {
  assert.equal(isShippableStatus('PENDING_SHIPMENT'), true)
  assert.equal(isShippableStatus('PENDING_PAYMENT'), false)
  assert.equal(isShippableStatus('PENDING_RECEIPT'), false)
  assert.equal(isShippableStatus('COMPLETED'), false)
  assert.equal(isShippableStatus('CANCELLED'), false)
  assert.equal(isShippableStatus(undefined), false)
  assert.equal(isShippableStatus(null), false)
})

test('normalizeShipPayload trims fields, keeps tracking_no as string, and enforces 1-64 chars', () => {
  // 首尾空白被去除，运单号保持字符串（前导零不丢失）
  assert.deepEqual(normalizeShipPayload({ carrier_name: '  校园驿站 ', tracking_no: ' 000123 ' }), {
    valid: true,
    message: '',
    payload: { carrier_name: '校园驿站', tracking_no: '000123' },
  })

  // 空值 / 纯空白：两个字段都必填
  assert.equal(normalizeShipPayload({ carrier_name: '', tracking_no: '000123' }).valid, false)
  assert.equal(normalizeShipPayload({ carrier_name: '   ', tracking_no: '000123' }).valid, false)
  assert.equal(normalizeShipPayload({ carrier_name: '校园驿站', tracking_no: '   ' }).valid, false)
  assert.equal(normalizeShipPayload({}).valid, false)
  assert.equal(normalizeShipPayload(null).valid, false)

  // 超长：对齐后端 @Size(max = 64)
  const tooLong = 'a'.repeat(SHIP_FIELD_MAX_LENGTH + 1)
  assert.equal(normalizeShipPayload({ carrier_name: tooLong, tracking_no: '1' }).valid, false)
  assert.equal(normalizeShipPayload({ carrier_name: 'x', tracking_no: tooLong }).valid, false)

  // 边界值刚好 64 字符可以通过
  const boundary = 'b'.repeat(SHIP_FIELD_MAX_LENGTH)
  const okAtBoundary = normalizeShipPayload({ carrier_name: boundary, tracking_no: boundary })
  assert.equal(okAtBoundary.valid, true)
  assert.equal(okAtBoundary.payload.carrier_name.length, SHIP_FIELD_MAX_LENGTH)

  // 非字符串输入按空值处理，不做隐式数字转换
  assert.equal(normalizeShipPayload({ carrier_name: 123, tracking_no: 456 }).valid, false)
})

test('order page is wired to real admin order endpoints with POST ship', () => {
  const ordersApi = fs.readFileSync(path.join(adminWebRoot, 'src/api/orders.js'), 'utf8')
  assert.match(ordersApi, /request\.get\('\/admin\/orders'/)
  assert.match(ordersApi, /request\.get\(`\/admin\/orders\/\$\{id\}`/)
  // 后端发货接口为 POST，非 PUT
  assert.match(ordersApi, /request\.post\(`\/admin\/orders\/\$\{id\}\/ship`/)
  assert.equal(/request\.put\(`\/admin\/orders/.test(ordersApi), false)

  const orderPage = fs.readFileSync(path.join(adminWebRoot, 'src/views/order/Index.vue'), 'utf8')
  assert.equal(orderPage.includes('PendingModuleNotice'), false)
  assert.match(orderPage, /shipOrder/)
  assert.match(orderPage, /usePagedList/)
  assert.match(orderPage, /prop="user_id" label="用户 ID"/)
  assert.match(orderPage, /normalizeUserIdFilter/)
  assert.match(orderPage, /createLatestRequestGuard/)
  assert.match(orderPage, /detailGuard\.next\(\)/)
})

/**
 * 按 GitHub 的标题锚点规则生成 slug：保留字母与数字（含中文），
 * 去掉标点，空格转连字符，连续连字符合并。
 */
function githubSlug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[^\p{L}\p{N}\-_ \t]/gu, '')
    .replace(/[ \t]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

function headingSlugs(markdownPath) {
  const content = fs.readFileSync(markdownPath, 'utf8')
  return new Set(
    content
      // 仓库在 Windows 检出为 CRLF，先统一换行再匹配标题
      .split(/\r?\n/)
      .map((line) => line.match(/^#{1,6}\s+(.*)$/))
      .filter(Boolean)
      .map((match) => githubSlug(match[1]))
  )
}

test('pending module contract hints resolve to existing docs and headings', () => {
  const hints = []
  for (const file of walkFiles(path.join(adminWebRoot, 'src'))) {
    if (!file.endsWith('.vue')) continue
    const content = fs.readFileSync(file, 'utf8')
    for (const match of content.matchAll(/contract-hint="([^"]+)"/g)) {
      hints.push({ file: path.relative(adminWebRoot, file), hint: match[1] })
    }
  }

  // 所有模块接入完成后允许 hints 为空；若仍有待交付提示，须保证文档与标题锚点有效
  for (const { file, hint } of hints) {
    const target = hint.match(/^([\w./-]+\.md)(?:#([^\s（()]+))?/)
    assert.notEqual(target, null, `${file} 的 contract-hint 必须以仓库内 Markdown 路径开头：${hint}`)

    const [, relativeDoc, anchor] = target
    const docPath = path.join(repoRoot, relativeDoc)
    assert.equal(fs.existsSync(docPath), true, `${file} 指向的文档不存在：${relativeDoc}`)

    if (anchor) {
      const slugs = [...headingSlugs(docPath)]
      const samples = slugs.slice(0, 5).map((slug) => `${relativeDoc}#${slug}`).join('、')
      assert.equal(
        slugs.includes(anchor),
        true,
        `${file} 指向的锚点在 ${relativeDoc} 中不存在：${anchor}；可用锚点示例：${samples}`
      )
    }
  }
})

test('usePagedList keeps the previous rows and swallows the rejection when a list request fails', async () => {
  let shouldFail = false
  const fetcher = async () => {
    if (shouldFail) throw new Error('backend down')
    return { list: [{ id: 1 }], total: 1 }
  }

  const paged = usePagedList(fetcher, { keyword: '' })
  await paged.load()
  assert.equal(paged.total.value, 1)

  shouldFail = true
  // load/search/翻页都直接绑在模板事件上，失败时必须返回 null 而不是抛出
  const result = await paged.load()
  assert.equal(result, null)
  assert.deepEqual(paged.list.value, [{ id: 1 }])
  assert.equal(paged.total.value, 1)
  assert.equal(paged.loading.value, false)

  // 搜索与翻页同样不抛，页面不会出现未处理的 Promise rejection
  await paged.search()
  await paged.onPageChange(2)
  await paged.onSizeChange(20)
  assert.equal(paged.loading.value, false)
})

test('usePagedList only applies the latest response when an earlier request resolves later', async () => {
  const pending = []
  const fetcher = (params) =>
    new Promise((resolve) => {
      pending.push({ params, resolve })
    })

  const paged = usePagedList(fetcher, {})
  const first = paged.onPageChange(1)
  const second = paged.onPageChange(2)
  assert.equal(pending.length, 2)

  // 后发请求先返回
  pending[1].resolve({ list: [{ id: 2 }], total: 20 })
  await second
  assert.deepEqual(paged.list.value, [{ id: 2 }])

  // 先发请求的迟到响应不得覆盖列表，也不得提前结束 loading
  pending[0].resolve({ list: [{ id: 1 }], total: 20 })
  await first
  assert.deepEqual(paged.list.value, [{ id: 2 }])
  assert.equal(paged.total.value, 20)
  assert.equal(paged.loading.value, false)
})

test('source tree has no duplicate root src directory and no calls to unimplemented endpoints or broken routes', () => {
  assert.equal(fs.existsSync(path.join(repoRoot, 'src')), false)

  const srcFiles = walkFiles(path.join(adminWebRoot, 'src'))
  const forbiddenPatterns = [
    '/admin/auth/logout',
    '/admin/auth/me',
    '/admin/users/${id}/role',
    '/admin/stock-logs',
    '/admin/products/stock',
    '/admin/dashboard',
    "push('/user/list')",
    'row.username',
  ]

  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8')
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        content.includes(pattern),
        false,
        `${path.relative(adminWebRoot, file)} should not contain ${pattern}`
      )
    }
  }
})

test('after-sale status labels stay aligned with the schema comment and user-web', () => {
  // 同一笔售后申请在两端展示时不能一个叫「待审核」、一个叫「待处理」。
  // 文案的单一来源取 after_sale_request.status 的库注释，用户端也应与之相同。
  const schema = fs.readFileSync(path.join(repoRoot, 'docs/database/sql/schema.sql'), 'utf8')
  const table = schema.slice(schema.indexOf('CREATE TABLE after_sale_request'))
  const statusLine = table.split(/\r?\n/).find((line) => line.trimStart().startsWith('status '))
  assert.ok(statusLine, 'after_sale_request.status 行应存在')
  const fromSchema = new Map(
    [...statusLine.matchAll(/([\u4e00-\u9fa5]+)\s+(PENDING|REJECTED|REFUNDED)/g)].map((m) => [m[2], m[1]])
  )
  assert.equal(fromSchema.size, 3, `库注释应覆盖三个状态：${statusLine}`)

  for (const [code, label] of fromSchema) {
    assert.equal(
      AFTER_SALE_STATUS[code]?.text,
      label,
      `${code} 的后台文案应与 after_sale_request.status 注释一致`
    )
  }

  const userWebApi = fs.readFileSync(path.join(repoRoot, 'user-web/src/config/api.js'), 'utf8')
  const fromUserWeb = new Map(
    [...userWebApi.matchAll(/\[AFTER_SALE_STATUS\.(\w+)\]\s*:\s*'([^']+)'/g)].map((m) => [m[1], m[2]])
  )
  assert.equal(fromUserWeb.size, 3, '用户端售后状态文案应覆盖三个状态')
  for (const [code, label] of fromUserWeb) {
    assert.equal(AFTER_SALE_STATUS[code]?.text, label, `${code} 的后台文案应与用户端一致`)
  }
})

test('admin after-sale review only opens for pending records', () => {
  // 已驳回、已退款都是完结态：后端对完结记录改判会返回 40003，
  // 页面上就不该出现入口，否则执行人会看到一个必然失败的按钮。
  assert.equal(canResolveAfterSale('PENDING'), true)
  for (const status of ['REJECTED', 'REFUNDED', undefined, null, '', 'pending']) {
    assert.equal(canResolveAfterSale(status), false, `状态 ${status} 不应允许审核`)
  }

  assert.match(afterSaleActionHint('REJECTED'), /已驳回/)
  assert.match(afterSaleActionHint('REFUNDED'), /已退款/)
  assert.match(afterSaleActionHint(undefined), /不可审核/)
  assert.deepEqual(AFTER_SALE_RESOLVE_STATUS, { REJECTED: 'REJECTED', REFUNDED: 'REFUNDED' })
})

test('admin after-sale page is wired to the delivered endpoints', () => {
  const api = fs.readFileSync(path.join(adminWebRoot, 'src/api/afterSales.js'), 'utf8')
  // 路径与 AdminAfterSaleController 的 @RequestMapping 一致，少写 /admin 会 404
  assert.match(api, /request\.get\('\/admin\/after-sales'/)
  assert.match(api, /`\/admin\/after-sales\/\$\{id\}\/resolve`/)
  // 金额由后端按原订单实付计算，前端只能提交结论
  assert.match(api, /\{ status \}/)
  assert.equal(/\bamount\b|refunded_amount_cent/.test(api), false, '审核请求体不得携带金额')

  const barrel = fs.readFileSync(path.join(adminWebRoot, 'src/api/index.js'), 'utf8')
  assert.match(barrel, /export \{ listAfterSales, resolveAfterSale \} from '\.\/afterSales'/)

  const view = fs.readFileSync(path.join(adminWebRoot, 'src/views/order/AfterSale.vue'), 'utf8')
  assert.match(view, /canResolveAfterSale\(/)
  assert.match(view, /afterSaleActionHint\(/)
  assert.match(view, /usePagedList\(listAfterSales/)
  // 待审核/已驳回的 refunded_amount_cent 是 0，直接格式化会被读成「已退 0 元」
  assert.match(view, /row\.status === 'REFUNDED' \? formatPrice/)
  // 接入后不应再留占位提示：占位文案会让联调人以为接口还没交付
  for (const stale of ['PendingModuleNotice', '待联调', '待接入']) {
    assert.equal(view.includes(stale), false, `AfterSale.vue 不应再包含「${stale}」`)
  }
})

test('after-sale route and menu drop the pending marker', () => {
  for (const file of ['src/router/index.js', 'src/layout/AdminLayout.vue']) {
    const content = fs.readFileSync(path.join(adminWebRoot, file), 'utf8')
    const line = content
      .split(/\r?\n/)
      .find((row) => row.includes("'/order/after-sale'") || row.includes("'order/after-sale'"))
    assert.ok(line, `${file} 应保留售后路由/菜单项`)
    assert.equal(line.includes('pending'), false, `${file} 的售后入口不应再标记待联调`)
  }
})

test('coupon stays out of scope with no leftover entry', () => {
  // 2026-12-02 决定不做优惠券：页面、路由、侧栏一并删除，
  // 否则菜单里会长期挂一个点进去什么也没有的项。
  assert.equal(
    fs.existsSync(path.join(adminWebRoot, 'src/views/coupon')),
    false,
    '优惠券页面目录不应存在'
  )
  for (const file of ['src/router/index.js', 'src/layout/AdminLayout.vue']) {
    const content = fs.readFileSync(path.join(adminWebRoot, file), 'utf8')
    assert.equal(/coupon/i.test(content), false, `${file} 不应再有优惠券入口`)
  }
})

test('dashboard reads trading metrics from the overview and after-sale contracts', () => {
  const view = fs.readFileSync(path.join(adminWebRoot, 'src/views/dashboard/Index.vue'), 'utf8')
  // 后端 OverviewVO 没有该字段，只能借售后列表的 total 计数，且只取 1 条
  assert.match(view, /listAfterSales\(\{ status: 'PENDING', page: 1, page_size: 1 \}/)
  assert.match(view, /formatMetric\(pendingAfterSaleCount/)
  // 取不到时必须显示「—」：写死「未接入」会让已完成的部分看起来没做，退回 0 会被读成「没有待处理」
  assert.equal(view.includes('label="待处理售后">未接入'), false, '待处理售后已接入，不应再写未接入')
  assert.match(view, /formatPrice\(stats\.today_sales_amount_cent\)/)
  assert.match(view, /formatMetric\(stats\.today_order_count, ' 笔'\)/)
})

test('stock log drawer pages product-specific stock events', () => {
  const view = fs.readFileSync(path.join(adminWebRoot, 'src/views/product/Stock.vue'), 'utf8')
  const api = fs.readFileSync(path.join(adminWebRoot, 'src/api/products.js'), 'utf8')
  assert.ok(api.includes('/admin/products/${id}/stock-logs'))
  assert.match(view, /listStockLogs\(logProduct\.value\.id, params\)/)
  assert.match(view, /onLogPageChange/)
  assert.match(view, /row\.stock_delta/)
})

test('normalizeAdminMessagePayload enforces positive recipient_user_id and trimmed 1-128 title / 1-500 content', () => {
  assert.deepEqual(
    normalizeAdminMessagePayload({
      recipient_user_id: '1',
      title: '  校园取货提醒  ',
      content: '  本周取货时间调整为 17:00。 ',
      extra_field: 'ignored',
    }),
    {
      valid: true,
      message: '',
      payload: {
        recipient_user_id: 1,
        title: '校园取货提醒',
        content: '本周取货时间调整为 17:00。',
      },
    }
  )

  for (const badId of [null, undefined, '', 0, -2, 1.5, 'abc']) {
    assert.equal(
      normalizeAdminMessagePayload({ recipient_user_id: badId, title: '标题', content: '正文' }).valid,
      false
    )
  }

  assert.equal(normalizeAdminMessagePayload({ recipient_user_id: 1, title: '   ', content: '正文' }).valid, false)
  assert.equal(normalizeAdminMessagePayload({ recipient_user_id: 1, title: '标题', content: '   ' }).valid, false)
  assert.equal(
    normalizeAdminMessagePayload({
      recipient_user_id: 1,
      title: 'a'.repeat(MESSAGE_TITLE_MAX_LENGTH + 1),
      content: '正文',
    }).valid,
    false
  )
  assert.equal(
    normalizeAdminMessagePayload({
      recipient_user_id: 1,
      title: '标题',
      content: 'b'.repeat(MESSAGE_CONTENT_MAX_LENGTH + 1),
    }).valid,
    false
  )

  const okBoundary = normalizeAdminMessagePayload({
    recipient_user_id: 2,
    title: 'a'.repeat(MESSAGE_TITLE_MAX_LENGTH),
    content: 'b'.repeat(MESSAGE_CONTENT_MAX_LENGTH),
  })
  assert.equal(okBoundary.valid, true)
  assert.deepEqual(Object.keys(okBoundary.payload).sort(), ['content', 'recipient_user_id', 'title'])
})

test('admin message page is wired to real admin message endpoints and drops pending markers', () => {
  const api = fs.readFileSync(path.join(adminWebRoot, 'src/api/messages.js'), 'utf8')
  assert.match(api, /request\.get\('\/admin\/messages'/)
  assert.match(api, /request\.post\('\/admin\/messages'/)

  const barrel = fs.readFileSync(path.join(adminWebRoot, 'src/api/index.js'), 'utf8')
  assert.match(barrel, /export \{ listMessages, sendMessage \} from '\.\/messages'/)

  const view = fs.readFileSync(path.join(adminWebRoot, 'src/views/message/Index.vue'), 'utf8')
  assert.match(view, /usePagedList\(listMessages/)
  assert.match(view, /sendMessage\(/)
  assert.match(view, /normalizeAdminMessagePayload\(/)
  assert.match(view, /status: 'ACTIVE'/)
  for (const stale of ['PendingModuleNotice', '待联调', '待接入']) {
    assert.equal(view.includes(stale), false, `message/Index.vue 不应再包含「${stale}」`)
  }

  for (const file of ['src/router/index.js', 'src/layout/AdminLayout.vue']) {
    const content = fs.readFileSync(path.join(adminWebRoot, file), 'utf8')
    const line = content
      .split(/\r?\n/)
      .find((row) => row.includes("'/message'") || row.includes("'message'"))
    assert.ok(line, `${file} 应保留消息路由/菜单项`)
    assert.equal(line.includes('pending'), false, `${file} 的消息入口不应再标记待联调`)
  }
})

test('user page drops role-change pending placeholder per P2 scope decision', () => {
  const view = fs.readFileSync(path.join(adminWebRoot, 'src/views/user/Index.vue'), 'utf8')
  assert.equal(view.includes('调整角色'), false, 'user/Index.vue 不应再包含角色调整占位入口')
  assert.equal(view.includes('待联调'), false, 'user/Index.vue 不应再包含待联调标记')
})
