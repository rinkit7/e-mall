package com.campus.shop.controller;

import com.campus.shop.common.PageResult;
import com.campus.shop.common.Result;
import com.campus.shop.dto.OrderResponse;
import com.campus.shop.security.UserContext;
import com.campus.shop.service.OrderActionService;
import com.campus.shop.service.OrderQueryService;
import com.campus.shop.service.OrderService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orders;
    private final OrderQueryService queries;
    private final OrderActionService actions;

    @GetMapping
    public Result<PageResult<OrderResponse>> list(@RequestParam(required = false) String status,
                                                  @RequestParam(defaultValue = "1") int page,
                                                  @RequestParam(name = "page_size", defaultValue = "10") int pageSize) {
        return Result.ok(queries.list(UserContext.getUserId(), status, page, pageSize));
    }

    @GetMapping("/{id}")
    public Result<OrderResponse> detail(@PathVariable long id) {
        return Result.ok(queries.detail(UserContext.getUserId(), id));
    }

    @PostMapping
    public Result<OrderResponse> create(@Valid @RequestBody CreateOrder request) {
        return Result.ok(orders.create(UserContext.getUserId(), request.cartItemIds(), request.addressId()));
    }

    @PostMapping("/{id}/cancel")
    public Result<OrderResponse> cancel(@PathVariable long id) {
        return Result.ok(actions.cancel(UserContext.getUserId(), id));
    }

    @PostMapping("/{id}/pay")
    public Result<OrderResponse> pay(@PathVariable long id) {
        return Result.ok(actions.pay(UserContext.getUserId(), id));
    }

    @PostMapping("/{id}/receive")
    public Result<OrderResponse> receive(@PathVariable long id) {
        return Result.ok(actions.receive(UserContext.getUserId(), id));
    }

    public record CreateOrder(
            @NotEmpty(message = "请选择要下单的商品") List<@NotNull @Positive Long> cartItemIds,
            @NotNull(message = "请选择收货地址") @Positive(message = "请选择收货地址") Long addressId) {
    }
}
