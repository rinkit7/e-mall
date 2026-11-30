package com.emall.recommendation.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import com.emall.common.ApiException;
import com.emall.common.CurrentUserProvider;
import com.emall.recommendation.repository.RecommendationRepository;
import com.emall.recommendation.repository.RecommendationRepository.CandidateProduct;
import com.emall.recommendation.repository.RecommendationRepository.CategoryNode;
import com.emall.recommendation.service.HybridRecommender.ScoredItem;
import com.emall.recommendation.service.HybridRecommender.Weighted;
import com.emall.recommendation.web.RecommendedProductResponse;

/**
 * 混合商品推荐服务：结合用户购买与加购偏好及商品销量、评价质量、上新时间进行评分排序，
 * 游客与无行为新用户自动退化为热门推荐。
 */
@Service
@Profile("mysql")
public class RecommendationService {

    public static final int DEFAULT_LIMIT = 10;
    public static final int MAX_LIMIT = 50;

    static final double WEIGHT_PURCHASE = 0.40;
    static final double WEIGHT_SALES = 0.25;
    static final double WEIGHT_CART = 0.20;
    static final double WEIGHT_REVIEW = 0.10;
    static final double WEIGHT_FRESHNESS = 0.05;

    static final double NEUTRAL_REVIEW_SCORE = 0.6;
    static final double FRESHNESS_WINDOW_DAYS = 30.0;
    private static final double HIGH_RATING_THRESHOLD = 4.5;

    private final Optional<CurrentUserProvider> currentUserProvider;
    private final RecommendationRepository repository;
    private final Clock clock;
    private final HybridRecommender<EvalContext, CandidateProduct> recommender;

    @Autowired
    public RecommendationService(Optional<CurrentUserProvider> currentUserProvider,
                                 RecommendationRepository repository) {
        this(currentUserProvider, repository, Clock.system(ZoneOffset.ofHours(8)));
    }

    public RecommendationService(Optional<CurrentUserProvider> currentUserProvider,
                                 RecommendationRepository repository,
                                 Clock clock) {
        this.currentUserProvider = currentUserProvider;
        this.repository = repository;
        this.clock = clock;
        this.recommender = new HybridRecommender<>(List.of(
                new Weighted<>(RecommendationService::purchaseScore, WEIGHT_PURCHASE),
                new Weighted<>(RecommendationService::salesScore, WEIGHT_SALES),
                new Weighted<>(RecommendationService::cartScore, WEIGHT_CART),
                new Weighted<>(RecommendationService::reviewScore, WEIGHT_REVIEW),
                new Weighted<>(RecommendationService::freshnessScore, WEIGHT_FRESHNESS)));
    }

    public List<RecommendedProductResponse> recommend(Integer rawLimit) {
        int limit = rawLimit == null ? DEFAULT_LIMIT : rawLimit;
        if (limit < 1 || limit > MAX_LIMIT) {
            throw ApiException.badRequest("推荐数量需在 1-50 之间");
        }

        Set<Long> enabledCategories = resolveEnabledCategories(repository.findAllCategories());
        if (enabledCategories.isEmpty()) {
            return List.of();
        }

        List<CandidateProduct> candidates = repository.findCandidateProducts(enabledCategories).stream()
                .filter(p -> p != null
                        && "ON_SALE".equals(p.status())
                        && p.stockQuantity() > 0
                        && enabledCategories.contains(p.categoryId()))
                .toList();
        if (candidates.isEmpty()) {
            return List.of();
        }

        Optional<Long> userId = currentUserProvider.flatMap(CurrentUserProvider::currentUserId);
        Map<Long, Long> paidCatQty = userId.map(repository::findPaidCategoryQuantities).orElse(Map.of());
        Map<Long, Long> cartCatQty = userId.map(repository::findCartCategoryQuantities).orElse(Map.of());

        long maxPaidQty = maxValue(paidCatQty);
        long maxCartQty = maxValue(cartCatQty);
        int maxSales = candidates.stream().mapToInt(CandidateProduct::salesCount).max().orElse(0);
        LocalDate today = LocalDate.now(clock);

        EvalContext context = new EvalContext(paidCatQty, maxPaidQty, cartCatQty, maxCartQty, maxSales, today);
        List<ScoredItem<CandidateProduct>> ranked = recommender.recommend(
                context,
                candidates,
                CandidateProduct::salesCount,
                CandidateProduct::id,
                limit);

        return ranked.stream()
                .map(scored -> toResponse(scored.item(), context))
                .toList();
    }

    static Set<Long> resolveEnabledCategories(List<CategoryNode> categories) {
        if (categories == null || categories.isEmpty()) {
            return Set.of();
        }
        Map<Long, List<CategoryNode>> childrenByParent = new HashMap<>();
        for (CategoryNode node : categories) {
            if (node != null && node.status() == 1) {
                childrenByParent.computeIfAbsent(node.parentId(), k -> new ArrayList<>()).add(node);
            }
        }
        Set<Long> enabled = new HashSet<>();
        Deque<Long> queue = new ArrayDeque<>();
        for (CategoryNode root : childrenByParent.getOrDefault(0L, List.of())) {
            if (enabled.add(root.id())) {
                queue.add(root.id());
            }
        }
        while (!queue.isEmpty()) {
            long currentId = queue.poll();
            for (CategoryNode child : childrenByParent.getOrDefault(currentId, List.of())) {
                if (enabled.add(child.id())) {
                    queue.add(child.id());
                }
            }
        }
        return enabled;
    }

    private static double purchaseScore(EvalContext ctx, CandidateProduct product) {
        if (ctx.maxPaidQty() <= 0) {
            return 0.0;
        }
        long qty = ctx.paidCatQty().getOrDefault(product.categoryId(), 0L);
        return qty / (double) ctx.maxPaidQty();
    }

    private static double salesScore(EvalContext ctx, CandidateProduct product) {
        if (ctx.maxSales() <= 0 || product.salesCount() <= 0) {
            return 0.0;
        }
        return product.salesCount() / (double) ctx.maxSales();
    }

    private static double cartScore(EvalContext ctx, CandidateProduct product) {
        if (ctx.maxCartQty() <= 0) {
            return 0.0;
        }
        long qty = ctx.cartCatQty().getOrDefault(product.categoryId(), 0L);
        return qty / (double) ctx.maxCartQty();
    }

    private static double reviewScore(EvalContext ctx, CandidateProduct product) {
        if (product.reviewCount() <= 0 || product.avgRating() == null) {
            return NEUTRAL_REVIEW_SCORE;
        }
        return Math.min(1.0, Math.max(0.0, product.avgRating() / 5.0));
    }

    private static double freshnessScore(EvalContext ctx, CandidateProduct product) {
        if (product.createdAt() == null) {
            return 0.0;
        }
        long days = Math.max(0L, ChronoUnit.DAYS.between(product.createdAt().toLocalDate(), ctx.today()));
        return Math.max(0.0, 1.0 - days / FRESHNESS_WINDOW_DAYS);
    }

    private static RecommendedProductResponse toResponse(CandidateProduct product, EvalContext ctx) {
        return new RecommendedProductResponse(
                product.id(),
                product.name(),
                product.categoryId(),
                product.coverUrl(),
                product.priceCent(),
                product.originalPriceCent(),
                product.stockQuantity(),
                product.salesCount(),
                product.status(),
                resolveReason(product, ctx));
    }

    private static String resolveReason(CandidateProduct product, EvalContext ctx) {
        double buy = purchaseScore(ctx, product);
        double cart = cartScore(ctx, product);
        if (buy > 0.0 && buy >= cart) {
            return "根据你的购买偏好推荐";
        }
        if (cart > 0.0) {
            return "根据你的加购偏好推荐";
        }
        if (product.reviewCount() > 0 && product.avgRating() != null && product.avgRating() >= HIGH_RATING_THRESHOLD) {
            return "高评分商品";
        }
        if (product.salesCount() > 0) {
            return "热门商品";
        }
        return "新品推荐";
    }

    private static long maxValue(Map<Long, Long> map) {
        long max = 0L;
        for (long value : map.values()) {
            if (value > max) {
                max = value;
            }
        }
        return max;
    }

    private record EvalContext(
            Map<Long, Long> paidCatQty,
            long maxPaidQty,
            Map<Long, Long> cartCatQty,
            long maxCartQty,
            int maxSales,
            LocalDate today) {
    }
}
