package com.emall.message.service;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.campus.shop.common.PageResult;
import com.emall.common.ApiException;
import com.emall.message.repository.AdminMessageRepository;
import com.emall.message.repository.AdminMessageRepository.AdminMessageRow;
import com.emall.message.web.AdminMessageResponse;
import com.emall.message.web.AdminMessageResponse.Sent;

@Service
@Profile("mysql")
public class AdminMessageService {

    private static final int TITLE_LIMIT = 128;
    private static final int CONTENT_LIMIT = 500;
    private static final ZoneOffset MESSAGE_OFFSET = ZoneOffset.ofHours(8);

    private final AdminMessageRepository repository;

    public AdminMessageService(AdminMessageRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public PageResult<AdminMessageResponse> list(String rawKeyword, String rawReadState, Integer page, Integer pageSize) {
        int currentPage = page == null ? MessageService.DEFAULT_PAGE : page;
        int size = pageSize == null ? MessageService.DEFAULT_PAGE_SIZE : pageSize;
        if (currentPage < 1 || size < 1 || size > MessageService.MAX_PAGE_SIZE) {
            throw ApiException.badRequest("分页参数不合法");
        }

        String keyword = rawKeyword == null ? "" : rawKeyword.strip();
        if (keyword.codePointCount(0, keyword.length()) > TITLE_LIMIT) {
            throw ApiException.badRequest("关键词不能超过 128 字符");
        }
        ReadState state = ReadState.parse(rawReadState);
        long total = repository.count(keyword, state);
        long offset = (long) (currentPage - 1) * size;
        if (offset >= total) {
            return PageResult.of(List.of(), total, currentPage, size);
        }

        var messages = repository.find(keyword, state, offset, size).stream()
                .map(AdminMessageService::toResponse)
                .toList();
        return PageResult.of(messages, total, currentPage, size);
    }

    @Transactional
    public Sent send(long recipientUserId, String rawTitle, String rawContent) {
        if (recipientUserId < 1) {
            throw ApiException.badRequest("recipient_user_id 必须为正整数");
        }
        String title = requiredText(rawTitle, TITLE_LIMIT, "标题");
        String content = requiredText(rawContent, CONTENT_LIMIT, "正文");
        LocalDateTime createdAt = LocalDateTime.now(MESSAGE_OFFSET).withNano(0);
        long id = repository.insertForActiveUser(recipientUserId, title, content, createdAt)
                .orElseThrow(() -> ApiException.notFound("接收用户不存在或当前不可接收"));
        return new Sent(id, recipientUserId, createdAt.atOffset(MESSAGE_OFFSET));
    }

    private static String requiredText(String value, int limit, String label) {
        String text = value.strip();
        if (text.isEmpty() || text.codePointCount(0, text.length()) > limit) {
            throw ApiException.badRequest(label + "须为 1 至 " + limit + " 字符的非空白文本");
        }
        return text;
    }

    private static AdminMessageResponse toResponse(AdminMessageRow row) {
        var message = row.message();
        var readAt = message.readAt();
        return new AdminMessageResponse(
                message.id(), message.recipientUserId(), row.recipient(), message.title(), message.content(),
                message.orderId(), readAt != null, readAt == null ? null : readAt.atOffset(MESSAGE_OFFSET),
                message.createdAt().atOffset(MESSAGE_OFFSET));
    }
}
