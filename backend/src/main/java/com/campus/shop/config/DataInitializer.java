package com.campus.shop.config;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.campus.shop.entity.Admin;
import com.campus.shop.mapper.AdminMapper;

import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class DataInitializer implements CommandLineRunner {

    private final AdminMapper admins;
    private final PasswordEncoder passwordEncoder;
    private final String username;
    private final String password;

    public DataInitializer(AdminMapper admins, PasswordEncoder passwordEncoder,
                           @Value("${app.admin.username}") String username,
                           @Value("${app.admin.password}") String password) {
        this.admins = admins;
        this.passwordEncoder = passwordEncoder;
        this.username = username;
        this.password = password;
    }

    @Override
    public void run(String... args) {
        if (password.isBlank() || admins.selectCount(new LambdaQueryWrapper<Admin>().eq(Admin::getRole, "ADMIN")) > 0) {
            return;
        }
        if (password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72
                || username.isBlank() || username.length() > 64) {
            throw new IllegalStateException("请为初始管理员配置有效用户名和 12 字符以上的密码");
        }
        Admin admin = new Admin();
        admin.setUsername(username.trim());
        admin.setPassword(passwordEncoder.encode(password));
        admin.setNickname("管理员");
        admin.setRole("ADMIN");
        admin.setStatus("ACTIVE");
        admins.insert(admin);
    }
}
