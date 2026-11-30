package com.emall.message.repository;

import java.sql.ResultSet;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.TimeZone;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.support.KeyHolder;

import com.emall.message.repository.MessageRepository.MessageRow;
import com.emall.message.repository.MessageRepository.NewMessage;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 验证 {@link JdbcMessageRepository} 使用 JDBC 4.2 {@link LocalDateTime} 直传直读，
 * 不经由 {@code java.sql.Timestamp} 受 JVM 默认时区（如 UTC）换算影响。
 */
class JdbcMessageRepositoryTest {

    @Test
    void rowMapperUsesJdbc42LocalDateTimeWithoutJvmTimezoneConversion() throws Exception {
        TimeZone original = TimeZone.getDefault();
        try {
            TimeZone.setDefault(TimeZone.getTimeZone("UTC"));

            ResultSet rs = mock(ResultSet.class);
            LocalDateTime createdAt = LocalDateTime.of(2026, 11, 20, 10, 0, 0);
            when(rs.getLong("id")).thenReturn(1L);
            when(rs.getLong("recipient_user_id")).thenReturn(1L);
            when(rs.getObject("order_id", Long.class)).thenReturn(null);
            when(rs.getString("title")).thenReturn("订单已创建");
            when(rs.getString("content")).thenReturn("正文");
            when(rs.getObject("created_at", LocalDateTime.class)).thenReturn(createdAt);
            when(rs.getObject("read_at", LocalDateTime.class)).thenReturn(null);

            MessageRow row = JdbcMessageRepository.ROW_MAPPER.mapRow(rs, 0);

            assertEquals(createdAt, row.createdAt());
            assertNull(row.readAt());
            assertNull(row.orderId());
            verify(rs, never()).getTimestamp(anyString());
        } finally {
            TimeZone.setDefault(original);
        }
    }

    @Test
    void writeOperationsBindLocalDateTimeDirectlyUnderUtcJvm() {
        TimeZone original = TimeZone.getDefault();
        try {
            TimeZone.setDefault(TimeZone.getTimeZone("UTC"));

            NamedParameterJdbcTemplate jdbc = mock(NamedParameterJdbcTemplate.class);
            when(jdbc.update(anyString(), any(SqlParameterSource.class))).thenReturn(1);
            when(jdbc.update(anyString(), any(SqlParameterSource.class), any(KeyHolder.class), any(String[].class)))
                    .thenAnswer(invocation -> {
                        KeyHolder holder = invocation.getArgument(2);
                        holder.getKeyList().add(Map.of("id", 99L));
                        return 1;
                    });

            JdbcMessageRepository repo = new JdbcMessageRepository(jdbc);
            LocalDateTime now = LocalDateTime.of(2026, 11, 30, 21, 30, 0);

            assertTrue(repo.markReadIfUnread(1L, 1L, now));
            ArgumentCaptor<SqlParameterSource> markCaptor = ArgumentCaptor.forClass(SqlParameterSource.class);
            verify(jdbc).update(anyString(), markCaptor.capture());
            Object boundReadAt = markCaptor.getValue().getValue("readAt");
            assertInstanceOf(LocalDateTime.class, boundReadAt);
            assertEquals(now, boundReadAt);

            long id = repo.insert(new NewMessage(1L, 1L, "订单已支付", "内容", now));
            assertEquals(99L, id);
            ArgumentCaptor<SqlParameterSource> insertCaptor = ArgumentCaptor.forClass(SqlParameterSource.class);
            verify(jdbc).update(anyString(), insertCaptor.capture(), any(KeyHolder.class), any(String[].class));
            Object boundCreatedAt = insertCaptor.getValue().getValue("createdAt");
            assertInstanceOf(LocalDateTime.class, boundCreatedAt);
            assertEquals(now, boundCreatedAt);
        } finally {
            TimeZone.setDefault(original);
        }
    }
}
