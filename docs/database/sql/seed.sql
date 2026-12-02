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

-- 商品分类(一级分类 1/2,文具用品下设二级分类 11 笔类、12 本册)
INSERT INTO product_category (id, name, parent_id, icon_url, sort, status) VALUES
    (1, '文具用品', 0, NULL, 1, 1),
    (2, '数码配件', 0, NULL, 2, 1),
    (11, '笔类', 1, NULL, 1, 1),
    (12, '本册', 1, NULL, 2, 1);

-- 商品(商品 1/2 归属二级分类 11/12;商品 1/3 含划线价;商品 4 下架;商品 5 库存为 1)
INSERT INTO product (id, category_id, name, description, cover_url, price_cent, original_price_cent, sales_count, stock_quantity, status) VALUES
    (1, 11, '中性笔 12 支装', NULL, '/images/products/pen-set.svg', 1299, 1599, 128, 100, 'ON_SALE'),
    (2, 12, 'B5 笔记本 3 本装', '胶装笔记本,80 页,适合课堂笔记。', '/images/products/notebook-b5.svg', 899, NULL, 64, 50, 'ON_SALE'),
    (3, 2, '蓝牙耳机 校园版', '单次续航 6 小时,支持通话。', '/images/products/headset-campus.svg', 12900, 15900, 9, 20, 'ON_SALE'),
    (4, 2, '手机支架 折叠款', '桌面折叠支架。', '/images/products/phone-stand.svg', 1990, NULL, 0, 30, 'OFF_SALE'),
    (5, 1, '校园限定 锦鲤书签礼盒', '期末限定款,仅此一件,售完即止。', '/images/products/bookmark-koi.svg', 990, NULL, 0, 1, 'ON_SALE');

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
    (1, 1, 1, NULL, '中性笔 12 支装', '/images/products/pen-set.svg', 1299, 2),
    (2, 1, 3, NULL, '蓝牙耳机 校园版', '/images/products/headset-campus.svg', 12900, 1),
    (3, 2, 2, NULL, 'B5 笔记本 3 本装', '/images/products/notebook-b5.svg', 899, 1),
    (4, 3, 1, NULL, '中性笔 12 支装', '/images/products/pen-set.svg', 1299, 1),
    (5, 3, 2, NULL, 'B5 笔记本 3 本装', '/images/products/notebook-b5.svg', 899, 1);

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
