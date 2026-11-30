package com.campus.shop.service;

import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class SmsCodeService {

    private static final int EXPIRE_SECONDS = 300;
    private static final int RESEND_SECONDS = 60;

    private final boolean mock;
    private final Map<String, CodeEntry> codes = new ConcurrentHashMap<>();
    private final Map<String, Long> lastSentAt = new ConcurrentHashMap<>();

    public SmsCodeService(@Value("${app.sms.mock:true}") boolean mock) {
        this.mock = mock;
    }

    public int send(String phone, String scene) {
        if (!"REGISTER".equals(scene) && !"RESET_PASSWORD".equals(scene)) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "不支持的验证码场景");
        }
        long now = System.currentTimeMillis();
        Long last = lastSentAt.get(phone);
        if (last != null && now - last < RESEND_SECONDS * 1000L) {
            throw new BizException(ErrorCode.TOO_MANY_REQUESTS, "发送过于频繁，请稍后再试");
        }
        String code = mock ? "123456" : String.format("%06d", ThreadLocalRandom.current().nextInt(1_000_000));
        codes.put(phone, new CodeEntry(code, now + EXPIRE_SECONDS * 1000L));
        lastSentAt.put(phone, now);
        return EXPIRE_SECONDS;
    }

    public void verify(String phone, String code) {
        if (mock && "123456".equals(code)) {
            return;
        }
        CodeEntry entry = codes.get(phone);
        if (entry == null || entry.expireAt() < System.currentTimeMillis() || !entry.code().equals(code)) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "验证码错误或已过期");
        }
        codes.remove(phone);
    }

    private record CodeEntry(String code, long expireAt) {
    }
}