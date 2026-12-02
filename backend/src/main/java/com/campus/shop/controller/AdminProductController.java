package com.campus.shop.controller;

import com.campus.shop.common.PageResult;
import com.campus.shop.common.Result;
import com.campus.shop.dto.Dtos;
import com.campus.shop.dto.StockLogResponse;
import com.campus.shop.service.ProductService;
import com.campus.shop.service.StockService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/products")
@RequiredArgsConstructor
public class AdminProductController {

    private final ProductService productService;
    private final StockService stockService;

    @GetMapping
    public Result<PageResult<Dtos.ProductListVO>> page(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(name = "page_size", defaultValue = "10") int pageSize,
            @RequestParam(name = "category_id", required = false) Long categoryId,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status) {
        return Result.ok(productService.adminPage(page, pageSize, categoryId, keyword, status));
    }

    @GetMapping("/low-stock")
    public Result<List<Dtos.ProductListVO>> lowStock(@RequestParam(defaultValue = "10") int threshold) {
        return Result.ok(productService.lowStock(threshold));
    }

    @GetMapping("/{id}")
    public Result<Dtos.ProductDetailVO> detail(@PathVariable Long id) {
        return Result.ok(productService.detail(id));
    }

    @PostMapping
    public Result<Long> create(@Valid @RequestBody Dtos.ProductSaveRequest request) {
        return Result.ok(productService.create(request));
    }

    @PutMapping("/{id}")
    public Result<Void> update(@PathVariable Long id,
                               @Valid @RequestBody Dtos.ProductSaveRequest request) {
        productService.update(id, request);
        return Result.ok(null);
    }

    @PutMapping("/{id}/status")
    public Result<Void> updateStatus(@PathVariable Long id,
                                     @Valid @RequestBody Dtos.ProductStatusRequest request) {
        productService.updateStatus(id, request.getStatus());
        return Result.ok(null);
    }

    @PutMapping("/{id}/stock")
    public Result<Void> updateStock(@PathVariable Long id,
                                    @Valid @RequestBody Dtos.StockAdjustRequest request) {
        stockService.adjust(id, request.getStockQuantity());
        return Result.ok(null);
    }

    @GetMapping("/{id}/stock-logs")
    public Result<PageResult<StockLogResponse>> stockLogs(
            @PathVariable long id,
            @RequestParam(required = false) String type,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(name = "page_size", defaultValue = "10") int pageSize) {
        return Result.ok(stockService.logs(id, type, page, pageSize));
    }

    @DeleteMapping("/{id}")
    public Result<Void> delete(@PathVariable Long id) {
        productService.delete(id);
        return Result.ok(null);
    }
}
