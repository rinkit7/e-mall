package com.emall.review.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.emall.review.service.port.OrderReader;

/**
 * 直读 orders / sales_order_item 的订单读取实现。
 * 谢的订单查询接口就绪后（B 契约联调项 2）替换为接口调用，判定口径同步确认。
 */
@Repository
@Profile("mysql")
public class JdbcOrderReader implements OrderReader {

    private static final String SQL =
            "SELECT o.id, o.order_no, o.user_id, o.status, i.product_id, i.product_name"
            + " FROM sales_order_item i"
            + " JOIN orders o ON o.id = i.order_id"
            + " WHERE i.id = ?";

    private final JdbcTemplate jdbcTemplate;

    public JdbcOrderReader(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public Optional<OrderReviewInfo> findOrderItem(long orderItemId) {
        List<OrderReviewInfo> rows = jdbcTemplate.query(SQL,
                (rs, rowNum) -> new OrderReviewInfo(
                        rs.getLong("id"),
                        rs.getString("order_no"),
                        rs.getLong("user_id"),
                        rs.getString("status"),
                        rs.getLong("product_id"),
                        rs.getString("product_name")),
                orderItemId);
        return rows.stream().findFirst();
    }
}
