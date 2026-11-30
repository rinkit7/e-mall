package com.emall.common;

import java.util.Optional;

/**
 * 当前登录用户提供者（契约 docs/api/review-message-api.md 2.2【联调项 1】），评价与消息模块共用。
 *
 * <p>服务端只信任本接口返回的用户 ID，请求参数不接受 userId，避免伪造身份。
 *
 * <p>基础平台通过此接口提供已通过 JWT 校验的账号。认证替身用于开发和测试。
 */
public interface CurrentUserProvider {

    /** 返回当前登录用户 ID；未登录或凭证无效时为空。 */
    Optional<Long> currentUserId();

    /** 返回当前登录用户 ID，未登录时按契约返回 401 / 40101。 */
    default long requireUserId() {
        return currentUserId().orElseThrow(ApiException::unauthorized);
    }
}
