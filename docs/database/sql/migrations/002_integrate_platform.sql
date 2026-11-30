-- 已有开发或集成库在订单表迁移后执行。保留主键和现有业务数据。
SET NAMES utf8mb4;

ALTER TABLE user_account
    ADD COLUMN student_no VARCHAR(20) NULL COMMENT '学号或工号',
    ADD COLUMN phone VARCHAR(20) NULL COMMENT '手机号',
    ADD COLUMN avatar_url VARCHAR(255) NULL,
    ADD COLUMN gender VARCHAR(10) NOT NULL DEFAULT 'UNKNOWN',
    ADD COLUMN is_verified TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN points INT NOT NULL DEFAULT 0,
    ADD COLUMN status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    ADD UNIQUE KEY uk_user_student_no (student_no),
    ADD UNIQUE KEY uk_user_phone (phone),
    ADD CONSTRAINT chk_user_status CHECK (status IN ('ACTIVE', 'DISABLED'));

ALTER TABLE user_address
    ADD COLUMN campus VARCHAR(20) NULL,
    ADD COLUMN building VARCHAR(20) NULL,
    ADD COLUMN room VARCHAR(20) NULL,
    ADD COLUMN detail VARCHAR(50) NULL,
    ADD COLUMN is_default TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP;

ALTER TABLE product_category
    ADD COLUMN parent_id BIGINT NOT NULL DEFAULT 0 COMMENT '父分类,0 为一级',
    ADD COLUMN icon_url VARCHAR(255) NULL,
    ADD COLUMN sort INT NOT NULL DEFAULT 0,
    ADD COLUMN status TINYINT NOT NULL DEFAULT 1,
    ADD COLUMN created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    ADD KEY idx_category_parent (parent_id);

ALTER TABLE product
    ADD COLUMN original_price_cent INT NULL COMMENT '划线价,分',
    ADD COLUMN sales_count INT NOT NULL DEFAULT 0,
    ADD COLUMN created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    ADD CONSTRAINT chk_product_original_price CHECK (original_price_cent >= 0),
    ADD CONSTRAINT chk_product_sales CHECK (sales_count >= 0);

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

UPDATE user_address address
JOIN (SELECT user_id, MAX(id) AS id FROM user_address GROUP BY user_id) recent
    ON recent.id = address.id
SET address.is_default = 1;
