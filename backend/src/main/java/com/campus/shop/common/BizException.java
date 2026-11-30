package com.campus.shop.common;

import com.emall.common.ApiException;
import org.springframework.http.HttpStatus;

public class BizException extends ApiException {

    public BizException(int code, String message) {
        super(HttpStatus.valueOf(code / 100), code, message);
    }

    public BizException(String message) {
        this(ErrorCode.BUSINESS_ERROR, message);
    }
}
