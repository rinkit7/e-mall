package com.emall.message.web;

import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.emall.common.ApiResponse;
import com.emall.message.service.MessageService;

/**
 * 站内消息接口（契约 docs/api/review-message-api.md 4.3 查询消息列表、4.4 标记消息已读）。
 * 登录态统一通过 {@code CurrentUserProvider} 获取（生产环境由 Bearer JWT 提供，
 * dev/test 环境可由 {@code emall.auth.mock.enabled=true} 切换为 {@code X-Mock-User-Id}）。
 */
@RestController
@RequestMapping("/api/v1")
@Profile("mysql")
public class MessageController {

    private final MessageService messageService;

    public MessageController(MessageService messageService) {
        this.messageService = messageService;
    }

    /** M1：分页查询当前登录用户的站内消息，支持按 read_state（all/unread/read）过滤。 */
    @GetMapping("/messages")
    public ApiResponse<MessagePageResponse> listMessages(
            @RequestParam(name = "read_state", required = false) String readState,
            @RequestParam(required = false) Integer page,
            @RequestParam(name = "page_size", required = false) Integer pageSize) {
        return ApiResponse.ok(messageService.listMessages(readState, page, pageSize));
    }

    /** M2：标记本人收到的某条消息为已读（允许空请求体或 {}，重复标记保持首次 read_at 幂等返回）。 */
    @PostMapping("/messages/{message_id}/read")
    public ApiResponse<MarkMessageReadResponse> markMessageRead(
            @PathVariable("message_id") long messageId) {
        return ApiResponse.ok(messageService.markMessageRead(messageId));
    }
}
