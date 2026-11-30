package com.emall.review.repository;

import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

/**
 * product_review 的 JDBC 实现，SQL 与 A 的 schema.sql 表结构对应。
 * 分页与筛选在 SQL 端执行，联调时用种子数据核对 LIMIT/OFFSET 语义。
 */
@Repository
@Profile("mysql")
public class JdbcReviewRepository implements ReviewRepository {

    private static final String PRODUCT_FILTER =
            " FROM product_review r"
            + " JOIN sales_order_item i ON r.order_item_id = i.id"
            + " WHERE i.product_id = ?";

    /** 列表查询额外关联订单与用户，取作者展示名（作者不落在 product_review 表，按数据字典通过明细推导）。 */
    private static final String REVIEW_WITH_AUTHOR_FILTER =
            " FROM product_review r"
            + " JOIN sales_order_item i ON r.order_item_id = i.id"
            + " JOIN orders o ON o.id = i.order_id"
            + " JOIN user_account u ON u.id = o.user_id"
            + " WHERE i.product_id = ?";

    private final JdbcTemplate jdbcTemplate;

    public JdbcReviewRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public boolean existsByOrderItemId(long orderItemId) {
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(1) FROM product_review WHERE order_item_id = ?", Long.class, orderItemId);
        return count != null && count > 0;
    }

    @Override
    public long insert(NewReview newReview) {
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(connection -> {
            PreparedStatement statement = connection.prepareStatement(
                    "INSERT INTO product_review (order_item_id, rating, content, created_at) VALUES (?, ?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS);
            statement.setLong(1, newReview.orderItemId());
            statement.setInt(2, newReview.rating());
            statement.setString(3, newReview.content());
            statement.setObject(4, Timestamp.valueOf(newReview.createdAt()));
            return statement;
        }, keyHolder);
        return Optional.ofNullable(keyHolder.getKey())
                .orElseThrow(() -> new IllegalStateException("插入评价未返回主键"))
                .longValue();
    }

    @Override
    public long countByProductId(long productId, Integer rating) {
        Long count = jdbcTemplate.queryForObject(
                "SELECT COUNT(1)" + PRODUCT_FILTER + ratingFilter(rating),
                Long.class, bind(productId, rating));
        return count == null ? 0 : count;
    }

    @Override
    public List<ReviewListItem> findByProductId(long productId, Integer rating, long offset, int limit) {
        String sql = "SELECT r.id, r.rating, r.content, u.display_name, r.created_at"
                + REVIEW_WITH_AUTHOR_FILTER
                + ratingFilter(rating)
                + " ORDER BY r.created_at DESC, r.id DESC"
                + " LIMIT ? OFFSET ?";
        // 占位符顺序：product_id、rating（可选）、LIMIT、OFFSET。
        Object[] args = rating == null
                ? new Object[]{productId, limit, offset}
                : new Object[]{productId, rating, limit, offset};
        return jdbcTemplate.query(sql, REVIEW_LIST_MAPPER, args);
    }

    @Override
    public ReviewSummary summarizeByProductId(long productId) {
        return jdbcTemplate.queryForObject(
                "SELECT COUNT(1) AS review_count, AVG(r.rating) AS avg_rating" + PRODUCT_FILTER,
                (rs, rowNum) -> new ReviewSummary(rs.getLong("review_count"), rs.getBigDecimal("avg_rating")),
                productId);
    }

    private String ratingFilter(Integer rating) {
        return rating == null ? "" : " AND r.rating = ?";
    }

    private Object[] bind(long productId, Integer rating) {
        return rating == null ? new Object[]{productId} : new Object[]{productId, rating};
    }

    private static final RowMapper<ReviewListItem> REVIEW_LIST_MAPPER = (rs, rowNum) -> new ReviewListItem(
            rs.getLong("id"),
            rs.getInt("rating"),
            rs.getString("content"),
            rs.getString("display_name"),
            rs.getTimestamp("created_at").toLocalDateTime());
}
