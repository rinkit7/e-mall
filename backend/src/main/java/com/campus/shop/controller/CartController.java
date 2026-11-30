package com.campus.shop.controller;

import com.campus.shop.common.Result;
import com.campus.shop.security.UserContext;
import com.campus.shop.service.CartService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/cart/items")
@RequiredArgsConstructor
public class CartController {

    private final CartService cart;

    @GetMapping
    public Result<List<CartService.Item>> list() {
        return Result.ok(cart.list(UserContext.getUserId()));
    }

    @PostMapping
    public Result<CartService.Item> add(@Valid @RequestBody AddItem request) {
        return Result.ok(cart.add(UserContext.getUserId(), request.productId(), request.quantity()));
    }

    @PutMapping("/{cartItemId}")
    public Result<CartService.Item> update(@PathVariable long cartItemId,
                                           @Valid @RequestBody UpdateItem request) {
        return Result.ok(cart.changeQuantity(UserContext.getUserId(), cartItemId, request.quantity()));
    }

    @DeleteMapping("/{cartItemId}")
    public Result<Void> delete(@PathVariable long cartItemId) {
        cart.remove(UserContext.getUserId(), cartItemId);
        return Result.ok(null);
    }

    public record AddItem(@NotNull @Positive Long productId,
                          @NotNull @Positive @Max(CartService.MAX_QUANTITY) Integer quantity) {
    }

    public record UpdateItem(@NotNull @Positive @Max(CartService.MAX_QUANTITY) Integer quantity) {
    }
}
