package com.campus.shop.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.entity.SalesOrder;
import com.campus.shop.mapper.SalesOrderItemMapper;
import com.campus.shop.mapper.SalesOrderMapper;
import com.emall.message.service.OrderMessageService;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class OrderActionServiceTest {

    private static final long ORDER_ID = 42L;
    private static final String CARRIER = "校园驿站";
    private static final String TRACKING = "000123";

    private final SalesOrderMapper orders = mock(SalesOrderMapper.class);
    private final StockService stock = mock(StockService.class);
    private final OrderMessageService messages = mock(OrderMessageService.class);
    private final OrderQueryService queries = mock(OrderQueryService.class);
    private final OrderActionService actions = new OrderActionService(
            orders, mock(SalesOrderItemMapper.class), stock, messages, queries);
    private final SalesOrder order = new SalesOrder();

    @BeforeAll
    static void initMybatisPlusTableInfo() {
        MybatisConfiguration configuration = new MybatisConfiguration();
        TableInfoHelper.initTableInfo(new MapperBuilderAssistant(configuration, ""), SalesOrder.class);
    }

    @BeforeEach
    void setUp() {
        order.setId(ORDER_ID);
        order.setUserId(7L);
        order.setOrderNo("EM202612010042");
        when(orders.selectOne(any())).thenReturn(order);
    }

    @Test
    void shipNotifiesTheOrderOwnerWithoutChangingStock() {
        order.setStatus("PENDING_SHIPMENT");

        actions.ship(ORDER_ID, CARRIER, TRACKING);

        verify(orders).update(isNull(), any());
        verify(messages).notifyOrderShipped(7L, ORDER_ID, order.getOrderNo(), CARRIER, TRACKING);
        verify(queries).adminDetail(ORDER_ID);
        verifyNoInteractions(stock);
    }

    @ParameterizedTest
    @ValueSource(strings = {"PENDING_RECEIPT", "COMPLETED"})
    void matchingRetryReturnsCurrentDetailWithoutAnotherWrite(String status) {
        markShipped(status);

        actions.ship(ORDER_ID, CARRIER, TRACKING);

        verify(orders, never()).update(isNull(), any());
        verifyNoInteractions(messages, stock);
        verify(queries).adminDetail(ORDER_ID);
    }

    @Test
    void retryWithDifferentTrackingCannotOverwriteFirstShipment() {
        markShipped("PENDING_RECEIPT");

        assertThatThrownBy(() -> actions.ship(ORDER_ID, CARRIER, "other"))
                .isInstanceOfSatisfying(BizException.class,
                        error -> assertThat(error.getCode()).isEqualTo(ErrorCode.BUSINESS_ERROR));
        verify(orders, never()).update(isNull(), any());
        verifyNoInteractions(messages, stock, queries);
    }

    @ParameterizedTest
    @ValueSource(strings = {"PENDING_PAYMENT", "CANCELLED"})
    void rejectsShippingBeforePaymentOrAfterCancellation(String status) {
        order.setStatus(status);

        assertShippingRejected(ORDER_ID, ErrorCode.BUSINESS_ERROR);
    }

    @Test
    void rejectsInvalidShipOrderIdBeforeQuerying() {
        assertShippingRejected(0, ErrorCode.PARAM_INVALID);
        verifyNoInteractions(orders);
    }

    @Test
    void reportsMissingOrderWhenShipping() {
        when(orders.selectOne(any())).thenReturn(null);

        assertShippingRejected(ORDER_ID, ErrorCode.NOT_FOUND);
    }

    @Test
    void refusesPaymentAtAnExpiredDeadlineBeforeAnyWrite() {
        order.setStatus("PENDING_PAYMENT");
        order.setPaymentExpiresAt(LocalDateTime.of(2000, 1, 1, 0, 0));

        assertThatThrownBy(() -> actions.pay(order.getUserId(), ORDER_ID))
                .isInstanceOfSatisfying(BizException.class, error -> {
                    assertThat(error.getCode()).isEqualTo(ErrorCode.BUSINESS_ERROR);
                    assertThat(error.getMessage()).contains("超时");
                });
        verify(orders, never()).update(isNull(), any());
        verifyNoInteractions(messages, stock, queries);
    }

    private void assertShippingRejected(long id, int code) {
        assertThatThrownBy(() -> actions.ship(id, CARRIER, TRACKING))
                .isInstanceOfSatisfying(BizException.class, error -> assertThat(error.getCode()).isEqualTo(code));
        verify(orders, never()).update(isNull(), any());
        verifyNoInteractions(messages, stock, queries);
    }

    private void markShipped(String status) {
        order.setStatus(status);
        order.setCarrierName(CARRIER);
        order.setTrackingNo(TRACKING);
        order.setShippedAt(LocalDateTime.of(2026, 12, 1, 12, 0));
    }
}
