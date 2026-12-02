package com.campus.shop.controller;

import com.campus.shop.common.PageResult;
import com.campus.shop.common.Result;
import com.campus.shop.dto.OrderResponse.AfterSale;
import com.campus.shop.service.AfterSaleService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/after-sales")
@RequiredArgsConstructor
public class AdminAfterSaleController {

    private final AfterSaleService afterSales;

    @GetMapping
    public Result<PageResult<AfterSale>> list(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(name = "page_size", defaultValue = "10") int pageSize) {
        return Result.ok(afterSales.adminList(status, page, pageSize));
    }

    @PostMapping("/{id}/resolve")
    public Result<AfterSale> resolve(@PathVariable long id, @RequestBody ResolveAfterSale request) {
        return Result.ok(afterSales.resolve(id, request.status()));
    }

    public record ResolveAfterSale(String status) {
    }
}
