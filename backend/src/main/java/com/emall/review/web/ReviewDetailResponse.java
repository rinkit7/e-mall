package com.emall.review.web;

import java.time.OffsetDateTime;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonProperty;

/** 提交评价成功响应。订单与商品信息取自下单时的快照。 */
public record ReviewDetailResponse(
        @JsonProperty("review_id") long reviewId,
        @JsonProperty("order_item_id") long orderItemId,
        @JsonProperty("order_id") long orderId,
        @JsonProperty("order_no") String orderNo,
        @JsonProperty("product_id") long productId,
        @JsonProperty("product_name") String productName,
        @JsonProperty("author_user_id") long authorUserId,
        @JsonProperty("author_display_name") String authorDisplayName,
        int rating,
        String content,
        @JsonProperty("created_at")
        @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ssXXX") OffsetDateTime createdAt) {
}
