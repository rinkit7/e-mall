package com.emall.recommendation.repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * 基于参数化 JDBC 批量聚合查询的推荐数据仓库，避免 N+1 查询。
 */
@Repository
@Profile("mysql")
public class JdbcRecommendationRepository implements RecommendationRepository {

    static final RowMapper<CandidateProduct> CANDIDATE_MAPPER = (rs, rowNum) -> {
        BigDecimal avgRatingDecimal = rs.getBigDecimal("avg_rating");
        Double avgRating = avgRatingDecimal == null ? null : avgRatingDecimal.doubleValue();
        return new CandidateProduct(
                rs.getLong("id"),
                rs.getString("name"),
                rs.getLong("category_id"),
                rs.getString("cover_url"),
                rs.getInt("price_cent"),
                rs.getObject("original_price_cent", Integer.class),
                rs.getInt("stock_quantity"),
                rs.getInt("sales_count"),
                rs.getString("status"),
                rs.getObject("created_at", LocalDateTime.class),
                rs.getLong("review_count"),
                avgRating);
    };

    private static final String SELECT_CANDIDATES_SQL = """
            SELECT p.id, p.name, p.category_id, p.cover_url, p.price_cent, p.original_price_cent,
                   p.stock_quantity, p.sales_count, p.status, p.created_at,
                   COALESCE(rv.review_count, 0) AS review_count,
                   rv.avg_rating
            FROM product p
            LEFT JOIN (
                SELECT oi.product_id, COUNT(r.id) AS review_count, AVG(r.rating) AS avg_rating
                FROM sales_order_item oi
                JOIN product_review r ON r.order_item_id = oi.id
                GROUP BY oi.product_id
            ) rv ON rv.product_id = p.id
            WHERE p.status = 'ON_SALE'
              AND p.stock_quantity > 0
              AND p.category_id IN (:categoryIds)
            ORDER BY p.id DESC
            """;

    private static final String SELECT_PAID_CATEGORIES_SQL = """
            SELECT p.category_id, COALESCE(SUM(oi.quantity), 0) AS total_qty
            FROM orders o
            JOIN sales_order_item oi ON oi.order_id = o.id
            JOIN product p ON p.id = oi.product_id
            WHERE o.user_id = :userId
              AND o.status IN ('PENDING_SHIPMENT', 'PENDING_RECEIPT', 'COMPLETED')
              AND NOT EXISTS (
                  SELECT 1 FROM after_sale_request a
                  WHERE a.order_id = o.id AND a.status = 'REFUNDED'
              )
            GROUP BY p.category_id
            """;

    private static final String SELECT_CART_CATEGORIES_SQL = """
            SELECT p.category_id, COALESCE(SUM(ci.quantity), 0) AS total_qty
            FROM cart_item ci
            JOIN product p ON p.id = ci.product_id
            WHERE ci.user_id = :userId
            GROUP BY p.category_id
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public JdbcRecommendationRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<CategoryNode> findAllCategories() {
        return jdbc.query(
                "SELECT id, parent_id, status FROM product_category ORDER BY id ASC",
                (rs, rowNum) -> new CategoryNode(
                        rs.getLong("id"),
                        rs.getLong("parent_id"),
                        rs.getInt("status")));
    }

    @Override
    public List<CandidateProduct> findCandidateProducts(Set<Long> enabledCategoryIds) {
        if (enabledCategoryIds == null || enabledCategoryIds.isEmpty()) {
            return List.of();
        }
        MapSqlParameterSource params = new MapSqlParameterSource("categoryIds", enabledCategoryIds);
        return jdbc.query(SELECT_CANDIDATES_SQL, params, CANDIDATE_MAPPER);
    }

    @Override
    public Map<Long, Long> findPaidCategoryQuantities(long userId) {
        return queryCategoryQuantities(SELECT_PAID_CATEGORIES_SQL, userId);
    }

    @Override
    public Map<Long, Long> findCartCategoryQuantities(long userId) {
        return queryCategoryQuantities(SELECT_CART_CATEGORIES_SQL, userId);
    }

    private Map<Long, Long> queryCategoryQuantities(String sql, long userId) {
        Map<Long, Long> quantities = new LinkedHashMap<>();
        jdbc.query(sql, Map.of("userId", userId), rs -> {
            quantities.put(rs.getLong("category_id"), rs.getLong("total_qty"));
        });
        return quantities;
    }
}
