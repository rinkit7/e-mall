package com.emall.message.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.OptionalLong;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

import com.emall.message.repository.MessageRepository.MessageRow;
import com.emall.message.service.ReadState;

@Repository
@Profile("mysql")
public class AdminMessageRepository {

    private static final String FROM_MESSAGES = """
             FROM user_message m
             JOIN user_account u ON u.id = m.recipient_user_id
             WHERE 1 = 1
            """;
    private static final String SEARCH = """
             AND (LOCATE(:keyword, m.title) > 0
                  OR LOCATE(:keyword, u.display_name) > 0
                  OR LOCATE(:keyword, u.login_name) > 0
                  OR CAST(u.id AS CHAR) = :keyword)
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public AdminMessageRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public long count(String keyword, ReadState state) {
        return Objects.requireNonNull(jdbc.queryForObject(
                "SELECT COUNT(*)" + filteredMessages(keyword, state), searchParameters(keyword), Long.class));
    }

    public List<AdminMessageRow> find(String keyword, ReadState state, long offset, int limit) {
        String sql = "SELECT m.id, m.recipient_user_id, m.order_id, m.title, m.content, m.created_at, m.read_at,"
                + " u.display_name" + filteredMessages(keyword, state)
                + " ORDER BY m.created_at DESC, m.id DESC LIMIT :limit OFFSET :offset";
        var parameters = searchParameters(keyword).addValue("offset", offset).addValue("limit", limit);
        return jdbc.query(sql, parameters, (rs, rowNum) -> new AdminMessageRow(
                JdbcMessageRepository.ROW_MAPPER.mapRow(rs, rowNum), rs.getString("display_name")));
    }

    public OptionalLong insertForActiveUser(long recipientUserId, String title, String content, LocalDateTime createdAt) {
        var parameters = new MapSqlParameterSource()
                .addValue("recipientUserId", recipientUserId)
                .addValue("title", title)
                .addValue("content", content)
                .addValue("createdAt", createdAt);
        var keys = new GeneratedKeyHolder();
        // Check recipient eligibility in the insert so a separate lookup cannot go stale.
        int inserted = jdbc.update("""
                INSERT INTO user_message (recipient_user_id, title, content, created_at)
                SELECT id, :title, :content, :createdAt
                FROM user_account
                WHERE id = :recipientUserId AND role = 'USER' AND status = 'ACTIVE'
                """, parameters, keys, new String[]{"id"});
        return inserted == 0 ? OptionalLong.empty() : OptionalLong.of(
                Objects.requireNonNull(keys.getKey(), "插入站内消息未返回主键").longValue());
    }

    private static String filteredMessages(String keyword, ReadState state) {
        return FROM_MESSAGES + JdbcMessageRepository.filterClause(state) + (keyword.isEmpty() ? "" : SEARCH);
    }

    private static MapSqlParameterSource searchParameters(String keyword) {
        return new MapSqlParameterSource("keyword", keyword);
    }

    public record AdminMessageRow(MessageRow message, String recipient) {
    }
}
