package com.emall.review.service.port;

import java.util.Optional;

/** 用户读取端口，用于展示评价作者的显示名。 */
public interface UserReader {

    Optional<String> findDisplayName(long userId);
}
