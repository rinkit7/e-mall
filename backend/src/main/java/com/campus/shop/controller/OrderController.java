package com.campus.shop.controller;

import com.campus.shop.common.Result;
import com.campus.shop.security.UserContext;
import com.campus.shop.service.OrderService;
import com.campus.shop.service.OrderService.CreatedOrder;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orders;

    @PostMapping
    public Result<CreatedOrder> create(@Valid @RequestBody CreateOrder request) {
        return Result.ok(orders.create(UserContext.getUserId(), request.cartItemIds(), request.addressId()));
    }

    public record CreateOrder(
            @NotEmpty(message = "请选择要下单的商品") List<@NotNull @Positive Long> cartItemIds,
            @NotNull(message = "请选择收货地址") @Positive(message = "请选择收货地址") Long addressId) {
    }
}
