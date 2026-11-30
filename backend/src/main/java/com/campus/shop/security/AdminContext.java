package com.campus.shop.security;

import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;

public final class AdminContext {

    private static final ThreadLocal<Long> ADMIN_ID = new ThreadLocal<>();
    private static final ThreadLocal<String> ROLE = new ThreadLocal<>();

    private AdminContext() {
    }

    public static void set(Long adminId, String role) {
        ADMIN_ID.set(adminId);
        ROLE.set(role);
    }

    public static Long getAdminId() {
        Long adminId = ADMIN_ID.get();
        if (adminId == null) {
            throw new BizException(ErrorCode.UNAUTHORIZED, "未登录");
        }
        return adminId;
    }

    public static String getRole() {
        return ROLE.get();
    }

    public static void clear() {
        ADMIN_ID.remove();
        ROLE.remove();
    }
}
