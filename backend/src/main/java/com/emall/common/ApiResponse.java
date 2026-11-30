package com.emall.common;

/**
 * 统一响应结构（契约 docs/api/review-message-api.md 2.3）。
 * code=0 表示成功；失败时 data 为 null，message 为提示信息。
 * 码段划分待朱统一（契约联调项 3），当前沿用契约草案值。
 */
public record ApiResponse<T>(int code, String message, T data) {

    public static <T> ApiResponse<T> ok(T data) {
        return new ApiResponse<>(0, "ok", data);
    }
}
