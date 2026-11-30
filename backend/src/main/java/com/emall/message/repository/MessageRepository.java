package com.emall.message.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import com.emall.message.service.ReadState;

/**
 * 站内消息存储端口（对应 {@code user_message} 表）。
 * 所有读取与标记操作均携带接收用户 ID，保证消息接收人隔离。
 */
public interface MessageRepository {

    long countByRecipient(long recipientUserId, ReadState readState);

    List<MessageRow> findByRecipient(long recipientUserId, ReadState readState, long offset, int limit);

    /**
     * 仅当消息属于该接收人且尚未标记已读（{@code read_at IS NULL}）时写入 {@code readAt}。
     *
     * @return 本次调用是否实际更新了记录
     */
    boolean markReadIfUnread(long messageId, long recipientUserId, LocalDateTime readAt);

    Optional<MessageRow> findByIdAndRecipient(long messageId, long recipientUserId);

    boolean existsByOrderAndTitle(long recipientUserId, long orderId, String title);

    long insert(NewMessage message);

    record MessageRow(
            long id,
            long recipientUserId,
            Long orderId,
            String title,
            String content,
            LocalDateTime createdAt,
            LocalDateTime readAt) {
    }

    record NewMessage(
            long recipientUserId,
            Long orderId,
            String title,
            String content,
            LocalDateTime createdAt) {
    }
}
