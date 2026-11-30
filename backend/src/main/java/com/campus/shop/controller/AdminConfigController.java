package com.campus.shop.controller;

import com.campus.shop.common.Result;
import com.campus.shop.dto.Dtos;
import com.campus.shop.service.SysConfigService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/configs")
@RequiredArgsConstructor
public class AdminConfigController {

    private final SysConfigService sysConfigService;

    @GetMapping
    public Result<List<Dtos.AdminConfigVO>> list() {
        return Result.ok(sysConfigService.list());
    }

    @PutMapping("/{key}")
    public Result<Void> update(@PathVariable String key,
                               @Valid @RequestBody Dtos.ConfigUpdateRequest request) {
        sysConfigService.update(key, request.getValue());
        return Result.ok(null);
    }
}
