package com.emall.review.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import org.springframework.context.annotation.Profile;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

import com.emall.common.ApiException;
import com.emall.common.CurrentUserProvider;
import com.emall.review.repository.ReviewRepository;
import com.emall.review.service.port.OrderReader;
import com.emall.review.service.port.OrderReader.OrderReviewInfo;
import com.emall.review.service.port.ProductReader;
import com.emall.review.service.port.UserReader;
import com.emall.review.web.ProductReviewPageResponse;
import com.emall.review.web.ProductReviewPageResponse.ReviewListItemResponse;
import com.emall.review.web.ProductReviewPageResponse.ReviewSummaryResponse;
import com.emall.review.web.ReviewDetailResponse;
import com.emall.review.web.SubmitReviewRequest;

/**
 * 商品评价服务：提交校验顺序与查询口径按 B 契约 4.1/4.2 实现。
 * 认证与订单状态两个外部依赖通过端口隔离：认证端口为共用的
 * {@code com.emall.common.CurrentUserProvider}（替身由 emall.auth.mock.enabled 门控），
 * 订单状态端口见 {@link OrderReader} 的最终接入点说明。
 * 常规配置不装配替身时当前用户为空，受保护接口一律按未登录处理。
 */
@Service
@Profile("mysql")
public class ReviewService {

    /** 评价资格的订单状态口径（草案值）。正式口径由谢确认，如改为 received_at 非空或售后限制，只需调整此判定。 */
    private static final String REVIEWABLE_ORDER_STATUS = "COMPLETED";

    /** 分页上限（B 契约 2.4，待郭确认）。 */
    private static final int MAX_PAGE_SIZE = 50;

    /** 明细不存在与明细非本人的统一提示，避免暴露他人明细的存在性。 */
    private static final String ITEM_NOT_FOUND_MESSAGE = "订单明细不存在或不属于当前用户";

    private static final int DEFAULT_PAGE = 1;
    private static final int DEFAULT_PAGE_SIZE = 10;
    private static final ZoneOffset REVIEW_OFFSET = ZoneOffset.ofHours(8);

    private final Optional<CurrentUserProvider> currentUserProvider;
    private final OrderReader orderReader;
    private final ProductReader productReader;
    private final UserReader userReader;
    private final ReviewRepository reviewRepository;

    public ReviewService(Optional<CurrentUserProvider> currentUserProvider, OrderReader orderReader,
                         ProductReader productReader, UserReader userReader, ReviewRepository reviewRepository) {
        this.currentUserProvider = currentUserProvider;
        this.orderReader = orderReader;
        this.productReader = productReader;
        this.userReader = userReader;
        this.reviewRepository = reviewRepository;
    }

    /**
     * 提交评价（B 契约 4.1）。校验顺序：认证 → 参数 → 明细存在与归属 → 评价资格 → 重复。
     * 归属判断按订单明细与当前用户：他人的明细与不存在的明细统一返回 404/40401，
     * 不向外暴露他人订单明细的存在性。
     */
    public ReviewDetailResponse submitReview(long orderItemId, SubmitReviewRequest request) {
        long userId = currentUserProvider
                .map(CurrentUserProvider::requireUserId)
                .orElseThrow(ApiException::unauthorized);

        Integer rating = request.rating();
        String content = request.content();
        if (rating == null || rating < 1 || rating > 5) {
            throw ApiException.badRequest("评分需为 1-5 的整数");
        }
        if (content == null || content.isBlank() || content.length() > 500) {
            throw ApiException.badRequest("评价正文需为 1-500 字符");
        }

        OrderReviewInfo item = orderReader.findOrderItem(orderItemId)
                .orElseThrow(() -> ApiException.notFound(ITEM_NOT_FOUND_MESSAGE));
        if (item.orderUserId() != userId) {
            // 与消息接口的隔离口径一致：他人明细按不存在处理，统一 404/40401。
            throw ApiException.notFound(ITEM_NOT_FOUND_MESSAGE);
        }
        if (!REVIEWABLE_ORDER_STATUS.equals(item.orderStatus())) {
            throw ApiException.orderNotReviewable();
        }
        if (reviewRepository.existsByOrderItemId(orderItemId)) {
            throw ApiException.duplicateReview();
        }

        // 作者展示名在写入前解析：若用户缺失直接失败，不产生"记录已保存但响应报错"的中间状态。
        String authorDisplayName = userReader.findDisplayName(userId)
                .orElseThrow(ApiException::unauthorized);

        // MySQL DATETIME 按 +08:00 写入，精度与 API 响应统一到秒。
        LocalDateTime createdAt = LocalDateTime.now(REVIEW_OFFSET).withNano(0);
        long reviewId;
        try {
            reviewId = reviewRepository.insert(new ReviewRepository.NewReview(orderItemId, rating, content, createdAt));
        } catch (DuplicateKeyException exception) {
            // 并发重复提交由 product_review.order_item_id 唯一键兜底，同样返回 400/40003。
            throw ApiException.duplicateReview();
        }

        return new ReviewDetailResponse(reviewId, orderItemId, item.orderId(), item.orderNo(),
                item.productId(), item.productName(), userId, authorDisplayName, rating, content, createdAt.atOffset(REVIEW_OFFSET));
    }

    /**
     * 查询商品评价（B 契约 4.2）：分页与评分筛选作用于 total 和 list，
     * summary 始终按该商品全部评价计算。
     */
    public ProductReviewPageResponse listProductReviews(long productId, Integer page, Integer pageSize, Integer rating) {
        int currentPage = page == null ? DEFAULT_PAGE : page;
        int currentPageSize = pageSize == null ? DEFAULT_PAGE_SIZE : pageSize;
        if (currentPage < 1 || currentPageSize < 1 || currentPageSize > MAX_PAGE_SIZE) {
            throw ApiException.badRequest("分页参数不合法");
        }
        if (rating != null && (rating < 1 || rating > 5)) {
            throw ApiException.badRequest("评分筛选需为 1-5 的整数");
        }
        if (!productReader.productExists(productId)) {
            throw ApiException.notFound("商品不存在");
        }

        long total = reviewRepository.countByProductId(productId, rating);
        ReviewRepository.ReviewSummary summary = reviewRepository.summarizeByProductId(productId);
        long offset = (long) (currentPage - 1) * currentPageSize;
        List<ReviewListItemResponse> list = reviewRepository
                .findByProductId(productId, rating, offset, currentPageSize).stream()
                .map(row -> new ReviewListItemResponse(row.reviewId(), productId, row.rating(),
                        row.content(), row.authorDisplayName(), row.createdAt().atOffset(REVIEW_OFFSET)))
                .toList();

        BigDecimal averageRating = summary.averageRating() == null
                ? null
                : summary.averageRating().setScale(1, RoundingMode.HALF_UP);
        return new ProductReviewPageResponse(currentPage, currentPageSize, total,
                new ReviewSummaryResponse(averageRating, summary.reviewCount()), list);
    }
}
