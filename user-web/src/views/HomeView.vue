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
    const page = await fetchProducts({ page: 1, page_size: 20, category_id: id || undefined })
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
      <img :src="heroPhoto" alt="" width="1280" height="853" fetchpriority="high" class="market-hero__photo" />
      <div class="market-hero__body">
        <h1>校园商店<span>。</span></h1>
        <form role="search" class="market-search" @submit.prevent="search">
          <ShopIcon name="search" />
          <input v-model="keyword" type="search" placeholder="搜索商品名称" aria-label="搜索商品名称" />
          <button type="submit">搜索</button>
        </form>
        <RouterLink to="/category" class="browse-link">选购全部商品 <ShopIcon name="arrow" :size="16" /></RouterLink>
      </div>
    </header>

    <section v-if="recommendations.length" class="shelf">
      <div class="shelf-title"><h2>猜你喜欢</h2></div>
      <div class="product-grid recommend">
        <ProductCard v-for="product in recommendations" :key="product.id" :product="product" :reason="product.reason" />
      </div>
    </section>

    <section class="shelf">
      <div class="shelf-title">
        <h2>发现商品</h2>
        <RouterLink to="/category">全部商品 <ShopIcon name="arrow" :size="15" /></RouterLink>
      </div>
      <div class="category-bar" aria-label="按分类浏览">
        <button class="category-bar__item" :aria-pressed="!activeCategory" @click="pickCategory(0)">全部</button>
        <button v-for="category in categories" :key="category.id" class="category-bar__item"
          :aria-pressed="activeCategory === category.id" @click="pickCategory(category.id)">{{ category.name }}</button>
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
.market-hero { position: relative; isolation: isolate; overflow: hidden; display: flex; align-items: center; min-height: clamp(300px, 27vw, 410px); border-radius: 28px; background: #ededf1; }
.market-hero__photo { position: absolute; z-index: -2; right: 4%; width: auto; max-width: 57%; height: 100%; object-fit: contain;
  mask-image: linear-gradient(90deg, transparent, #000 8%, #000 95%, transparent);
 }
.market-hero__body { width: 48%; padding: 36px 0 36px clamp(28px, 5vw, 72px); }
h1, h2 { margin: 0; color: var(--color-text); }
h1 { font-size: clamp(46px, 4.7vw, 76px); font-weight: 650; line-height: 1.14; letter-spacing: -.075em; }
h1 span { color: #77777e; }
.market-search { display: flex; align-items: center; gap: 10px; max-width: 410px; padding: 5px 5px 5px 16px; margin: 26px 0 17px; border-radius: 999px; background: #fff; border: 1px solid #d2d2d7; color: #6e6e73; }
.market-search input { flex: 1; min-width: 0; background: transparent; border: 0; color: var(--color-text); font: inherit; }
.market-search button { border: 0; border-radius: 999px; padding: 9px 21px; background: var(--color-primary); color: white; cursor: pointer; }
.browse-link, .shelf-title a { display: inline-flex; gap: 6px; align-items: center; color: var(--color-primary); font-size: 14px; }
.browse-link:hover, .shelf-title a:hover { text-decoration: underline; }
.shelf { margin-top: 42px; }
.shelf-title { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 18px; }
.shelf-title h2 { font-size: 32px; line-height: 1.2; letter-spacing: -.055em; font-weight: 650; }
.category-bar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
.category-bar__item { border: 1px solid var(--color-border); border-radius: 999px; background: white; padding: 7px 17px; color: var(--color-text); cursor: pointer; }
.category-bar__item[aria-pressed=true] { background: var(--color-text); color: white; border-color: var(--color-text); }
.recommend { grid-template-columns: repeat(4, minmax(0, 1fr)); }
</style>
