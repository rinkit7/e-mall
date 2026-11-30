package com.emall.message.web;

import java.time.OffsetDateTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * 站内消息分页响应（契约 4.3）。
 * {@code total} 与 {@code list} 均按 {@code read_state} 过滤条件统计。
 */
public record MessagePageResponse(
        int page,
        @JsonProperty("page_size") int pageSize,
        long total,
        List<MessageItemResponse> list) {

    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record MessageItemResponse(
            @JsonProperty("message_id") long messageId,
            String title,
            String content,
            @JsonProperty("order_id") Long orderId,
            boolean read,
            @JsonProperty("read_at")
            @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ssXXX") OffsetDateTime readAt,
            @JsonProperty("created_at")
            @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ssXXX") OffsetDateTime createdAt) {
    }
}
