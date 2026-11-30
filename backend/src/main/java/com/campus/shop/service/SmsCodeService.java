package com.campus.shop.service;

import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Service;

@Service
public class SmsCodeService {

    private static final int EXPIRE_SECONDS = 300;
    private static final int RESEND_SECONDS = 60;
    private static final String DEV_CODE = "123456";

    private final boolean mock;
    private final ConcurrentHashMap<String, CodeEntry> codes = new ConcurrentHashMap<>();

    public SmsCodeService(@Value("${app.sms.mock:false}") boolean mock, Environment environment) {
        this.mock = mock && environment.acceptsProfiles(Profiles.of("dev", "test"));
    }

    public int send(String phone, String scene) {
        if (!"REGISTER".equals(scene)) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "暂仅支持注册验证码");
        }
        if (!mock) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "当前环境尚未配置短信发送");
        }
        long now = Instant.now().getEpochSecond();
        codes.entrySet().removeIf(entry -> entry.getValue().sentAt() + EXPIRE_SECONDS <= now);
        codes.compute(phone, (key, previous) -> {
            if (previous != null && previous.sentAt() + RESEND_SECONDS > now) {
                throw new BizException(ErrorCode.TOO_MANY_REQUESTS, "发送过于频繁，请稍后再试");
            }
            return new CodeEntry(now, false);
        });
        return EXPIRE_SECONDS;
    }

    public void verify(String phone, String code) {
        long now = Instant.now().getEpochSecond();
        codes.compute(phone, (key, entry) -> {
            if (!mock || entry == null || entry.used() || entry.sentAt() + EXPIRE_SECONDS <= now
                    || !DEV_CODE.equals(code)) {
                throw new BizException(ErrorCode.BUSINESS_ERROR, "验证码错误或已过期");
            }
            return new CodeEntry(entry.sentAt(), true);
        });
    }

    private record CodeEntry(long sentAt, boolean used) {
    }
}
