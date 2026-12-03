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
  { id: 22, name: '桌面配件', parent_id: 2 },
  { id: 3, name: '生活日用', parent_id: 0 },
  { id: 4, name: '运动户外', parent_id: 0 }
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
    sales_count: 128,
    status: 'ON_SALE'
  },
  {
    id: 2,
    category_id: 12,
    name: 'B5 笔记本 3 本装',
    description: '加厚护眼米白纸，80 页胶装，适合课堂笔记与错题整理。',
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
    description: '单次续航 6 小时，清晰降噪通话，自习室与通勤皆宜。',
    cover_url: '/images/products/headset-campus.jpg',
    price_cent: 12900,
    original_price_cent: 15900,
    stock_quantity: 20,
    sales_count: 49,
    status: 'ON_SALE'
  },
  {
    id: 4,
    category_id: 22,
    name: '手机支架 折叠款',
    description: '全铝合金桌面折叠支架，多角度调节看网课更舒适。',
    cover_url: '/images/products/phone-stand.jpg',
    price_cent: 1990,
    original_price_cent: null,
    stock_quantity: 30,
    sales_count: 5,
    status: 'OFF_SALE'
  },
  {
    id: 5,
    category_id: 1,
    name: '校园限定 锦鲤书签礼盒',
    description: '金属镂空锦鲤书签，期末限定款，仅此一件，售完即止。',
    cover_url: '/images/products/bookmark-koi.jpg',
    price_cent: 990,
    original_price_cent: null,
    stock_quantity: 1,
    sales_count: 19,
    status: 'ON_SALE'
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
    id: 7,
    category_id: 12,
    name: '考研错题本 A4 活页夹',
    description: '加厚磨砂可拆卸活页夹，附带 120 页横线与网格内芯。',
    cover_url: '/images/products/binder-notebook.jpg',
    price_cent: 1850,
    original_price_cent: 2400,
    stock_quantity: 60,
    sales_count: 52,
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
    id: 9,
    category_id: 22,
    name: '65W 氮化镓快充头 + Type-C 线',
    description: '三口快充兼容笔记本与手机，体积小巧适合宿舍插排。',
    cover_url: '/images/products/gan-charger.jpg',
    price_cent: 7900,
    original_price_cent: 9900,
    stock_quantity: 32,
    sales_count: 35,
    status: 'ON_SALE'
  },
  {
    id: 10,
    category_id: 22,
    name: '便携 10000mAh 充电宝',
    description: '轻薄数显电量，支持 22.5W 双向快充，早八满电出行。',
    cover_url: '/images/products/power-bank.jpg',
    price_cent: 8900,
    original_price_cent: 10900,
    stock_quantity: 28,
    sales_count: 41,
    status: 'ON_SALE'
  },
  {
    id: 11,
    category_id: 22,
    name: '机械键盘 87 键宿舍静音轴',
    description: '紧凑 87 键布局，静音线性轴体，敲代码与写论文兼顾。',
    cover_url: '/images/products/mechanical-keyboard.jpg',
    price_cent: 11900,
    original_price_cent: 15900,
    stock_quantity: 18,
    sales_count: 63,
    status: 'ON_SALE'
  },
  {
    id: 12,
    category_id: 3,
    name: '护眼 LED 充电台灯',
    description: '国 AA 级无频闪照明，三档色温触控调光，断电可续航。',
    cover_url: '/images/products/desk-lamp.jpg',
    price_cent: 5900,
    original_price_cent: 7900,
    stock_quantity: 45,
    sales_count: 74,
    status: 'ON_SALE'
  },
  {
    id: 13,
    category_id: 3,
    name: '316 不锈钢保温杯 500ml',
    description: '长效保温保冷 12 小时，一键弹盖防漏，自习室必备。',
    cover_url: '/images/products/thermos-bottle.jpg',
    price_cent: 4500,
    original_price_cent: 5900,
    stock_quantity: 65,
    sales_count: 93,
    status: 'ON_SALE'
  },
  {
    id: 14,
    category_id: 3,
    name: '宿舍桌面多层收纳盒',
    description: '抽屉+笔筒一体分区收纳，轻松整理书桌文具与杂物。',
    cover_url: '/images/products/desk-organizer.jpg',
    price_cent: 2990,
    original_price_cent: 3990,
    stock_quantity: 55,
    sales_count: 61,
    status: 'ON_SALE'
  },
  {
    id: 15,
    category_id: 3,
    name: '校园大容量双肩电脑背包',
    description: '防泼水面料，独立 15.6 英寸电脑隔层，减压背负。',
    cover_url: '/images/products/campus-backpack.jpg',
    price_cent: 11500,
    original_price_cent: 14900,
    stock_quantity: 25,
    sales_count: 38,
    status: 'ON_SALE'
  },
  {
    id: 16,
    category_id: 4,
    name: '专业防滑加厚瑜伽垫',
    description: '10mm 加厚高密度回弹，附赠绑带与网袋，宿舍锻炼适用。',
    cover_url: '/images/products/yoga-mat.jpg',
    price_cent: 5500,
    original_price_cent: 6900,
    stock_quantity: 36,
    sales_count: 29,
    status: 'ON_SALE'
  },
  {
    id: 17,
    category_id: 1,
    name: '简约帆布大容量笔袋',
    description: '多层拉链分区设计，可容纳 40+ 支笔与尺子计算器。',
    cover_url: '/images/products/pencil-case.jpg',
    price_cent: 1990,
    original_price_cent: 2600,
    stock_quantity: 80,
    sales_count: 67,
    status: 'ON_SALE'
  },
  {
    id: 18,
    category_id: 12,
    name: '莫兰迪索引便利贴套装',
    description: '强粘不留胶，分类索引贴 + 方形便签，教材重点一目了然。',
    cover_url: '/images/products/sticky-notes.jpg',
    price_cent: 1150,
    original_price_cent: 1500,
    stock_quantity: 110,
    sales_count: 95,
    status: 'ON_SALE'
  },
  {
    id: 19,
    category_id: 22,
    name: '铝合金折叠笔记本散热支架',
    description: '六档高度可调，镂空散热稳固防滑，护颈学习更轻松。',
    cover_url: '/images/products/laptop-stand.jpg',
    price_cent: 6900,
    original_price_cent: 8900,
    stock_quantity: 42,
    sales_count: 54,
    status: 'ON_SALE'
  },
  {
    id: 20,
    category_id: 22,
    name: 'Type-C 多合一扩展坞',
    description: '支持 4K HDMI 投屏、百兆网口与 3 口 USB3.0，小组汇报神器。',
    cover_url: '/images/products/usb-hub.jpg',
    price_cent: 5900,
    original_price_cent: 7900,
    stock_quantity: 35,
    sales_count: 31,
    status: 'ON_SALE'
  },
  {
    id: 21,
    category_id: 3,
    name: '简约磨砂陶瓷马克杯（带盖勺）',
    description: '420ml 舒适握感，配防尘杯盖与搅拌勺，宿舍泡咖啡麦片正好。',
    cover_url: '/images/products/ceramic-mug.jpg',
    price_cent: 2490,
    original_price_cent: 3200,
    stock_quantity: 70,
    sales_count: 58,
    status: 'ON_SALE'
  },
  {
    id: 22,
    category_id: 4,
    name: '计数无绳健身跳绳',
    description: '高清计数屏 + 有绳/无绳双模式，宿舍与操场随时燃脂。',
    cover_url: '/images/products/jump-rope.jpg',
    price_cent: 2890,
    original_price_cent: 3900,
    stock_quantity: 64,
    sales_count: 44,
    status: 'ON_SALE'
  },
  {
    id: 23,
    category_id: 4,
    name: '碳素羽毛球拍双拍套装',
    description: '轻量碳素中杆高弹耐打，附赠 3 只鹅毛球与收纳拍包。',
    cover_url: '/images/products/badminton-set.jpg',
    price_cent: 9900,
    original_price_cent: 12900,
    stock_quantity: 26,
    sales_count: 37,
    status: 'ON_SALE'
  },
  {
    id: 24,
    category_id: 4,
    name: '大容量运动刻度水壶 1000ml',
    description: '食品级 Tritan 材质，带喝水时间刻度提醒，操场夜跑必备。',
    cover_url: '/images/products/sports-bottle.jpg',
    price_cent: 3200,
    original_price_cent: 4200,
    stock_quantity: 58,
    sales_count: 62,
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
