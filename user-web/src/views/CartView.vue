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
/** 谢：列表保留已下架 / 库存不足条目（available=false），这些不能勾选结算 */
const availableItems = computed(() => items.value.filter((item) => item.available !== false))
const selectableIds = computed(() => new Set(availableItems.value.map((item) => item.id)))
const allChecked = computed(
  () => availableItems.value.length > 0 && checked.value.length === availableItems.value.length
)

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
  if (!selectableIds.value.has(id)) return
  const set = new Set(checked.value)
  set.has(id) ? set.delete(id) : set.add(id)
  persist([...set])
}

function toggleAll() {
  persist(allChecked.value ? [] : availableItems.value.map((item) => item.id))
}

async function load() {
  loading.value = true
  try {
    items.value = await fetchCart()
    // 只保留仍然存在且可购买的条目，避免已删除 / 已失效的 id 留在勾选里
    const valid = selectableIds.value
    const saved = loadSelection(userId.value).filter((id) => valid.has(id))
    // 首次进入默认全选，方便直接结算
    checked.value = saved.length ? saved : [...valid]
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
    const updated = await updateCartItem(item.id, { quantity: next })
    items.value = items.value.map((row) => row.id === item.id ? updated : row)
  } catch (error) {
    toast.error(error?.message || '修改数量失败')
  }
}

async function remove(item) {
  try {
    await removeCartItem(item.id)
    items.value = items.value.filter((row) => row.id !== item.id)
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

    <div v-for="item in items" :key="item.id" class="cart-item" :class="{ 'is-unavailable': item.available === false }">
      <button
        class="check"
        :class="{ 'is-on': checkedSet.has(item.id) }"
        type="button"
        :disabled="item.available === false"
        :aria-label="checkedSet.has(item.id) ? '取消选择' : '选择'"
        @click="toggle(item.id)"
      />
      <CoverThumb :url="item.cover_url" :size="64" />
      <div class="cart-item__body">
        <div class="cart-item__name">{{ item.product_name || '商品已失效' }}</div>
        <div class="cart-item__meta">
          <span v-if="item.price_cent != null" class="price">¥{{ formatCent(item.price_cent) }}</span>
          <span v-if="item.stock_quantity != null" class="muted">库存 {{ item.stock_quantity }}</span>
          <span v-if="item.available === false" class="tag tag--off">
            {{ item.status === 'OFF_SALE' ? '已下架' : item.status === 'UNAVAILABLE' ? '已失效' : '库存不足' }}
          </span>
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

.check:disabled {
  cursor: not-allowed;
  background: #f2f3f5;
}

.cart-item.is-unavailable {
  opacity: 0.65;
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
