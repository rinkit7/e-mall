package com.emall.message.service;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Objects;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import com.emall.message.repository.MessageRepository;
import com.emall.message.repository.MessageRepository.NewMessage;

/**
 * 供订单与售后模块调用的站内消息写入服务（对应 pending-backend-tasks.md §3.3）。
 * 同一订单的同类事件（相同接收人 + order_id + 标题）自动去重，保证支付、发货等幂等重试不重复发消息。
 */
@Service
@Profile("mysql")
public class OrderMessageService {

    public static final String TITLE_ORDER_PAID = "订单已支付";
    public static final String TITLE_ORDER_SHIPPED = "订单已发货";
    public static final String TITLE_AFTER_SALE_RESOLVED = "售后已处理";

    private static final ZoneOffset MESSAGE_OFFSET = ZoneOffset.ofHours(8);

    private final MessageRepository messageRepository;

    public OrderMessageService(MessageRepository messageRepository) {
        this.messageRepository = messageRepository;
    }

    /** 支付成功后写入「订单已支付」通知；同一订单重复调用时幂等跳过。 */
    public void notifyOrderPaid(long recipientUserId, long orderId, String orderNo) {
        Objects.requireNonNull(orderNo, "orderNo 不能为空");
        String content = "订单 " + orderNo + " 支付成功，等待发货";
        insertOncePerOrderTitle(recipientUserId, orderId, TITLE_ORDER_PAID, content);
    }

    /** 发货后写入「订单已发货」通知；同一订单重复调用时幂等跳过。 */
    public void notifyOrderShipped(
            long recipientUserId, long orderId, String orderNo, String carrierName, String trackingNo) {
        Objects.requireNonNull(orderNo, "orderNo 不能为空");
        String carrier = (carrierName == null || carrierName.isBlank()) ? "校园配送" : carrierName;
        String tracking = (trackingNo == null || trackingNo.isBlank()) ? "-" : trackingNo;
        String content = "订单 " + orderNo + " 已发货，承运方 " + carrier + "，运单号 " + tracking;
        insertOncePerOrderTitle(recipientUserId, orderId, TITLE_ORDER_SHIPPED, content);
    }

    /** 售后处理完成后写入「售后已处理」通知；同一订单重复调用时幂等跳过。 */
    public void notifyAfterSaleResolved(long recipientUserId, long orderId, String statusText) {
        String status = (statusText == null || statusText.isBlank()) ? "已更新" : statusText;
        String content = "售后申请 " + status;
        insertOncePerOrderTitle(recipientUserId, orderId, TITLE_AFTER_SALE_RESOLVED, content);
    }

    private void insertOncePerOrderTitle(long recipientUserId, long orderId, String title, String content) {
        if (messageRepository.existsByOrderAndTitle(recipientUserId, orderId, title)) {
            return;
        }
        LocalDateTime createdAt = LocalDateTime.now(MESSAGE_OFFSET).withNano(0);
        messageRepository.insert(new NewMessage(recipientUserId, orderId, title, content, createdAt));
    }
}
