package com.emall.review.web;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonProperty;

/** 商品评价分页响应。total 和 list 按筛选条件计算，summary 按商品的全部评价统计。 */
public record ProductReviewPageResponse(
        int page,
        @JsonProperty("page_size") int pageSize,
        long total,
        ReviewSummaryResponse summary,
        List<ReviewListItemResponse> list) {

    public record ReviewSummaryResponse(
            @JsonProperty("average_rating") BigDecimal averageRating,
            @JsonProperty("review_count") long reviewCount) {
    }

    public record ReviewListItemResponse(
            @JsonProperty("review_id") long reviewId,
            @JsonProperty("product_id") long productId,
            int rating,
            String content,
            @JsonProperty("author_display_name") String authorDisplayName,
            @JsonProperty("created_at")
            @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ssXXX") OffsetDateTime createdAt) {
    }
}
