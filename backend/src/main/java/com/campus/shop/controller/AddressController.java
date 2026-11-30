package com.campus.shop.controller;

import com.campus.shop.common.Result;
import com.campus.shop.dto.Dtos;
import com.campus.shop.security.UserContext;
import com.campus.shop.service.AddressService;
import jakarta.validation.Valid;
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
@RequestMapping("/api/v1/users/me/addresses")
@RequiredArgsConstructor
public class AddressController {

    private final AddressService addressService;

    @GetMapping
    public Result<List<Dtos.AddressVO>> list() {
        return Result.ok(addressService.list(UserContext.getUserId()));
    }

    @PostMapping
    public Result<Dtos.AddressVO> create(@Valid @RequestBody Dtos.AddressRequest request) {
        return Result.ok(addressService.create(UserContext.getUserId(), request));
    }

    @PutMapping("/{id}")
    public Result<Dtos.AddressVO> update(@PathVariable Long id,
                                         @Valid @RequestBody Dtos.AddressRequest request) {
        return Result.ok(addressService.update(UserContext.getUserId(), id, request));
    }

    @DeleteMapping("/{id}")
    public Result<Void> delete(@PathVariable Long id) {
        addressService.delete(UserContext.getUserId(), id);
        return Result.ok(null);
    }

    @PutMapping("/{id}/default")
    public Result<Dtos.AddressVO> setDefault(@PathVariable Long id) {
        return Result.ok(addressService.setDefault(UserContext.getUserId(), id));
    }
}
