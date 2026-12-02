package com.emall.message.web;

import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.campus.shop.common.PageResult;
import com.emall.common.ApiException;
import com.emall.common.ApiResponse;
import com.emall.message.service.AdminMessageService;

import tools.jackson.databind.JsonNode;

@RestController
@RequestMapping("/api/v1/admin/messages")
@Profile("mysql")
public class AdminMessageController {

    private final AdminMessageService messages;

    public AdminMessageController(AdminMessageService messages) {
        this.messages = messages;
    }

    @GetMapping
    public ApiResponse<PageResult<AdminMessageResponse>> list(
            @RequestParam(required = false) String keyword,
            @RequestParam(name = "read_state", required = false) String readState,
            @RequestParam(required = false) Integer page,
            @RequestParam(name = "page_size", required = false) Integer pageSize) {
        return ApiResponse.ok(messages.list(keyword, readState, page, pageSize));
    }

    @PostMapping
    public ApiResponse<AdminMessageResponse.Sent> send(@RequestBody JsonNode body) {
        if (!body.isObject() || body.size() != 3) {
            throw ApiException.badRequest("请求体只接受 recipient_user_id、title、content");
        }
        JsonNode recipient = body.path("recipient_user_id");
        JsonNode title = body.path("title");
        JsonNode content = body.path("content");
        if (!recipient.isIntegralNumber() || !recipient.canConvertToLong() || !title.isString() || !content.isString()) {
            throw ApiException.badRequest("recipient_user_id 必须为整数，title 与 content 必须为字符串");
        }
        return ApiResponse.ok(messages.send(recipient.longValue(), title.asString(), content.asString()));
    }
}
