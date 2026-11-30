package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.dto.Dtos.AddressSnapshot;
import com.campus.shop.dto.Dtos.StockItem;
import com.campus.shop.entity.CartItem;
import com.campus.shop.entity.SalesOrder;
import com.campus.shop.entity.SalesOrderItem;
import com.campus.shop.mapper.CartItemMapper;
import com.campus.shop.mapper.SalesOrderItemMapper;
import com.campus.shop.mapper.SalesOrderMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
public class OrderService {

    private static final ZoneId ORDER_ZONE = ZoneId.of("Asia/Shanghai");

    private final CartItemMapper cartItems;
    private final SalesOrderMapper orders;
    private final SalesOrderItemMapper orderItems;
    private final AddressService addresses;
    private final ProductService products;
    private final StockService stock;

    @Transactional(rollbackFor = Exception.class)
    public CreatedOrder create(long userId, List<Long> cartItemIds, long addressId) {
        List<Long> ids = cartItemIds.stream().distinct().sorted().toList();
        List<CartItem> cart = new ArrayList<>(cartItems.selectList(selectedCart(userId, ids)
                .orderByAsc(CartItem::getId).last("FOR UPDATE")));
        if (cart.size() != ids.size()) {
            throw new BizException(ErrorCode.NOT_FOUND, "购物车条目不存在");
        }
        AddressSnapshot address = checkoutAddress(userId, addressId);

        // Acquire stock locks in product order when checkouts contain overlapping products.
        cart.sort(Comparator.comparing(CartItem::getProductId));
        List<SalesOrderItem> items = new ArrayList<>();
        List<StockItem> stockItems = new ArrayList<>();
        long total = 0;
        for (CartItem row : cart) {
            var product = products.getForOrder(row.getProductId());
            // The snapshot is for an early hint. The atomic deduction is the final inventory check.
            if (product.getStockQuantity() < row.getQuantity()) {
                throw new BizException(ErrorCode.BUSINESS_ERROR,
                        "库存不足：" + product.getName() + "（剩余 " + product.getStockQuantity() + "）");
            }
            total += (long) product.getPriceCent() * row.getQuantity();
            if (total > Integer.MAX_VALUE) {
                throw new BizException(ErrorCode.BUSINESS_ERROR, "订单金额超出允许范围");
            }

            var item = new SalesOrderItem();
            item.setProductId(row.getProductId());
            item.setProductName(product.getName());
            item.setProductCoverUrl(product.getCoverUrl());
            item.setUnitPriceCent(product.getPriceCent());
            item.setQuantity(row.getQuantity());
            items.add(item);

            var stockItem = new StockItem();
            stockItem.setProductId(row.getProductId());
            stockItem.setQuantity(row.getQuantity());
            stockItems.add(stockItem);
        }

        OffsetDateTime createdAt = OffsetDateTime.now(ORDER_ZONE).withNano(0);
        var order = new SalesOrder();
        order.setOrderNo(newOrderNo(createdAt));
        order.setUserId(userId);
        order.setStatus("PENDING_PAYMENT");
        order.setTotalAmountCent((int) total);
        order.setRecipientName(address.getReceiverName());
        order.setRecipientPhone(address.getReceiverPhone());
        order.setAddressLine(address.getFullAddress());
        order.setCreatedAt(createdAt.toLocalDateTime());

        orders.insert(order);
        // Deduct before inserting FK-linked details to avoid shared-to-exclusive product lock upgrades.
        stock.deduct(order.getOrderNo(), stockItems);
        for (SalesOrderItem item : items) {
            item.setOrderId(order.getId());
            orderItems.insert(item);
        }
        cartItems.delete(selectedCart(userId, ids));

        return new CreatedOrder(order.getId(), order.getOrderNo(), order.getStatus(),
                order.getTotalAmountCent(), order.getRecipientName(), order.getRecipientPhone(),
                order.getAddressLine(), null, null, createdAt, null, null, null,
                items.stream().map(OrderItem::from).toList(), null);
    }

    private static LambdaQueryWrapper<CartItem> selectedCart(long userId, List<Long> ids) {
        return new LambdaQueryWrapper<CartItem>().eq(CartItem::getUserId, userId)
                .in(CartItem::getId, ids);
    }

    private AddressSnapshot checkoutAddress(long userId, long addressId) {
        try {
            return addresses.getForOrder(userId, addressId);
        } catch (BizException error) {
            if (error.getCode() != ErrorCode.NOT_FOUND) {
                throw error;
            }
            throw new BizException(ErrorCode.PARAM_INVALID, "请选择收货地址");
        }
    }

    private static String newOrderNo(OffsetDateTime createdAt) {
        String date = createdAt.toLocalDate().format(DateTimeFormatter.BASIC_ISO_DATE);
        String random = HexFormat.of().toHexDigits(ThreadLocalRandom.current().nextLong());
        return "EM" + date + random;
    }

    public record CreatedOrder(Long id, String orderNo, String status, int totalAmountCent,
                               String recipientName, String recipientPhone, String addressLine,
                               String carrierName, String trackingNo, OffsetDateTime createdAt,
                               OffsetDateTime paidAt, OffsetDateTime shippedAt, OffsetDateTime receivedAt,
                               List<OrderItem> items, Object afterSale) {
    }

    public record OrderItem(Long id, Long productId, Long skuId, String productName,
                            String productCoverUrl, Integer unitPriceCent, Integer quantity, boolean reviewed) {

        private static OrderItem from(SalesOrderItem item) {
            return new OrderItem(item.getId(), item.getProductId(), item.getSkuId(), item.getProductName(),
                    item.getProductCoverUrl(), item.getUnitPriceCent(), item.getQuantity(), false);
        }
    }
}
