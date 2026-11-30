package com.campus.shop.common;

public final class ErrorCode {

    public static final int SUCCESS = 0;
    public static final int PARAM_INVALID = 40001;
    public static final int LOGIN_FAILED = 40002;
    public static final int BUSINESS_ERROR = 40003;
    public static final int UNAUTHORIZED = 40101;
    public static final int FORBIDDEN = 40301;
    public static final int ACCOUNT_DISABLED = 40302;
    public static final int NOT_FOUND = 40401;
    public static final int CONFLICT = 40901;
    public static final int TOO_MANY_REQUESTS = 42901;
    public static final int SERVER_ERROR = 50001;

    private ErrorCode() {
    }
}
