<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CoverThumb from '@/components/CoverThumb.vue'
import RatingStars from '@/components/RatingStars.vue'
import EmptyState from '@/components/EmptyState.vue'
import { fetchProductDetail } from '@/api/product'
import AddToCartButton from '@/components/AddToCartButton.vue'
import { listProductReviews } from '@/api/review'
import { CART_QUANTITY_MAX, formatCent, isSoldOut, PAGE_SIZE_DEFAULT, PRODUCT_STATUS } from '@/config/api'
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

onMounted(async () => {
  await loadProduct()
  if (product.value) await loadReviews(true)
})
</script>

<template>
  <div class="page">
    <div class="page-header">
      <button class="btn btn--plain btn--sm" type="button" @click="router.back()">返回</button>
      <div class="page-header__title">商品详情</div>
    </div>

    <div v-if="product" class="section product-panel">
      <div class="detail-photo"><CoverThumb :url="product.cover_url" fluid /></div>
      <div class="detail-top">
        <div class="detail-info">
          <h1 class="detail-name">{{ product.name }}</h1>
          <div class="detail-price">¥{{ formatCent(product.price_cent) }}</div>
          <div class="detail-tags">
            <span v-if="offSale" class="tag tag--off">已下架</span>
            <span v-else-if="soldOut" class="tag tag--warn">已售罄</span>
            <span v-else class="tag tag--on">在售</span>
            <span class="muted">库存 {{ product.stock_quantity }}</span>
          </div>
        </div>
        <div class="section__body">
          <!-- 朱 B3：description 为后端已做 XSS 白名单过滤的 HTML 片段 -->
          <p v-if="product.description" class="detail-desc" v-html="product.description" />
          <p v-else class="detail-desc">暂无商品描述</p>
          <div class="detail-buy">
            <label>购买数量</label>
            <div class="stepper">
              <button type="button" aria-label="减少购买数量" :disabled="!canBuy || quantity <= 1" @click="step(-1)">−</button>
              <span>{{ quantity }}</span>
              <button type="button" aria-label="增加购买数量" :disabled="!canBuy || quantity >= maxQuantity" @click="step(1)">＋</button>
            </div>
          </div>
          <div class="detail-actions">
            <AddToCartButton :product="product" :quantity="quantity" />
            <RouterLink class="btn btn--plain" to="/cart">查看购物车</RouterLink>
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="loading" class="section section__body" role="status">正在加载商品…</div>
    <EmptyState v-else text="商品暂不可查看"><RouterLink to="/category">浏览其他商品 →</RouterLink></EmptyState>

    <div v-if="product" class="section">
      <div class="section__title">
        <span>商品评价</span>
        <span class="muted">
          {{
            summary.review_count > 0 && summary.average_rating != null
              ? `${summary.review_count} 条 · 平均 ${summary.average_rating} 分`
              : `${summary.review_count || 0} 条 · 暂无评分`
          }}
        </span>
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

      <EmptyState
        v-if="!reviews.length && !reviewing"
        text="暂无评价"
        hint="确认收货后可以在订单详情里评价"
      />
      <div v-for="review in reviews" :key="review.review_id" class="review-item">
        <div class="review-item__head">
          <span class="review-item__author">{{ review.author_display_name }}</span>
          <RatingStars :model-value="review.rating" readonly :size="13" />
        </div>
        <p class="review-item__content">{{ review.content }}</p>
        <div class="muted">{{ review.created_at }}</div>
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
    </div>
  </div>
</template>

<style scoped>
.product-panel { display: grid; grid-template-columns: minmax(240px, .85fr) 1.4fr; gap: 28px; padding: 32px; border-radius: 24px; }
.detail-photo { min-height: 310px; overflow: hidden; border-radius: 10px; position: relative; }
.detail-photo .cover { position: absolute; inset: 0; }
.detail-top { padding: 8px 0; }
.detail-top .section__body { padding: 16px 0 0; }
.detail-actions, .detail-buy { display: flex; gap: 12px; align-items: center; }
.detail-actions { margin-top: 20px; }
.detail-buy label { color: var(--color-text-secondary); font-size: 13px; }

.detail-info {
  flex: 1;
  min-width: 0;
}

.detail-name {
  margin: 0;
  font-size: 32px;
  font-weight: 600;
  line-height: 1.4;
}

.detail-price {
  margin-top: 8px;
  color: var(--color-text);
  font-size: 30px;
  font-weight: 700;
}

.detail-tags {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.detail-desc {
  margin: 0;
  color: #646566;
  font-size: 13px;
  line-height: 1.7;
}

.detail-buy {
  margin-top: 16px;
}

.stepper {
  display: inline-flex;
  align-items: center;
  border: 1px solid #ebedf0;
  border-radius: 999px;
  overflow: hidden;
}

.stepper button {
  width: 32px;
  height: 30px;
  border: 0;
  background: #f7f8fa;
  color: #646566;
  font-size: 15px;
  cursor: pointer;
}

.stepper span {
  width: 40px;
  text-align: center;
  font-size: 13px;
}

.review-filters {
  display: flex;
  gap: 6px;
  padding: 10px 12px 0;
  overflow-x: auto;
}

.review-filters__item {
  flex: none;
  padding: 3px 10px;
  border: 1px solid #ebedf0;
  border-radius: 999px;
  background: #fff;
  color: #646566;
  font-size: 12px;
  cursor: pointer;
}

.review-filters__item.is-active {
  border-color: var(--color-primary);
  background: var(--color-tint);
  color: var(--color-primary);
}

.review-item {
  padding: 12px;
  border-top: 1px solid #f2f3f5;
}

.review-item__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.review-item__author {
  font-size: 13px;
  font-weight: 500;
}

.review-item__content {
  margin: 0 0 6px;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
}

.review-more {
  padding: 12px;
  text-align: center;
}
</style>
