-- Run against databases that have applied 001–003, with application writes paused.
ALTER TABLE orders
    ADD COLUMN payment_expires_at DATETIME NULL COMMENT '下单时确定的支付截止时间' AFTER created_at,
    ADD INDEX idx_order_payment_expiry (status, payment_expires_at, id);

UPDATE orders
SET payment_expires_at = DATE_ADD(created_at, INTERVAL 3 MINUTE)
WHERE status = 'PENDING_PAYMENT' AND payment_expires_at IS NULL;
