package com.campus.shop.config;

import com.campus.shop.security.AdminAuthInterceptor;
import com.campus.shop.security.AuthInterceptor;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    private final AuthInterceptor users;
    private final AdminAuthInterceptor admins;
    private final boolean mockEnabled;

    public WebMvcConfig(AuthInterceptor users, AdminAuthInterceptor admins, Environment environment,
                       @Value("${emall.auth.mock.enabled:false}") boolean mockEnabled) {
        if (mockEnabled && !environment.acceptsProfiles(Profiles.of("dev", "test"))) {
            throw new IllegalStateException("认证替身限 dev 或 test 环境");
        }
        this.users = users;
        this.admins = admins;
        this.mockEnabled = mockEnabled;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        InterceptorRegistration registration = registry.addInterceptor(users)
                .addPathPatterns("/api/v1/**")
                .excludePathPatterns(
                        "/api/v1/auth/sms-code",
                        "/api/v1/auth/register",
                        "/api/v1/auth/login",
                        "/api/v1/admin/**",
                        "/api/v1/categories",
                        "/api/v1/products",
                        "/api/v1/products/{id}",
                        "/api/v1/products/{id}/reviews",
                        "/api/v1/recommendations",
                        "/api/v1/assistant/chat");
        if (mockEnabled) {
            registration.excludePathPatterns(
                    "/api/v1/order-items/{id}/review",
                    "/api/v1/messages",
                    "/api/v1/messages/{id}/read");
        } else {
            registry.addInterceptor(optionalAuthInterceptor(users))
                    .addPathPatterns("/api/v1/recommendations", "/api/v1/assistant/chat");
        }
        registry.addInterceptor(admins)
                .addPathPatterns("/api/v1/admin/**")
                .excludePathPatterns("/api/v1/admin/auth/login");
    }

    public static HandlerInterceptor optionalAuthInterceptor(AuthInterceptor users) {
        return new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                String authorization = request.getHeader("Authorization");
                if (authorization == null || authorization.isBlank()) {
                    return true;
                }
                return users.preHandle(request, response, handler);
            }

            @Override
            public void afterCompletion(HttpServletRequest request, HttpServletResponse response,
                                        Object handler, Exception ex) {
                users.afterCompletion(request, response, handler, ex);
            }
        };
    }
}
