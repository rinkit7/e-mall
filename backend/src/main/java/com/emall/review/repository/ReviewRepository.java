package com.emall.review.repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 商品评价仓储端口。生产实现 JdbcReviewRepository 直读 product_review；
 * 作者展示名通过明细关联订单、订单关联用户得到（与 product_review 无作者字段的数据字典一致）。
 */
public interface ReviewRepository {

    boolean existsByOrderItemId(long orderItemId);

    /**
     * 插入评价并返回主键。order_item_id 的唯一键冲突以 {@code DuplicateKeyException}
     * 抛出，由服务层按 409/40901 处理（B 契约 4.1 的并发兜底）。
     */
    long insert(NewReview newReview);

    /** 按评分筛选后的评价数量，rating 为 null 时不筛选。 */
    long countByProductId(long productId, Integer rating);

    /** 按发表时间倒序（同时间按评价主键倒序）分页查询，返回带作者展示名的行。 */
    List<ReviewListItem> findByProductId(long productId, Integer rating, long offset, int limit);

    /** 该商品全部评价的汇总，不受评分筛选影响（B 契约 4.2：summary 始终全量口径）。 */
    ReviewSummary summarizeByProductId(long productId);

    /** 新评价数据。 */
    record NewReview(long orderItemId, int rating, String content, LocalDateTime createdAt) {
    }

    /** 评价列表行，作者展示名已在查询中按明细关联的用户解析。 */
    record ReviewListItem(long reviewId, int rating, String content, String authorDisplayName,
                          LocalDateTime createdAt) {
    }

    /** 商品评价汇总；无评价时 averageRating 为 null。 */
    record ReviewSummary(long reviewCount, BigDecimal averageRating) {
    }
}
