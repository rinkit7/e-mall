package com.emall.recommendation.service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.emall.common.ApiException;
import com.emall.common.CurrentUserProvider;
import com.emall.recommendation.repository.RecommendationRepository;
import com.emall.recommendation.web.RecommendedProductResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 推荐服务单元测试：覆盖冷启动、购买/加购偏好、用户隔离、过滤规则、零值处理、去重、稳定性及边界校验。
 */
class RecommendationServiceTest {

    private static final Clock FIXED_CLOCK =
            Clock.fixed(Instant.parse("2026-12-01T00:00:00Z"), ZoneOffset.ofHours(8));

    private InMemoryRecommendationRepository repository;
    private MutableUserProvider currentUser;
    private RecommendationService service;

    @BeforeEach
    void setUp() {
        repository = new InMemoryRecommendationRepository();
        currentUser = new MutableUserProvider();
        service = new RecommendationService(Optional.of(currentUser), repository, FIXED_CLOCK);

        repository.categories.addAll(List.of(
                new RecommendationRepository.CategoryNode(1L, 0L, 1),
                new RecommendationRepository.CategoryNode(2L, 0L, 1),
                new RecommendationRepository.CategoryNode(11L, 1L, 1),
                new RecommendationRepository.CategoryNode(12L, 1L, 1)));

        repository.candidates.addAll(List.of(
                candidate(1L, "中性笔", 11L, 1299, 1599, 100, 128, "ON_SALE",
                        LocalDateTime.of(2026, 11, 20, 10, 0), 2L, 4.8),
                candidate(2L, "笔记本", 12L, 899, null, 50, 64, "ON_SALE",
                        LocalDateTime.of(2026, 11, 25, 10, 0), 1L, 5.0),
                candidate(3L, "蓝牙耳机", 2L, 12900, 15900, 20, 9, "ON_SALE",
                        LocalDateTime.of(2026, 11, 1, 10, 0), 0L, null),
                candidate(5L, "限定书签", 1L, 990, null, 1, 0, "ON_SALE",
                        LocalDateTime.of(2026, 11, 30, 10, 0), 0L, null)));
    }

    @Test
    void guestAndNewUserUsePopularColdStartStrategy() {
        currentUser.logout();
        List<RecommendedProductResponse> guestList = service.recommend(10);

        currentUser.login(99L);
        List<RecommendedProductResponse> newUserList = service.recommend(10);

        assertEquals(4, guestList.size());
        assertEquals(guestList, newUserList);
        assertEquals(1L, guestList.get(0).id());
        assertEquals("高评分商品", guestList.get(0).reason());
    }

    @Test
    void purchasePreferenceElevatesMatchingCategoryAndSetsReason() {
        currentUser.login(1L);
        repository.paidByUser.put(1L, Map.of(2L, 3L));

        List<RecommendedProductResponse> result = service.recommend(10);

        assertEquals(3L, result.get(0).id());
        assertEquals("根据你的购买偏好推荐", result.get(0).reason());
    }

    @Test
    void cartPreferenceElevatesMatchingCategoryAndSetsReason() {
        currentUser.login(2L);
        repository.cartByUser.put(2L, Map.of(12L, 4L));

        List<RecommendedProductResponse> result = service.recommend(10);

        assertEquals(2L, result.get(0).id());
        assertEquals("根据你的加购偏好推荐", result.get(0).reason());
    }

    @Test
    void isolatesRecommendationsAcrossUsers() {
        repository.paidByUser.put(1L, Map.of(2L, 5L));
        repository.paidByUser.put(2L, Map.of(12L, 5L));

        currentUser.login(1L);
        List<RecommendedProductResponse> user1 = service.recommend(10);

        currentUser.login(2L);
        List<RecommendedProductResponse> user2 = service.recommend(10);

        assertEquals(3L, user1.get(0).id());
        assertEquals(2L, user2.get(0).id());
        assertNotEquals(user1.get(0).id(), user2.get(0).id());
    }

    @Test
    void filtersOffSaleZeroStockAndDisabledCategoriesIncludingDisabledParents() {
        repository.categories.add(new RecommendationRepository.CategoryNode(90L, 0L, 0));
        repository.categories.add(new RecommendationRepository.CategoryNode(91L, 90L, 1));
        repository.categories.add(new RecommendationRepository.CategoryNode(92L, 1L, 0));

        repository.candidates.addAll(List.of(
                candidate(4L, "下架支架", 2L, 1990, null, 30, 999, "OFF_SALE",
                        LocalDateTime.of(2026, 11, 30, 10, 0), 5L, 5.0),
                candidate(6L, "售罄商品", 2L, 1990, null, 0, 999, "ON_SALE",
                        LocalDateTime.of(2026, 11, 30, 10, 0), 5L, 5.0),
                candidate(7L, "禁用父分类下商品", 91L, 1990, null, 10, 999, "ON_SALE",
                        LocalDateTime.of(2026, 11, 30, 10, 0), 5L, 5.0),
                candidate(8L, "禁用子分类下商品", 92L, 1990, null, 10, 999, "ON_SALE",
                        LocalDateTime.of(2026, 11, 30, 10, 0), 5L, 5.0)));

        List<RecommendedProductResponse> result = service.recommend(10);
        Set<Long> ids = new HashSet<>(result.stream().map(RecommendedProductResponse::id).toList());

        assertEquals(Set.of(1L, 2L, 3L, 5L), ids);
    }

    @Test
    void handlesAllZeroSalesAndZeroReviewsWithoutErrors() {
        repository.candidates.clear();
        repository.candidates.addAll(List.of(
                candidate(10L, "老新品", 1L, 500, null, 5, 0, "ON_SALE",
                        LocalDateTime.of(2026, 10, 1, 10, 0), 0L, null),
                candidate(11L, "今日新品", 1L, 500, null, 5, 0, "ON_SALE",
                        LocalDateTime.of(2026, 12, 1, 8, 0), 0L, null)));

        List<RecommendedProductResponse> result = service.recommend(10);

        assertEquals(2, result.size());
        assertEquals(11L, result.get(0).id());
        assertEquals("新品推荐", result.get(0).reason());
    }

    @Test
    void enforcesLimitBoundsAndReturnsActualCountWithoutFabrication() {
        assertEquals(2, service.recommend(2).size());
        assertEquals(4, service.recommend(50).size());
        assertEquals(4, service.recommend(null).size());

        ApiException zeroErr = assertThrows(ApiException.class, () -> service.recommend(0));
        assertEquals(40001, zeroErr.getCode());

        ApiException negativeErr = assertThrows(ApiException.class, () -> service.recommend(-1));
        assertEquals(40001, negativeErr.getCode());

        ApiException overErr = assertThrows(ApiException.class, () -> service.recommend(51));
        assertEquals(40001, overErr.getCode());
    }

    @Test
    void deduplicatesCandidatesAndKeepsDeterministicTieBreakOrder() {
        repository.candidates.clear();
        LocalDateTime sameTime = LocalDateTime.of(2026, 11, 20, 10, 0);
        repository.candidates.addAll(List.of(
                candidate(101L, "同分低销量", 1L, 1000, null, 10, 10, "ON_SALE", sameTime, 0L, null),
                candidate(102L, "同分高销量A", 1L, 1000, null, 10, 30, "ON_SALE", sameTime, 0L, null),
                candidate(103L, "同分高销量B", 1L, 1000, null, 10, 30, "ON_SALE", sameTime, 0L, null),
                candidate(102L, "同分高销量A", 1L, 1000, null, 10, 30, "ON_SALE", sameTime, 0L, null)));

        List<RecommendedProductResponse> firstRun = service.recommend(10);

        Collections.reverse(repository.candidates);
        List<RecommendedProductResponse> secondRun = service.recommend(10);

        assertEquals(3, firstRun.size());
        assertEquals(firstRun, secondRun);
        assertEquals(List.of(103L, 102L, 101L), firstRun.stream().map(RecommendedProductResponse::id).toList());
    }

    @Test
    void returnsEmptyListWhenCatalogOrEnabledCategoriesEmpty() {
        repository.candidates.clear();
        assertTrue(service.recommend(10).isEmpty());

        repository.categories.clear();
        assertTrue(service.recommend(10).isEmpty());
    }

    private static RecommendationRepository.CandidateProduct candidate(
            long id, String name, long categoryId, int priceCent, Integer originalPriceCent,
            int stockQuantity, int salesCount, String status, LocalDateTime createdAt,
            long reviewCount, Double avgRating) {
        return new RecommendationRepository.CandidateProduct(
                id, name, categoryId, null, priceCent, originalPriceCent,
                stockQuantity, salesCount, status, createdAt, reviewCount, avgRating);
    }

    private static final class MutableUserProvider implements CurrentUserProvider {
        private Long userId;

        void login(long id) {
            this.userId = id;
        }

        void logout() {
            this.userId = null;
        }

        @Override
        public Optional<Long> currentUserId() {
            return Optional.ofNullable(userId);
        }
    }

    private static final class InMemoryRecommendationRepository implements RecommendationRepository {
        final List<CategoryNode> categories = new ArrayList<>();
        final List<CandidateProduct> candidates = new ArrayList<>();
        final Map<Long, Map<Long, Long>> paidByUser = new HashMap<>();
        final Map<Long, Map<Long, Long>> cartByUser = new HashMap<>();

        @Override
        public List<CategoryNode> findAllCategories() {
            return categories;
        }

        @Override
        public List<CandidateProduct> findCandidateProducts(Set<Long> enabledCategoryIds) {
            return candidates.stream()
                    .filter(p -> enabledCategoryIds.contains(p.categoryId()))
                    .toList();
        }

        @Override
        public Map<Long, Long> findPaidCategoryQuantities(long userId) {
            return paidByUser.getOrDefault(userId, Map.of());
        }

        @Override
        public Map<Long, Long> findCartCategoryQuantities(long userId) {
            return cartByUser.getOrDefault(userId, Map.of());
        }
    }
}
