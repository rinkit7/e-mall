package com.emall.common;

import java.util.Optional;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * 认证测试替身（契约 2.2）：读取请求头 {@code X-Mock-User-Id: <用户id>} 模拟登录用户，
 * 评价与消息模块共用本 Bean。
 *
 * <p>仅当显式开启 {@code emall.auth.mock.enabled=true}（环境变量 EMALL_AUTH_MOCK_ENABLED）时装配；
 * 常规 mysql 配置默认关闭，受保护接口按未登录返回 401，只接受服务端认证提供的当前用户。
 * 本地或测试环境自测时显式开启该属性。正式认证接入后删除本类（契约联调项 1）。
 */
@Component
@ConditionalOnProperty(name = "emall.auth.mock.enabled", havingValue = "true")
public class MockCurrentUserProvider implements CurrentUserProvider {

    public static final String MOCK_USER_HEADER = "X-Mock-User-Id";

    @Override
    public Optional<Long> currentUserId() {
        if (!(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes)) {
            return Optional.empty();
        }
        String raw = attributes.getRequest().getHeader(MOCK_USER_HEADER);
        if (raw == null || raw.isBlank()) {
            return Optional.empty();
        }
        try {
            long userId = Long.parseLong(raw.trim());
            return userId > 0 ? Optional.of(userId) : Optional.empty();
        } catch (NumberFormatException exception) {
            return Optional.empty();
        }
    }
}
