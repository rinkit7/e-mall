package com.campus.shop.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.campus.shop.entity.StockLog;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Param;

public interface StockLogMapper extends BaseMapper<StockLog> {

    @Insert("INSERT IGNORE INTO stock_log(order_no, product_id, type, quantity) " +
            "VALUES(#{orderNo}, #{productId}, #{type}, #{quantity})")
    int insertIgnore(@Param("orderNo") String orderNo,
                     @Param("productId") Long productId,
                     @Param("type") String type,
                     @Param("quantity") int quantity);
}
