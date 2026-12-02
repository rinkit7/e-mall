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

async function search(nextSort = sort.value) {
  const value = keyword.value.trim()
  if (!value) {
    toast.error('请输入搜索关键词')
    return
  }
  loading.value = true
  try {
    const data = await fetchProducts({
      page: 1,
      page_size: 20,
      keyword: value,
      sort: nextSort
    })
    products.value = data.list
    total.value = data.total
    searched.value = true
    // 关键词进 URL，方便返回和分享
    router.replace({ path: '/search', query: { keyword: value } })
  } catch (error) {
    toast.error(error?.message || '搜索失败')
  } finally {
    loading.value = false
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
    <div class="search-bar">
      <input
        v-model="keyword"
        class="search-bar__input"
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
    <div v-else-if="searched" class="section">
      <div class="section__title">
        <span>搜索结果</span>
        <span class="muted">共 {{ total }} 件</span>
      </div>
      <ProductCard v-for="product in products" :key="product.id" :product="product" />
    </div>
    <EmptyState v-else text="输入关键词开始搜索" />
  </div>
</template>

<style scoped>
.search-bar {
  display: flex;
  gap: 8px;
  padding: 10px 12px;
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
  border-color: #ffb3bd;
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
  background: #fff1f0;
  color: #ee0a24;
  font-weight: 600;
}
</style>
