package com.campus.shop.service;

import com.campus.shop.common.BizException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.assertThat;

class SmsCodeServiceTest {

    @Test
    void developmentCodeRequiresSendingAndCanOnlyBeConsumedOnce() {
        SmsCodeService service = new SmsCodeService(true, new MockEnvironment().withProperty("spring.profiles.active", "dev"));
        String phone = "18800000001";
        assertThatThrownBy(() -> service.verify(phone, "123456")).isInstanceOf(BizException.class);
        assertThat(service.send(phone, "REGISTER")).isEqualTo(300);
        assertThatThrownBy(() -> service.verify("18800000002", "123456")).isInstanceOf(BizException.class);
        service.verify(phone, "123456");
        assertThatThrownBy(() -> service.verify(phone, "123456")).isInstanceOf(BizException.class);
        assertThatThrownBy(() -> service.send(phone, "REGISTER"))
                .isInstanceOfSatisfying(BizException.class, error -> assertThat(error.getCode()).isEqualTo(42901));
    }

    @Test
    void nonDevelopmentProfileRejectsMockEvenWhenFlagIsSet() {
        SmsCodeService service = new SmsCodeService(true, new MockEnvironment().withProperty("spring.profiles.active", "mysql"));
        assertThatThrownBy(() -> service.send("18800000001", "REGISTER"))
                .isInstanceOfSatisfying(BizException.class, error -> assertThat(error.getCode()).isEqualTo(40003));
    }
}
