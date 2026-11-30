package com.campus.shop.service;

import com.campus.shop.dto.Dtos;

import java.util.List;

public interface StockService {

    void deduct(String orderNo, List<Dtos.StockItem> items);

    void release(String orderNo, List<Dtos.StockItem> items);

    void increaseSales(String orderNo, List<Dtos.StockItem> items);

    void adjust(Long productId, int stockQuantity);
}
