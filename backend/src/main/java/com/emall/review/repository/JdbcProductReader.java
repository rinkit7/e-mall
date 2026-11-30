package com.emall.review.repository;

import java.util.List;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.emall.review.service.port.ProductReader;

/** 直读 product 表的商品存在性实现，不区分上下架状态（见 {@link ProductReader} 说明）。 */
@Repository
@Profile("mysql")
public class JdbcProductReader implements ProductReader {

    private final JdbcTemplate jdbcTemplate;

    public JdbcProductReader(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public boolean productExists(long productId) {
        List<Long> ids = jdbcTemplate.query("SELECT id FROM product WHERE id = ?",
                (rs, rowNum) -> rs.getLong("id"), productId);
        return !ids.isEmpty();
    }
}
