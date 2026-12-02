package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.common.PageResult;
import com.campus.shop.dto.OrderResponse.AfterSale;
import com.campus.shop.entity.AfterSaleRequest;
import com.campus.shop.entity.SalesOrder;
import com.campus.shop.mapper.AfterSaleRequestMapper;
import com.campus.shop.mapper.SalesOrderMapper;
import com.emall.message.service.OrderMessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AfterSaleService {

    private static final String PENDING = "PENDING";
    private static final String REJECTED = "REJECTED";
    private static final String REFUNDED = "REFUNDED";
    private static final Set<String> STATUSES = Set.of(PENDING, REJECTED, REFUNDED);
    private static final ZoneOffset ORDER_OFFSET = ZoneOffset.ofHours(8);

    private final SalesOrderMapper orders;
    private final AfterSaleRequestMapper afterSales;
    private final OrderMessageService messages;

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
        request.setStatus(PENDING);
        request.setReason(reason);
        request.setCreatedAt(LocalDateTime.now(ORDER_OFFSET).withNano(0));
        try {
            afterSales.insert(request);
        } catch (DuplicateKeyException exception) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "该订单已申请售后");
        }
        return AfterSale.from(request);
    }

    @Transactional(readOnly = true)
    public PageResult<AfterSale> list(long userId, int page, int pageSize) {
        return toPageResult(afterSales.selectOwnedPage(pageRequest(page, pageSize), userId), page, pageSize);
    }

    @Transactional(readOnly = true)
    public PageResult<AfterSale> adminList(String status, int page, int pageSize) {
        String filter = status == null || status.isBlank() ? null : status.strip();
        if (filter != null && !STATUSES.contains(filter)) {
            throw new BizException(ErrorCode.PARAM_INVALID, "售后状态无效");
        }
        return toPageResult(afterSales.selectAdminPage(pageRequest(page, pageSize), filter), page, pageSize);
    }

    private Page<AfterSaleRequest> pageRequest(int page, int pageSize) {
        if (page < 1 || pageSize < 1 || pageSize > 50) {
            throw new BizException(ErrorCode.PARAM_INVALID, "页码至少为 1，每页条数应为 1 到 50");
        }
        return new Page<>(page, pageSize);
    }

    private PageResult<AfterSale> toPageResult(Page<AfterSaleRequest> result, int page, int pageSize) {
        return PageResult.of(result.getRecords().stream().map(AfterSale::from).toList(),
                result.getTotal(), page, pageSize);
    }

    @Transactional(readOnly = true)
    public AfterSale detail(long userId, long id) {
        validateId(id);
        AfterSaleRequest request = afterSales.selectOwnedDetail(userId, id);
        if (request == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "售后记录不存在");
        }
        return AfterSale.from(request);
    }

    @Transactional(rollbackFor = Exception.class)
    public AfterSale resolve(long id, String status) {
        validateId(id);
        boolean refund = REFUNDED.equals(status);
        if (!refund && !REJECTED.equals(status)) {
            throw new BizException(ErrorCode.PARAM_INVALID, "审核结论须为 REJECTED 或 REFUNDED");
        }

        AfterSaleRequest request = afterSales.selectOne(new LambdaQueryWrapper<AfterSaleRequest>()
                .eq(AfterSaleRequest::getId, id)
                .last("FOR UPDATE"));
        if (request == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "售后记录不存在");
        }

        SalesOrder order = orders.selectById(request.getOrderId());
        request.setOrderNo(order.getOrderNo());
        if (status.equals(request.getStatus())) {
            return AfterSale.from(request);
        }
        if (!PENDING.equals(request.getStatus())) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "售后已处理，不能更改审核结论");
        }
        if (refund && (order.getPaidAt() == null || !"COMPLETED".equals(order.getStatus()))) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "只有已支付的完成订单可退款");
        }

        Integer amount = refund ? order.getTotalAmountCent() : null;
        LocalDateTime resolvedAt = LocalDateTime.now(ORDER_OFFSET).withNano(0);
        afterSales.update(null, new LambdaUpdateWrapper<AfterSaleRequest>()
                .eq(AfterSaleRequest::getId, id)
                .set(AfterSaleRequest::getStatus, status)
                .set(AfterSaleRequest::getRefundedAmountCent, amount)
                .set(AfterSaleRequest::getResolvedAt, resolvedAt));
        messages.notifyAfterSaleResolved(order.getUserId(), order.getId(), refund ? "已退款" : "已驳回");

        request.setStatus(status);
        request.setRefundedAmountCent(amount);
        request.setResolvedAt(resolvedAt);
        return AfterSale.from(request);
    }

    private void validateId(long id) {
        if (id < 1) {
            throw new BizException(ErrorCode.PARAM_INVALID, "售后 ID 必须是正整数");
        }
    }
}
