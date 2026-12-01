package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.common.PageResult;
import com.campus.shop.dto.OrderResponse;
import com.campus.shop.entity.AfterSaleRequest;
import com.campus.shop.entity.SalesOrder;
import com.campus.shop.entity.SalesOrderItem;
import com.campus.shop.mapper.AfterSaleRequestMapper;
import com.campus.shop.mapper.SalesOrderItemMapper;
import com.campus.shop.mapper.SalesOrderMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OrderQueryService {

    private static final Set<String> STATUSES = Set.of(
            "PENDING_PAYMENT", "PENDING_SHIPMENT", "PENDING_RECEIPT", "COMPLETED", "CANCELLED");

    private final SalesOrderMapper orders;
    private final SalesOrderItemMapper orderItems;
    private final AfterSaleRequestMapper afterSales;

    @Transactional(readOnly = true)
    public PageResult<OrderResponse> list(long userId, String status, int page, int pageSize) {
        if (page < 1 || pageSize < 1 || pageSize > 50) {
            throw new BizException(ErrorCode.PARAM_INVALID, "页码至少为 1，每页条数应为 1 到 50");
        }

        var query = ownedBy(userId);
        if (status != null && !status.isEmpty()) {
            if (!STATUSES.contains(status)) {
                throw new BizException(ErrorCode.PARAM_INVALID, "订单状态不合法");
            }
            query.eq(SalesOrder::getStatus, status);
        }
        query.orderByDesc(SalesOrder::getCreatedAt, SalesOrder::getId);

        Page<SalesOrder> result = orders.selectPage(new Page<>(page, pageSize), query);
        return PageResult.of(toResponses(result.getRecords()), result.getTotal(), page, pageSize);
    }

    @Transactional(readOnly = true)
    public OrderResponse detail(long userId, long id) {
        if (id < 1) {
            throw new BizException(ErrorCode.PARAM_INVALID, "订单 ID 必须是正整数");
        }
        SalesOrder order = orders.selectOne(ownedBy(userId).eq(SalesOrder::getId, id));
        if (order == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "订单不存在");
        }
        return toResponses(List.of(order)).get(0);
    }

    private List<OrderResponse> toResponses(List<SalesOrder> rows) {
        if (rows.isEmpty()) {
            return List.of();
        }
        List<Long> ids = rows.stream().map(SalesOrder::getId).toList();
        Map<Long, List<SalesOrderItem>> itemsByOrder = orderItems.selectWithReviewByOrderIds(ids).stream()
                .collect(Collectors.groupingBy(SalesOrderItem::getOrderId));
        Map<Long, AfterSaleRequest> latestAfterSales = new HashMap<>();
        for (AfterSaleRequest request : afterSales.selectList(new LambdaQueryWrapper<AfterSaleRequest>()
                .in(AfterSaleRequest::getOrderId, ids)
                .orderByDesc(AfterSaleRequest::getCreatedAt, AfterSaleRequest::getId))) {
            latestAfterSales.putIfAbsent(request.getOrderId(), request);
        }
        return rows.stream().map(order -> OrderResponse.from(order,
                itemsByOrder.getOrDefault(order.getId(), List.of()), latestAfterSales.get(order.getId()))).toList();
    }

    private static LambdaQueryWrapper<SalesOrder> ownedBy(long userId) {
        return new LambdaQueryWrapper<SalesOrder>().eq(SalesOrder::getUserId, userId);
    }
}
