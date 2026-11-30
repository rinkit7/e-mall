package com.campus.shop.security;

import com.emall.common.CurrentUserProvider;
import java.util.Optional;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "emall.auth.mock.enabled", havingValue = "false", matchIfMissing = true)
class PlatformCurrentUserProvider implements CurrentUserProvider {

    @Override
    public Optional<Long> currentUserId() {
        return UserContext.currentUserId();
    }
}
