package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.common.PageResult;
import com.campus.shop.dto.OrderResponse.AfterSale;
import com.campus.shop.entity.AfterSaleRequest;
import com.campus.shop.entity.SalesOrder;
import com.campus.shop.mapper.AfterSaleRequestMapper;
import com.campus.shop.mapper.SalesOrderMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Service
@RequiredArgsConstructor
public class AfterSaleService {

    private final SalesOrderMapper orders;
    private final AfterSaleRequestMapper afterSales;

    @Transactional(rollbackFor = Exception.class)
    public AfterSale apply(long userId, long orderId, String reason) {
        // Serialize applications for one order, including databases without the new unique index.
        SalesOrder order = orders.selectOne(new LambdaQueryWrapper<SalesOrder>()
                .eq(SalesOrder::getId, orderId)
                .eq(SalesOrder::getUserId, userId)
                .last("FOR UPDATE"));
        if (order == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "订单不存在");
        }
        if (!"COMPLETED".equals(order.getStatus())) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "只有已完成订单可以申请售后");
        }
        if (afterSales.exists(new LambdaQueryWrapper<AfterSaleRequest>().eq(AfterSaleRequest::getOrderId, orderId))) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "该订单已申请售后");
        }

        AfterSaleRequest request = new AfterSaleRequest();
        request.setOrderId(orderId);
        request.setOrderNo(order.getOrderNo());
        request.setStatus("PENDING");
        request.setReason(reason);
        request.setCreatedAt(LocalDateTime.now(ZoneOffset.ofHours(8)).withNano(0));
        try {
            afterSales.insert(request);
        } catch (DuplicateKeyException exception) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "该订单已申请售后");
        }
        return AfterSale.from(request);
    }

    @Transactional(readOnly = true)
    public PageResult<AfterSale> list(long userId, int page, int pageSize) {
        if (page < 1 || pageSize < 1 || pageSize > 50) {
            throw new BizException(ErrorCode.PARAM_INVALID, "页码至少为 1，每页条数应为 1 到 50");
        }
        Page<AfterSaleRequest> result = afterSales.selectOwnedPage(new Page<>(page, pageSize), userId);
        return PageResult.of(result.getRecords().stream().map(AfterSale::from).toList(),
                result.getTotal(), page, pageSize);
    }

    @Transactional(readOnly = true)
    public AfterSale detail(long userId, long id) {
        if (id < 1) {
            throw new BizException(ErrorCode.PARAM_INVALID, "售后 ID 必须是正整数");
        }
        AfterSaleRequest request = afterSales.selectOwnedDetail(userId, id);
        if (request == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "售后记录不存在");
        }
        return AfterSale.from(request);
    }
}
