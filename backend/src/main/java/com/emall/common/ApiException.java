package com.emall.common;

import org.springframework.http.HttpStatus;

/**
 * 携带 HTTP 状态与业务码的异常，由 {@link GlobalExceptionHandler} 统一转为响应包。
 * 业务码与错误场景对应契约 2.3 的错误码草案。
 */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final int code;

    protected ApiException(HttpStatus status, int code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    /** 400 / 40001 参数不合法。 */
    public static ApiException badRequest(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, 40001, message);
    }

    /** 401 / 40101 未登录或凭证无效。 */
    public static ApiException unauthorized() {
        return new ApiException(HttpStatus.UNAUTHORIZED, 40101, "未登录或凭证无效");
    }

    /** 404 / 40401 资源不存在或不属于当前用户（含他人资源，与不存在同等处理）。 */
    public static ApiException notFound(String message) {
        return new ApiException(HttpStatus.NOT_FOUND, 40401, message);
    }

    /** 400 / 40003 该订单明细已评价过（评价模块，B 契约 4.1 场景 5）。 */
    public static ApiException duplicateReview() {
        return new ApiException(HttpStatus.BAD_REQUEST, 40003, "该订单明细已评价过，不能重复评价");
    }

    /** 400 / 40003 订单当前状态不可评价（评价模块，B 契约 4.1 场景 4）。 */
    public static ApiException orderNotReviewable() {
        return new ApiException(HttpStatus.BAD_REQUEST, 40003, "订单确认收货后才能评价");
    }

    public HttpStatus getStatus() {
        return status;
    }

    public int getCode() {
        return code;
    }
}
