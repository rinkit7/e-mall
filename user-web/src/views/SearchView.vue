<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ProductCard from '@/components/ProductCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { fetchProducts } from '@/api/product'
import { PRODUCT_SORT, PRODUCT_SORT_OPTIONS } from '@/config/api'
import { useToast } from '@/composables/useToast'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const keyword = ref(String(route.query.keyword || ''))
const products = ref([])
const total = ref(0)
const searched = ref(false)
const loading = ref(false)
const sort = ref(PRODUCT_SORT.DEFAULT)
const page = ref(1)
const submitted = ref('')
let request = 0

async function search(nextSort = sort.value, more = false) {
  if (more && loading.value) return
  const value = more ? submitted.value : keyword.value.trim()
  if (!value) {
    toast.error('请输入搜索关键词')
    return
  }
  const sequence = ++request
  const nextPage = more ? page.value + 1 : 1
  loading.value = true
  try {
    const data = await fetchProducts({
      page: nextPage,
      page_size: 20,
      keyword: value,
      sort: nextSort
    })
    if (sequence !== request) return
    page.value = nextPage
    submitted.value = value
    products.value = more ? [...products.value, ...data.list] : data.list
    total.value = data.total
    searched.value = true
    // 关键词进 URL，方便返回和分享
    router.replace({ path: '/search', query: { keyword: value } })
  } catch (error) {
    if (sequence === request) toast.error(error?.message || '搜索失败')
  } finally {
    if (sequence === request) loading.value = false
  }
}

if (keyword.value) search()

/** 先确认有可搜关键词再改高亮，避免清空输入后点排序出现「高亮变了但没搜索」 */
function selectSort(value) {
  if (sort.value === value) return
  if (!keyword.value.trim()) {
    toast.error('请输入搜索关键词')
    return
  }
  sort.value = value
  search(value)
}
</script>

<template>
  <div class="page">
    <h1>搜索商品</h1>
    <div class="search-bar">
      <input
        v-model="keyword"
        class="search-bar__input"
        aria-label="搜索商品名称"
        type="search"
        placeholder="搜索商品名称"
        @keyup.enter="search()"
      />
      <button class="btn btn--primary btn--sm" type="button" :disabled="loading" @click="search()">
        {{ loading ? '搜索中' : '搜索' }}
      </button>
    </div>

    <div v-if="searched" class="search-sort">
      <button
        v-for="option in PRODUCT_SORT_OPTIONS"
        :key="option.value"
        class="sort-btn"
        :class="{ 'is-active': sort === option.value }"
        type="button"
        @click="selectSort(option.value)"
      >
        {{ option.label }}
      </button>
    </div>

    <EmptyState
      v-if="searched && !products.length"
      text="没有找到相关商品"
      hint="换个关键词试试，或到分类页浏览全部商品"
    />
    <div v-else-if="searched" class="result-section">
      <div class="result-title">
        <span>搜索结果</span>
        <span class="muted">共 {{ total }} 件</span>
      </div>
      <div class="product-grid">
        <ProductCard v-for="product in products" :key="product.id" :product="product" />
      </div>
      <button v-if="products.length < total" class="btn btn--plain more" :disabled="loading" @click="search(sort, true)">加载更多</button>
    </div>
    <EmptyState v-else text="输入关键词开始搜索" />
  </div>
</template>

<style scoped>
h1 { margin: 0 0 12px; color: var(--color-text); }
.result-title { display: flex; gap: 12px; align-items: baseline; margin: 20px 0 12px; font-weight: 650; }
.more { display: flex; margin: 18px auto; }
.search-bar {
  display: flex;
  gap: 8px;
  padding: 16px;
  border-radius: 12px;
  background: #fff;
  border-bottom: 1px solid #ebedf0;
}

.search-bar__input {
  flex: 1;
  padding: 7px 12px;
  border: 1px solid #ebedf0;
  border-radius: 999px;
  background: #f7f8fa;
  font-size: 13px;
}

.search-bar__input:focus {
  outline: none;
  border-color: var(--color-primary);
  background: #fff;
}

.search-sort {
  display: flex;
  gap: 6px;
  padding: 8px 12px;
  background: #fff;
  border-bottom: 1px solid #f2f3f5;
  overflow-x: auto;
}

.sort-btn {
  flex: none;
  padding: 3px 8px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: #646566;
  font-size: 12px;
  cursor: pointer;
}

.sort-btn.is-active {
  background: var(--color-tint);
  color: var(--color-primary);
  font-weight: 600;
}
</style>
