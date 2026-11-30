package com.emall.recommendation.repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 商品推荐数据访问端口。
 */
public interface RecommendationRepository {

    record CategoryNode(long id, long parentId, int status) {
    }

    record CandidateProduct(
            long id,
            String name,
            long categoryId,
            String coverUrl,
            int priceCent,
            Integer originalPriceCent,
            int stockQuantity,
            int salesCount,
            String status,
            LocalDateTime createdAt,
            long reviewCount,
            Double avgRating) {
    }

    List<CategoryNode> findAllCategories();

    List<CandidateProduct> findCandidateProducts(Set<Long> enabledCategoryIds);

    Map<Long, Long> findPaidCategoryQuantities(long userId);

    Map<Long, Long> findCartCategoryQuantities(long userId);
}
