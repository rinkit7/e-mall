-- 智能化校园购物系统 - 基础平台与商品服务模块
-- MySQL 8.0+，执行前确认是开发库；脚本会重建以下表。
CREATE DATABASE IF NOT EXISTS campus_shop
    DEFAULT CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE campus_shop;

DROP TABLE IF EXISTS stock_log;
DROP TABLE IF EXISTS product_image;
DROP TABLE IF EXISTS product;
DROP TABLE IF EXISTS category;
DROP TABLE IF EXISTS user_address;
DROP TABLE IF EXISTS `user`;
DROP TABLE IF EXISTS `admin`;
DROP TABLE IF EXISTS sys_config;

CREATE TABLE `user` (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    student_no   VARCHAR(20)  NOT NULL COMMENT '学号/工号',
    phone        VARCHAR(20)  NOT NULL COMMENT '手机号',
    password     VARCHAR(100) NOT NULL COMMENT 'BCrypt 密码',
    nickname     VARCHAR(20)  NOT NULL COMMENT '昵称',
    avatar_url   VARCHAR(255) NULL COMMENT '头像',
    gender       VARCHAR(10)  NOT NULL DEFAULT 'UNKNOWN' COMMENT 'MALE/FEMALE/UNKNOWN',
    is_verified  TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '学号认证',
    points       INT          NOT NULL DEFAULT 0 COMMENT '积分',
    status       VARCHAR(16)  NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE/DISABLED',
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_user_student_no (student_no),
    UNIQUE KEY uk_user_phone (phone)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT ='用户';

CREATE TABLE user_address (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    user_id         BIGINT       NOT NULL,
    receiver_name   VARCHAR(20)  NOT NULL COMMENT '收货人',
    receiver_phone  VARCHAR(20)  NOT NULL COMMENT '收货手机号',
    campus          VARCHAR(20)  NOT NULL COMMENT '校区',
    building        VARCHAR(20)  NOT NULL COMMENT '楼栋',
    room            VARCHAR(20)  NOT NULL COMMENT '房间号',
    detail          VARCHAR(50)  NULL COMMENT '补充说明',
    is_default      TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '是否默认',
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_address_user (user_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT ='收货地址';

CREATE TABLE category (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    parent_id   BIGINT       NOT NULL DEFAULT 0 COMMENT '父分类，0 为一级',
    name        VARCHAR(20)  NOT NULL,
    icon_url    VARCHAR(255) NULL,
    sort        INT          NOT NULL DEFAULT 0,
    status      TINYINT      NOT NULL DEFAULT 1 COMMENT '1 启用 0 停用',
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_category_parent (parent_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT ='商品分类';

CREATE TABLE product (
    id                   BIGINT       NOT NULL AUTO_INCREMENT,
    category_id          BIGINT       NOT NULL COMMENT '叶子分类',
    name                 VARCHAR(100) NOT NULL,
    cover_url            VARCHAR(255) NULL,
    price_cent           INT          NOT NULL COMMENT '售价，分',
    original_price_cent  INT          NULL COMMENT '划线价，分',
    stock_quantity       INT          NOT NULL DEFAULT 0 COMMENT '可售库存',
    sales_count          INT          NOT NULL DEFAULT 0 COMMENT '销量',
    status               VARCHAR(16)  NOT NULL DEFAULT 'ON_SALE' COMMENT 'ON_SALE/OFF_SALE',
    description          MEDIUMTEXT   NULL COMMENT '图文详情 HTML',
    created_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_product_category (category_id),
    KEY idx_product_status (status),
    KEY idx_product_stock (stock_quantity)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT ='商品';

CREATE TABLE product_image (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    product_id  BIGINT       NOT NULL,
    url         VARCHAR(255) NOT NULL,
    sort        INT          NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    KEY idx_image_product (product_id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT ='商品图片';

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
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT ='库存流水';

CREATE TABLE `admin` (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    username    VARCHAR(20)  NOT NULL,
    password    VARCHAR(100) NOT NULL COMMENT 'BCrypt 密码',
    nickname    VARCHAR(20)  NOT NULL,
    role        VARCHAR(20)  NOT NULL DEFAULT 'ADMIN' COMMENT 'SUPER_ADMIN/ADMIN',
    status      VARCHAR(16)  NOT NULL DEFAULT 'ACTIVE',
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_admin_username (username)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT ='管理员';

CREATE TABLE sys_config (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    config_key    VARCHAR(50)  NOT NULL,
    config_value  VARCHAR(500) NOT NULL,
    remark        VARCHAR(255) NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_config_key (config_key)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci COMMENT ='系统配置';