<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import ProductCard from '@/components/ProductCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import AssistantWidget from '@/components/AssistantWidget.vue'
import { fetchCategories, fetchProducts } from '@/api/product'
import { fetchRecommendations } from '@/api/recommendation'
import { useToast } from '@/composables/useToast'

const router = useRouter()
const toast = useToast()

const categories = ref([])
const products = ref([])
const loading = ref(false)
const activeCategory = ref(0)
const assistantWidget = ref()

/**
 * 「猜你喜欢」：走饶的混合推荐接口（GET /recommendations）。
 * 未登录按游客返回热门推荐，登录后按本人购买与加购偏好个性化排序。
 */
const recommendations = ref([])
const recommendLoading = ref(false)

/** 首页「猜你喜欢」最多展示 4 件，并与下方商品列表去重，避免同一批商品及图片在首页重复出现 */
const featuredRecommendations = computed(() => recommendations.value.slice(0, 4))
const displayedProducts = computed(() => {
  if (activeCategory.value !== 0 || !featuredRecommendations.value.length) {
    return products.value
  }
  const featuredIds = new Set(featuredRecommendations.value.map((item) => item.id))
  const rest = products.value.filter((item) => !featuredIds.has(item.id))
  return rest.length ? rest : products.value
})

async function loadRecommendations() {
  recommendLoading.value = true
  try {
    recommendations.value = (await fetchRecommendations(6)) || []
  } catch (error) {
    // 推荐位失败不打断首页主流程，静默降级为空
    recommendations.value = []
  } finally {
    recommendLoading.value = false
  }
}

async function load() {
  loading.value = true
  try {
    const [cats, page] = await Promise.all([
      fetchCategories(),
      fetchProducts({ page: 1, page_size: 20, category_id: activeCategory.value || undefined })
    ])
    categories.value = cats || []
    products.value = page?.list || []
  } catch (error) {
    toast.error(error?.message || '商品加载失败')
  } finally {
    loading.value = false
  }
}

function pickCategory(id) {
  activeCategory.value = activeCategory.value === id ? 0 : id
  load()
}

onMounted(() => {
  load()
  loadRecommendations()
})
</script>

<template>
  <div class="page">
    <header class="home-header">
      <div class="home-header__title">校园购物</div>
      <button class="home-header__search" type="button" @click="router.push('/search')">
        搜索商品
      </button>
      <button class="home-header__assistant" type="button" @click="assistantWidget?.open()">
        AI 客服
      </button>
    </header>

    <div class="category-bar">
      <button
        class="category-bar__item"
        :class="{ 'is-active': activeCategory === 0 }"
        type="button"
        @click="pickCategory(0)"
      >
        全部
      </button>
      <button
        v-for="category in categories"
        :key="category.id"
        class="category-bar__item"
        :class="{ 'is-active': activeCategory === category.id }"
        type="button"
        @click="pickCategory(category.id)"
      >
        {{ category.name }}
      </button>
    </div>

    <!-- 猜你喜欢：饶的混合推荐接口，未登录为热门推荐，登录后按偏好个性化 -->
    <div class="section">
      <div class="section__title">
        <span>猜你喜欢</span>
        <span class="muted">智能推荐</span>
      </div>
      <div v-if="featuredRecommendations.length" class="recommend">
        <div v-for="product in featuredRecommendations" :key="product.id" class="recommend__item">
          <ProductCard :product="product" :reason="product.reason" />
        </div>
      </div>
      <div v-else class="section__body">
        <div class="recommend-placeholder">
          {{ recommendLoading ? '推荐加载中…' : '暂无可推荐的商品' }}
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section__title">
        <span>{{ activeCategory === 0 ? '更多商品' : '商品' }}</span>
        <span class="muted">共 {{ displayedProducts.length }} 件</span>
      </div>
      <EmptyState v-if="!loading && !displayedProducts.length" text="该分类下暂无商品" />
      <ProductCard v-for="product in displayedProducts" :key="product.id" :product="product" />
    </div>

    <AssistantWidget ref="assistantWidget" />
  </div>
</template>

<style scoped>
.page {
  padding-bottom: 80px;
}

.home-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: #fff;
}

.home-header__title {
  font-size: 17px;
  font-weight: 700;
}

.home-header__search {
  flex: 1;
  min-width: 0;
  padding: 7px 12px;
  border: 1px solid #ebedf0;
  border-radius: 999px;
  background: #f7f8fa;
  color: #969799;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.home-header__assistant {
  flex-shrink: 0;
  padding: 6px 12px;
  border: 1px solid #f8ccd4;
  border-radius: 999px;
  color: #b71936;
  background: #fff3f5;
  font-weight: 600;
  white-space: nowrap;
}

.category-bar {
  display: flex;
  gap: 8px;
  padding: 8px 12px;
  overflow-x: auto;
  background: #fff;
  border-top: 1px solid #f2f3f5;
}

.category-bar__item {
  flex: none;
  padding: 4px 12px;
  border: 1px solid #ebedf0;
  border-radius: 999px;
  background: #fff;
  color: #646566;
  font-size: 12px;
  cursor: pointer;
}

.category-bar__item.is-active {
  border-color: #ee0a24;
  background: #ffecee;
  color: #ee0a24;
}

.recommend-placeholder {
  padding: 22px 12px;
  border: 1px dashed #dcdee0;
  border-radius: 8px;
  color: #c8c9cc;
  font-size: 12px;
  text-align: center;
}

.recommend {
  display: flex;
  gap: 10px;
  padding: 10px 12px 4px;
  overflow-x: auto;
}

.recommend__item {
  flex: none;
  width: 152px;
}
</style>
