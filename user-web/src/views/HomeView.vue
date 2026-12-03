<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import ProductCard from '@/components/ProductCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import ShopIcon from '@/components/ShopIcon.vue'
import AssistantWidget from '@/components/AssistantWidget.vue'
import heroPhoto from '@/assets/campus-studio.webp'
import { fetchCategories, fetchProducts } from '@/api/product'
import { fetchRecommendations } from '@/api/recommendation'
import { useToast } from '@/composables/useToast'

const router = useRouter()
const toast = useToast()
const keyword = ref('')
const categories = ref([])
const products = ref([])
const recommendations = ref([])
const loading = ref(true)
const activeCategory = ref(0)
let request = 0

const displayedProducts = computed(() => {
  if (activeCategory.value) return products.value
  const featuredIds = new Set(recommendations.value.map((item) => item.id))
  return products.value.filter((item) => !featuredIds.has(item.id))
})

function search() {
  const term = keyword.value.trim()
  router.push({ path: '/search', query: term ? { keyword: term } : {} })
}

async function pickCategory(id) {
  activeCategory.value = id
  const sequence = ++request
  loading.value = true
  try {
    const page = await fetchProducts({ page: 1, page_size: 30, category_id: id || undefined })
    if (sequence === request) products.value = page.list
  } catch (error) {
    if (sequence === request) {
      products.value = []
      toast.error(error?.message || '商品加载失败')
    }
  } finally {
    if (sequence === request) loading.value = false
  }
}

onMounted(() => {
  pickCategory(0)
  fetchCategories().then((list) => { categories.value = list || [] }).catch(() => toast.error('分类加载失败'))
  fetchRecommendations(6).then((list) => { recommendations.value = (list || []).slice(0, 4) }).catch(() => {})
})
</script>

<template>
  <div class="page storefront">
    <header class="market-hero">
      <div class="market-hero__body">
        <span class="hero-eyebrow">2026 校园新学期精选</span>
        <h1>更顺手的装备，<br />更专注的校园日常。</h1>
        <p class="hero-lead">
          严选护眼文具、宿舍静音外设与日常收纳好物，校内驿站直达，伴你轻松应对每一次课堂与复习。
        </p>

        <form role="search" class="market-search" @submit.prevent="search">
          <ShopIcon name="search" :size="17" />
          <input v-model="keyword" type="search" placeholder="搜索商品名称，如中性笔、台灯、耳机…" aria-label="搜索商品名称" />
          <button type="submit">搜索</button>
        </form>

        <div class="hero-links">
          <RouterLink to="/category" class="btn btn--primary">浏览全部分类</RouterLink>
          <RouterLink to="/assistant" class="btn btn--plain">问问 AI 导购 <ShopIcon name="arrow" :size="15" /></RouterLink>
        </div>
      </div>

      <div class="market-hero__stage">
        <img :src="heroPhoto" alt="校园桌面精选好物" width="1280" height="853" fetchpriority="high" class="market-hero__photo" />
      </div>
    </header>

    <section v-if="recommendations.length" class="shelf">
      <div class="shelf-title">
        <div>
          <h2>猜你喜欢</h2>
          <p class="shelf-sub">根据校园热销与你的浏览偏好为你挑选</p>
        </div>
      </div>
      <div class="product-grid recommend">
        <ProductCard v-for="product in recommendations" :key="product.id" :product="product" :reason="product.reason" />
      </div>
    </section>

    <section class="shelf">
      <div class="shelf-title">
        <div>
          <h2>发现校园好物</h2>
          <p class="shelf-sub">按分类快速筛选，全部商品支持校内便捷配送</p>
        </div>
        <RouterLink to="/category" class="shelf-more">全部商品 <ShopIcon name="arrow" :size="15" /></RouterLink>
      </div>

      <div class="category-bar" aria-label="按分类浏览">
        <button class="category-bar__item" :aria-pressed="!activeCategory" @click="pickCategory(0)">全部</button>
        <button
          v-for="category in categories"
          :key="category.id"
          class="category-bar__item"
          :aria-pressed="activeCategory === category.id"
          @click="pickCategory(category.id)"
        >
          {{ category.name }}
        </button>
      </div>

      <p v-if="loading" class="muted" role="status">正在加载商品…</p>
      <div v-else-if="displayedProducts.length" class="product-grid">
        <ProductCard v-for="product in displayedProducts" :key="product.id" :product="product" />
      </div>
      <EmptyState v-else :text="products.length ? '当前商品已在推荐区展示' : '当前分类暂无商品'" />
    </section>

    <AssistantWidget />
  </div>
</template>

<style scoped>
.market-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  align-items: center;
  gap: 32px;
  padding: clamp(28px, 4.5vw, 56px);
  border-radius: 28px;
  background: linear-gradient(135deg, #f3f6fc 0%, #e8f0fe 100%);
}

.market-hero__body {
  min-width: 0;
}

.hero-eyebrow {
  display: inline-flex;
  align-items: center;
  padding: 5px 12px;
  border-radius: 999px;
  background: #fff;
  color: var(--color-primary);
  font-size: 12px;
  font-weight: 600;
  box-shadow: 0 1px 4px rgba(32, 33, 36, 0.06);
}

h1,
h2 {
  margin: 0;
  color: var(--color-text);
}

h1 {
  margin-top: 16px;
  font-size: clamp(32px, 3.6vw, 48px);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.015em;
}

.hero-lead {
  margin: 14px 0 0;
  max-width: 460px;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 1.7;
}

.market-search {
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 450px;
  padding: 5px 5px 5px 16px;
  margin: 24px 0 18px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.market-search:focus-within {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(26, 115, 232, 0.14);
}

.market-search input {
  flex: 1;
  min-width: 0;
  background: transparent;
  border: 0;
  color: var(--color-text);
  font: inherit;
}

.market-search input:focus {
  outline: none;
}

.market-search button {
  border: 0;
  border-radius: 999px;
  padding: 9px 20px;
  background: var(--color-primary);
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.market-search button:hover {
  background: var(--color-primary-hover);
}

.hero-links {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.market-hero__stage {
  border-radius: 22px;
  overflow: hidden;
  background: #fff;
  aspect-ratio: 4 / 3;
  box-shadow: 0 14px 36px rgba(32, 33, 36, 0.1);
}

.market-hero__photo {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.shelf {
  margin-top: 52px;
}

.shelf-title {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 16px;
  margin-bottom: 22px;
}

.shelf-title h2 {
  font-size: 26px;
  line-height: 1.25;
  font-weight: 600;
}

.shelf-sub {
  margin: 4px 0 0;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.shelf-more {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  color: var(--color-primary);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
}

.shelf-more:hover {
  text-decoration: underline;
}

.category-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 24px;
}

.category-bar__item {
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: #fff;
  padding: 7px 16px;
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}

.category-bar__item:hover {
  background: var(--color-surface);
  color: var(--color-text);
}

.category-bar__item[aria-pressed='true'] {
  background: var(--color-tint);
  color: var(--color-primary);
  border-color: var(--color-primary);
  font-weight: 600;
}

.recommend {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

@media (max-width: 960px) {
  .market-hero {
    grid-template-columns: 1fr;
  }

  .recommend {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .recommend {
    grid-template-columns: 1fr;
  }
}
</style>
