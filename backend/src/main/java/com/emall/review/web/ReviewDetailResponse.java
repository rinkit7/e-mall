package com.emall.review.web;

import java.time.LocalDateTime;

import com.fasterxml.jackson.annotation.JsonFormat;

/**
 * 提交评价成功响应（B 契约 4.1）。订单号、商品与名称取自订单和明细快照，
 * 作者展示名取 user_account.display_name。
 */
public record ReviewDetailResponse(long reviewId, long orderItemId, long orderId, String orderNo,
                                   long productId, String productName, long authorUserId,
                                   String authorDisplayName, int rating, String content,
                                   @JsonFormat(pattern = "yyyy-MM-dd HH:mm:ss") LocalDateTime createdAt) {
}
