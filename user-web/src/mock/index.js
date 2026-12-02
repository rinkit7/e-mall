/** 内存演示夹具，参考 docs/database/sql/seed.sql 和 docs/api/ 下的模块契约。 */

export const users = [
  {
    id: 1,
    student_no: '2023001',
    login_name: 'xiaoming',
    display_name: '小明',
    role: 'USER',
    created_at: '2026-11-15T09:00:00+08:00'
  },
  {
    id: 2,
    student_no: '2023002',
    login_name: 'xiaohong',
    display_name: '小红',
    role: 'USER',
    created_at: '2026-11-16T14:30:00+08:00'
  }
]

export const addresses = [
  {
    id: 1,
    user_id: 1,
    recipient_name: '小明',
    recipient_phone: '13800000001',
    address_line: '南区宿舍 6 栋 302',
    is_default: true
  },
  {
    id: 2,
    user_id: 2,
    recipient_name: '小红',
    recipient_phone: '13800000002',
    address_line: '北区宿舍 3 栋 108',
    is_default: true
  }
]

/** 两级分类：一级 parent_id 为 0（契约口径），二级指向一级 ID（名称与 seed.sql 保持一致） */
export const categories = [
  { id: 1, name: '文具用品', parent_id: 0 },
  { id: 11, name: '笔类', parent_id: 1 },
  { id: 12, name: '本册', parent_id: 1 },
  { id: 2, name: '数码配件', parent_id: 0 },
  { id: 21, name: '音频设备', parent_id: 2 },
  { id: 22, name: '桌面配件', parent_id: 2 }
]

/** sales_count 用于演示「销量」排序，original_price_cent 用于演示划线价 */
export const products = [
  {
    id: 1,
    category_id: 11,
    name: '中性笔 12 支装',
    description: '0.5mm 顺滑速干黑色中性笔，考试与课堂笔记常备。',
    cover_url: '/images/products/pen-set.jpg',
    price_cent: 1299,
    original_price_cent: 1599,
    stock_quantity: 100,
    sales_count: 120,
    status: 'ON_SALE'
  },
  {
    id: 2,
    category_id: 12,
    name: 'B5 笔记本 3 本装',
    description: '胶装笔记本，80 页，适合课堂笔记。',
    cover_url: '/images/products/notebook-b5.jpg',
    price_cent: 899,
    original_price_cent: 1199,
    stock_quantity: 50,
    sales_count: 86,
    status: 'ON_SALE'
  },
  {
    id: 3,
    category_id: 21,
    name: '蓝牙耳机 校园版',
    description: '单次续航 6 小时，支持通话。',
    cover_url: '/images/products/headset-campus.jpg',
    price_cent: 12900,
    original_price_cent: 15900,
    stock_quantity: 20,
    sales_count: 17,
    status: 'ON_SALE'
  },
  {
    id: 4,
    category_id: 22,
    name: '手机支架 折叠款',
    description: '桌面折叠支架。',
    cover_url: '/images/products/phone-stand.jpg',
    price_cent: 1990,
    original_price_cent: null,
    stock_quantity: 30,
    sales_count: 5,
    status: 'OFF_SALE'
  },
  {
    id: 6,
    category_id: 11,
    name: '莫兰迪荧光笔 6 色套装',
    description: '柔和护眼双头斜角荧光笔，划重点不透墨。',
    cover_url: '/images/products/highlighter-set.jpg',
    price_cent: 1490,
    original_price_cent: 1990,
    stock_quantity: 75,
    sales_count: 86,
    status: 'ON_SALE'
  },
  {
    id: 8,
    category_id: 22,
    name: '无线静音鼠标 宿舍学习版',
    description: '低噪微动按键，2.4G 与蓝牙双模连接，图书馆不扰人。',
    cover_url: '/images/products/wireless-mouse.jpg',
    price_cent: 4990,
    original_price_cent: 6900,
    stock_quantity: 40,
    sales_count: 47,
    status: 'ON_SALE'
  },
  {
    id: 12,
    category_id: 22,
    name: '护眼 LED 充电台灯',
    description: '国 AA 级无频闪照明，三档色温触控调光。',
    cover_url: '/images/products/desk-lamp.jpg',
    price_cent: 5900,
    original_price_cent: 7900,
    stock_quantity: 45,
    sales_count: 74,
    status: 'ON_SALE'
  }
]

export const cartItems = [
  { id: 1, user_id: 1, product_id: 1, quantity: 2, updated_at: '2026-11-19T20:00:00+08:00' },
  { id: 2, user_id: 1, product_id: 3, quantity: 1, updated_at: '2026-11-19T20:05:00+08:00' },
  { id: 3, user_id: 2, product_id: 2, quantity: 1, updated_at: '2026-11-21T09:00:00+08:00' }
]

export const orders = [
  {
    id: 1,
    order_no: 'EM202611200001',
    user_id: 1,
    status: 'PENDING_PAYMENT',
    total_amount_cent: 15498,
    recipient_name: '小明',
    recipient_phone: '13800000001',
    address_line: '南区宿舍 6 栋 302',
    carrier_name: null,
    tracking_no: null,
    created_at: '2026-11-20T10:00:00+08:00',
    // 与 seed.sql 同口径：待支付订单的截止时间取「载入时刻 + 3 分钟」，演示里才有倒计时可看
    payment_expires_at: new Date(Date.now() + 3 * 60 * 1000).toISOString(),
    paid_at: null,
    shipped_at: null,
    received_at: null
  },
  {
    id: 2,
    order_no: 'EM202611210002',
    user_id: 2,
    status: 'COMPLETED',
    total_amount_cent: 899,
    recipient_name: '小红',
    recipient_phone: '13800000002',
    address_line: '北区宿舍 3 栋 108',
    carrier_name: '校园驿站',
    tracking_no: 'SD20261122000012',
    created_at: '2026-11-21T12:00:00+08:00',
    paid_at: '2026-11-21T12:05:00+08:00',
    shipped_at: '2026-11-22T09:30:00+08:00',
    received_at: '2026-11-23T18:20:00+08:00'
  },
  {
    // 演示补充（同 orderItems 第 4 条的说明）：给小明一笔「已完成且未评价」的订单，
    // 用于演示 IT-MAIN-09 收货后提交评价的正例。seed.sql 补齐后可删。
    id: 3,
    order_no: 'EM202611240003',
    user_id: 1,
    status: 'COMPLETED',
    total_amount_cent: 1299,
    recipient_name: '小明',
    recipient_phone: '13800000001',
    address_line: '南区宿舍 6 栋 302',
    carrier_name: '校园驿站',
    tracking_no: 'SD20261125000003',
    created_at: '2026-11-24T09:00:00+08:00',
    paid_at: '2026-11-24T09:02:00+08:00',
    shipped_at: '2026-11-24T15:00:00+08:00',
    received_at: '2026-11-25T12:30:00+08:00'
  }
]

export const orderItems = [
  {
    id: 1,
    order_id: 1,
    product_id: 1,
    sku_id: null,
    product_name: '中性笔 12 支装',
    // seed.sql 里这条为 NULL：历史明细无封面，前端必须留占位图兜底
    product_cover_url: null,
    unit_price_cent: 1299,
    quantity: 2
  },
  {
    id: 2,
    order_id: 1,
    product_id: 3,
    sku_id: null,
    product_name: '蓝牙耳机 校园版',
    product_cover_url: 'https://img.example.com/headset-campus.jpg',
    unit_price_cent: 12900,
    quantity: 1
  },
  {
    id: 3,
    order_id: 2,
    product_id: 2,
    sku_id: null,
    product_name: 'B5 笔记本 3 本装',
    // seed.sql 里这条为 NULL
    product_cover_url: null,
    unit_price_cent: 899,
    quantity: 1
  },
  {
    // 演示补充：对应 integration-test-cases.md 第 3 节「数据缺口 1」——
    // 种子数据缺「已完成订单含未评价明细」，没有它无法演示收货后评价的正例。
    // 该缺口已由饶在测试用例中提请 A 补充，seed.sql 补上后可删掉本条。
    id: 4,
    order_id: 3,
    product_id: 1,
    sku_id: null,
    product_name: '中性笔 12 支装',
    product_cover_url: null,
    unit_price_cent: 1299,
    quantity: 1
  }
]

export const afterSales = [
  {
    id: 1,
    order_id: 2,
    reason: '笔记本有一本封面压痕，申请退款。',
    status: 'PENDING',
    refunded_amount_cent: null,
    created_at: '2026-11-25T10:00:00+08:00',
    resolved_at: null
  }
]

export const reviews = [
  {
    id: 1,
    order_item_id: 3,
    rating: 5,
    content: '笔记本纸质顺滑，发货也快，好评！',
    created_at: '2026-11-24T20:00:00+08:00'
  }
]

export const messages = [
  {
    id: 1,
    recipient_user_id: 1,
    order_id: 1,
    title: '订单已创建',
    content: '您的订单 EM202611200001 已提交，请尽快完成支付。',
    created_at: '2026-11-20T10:00:00+08:00',
    read_at: null
  },
  {
    id: 2,
    recipient_user_id: 1,
    order_id: null,
    title: '新品上架',
    content: '数码配件分类已上架新商品，欢迎选购。',
    created_at: '2026-11-18T09:00:00+08:00',
    read_at: '2026-11-19T12:00:00+08:00'
  },
  {
    id: 3,
    recipient_user_id: 2,
    order_id: 2,
    title: '订单已完成',
    content: '您的订单 EM202611210002 已完成，欢迎评价商品。',
    created_at: '2026-11-23T18:20:00+08:00',
    read_at: '2026-11-24T09:00:00+08:00'
  },
  {
    id: 4,
    recipient_user_id: 2,
    order_id: null,
    title: '售后受理',
    content: '您提交的售后申请已受理，请等待处理结果。',
    created_at: '2026-11-25T10:05:00+08:00',
    read_at: null
  }
]

/** 分页返回包装，与朱的 { list, total, page, page_size } 一致 */
export function paginate(list, page = 1, pageSize = 10) {
  const size = Math.min(pageSize, 50)
  const start = (page - 1) * size
  return {
    list: list.slice(start, start + size),
    total: list.length,
    page,
    page_size: size
  }
}
