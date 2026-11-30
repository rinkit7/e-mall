package com.emall.review.service;

import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.emall.common.ApiException;
import com.emall.review.service.port.OrderReader.OrderReviewInfo;
import com.emall.review.support.TestDoubles.FakeCurrentUserProvider;
import com.emall.review.support.TestDoubles.FakeOrderReader;
import com.emall.review.support.TestDoubles.FakeProductReader;
import com.emall.review.support.TestDoubles.FakeUserReader;
import com.emall.review.support.TestDoubles.InMemoryReviewRepository;
import com.emall.review.web.ReviewDetailResponse;
import com.emall.review.web.SubmitReviewRequest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 提交评价的自测：按 B 契约 4.1 的校验顺序逐场景覆盖，期望码与契约错误场景一一对应。 */
class ReviewServiceSubmitTest {

    private static final OrderReviewInfo COMPLETED_ITEM_OF_XIAOHONG = new OrderReviewInfo(
            2L, "EM202611210002", 2L, "COMPLETED", 2L, "B5 笔记本 3 本装");
    private static final OrderReviewInfo PENDING_PAYMENT_ITEM_OF_XIAOMING = new OrderReviewInfo(
            1L, "EM202611200001", 1L, "PENDING_PAYMENT", 1L, "中性笔 12 支装");

    private static final int CODE_PARAM_INVALID = 40001;
    private static final int CODE_UNAUTHENTICATED = 40101;
    private static final int CODE_NOT_FOUND = 40401;
    private static final int CODE_ORDER_NOT_REVIEWABLE = 40902;
    private static final int CODE_DUPLICATE_REVIEW = 40901;

    private FakeCurrentUserProvider currentUser;
    private FakeOrderReader orderReader;
    private FakeUserReader userReader;
    private InMemoryReviewRepository reviewRepository;
    private ReviewService reviewService;

    @BeforeEach
    void setUp() {
        currentUser = new FakeCurrentUserProvider();
        orderReader = new FakeOrderReader();
        orderReader.put(1L, PENDING_PAYMENT_ITEM_OF_XIAOMING);
        orderReader.put(3L, COMPLETED_ITEM_OF_XIAOHONG);
        FakeProductReader productReader = new FakeProductReader();
        userReader = new FakeUserReader();
        userReader.put(1L, "小明");
        userReader.put(2L, "小红");
        reviewRepository = new InMemoryReviewRepository(orderReader, Map.of(1L, "小明", 2L, "小红"));
        reviewService = new ReviewService(Optional.of(currentUser), orderReader, productReader, userReader, reviewRepository);
    }

    @Test
    void submitsReviewForOwnCompletedOrder() {
        currentUser.login(2L);

        ReviewDetailResponse response = reviewService.submitReview(3L, new SubmitReviewRequest(5, "笔记本纸质顺滑，好评！"));

        assertThat(response.reviewId()).isEqualTo(1L);
        assertThat(response.orderItemId()).isEqualTo(3L);
        assertThat(response.orderId()).isEqualTo(2L);
        assertThat(response.orderNo()).isEqualTo("EM202611210002");
        assertThat(response.productId()).isEqualTo(2L);
        assertThat(response.productName()).isEqualTo("B5 笔记本 3 本装");
        assertThat(response.authorUserId()).isEqualTo(2L);
        assertThat(response.authorDisplayName()).isEqualTo("小红");
        assertThat(response.rating()).isEqualTo(5);
        assertThat(response.content()).isEqualTo("笔记本纸质顺滑，好评！");
        assertThat(response.createdAt()).isNotNull();
        assertThat(reviewRepository.existsByOrderItemId(3L)).isTrue();
    }

    @Test
    void rejectsForeignItemWithNotFound() {
        currentUser.login(1L);

        assertThatThrownBy(() -> reviewService.submitReview(3L, new SubmitReviewRequest(5, "小红订单的评价")))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(CODE_NOT_FOUND));
        assertThat(reviewRepository.existsByOrderItemId(3L)).isFalse();
    }

    @Test
    void rejectsMissingItemWithSameNotFoundCode() {
        currentUser.login(2L);

        assertThatThrownBy(() -> reviewService.submitReview(999L, new SubmitReviewRequest(5, "不存在的明细")))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(CODE_NOT_FOUND));
    }

    @Test
    void rejectsOrderNotCompleted() {
        currentUser.login(1L);
        Stream.of("PENDING_PAYMENT", "PENDING_SHIPMENT", "PENDING_RECEIPT", "CANCELLED").forEach(status ->
                assertThatThrownBy(() -> reviewService.submitReview(itemOfStatus(status), new SubmitReviewRequest(4, "未完成订单")))
                        .isInstanceOfSatisfying(ApiException.class, exception ->
                                assertThat(exception.getCode()).isEqualTo(CODE_ORDER_NOT_REVIEWABLE)));
    }

    @Test
    void rejectsDuplicateReview() {
        currentUser.login(2L);
        reviewService.submitReview(3L, new SubmitReviewRequest(5, "第一次评价"));

        assertThatThrownBy(() -> reviewService.submitReview(3L, new SubmitReviewRequest(4, "第二次评价")))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(CODE_DUPLICATE_REVIEW));
    }

    @Test
    void mapsUniqueKeyConflictToDuplicateReview() {
        currentUser.login(2L);
        reviewRepository.markConflictOnNextInsert();

        assertThatThrownBy(() -> reviewService.submitReview(3L, new SubmitReviewRequest(5, "并发重复提交")))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(CODE_DUPLICATE_REVIEW));
    }

    @Test
    void validatesRatingBeforeExistenceAndOwnership() {
        currentUser.login(2L);

        // 参数校验先于明细存在与归属检查（契约 v0.2 校验顺序场景 2 先于场景 3）。
        Stream.of(0, 6, null).forEach(rating ->
                assertThatThrownBy(() -> reviewService.submitReview(999L, new SubmitReviewRequest(rating, "合法正文")))
                        .isInstanceOfSatisfying(ApiException.class, exception ->
                                assertThat(exception.getCode()).isEqualTo(CODE_PARAM_INVALID)));
    }

    @Test
    void validatesContentLength() {
        currentUser.login(2L);

        Stream.of(null, "   ", "差".repeat(501)).forEach(content ->
                assertThatThrownBy(() -> reviewService.submitReview(3L, new SubmitReviewRequest(5, content)))
                        .isInstanceOfSatisfying(ApiException.class, exception ->
                                assertThat(exception.getCode()).isEqualTo(CODE_PARAM_INVALID)));
        reviewService.submitReview(3L, new SubmitReviewRequest(1, "评".repeat(500)));
    }

    @Test
    void requiresLoginBeforeOtherChecks() {
        currentUser.logout();

        // 未登录最先返回（契约 v0.2 校验顺序场景 1），即使明细与参数都有问题。
        assertThatThrownBy(() -> reviewService.submitReview(999L, new SubmitReviewRequest(0, null)))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(CODE_UNAUTHENTICATED));
    }

    @Test
    void treatsMissingAuthProviderAsUnauthenticated() {
        // 常规配置不装配测试替身且正式认证未接入：受保护接口一律 401，不接受请求头伪造身份。
        ReviewService withoutProvider = new ReviewService(Optional.empty(), orderReader,
                new FakeProductReader(), userReader, reviewRepository);

        assertThatThrownBy(() -> withoutProvider.submitReview(3L, new SubmitReviewRequest(5, "常规配置")))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(CODE_UNAUTHENTICATED));
        assertThat(reviewRepository.existsByOrderItemId(3L)).isFalse();
    }

    @Test
    void failsBeforeWriteWhenAuthorIsUnknown() {
        // 登录用户拥有明细但用户记录缺失：作者解析失败必须发生在写入前，避免重试变成重复评价。
        FakeUserReader missingUser = new FakeUserReader();
        missingUser.put(1L, "小明");
        ReviewService withoutAuthor = new ReviewService(Optional.of(currentUser), orderReader,
                new FakeProductReader(), missingUser, reviewRepository);
        currentUser.login(2L);

        assertThatThrownBy(() -> withoutAuthor.submitReview(3L, new SubmitReviewRequest(5, "作者缺失")))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(CODE_UNAUTHENTICATED));
        assertThat(reviewRepository.existsByOrderItemId(3L)).isFalse();
    }

    /** 按给定状态登记一条小明的订单明细（状态口径待谢确认，草案枚举见 schema.sql）。 */
    private long itemOfStatus(String status) {
        long orderItemId = 10L;
        orderReader.put(orderItemId, new OrderReviewInfo(10L, "EM202611290001", 1L, status, 1L, "中性笔 12 支装"));
        return orderItemId;
    }
}
