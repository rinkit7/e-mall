package com.emall.message.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import com.emall.message.service.ReadState;

/**
 * 基于 JDBC 的 {@code user_message} 表实现（契约 4.3 / 4.4）。
 * <p>读写 {@code DATETIME} 列统一走 JDBC 4.2 {@link LocalDateTime} 直传直读，
 * 避免经由 {@code java.sql.Timestamp} 按 JVM 默认时区二次换算导致跨时区偏移。
 */
@Repository
@Profile("mysql")
public class JdbcMessageRepository implements MessageRepository {

    static final RowMapper<MessageRow> ROW_MAPPER = (rs, rowNum) -> {
        LocalDateTime readAt = rs.getObject("read_at", LocalDateTime.class);
        LocalDateTime createdAt = Objects.requireNonNull(
                rs.getObject("created_at", LocalDateTime.class), "created_at 不能为空");
        Long orderId = rs.getObject("order_id", Long.class);
        return new MessageRow(
                rs.getLong("id"),
                rs.getLong("recipient_user_id"),
                orderId,
                rs.getString("title"),
                rs.getString("content"),
                createdAt,
                readAt);
    };

    private final NamedParameterJdbcTemplate jdbc;

    public JdbcMessageRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public long countByRecipient(long recipientUserId, ReadState readState) {
        String sql = "SELECT COUNT(*) FROM user_message WHERE recipient_user_id = :userId" + filterClause(readState);
        Long total = jdbc.queryForObject(sql, Map.of("userId", recipientUserId), Long.class);
        return total == null ? 0L : total;
    }

    @Override
    public List<MessageRow> findByRecipient(long recipientUserId, ReadState readState, long offset, int limit) {
        String sql = "SELECT id, recipient_user_id, order_id, title, content, created_at, read_at"
                + " FROM user_message"
                + " WHERE recipient_user_id = :userId" + filterClause(readState)
                + " ORDER BY created_at DESC, id DESC"
                + " LIMIT :limit OFFSET :offset";
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("userId", recipientUserId)
                .addValue("limit", limit)
                .addValue("offset", offset);
        return jdbc.query(sql, params, ROW_MAPPER);
    }

    @Override
    public boolean markReadIfUnread(long messageId, long recipientUserId, LocalDateTime readAt) {
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("messageId", messageId)
                .addValue("userId", recipientUserId)
                .addValue("readAt", readAt);
        int updated = jdbc.update(
                "UPDATE user_message SET read_at = :readAt"
                        + " WHERE id = :messageId AND recipient_user_id = :userId AND read_at IS NULL",
                params);
        return updated > 0;
    }

    @Override
    public Optional<MessageRow> findByIdAndRecipient(long messageId, long recipientUserId) {
        List<MessageRow> rows = jdbc.query(
                "SELECT id, recipient_user_id, order_id, title, content, created_at, read_at"
                        + " FROM user_message"
                        + " WHERE id = :messageId AND recipient_user_id = :userId",
                Map.of("messageId", messageId, "userId", recipientUserId),
                ROW_MAPPER);
        return rows.stream().findFirst();
    }

    @Override
    public boolean existsByOrderAndTitle(long recipientUserId, long orderId, String title) {
        Long count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM user_message"
                        + " WHERE recipient_user_id = :userId AND order_id = :orderId AND title = :title",
                Map.of("userId", recipientUserId, "orderId", orderId, "title", title),
                Long.class);
        return count != null && count > 0;
    }

    @Override
    public long insert(NewMessage message) {
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("recipientUserId", message.recipientUserId())
                .addValue("orderId", message.orderId())
                .addValue("title", message.title())
                .addValue("content", message.content())
                .addValue("createdAt", message.createdAt());
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbc.update(
                "INSERT INTO user_message (recipient_user_id, order_id, title, content, created_at)"
                        + " VALUES (:recipientUserId, :orderId, :title, :content, :createdAt)",
                params,
                keyHolder,
                new String[]{"id"});
        return Objects.requireNonNull(keyHolder.getKey(), "插入站内消息未返回主键").longValue();
    }

    private static String filterClause(ReadState state) {
        return switch (state) {
            case ALL -> "";
            case UNREAD -> " AND read_at IS NULL";
            case READ -> " AND read_at IS NOT NULL";
        };
    }
}
