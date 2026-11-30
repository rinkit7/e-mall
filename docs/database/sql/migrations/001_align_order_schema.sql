-- 在旧库执行一次。先备份并暂停应用写入，确认库中仍使用 sales_order。
-- 空库直接执行新版 schema.sql 和 seed.sql。
-- 两条 DDL 分别生效。先加可空列，再切换主表名。
SET NAMES utf8mb4;

ALTER TABLE sales_order_item
    ADD COLUMN sku_id BIGINT NULL COMMENT '下单SKU标识,可空' AFTER product_id,
    ADD COLUMN product_cover_url VARCHAR(255) NULL COMMENT '下单时商品封面图地址快照' AFTER product_name;

RENAME TABLE sales_order TO orders;
