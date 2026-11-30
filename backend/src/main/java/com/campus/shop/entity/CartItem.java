package com.campus.shop.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

@Data
@TableName("cart_item")
public class CartItem {
    private Long id;
    private Long userId;
    private Long productId;
    private Integer quantity;
}
