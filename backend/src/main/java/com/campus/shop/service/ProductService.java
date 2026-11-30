package com.campus.shop.service;

import com.campus.shop.common.PageResult;
import com.campus.shop.dto.Dtos;

import java.util.Collection;
import java.util.List;

public interface ProductService {

    PageResult<Dtos.ProductListVO> page(int page, int pageSize, Long categoryId, String keyword, String sort);

    Dtos.ProductDetailVO detail(Long id);

    PageResult<Dtos.ProductListVO> adminPage(int page, int pageSize, Long categoryId, String keyword, String status);

    Long create(Dtos.ProductSaveRequest request);

    void update(Long id, Dtos.ProductSaveRequest request);

    void updateStatus(Long id, String status);

    void delete(Long id);

    List<Dtos.ProductListVO> lowStock(int threshold);

    Dtos.ProductSnapshot getForOrder(Long productId);

    List<Dtos.ProductSnapshot> listForCart(Collection<Long> productIds);
}
