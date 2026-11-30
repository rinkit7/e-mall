<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import CoverThumb from '@/components/CoverThumb.vue'
import EmptyState from '@/components/EmptyState.vue'
import { fetchCart, removeCartItem, updateCartItem } from '@/api/cart'
import { formatCent } from '@/config/api'
import { loadSelection, saveSelection } from '@/utils/cartSelection'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/composables/useToast'

const router = useRouter()
const userStore = useUserStore()
const toast = useToast()

const items = ref([])
const checked = ref([])
const loading = ref(false)

const userId = computed(() => userStore.profile?.id ?? null)

const checkedSet = computed(() => new Set(checked.value))
const allChecked = computed(() => items.value.length > 0 && checked.value.length === items.value.length)

/** 合计只算勾选项（勾选状态不入库，见 design.md） */
const totalCent = computed(() =>
  items.value
    .filter((item) => checkedSet.value.has(item.id))
    .reduce((sum, item) => sum + item.price_cent * item.quantity, 0)
)
const checkedCount = computed(() => checked.value.length)

function persist(next) {
  checked.value = next
  saveSelection(userId.value, next)
}

function toggle(id) {
  const set = new Set(checked.value)
  set.has(id) ? set.delete(id) : set.add(id)
  persist([...set])
}

function toggleAll() {
  persist(allChecked.value ? [] : items.value.map((item) => item.id))
}

async function load() {
  loading.value = true
  try {
    const data = await fetchCart()
    items.value = data?.list || []
    // 只保留仍然存在的条目，避免已删除的 id 留在勾选里
    const valid = new Set(items.value.map((item) => item.id))
    const saved = loadSelection(userId.value).filter((id) => valid.has(id))
    // 首次进入默认全选，方便直接结算
    checked.value = saved.length ? saved : items.value.map((item) => item.id)
    if (!saved.length) saveSelection(userId.value, checked.value)
  } catch (error) {
    toast.error(error?.message || '购物车加载失败')
  } finally {
    loading.value = false
  }
}

async function changeQuantity(item, delta) {
  const next = item.quantity + delta
  if (next < 1) return
  try {
    const data = await updateCartItem(item.id, { quantity: next })
    items.value = data?.list || items.value
  } catch (error) {
    // 库存不足走 409 + 40911
    toast.error(error?.message || '修改数量失败')
  }
}

async function remove(item) {
  try {
    const data = await removeCartItem(item.id)
    items.value = data?.list || []
    persist(checked.value.filter((id) => id !== item.id))
    toast.success('已从购物车移除')
  } catch (error) {
    toast.error(error?.message || '移除失败')
  }
}

function goCheckout() {
  if (!checkedCount.value) {
    toast.error('请先选择要结算的商品')
    return
  }
  saveSelection(userId.value, checked.value)
  router.push('/checkout')
}

onMounted(async () => {
  if (!userStore.profile) {
    // 静默失败：拿不到 profile 时按 guest 隔离勾选，不影响浏览购物车
    await userStore.loadProfile().catch(() => null)
  }
  await load()
})
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div class="page-header__title">购物车</div>
      <span class="muted">{{ items.length }} 种商品</span>
    </div>

    <EmptyState
      v-if="!loading && !items.length"
      text="购物车还是空的"
      hint="去首页挑几件商品吧"
    />

    <div v-for="item in items" :key="item.id" class="cart-item">
      <button
        class="check"
        :class="{ 'is-on': checkedSet.has(item.id) }"
        type="button"
        :aria-label="checkedSet.has(item.id) ? '取消选择' : '选择'"
        @click="toggle(item.id)"
      />
      <CoverThumb :url="item.cover_url" :size="64" />
      <div class="cart-item__body">
        <div class="cart-item__name">{{ item.product_name }}</div>
        <div class="cart-item__meta">
          <span class="price">¥{{ formatCent(item.price_cent) }}</span>
          <span class="muted">库存 {{ item.stock_quantity }}</span>
        </div>
        <div class="cart-item__actions">
          <div class="stepper">
            <button type="button" @click="changeQuantity(item, -1)">−</button>
            <span>{{ item.quantity }}</span>
            <button type="button" @click="changeQuantity(item, 1)">＋</button>
          </div>
          <button class="link-danger" type="button" @click="remove(item)">删除</button>
        </div>
      </div>
    </div>

    <div v-if="items.length" class="cart-bar">
      <button class="check" :class="{ 'is-on': allChecked }" type="button" @click="toggleAll" />
      <span class="cart-bar__label">全选</span>
      <div class="cart-bar__total">
        合计 <span class="price">¥{{ formatCent(totalCent) }}</span>
      </div>
      <button class="btn btn--primary" type="button" @click="goCheckout">
        结算（{{ checkedCount }}）
      </button>
    </div>
  </div>
</template>

<style scoped>
.cart-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  background: #fff;
  border-bottom: 1px solid #f2f3f5;
}

.check {
  flex: none;
  width: 18px;
  height: 18px;
  border: 1px solid #c8c9cc;
  border-radius: 50%;
  background: #fff;
  cursor: pointer;
}

.check.is-on {
  border-color: #ee0a24;
  background: #ee0a24;
  box-shadow: inset 0 0 0 3px #fff;
}

.cart-item__body {
  flex: 1;
  min-width: 0;
}

.cart-item__name {
  font-size: 13px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cart-item__meta {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 4px;
}

.cart-item__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 6px;
}

.stepper {
  display: inline-flex;
  align-items: center;
  border: 1px solid #ebedf0;
  border-radius: 999px;
  overflow: hidden;
}

.stepper button {
  width: 28px;
  height: 26px;
  border: 0;
  background: #f7f8fa;
  color: #646566;
  cursor: pointer;
}

.stepper span {
  width: 34px;
  text-align: center;
  font-size: 13px;
}

.link-danger {
  padding: 0;
  border: 0;
  background: transparent;
  color: #969799;
  font-size: 12px;
  cursor: pointer;
}

.cart-bar {
  position: sticky;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: #fff;
  border-top: 1px solid #ebedf0;
}

.cart-bar__label {
  font-size: 13px;
  color: #646566;
}

.cart-bar__total {
  flex: 1;
  text-align: right;
  font-size: 13px;
}
</style>
