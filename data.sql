USE campus_shop;

INSERT INTO category (id, parent_id, name, icon_url, sort, status) VALUES
(1, 0, '零食饮料', 'https://picsum.photos/seed/cat1/120/120', 1, 1),
(2, 0, '日用百货', 'https://picsum.photos/seed/cat2/120/120', 2, 1),
(3, 0, '文具办公', 'https://picsum.photos/seed/cat3/120/120', 3, 1),
(11, 1, '薯片膨化', NULL, 1, 1),
(12, 1, '方便速食', NULL, 2, 1),
(13, 1, '饮料冲调', NULL, 3, 1),
(21, 2, '洗护清洁', NULL, 1, 1),
(22, 2, '宿舍用品', NULL, 2, 1),
(31, 3, '笔记本', NULL, 1, 1),
(32, 3, '书写工具', NULL, 2, 1);

INSERT INTO product (id, category_id, name, cover_url, price_cent, original_price_cent,
                     stock_quantity, sales_count, status, description) VALUES
(10001, 11, '乐事原味薯片 70g', 'https://picsum.photos/seed/shop10001a/600/600', 550, 650, 120, 302, 'ON_SALE',
 '<p>原味薯片，70g/袋，校园超市现货。</p>'),
(10002, 11, '可比克烧烤味薯片 60g', 'https://picsum.photos/seed/shop10002a/600/600', 480, NULL, 0, 87, 'ON_SALE',
 '<p>烧烤味薯片，60g/罐。当前无货，可先收藏。</p>'),
(10003, 12, '康师傅红烧牛肉面', 'https://picsum.photos/seed/shop10003a/600/600', 450, 500, 200, 560, 'ON_SALE',
 '<p>经典红烧牛肉面，桶装，宿舍常备。</p>'),
(10004, 12, '白象老坛酸菜面', 'https://picsum.photos/seed/shop10004a/600/600', 420, NULL, 150, 233, 'ON_SALE',
 '<p>老坛酸菜风味，袋装。</p>'),
(10005, 13, '农夫山泉 550ml', 'https://picsum.photos/seed/shop10005a/600/600', 200, 250, 500, 1200, 'ON_SALE',
 '<p>550ml 饮用天然水，单瓶装。</p>'),
(10006, 13, '可口可乐 500ml', 'https://picsum.photos/seed/shop10006a/600/600', 300, 350, 300, 890, 'ON_SALE',
 '<p>500ml 瓶装可乐，冰镇更佳。</p>'),
(10007, 21, '海飞丝洗发水 400ml', 'https://picsum.photos/seed/shop10007a/600/600', 3290, 3990, 45, 76, 'ON_SALE',
 '<p>去屑洗发水，400ml/瓶。</p>'),
(10008, 22, '蓝月亮洗衣液 1kg', 'https://picsum.photos/seed/shop10008a/600/600', 2590, 2990, 8, 54, 'ON_SALE',
 '<p>深层洁净洗衣液，1kg/袋，库存偏低。</p>'),
(10009, 31, '得力 A5 笔记本', 'https://picsum.photos/seed/shop10009a/600/600', 600, 800, 80, 41, 'ON_SALE',
 '<p>A5 横线笔记本，80 页，适合课堂记录。</p>'),
(10010, 32, '晨光中性笔 0.5mm', 'https://picsum.photos/seed/shop10010a/600/600', 300, NULL, 300, 150, 'ON_SALE',
 '<p>0.5mm 黑色中性笔，单支装。</p>'),
(10011, 22, '宿舍折叠衣架', 'https://picsum.photos/seed/shop10011a/600/600', 990, 1290, 5, 12, 'ON_SALE',
 '<p>可折叠衣架，节省宿舍空间，库存紧张。</p>'),
(10012, 22, '抽纸 3 包', 'https://picsum.photos/seed/shop10012a/600/600', 1090, 1290, 60, 210, 'ON_SALE',
 '<p>原木抽纸，3 包/提。</p>');

INSERT INTO product_image (product_id, url, sort) VALUES
(10001, 'https://picsum.photos/seed/shop10001a/600/600', 0),
(10001, 'https://picsum.photos/seed/shop10001b/600/600', 1),
(10002, 'https://picsum.photos/seed/shop10002a/600/600', 0),
(10003, 'https://picsum.photos/seed/shop10003a/600/600', 0),
(10003, 'https://picsum.photos/seed/shop10003b/600/600', 1),
(10004, 'https://picsum.photos/seed/shop10004a/600/600', 0),
(10005, 'https://picsum.photos/seed/shop10005a/600/600', 0),
(10006, 'https://picsum.photos/seed/shop10006a/600/600', 0),
(10007, 'https://picsum.photos/seed/shop10007a/600/600', 0),
(10008, 'https://picsum.photos/seed/shop10008a/600/600', 0),
(10009, 'https://picsum.photos/seed/shop10009a/600/600', 0),
(10010, 'https://picsum.photos/seed/shop10010a/600/600', 0),
(10011, 'https://picsum.photos/seed/shop10011a/600/600', 0),
(10012, 'https://picsum.photos/seed/shop10012a/600/600', 0);

INSERT INTO sys_config (config_key, config_value, remark) VALUES
('site_name', '校园优选', '站点名称'),
('low_stock_threshold', '10', '库存预警阈值'),
('order_timeout_minutes', '30', '未支付订单超时时间（分钟）'),
('notice', '欢迎使用智能化校园购物系统，测试账号请通过注册接口创建。', '首页公告');