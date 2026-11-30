package com.emall.message.service;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import com.emall.common.ApiException;
import com.emall.common.CurrentUserProvider;
import com.emall.message.repository.MessageRepository;
import com.emall.message.repository.MessageRepository.MessageRow;
import com.emall.message.web.MarkMessageReadResponse;
import com.emall.message.web.MessagePageResponse;
import com.emall.message.web.MessagePageResponse.MessageItemResponse;

/**
 * 站内消息服务（契约 docs/api/review-message-api.md 4.3 / 4.4）：
 * <ul>
 *   <li>接收人隔离：仅查询与标记当前登录用户（{@code recipient_user_id}）的消息。</li>
 *   <li>他人消息与不存在消息统一返回 {@code 404 / 40401}，不暴露资源存在性。</li>
 *   <li>幂等标记已读：重复调用不刷新 {@code read_at}，直接返回首次标记时间。</li>
 * </ul>
 */
@Service
@Profile("mysql")
public class MessageService {

    public static final int DEFAULT_PAGE = 1;
    public static final int DEFAULT_PAGE_SIZE = 10;
    public static final int MAX_PAGE_SIZE = 50;

    private static final String MESSAGE_NOT_FOUND_MESSAGE = "消息不存在或不属于当前用户";
    private static final ZoneOffset MESSAGE_OFFSET = ZoneOffset.ofHours(8);

    private final Optional<CurrentUserProvider> currentUserProvider;
    private final MessageRepository messageRepository;

    public MessageService(Optional<CurrentUserProvider> currentUserProvider, MessageRepository messageRepository) {
        this.currentUserProvider = currentUserProvider;
        this.messageRepository = messageRepository;
    }

    public MessagePageResponse listMessages(String rawReadState, Integer page, Integer pageSize) {
        long userId = requireCurrentUserId();

        int currentPage = page == null ? DEFAULT_PAGE : page;
        int currentPageSize = pageSize == null ? DEFAULT_PAGE_SIZE : pageSize;
        if (currentPage < 1 || currentPageSize < 1 || currentPageSize > MAX_PAGE_SIZE) {
            throw ApiException.badRequest("分页参数不合法");
        }
        ReadState state = ReadState.parse(rawReadState);

        long total = messageRepository.countByRecipient(userId, state);
        long offset = (long) (currentPage - 1) * currentPageSize;
        List<MessageItemResponse> items = messageRepository
                .findByRecipient(userId, state, offset, currentPageSize)
                .stream()
                .map(row -> new MessageItemResponse(
                        row.id(),
                        row.title(),
                        row.content(),
                        row.orderId(),
                        row.readAt() != null,
                        row.readAt() == null ? null : row.readAt().atOffset(MESSAGE_OFFSET),
                        row.createdAt().atOffset(MESSAGE_OFFSET)))
                .toList();

        return new MessagePageResponse(currentPage, currentPageSize, total, items);
    }

    public MarkMessageReadResponse markMessageRead(long messageId) {
        long userId = requireCurrentUserId();
        if (messageId <= 0) {
            throw ApiException.notFound(MESSAGE_NOT_FOUND_MESSAGE);
        }

        // 写库前截断到秒：与 MySQL DATETIME 秒级精度一致，确保首次响应与重复调用返回完全相同的 read_at。
        LocalDateTime now = LocalDateTime.now(MESSAGE_OFFSET).withNano(0);
        if (messageRepository.markReadIfUnread(messageId, userId, now)) {
            return new MarkMessageReadResponse(messageId, true, now.atOffset(MESSAGE_OFFSET));
        }

        MessageRow existing = messageRepository.findByIdAndRecipient(messageId, userId)
                .orElseThrow(() -> ApiException.notFound(MESSAGE_NOT_FOUND_MESSAGE));
        LocalDateTime firstReadAt = existing.readAt() != null ? existing.readAt() : now;
        return new MarkMessageReadResponse(messageId, true, firstReadAt.atOffset(MESSAGE_OFFSET));
    }

    private long requireCurrentUserId() {
        return currentUserProvider
                .map(CurrentUserProvider::requireUserId)
                .orElseThrow(ApiException::unauthorized);
    }
}
