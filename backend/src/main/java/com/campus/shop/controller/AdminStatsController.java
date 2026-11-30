package com.campus.shop.controller;

import com.campus.shop.common.Result;
import com.campus.shop.dto.Dtos;
import com.campus.shop.service.StatsService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/stats")
@RequiredArgsConstructor
public class AdminStatsController {

    private final StatsService statsService;

    @GetMapping("/overview")
    public Result<Dtos.OverviewVO> overview() {
        return Result.ok(statsService.overview());
    }

    @GetMapping("/categories")
    public Result<List<Dtos.CategoryStatVO>> categories() {
        return Result.ok(statsService.categoryStats());
    }
}
