package com.campus.shop.common;

public class BizException extends RuntimeException {

    private final int code;

    public BizException(int code, String message) {
        super(message);
        this.code = code;
    }

    public BizException(String message) {
        this(ErrorCode.BUSINESS_ERROR, message);
    }

    public int getCode() {
        return code;
    }
}