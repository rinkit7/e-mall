package com.emall.message.web;

import java.time.OffsetDateTime;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * 标记消息已读响应（契约 4.4）。重复标记同一本人消息时幂等返回首次 {@code read_at}。
 */
public record MarkMessageReadResponse(
        @JsonProperty("message_id") long messageId,
        boolean read,
        @JsonProperty("read_at")
        @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ssXXX") OffsetDateTime readAt) {
}
