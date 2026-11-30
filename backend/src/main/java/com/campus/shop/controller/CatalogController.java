package com.campus.shop.controller;

import com.campus.shop.common.PageResult;
import com.campus.shop.common.Result;
import com.campus.shop.dto.Dtos;
import com.campus.shop.service.CategoryService;
import com.campus.shop.service.ProductService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class CatalogController {

    private final CategoryService categoryService;
    private final ProductService productService;

    @GetMapping("/categories")
    public Result<List<Dtos.CategoryVO>> categories() {
        return Result.ok(categoryService.tree(true));
    }

    @GetMapping("/products")
    public Result<PageResult<Dtos.ProductListVO>> products(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(name = "page_size", defaultValue = "10") int pageSize,
            @RequestParam(name = "category_id", required = false) Long categoryId,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String sort) {
        return Result.ok(productService.page(page, pageSize, categoryId, keyword, sort));
    }

    @GetMapping("/products/{id}")
    public Result<Dtos.ProductDetailVO> detail(@PathVariable Long id) {
        return Result.ok(productService.detail(id));
    }
}
