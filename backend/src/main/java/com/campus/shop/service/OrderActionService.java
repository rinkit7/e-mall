package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.dto.Dtos.StockItem;
import com.campus.shop.dto.OrderResponse;
import com.campus.shop.entity.SalesOrder;
import com.campus.shop.entity.SalesOrderItem;
import com.campus.shop.mapper.SalesOrderItemMapper;
import com.campus.shop.mapper.SalesOrderMapper;
import com.emall.message.service.OrderMessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Objects;

@Service
@RequiredArgsConstructor
public class OrderActionService {

    private static final String PENDING_PAYMENT = "PENDING_PAYMENT";
    private static final String PENDING_SHIPMENT = "PENDING_SHIPMENT";
    private static final String PENDING_RECEIPT = "PENDING_RECEIPT";
    private static final String COMPLETED = "COMPLETED";
    private static final String CANCELLED = "CANCELLED";

    private final SalesOrderMapper orders;
    private final SalesOrderItemMapper orderItems;
    private final StockService stock;
    private final OrderMessageService messages;
    private final OrderQueryService queries;

    @Transactional(rollbackFor = Exception.class)
    public OrderResponse cancel(long userId, long id) {
        SalesOrder order = lockOwnedOrder(userId, id);
        if (!CANCELLED.equals(order.getStatus())) {
            if (!PENDING_PAYMENT.equals(order.getStatus())) {
                throw new BizException(ErrorCode.BUSINESS_ERROR, "只有待支付订单可以取消");
            }
            cancelOrder(order);
        }
        return queries.detail(userId, id);
    }

    @Transactional(rollbackFor = Exception.class)
    public void expireUnpaidOrder(long id, LocalDateTime cutoff) {
        SalesOrder order = orders.selectOne(new LambdaQueryWrapper<SalesOrder>()
                .eq(SalesOrder::getId, id)
                .eq(SalesOrder::getStatus, PENDING_PAYMENT)
                .le(SalesOrder::getPaymentExpiresAt, cutoff)
                .last("FOR UPDATE"));
        if (order != null) {
            cancelOrder(order);
        }
    }

    private void cancelOrder(SalesOrder order) {
        updateStatus(order, CANCELLED, null);
        stock.release(order.getOrderNo(), stockItems(order.getId()));
    }

    @Transactional(rollbackFor = Exception.class)
    public OrderResponse pay(long userId, long id) {
        SalesOrder order = lockOwnedOrder(userId, id);
        if (!PENDING_SHIPMENT.equals(order.getStatus())) {
            if (!PENDING_PAYMENT.equals(order.getStatus())) {
                throw new BizException(ErrorCode.BUSINESS_ERROR, "当前订单状态不可支付");
            }
            LocalDateTime paidAt = LocalDateTime.now(ZoneOffset.ofHours(8)).withNano(0);
            if (order.getPaymentExpiresAt() != null && !paidAt.isBefore(order.getPaymentExpiresAt())) {
                throw new BizException(ErrorCode.BUSINESS_ERROR, "订单支付已超时，请重新下单");
            }
            updateStatus(order, PENDING_SHIPMENT, paidAt);
            stock.increaseSales(order.getOrderNo(), stockItems(id));
            messages.notifyOrderPaid(userId, id, order.getOrderNo());
        }
        return queries.detail(userId, id);
    }

    @Transactional(rollbackFor = Exception.class)
    public OrderResponse receive(long userId, long id) {
        SalesOrder order = lockOwnedOrder(userId, id);
        if (COMPLETED.equals(order.getStatus())) {
            return queries.detail(userId, id);
        }
        if (!PENDING_RECEIPT.equals(order.getStatus())) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "只有待收货订单可以确认收货");
        }
        LocalDateTime receivedAt = LocalDateTime.now(ZoneOffset.ofHours(8)).withNano(0);
        orders.update(null, new LambdaUpdateWrapper<SalesOrder>()
                .eq(SalesOrder::getId, order.getId())
                .set(SalesOrder::getStatus, COMPLETED)
                .set(SalesOrder::getReceivedAt, receivedAt));
        return queries.detail(userId, id);
    }

    @Transactional(rollbackFor = Exception.class)
    public OrderResponse.AdminDetail ship(long id, String carrierName, String trackingNo) {
        SalesOrder order = lockOrder(id, new LambdaQueryWrapper<>());
        if (PENDING_RECEIPT.equals(order.getStatus()) || COMPLETED.equals(order.getStatus())) {
            if (order.getShippedAt() == null || !Objects.equals(order.getCarrierName(), carrierName)
                    || !Objects.equals(order.getTrackingNo(), trackingNo)) {
                throw new BizException(ErrorCode.BUSINESS_ERROR, "订单已发货，不能修改物流信息");
            }
            return queries.adminDetail(id);
        }
        if (!PENDING_SHIPMENT.equals(order.getStatus())) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "只有待发货订单可以发货");
        }

        LocalDateTime shippedAt = LocalDateTime.now(ZoneOffset.ofHours(8)).withNano(0);
        orders.update(null, new LambdaUpdateWrapper<SalesOrder>()
                .eq(SalesOrder::getId, id)
                .set(SalesOrder::getStatus, PENDING_RECEIPT)
                .set(SalesOrder::getCarrierName, carrierName)
                .set(SalesOrder::getTrackingNo, trackingNo)
                .set(SalesOrder::getShippedAt, shippedAt));
        messages.notifyOrderShipped(order.getUserId(), id, order.getOrderNo(), carrierName, trackingNo);
        return queries.adminDetail(id);
    }

    private SalesOrder lockOwnedOrder(long userId, long id) {
        return lockOrder(id, new LambdaQueryWrapper<SalesOrder>().eq(SalesOrder::getUserId, userId));
    }

    private SalesOrder lockOrder(long id, LambdaQueryWrapper<SalesOrder> query) {
        if (id < 1) {
            throw new BizException(ErrorCode.PARAM_INVALID, "订单 ID 必须是正整数");
        }
        // Each order action must read the state left by the previous transaction.
        SalesOrder order = orders.selectOne(query
                .eq(SalesOrder::getId, id)
                .last("FOR UPDATE"));
        if (order == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "订单不存在");
        }
        return order;
    }

    private void updateStatus(SalesOrder order, String status, LocalDateTime paidAt) {
        orders.update(null, new LambdaUpdateWrapper<SalesOrder>()
                .eq(SalesOrder::getId, order.getId())
                .set(SalesOrder::getStatus, status)
                .set(paidAt != null, SalesOrder::getPaidAt, paidAt));
    }

    private List<StockItem> stockItems(long orderId) {
        return orderItems.selectList(new LambdaQueryWrapper<SalesOrderItem>()
                        .eq(SalesOrderItem::getOrderId, orderId)
                        .orderByAsc(SalesOrderItem::getProductId))
                .stream().map(item -> {
                    var stockItem = new StockItem();
                    stockItem.setProductId(item.getProductId());
                    stockItem.setQuantity(item.getQuantity());
                    return stockItem;
                }).toList();
    }
}
