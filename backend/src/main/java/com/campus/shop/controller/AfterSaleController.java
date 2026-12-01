package com.campus.shop.controller;

import com.campus.shop.common.PageResult;
import com.campus.shop.common.Result;
import com.campus.shop.dto.OrderResponse.AfterSale;
import com.campus.shop.security.UserContext;
import com.campus.shop.service.AfterSaleService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/after-sales")
@RequiredArgsConstructor
public class AfterSaleController {

    private final AfterSaleService afterSales;

    @PostMapping
    public Result<AfterSale> apply(@Valid @RequestBody ApplyAfterSale request) {
        return Result.ok(afterSales.apply(UserContext.getUserId(), request.orderId(), request.reason()));
    }

    @GetMapping
    public Result<PageResult<AfterSale>> list(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(name = "page_size", defaultValue = "10") int pageSize) {
        return Result.ok(afterSales.list(UserContext.getUserId(), page, pageSize));
    }

    @GetMapping("/{id}")
    public Result<AfterSale> detail(@PathVariable long id) {
        return Result.ok(afterSales.detail(UserContext.getUserId(), id));
    }

    public record ApplyAfterSale(
            @NotNull(message = "请选择订单") @Positive(message = "订单 ID 必须是正整数") Long orderId,
            @NotBlank(message = "请填写申请理由") @Size(max = 500, message = "申请理由不能超过 500 个字符")
            String reason) {

        public ApplyAfterSale {
            reason = reason == null ? null : reason.strip();
        }
    }
}
