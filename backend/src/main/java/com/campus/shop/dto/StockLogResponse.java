package com.campus.shop.dto;

import com.campus.shop.entity.StockLog;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;

public record StockLogResponse(Long id, Long productId, String orderNo, String type, int quantity,
                               int stockDelta, OffsetDateTime createdAt) {

    public static StockLogResponse from(StockLog log) {
        int quantity = log.getQuantity();
        int stockDelta = switch (log.getType()) {
            case "DEDUCT" -> -quantity;
            case "RELEASE", "ADJUST" -> quantity;
            default -> 0;
        };
        return new StockLogResponse(log.getId(), log.getProductId(), log.getOrderNo(), log.getType(),
                quantity, stockDelta, log.getCreatedAt().atOffset(ZoneOffset.ofHours(8)));
    }
}
