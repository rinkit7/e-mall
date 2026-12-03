<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CoverThumb from '@/components/CoverThumb.vue'
import RatingStars from '@/components/RatingStars.vue'
import EmptyState from '@/components/EmptyState.vue'
import AddToCartButton from '@/components/AddToCartButton.vue'
import { fetchProductDetail } from '@/api/product'
import { listProductReviews } from '@/api/review'
import {
  CART_QUANTITY_MAX,
  formatCent,
  hasOriginalPrice,
  isSoldOut,
  PAGE_SIZE_DEFAULT,
  PRODUCT_STATUS
} from '@/config/api'
import { useToast } from '@/composables/useToast'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const productId = Number(route.params.id)
const product = ref(null)
const loading = ref(false)
const quantity = ref(1)

/* ------- 评价（契约 4.2，公开只读） ------- */
const reviews = ref([])
const summary = ref({ average_rating: 0, review_count: 0 })
const reviewTotal = ref(0)
const reviewPage = ref(1)
const reviewRating = ref(0)
const reviewing = ref(false)

const offSale = computed(() => product.value?.status === PRODUCT_STATUS.OFF_SALE)
const soldOut = computed(() => (product.value ? isSoldOut(product.value) : false))
const maxQuantity = computed(() => Math.min(CART_QUANTITY_MAX, product.value?.stock_quantity ?? 0))
const canBuy = computed(() => !offSale.value && !soldOut.value)
const subtotalCent = computed(() => (product.value ? product.value.price_cent * quantity.value : 0))
const savedCent = computed(() => {
  if (!product.value || !hasOriginalPrice(product.value)) return 0
  return product.value.original_price_cent - product.value.price_cent
})
const discountPercent = computed(() => {
  if (!product.value || !hasOriginalPrice(product.value)) return 0
  return Math.round((savedCent.value / product.value.original_price_cent) * 100)
})

async function loadProduct() {
  loading.value = true
  try {
    product.value = await fetchProductDetail(productId)
  } catch (error) {
    toast.error(error?.message || '商品不存在')
  } finally {
    loading.value = false
  }
}

async function loadReviews(reset = false) {
  reviewing.value = true
  try {
    if (reset) {
      reviewPage.value = 1
      reviews.value = []
    }
    const data = await listProductReviews(productId, {
      page: reviewPage.value,
      page_size: PAGE_SIZE_DEFAULT,
      rating: reviewRating.value || undefined
    })
    reviews.value = reset ? data.list : [...reviews.value, ...data.list]
    reviewTotal.value = data.total
    // summary 始终是全量口径，不随 rating 过滤变化
    summary.value = data.summary
  } catch (error) {
    toast.error(error?.message || '评价加载失败')
  } finally {
    reviewing.value = false
  }
}

function filterByRating(rating) {
  reviewRating.value = reviewRating.value === rating ? 0 : rating
  loadReviews(true)
}

function loadMoreReviews() {
  reviewPage.value += 1
  loadReviews()
}

function step(delta) {
  quantity.value = Math.max(1, Math.min(maxQuantity.value, quantity.value + delta))
}

function scrollToReviews() {
  document.getElementById('product-reviews')?.scrollIntoView({ behavior: 'smooth' })
}

onMounted(async () => {
  await loadProduct()
  if (product.value) await loadReviews(true)
})
</script>

<template>
  <div class="page product-page">
    <nav class="breadcrumb" aria-label="商品导航路径">
      <button class="back-btn" type="button" @click="router.back()">← 返回</button>
      <span class="breadcrumb__sep" aria-hidden="true">/</span>
      <RouterLink to="/" class="breadcrumb__link">首页</RouterLink>
      <span class="breadcrumb__sep" aria-hidden="true">/</span>
      <RouterLink to="/category" class="breadcrumb__link">商品分类</RouterLink>
      <template v-if="product">
        <span class="breadcrumb__sep" aria-hidden="true">/</span>
        <span class="breadcrumb__current">{{ product.name }}</span>
      </template>
    </nav>

    <section v-if="product" class="product-showcase">
      <!-- 左侧：视觉画廊 + 校园保障条 -->
      <div class="showcase-media">
        <div class="detail-stage">
          <div class="detail-photo">
            <CoverThumb :url="product.cover_url" fluid />
          </div>
          <span v-if="offSale" class="stage-pill stage-pill--muted">已下架</span>
          <span v-else-if="soldOut" class="stage-pill stage-pill--warn">已售罄</span>
          <span v-else-if="discountPercent >= 10" class="stage-pill stage-pill--deal">
            限时直降 {{ discountPercent }}%
          </span>
        </div>

        <div class="service-strip" aria-label="校园购物保障">
          <div class="service-item">
            <span class="service-item__dot" style="background: #1a73e8" />
            <div>
              <strong>校内驿站直达</strong>
              <span>宿舍楼下便捷取件</span>
            </div>
          </div>
          <div class="service-item">
            <span class="service-item__dot" style="background: #137333" />
            <div>
              <strong>学生严选正品</strong>
              <span>透明价格无隐形加价</span>
            </div>
          </div>
          <div class="service-item">
            <span class="service-item__dot" style="background: #fbbc05" />
            <div>
              <strong>7 天无忧售后</strong>
              <span>订单页一键申请退款</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 右侧：购买决策面板 -->
      <div class="showcase-console">
        <div class="detail-badges">
          <span v-if="offSale" class="tag tag--off">已下架</span>
          <span v-else-if="soldOut" class="tag tag--warn">已售罄</span>
          <span v-else class="tag tag--on">现货在售</span>

          <button
            v-if="summary.review_count > 0 && summary.average_rating != null"
            type="button"
            class="rating-pill"
            @click="scrollToReviews"
          >
            <span class="rating-pill__star">★</span>
            <span>{{ summary.average_rating }}</span>
            <span class="rating-pill__count">({{ summary.review_count }} 条评价)</span>
          </button>
          <span v-if="product.sales_count" class="muted">已售 {{ product.sales_count }} 件</span>
        </div>

        <h1 class="detail-name">{{ product.name }}</h1>

        <div class="price-block">
          <div class="price-block__main">
            <span class="price-block__symbol">¥</span>
            <span class="detail-price">{{ formatCent(product.price_cent) }}</span>
          </div>
          <del v-if="hasOriginalPrice(product)" class="price-block__origin">
            ¥{{ formatCent(product.original_price_cent) }}
          </del>
          <span v-if="savedCent > 0" class="price-block__save">
            立省 ¥{{ formatCent(savedCent) }}
          </span>
        </div>

        <div class="desc-card">
          <div class="desc-card__label">商品简介</div>
          <!-- 朱 B3：description 为后端已做 XSS 白名单过滤的 HTML 片段 -->
          <div v-if="product.description" class="detail-desc" v-html="product.description" />
          <p v-else class="detail-desc">暂无商品描述</p>
        </div>

        <div class="purchase-box">
          <div class="detail-buy">
            <div class="detail-buy__left">
              <label>购买数量</label>
              <span class="stock-hint">库存 {{ product.stock_quantity }} 件</span>
            </div>
            <div class="stepper">
              <button
                type="button"
                aria-label="减少购买数量"
                :disabled="!canBuy || quantity <= 1"
                @click="step(-1)"
              >
                −
              </button>
              <span>{{ quantity }}</span>
              <button
                type="button"
                aria-label="增加购买数量"
                :disabled="!canBuy || quantity >= maxQuantity"
                @click="step(1)"
              >
                ＋
              </button>
            </div>
          </div>

          <div v-if="canBuy" class="subtotal-row">
            <span class="muted">已选 {{ quantity }} 件 · 校内免配送费</span>
            <span class="subtotal-row__val">小计 <strong>¥{{ formatCent(subtotalCent) }}</strong></span>
          </div>

          <div class="detail-actions">
            <AddToCartButton :product="product" :quantity="quantity" variant="primary" />
            <RouterLink class="btn btn--plain detail-cart-link" to="/cart">查看购物车</RouterLink>
          </div>
        </div>
      </div>
    </section>

    <div v-else-if="loading" class="loading-box" role="status">正在加载商品信息…</div>
    <EmptyState v-else text="商品暂不可查看">
      <RouterLink to="/category" class="btn btn--primary btn--sm">浏览其他商品</RouterLink>
    </EmptyState>

    <!-- 商品评价区 -->
    <section v-if="product" id="product-reviews" class="reviews-card">
      <div class="reviews-head">
        <div class="reviews-overview">
          <div class="reviews-score">
            {{
              summary.review_count > 0 && summary.average_rating != null
                ? summary.average_rating
                : '—'
            }}
          </div>
          <div>
            <h2>商品评价</h2>
            <div class="reviews-summary">
              <RatingStars
                v-if="summary.review_count > 0 && summary.average_rating != null"
                :model-value="Math.round(summary.average_rating)"
                readonly
                :size="14"
              />
              <span class="muted">
                {{
                  summary.review_count > 0 && summary.average_rating != null
                    ? `共 ${summary.review_count} 条评价 · 平均 ${summary.average_rating} 分`
                    : `${summary.review_count || 0} 条 · 暂无评分`
                }}
              </span>
            </div>
          </div>
        </div>

        <div class="review-filters">
          <button
            class="review-filters__item"
            :class="{ 'is-active': reviewRating === 0 }"
            type="button"
            @click="filterByRating(0)"
          >
            全部
          </button>
          <button
            v-for="n in [5, 4, 3, 2, 1]"
            :key="n"
            class="review-filters__item"
            :class="{ 'is-active': reviewRating === n }"
            type="button"
            @click="filterByRating(n)"
          >
            {{ n }} 星
          </button>
        </div>
      </div>

      <EmptyState
        v-if="!reviews.length && !reviewing"
        text="暂无评价"
        hint="确认收货后可以在订单详情里评价"
      />

      <div v-else class="review-list">
        <article v-for="review in reviews" :key="review.review_id" class="review-item">
          <div class="review-item__head">
            <span class="review-avatar" aria-hidden="true">
              {{ (review.author_display_name || '同').slice(0, 1) }}
            </span>
            <div class="review-item__meta">
              <span class="review-item__author">{{ review.author_display_name }}</span>
              <RatingStars :model-value="review.rating" readonly :size="13" />
            </div>
            <time class="review-item__time muted">{{ review.created_at }}</time>
          </div>
          <p class="review-item__content">{{ review.content }}</p>
        </article>
      </div>

      <div v-if="reviews.length < reviewTotal" class="review-more">
        <button
          class="btn btn--plain btn--sm"
          type="button"
          :disabled="reviewing"
          @click="loadMoreReviews"
        >
          {{ reviewing ? '加载中…' : `加载更多（${reviews.length}/${reviewTotal}）` }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.product-page {
  padding-top: 4px;
}

.breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
  font-size: 13px;
  color: var(--color-text-secondary);
}

.back-btn {
  display: inline-flex;
  align-items: center;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid var(--color-border);
  background: #fff;
  color: var(--color-text);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}

.back-btn:hover {
  background: var(--color-surface);
  border-color: #bdc1c6;
}

.breadcrumb__sep {
  color: var(--color-border);
}

.breadcrumb__link:hover {
  color: var(--color-primary);
}

.breadcrumb__current {
  color: var(--color-text);
  font-weight: 500;
}

.product-showcase {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
  gap: 40px;
  align-items: start;
}

.showcase-media {
  position: sticky;
  top: 84px;
}

.detail-stage {
  position: relative;
  padding: 24px;
  border-radius: 28px;
  background: var(--color-surface);
}

.detail-photo {
  aspect-ratio: 4 / 3;
  border-radius: 20px;
  overflow: hidden;
  background: #fff;
  box-shadow: 0 4px 20px rgba(32, 33, 36, 0.05);
}

.stage-pill {
  position: absolute;
  top: 36px;
  left: 36px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  box-shadow: 0 2px 10px rgba(32, 33, 36, 0.08);
}

.stage-pill--deal {
  background: #fff;
  color: var(--color-success);
}

.stage-pill--warn {
  background: var(--color-warn-tint);
  color: var(--color-warn);
}

.stage-pill--muted {
  background: rgba(255, 255, 255, 0.94);
  color: var(--color-text-secondary);
}

.service-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 14px;
}

.service-item {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 12px 14px;
  border-radius: 16px;
  background: var(--color-surface);
}

.service-item__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-top: 5px;
  flex: none;
}

.service-item strong {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text);
}

.service-item span {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--color-text-secondary);
}

.showcase-console {
  min-width: 0;
  padding-top: 4px;
}

.detail-badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.rating-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid var(--color-border-subtle);
  background: #fff;
  color: var(--color-text);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}

.rating-pill:hover {
  border-color: var(--color-primary);
  background: var(--color-tint);
}

.rating-pill__star {
  color: #f9ab00;
}

.rating-pill__count {
  color: var(--color-text-secondary);
}

.detail-name {
  margin: 14px 0 0;
  font-size: clamp(24px, 2.6vw, 32px);
  font-weight: 600;
  line-height: 1.28;
  color: var(--color-text);
}

.price-block {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--color-border-subtle);
}

.price-block__main {
  display: inline-flex;
  align-items: baseline;
  color: var(--color-text);
}

.price-block__symbol {
  font-size: 18px;
  font-weight: 600;
  margin-right: 2px;
}

.detail-price {
  font-size: 32px;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.price-block__origin {
  color: var(--color-text-muted);
  font-size: 15px;
}

.price-block__save {
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--color-success-tint);
  color: var(--color-success);
  font-size: 12px;
  font-weight: 600;
}

.desc-card {
  margin-top: 20px;
  padding: 18px 20px;
  border-radius: 18px;
  background: var(--color-surface);
}

.desc-card__label {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-secondary);
  margin-bottom: 8px;
}

.detail-desc {
  margin: 0;
  color: var(--color-text);
  font-size: 14px;
  line-height: 1.75;
}

.purchase-box {
  margin-top: 22px;
  padding: 20px;
  border-radius: 20px;
  border: 1px solid var(--color-border-subtle);
  background: #fff;
}

.detail-buy {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.detail-buy__left {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.detail-buy label {
  color: var(--color-text);
  font-size: 14px;
  font-weight: 500;
}

.stock-hint {
  font-size: 12px;
  color: var(--color-text-secondary);
}

.stepper {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  overflow: hidden;
  background: #fff;
}

.stepper button {
  width: 36px;
  height: 34px;
  border: 0;
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 16px;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.stepper button:hover:not(:disabled) {
  background: var(--color-surface-hover);
}

.stepper button:disabled {
  color: var(--color-text-muted);
  cursor: not-allowed;
}

.stepper span {
  width: 44px;
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.subtotal-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--color-border-subtle);
  font-size: 13px;
}

.subtotal-row__val {
  color: var(--color-text-secondary);
}

.subtotal-row__val strong {
  color: var(--color-text);
  font-size: 17px;
  margin-left: 4px;
}

.detail-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 18px;
}

.detail-actions :deep(.add-cart) {
  flex: 1;
  min-width: 170px;
}

.detail-cart-link {
  padding: 11px 22px;
  font-size: 14px;
}

.loading-box {
  padding: 48px 24px;
  border-radius: 24px;
  background: var(--color-surface);
  text-align: center;
  color: var(--color-text-secondary);
}

/* ---------------- 商品评价 ---------------- */

.reviews-card {
  margin-top: 44px;
  padding: 28px;
  border-radius: 28px;
  border: 1px solid var(--color-border-subtle);
  background: #fff;
}

.reviews-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--color-border-subtle);
}

.reviews-overview {
  display: flex;
  align-items: center;
  gap: 16px;
}

.reviews-score {
  display: grid;
  place-items: center;
  min-width: 64px;
  height: 64px;
  padding: 0 12px;
  border-radius: 20px;
  background: var(--color-tint);
  color: var(--color-primary);
  font-size: 26px;
  font-weight: 700;
}

.reviews-overview h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--color-text);
}

.reviews-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 5px;
}

.review-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.review-filters__item {
  flex: none;
  padding: 6px 14px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: #fff;
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.review-filters__item:hover {
  background: var(--color-surface);
  color: var(--color-text);
}

.review-filters__item.is-active {
  border-color: var(--color-primary);
  background: var(--color-tint);
  color: var(--color-primary);
  font-weight: 600;
}

.review-list {
  display: grid;
  gap: 14px;
  margin-top: 20px;
}

.review-item {
  padding: 18px 20px;
  border-radius: 18px;
  background: var(--color-surface);
}

.review-item__head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}

.review-avatar {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--color-tint);
  color: var(--color-primary);
  font-size: 13px;
  font-weight: 600;
  flex: none;
}

.review-item__meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.review-item__author {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
}

.review-item__time {
  margin-left: auto;
}

.review-item__content {
  margin: 0;
  color: var(--color-text);
  font-size: 14px;
  line-height: 1.68;
  white-space: pre-wrap;
}

.review-more {
  margin-top: 20px;
  text-align: center;
}

@media (max-width: 900px) {
  .product-showcase {
    grid-template-columns: 1fr;
    gap: 24px;
  }

  .showcase-media {
    position: static;
  }

  .service-strip {
    grid-template-columns: 1fr;
  }

  .reviews-card {
    padding: 20px;
  }
}
</style>
