package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.common.PageResult;
import com.campus.shop.dto.Dtos;
import com.campus.shop.dto.StockLogResponse;
import com.campus.shop.entity.Product;
import com.campus.shop.entity.StockLog;
import com.campus.shop.mapper.ProductMapper;
import com.campus.shop.mapper.StockLogMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class StockServiceImpl implements StockService {

    private static final String TYPE_DEDUCT = "DEDUCT";
    private static final String TYPE_RELEASE = "RELEASE";
    private static final String TYPE_SALES = "SALES";
    private static final String TYPE_ADJUST = "ADJUST";
    private static final Set<String> TYPES = Set.of(TYPE_DEDUCT, TYPE_RELEASE, TYPE_SALES, TYPE_ADJUST);

    private final ProductMapper productMapper;
    private final StockLogMapper stockLogMapper;

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deduct(String orderNo, List<Dtos.StockItem> items) {
        validate(orderNo, items);
        List<Dtos.StockItem> merged = merge(items);
        for (Dtos.StockItem item : merged) {
            int inserted = stockLogMapper.insertIgnore(orderNo, item.getProductId(), TYPE_DEDUCT, item.getQuantity());
            if (inserted == 0) {
                continue;
            }
            int rows = productMapper.deductStock(item.getProductId(), item.getQuantity());
            if (rows == 0) {
                throw new BizException(ErrorCode.BUSINESS_ERROR, stockErrorMessage(item.getProductId()));
            }
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void release(String orderNo, List<Dtos.StockItem> items) {
        validate(orderNo, items);
        List<Dtos.StockItem> merged = merge(items);
        for (Dtos.StockItem item : merged) {
            Long deducted = stockLogMapper.selectCount(new LambdaQueryWrapper<StockLog>()
                    .eq(StockLog::getOrderNo, orderNo)
                    .eq(StockLog::getProductId, item.getProductId())
                    .eq(StockLog::getType, TYPE_DEDUCT));
            if (deducted == null || deducted == 0) {
                continue;
            }
            int inserted = stockLogMapper.insertIgnore(orderNo, item.getProductId(), TYPE_RELEASE, item.getQuantity());
            if (inserted == 0) {
                continue;
            }
            productMapper.releaseStock(item.getProductId(), item.getQuantity());
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void increaseSales(String orderNo, List<Dtos.StockItem> items) {
        validate(orderNo, items);
        List<Dtos.StockItem> merged = merge(items);
        for (Dtos.StockItem item : merged) {
            int inserted = stockLogMapper.insertIgnore(orderNo, item.getProductId(), TYPE_SALES, item.getQuantity());
            if (inserted == 0) {
                continue;
            }
            productMapper.increaseSales(item.getProductId(), item.getQuantity());
        }
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void adjust(Long productId, int stockQuantity) {
        Product product = productMapper.lockStockRow(productId);
        if (product == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "商品不存在");
        }
        int oldStock = product.getStockQuantity() == null ? 0 : product.getStockQuantity();
        if (oldStock == stockQuantity) {
            return;
        }
        productMapper.updateStock(productId, stockQuantity);
        String adjustNo = "ADJ" + UUID.randomUUID().toString().replace("-", "");
        stockLogMapper.insertIgnore(adjustNo, productId, TYPE_ADJUST, stockQuantity - oldStock);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResult<StockLogResponse> logs(long productId, String type, int page, int pageSize) {
        if (productId < 1 || page < 1 || pageSize < 1 || pageSize > 50) {
            throw new BizException(ErrorCode.PARAM_INVALID, "商品 ID 或分页参数不合法");
        }
        String filter = type == null ? "" : type.strip();
        if (!filter.isEmpty() && !TYPES.contains(filter)) {
            throw new BizException(ErrorCode.PARAM_INVALID, "库存流水类型不合法");
        }
        var rows = stockLogMapper.selectPage(new Page<>(page, pageSize), new LambdaQueryWrapper<StockLog>()
                .eq(StockLog::getProductId, productId)
                .eq(!filter.isEmpty(), StockLog::getType, filter)
                .orderByDesc(StockLog::getId));
        return PageResult.of(rows.getRecords().stream().map(StockLogResponse::from).toList(),
                rows.getTotal(), page, pageSize);
    }

    private List<Dtos.StockItem> merge(List<Dtos.StockItem> items) {
        Map<Long, Integer> quantities = new LinkedHashMap<>();
        for (Dtos.StockItem item : items) {
            quantities.merge(item.getProductId(), item.getQuantity(), Integer::sum);
        }
        List<Dtos.StockItem> merged = new ArrayList<>();
        for (Map.Entry<Long, Integer> entry : quantities.entrySet()) {
            Dtos.StockItem item = new Dtos.StockItem();
            item.setProductId(entry.getKey());
            item.setQuantity(entry.getValue());
            merged.add(item);
        }
        return merged;
    }

    private void validate(String orderNo, List<Dtos.StockItem> items) {
        if (!StringUtils.hasText(orderNo)) {
            throw new BizException(ErrorCode.PARAM_INVALID, "订单号不能为空");
        }
        if (items == null || items.isEmpty()) {
            throw new BizException(ErrorCode.PARAM_INVALID, "库存变更明细不能为空");
        }
        for (Dtos.StockItem item : items) {
            if (item.getProductId() == null || item.getQuantity() == null || item.getQuantity() <= 0) {
                throw new BizException(ErrorCode.PARAM_INVALID, "库存变更明细不合法");
            }
        }
    }

    private String stockErrorMessage(Long productId) {
        Product product = productMapper.selectById(productId);
        if (product == null) {
            return "商品不存在（ID: " + productId + "）";
        }
        if ("OFF_SALE".equals(product.getStatus())) {
            return "商品已下架：" + product.getName();
        }
        return "库存不足：" + product.getName() + "（剩余 " + product.getStockQuantity() + "）";
    }
}
