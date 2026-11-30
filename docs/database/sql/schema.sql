-- ---------------------------------------------------------------------------
-- 智能化校园购物系统 - 数据库初始化与本地重置脚本(schema)
-- 依据 docs/database/design.md 与基础平台增量落成,共 13 张表。
-- 【警告】开头按外键依赖逆序无条件执行 DROP TABLE IF EXISTS 清空全部 13 张表,
--        仅用于空库初始化或本地开发库重置!已有数据的联调库、共享库或演示库严禁执行,
--        结构升级请按顺序执行 docs/database/sql/migrations/ 下的增量脚本。
--
-- 目标环境:MySQL 8.0+(依赖 CHECK 约束生效,8.0.16 起强制执行),InnoDB,utf8mb4。
-- 口径约定:金额一律使用整数"分"(*_cent);数量与金额校验为非负,订单和购物车
--          明细的购买数量必须大于 0;时间统一 DATETIME,时区约定待团队确认。
--
-- 建库建议(库名待朱确认,确认后固化到部署说明):
--   CREATE DATABASE emall DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
-- 执行方式(在目标库中运行):
--   mysql --default-character-set=utf8mb4 -u<用户> -p <库名> < schema.sql
--
-- 验收点:
--   1. user_address/cart_item/orders 等全部外键生效;
--   2. cart_item 组合唯一键 (user_id, product_id) 阻止重复加购;
--   3. product_review.order_item_id 唯一,一条订单明细只能评价一次;
--   4. CHECK:数量 > 0,金额/库存/实退金额非负,评分 1-5。
--
-- 待确认项(对应 design.md 待确认清单,确认后需同批修订本脚本):
--   - 库名、脚本放置位置、主键生成方式(当前草案为 BIGINT AUTO_INCREMENT)——朱;
--   - 订单/商品/角色/售后状态编码(见各表注释)——谢、朱;
--   - 库存扣减与回补规则不影响表结构,只影响业务层——谢、朱。
-- ---------------------------------------------------------------------------

SET NAMES utf8mb4;

-- 幂等删表:按外键依赖逆序移除全部 13 张表,支持重复导入重置环境
DROP TABLE IF EXISTS
    product_review,
    user_message,
    after_sale_request,
    stock_log,
    sales_order_item,
    orders,
    cart_item,
    product_image,
    product,
    product_category,
    user_address,
    user_account,
    sys_config;

-- ---------------------------------------------------------------------------
-- 用户与收货地址
-- ---------------------------------------------------------------------------

CREATE TABLE user_account (
    id            BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    login_name    VARCHAR(64)  NOT NULL COMMENT '登录名',
    password_hash VARCHAR(255) NOT NULL COMMENT '密码哈希(算法待朱确认)',
    display_name  VARCHAR(64)  NOT NULL COMMENT '显示名',
    role          VARCHAR(16)  NOT NULL COMMENT '角色,草案值:USER 用户 / ADMIN 运营,待朱确认',
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
    student_no VARCHAR(20) NULL COMMENT '学号或工号',
    phone VARCHAR(20) NULL COMMENT '手机号',
    avatar_url VARCHAR(255) NULL,
    gender VARCHAR(10) NOT NULL DEFAULT 'UNKNOWN',
    is_verified TINYINT(1) NOT NULL DEFAULT 0,
    points INT NOT NULL DEFAULT 0,
    status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_student_no (student_no),
    UNIQUE KEY uk_user_phone (phone),
    CONSTRAINT chk_user_status CHECK (status IN ('ACTIVE', 'DISABLED')),
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_login_name (login_name),
    CONSTRAINT chk_user_role CHECK (role IN ('USER', 'ADMIN'))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '用户账号';

CREATE TABLE user_address (
    id              BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    user_id         BIGINT       NOT NULL COMMENT '所属用户',
    recipient_name  VARCHAR(64)  NOT NULL COMMENT '收货人',
    recipient_phone VARCHAR(32)  NOT NULL COMMENT '联系号码',
    address_line    VARCHAR(255) NOT NULL COMMENT '校区、宿舍或其他详细地址',
    campus VARCHAR(20) NULL,
    building VARCHAR(20) NULL,
    room VARCHAR(20) NULL,
    detail VARCHAR(50) NULL,
    is_default TINYINT(1) NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_address_user (user_id),
    CONSTRAINT fk_address_user FOREIGN KEY (user_id) REFERENCES user_account (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '收货地址';

-- ---------------------------------------------------------------------------
-- 商品与购物车
-- ---------------------------------------------------------------------------

CREATE TABLE product_category (
    id   BIGINT      NOT NULL AUTO_INCREMENT COMMENT '主键',
    name VARCHAR(64) NOT NULL COMMENT '分类名称',
    parent_id BIGINT NOT NULL DEFAULT 0 COMMENT '父分类,0 为一级',
    icon_url VARCHAR(255) NULL,
    sort INT NOT NULL DEFAULT 0,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_category_parent (parent_id),
    PRIMARY KEY (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '商品分类';

CREATE TABLE product (
    id             BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    category_id    BIGINT       NOT NULL COMMENT '所属分类',
    name           VARCHAR(128) NOT NULL COMMENT '商品名称',
    description    TEXT         NULL COMMENT '商品描述',
    cover_url      VARCHAR(255) NULL COMMENT '封面图地址',
    price_cent     INT          NOT NULL COMMENT '当前售价(分)',
    stock_quantity INT          NOT NULL COMMENT '可售库存,首版按每个商品一个库存数',
    status         VARCHAR(16)  NOT NULL COMMENT '上下架状态,草案值:ON_SALE 上架 / OFF_SALE 下架,待朱确认',
    original_price_cent INT NULL COMMENT '划线价,分',
    sales_count INT NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_product_original_price CHECK (original_price_cent >= 0),
    CONSTRAINT chk_product_sales CHECK (sales_count >= 0),
    PRIMARY KEY (id),
    KEY idx_product_category (category_id),
    CONSTRAINT fk_product_category FOREIGN KEY (category_id) REFERENCES product_category (id),
    CONSTRAINT chk_product_price CHECK (price_cent >= 0),
    CONSTRAINT chk_product_stock CHECK (stock_quantity >= 0),
    CONSTRAINT chk_product_status CHECK (status IN ('ON_SALE', 'OFF_SALE'))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '商品';

CREATE TABLE cart_item (
    id         BIGINT   NOT NULL AUTO_INCREMENT COMMENT '主键',
    user_id    BIGINT   NOT NULL COMMENT '所属用户',
    product_id BIGINT   NOT NULL COMMENT '商品',
    quantity   INT      NOT NULL COMMENT '购买数量,必须大于 0',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最近修改时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_cart_user_product (user_id, product_id),
    KEY idx_cart_product (product_id),
    CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES user_account (id),
    CONSTRAINT fk_cart_product FOREIGN KEY (product_id) REFERENCES product (id),
    CONSTRAINT chk_cart_quantity CHECK (quantity > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '购物车明细';

-- ---------------------------------------------------------------------------
-- 订单与履约
-- 结算口径(首版草案):无运费、无优惠,应付金额为各明细快照单价乘数量之和;
-- 库存扣减与回补时点、取消和退款规则由谢、朱确认,本脚本只保证数据完整性。
-- ---------------------------------------------------------------------------

CREATE TABLE orders (
    id                BIGINT      NOT NULL AUTO_INCREMENT COMMENT '主键',
    order_no          VARCHAR(32) NOT NULL COMMENT '订单号,对外展示,生成规则待谢确认',
    user_id           BIGINT      NOT NULL COMMENT '下单用户',
    status            VARCHAR(24) NOT NULL COMMENT '订单状态:PENDING_PAYMENT 待支付 / PENDING_SHIPMENT 待发货 / PENDING_RECEIPT 待收货 / COMPLETED 已完成 / CANCELLED 已取消',
    total_amount_cent INT         NOT NULL COMMENT '下单时应付金额(分)',
    recipient_name    VARCHAR(64) NOT NULL COMMENT '收货人快照',
    recipient_phone   VARCHAR(32) NOT NULL COMMENT '联系号码快照',
    address_line      VARCHAR(255) NOT NULL COMMENT '收货地址快照',
    carrier_name      VARCHAR(64) NULL COMMENT '承运方,首版由运营后台录入',
    tracking_no       VARCHAR(64) NULL COMMENT '运单号,首版由运营后台录入',
    created_at        DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '下单时间',
    paid_at           DATETIME    NULL COMMENT '模拟支付时间',
    shipped_at        DATETIME    NULL COMMENT '发货时间',
    received_at       DATETIME    NULL COMMENT '确认收货时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_order_no (order_no),
    KEY idx_order_user (user_id),
    CONSTRAINT fk_order_user FOREIGN KEY (user_id) REFERENCES user_account (id),
    CONSTRAINT chk_order_amount CHECK (total_amount_cent >= 0),
    CONSTRAINT chk_order_status CHECK (status IN ('PENDING_PAYMENT', 'PENDING_SHIPMENT', 'PENDING_RECEIPT', 'COMPLETED', 'CANCELLED'))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '销售订单';

CREATE TABLE sales_order_item (
    id              BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    order_id        BIGINT       NOT NULL COMMENT '所属订单',
    product_id      BIGINT       NOT NULL COMMENT '商品',
    sku_id          BIGINT       NULL COMMENT '下单SKU标识,可空',
    product_name    VARCHAR(128) NOT NULL COMMENT '下单时商品名称快照',
    product_cover_url VARCHAR(255) NULL COMMENT '下单时商品封面图地址快照',
    unit_price_cent INT          NOT NULL COMMENT '下单时单价快照(分)',
    quantity        INT          NOT NULL COMMENT '购买数量,必须大于 0',
    PRIMARY KEY (id),
    KEY idx_item_order (order_id),
    KEY idx_item_product (product_id),
    CONSTRAINT fk_item_order FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT fk_item_product FOREIGN KEY (product_id) REFERENCES product (id),
    CONSTRAINT chk_item_price CHECK (unit_price_cent >= 0),
    CONSTRAINT chk_item_quantity CHECK (quantity > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '订单明细';

CREATE TABLE after_sale_request (
    id                   BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    order_id             BIGINT       NOT NULL COMMENT '关联订单,首版按整单申请,口径待谢确认',
    reason               VARCHAR(500) NOT NULL COMMENT '申请理由',
    status               VARCHAR(24)  NOT NULL COMMENT '处理状态,枚举值待谢确认,暂不加 CHECK',
    refunded_amount_cent INT          NULL COMMENT '实退金额(分),可空',
    created_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '申请时间',
    resolved_at          DATETIME     NULL COMMENT '处理完成时间',
    PRIMARY KEY (id),
    KEY idx_aftersale_order (order_id),
    CONSTRAINT fk_aftersale_order FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT chk_aftersale_refund CHECK (refunded_amount_cent >= 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '售后申请';

-- ---------------------------------------------------------------------------
-- 评价与站内消息
-- ---------------------------------------------------------------------------

CREATE TABLE product_review (
    id            BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    order_item_id BIGINT       NOT NULL COMMENT '订单明细,作者和商品通过明细关联',
    rating        TINYINT      NOT NULL COMMENT '评分,1-5',
    content       VARCHAR(500) NOT NULL COMMENT '评价正文',
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '发表时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_review_order_item (order_item_id),
    CONSTRAINT fk_review_order_item FOREIGN KEY (order_item_id) REFERENCES sales_order_item (id),
    CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '商品评价';

CREATE TABLE user_message (
    id               BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键',
    recipient_user_id BIGINT      NOT NULL COMMENT '接收用户,读取和已读操作按登录用户匹配',
    order_id         BIGINT       NULL COMMENT '关联订单,可空',
    title            VARCHAR(128) NOT NULL COMMENT '标题',
    content          VARCHAR(500) NOT NULL COMMENT '正文',
    created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    read_at          DATETIME     NULL COMMENT '已读时间,空值表示未读',
    PRIMARY KEY (id),
    KEY idx_message_recipient (recipient_user_id),
    KEY idx_message_order (order_id),
    CONSTRAINT fk_message_recipient FOREIGN KEY (recipient_user_id) REFERENCES user_account (id),
    CONSTRAINT fk_message_order FOREIGN KEY (order_id) REFERENCES orders (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '站内消息';

CREATE TABLE product_image (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    product_id  BIGINT       NOT NULL,
    url         VARCHAR(255) NOT NULL,
    sort        INT          NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    KEY idx_image_product (product_id),
    CONSTRAINT fk_product_image_product FOREIGN KEY (product_id) REFERENCES product (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT ='商品图片';

CREATE TABLE stock_log (
    id          BIGINT      NOT NULL AUTO_INCREMENT,
    order_no    VARCHAR(64) NOT NULL COMMENT '订单号/调整单号，幂等键',
    product_id  BIGINT      NOT NULL,
    type        VARCHAR(16) NOT NULL COMMENT 'DEDUCT/RELEASE/SALES/ADJUST',
    quantity    INT         NOT NULL COMMENT '变更数量，ADJUST 为差值',
    created_at  DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_stock_order_product_type (order_no, product_id, type),
    KEY idx_stock_product (product_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT ='库存流水';

CREATE TABLE sys_config (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    config_key    VARCHAR(50)  NOT NULL,
    config_value  VARCHAR(500) NOT NULL,
    remark        VARCHAR(255) NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_config_key (config_key)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT ='系统配置';
