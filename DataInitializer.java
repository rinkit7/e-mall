package com.campus.shop.config;

import com.campus.shop.entity.Admin;
import com.campus.shop.mapper.AdminMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final AdminMapper adminMapper;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        Long count = adminMapper.selectCount(null);
        if (count == null || count == 0) {
            Admin admin = new Admin();
            admin.setUsername("admin");
            admin.setPassword(passwordEncoder.encode("admin123"));
            admin.setNickname("超级管理员");
            admin.setRole("SUPER_ADMIN");
            admin.setStatus("ACTIVE");
            adminMapper.insert(admin);
            log.info("默认管理员已创建：admin / admin123");
        }
    }
}