package com.campus.shop.security;

import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.entity.Admin;
import com.campus.shop.mapper.AdminMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
@RequiredArgsConstructor
public class AdminAuthInterceptor implements HandlerInterceptor {

    private final JwtService jwtService;
    private final AdminMapper accounts;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        long id = jwtService.requireSubject(request.getHeader("Authorization"), "ADMIN");
        Admin account = accounts.selectById(id);
        if (account == null || !"ADMIN".equals(account.getRole())) {
            throw new BizException(ErrorCode.UNAUTHORIZED, "账号不存在或权限已变更");
        }
        if (!"ACTIVE".equals(account.getStatus())) {
            throw new BizException(ErrorCode.ACCOUNT_DISABLED, "账号已被禁用");
        }
        AdminContext.set(id, account.getRole());
        return true;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        AdminContext.clear();
    }
}
