package com.emall.review.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.emall.review.service.port.UserReader;

/** 直读 user_account 表的用户显示名实现。 */
@Repository
@Profile("mysql")
public class JdbcUserReader implements UserReader {

    private final JdbcTemplate jdbcTemplate;

    public JdbcUserReader(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public Optional<String> findDisplayName(long userId) {
        List<String> names = jdbcTemplate.query("SELECT display_name FROM user_account WHERE id = ?",
                (rs, rowNum) -> rs.getString("display_name"), userId);
        return names.stream().findFirst();
    }
}
