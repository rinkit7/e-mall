package com.campus.shop.security;

import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.common.Result;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class AdminAuthInterceptor implements HandlerInterceptor {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final ObjectMapper objectMapper;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith(BEARER_PREFIX)) {
            writeError(response, ErrorCode.UNAUTHORIZED, "未登录");
            return false;
        }
        try {
            DecodedJWT jwt = jwtService.verify(header.substring(BEARER_PREFIX.length()).trim());
            String role = jwt.getClaim("role").asString();
            if (!"ADMIN".equals(role)) {
                writeError(response, ErrorCode.FORBIDDEN, "无权限");
                return false;
            }
            AdminContext.set(Long.valueOf(jwt.getSubject()), role);
            return true;
        } catch (JWTVerificationException | IllegalArgumentException e) {
            writeError(response, ErrorCode.UNAUTHORIZED, "登录已过期，请重新登录");
            return false;
        }
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        AdminContext.clear();
    }

    private void writeError(HttpServletResponse response, int code, String message) throws IOException {
        response.setStatus(code / 100);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write(objectMapper.writeValueAsString(Result.fail(code, message)));
    }
}