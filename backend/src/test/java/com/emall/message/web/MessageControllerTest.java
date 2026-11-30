package com.emall.message.web;

import java.time.LocalDateTime;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.emall.common.GlobalExceptionHandler;
import com.emall.message.repository.MessageRepository.MessageRow;
import com.emall.message.service.MessageService;
import com.emall.message.support.MessageTestDoubles.FakeCurrentUserProvider;
import com.emall.message.support.MessageTestDoubles.InMemoryMessageRepository;

import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 站内消息控制器契约测试：验证 /api/v1/messages 与 /api/v1/messages/{id}/read 的
 * snake_case 字段、ISO 8601 +08:00 时间、空值保留、错误码及幂等行为。
 */
class MessageControllerTest {

    private static final String LIST_URL = "/api/v1/messages";
    private static final String MARK_READ_URL = "/api/v1/messages/{message_id}/read";
    private static final String ISO_OFFSET_REGEX = "\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\+08:00";

    private FakeCurrentUserProvider currentUser;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        currentUser = new FakeCurrentUserProvider();
        InMemoryMessageRepository repository = new InMemoryMessageRepository();
        repository.put(new MessageRow(
                1L, 1L, 1L, "订单已创建", "您的订单 EM202611200001 已提交,请尽快完成支付。",
                LocalDateTime.of(2026, 11, 20, 10, 0, 0), null));
        repository.put(new MessageRow(
                2L, 1L, null, "新品上架", "数码配件分类已上架新商品,欢迎选购。",
                LocalDateTime.of(2026, 11, 18, 9, 0, 0), LocalDateTime.of(2026, 11, 19, 12, 0, 0)));
        repository.put(new MessageRow(
                3L, 2L, 2L, "订单已完成", "您的订单 EM202611210002 已完成,欢迎评价商品。",
                LocalDateTime.of(2026, 11, 23, 18, 20, 0), LocalDateTime.of(2026, 11, 24, 9, 0, 0)));
        repository.put(new MessageRow(
                4L, 2L, null, "售后受理", "您提交的售后申请已受理,请等待处理结果。",
                LocalDateTime.of(2026, 11, 25, 10, 5, 0), null));

        MessageService service = new MessageService(Optional.of(currentUser), repository);
        mvc = MockMvcBuilders.standaloneSetup(new MessageController(service))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void listAllAndFilterReadStatesMatchApiV1Contract() throws Exception {
        currentUser.login(1L);

        mvc.perform(get(LIST_URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.message").value("ok"))
                .andExpect(jsonPath("$.data.page").value(1))
                .andExpect(jsonPath("$.data.page_size").value(10))
                .andExpect(jsonPath("$.data.total").value(2))
                .andExpect(jsonPath("$.data.pages").doesNotExist())
                .andExpect(jsonPath("$.data.list.length()").value(2))
                .andExpect(jsonPath("$.data.list[0].message_id").value(1))
                .andExpect(jsonPath("$.data.list[0].order_id").value(1))
                .andExpect(jsonPath("$.data.list[0].read").value(false))
                .andExpect(jsonPath("$.data.list[0].read_at").value(nullValue()))
                .andExpect(jsonPath("$.data.list[0].created_at").value("2026-11-20T10:00:00+08:00"))
                .andExpect(jsonPath("$.data.list[1].message_id").value(2))
                .andExpect(jsonPath("$.data.list[1].order_id").value(nullValue()))
                .andExpect(jsonPath("$.data.list[1].read").value(true))
                .andExpect(jsonPath("$.data.list[1].read_at").value("2026-11-19T12:00:00+08:00"));

        // 未读角标查询口径：GET /messages?read_state=unread&page=1&page_size=1
        mvc.perform(get(LIST_URL).param("read_state", "unread").param("page", "1").param("page_size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list.length()").value(1))
                .andExpect(jsonPath("$.data.list[0].message_id").value(1));

        mvc.perform(get(LIST_URL).param("read_state", "read"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.list[0].message_id").value(2));

        // 超页返回空数组且不报错
        mvc.perform(get(LIST_URL).param("page", "5").param("page_size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(2))
                .andExpect(jsonPath("$.data.list").isArray())
                .andExpect(jsonPath("$.data.list.length()").value(0));
    }

    @Test
    void markReadSupportsEmptyAndJsonBodyAndKeepsReadAtIdempotent() throws Exception {
        currentUser.login(1L);

        MvcResult first = mvc.perform(post(MARK_READ_URL, 1L))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.message_id").value(1))
                .andExpect(jsonPath("$.data.read").value(true))
                .andExpect(jsonPath("$.data.read_at").value(matchesPattern(ISO_OFFSET_REGEX)))
                .andReturn();

        MvcResult second = mvc.perform(post(MARK_READ_URL, 1L)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andReturn();

        assertEquals(first.getResponse().getContentAsString(), second.getResponse().getContentAsString());

        // 已读消息再次标记返回历史 read_at 不刷新
        mvc.perform(post(MARK_READ_URL, 2L))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.read_at").value("2026-11-19T12:00:00+08:00"));
    }

    @Test
    void errorScenariosMatchFrozenErrorCodes() throws Exception {
        // 未登录 -> 401 / 40101
        mvc.perform(get(LIST_URL))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(40101))
                .andExpect(jsonPath("$.data").value(nullValue()));

        mvc.perform(post(MARK_READ_URL, 1L))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value(40101));

        currentUser.login(1L);

        // 非法 read_state / 分页参数 -> 400 / 40001
        mvc.perform(get(LIST_URL).param("read_state", "archived"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40001));

        mvc.perform(get(LIST_URL).param("page", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40001));

        mvc.perform(get(LIST_URL).param("page_size", "51"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40001));

        // 他人消息与不存在消息统一 -> 404 / 40401
        mvc.perform(post(MARK_READ_URL, 4L))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(40401));

        mvc.perform(post(MARK_READ_URL, 9999L))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value(40401));
    }
}
