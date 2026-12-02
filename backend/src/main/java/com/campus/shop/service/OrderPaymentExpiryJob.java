package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.campus.shop.entity.SalesOrder;
import com.campus.shop.mapper.SalesOrderMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Component
@RequiredArgsConstructor
@Slf4j
public class OrderPaymentExpiryJob {

    private final SalesOrderMapper orders;
    private final OrderActionService actions;

    @Scheduled(fixedDelay = 5000)
    public void closeExpiredOrders() {
        LocalDateTime cutoff = LocalDateTime.now(ZoneOffset.ofHours(8)).withNano(0);
        var candidates = orders.selectList(new LambdaQueryWrapper<SalesOrder>()
                .select(SalesOrder::getId)
                .eq(SalesOrder::getStatus, "PENDING_PAYMENT")
                .le(SalesOrder::getPaymentExpiresAt, cutoff)
                .orderByAsc(SalesOrder::getPaymentExpiresAt, SalesOrder::getId)
                .last("LIMIT 100"));
        for (SalesOrder candidate : candidates) {
            try {
                actions.expireUnpaidOrder(candidate.getId(), cutoff);
            } catch (RuntimeException e) {
                log.warn("关闭超时订单 {} 失败，将在后续扫描重试", candidate.getId(), e);
            }
        }
    }
}
