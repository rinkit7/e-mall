package com.emall.recommendation.web;

import java.util.List;

import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.emall.common.ApiResponse;
import com.emall.recommendation.service.RecommendationService;

/**
 * 商品智能推荐接口：支持游客热门推荐与登录用户个性化推荐。
 */
@RestController
@RequestMapping("/api/v1")
@Profile("mysql")
public class RecommendationController {

    private final RecommendationService recommendationService;

    public RecommendationController(RecommendationService recommendationService) {
        this.recommendationService = recommendationService;
    }

    @GetMapping("/recommendations")
    public ApiResponse<List<RecommendedProductResponse>> recommendations(
            @RequestParam(required = false) Integer limit) {
        return ApiResponse.ok(recommendationService.recommend(limit));
    }
}
