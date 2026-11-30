<script setup>
import { onMounted, ref } from 'vue'
import ProductCard from '@/components/ProductCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { fetchCategories, fetchProducts } from '@/api/product'
import { PAGE_SIZE_DEFAULT } from '@/config/api'
import { useToast } from '@/composables/useToast'

const toast = useToast()

const categories = ref([])
const activeId = ref(null)
const products = ref([])
const total = ref(0)
const page = ref(1)
const loading = ref(false)

async function loadProducts(reset = false) {
  if (loading.value) return
  loading.value = true
  try {
    if (reset) {
      page.value = 1
      products.value = []
    }
    const data = await fetchProducts({
      page: page.value,
      page_size: PAGE_SIZE_DEFAULT,
      category_id: activeId.value || undefined
    })
    products.value = reset ? data.list : [...products.value, ...data.list]
    total.value = data.total
  } catch (error) {
    toast.error(error?.message || '加载失败')
  } finally {
    loading.value = false
  }
}

function selectCategory(id) {
  if (activeId.value === id) return
  activeId.value = id
  loadProducts(true)
}

function loadMore() {
  page.value += 1
  loadProducts()
}

onMounted(async () => {
  try {
    categories.value = await fetchCategories()
    activeId.value = categories.value[0]?.id || null
  } catch (error) {
    toast.error(error?.message || '分类加载失败')
  }
  await loadProducts(true)
})
</script>

<template>
  <div class="page category">
    <aside class="category__side">
      <button
        class="category__item"
        :class="{ 'is-active': activeId === null }"
        type="button"
        @click="selectCategory(null)"
      >
        全部
      </button>
      <button
        v-for="category in categories"
        :key="category.id"
        class="category__item"
        :class="{ 'is-active': activeId === category.id }"
        type="button"
        @click="selectCategory(category.id)"
      >
        {{ category.name }}
      </button>
    </aside>

    <main class="category__main">
      <EmptyState v-if="!loading && !products.length" text="该分类暂无商品" />
      <ProductCard v-for="product in products" :key="product.id" :product="product" />
      <div v-if="products.length < total" class="category__more">
        <button class="btn btn--plain btn--sm" type="button" :disabled="loading" @click="loadMore">
          {{ loading ? '加载中…' : '加载更多' }}
        </button>
      </div>
      <div v-else-if="products.length" class="category__end muted">已全部加载（{{ total }} 件）</div>
    </main>
  </div>
</template>

<style scoped>
.category {
  display: flex;
  min-height: 100vh;
  background: #fff;
}

.category__side {
  flex: none;
  width: 88px;
  background: #f7f8fa;
  border-right: 1px solid #ebedf0;
}

.category__item {
  display: block;
  width: 100%;
  padding: 14px 8px;
  border: 0;
  background: transparent;
  color: #646566;
  font-size: 13px;
  cursor: pointer;
}

.category__item.is-active {
  background: #fff;
  color: #ee0a24;
  font-weight: 600;
  box-shadow: inset 3px 0 0 #ee0a24;
}

.category__main {
  flex: 1;
  min-width: 0;
}

.category__more {
  padding: 14px;
  text-align: center;
}

.category__end {
  padding: 14px;
  text-align: center;
}
</style>
