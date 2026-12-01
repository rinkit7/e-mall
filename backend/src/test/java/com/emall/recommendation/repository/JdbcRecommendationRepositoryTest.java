package com.emall.recommendation.repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.time.LocalDateTime;
import java.util.Set;
import java.util.TimeZone;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * 推荐仓库 JDBC 映射与空分类短路测试。
 */
class JdbcRecommendationRepositoryTest {

    @Test
    void readsLocalDateTimeDirectlyAndHandlesNullableFields() throws Exception {
        TimeZone original = TimeZone.getDefault();
        try {
            TimeZone.setDefault(TimeZone.getTimeZone("UTC"));

            ResultSet rs = mock(ResultSet.class);
            LocalDateTime createdAt = LocalDateTime.of(2026, 11, 20, 10, 30, 0);
            when(rs.getLong("id")).thenReturn(1L);
            when(rs.getString("name")).thenReturn("中性笔");
            when(rs.getLong("category_id")).thenReturn(11L);
            when(rs.getString("cover_url")).thenReturn(null);
            when(rs.getInt("price_cent")).thenReturn(1299);
            when(rs.getObject("original_price_cent", Integer.class)).thenReturn(null);
            when(rs.getInt("stock_quantity")).thenReturn(100);
            when(rs.getInt("sales_count")).thenReturn(128);
            when(rs.getString("status")).thenReturn("ON_SALE");
            when(rs.getObject("created_at", LocalDateTime.class)).thenReturn(createdAt);
            when(rs.getLong("review_count")).thenReturn(0L);
            when(rs.getBigDecimal("avg_rating")).thenReturn(null);

            RecommendationRepository.CandidateProduct row =
                    JdbcRecommendationRepository.CANDIDATE_MAPPER.mapRow(rs, 0);

            assertEquals(createdAt, row.createdAt());
            assertNull(row.originalPriceCent());
            assertNull(row.avgRating());

            when(rs.getBigDecimal("avg_rating")).thenReturn(new BigDecimal("4.5"));
            RecommendationRepository.CandidateProduct rated =
                    JdbcRecommendationRepository.CANDIDATE_MAPPER.mapRow(rs, 1);
            assertEquals(4.5, rated.avgRating());
        } finally {
            TimeZone.setDefault(original);
        }
    }

    @Test
    void shortCircuitsWhenEnabledCategoryIdsEmpty() {
        NamedParameterJdbcTemplate jdbc = mock(NamedParameterJdbcTemplate.class);
        JdbcRecommendationRepository repository = new JdbcRecommendationRepository(jdbc);

        assertTrue(repository.findCandidateProducts(Set.of()).isEmpty());
        verifyNoInteractions(jdbc);
    }
}
