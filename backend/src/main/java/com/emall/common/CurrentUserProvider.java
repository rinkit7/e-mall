package com.emall.common;

import java.util.Optional;

/**
 * 当前登录用户提供者（契约 docs/api/review-message-api.md 2.2【联调项 1】），评价与消息模块共用。
 *
 * <p>服务端只信任本接口返回的用户 ID，请求参数不接受 userId，避免伪造身份。
 *
 * <p><b>正式接口接入点：</b>朱的认证模块就绪后，由其提供从登录凭证（草案为 Authorization 请求头）
 * 解析当前用户的实现并替换 {@link MockCurrentUserProvider} Bean。本接口签名不变，
 * 消息、评价接口无需改动；替身仅在认证就绪前用于本地自测，不应部署到共享环境。
 */
public interface CurrentUserProvider {

    /** 返回当前登录用户 ID；未登录或凭证无效时为空。 */
    Optional<Long> currentUserId();

    /** 返回当前登录用户 ID，未登录时按契约返回 401 / 40101。 */
    default long requireUserId() {
        return currentUserId().orElseThrow(ApiException::unauthorized);
    }
}
