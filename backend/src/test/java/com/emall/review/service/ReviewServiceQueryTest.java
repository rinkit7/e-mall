package com.emall.review.service;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.emall.common.ApiException;
import com.emall.review.service.port.OrderReader.OrderReviewInfo;
import com.emall.review.support.TestDoubles.FakeCurrentUserProvider;
import com.emall.review.support.TestDoubles.FakeOrderReader;
import com.emall.review.support.TestDoubles.FakeProductReader;
import com.emall.review.support.TestDoubles.FakeUserReader;
import com.emall.review.support.TestDoubles.InMemoryReviewRepository;
import com.emall.review.web.ProductReviewPageResponse;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * 商品评价查询的自测（B 契约 4.2）：重点验证按评分筛选时 total/list 随筛选变化、
 * summary 保持该商品全部评价的全量口径，以及分页与排序语义。
 */
class ReviewServiceQueryTest {

    private FakeOrderReader orderReader;
    private InMemoryReviewRepository reviewRepository;
    private ReviewService reviewService;

    @BeforeEach
    void setUp() {
        FakeCurrentUserProvider currentUser = new FakeCurrentUserProvider();
        orderReader = new FakeOrderReader();
        FakeProductReader productReader = new FakeProductReader();
        productReader.add(101L);
        productReader.add(102L);
        FakeUserReader userReader = new FakeUserReader();
        userReader.put(1L, "小明");
        userReader.put(2L, "小红");
        reviewRepository = new InMemoryReviewRepository(orderReader, Map.of(1L, "小明", 2L, "小红"));
        reviewService = new ReviewService(Optional.of(currentUser), orderReader, productReader, userReader, reviewRepository);

        // 商品 101 有三条评价：5、4、4 分；其中两条同一时间发表，验证同时间按主键倒序。
        putItem(11L, 1L, 101L);
        putItem(12L, 2L, 101L);
        putItem(13L, 1L, 101L);
        insert(11L, 5, "2026-11-29 10:00:00");
        insert(12L, 4, "2026-11-29 11:00:00");
        insert(13L, 4, "2026-11-29 11:00:00");
    }

    @Test
    void listsAllReviewsWithFullSummary() {
        ProductReviewPageResponse response = reviewService.listProductReviews(101L, null, null, null);

        assertThat(response.page()).isEqualTo(1);
        assertThat(response.pageSize()).isEqualTo(10);
        assertThat(response.total()).isEqualTo(3);
        assertThat(response.pages()).isEqualTo(1);
        assertThat(response.summary().reviewCount()).isEqualTo(3);
        assertThat(response.summary().averageRating()).isEqualByComparingTo("4.3");
        assertThat(response.list()).extracting("rating").containsExactly(4, 4, 5);
        assertThat(response.list()).extracting("authorDisplayName").containsExactly("小明", "小红", "小明");
    }

    @Test
    void summaryStaysFullScopeWhenFilteringByRating() {
        ProductReviewPageResponse response = reviewService.listProductReviews(101L, null, null, 4);

        assertThat(response.total()).isEqualTo(2);
        assertThat(response.list()).extracting("rating").containsExactly(4, 4);
        // summary 不受评分筛选影响，始终按全部评价计算（契约 4.2）。
        assertThat(response.summary().reviewCount()).isEqualTo(3);
        assertThat(response.summary().averageRating()).isEqualByComparingTo("4.3");
    }

    @Test
    void paginatesWithPagesCount() {
        ProductReviewPageResponse firstPage = reviewService.listProductReviews(101L, 1, 2, null);
        assertThat(firstPage.total()).isEqualTo(3);
        assertThat(firstPage.pages()).isEqualTo(2);
        assertThat(firstPage.list()).hasSize(2);

        ProductReviewPageResponse lastPage = reviewService.listProductReviews(101L, 2, 2, null);
        assertThat(lastPage.list()).hasSize(1);

        // 页码超过总页数返回空列表，不视为错误。
        ProductReviewPageResponse beyond = reviewService.listProductReviews(101L, 3, 2, null);
        assertThat(beyond.list()).isEmpty();
        assertThat(beyond.total()).isEqualTo(3);
    }

    @Test
    void sortsByCreatedAtDescThenReviewIdDesc() {
        ProductReviewPageResponse response = reviewService.listProductReviews(101L, null, null, null);

        assertThat(response.list()).extracting("reviewId").containsExactly(3L, 2L, 1L);
    }

    @Test
    void emptyProductReturnsEmptyListWithoutAverage() {
        ProductReviewPageResponse response = reviewService.listProductReviews(102L, null, null, null);

        assertThat(response.total()).isZero();
        assertThat(response.pages()).isZero();
        assertThat(response.list()).isEmpty();
        assertThat(response.summary().reviewCount()).isZero();
        assertThat(response.summary().averageRating()).isNull();
    }

    @Test
    void rejectsInvalidPaginationParams() {
        assertThatThrownBy(() -> reviewService.listProductReviews(101L, 0, null, null))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(40001));
        assertThatThrownBy(() -> reviewService.listProductReviews(101L, null, 0, null))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(40001));
        // 上限 50（待郭确认）。
        assertThatThrownBy(() -> reviewService.listProductReviews(101L, null, 51, null))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(40001));
    }

    @Test
    void rejectsInvalidRatingFilter() {
        assertThatThrownBy(() -> reviewService.listProductReviews(101L, null, null, 0))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(40001));
        assertThatThrownBy(() -> reviewService.listProductReviews(101L, null, null, 6))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(40001));
    }

    @Test
    void rejectsUnknownProduct() {
        assertThatThrownBy(() -> reviewService.listProductReviews(999L, null, null, null))
                .isInstanceOfSatisfying(ApiException.class, exception ->
                        assertThat(exception.getCode()).isEqualTo(40401));
    }

    private void putItem(long orderItemId, long userId, long productId) {
        orderReader.put(orderItemId, new OrderReviewInfo(100L, "SO202611290001", userId, "COMPLETED",
                productId, "赣南脐橙 5kg 装"));
    }

    private void insert(long orderItemId, int rating, String createdAt) {
        reviewRepository.insert(new com.emall.review.repository.ReviewRepository.NewReview(
                orderItemId, rating, "评价正文", LocalDateTime.parse(createdAt.replace(" ", "T"))));
    }
}
