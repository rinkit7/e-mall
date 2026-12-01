package com.campus.shop.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.shop.entity.AfterSaleRequest;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

public interface AfterSaleRequestMapper extends BaseMapper<AfterSaleRequest> {

    String OWNED_REQUESTS = """
            SELECT a.id, a.order_id, o.order_no, a.status, a.reason,
                   a.refunded_amount_cent, a.created_at, a.resolved_at
              FROM after_sale_request a
              JOIN orders o ON o.id = a.order_id
             WHERE o.user_id = #{userId}
            """;

    @Select(OWNED_REQUESTS + "ORDER BY a.created_at DESC, a.id DESC")
    Page<AfterSaleRequest> selectOwnedPage(Page<AfterSaleRequest> page, @Param("userId") long userId);

    @Select(OWNED_REQUESTS + "AND a.id = #{id}")
    AfterSaleRequest selectOwnedDetail(@Param("userId") long userId, @Param("id") long id);
}
