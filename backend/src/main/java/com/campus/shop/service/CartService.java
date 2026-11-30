package com.campus.shop.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.campus.shop.common.BizException;
import com.campus.shop.common.ErrorCode;
import com.campus.shop.dto.Dtos.ProductSnapshot;
import com.campus.shop.entity.CartItem;
import com.campus.shop.mapper.CartItemMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CartService {

    public static final int MAX_QUANTITY = 9999;

    private final CartItemMapper cartItems;
    private final ProductService products;

    public List<Item> list(long userId) {
        var rows = cartItems.selectList(ownedBy(userId).orderByDesc(CartItem::getId));
        if (rows.isEmpty()) {
            return List.of();
        }
        Map<Long, ProductSnapshot> snapshots = products
                .listForCart(rows.stream().map(CartItem::getProductId).toList()).stream()
                .collect(Collectors.toMap(ProductSnapshot::getProductId, Function.identity()));
        return rows.stream().map(row -> view(row, snapshots.get(row.getProductId()))).toList();
    }

    @Transactional(rollbackFor = Exception.class)
    public Item add(long userId, long productId, int quantity) {
        var product = products.getForOrder(productId);
        cartItems.addQuantity(userId, productId, quantity);
        var row = cartItems.selectOne(ownedBy(userId)
                .eq(CartItem::getProductId, productId).last("FOR UPDATE"));
        validateQuantity(product, row.getQuantity());
        return view(row, product);
    }

    @Transactional(rollbackFor = Exception.class)
    public Item changeQuantity(long userId, long itemId, int quantity) {
        var row = cartItems.selectOne(ownedBy(userId).eq(CartItem::getId, itemId).last("FOR UPDATE"));
        if (row == null) {
            throw missingItem();
        }
        var product = products.getForOrder(row.getProductId());
        validateQuantity(product, quantity);
        row.setQuantity(quantity);
        cartItems.updateById(row);
        return view(row, product);
    }

    public void remove(long userId, long itemId) {
        if (cartItems.delete(ownedBy(userId).eq(CartItem::getId, itemId)) == 0) {
            throw missingItem();
        }
    }

    private static LambdaQueryWrapper<CartItem> ownedBy(long userId) {
        return new LambdaQueryWrapper<CartItem>().eq(CartItem::getUserId, userId);
    }

    private static BizException missingItem() {
        return new BizException(ErrorCode.NOT_FOUND, "购物车条目不存在");
    }

    private static void validateQuantity(ProductSnapshot product, int quantity) {
        if (quantity > MAX_QUANTITY) {
            throw new BizException(ErrorCode.BUSINESS_ERROR, "单个商品最多加购 " + MAX_QUANTITY + " 件");
        }
        if (product.getStockQuantity() < quantity) {
            throw new BizException(ErrorCode.BUSINESS_ERROR,
                    "库存不足：" + product.getName() + "（剩余 " + product.getStockQuantity() + "）");
        }
    }

    private static Item view(CartItem row, ProductSnapshot product) {
        if (product == null) {
            return new Item(row.getId(), row.getProductId(), null, null, null,
                    row.getQuantity(), null, "UNAVAILABLE", false);
        }
        boolean available = "ON_SALE".equals(product.getStatus())
                && product.getStockQuantity() >= row.getQuantity();
        return new Item(row.getId(), row.getProductId(), product.getName(),
                product.getCoverUrl(), product.getPriceCent(), row.getQuantity(),
                product.getStockQuantity(), product.getStatus(), available);
    }

    public record Item(Long cartItemId, Long productId, String productName, String coverUrl,
                       Integer priceCent, Integer quantity, Integer stockQuantity, String status,
                       boolean available) {
    }
}
