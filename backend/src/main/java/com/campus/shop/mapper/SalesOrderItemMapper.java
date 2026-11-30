package com.campus.shop.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.campus.shop.entity.SalesOrderItem;
import org.apache.ibatis.annotations.Param;

import java.util.List;

public interface SalesOrderItemMapper extends BaseMapper<SalesOrderItem> {

    List<SalesOrderItem> selectWithReviewByOrderIds(@Param("orderIds") List<Long> orderIds);
}
