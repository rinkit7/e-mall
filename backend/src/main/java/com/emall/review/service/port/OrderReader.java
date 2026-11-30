package com.emall.review.service.port;

import java.util.Optional;

/**
 * 订单与订单明细读取端口。最终接入点：谢的订单查询接口就绪后（B 契约联调项 2），
 * 将 {@code JdbcOrderReader} 直读 orders 表的实现替换为调用订单模块接口。
 * 订单"已完成"的判定口径（草案为 status=COMPLETED，或以 received_at 非空为准）
 * 由谢确认后只调整判定处，不影响本端口定义。
 */
public interface OrderReader {

    /** 按订单明细 ID 读取明细及其所属订单的关键字段；明细不存在时返回空。 */
    Optional<OrderReviewInfo> findOrderItem(long orderItemId);

    /** 订单明细与所属订单的关键字段快照，用于归属判断、评价资格和响应展示。 */
    record OrderReviewInfo(long orderId, String orderNo, long orderUserId, String orderStatus,
                           long productId, String productName) {
    }
}
