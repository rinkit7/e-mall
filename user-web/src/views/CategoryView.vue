<script setup>
import { computed, onMounted, ref } from 'vue'
import ProductCard from '@/components/ProductCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import { fetchCategories, fetchProducts } from '@/api/product'
import { PAGE_SIZE_DEFAULT, PRODUCT_SORT, PRODUCT_SORT_OPTIONS } from '@/config/api'
import { useToast } from '@/composables/useToast'

const toast = useToast()

/** 朱 B1 返回两级树：一级分类带 children，叶子 children 为 [] */
const categories = ref([])
const activeId = ref(null)
/** 选中的二级分类；为空表示按一级分类筛选（后端会包含其下全部子分类） */
const subId = ref(null)
const sort = ref(PRODUCT_SORT.DEFAULT)
const products = ref([])
const total = ref(0)
const page = ref(1)
const loading = ref(false)
/** 请求序号：切换条件时旧请求可能后返回，用序号丢弃过期结果，避免列表与高亮错位 */
let reqSeq = 0

const activeCategory = computed(() => categories.value.find((c) => c.id === activeId.value))
const subCategories = computed(() => activeCategory.value?.children ?? [])
/** 一级分类含子分类的展开由后端处理，这里只传最精确的那一层 */
const effectiveCategoryId = computed(() => subId.value ?? activeId.value)

const sortLabel = computed(
  () => PRODUCT_SORT_OPTIONS.find((o) => o.value === sort.value)?.label ?? '综合'
)

async function loadProducts(reset = false) {
  // 翻页同一时刻只允许一笔请求；重置（切分类 / 子分类 / 排序）不排队，靠序号丢弃过期响应
  if (!reset && loading.value) return
  const seq = ++reqSeq
  loading.value = true
  try {
    if (reset) {
      page.value = 1
      products.value = []
    }
    const data = await fetchProducts({
      page: page.value,
      page_size: PAGE_SIZE_DEFAULT,
      category_id: effectiveCategoryId.value || undefined,
      sort: sort.value
    })
    if (seq !== reqSeq) return
    products.value = reset ? data.list : [...products.value, ...data.list]
    total.value = data.total
  } catch (error) {
    if (seq === reqSeq) toast.error(error?.message || '加载失败')
  } finally {
    // 过期请求不关闭 loading，交由最新那笔请求收尾
    if (seq === reqSeq) loading.value = false
  }
}

function selectCategory(id) {
  if (activeId.value === id && subId.value === null) return
  activeId.value = id
  subId.value = null
  loadProducts(true)
}

function selectSub(id) {
  if (subId.value === id) return
  subId.value = id
  loadProducts(true)
}

function selectSort(value) {
  if (sort.value === value) return
  sort.value = value
  loadProducts(true)
}

function loadMore() {
  // 先确认不在加载中再递增页码，否则页码会空涨导致跳页
  if (loading.value) return
  page.value += 1
  loadProducts()
}

onMounted(async () => {
  try {
    categories.value = await fetchCategories()
  } catch (error) {
    toast.error(error?.message || '分类加载失败')
  }
  await loadProducts(true)
})
</script>

<template>
  <div class="page category">
    <aside class="category__side">
      <h1>商品分类</h1>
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

    <section class="category__main">
      <!-- 二级分类：只有当前一级分类真的有子分类时才出现 -->
      <div v-if="subCategories.length" class="category__subs">
        <button
          class="chip"
          :class="{ 'is-active': subId === null }"
          type="button"
          @click="selectSub(null)"
        >
          全部
        </button>
        <button
          v-for="sub in subCategories"
          :key="sub.id"
          class="chip"
          :class="{ 'is-active': subId === sub.id }"
          type="button"
          @click="selectSub(sub.id)"
        >
          {{ sub.name }}
        </button>
      </div>

      <div class="category__sort">
        <span class="muted">排序</span>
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

      <div v-if="products.length" class="category__hint muted">
        {{ sortLabel }} · 共 {{ total }} 件
      </div>

      <EmptyState v-if="!loading && !products.length" text="该分类暂无商品" />
      <div class="product-grid">
        <ProductCard v-for="product in products" :key="product.id" :product="product" />
      </div>
      <div v-if="products.length < total" class="category__more">
        <button class="btn btn--plain btn--sm" type="button" :disabled="loading" @click="loadMore">
          {{ loading ? '加载中…' : '加载更多' }}
        </button>
      </div>
      <div v-else-if="products.length" class="category__end muted">已全部加载（{{ total }} 件）</div>
    </section>
  </div>
</template>

<style scoped>
.category {
  display: flex;
  align-items: flex-start;
  gap: 28px;
}

.category__side {
  position: sticky;
  top: 84px;
  flex: none;
  width: 210px;
  background: var(--color-surface);
  padding: 16px 12px;
  border-radius: 24px;
}

.category__side h1 {
  margin: 4px 12px 14px;
  font-size: 18px;
  font-weight: 600;
  color: var(--color-text);
}

.category__item {
  display: block;
  width: 100%;
  padding: 10px 14px;
  margin-bottom: 4px;
  text-align: left;
  border-radius: 999px;
  border: 0;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.category__item:hover {
  background: var(--color-surface-hover);
  color: var(--color-text);
}

.category__item.is-active {
  background: var(--color-tint);
  color: var(--color-primary);
  font-weight: 600;
}

.category__main {
  flex: 1;
  min-width: 0;
}

.category__subs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0 0 14px;
}

.chip {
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

.chip:hover {
  background: var(--color-surface);
  color: var(--color-text);
}

.chip.is-active {
  border-color: var(--color-primary);
  background: var(--color-tint);
  color: var(--color-primary);
  font-weight: 600;
}

.category__sort {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-radius: 16px;
  background: var(--color-surface);
  font-size: 12px;
  overflow-x: auto;
}

.sort-btn {
  flex: none;
  padding: 5px 12px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.sort-btn:hover {
  background: var(--color-surface-hover);
  color: var(--color-text);
}

.sort-btn.is-active {
  background: #fff;
  color: var(--color-primary);
  font-weight: 600;
  box-shadow: 0 1px 4px rgba(32, 33, 36, 0.08);
}

.category__hint {
  padding: 14px 2px 18px;
  font-size: 13px;
}

.category__more,
.category__end {
  padding: 24px 14px 8px;
  text-align: center;
}

@media (max-width: 780px) {
  .category {
    flex-direction: column;
  }

  .category__side {
    position: static;
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .category__side h1 {
    width: 100%;
    margin-bottom: 6px;
  }

  .category__item {
    width: auto;
    margin-bottom: 0;
  }
}
</style>
