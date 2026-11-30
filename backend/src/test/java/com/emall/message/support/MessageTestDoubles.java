package com.emall.message.support;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

import com.emall.common.CurrentUserProvider;
import com.emall.message.repository.MessageRepository;
import com.emall.message.service.ReadState;

/**
 * 站内消息单元与控制器测试替身，语义对齐 {@code user_message} 表。
 */
public final class MessageTestDoubles {

    private MessageTestDoubles() {
    }

    public static final class FakeCurrentUserProvider implements CurrentUserProvider {

        private Long userId;

        public void login(long userId) {
            this.userId = userId;
        }

        public void logout() {
            this.userId = null;
        }

        @Override
        public Optional<Long> currentUserId() {
            return Optional.ofNullable(userId);
        }
    }

    public static final class InMemoryMessageRepository implements MessageRepository {

        private final Map<Long, MessageRow> store = new LinkedHashMap<>();
        private final AtomicLong idGenerator = new AtomicLong(100L);

        public void put(MessageRow row) {
            store.put(row.id(), row);
        }

        @Override
        public long countByRecipient(long recipientUserId, ReadState readState) {
            return store.values().stream()
                    .filter(row -> matches(row, recipientUserId, readState))
                    .count();
        }

        @Override
        public List<MessageRow> findByRecipient(long recipientUserId, ReadState readState, long offset, int limit) {
            return store.values().stream()
                    .filter(row -> matches(row, recipientUserId, readState))
                    .sorted(Comparator.comparing(MessageRow::createdAt).reversed()
                            .thenComparing(Comparator.comparingLong(MessageRow::id).reversed()))
                    .skip(offset)
                    .limit(limit)
                    .toList();
        }

        @Override
        public boolean markReadIfUnread(long messageId, long recipientUserId, LocalDateTime readAt) {
            MessageRow existing = store.get(messageId);
            if (existing == null || existing.recipientUserId() != recipientUserId || existing.readAt() != null) {
                return false;
            }
            store.put(messageId, new MessageRow(
                    existing.id(),
                    existing.recipientUserId(),
                    existing.orderId(),
                    existing.title(),
                    existing.content(),
                    existing.createdAt(),
                    readAt));
            return true;
        }

        @Override
        public Optional<MessageRow> findByIdAndRecipient(long messageId, long recipientUserId) {
            MessageRow row = store.get(messageId);
            if (row == null || row.recipientUserId() != recipientUserId) {
                return Optional.empty();
            }
            return Optional.of(row);
        }

        @Override
        public boolean existsByOrderAndTitle(long recipientUserId, long orderId, String title) {
            return store.values().stream().anyMatch(row ->
                    row.recipientUserId() == recipientUserId
                            && Objects.equals(row.orderId(), orderId)
                            && Objects.equals(row.title(), title));
        }

        @Override
        public long insert(NewMessage message) {
            long id = idGenerator.incrementAndGet();
            store.put(id, new MessageRow(
                    id,
                    message.recipientUserId(),
                    message.orderId(),
                    message.title(),
                    message.content(),
                    message.createdAt(),
                    null));
            return id;
        }

        private static boolean matches(MessageRow row, long recipientUserId, ReadState state) {
            if (row.recipientUserId() != recipientUserId) {
                return false;
            }
            return switch (state) {
                case ALL -> true;
                case UNREAD -> row.readAt() == null;
                case READ -> row.readAt() != null;
            };
        }
    }
}
