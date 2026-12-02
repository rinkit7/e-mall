<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import CoverThumb from '@/components/CoverThumb.vue'
import EmptyState from '@/components/EmptyState.vue'
import { fetchCart, removeCartItem, updateCartItem } from '@/api/cart'
import { CART_QUANTITY_MAX, formatCent } from '@/config/api'
import { loadSelection, saveSelection } from '@/utils/cartSelection'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/composables/useToast'

const router = useRouter()
const userStore = useUserStore()
const toast = useToast()

const items = ref([])
const checked = ref([])
const loading = ref(true)
const loadError = ref('')
const pending = ref(new Set())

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
  loadError.value = ''
  try {
    items.value = await fetchCart()
    // 只保留仍然存在且可购买的条目，避免已删除 / 已失效的 id 留在勾选里
    const valid = selectableIds.value
    checked.value = loadSelection(userId.value, [...valid]).filter((id) => valid.has(id))
  } catch (error) {
    loadError.value = error?.message || '购物车加载失败'
  } finally {
    loading.value = false
  }
}

function maxQuantity(item) {
  return Math.min(item.stock_quantity ?? CART_QUANTITY_MAX, CART_QUANTITY_MAX)
}

async function changeQuantity(item, delta) {
  const next = Math.min(item.quantity + delta, maxQuantity(item))
  if (pending.value.has(item.id) || next < 1 || next === item.quantity) return
  pending.value.add(item.id)
  try {
    const updated = await updateCartItem(item.id, { quantity: next })
    items.value = items.value.map((row) => row.id === item.id ? updated : row)
    if (updated.available === false) persist(checked.value.filter((id) => id !== item.id))
  } catch (error) {
    toast.error(error?.message || '修改数量失败')
  } finally {
    pending.value.delete(item.id)
  }
}

async function remove(item) {
  if (pending.value.has(item.id)) return
  pending.value.add(item.id)
  try {
    await removeCartItem(item.id)
    items.value = items.value.filter((row) => row.id !== item.id)
    persist(checked.value.filter((id) => id !== item.id))
    toast.success('已从购物车移除')
  } catch (error) {
    toast.error(error?.message || '移除失败')
  } finally {
    pending.value.delete(item.id)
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
    <div class="cart-heading">
      <h1>购物车</h1>
      <span class="muted">{{ items.length }} 种商品</span>
    </div>

    <p v-if="loading" role="status">正在加载购物车…</p>
    <EmptyState v-else-if="loadError" :text="loadError"><button class="btn btn--plain" @click="load">重新加载</button></EmptyState>
    <EmptyState v-else-if="!items.length" text="购物车还是空的">
      <RouterLink to="/category" class="btn btn--primary">去挑选商品</RouterLink>
    </EmptyState>

    <div v-else class="cart-layout">
      <section aria-label="购物车商品">

        <div v-for="item in items" :key="item.id" class="cart-item" :class="{ 'is-unavailable': item.available === false }">
          <button
            class="check"
            :class="{ 'is-on': checkedSet.has(item.id) }"
            type="button"
            :disabled="item.available === false"
            :aria-pressed="checkedSet.has(item.id)"
            :aria-label="checkedSet.has(item.id) ? '取消选择' : '选择'"
            @click="toggle(item.id)"
          />
          <CoverThumb :url="item.cover_url" :size="64" />
          <div class="cart-item__body">
            <RouterLink class="cart-item__name" :to="`/product/${item.product_id}`">{{ item.product_name || '商品已失效' }}</RouterLink>
            <div class="cart-item__meta">
              <span v-if="item.price_cent != null" class="price">¥{{ formatCent(item.price_cent) }}</span>
              <span v-if="item.stock_quantity != null" class="muted">库存 {{ item.stock_quantity }}</span>
              <span v-if="item.available === false" class="tag tag--off">
                {{ item.status === 'OFF_SALE' ? '已下架' : item.status === 'UNAVAILABLE' ? '已失效' : '库存不足' }}
              </span>
            </div>
            <div class="cart-item__actions">
              <div class="stepper">
                <button type="button" aria-label="减少数量" :disabled="pending.has(item.id) || item.quantity <= 1 || maxQuantity(item) < 1 || item.status !== 'ON_SALE'" @click="changeQuantity(item, -1)">−</button>
                <span>{{ item.quantity }}</span>
                <button type="button" aria-label="增加数量" :disabled="pending.has(item.id) || item.available === false || item.quantity >= maxQuantity(item)" @click="changeQuantity(item, 1)">＋</button>
              </div>
              <button class="link-danger" type="button" :disabled="pending.has(item.id)" @click="remove(item)">删除</button>
            </div>
          </div>
        </div>

      </section>
      <aside class="cart-bar">
        <h2>结算明细</h2>
        <button class="select-all" :aria-pressed="allChecked" type="button" @click="toggleAll">
          <span class="check" :class="{ 'is-on': allChecked }"></span>全选可购商品
        </button>
        <div class="cart-bar__total">
          合计 <span class="price">¥{{ formatCent(totalCent) }}</span>
        </div>
        <button class="btn btn--primary" type="button" :disabled="!checkedCount || pending.size > 0" @click="goCheckout">
          结算（{{ checkedCount }}）
        </button>
        <RouterLink to="/category" class="continue">继续选购 →</RouterLink>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.cart-heading { display: flex; align-items: baseline; gap: 14px; margin-bottom: 16px; }
.cart-heading h1 { margin: 0; font-size: 36px; letter-spacing: -.05em; }
.cart-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(230px, 30%); align-items: start; gap: 24px; }
.cart-layout section, .cart-bar { border-radius: 12px; overflow: hidden; border: 1px solid var(--color-border); }
.cart-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 18px;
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
  border-color: var(--color-primary);
  background: var(--color-primary);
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
  display: block;
  font-size: 16px;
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
  top: 18px;
  display: grid;
  gap: 10px;
  padding: 22px;
  background: #fff;
  border-top: 1px solid #ebedf0;
}

.cart-bar h2 { margin: 0; font-size: 20px; }
.select-all { display: flex; gap: 8px; align-items: center; padding: 10px 0; border: 0; background: transparent; cursor: pointer; }
.continue { text-align: center; color: var(--color-primary); font-size: 13px; }
.cart-bar .btn { border-radius: 999px; padding: 12px; }
.stepper button:disabled { opacity: .4; cursor: not-allowed; }

.cart-bar__total {
  flex: 1;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 14px 0;
  border-top: 1px solid var(--color-border);
}
.cart-bar__total .price {
  font-size: 24px;
}
</style>
