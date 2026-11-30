package com.emall.review.support;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.dao.DuplicateKeyException;

import com.emall.review.repository.ReviewRepository;
import com.emall.common.CurrentUserProvider;
import com.emall.review.service.port.OrderReader;
import com.emall.review.service.port.OrderReader.OrderReviewInfo;
import com.emall.review.service.port.ProductReader;
import com.emall.review.service.port.UserReader;

/**
 * 服务与控制器自测用的测试替身：内存实现各端口，语义对齐 JdbcReviewRepository
 * 的约定（按发表时间倒序、同时间按主键倒序、评分筛选、LIMIT/OFFSET、唯一键冲突）。
 * 真库行为在联调时用种子数据核对。
 */
public final class TestDoubles {

    private TestDoubles() {
    }

    /** 可设定登录用户的认证替身，对应请求头 X-Mock-User-Id 的效果。 */
    public static final class FakeCurrentUserProvider implements CurrentUserProvider {

        private Optional<Long> userId = Optional.empty();

        public void login(long userId) {
            this.userId = Optional.of(userId);
        }

        public void logout() {
            this.userId = Optional.empty();
        }

        @Override
        public Optional<Long> currentUserId() {
            return userId;
        }
    }

    /** orderItemId 到明细与所属订单的映射。 */
    public static final class FakeOrderReader implements OrderReader {

        private final Map<Long, OrderReviewInfo> items = new HashMap<>();

        public void put(long orderItemId, OrderReviewInfo info) {
            items.put(orderItemId, info);
        }

        @Override
        public Optional<OrderReviewInfo> findOrderItem(long orderItemId) {
            return Optional.ofNullable(items.get(orderItemId));
        }
    }

    public static final class FakeProductReader implements ProductReader {

        private final Set<Long> productIds = new HashSet<>();

        public void add(long productId) {
            productIds.add(productId);
        }

        @Override
        public boolean productExists(long productId) {
            return productIds.contains(productId);
        }
    }

    public static final class FakeUserReader implements UserReader {

        private final Map<Long, String> displayNames = new HashMap<>();

        public void put(long userId, String displayName) {
            displayNames.put(userId, displayName);
        }

        @Override
        public Optional<String> findDisplayName(long userId) {
            return Optional.ofNullable(displayNames.get(userId));
        }
    }

    /**
     * 内存评价仓储：作者与商品通过明细 → 订单推导（与真实 SQL 的 JOIN 路径一致），
     * conflictOnNextInsert 模拟 uk_review_order_item 唯一键冲突。
     */
    public static final class InMemoryReviewRepository implements ReviewRepository {

        private final AtomicLong sequence = new AtomicLong();
        private final List<StoredReview> rows = new ArrayList<>();
        private final OrderReader orderReader;
        private final Map<Long, String> displayNames;
        private boolean conflictOnNextInsert;

        public InMemoryReviewRepository(OrderReader orderReader, Map<Long, String> displayNames) {
            this.orderReader = orderReader;
            this.displayNames = displayNames;
        }

        public void markConflictOnNextInsert() {
            this.conflictOnNextInsert = true;
        }

        @Override
        public boolean existsByOrderItemId(long orderItemId) {
            return rows.stream().anyMatch(row -> row.orderItemId() == orderItemId);
        }

        @Override
        public long insert(NewReview newReview) {
            if (conflictOnNextInsert) {
                conflictOnNextInsert = false;
                throw new DuplicateKeyException("uk_review_order_item");
            }
            long reviewId = sequence.incrementAndGet();
            rows.add(new StoredReview(reviewId, newReview.orderItemId(), newReview.rating(),
                    newReview.content(), newReview.createdAt()));
            return reviewId;
        }

        @Override
        public long countByProductId(long productId, Integer rating) {
            return matching(productId, rating).size();
        }

        @Override
        public List<ReviewListItem> findByProductId(long productId, Integer rating, long offset, int limit) {
            return matching(productId, rating).stream()
                    .sorted(Comparator.comparing(StoredReview::createdAt).reversed()
                            .thenComparing(Comparator.comparingLong(StoredReview::reviewId).reversed()))
                    .skip(offset)
                    .limit(limit)
                    .map(row -> new ReviewListItem(row.reviewId(), row.rating(), row.content(),
                            displayNames.getOrDefault(authorOf(row.orderItemId()), null), row.createdAt()))
                    .toList();
        }

        @Override
        public ReviewSummary summarizeByProductId(long productId) {
            List<StoredReview> all = matching(productId, null);
            if (all.isEmpty()) {
                return new ReviewSummary(0, null);
            }
            double average = all.stream().mapToInt(StoredReview::rating).average().orElse(0);
            return new ReviewSummary(all.size(), BigDecimal.valueOf(average));
        }

        private List<StoredReview> matching(long productId, Integer rating) {
            return rows.stream()
                    .filter(row -> orderReader.findOrderItem(row.orderItemId())
                            .map(OrderReviewInfo::productId)
                            .map(id -> id == productId)
                            .orElse(false))
                    .filter(row -> rating == null || row.rating() == rating)
                    .toList();
        }

        private Long authorOf(long orderItemId) {
            return orderReader.findOrderItem(orderItemId).map(OrderReviewInfo::orderUserId).orElse(null);
        }

        private record StoredReview(long reviewId, long orderItemId, int rating, String content,
                                    LocalDateTime createdAt) {
        }
    }
}
