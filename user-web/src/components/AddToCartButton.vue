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
  quantity: { type: Number, default: 1 }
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
  <button class="add-cart" type="button" :disabled="pending || !!unavailable" @click="add">
    <ShopIcon v-if="!unavailable" name="cart" :size="16" />
    {{ unavailable || (pending ? '加入中…' : '加入购物车') }}
  </button>
</template>

<style scoped>
.add-cart { display: inline-flex; align-items: center; justify-content: center; gap: 5px; white-space: nowrap; padding: 8px 13px; border: none; border-radius: 999px; background: var(--color-primary); color: white; font-size: 13px; cursor: pointer; }
.add-cart:hover:enabled { background: #0077ed; }
.add-cart:disabled { background: #e8e8ed; color: #66666c; cursor: not-allowed; }
</style>
