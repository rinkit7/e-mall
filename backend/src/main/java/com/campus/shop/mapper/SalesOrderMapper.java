package com.campus.shop.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.campus.shop.entity.SalesOrder;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDateTime;

public interface SalesOrderMapper extends BaseMapper<SalesOrder> {

    @Select("""
            SELECT COALESCE(SUM(total_amount_cent), 0)
            FROM orders
            WHERE paid_at >= #{start} AND paid_at < #{end}
            """)
    long sumPaidAmountCent(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);
}
