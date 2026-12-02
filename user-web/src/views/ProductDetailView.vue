<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CoverThumb from '@/components/CoverThumb.vue'
import RatingStars from '@/components/RatingStars.vue'
import EmptyState from '@/components/EmptyState.vue'
import { fetchProductDetail } from '@/api/product'
import { addToCart } from '@/api/cart'
import { listProductReviews } from '@/api/review'
import { getToken } from '@/api/http'
import { formatCent, isSoldOut, PAGE_SIZE_DEFAULT, PRODUCT_STATUS } from '@/config/api'
import { useToast } from '@/composables/useToast'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const productId = Number(route.params.id)
const product = ref(null)
const loading = ref(false)
const adding = ref(false)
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

async function onAddToCart() {
  if (!getToken()) {
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  adding.value = true
  try {
    await addToCart({ product_id: productId, quantity: quantity.value })
    toast.success('已加入购物车')
  } catch (error) {
    toast.error(error?.message || '加入购物车失败')
  } finally {
    adding.value = false
  }
}

function step(delta) {
  const stock = product.value?.stock_quantity ?? 1
  quantity.value = Math.min(Math.max(1, quantity.value + delta), Math.max(1, stock))
}

onMounted(async () => {
  await loadProduct()
  await loadReviews(true)
})
</script>

<template>
  <div class="page">
    <div class="page-header">
      <button class="btn btn--plain btn--sm" type="button" @click="router.back()">返回</button>
      <div class="page-header__title">商品详情</div>
    </div>

    <div v-if="product" class="section">
      <div class="detail-top">
        <CoverThumb :url="product.cover_url" :size="96" :radius="10" />
        <div class="detail-info">
          <div class="detail-name">{{ product.name }}</div>
          <div class="detail-price">¥{{ formatCent(product.price_cent) }}</div>
          <div class="detail-tags">
            <span v-if="offSale" class="tag tag--off">已下架</span>
            <span v-else-if="soldOut" class="tag tag--warn">已售罄</span>
            <span v-else class="tag tag--on">在售</span>
            <span class="muted">库存 {{ product.stock_quantity }}</span>
          </div>
        </div>
      </div>

      <div class="section__body">
        <!-- 朱 B3：description 为后端已做 XSS 白名单过滤的 HTML 片段 -->
        <p v-if="product.description" class="detail-desc" v-html="product.description" />
        <p v-else class="detail-desc">暂无商品描述</p>
        <div class="row detail-buy">
          <div class="stepper">
            <button type="button" :disabled="!canBuy" @click="step(-1)">−</button>
            <span>{{ quantity }}</span>
            <button type="button" :disabled="!canBuy" @click="step(1)">＋</button>
          </div>
          <button
            class="btn btn--primary"
            type="button"
            :disabled="!canBuy || adding"
            @click="onAddToCart"
          >
            {{ adding ? '加入中…' : canBuy ? '加入购物车' : '不可购买' }}
          </button>
        </div>
      </div>
    </div>

    <div class="section">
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
.detail-top {
  display: flex;
  gap: 12px;
  padding: 12px;
}

.detail-info {
  flex: 1;
  min-width: 0;
}

.detail-name {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
}

.detail-price {
  margin-top: 8px;
  color: #ee0a24;
  font-size: 20px;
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
  border-color: #ee0a24;
  background: #ffecee;
  color: #ee0a24;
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
