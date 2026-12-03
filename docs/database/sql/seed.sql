-- ---------------------------------------------------------------------------
-- 智能化校园购物系统 - 测试数据夹具(seed)
-- 依赖 docs/database/sql/schema.sql,在空库中先执行 schema 再执行本文件。
-- 全部为虚构数据，仅供开发与集成测试。用例见 docs/testing/integration-test-cases.md。
-- 时间均使用固定字面量,保证各环境导入后数据一致。
--
-- 夹具场景:
--   用户 1 小明(学号 2023001 / 手机 13800000001)、用户 2 小红(2023002 / 13800000002),
--   登录接口按学号或手机号匹配,密码统一为 123456(BCrypt 哈希)。
--   管理员由后端 DataInitializer 按 EMALL_ADMIN_USERNAME / EMALL_ADMIN_PASSWORD 创建,不在夹具内。
--   订单 1:小明的待支付订单，两行明细，可验证未收货不可评价。
--   订单 2:小红的已完成订单(已支付/发货/收货),明细 3 已有评价,可验证重复评价、售后和消息。
--   订单 3:小明的已完成订单(已支付/发货/收货),含 2 条不同商品且未评价的明细(4、5),
--         供真实环境下收货后提交评价正向验证。
--   分类与商品:文具用品下设二级分类 11(笔类)、12(本册),商品 1/2 归属对应二级分类;
--         商品 1/3 含划线价;商品 4 下架;商品 5 上架且库存为 1(供库存边界与防超卖测试)。
--   消息:每个用户各有一条已读和一条未读,其中两条关联订单、两条不关联,
--         用于验证接收人隔离、分页和已读状态。
--   库存为当前可售数。种子订单没有预扣或 DEDUCT 流水，取消回补测试使用真实下单。
-- ---------------------------------------------------------------------------

SET NAMES utf8mb4;

-- 用户(两个虚构用户;login_name 仅作唯一标识,登录用学号或手机号)
INSERT INTO user_account (id, login_name, password_hash, display_name, role, created_at, student_no, phone) VALUES
    (1, 'xiaoming', '$2a$10$uk6eNND41vuLB5NVnk/3fOxf/y2YE762scMx0l6IQwwegHsI1WlIW', '小明', 'USER', '2026-11-15 09:00:00', '2023001', '13800000001'),
    (2, 'xiaohong', '$2a$10$uk6eNND41vuLB5NVnk/3fOxf/y2YE762scMx0l6IQwwegHsI1WlIW', '小红', 'USER', '2026-11-16 14:30:00', '2023002', '13800000002');

-- 收货地址
INSERT INTO user_address (id, user_id, recipient_name, recipient_phone, address_line) VALUES
    (1, 1, '小明', '13800000001', '南区宿舍 6 栋 302'),
    (2, 2, '小红', '13800000002', '北区宿舍 3 栋 108');

-- 商品分类(一级分类 1/2/3/4,文具用品下设二级分类 11 笔类、12 本册)
INSERT INTO product_category (id, name, parent_id, icon_url, sort, status) VALUES
    (1, '文具用品', 0, NULL, 1, 1),
    (2, '数码配件', 0, NULL, 2, 1),
    (3, '生活日用', 0, NULL, 3, 1),
    (4, '运动户外', 0, NULL, 4, 1),
    (11, '笔类', 1, NULL, 1, 1),
    (12, '本册', 1, NULL, 2, 1);

-- 商品(保留 1-5 既有用例夹具：1/2 归属二级分类 11/12，1/3 含划线价，4 下架，5 库存为 1；新增 6-16 丰富校园商品库)
INSERT INTO product (id, category_id, name, description, cover_url, price_cent, original_price_cent, sales_count, stock_quantity, status) VALUES
    (1, 11, '中性笔 12 支装', '0.5mm 顺滑速干黑色中性笔，考试与课堂笔记常备。', '/images/products/pen-set.jpg', 1299, 1599, 128, 100, 'ON_SALE'),
    (2, 12, 'B5 笔记本 3 本装', '胶装笔记本,80 页,适合课堂笔记。', '/images/products/notebook-b5.jpg', 899, NULL, 64, 50, 'ON_SALE'),
    (3, 2, '蓝牙耳机 校园版', '单次续航 6 小时,支持通话。', '/images/products/headset-campus.jpg', 12900, 15900, 9, 20, 'ON_SALE'),
    (4, 2, '手机支架 折叠款', '桌面折叠支架。', '/images/products/phone-stand.jpg', 1990, NULL, 0, 30, 'OFF_SALE'),
    (5, 1, '校园限定 锦鲤书签礼盒', '期末限定款,仅此一件,售完即止。', '/images/products/bookmark-koi.jpg', 990, NULL, 0, 1, 'ON_SALE'),
    (6, 11, '莫兰迪荧光笔 6 色套装', '柔和护眼双头斜角荧光笔，划重点不透墨。', '/images/products/highlighter-set.jpg', 1490, 1990, 86, 75, 'ON_SALE'),
    (7, 12, '考研错题本 A4 活页夹', '加厚可拆卸活页夹，附带 120 页横线与网格内芯。', '/images/products/binder-notebook.jpg', 1850, 2400, 52, 60, 'ON_SALE'),
    (8, 2, '无线静音鼠标 宿舍学习版', '低噪微动按键，2.4G 与蓝牙双模连接，图书馆不扰人。', '/images/products/wireless-mouse.jpg', 4990, 6900, 47, 40, 'ON_SALE'),
    (9, 2, '65W 氮化镓快充头 + Type-C 线', '三口快充兼容笔记本与手机，体积小巧适合宿舍插排。', '/images/products/gan-charger.jpg', 7900, 9900, 35, 32, 'ON_SALE'),
    (10, 2, '便携 10000mAh 充电宝', '轻薄数显电量，支持 22.5W 双向快充，早八满电出行。', '/images/products/power-bank.jpg', 8900, 10900, 41, 28, 'ON_SALE'),
    (11, 2, '机械键盘 87 键宿舍静音轴', '紧凑 87 键布局，静音线性轴体，敲代码与写论文兼顾。', '/images/products/mechanical-keyboard.jpg', 16900, 21900, 23, 18, 'ON_SALE'),
    (12, 3, '护眼 LED 充电台灯', '国 AA 级无频闪照明，三档色温触控调光，断电可续航。', '/images/products/desk-lamp.jpg', 5900, 7900, 74, 45, 'ON_SALE'),
    (13, 3, '316 不锈钢保温杯 500ml', '长效保温保冷 12 小时，一键弹盖防漏，自习室必备。', '/images/products/thermos-bottle.jpg', 4500, 5900, 93, 65, 'ON_SALE'),
    (14, 3, '宿舍桌面多层收纳盒', '抽屉+笔筒一体分区收纳，轻松整理书桌文具与杂物。', '/images/products/desk-organizer.jpg', 2990, 3990, 61, 55, 'ON_SALE'),
    (15, 3, '校园大容量双肩电脑背包', '防泼水面料，独立 15.6 英寸电脑隔层，减压背负。', '/images/products/campus-backpack.jpg', 11500, 14900, 38, 25, 'ON_SALE'),
    (16, 4, '专业防滑加厚瑜伽垫', '10mm 加厚高密度回弹，附赠绑带与网袋，宿舍锻炼适用。', '/images/products/yoga-mat.jpg', 5500, 6900, 29, 36, 'ON_SALE'),
    (17, 1, '简约帆布大容量笔袋', '多层拉链分区设计，可容纳 40+ 支笔与尺子计算器。', '/images/products/pencil-case.jpg', 1990, 2600, 67, 80, 'ON_SALE'),
    (18, 12, '莫兰迪索引便利贴套装', '强粘不留胶，分类索引贴 + 方形便签，教材重点一目了然。', '/images/products/sticky-notes.jpg', 1150, 1500, 95, 110, 'ON_SALE'),
    (19, 2, '铝合金折叠笔记本散热支架', '六档高度可调，镂空散热稳固防滑，护颈学习更轻松。', '/images/products/laptop-stand.jpg', 6900, 8900, 54, 42, 'ON_SALE'),
    (20, 2, 'Type-C 多合一扩展坞', '支持 4K HDMI 投屏、百兆网口与 3 口 USB3.0，小组汇报神器。', '/images/products/usb-hub.jpg', 5900, 7900, 31, 35, 'ON_SALE'),
    (21, 3, '简约磨砂陶瓷马克杯（带盖勺）', '420ml 舒适握感，配防尘杯盖与搅拌勺，宿舍泡咖啡麦片正好。', '/images/products/ceramic-mug.jpg', 2490, 3200, 58, 70, 'ON_SALE'),
    (22, 4, '计数无绳健身跳绳', '高清计数屏 + 有绳/无绳双模式，宿舍与操场随时燃脂。', '/images/products/jump-rope.jpg', 2890, 3900, 44, 64, 'ON_SALE'),
    (23, 4, '碳素羽毛球拍双拍套装', '轻量碳素中杆高弹耐打，附赠 3 只鹅毛球与收纳拍包。', '/images/products/badminton-set.jpg', 9900, 12900, 37, 26, 'ON_SALE'),
    (24, 4, '大容量运动刻度水壶 1000ml', '食品级 Tritan 材质，带喝水时间刻度提醒，操场夜跑必备。', '/images/products/sports-bottle.jpg', 3200, 4200, 62, 58, 'ON_SALE');

-- 购物车(小明加购商品 1 和 3,小红加购商品 2;组合唯一键保证同一商品一行)
INSERT INTO cart_item (id, user_id, product_id, quantity, updated_at) VALUES
    (1, 1, 1, 2, '2026-11-19 20:00:00'),
    (2, 1, 3, 1, '2026-11-19 20:05:00'),
    (3, 2, 2, 1, '2026-11-21 09:00:00');

-- 订单 1:小明,待支付(应付 = 1299*2 + 12900 = 15498 分)
INSERT INTO orders (id, order_no, user_id, status, total_amount_cent,
                         recipient_name, recipient_phone, address_line,
                         carrier_name, tracking_no, created_at, payment_expires_at, paid_at, shipped_at, received_at) VALUES
    (1, 'EM202611200001', 1, 'PENDING_PAYMENT', 15498,
     '小明', '13800000001', '南区宿舍 6 栋 302',
     NULL, NULL, '2026-11-20 10:00:00',
     DATE_ADD(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR), INTERVAL 3 MINUTE), NULL, NULL, NULL);

-- 订单 2:小红,已完成(已支付、发货、收货;应付 = 899*1 = 899 分)
INSERT INTO orders (id, order_no, user_id, status, total_amount_cent,
                         recipient_name, recipient_phone, address_line,
                         carrier_name, tracking_no, created_at, paid_at, shipped_at, received_at) VALUES
    (2, 'EM202611210002', 2, 'COMPLETED', 899,
     '小红', '13800000002', '北区宿舍 3 栋 108',
     '校园驿站', 'SD20261122000012', '2026-11-21 12:00:00', '2026-11-21 12:05:00', '2026-11-22 09:30:00', '2026-11-23 18:20:00');

-- 订单 3:小明,已完成且含 2 条不同商品未评价明细(应付 = 1299*1 + 899*1 = 2198 分)
INSERT INTO orders (id, order_no, user_id, status, total_amount_cent,
                         recipient_name, recipient_phone, address_line,
                         carrier_name, tracking_no, created_at, paid_at, shipped_at, received_at) VALUES
    (3, 'EM202611240003', 1, 'COMPLETED', 2198,
     '小明', '13800000001', '南区宿舍 6 栋 302',
     '校园驿站', 'SD20261125000003', '2026-11-24 09:00:00', '2026-11-24 09:02:00', '2026-11-24 15:00:00', '2026-11-25 12:30:00');

-- 订单明细(名称、封面地址和单价为下单时快照;明细 4、5 未评价,供正向评价验证)
INSERT INTO sales_order_item (id, order_id, product_id, sku_id, product_name, product_cover_url, unit_price_cent, quantity) VALUES
    (1, 1, 1, NULL, '中性笔 12 支装', '/images/products/pen-set.jpg', 1299, 2),
    (2, 1, 3, NULL, '蓝牙耳机 校园版', '/images/products/headset-campus.jpg', 12900, 1),
    (3, 2, 2, NULL, 'B5 笔记本 3 本装', '/images/products/notebook-b5.jpg', 899, 1),
    (4, 3, 1, NULL, '中性笔 12 支装', '/images/products/pen-set.jpg', 1299, 1),
    (5, 3, 2, NULL, 'B5 笔记本 3 本装', '/images/products/notebook-b5.jpg', 899, 1);

-- 售后申请(挂在已完成的订单 2 上;PENDING 为初始状态)
INSERT INTO after_sale_request (id, order_id, reason, status, refunded_amount_cent, created_at, resolved_at) VALUES
    (1, 2, '笔记本有一本封面压痕,申请退款。', 'PENDING', NULL, '2026-11-25 10:00:00', NULL);

-- 评价(只有收货后的订单 2 明细 3 有评价;明细 1、2 无评价,留给评价资格测试)
INSERT INTO product_review (id, order_item_id, rating, content, created_at) VALUES
    (1, 3, 5, '笔记本纸质顺滑,发货也快,好评!', '2026-11-24 20:00:00');

-- 站内消息(小明:1 未读 + 2 已读;小红:3 已读 + 4 未读)
INSERT INTO user_message (id, recipient_user_id, order_id, title, content, created_at, read_at) VALUES
    (1, 1, 1, '订单已创建', '您的订单 EM202611200001 已提交,请尽快完成支付。', '2026-11-20 10:00:00', NULL),
    (2, 1, NULL, '新品上架', '数码配件分类已上架新商品,欢迎选购。', '2026-11-18 09:00:00', '2026-11-19 12:00:00'),
    (3, 2, 2, '订单已完成', '您的订单 EM202611210002 已完成,欢迎评价商品。', '2026-11-23 18:20:00', '2026-11-24 09:00:00'),
    (4, 2, NULL, '售后受理', '您提交的售后申请已受理,请等待处理结果。', '2026-11-25 10:05:00', NULL);

-- 开发夹具补充地址结构字段。
UPDATE user_address SET campus='南区', building='6 栋', room='302', is_default=1 WHERE id=1;
UPDATE user_address SET campus='北区', building='3 栋', room='108', is_default=1 WHERE id=2;

-- 系统基础配置（供管理端系统配置页展示与修改）
INSERT INTO sys_config (config_key, config_value, remark) VALUES
    ('site_name', '智能化校园购物系统', '商城展示名称'),
    ('low_stock_threshold', '10', '库存预警阈值（件）'),
    ('order_payment_timeout_minutes', '3', '待支付订单自动关闭超时时间（分钟）'),
    ('service_notice', '工作日 09:00-21:00 校园驿站正常派送', '校园配送与客服公告');
