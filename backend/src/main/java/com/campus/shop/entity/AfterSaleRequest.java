package com.campus.shop.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("after_sale_request")
public class AfterSaleRequest {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long orderId;
    @TableField(exist = false)
    private String orderNo;
    private String status;
    private String reason;
    private Integer refundedAmountCent;
    private LocalDateTime createdAt;
    private LocalDateTime resolvedAt;
}
