package com.emall.recommendation.web;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * 推荐商品列表项响应，字段对齐商品列表接口并附加推荐理由。
 */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record RecommendedProductResponse(
        long id,
        String name,
        @JsonProperty("category_id") long categoryId,
        @JsonProperty("cover_url") String coverUrl,
        @JsonProperty("price_cent") int priceCent,
        @JsonProperty("original_price_cent") Integer originalPriceCent,
        @JsonProperty("stock_quantity") int stockQuantity,
        @JsonProperty("sales_count") int salesCount,
        String status,
        String reason) {
}
