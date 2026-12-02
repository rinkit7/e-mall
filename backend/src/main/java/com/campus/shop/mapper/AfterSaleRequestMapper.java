package com.campus.shop.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.campus.shop.entity.AfterSaleRequest;
import org.apache.ibatis.annotations.Param;

public interface AfterSaleRequestMapper extends BaseMapper<AfterSaleRequest> {

    Page<AfterSaleRequest> selectOwnedPage(Page<AfterSaleRequest> page, @Param("userId") long userId);

    AfterSaleRequest selectOwnedDetail(@Param("userId") long userId, @Param("id") long id);

    Page<AfterSaleRequest> selectAdminPage(Page<AfterSaleRequest> page, @Param("status") String status);
}
