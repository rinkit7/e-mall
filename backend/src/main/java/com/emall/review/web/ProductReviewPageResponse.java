package com.emall.review.web;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonFormat;

/**
 * 商品评价分页响应（B 契约 4.2）：total 与 list 按筛选条件计算，
 * summary 始终按该商品全部评价计算；排序固定为发表时间倒序。
 */
public record ProductReviewPageResponse(int page, int pageSize, long total, int pages,
                                        ReviewSummaryResponse summary, List<ReviewListItemResponse> list) {

    /** 商品评价汇总；无评价时 averageRating 为 null。 */
    public record ReviewSummaryResponse(BigDecimal averageRating, long reviewCount) {
    }

    /** 评价列表行。 */
    public record ReviewListItemResponse(long reviewId, long productId, int rating, String content,
                                         String authorDisplayName,
                                         @JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss") LocalDateTime createdAt) {
    }
}
