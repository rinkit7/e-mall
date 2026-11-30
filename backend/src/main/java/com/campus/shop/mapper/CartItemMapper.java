package com.campus.shop.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.campus.shop.entity.CartItem;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Param;

public interface CartItemMapper extends BaseMapper<CartItem> {

    // 10000 marks a total beyond the cart limit. The service rolls it back.
    @Insert("""
            INSERT INTO cart_item (user_id, product_id, quantity)
            VALUES (#{userId}, #{productId}, #{quantity})
            ON DUPLICATE KEY UPDATE quantity = LEAST(CAST(quantity AS SIGNED) + #{quantity}, 10000)
            """)
    void addQuantity(@Param("userId") long userId, @Param("productId") long productId,
                     @Param("quantity") int quantity);
}
