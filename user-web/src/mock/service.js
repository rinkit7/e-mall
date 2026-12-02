/** 本地演示服务。通过适配器接入页面，写操作只修改内存夹具。 */
import { ApiError, isMockToken } from '@/api/http'
import { CODE, ORDER_STATUS, PAGE_SIZE_MAX } from '@/config/api'
import { MOCK_USER_KEY } from '@/config/app'
import {
  addresses,
  afterSales,
  cartItems,
  categories,
  messages,
  orderItems,
  orders,
  paginate,
  products,
  reviews,
  users
} from './index'

/* ---------------- 内存状态（可写） ---------------- */

const db = {
  users: users.map((u) => ({ ...u })),
  addresses: addresses.map((a) => ({ ...a })),
  cartItems: cartItems.map((c) => ({ ...c })),
  orders: orders.map((o) => ({ ...o })),
  orderItems: orderItems.map((i) => ({ ...i })),
  afterSales: afterSales.map((a) => ({ ...a })),
  reviews: reviews.map((r) => ({ ...r })),
  messages: messages.map((m) => ({ ...m })),
  seq: { address: 100, cart: 100, order: 100, orderItem: 1000, review: 90000, afterSale: 100 }
}

/** 网络延迟，避免页面一闪而过看不出 loading */
const wait = (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms))

function currentUserId() {
  const raw = localStorage.getItem(MOCK_USER_KEY)
  const id = Number(raw)
  return Number.isFinite(id) && id > 0 ? id : 1
}

function currentUser() {
  return db.users.find((u) => u.id === currentUserId()) || db.users[0]
}

/**
 * 本地演示会话对应的用户号；非演示会话返回 null。
 *
 * 只有「Mock 令牌 + 演示登录写入的用户号」才算演示会话。真实账号（真实 JWT）
 * 的接口不可用而降级到 Mock 时，本地并没有这个账号的购物车和订单，
 * 此时必须按游客处理——否则会把演示账号 1 的偏好当成当前用户的偏好。
 */
function demoUserId() {
  if (!isMockToken()) return null
  const id = Number(localStorage.getItem(MOCK_USER_KEY))
  return Number.isFinite(id) && id > 0 ? id : null
}

function nowIso() {
  // 与契约一致：ISO 8601 带 +08:00
  const d = new Date(Date.now() + 8 * 3600 * 1000)
  return d.toISOString().replace('Z', '+08:00')
}

function findOrder(orderId) {
  const order = db.orders.find((o) => o.id === Number(orderId))
  if (!order) throw new ApiError(CODE.NOT_FOUND, '订单不存在', 404)
  if (order.user_id !== currentUserId()) throw new ApiError(CODE.NOT_FOUND, '订单不存在', 404)
  return order
}

function pageParams(params = {}) {
  const page = Math.max(1, Number(params.page) || 1)
  const pageSize = Math.min(Number(params.page_size) || 10, PAGE_SIZE_MAX)
  return { page, pageSize }
}

/* ---------------- 认证与用户 ---------------- */

export async function login(payload = {}) {
  await wait()
  const account = String(payload.account ?? payload.login_name ?? '')
  const user = db.users.find(
    (u) => u.student_no === account || u.phone === account || u.login_name === account
  )
  if (!user) {
    // 朱强调：登录失败用 40002，不用 40101
    throw new ApiError(CODE.BAD_CREDENTIALS, '学号/手机号或密码错误', 400)
  }
  // 记住本次演示登录的身份，后续读取购物车、订单与推荐偏好都按这个人算
  localStorage.setItem(MOCK_USER_KEY, String(user.id))
  return { token: `mock-token-${user.id}`, expires_in: 604800, user: { ...user, nickname: nicknameOf(user) } }
}

function nicknameOf(user) {
  return user.nickname ?? user.display_name
}

export async function register(payload = {}) {
  await wait()
  if (db.users.some((u) => u.student_no === payload.student_no || u.phone === payload.phone)) {
    throw new ApiError(CODE.ALREADY_REGISTERED, '学号或手机号已注册', 409)
  }
  if (payload.verify_code && payload.verify_code !== '123456') {
    throw new ApiError(CODE.RULE_REJECTED, '验证码错误', 400)
  }
  const nickname = payload.nickname || payload.student_no
  const user = {
    id: db.users.length + 1,
    student_no: payload.student_no,
    phone: payload.phone,
    login_name: payload.student_no,
    nickname,
    display_name: nickname,
    role: 'USER',
    created_at: nowIso()
  }
  db.users.push(user)
  localStorage.setItem(MOCK_USER_KEY, String(user.id))
  return { token: `mock-token-${user.id}`, expires_in: 604800, user: { ...user } }
}

export async function getProfile() {
  await wait()
  const user = currentUser()
  return { ...user, nickname: nicknameOf(user) }
}

/**
 * 更新资料（朱 A3：PUT /users/me）
 * 未传入或空白的字段保持原值，与后端「省略即保留」一致。
 */
export async function updateProfile(payload = {}) {
  await wait()
  const user = currentUser()
  const nickname = String(payload.nickname ?? '').trim()
  if (nickname) {
    if (nickname.length > 20) {
      throw new ApiError(CODE.PARAM_INVALID, '昵称长度需在 1-20 字符之间', 400)
    }
    user.nickname = nickname
    user.display_name = nickname
  }
  if (payload.avatar_url !== undefined) {
    const avatar = String(payload.avatar_url ?? '').trim()
    if (avatar.length > 255) {
      throw new ApiError(CODE.PARAM_INVALID, '头像地址最长 255 字符', 400)
    }
    user.avatar_url = avatar || null
  }
  if (payload.gender !== undefined) {
    const gender = payload.gender || 'UNKNOWN'
    if (!['MALE', 'FEMALE', 'UNKNOWN'].includes(gender)) {
      throw new ApiError(CODE.PARAM_INVALID, '性别取值不合法', 400)
    }
    user.gender = gender
  }
  return { ...user, nickname: nicknameOf(user) }
}

/* ---------------- 收货地址 ---------------- */

/** 朱 A5~A7 的字段：receiver_* + 校区/楼栋/房间；旧夹具只有 recipient_* 与 address_line，读取时补齐 */
function addressView(a) {
  const receiverName = a.receiver_name ?? a.recipient_name
  const receiverPhone = a.receiver_phone ?? a.recipient_phone
  const campus = a.campus ?? a.address_line
  const line = [campus, a.building, a.room, a.detail].filter(Boolean).join(' ')
  return {
    ...a,
    recipient_name: receiverName,
    recipient_phone: receiverPhone,
    receiver_name: receiverName,
    receiver_phone: receiverPhone,
    campus,
    building: a.building ?? '',
    room: a.room ?? '',
    detail: a.detail ?? null,
    address_line: a.address_line ?? line
  }
}

function addressFields(payload) {
  return {
    receiver_name: payload.receiver_name ?? payload.recipient_name,
    receiver_phone: payload.receiver_phone ?? payload.recipient_phone,
    campus: payload.campus,
    building: payload.building,
    room: payload.room,
    detail: payload.detail || null,
    is_default: Boolean(payload.is_default)
  }
}

export async function listAddresses() {
  await wait()
  return db.addresses.filter((a) => a.user_id === currentUserId()).map(addressView)
}

export async function createAddress(payload = {}) {
  await wait()
  const mine = db.addresses.filter((a) => a.user_id === currentUserId())
  if (mine.length >= 20) {
    throw new ApiError(CODE.RULE_REJECTED, '收货地址不能超过 20 条', 400)
  }
  const fields = addressFields(payload)
  const address = {
    id: ++db.seq.address,
    user_id: currentUserId(),
    ...fields,
    recipient_name: fields.receiver_name,
    recipient_phone: fields.receiver_phone,
    address_line: [fields.campus, fields.building, fields.room, fields.detail].filter(Boolean).join(' '),
    is_default: fields.is_default || mine.length === 0
  }
  if (address.is_default) mine.forEach((a) => (a.is_default = false))
  db.addresses.push(address)
  return addressView(address)
}

export async function updateAddress(id, payload = {}) {
  await wait()
  const address = db.addresses.find((a) => a.id === Number(id) && a.user_id === currentUserId())
  if (!address) throw new ApiError(CODE.NOT_FOUND, '地址不存在', 404)
  const fields = addressFields({ ...addressView(address), ...payload })
  Object.assign(address, fields, {
    recipient_name: fields.receiver_name,
    recipient_phone: fields.receiver_phone,
    address_line: [fields.campus, fields.building, fields.room, fields.detail].filter(Boolean).join(' ')
  })
  return addressView(address)
}

export async function removeAddress(id) {
  await wait()
  const index = db.addresses.findIndex((a) => a.id === Number(id) && a.user_id === currentUserId())
  if (index < 0) throw new ApiError(CODE.NOT_FOUND, '地址不存在', 404)
  db.addresses.splice(index, 1)
  return null
}

export async function setDefaultAddress(id) {
  await wait()
  const mine = db.addresses.filter((a) => a.user_id === currentUserId())
  const target = mine.find((a) => a.id === Number(id))
  if (!target) throw new ApiError(CODE.NOT_FOUND, '地址不存在', 404)
  mine.forEach((a) => (a.is_default = a.id === target.id))
  return addressView(target)
}

/* ---------------- 商品 ---------------- */

/** 与后端 descendantIds 同口径：一级分类包含其下全部子分类 */
function descendantIds(id) {
  const ids = [Number(id)]
  for (let i = 0; i < ids.length; i += 1) {
    categories.filter((c) => c.parent_id === ids[i]).forEach((c) => ids.push(c.id))
  }
  return ids
}

/** 一级分类带 children，叶子 children 恒为 []（朱 B1 口径）；一级 parent_id 为 0 */
export async function listCategories() {
  await wait()
  return categories
    // 兼容 0 / null 两种「无父级」写法
    .filter((c) => !c.parent_id)
    .map((parent) => ({
      ...parent,
      children: categories
        .filter((sub) => sub.parent_id === parent.id)
        .map((sub) => ({ ...sub, children: [] }))
    }))
}

function productWithCategory(product) {
  return {
    ...product,
    category_name: categories.find((c) => c.id === product.category_id)?.name || ''
  }
}

/** 排序只在白名单内生效，与后端 B2 一致 */
const SORTERS = {
  sales_desc: (a, b) => (b.sales_count || 0) - (a.sales_count || 0),
  price_asc: (a, b) => a.price_cent - b.price_cent,
  price_desc: (a, b) => b.price_cent - a.price_cent,
  newest: (a, b) => b.id - a.id
}

export async function listProducts(params = {}) {
  await wait()
  const keyword = (params.keyword || '').trim()
  const scope = params.category_id ? descendantIds(params.category_id) : null
  const rows = products
    // 契约：GET /products 不接收 status，且只返回上架商品
    .filter((p) => p.status === 'ON_SALE')
    .filter((p) => (scope ? scope.includes(p.category_id) : true))
    .filter((p) => (keyword ? p.name.includes(keyword) : true))
    .map(productWithCategory)
  const sorter = SORTERS[params.sort]
  if (sorter) rows.sort(sorter)
  const { page, pageSize } = pageParams(params)
  return paginate(rows, page, pageSize)
}

export async function getProduct(id) {
  await wait()
  const product = products.find((p) => p.id === Number(id))
  if (!product) throw new ApiError(CODE.NOT_FOUND, '商品不存在', 404)
  return productWithCategory(product)
}

/* ---------------- 商品推荐 ---------------- */

/**
 * 推荐理由取值固定为契约 §1 列出的五种，前端按原样展示。
 * 夹具没有上架时间字段，S_fresh 恒为 0，因此演示模式不产出「新品推荐」。
 */
const RECOMMEND_REASON = {
  BUY: '根据你的购买偏好推荐',
  CART: '根据你的加购偏好推荐',
  REVIEW: '高评分商品',
  SALES: '热门商品',
  FRESH: '新品推荐'
}

/** 有效成交口径：仅 PENDING_SHIPMENT / PENDING_RECEIPT / COMPLETED，待支付与已取消不计入 */
const EFFECTIVE_ORDER_STATUS = [
  ORDER_STATUS.PENDING_SHIPMENT,
  ORDER_STATUS.PENDING_RECEIPT,
  ORDER_STATUS.COMPLETED
]

/** 本人有效成交明细涉及的分类 */
function purchasedCategoryIds(userId) {
  const ids = new Set()
  db.orders
    .filter((o) => o.user_id === userId && EFFECTIVE_ORDER_STATUS.includes(o.status))
    .forEach((order) => {
      db.orderItems
        .filter((item) => item.order_id === order.id)
        .forEach((item) => {
          const product = products.find((p) => p.id === item.product_id)
          if (product) ids.add(product.category_id)
        })
    })
  return ids
}

/** 本人购物车条目涉及的分类 */
function cartCategoryIds(userId) {
  const ids = new Set()
  db.cartItems
    .filter((c) => c.user_id === userId)
    .forEach((c) => {
      const product = products.find((p) => p.id === c.product_id)
      if (product) ids.add(product.category_id)
    })
  return ids
}

/** 商品平均评分；无评价返回 null（契约用中性分 0.6 保护新品） */
function averageRating(productId) {
  const itemIds = db.orderItems.filter((i) => i.product_id === productId).map((i) => i.id)
  const rows = db.reviews.filter((r) => itemIds.includes(r.order_item_id))
  if (!rows.length) return null
  return rows.reduce((sum, r) => sum + Number(r.rating || 0), 0) / rows.length
}

/**
 * 混合推荐（契约 §2 五维加权公式的演示实现）
 *
 * 夹具没有上架时间字段，S_fresh 恒为 0，其余四维按权重计算：
 * 0.40 购买分类偏好 + 0.25 销量热度 + 0.20 加购分类偏好 + 0.10 评价质量。
 * 未登录或真实账号降级时按游客处理，购买与加购两个维度都为 0，
 * 自然退化为热门排序（契约 §2.3）。
 */
export async function listRecommendations(limit = 10) {
  await wait()
  const size = Number(limit)
  if (!Number.isInteger(size) || size < 1 || size > 50) {
    throw new ApiError(CODE.PARAM_INVALID, '推荐条数不合法', 400)
  }

  // 仅演示会话读取本人偏好；真实账号降级时本地无对应数据，按游客热门推荐展示
  const userId = demoUserId()
  const buyCategories = userId ? purchasedCategoryIds(userId) : new Set()
  const cartCategories = userId ? cartCategoryIds(userId) : new Set()

  // 候选：仅上架且库存大于 0（契约 §2.1）
  const candidates = products.filter((p) => p.status === 'ON_SALE' && Number(p.stock_quantity) > 0)
  const maxSales = Math.max(0, ...candidates.map((p) => Number(p.sales_count) || 0))

  const scored = candidates.map((product) => {
    const salesScore = maxSales > 0 ? (Number(product.sales_count) || 0) / maxSales : 0
    const rating = averageRating(product.id)
    const reviewScore = rating === null ? 0.6 : rating / 5
    const buyScore = buyCategories.has(product.category_id) ? 1 : 0
    const cartScore = cartCategories.has(product.category_id) ? 1 : 0
    const score = 0.4 * buyScore + 0.25 * salesScore + 0.2 * cartScore + 0.1 * reviewScore

    // 理由取命中维度中权重最高的一项，便于用户理解推荐依据
    let reason = RECOMMEND_REASON.SALES
    if (buyScore > 0) reason = RECOMMEND_REASON.BUY
    else if (cartScore > 0) reason = RECOMMEND_REASON.CART
    else if (rating !== null && rating >= 4.5) reason = RECOMMEND_REASON.REVIEW
    return { product, score, reason }
  })

  // 契约 §2.3：得分降序 → 销量降序 → 主键降序，保证结果确定可复现
  scored.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 1e-6) return b.score - a.score
    const salesDiff = (Number(b.product.sales_count) || 0) - (Number(a.product.sales_count) || 0)
    if (salesDiff !== 0) return salesDiff
    return b.product.id - a.product.id
  })

  return scored
    .slice(0, size)
    .map(({ product, reason }) => ({ ...productWithCategory(product), reason }))
}

/* ---------------- 购物车 ---------------- */

function cartRows() {
  return db.cartItems
    .filter((c) => c.user_id === currentUserId())
    .map((c) => {
      const product = products.find((p) => p.id === c.product_id)
      return {
        id: c.id,
        product_id: c.product_id,
        quantity: c.quantity,
        updated_at: c.updated_at,
        product_name: product?.name || '',
        cover_url: product?.cover_url || null,
        price_cent: product?.price_cent || 0,
        stock_quantity: product?.stock_quantity || 0,
        status: product?.status || 'OFF_SALE'
      }
    })
}

export async function getCart() {
  await wait()
  return { list: cartRows(), total: cartRows().length }
}

export async function addToCart(payload = {}) {
  await wait()
  const product = products.find((p) => p.id === Number(payload.product_id))
  if (!product) throw new ApiError(CODE.NOT_FOUND, '商品不存在', 404)
  const quantity = Number(payload.quantity) || 1
  if (product.status !== 'ON_SALE') {
    throw new ApiError(CODE.RULE_REJECTED, '商品已下架', 400)
  }
  const exist = db.cartItems.find(
    (c) => c.user_id === currentUserId() && c.product_id === product.id
  )
  const nextQuantity = (exist?.quantity || 0) + quantity
  if (nextQuantity > product.stock_quantity) {
    // 谢的草案：库存不足 409 + 40911
    throw new ApiError(CODE.STOCK_INSUFFICIENT, '库存不足', 409)
  }
  if (exist) {
    exist.quantity = nextQuantity
    exist.updated_at = nowIso()
  } else {
    db.cartItems.push({
      id: ++db.seq.cart,
      user_id: currentUserId(),
      product_id: product.id,
      quantity,
      updated_at: nowIso()
    })
  }
  return { list: cartRows() }
}

export async function updateCartItem(id, payload = {}) {
  await wait()
  const item = db.cartItems.find((c) => c.id === Number(id) && c.user_id === currentUserId())
  if (!item) throw new ApiError(CODE.NOT_FOUND, '购物车条目不存在', 404)
  const product = products.find((p) => p.id === item.product_id)
  const quantity = Math.max(1, Number(payload.quantity) || 1)
  if (quantity > (product?.stock_quantity ?? 0)) {
    throw new ApiError(CODE.STOCK_INSUFFICIENT, '库存不足', 409)
  }
  item.quantity = quantity
  item.updated_at = nowIso()
  return { list: cartRows() }
}

export async function removeCartItem(id) {
  await wait()
  const index = db.cartItems.findIndex(
    (c) => c.id === Number(id) && c.user_id === currentUserId()
  )
  if (index < 0) throw new ApiError(CODE.NOT_FOUND, '购物车条目不存在', 404)
  db.cartItems.splice(index, 1)
  return { list: cartRows() }
}

/* ---------------- 订单 ---------------- */

/** 与后端 PAYMENT_WINDOW_MINUTES 对齐：待支付订单 3 分钟后关闭 */
const PAYMENT_WINDOW_MS = 3 * 60 * 1000

/**
 * 演示数据没有调度器，读接口时惰性结算到期订单，
 * 保证 Mock 与真实后端「到期即取消」的表现一致。
 */
function expireIfDue(order, nowMs = Date.now()) {
  if (order.status !== ORDER_STATUS.PENDING_PAYMENT || !order.payment_expires_at) return order
  if (Date.parse(order.payment_expires_at) <= nowMs) order.status = ORDER_STATUS.CANCELLED
  return order
}

function orderView(order, nowMs = Date.now()) {
  expireIfDue(order, nowMs)
  const items = db.orderItems.filter((i) => i.order_id === order.id)
  const reviewedIds = new Set(db.reviews.map((r) => r.order_item_id))
  return {
    ...order,
    items: items.map((i) => ({
      ...i,
      reviewed: reviewedIds.has(i.id)
    })),
    after_sale: db.afterSales.find((a) => a.order_id === order.id) || null
  }
}

export async function listOrders(params = {}) {
  await wait()
  const nowMs = Date.now()
  const rows = db.orders
    .filter((o) => o.user_id === currentUserId())
    .map((o) => expireIfDue(o, nowMs))
    .filter((o) => (params.status ? o.status === params.status : true))
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    .map((o) => orderView(o, nowMs))
  const { page, pageSize } = pageParams(params)
  return paginate(rows, page, pageSize)
}

export async function getOrder(id) {
  await wait()
  return orderView(findOrder(id))
}

/**
 * 下单：入参只有选中的购物车条目 id 与收货地址 id（谢的口径）。
 * 金额由后端按快照单价 × 数量计算，前端不传金额。
 */
export async function createOrder(payload = {}) {
  await wait()
  const itemIds = (payload.cart_item_ids || []).map(Number)
  if (!itemIds.length) throw new ApiError(CODE.PARAM_INVALID, '请先选择要结算的商品', 400)

  const picked = db.cartItems.filter(
    (c) => itemIds.includes(c.id) && c.user_id === currentUserId()
  )
  if (!picked.length) throw new ApiError(CODE.NOT_FOUND, '购物车条目不存在', 404)

  const address = db.addresses.find(
    (a) => a.id === Number(payload.address_id) && a.user_id === currentUserId()
  )
  if (!address) throw new ApiError(CODE.PARAM_INVALID, '请选择收货地址', 400)

  // 库存校验：契约要求提交订单时必须再校验一次
  const rows = picked.map((c) => {
    const product = products.find((p) => p.id === c.product_id)
    if (!product) throw new ApiError(CODE.NOT_FOUND, '商品不存在', 404)
    if (product.status !== 'ON_SALE') {
      throw new ApiError(CODE.RULE_REJECTED, `「${product.name}」已下架`, 400)
    }
    if (c.quantity > product.stock_quantity) {
      throw new ApiError(CODE.STOCK_INSUFFICIENT, `「${product.name}」库存不足`, 409)
    }
    return { cart: c, product }
  })

  const totalCent = rows.reduce((sum, r) => sum + r.product.price_cent * r.cart.quantity, 0)
  const orderId = ++db.seq.order
  const order = {
    id: orderId,
    order_no: `EM${new Date().toISOString().slice(0, 10).replace(/-/g, '')}${String(orderId).padStart(4, '0')}`,
    user_id: currentUserId(),
    status: ORDER_STATUS.PENDING_PAYMENT,
    total_amount_cent: totalCent,
    recipient_name: address.recipient_name,
    recipient_phone: address.recipient_phone,
    address_line: address.address_line,
    carrier_name: null,
    tracking_no: null,
    created_at: nowIso(),
    payment_expires_at: new Date(Date.now() + PAYMENT_WINDOW_MS).toISOString(),
    paid_at: null,
    shipped_at: null,
    received_at: null
  }
  db.orders.push(order)

  rows.forEach(({ cart, product }) => {
    db.orderItems.push({
      id: ++db.seq.orderItem,
      order_id: orderId,
      product_id: product.id,
      sku_id: null,
      product_name: product.name,
      // 下单时保存封面快照，之后商品换图不影响历史订单
      product_cover_url: product.cover_url,
      unit_price_cent: product.price_cent,
      quantity: cart.quantity
    })
  })

  // 下单成功后移出购物车（与 design.md「已下单条目离开购物车」一致）
  db.cartItems = db.cartItems.filter((c) => !itemIds.includes(c.id))

  return orderView(order)
}

export async function cancelOrder(id) {
  await wait()
  const order = findOrder(id)
  if (order.status !== ORDER_STATUS.PENDING_PAYMENT) {
    throw new ApiError(CODE.RULE_REJECTED, '只有待支付订单可以取消', 400)
  }
  order.status = ORDER_STATUS.CANCELLED
  return orderView(order)
}

export async function payOrder(id) {
  await wait()
  const order = findOrder(id)
  if (order.status === ORDER_STATUS.PENDING_SHIPMENT) {
    // 重复支付按幂等处理，返回当前状态而不是报错
    return orderView(order)
  }
  if (order.status !== ORDER_STATUS.PENDING_PAYMENT) {
    throw new ApiError(CODE.RULE_REJECTED, '当前订单状态不可支付', 400)
  }
  if (expireIfDue(order).status !== ORDER_STATUS.PENDING_PAYMENT) {
    // 与后端一致：截止时间已过，支付请求直接被拒
    throw new ApiError(CODE.RULE_REJECTED, '订单支付已超时，请重新下单', 400)
  }
  order.status = ORDER_STATUS.PENDING_SHIPMENT
  order.paid_at = nowIso()
  return orderView(order)
}

/**
 * 仅演示用的「模拟发货」。
 * 真实项目里发货属于运营后台（张）的动作，用户端不应有这个按钮；
 * 但若没有它，用户端永远到不了「已收货 → 已完成 → 评价」，
 * 评价功能在演示和自测时都无法走通，因此演示模式下保留本入口。
 */
export async function shipOrder(id) {
  await wait()
  const order = findOrder(id)
  if (order.status === ORDER_STATUS.PENDING_RECEIPT || order.status === ORDER_STATUS.COMPLETED) {
    return orderView(order)
  }
  if (order.status !== ORDER_STATUS.PENDING_SHIPMENT) {
    throw new ApiError(CODE.RULE_REJECTED, '当前订单状态不可发货', 400)
  }
  order.status = ORDER_STATUS.PENDING_RECEIPT
  order.shipped_at = nowIso()
  order.carrier_name = order.carrier_name || '校园驿站'
  order.tracking_no = order.tracking_no || `SD${Date.now()}`
  return orderView(order)
}

export async function receiveOrder(id) {
  await wait()
  const order = findOrder(id)
  if (order.status === ORDER_STATUS.COMPLETED) return orderView(order)
  if (order.status !== ORDER_STATUS.PENDING_RECEIPT) {
    throw new ApiError(CODE.RULE_REJECTED, '当前订单状态不可确认收货', 400)
  }
  order.status = ORDER_STATUS.COMPLETED
  order.received_at = nowIso()
  return orderView(order)
}

/* ---------------- 售后 ---------------- */

export async function createAfterSale(payload = {}) {
  await wait()
  const order = findOrder(payload.order_id)
  if (db.afterSales.some((a) => a.order_id === order.id)) {
    throw new ApiError(CODE.RULE_REJECTED, '该订单已有售后申请', 400)
  }
  const record = {
    id: ++db.seq.afterSale,
    order_id: order.id,
    reason: payload.reason,
    status: 'PENDING',
    refunded_amount_cent: null,
    created_at: nowIso(),
    resolved_at: null
  }
  db.afterSales.push(record)
  return { ...record }
}

export async function listAfterSales(params = {}) {
  await wait()
  const mineIds = new Set(
    db.orders.filter((o) => o.user_id === currentUserId()).map((o) => o.id)
  )
  const rows = db.afterSales
    .filter((a) => mineIds.has(a.order_id))
    .map((a) => ({ ...a, order_no: db.orders.find((o) => o.id === a.order_id)?.order_no }))
  const { page, pageSize } = pageParams(params)
  return paginate(rows, page, pageSize)
}

/* ---------------- 评价（对应契约 4.1 / 4.2） ---------------- */

function reviewSummary(productId) {
  const rows = db.reviews.filter((r) => reviewProductId(r) === Number(productId))
  const count = rows.length
  const sum = rows.reduce((acc, r) => acc + r.rating, 0)
  return {
    // 一位小数，按该商品全部评价计算，与分页和 rating 过滤无关
    average_rating: count ? Number((sum / count).toFixed(1)) : 0,
    review_count: count
  }
}

function reviewProductId(review) {
  return db.orderItems.find((i) => i.id === review.order_item_id)?.product_id
}

export async function listProductReviews(productId, params = {}) {
  await wait()
  const product = products.find((p) => p.id === Number(productId))
  if (!product) throw new ApiError(CODE.NOT_FOUND, '商品不存在', 404)

  const rating = params.rating ? Number(params.rating) : null
  if (rating !== null && (rating < 1 || rating > 5)) {
    throw new ApiError(CODE.PARAM_INVALID, '评分取值不合法', 400)
  }

  const all = db.reviews
    .filter((r) => reviewProductId(r) === Number(productId))
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))

  // total 只统计过滤结果，summary 保持全量口径（契约 2.4 + 4.2）
  const filtered = rating ? all.filter((r) => r.rating === rating) : all
  const { page, pageSize } = pageParams(params)

  return {
    page,
    page_size: pageSize,
    total: filtered.length,
    summary: reviewSummary(productId),
    list: paginate(filtered, page, pageSize).list.map((r) => {
      const order = db.orders.find((o) =>
        db.orderItems.some((i) => i.id === r.order_item_id && i.order_id === o.id)
      )
      const author = db.users.find((u) => u.id === order?.user_id)
      return {
        review_id: r.id,
        product_id: Number(productId),
        rating: r.rating,
        content: r.content,
        author_display_name: author?.display_name || '匿名用户',
        created_at: r.created_at
      }
    })
  }
}

export async function submitReview(orderItemId, payload = {}) {
  await wait()
  const rating = Number(payload.rating)
  const content = (payload.content || '').trim()

  // 契约 4.1 的校验顺序：先参数，再归属，再状态，最后重复
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !content || content.length > 500) {
    throw new ApiError(CODE.PARAM_INVALID, '评分需为 1-5 且正文为 1-500 字符', 400)
  }

  const item = db.orderItems.find((i) => i.id === Number(orderItemId))
  const order = item ? db.orders.find((o) => o.id === item.order_id) : null
  if (!item || !order || order.user_id !== currentUserId()) {
    throw new ApiError(CODE.NOT_FOUND, '订单明细不存在', 404)
  }
  if (order.status !== ORDER_STATUS.COMPLETED) {
    throw new ApiError(CODE.RULE_REJECTED, '订单确认收货后才能评价', 400)
  }
  if (db.reviews.some((r) => r.order_item_id === item.id)) {
    throw new ApiError(CODE.RULE_REJECTED, '该商品已评价', 400)
  }

  const review = {
    id: ++db.seq.review,
    order_item_id: item.id,
    rating,
    content,
    created_at: nowIso()
  }
  db.reviews.push(review)

  return {
    review_id: review.id,
    order_item_id: item.id,
    order_id: order.id,
    order_no: order.order_no,
    product_id: item.product_id,
    product_name: item.product_name,
    author_user_id: currentUserId(),
    author_display_name: currentUser().display_name,
    rating,
    content,
    created_at: review.created_at
  }
}

/* ---------------- 消息（对应契约 4.3 / 4.4） ---------------- */

function messageView(message) {
  return {
    message_id: message.id,
    title: message.title,
    content: message.content,
    order_id: message.order_id,
    read: Boolean(message.read_at),
    read_at: message.read_at,
    created_at: message.created_at
  }
}

export async function listMessages(params = {}) {
  await wait()
  const readState = params.read_state || 'all'
  if (!['all', 'unread', 'read'].includes(readState)) {
    throw new ApiError(CODE.PARAM_INVALID, 'read_state 取值不合法', 400)
  }
  const rows = db.messages
    .filter((m) => m.recipient_user_id === currentUserId())
    .filter((m) => (readState === 'all' ? true : readState === 'read' ? !!m.read_at : !m.read_at))
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
  const { page, pageSize } = pageParams(params)
  const paged = paginate(rows, page, pageSize)
  return { ...paged, list: paged.list.map(messageView) }
}

export async function markMessageRead(messageId) {
  await wait()
  const message = db.messages.find((m) => m.id === Number(messageId))
  // 非接收人按不存在处理（契约 4.4）
  if (!message || message.recipient_user_id !== currentUserId()) {
    throw new ApiError(CODE.NOT_FOUND, '消息不存在', 404)
  }
  // 幂等：重复标记不刷新 read_at
  if (!message.read_at) message.read_at = nowIso()
  return { message_id: message.id, read: true, read_at: message.read_at }
}

/** 未读数：契约 4.3 明确不单独提供接口，用 read_state=unread 的 total */
export async function unreadCount() {
  const data = await listMessages({ read_state: 'unread', page: 1, page_size: 1 })
  return data.total
}
