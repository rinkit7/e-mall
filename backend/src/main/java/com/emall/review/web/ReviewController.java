package com.emall.review.web;

import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.emall.common.ApiResponse;
import com.emall.review.service.ReviewService;

/**
 * 商品评价接口（B 契约 4.1 提交评价、4.2 查询商品评价）。
 * 接口 2 为公开只读；接口 1 的登录态由 CurrentUserProvider 提供（认证替身见 B 契约 2.2）。
 */
@RestController
@Profile("mysql")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    /** 提交评价：为一笔本人已完成订单的明细发表一条评价，一条明细只能评价一次。 */
    @PostMapping("/api/order-items/{orderItemId}/review")
    public ResponseEntity<ApiResponse<ReviewDetailResponse>> submitReview(
            @PathVariable long orderItemId,
            @RequestBody(required = false) SubmitReviewRequest request) {
        SubmitReviewRequest body = request == null ? new SubmitReviewRequest(null, null) : request;
        ReviewDetailResponse data = reviewService.submitReview(orderItemId, body);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(data));
    }

    /** 查询商品评价：分页查看某商品的全部评价，供商品详情页展示，未登录可查。 */
    @GetMapping("/api/products/{productId}/reviews")
    public ApiResponse<ProductReviewPageResponse> listProductReviews(
            @PathVariable long productId,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer pageSize,
            @RequestParam(required = false) Integer rating) {
        return ApiResponse.ok(reviewService.listProductReviews(productId, page, pageSize, rating));
    }
}
