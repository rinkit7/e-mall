package com.emall.message.service;

import java.time.LocalDateTime;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import com.emall.common.ApiException;
import com.emall.message.repository.MessageRepository.MessageRow;
import com.emall.message.support.MessageTestDoubles.FakeCurrentUserProvider;
import com.emall.message.support.MessageTestDoubles.InMemoryMessageRepository;
import com.emall.message.web.MarkMessageReadResponse;
import com.emall.message.web.MessagePageResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 站内消息服务单元测试：覆盖接收人隔离、三种 read_state 筛选、分页边界、幂等已读与订单事件去重。
 */
class MessageServiceTest {

    private FakeCurrentUserProvider currentUser;
    private InMemoryMessageRepository repository;
    private MessageService messageService;
    private OrderMessageService orderMessageService;

    @BeforeEach
    void setUp() {
        currentUser = new FakeCurrentUserProvider();
        repository = new InMemoryMessageRepository();
        // 对齐 seed.sql 4 条种子消息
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

        messageService = new MessageService(Optional.of(currentUser), repository);
        orderMessageService = new OrderMessageService(repository);
    }

    @Test
    void listFiltersByRecipientAndReadState() {
        currentUser.login(1L);

        MessagePageResponse all = messageService.listMessages(null, null, null);
        assertEquals(2L, all.total());
        assertEquals(2, all.list().size());
        assertEquals(1L, all.list().get(0).messageId());
        assertFalse(all.list().get(0).read());
        assertNull(all.list().get(0).readAt());
        assertEquals(2L, all.list().get(1).messageId());
        assertTrue(all.list().get(1).read());
        assertNotNull(all.list().get(1).readAt());

        MessagePageResponse unread = messageService.listMessages("unread", 1, 1);
        assertEquals(1L, unread.total());
        assertEquals(1L, unread.list().get(0).messageId());

        MessagePageResponse read = messageService.listMessages("read", 1, 10);
        assertEquals(1L, read.total());
        assertEquals(2L, read.list().get(0).messageId());
    }

    @Test
    void markReadIsIdempotentAndIsolatesOtherUsers() throws InterruptedException {
        currentUser.login(1L);

        MarkMessageReadResponse first = messageService.markMessageRead(1L);
        assertTrue(first.read());
        assertNotNull(first.readAt());

        MarkMessageReadResponse second = messageService.markMessageRead(1L);
        assertEquals(first.readAt(), second.readAt());

        // 访问用户 2 的消息 4 必须返回 404 / 40401
        ApiException ex = assertThrows(ApiException.class, () -> messageService.markMessageRead(4L));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatus());
        assertEquals(40401, ex.getCode());
    }

    @Test
    void orderMessageServiceDeduplicatesRepeatedNotifications() {
        orderMessageService.notifyOrderPaid(1L, 1L, "EM202611200001");
        orderMessageService.notifyOrderPaid(1L, 1L, "EM202611200001");
        orderMessageService.notifyOrderShipped(1L, 1L, "EM202611200001", "校园驿站", "SD001");
        orderMessageService.notifyOrderShipped(1L, 1L, "EM202611200001", "校园驿站", "SD001");

        currentUser.login(1L);
        MessagePageResponse unread = messageService.listMessages("unread", 1, 20);
        // 原未读 1 条 + 支付 1 条 + 发货 1 条 = 3 条
        assertEquals(3L, unread.total());
    }

    @Test
    void missingProviderReturns401() {
        MessageService unconfigured = new MessageService(Optional.empty(), repository);
        ApiException ex = assertThrows(ApiException.class, () -> unconfigured.listMessages("all", 1, 10));
        assertEquals(HttpStatus.UNAUTHORIZED, ex.getStatus());
        assertEquals(40101, ex.getCode());
    }
}
