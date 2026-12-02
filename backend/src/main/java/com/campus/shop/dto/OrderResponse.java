package com.campus.shop.dto;

import com.campus.shop.entity.AfterSaleRequest;
import com.campus.shop.entity.SalesOrder;
import com.campus.shop.entity.SalesOrderItem;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonUnwrapped;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

public record OrderResponse(Long id, String orderNo, String status, int totalAmountCent,
                            String recipientName, String recipientPhone, String addressLine,
                            String carrierName, String trackingNo, OffsetDateTime createdAt,
                            OffsetDateTime paymentExpiresAt,
                            OffsetDateTime paidAt, OffsetDateTime shippedAt, OffsetDateTime receivedAt,
                            List<Item> items, AfterSale afterSale) {

    public static OrderResponse from(SalesOrder order, List<SalesOrderItem> items, AfterSaleRequest afterSale) {
        return new OrderResponse(order.getId(), order.getOrderNo(), order.getStatus(),
                order.getTotalAmountCent(), order.getRecipientName(), order.getRecipientPhone(),
                order.getAddressLine(), order.getCarrierName(), order.getTrackingNo(), time(order.getCreatedAt()),
                time(order.getPaymentExpiresAt()),
                time(order.getPaidAt()), time(order.getShippedAt()), time(order.getReceivedAt()),
                items.stream().map(Item::from).toList(), afterSale == null ? null : AfterSale.from(afterSale));
    }

    private static OffsetDateTime time(LocalDateTime value) {
        return value == null ? null : value.atOffset(ZoneOffset.ofHours(8));
    }

    public record AdminDetail(Long userId, @JsonUnwrapped OrderResponse order) {
    }

    public record Summary(Long id, Long userId, String orderNo, String status, int totalAmountCent,
                          String recipientName, String carrierName, String trackingNo,
                          OffsetDateTime createdAt, OffsetDateTime shippedAt) {

        public static Summary from(SalesOrder order) {
            return new Summary(order.getId(), order.getUserId(), order.getOrderNo(), order.getStatus(), order.getTotalAmountCent(),
                    order.getRecipientName(), order.getCarrierName(), order.getTrackingNo(),
                    time(order.getCreatedAt()), time(order.getShippedAt()));
        }
    }

    public record Item(Long id, Long productId, Long skuId, String productName,
                       String productCoverUrl, Integer unitPriceCent, Integer quantity, boolean reviewed) {

        private static Item from(SalesOrderItem item) {
            return new Item(item.getId(), item.getProductId(), item.getSkuId(), item.getProductName(),
                    item.getProductCoverUrl(), item.getUnitPriceCent(), item.getQuantity(),
                    Boolean.TRUE.equals(item.getReviewed()));
        }
    }

    public record AfterSale(Long id, Long orderId, String status, String reason, Integer refundedAmountCent,
                            OffsetDateTime createdAt, OffsetDateTime resolvedAt,
                            @JsonInclude(JsonInclude.Include.NON_NULL) String orderNo) {

        public static AfterSale from(AfterSaleRequest request) {
            return new AfterSale(request.getId(), request.getOrderId(), request.getStatus(), request.getReason(),
                    request.getRefundedAmountCent(), time(request.getCreatedAt()), time(request.getResolvedAt()),
                    request.getOrderNo());
        }
    }
}
