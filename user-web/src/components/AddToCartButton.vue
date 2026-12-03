<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getToken } from '@/api/http'
import { addToCart } from '@/api/cart'
import { PRODUCT_STATUS } from '@/config/api'
import { useToast } from '@/composables/useToast'
import ShopIcon from './ShopIcon.vue'

const props = defineProps({
  product: { type: Object, required: true },
  quantity: { type: Number, default: 1 },
  variant: { type: String, default: 'outline' }
})
const route = useRoute()
const router = useRouter()
const toast = useToast()
const pending = computed(() => pendingIds.has(props.product.id))
const unavailable = computed(() => {
  if (props.product.status !== PRODUCT_STATUS.ON_SALE) return '已下架'
  if (!(props.product.stock_quantity > 0)) return '已售罄'
  return ''
})

async function add() {
  if (pending.value || unavailable.value) return
  if (!getToken()) {
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  const id = props.product.id
  pendingIds.add(id)
  try {
    await addToCart({ product_id: id, quantity: props.quantity })
    toast.success('已加入购物车', { to: '/cart', label: '查看购物车' })
  } catch (error) {
    toast.error(error?.message || '加入购物车失败，请重试')
  } finally {
    pendingIds.delete(id)
  }
}
</script>

<script>
import { reactive } from 'vue'

// 同一商品可能同时出现在推荐和分类列表中。
const pendingIds = reactive(new Set())
</script>

<template>
  <button
    class="add-cart"
    :class="`add-cart--${variant}`"
    type="button"
    :disabled="pending || !!unavailable"
    @click="add"
  >
    <ShopIcon v-if="!unavailable" name="cart" :size="15" />
    <span>{{ unavailable || (pending ? '加入中…' : '加入购物车') }}</span>
  </button>
</template>

<style scoped>
.add-cart {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  white-space: nowrap;
  padding: 8px 15px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.2;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}

.add-cart--outline {
  border: 1px solid var(--color-border);
  background: #fff;
  color: var(--color-primary);
}

.add-cart--outline:hover:enabled {
  border-color: var(--color-primary);
  background: var(--color-tint);
}

.add-cart--primary {
  border: 1px solid transparent;
  background: var(--color-primary);
  color: #fff;
  padding: 11px 24px;
  font-size: 14px;
}

.add-cart--primary:hover:enabled {
  background: var(--color-primary-hover);
  box-shadow: 0 2px 8px rgba(26, 115, 232, 0.32);
}

.add-cart:disabled {
  border-color: transparent;
  background: var(--color-surface-hover);
  color: var(--color-text-muted);
  cursor: not-allowed;
}
</style>
