package com.emall.recommendation.service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.function.ToIntFunction;
import java.util.function.ToLongFunction;

/**
 * 轻量级加权混合推荐器。
 *
 * <p>核心多策略权重归一化与线性组合框架裁剪移植自开源项目
 * {@code Karnchoudhary-99/recommender-api}（MIT License），并针对商城场景补充候选去重
 * 与销量、主键二级稳定排序。
 */
public final class HybridRecommender<C, I> {

    private static final double SCORE_PRECISION = 1_000_000d;

    @FunctionalInterface
    public interface Scorer<C, I> {
        double score(C context, I item);
    }

    public record Weighted<C, I>(Scorer<C, I> scorer, double weight) {
    }

    public record ScoredItem<I>(I item, double score, int salesCount, long itemId)
            implements Comparable<ScoredItem<I>> {

        @Override
        public int compareTo(ScoredItem<I> other) {
            int scoreCmp = Long.compare(
                    Math.round(other.score * SCORE_PRECISION),
                    Math.round(this.score * SCORE_PRECISION));
            if (scoreCmp != 0) {
                return scoreCmp;
            }
            int salesCmp = Integer.compare(other.salesCount, this.salesCount);
            if (salesCmp != 0) {
                return salesCmp;
            }
            return Long.compare(other.itemId, this.itemId);
        }
    }

    private final List<Weighted<C, I>> components;

    public HybridRecommender(List<Weighted<C, I>> components) {
        if (components == null || components.isEmpty()) {
            throw new IllegalArgumentException("混合推荐器至少需要一个评分组件");
        }
        double total = 0.0;
        for (Weighted<C, I> component : components) {
            if (component == null || component.scorer() == null) {
                throw new IllegalArgumentException("评分组件不能为空");
            }
            double weight = component.weight();
            if (Double.isNaN(weight) || Double.isInfinite(weight) || weight < 0.0) {
                throw new IllegalArgumentException("组件权重必须为非负有限值");
            }
            total += weight;
        }
        if (total <= 0.0) {
            throw new IllegalArgumentException("组件权重总和必须大于 0");
        }
        List<Weighted<C, I>> normalized = new ArrayList<>(components.size());
        for (Weighted<C, I> component : components) {
            normalized.add(new Weighted<>(component.scorer(), component.weight() / total));
        }
        this.components = List.copyOf(normalized);
    }

    public double predict(C context, I item) {
        double score = 0.0;
        for (Weighted<C, I> component : components) {
            score += component.weight() * component.scorer().score(context, item);
        }
        return score;
    }

    public List<ScoredItem<I>> recommend(
            C context,
            Collection<I> candidates,
            ToIntFunction<I> salesExtractor,
            ToLongFunction<I> idExtractor,
            int limit) {
        if (candidates == null || candidates.isEmpty() || limit <= 0) {
            return List.of();
        }
        Set<Long> seenIds = new HashSet<>();
        List<ScoredItem<I>> scored = new ArrayList<>(candidates.size());
        for (I candidate : candidates) {
            if (candidate == null) {
                continue;
            }
            long id = idExtractor.applyAsLong(candidate);
            if (!seenIds.add(id)) {
                continue;
            }
            scored.add(new ScoredItem<>(
                    candidate,
                    predict(context, candidate),
                    salesExtractor.applyAsInt(candidate),
                    id));
        }
        scored.sort(null);
        int end = Math.min(limit, scored.size());
        return List.copyOf(scored.subList(0, end));
    }
}
