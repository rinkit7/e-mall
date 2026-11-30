package com.emall.message.service;

import java.util.Locale;

import com.emall.common.ApiException;

/**
 * 消息已读状态筛选枚举（契约 4.3）：
 * {@code all} 全部（默认）、{@code unread} 未读（read_at IS NULL）、{@code read} 已读（read_at IS NOT NULL）。
 */
public enum ReadState {
    ALL,
    UNREAD,
    READ;

    public static ReadState parse(String raw) {
        if (raw == null || raw.isBlank()) {
            return ALL;
        }
        return switch (raw.trim().toLowerCase(Locale.ROOT)) {
            case "all" -> ALL;
            case "unread" -> UNREAD;
            case "read" -> READ;
            default -> throw ApiException.badRequest("read_state 仅支持 all、unread、read");
        };
    }
}
