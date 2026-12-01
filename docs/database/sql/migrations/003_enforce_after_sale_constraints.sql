-- 已执行 001、002 的旧库执行一次。先备份、暂停写入并核对历史售后记录。
-- 重复 order_id 或不符合枚举的状态会导致整条 ALTER 失败，历史记录保留。
ALTER TABLE after_sale_request
    DROP INDEX idx_aftersale_order,
    ADD UNIQUE KEY uk_aftersale_order (order_id),
    ADD CONSTRAINT chk_aftersale_status CHECK (CAST(status AS BINARY) IN ('PENDING', 'REJECTED', 'REFUNDED'));
