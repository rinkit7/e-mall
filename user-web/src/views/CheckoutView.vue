<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import CoverThumb from '@/components/CoverThumb.vue'
import EmptyState from '@/components/EmptyState.vue'
import { fetchAddresses } from '@/api/auth'
import { fetchCart } from '@/api/cart'
import { createOrder } from '@/api/order'
import { formatCent } from '@/config/api'
import { clearSelection, loadSelection } from '@/utils/cartSelection'
import { useUserStore } from '@/stores/user'
import { useToast } from '@/composables/useToast'

const router = useRouter()
const userStore = useUserStore()
const toast = useToast()

const items = ref([])
const addresses = ref([])
const addressId = ref(null)
const submitting = ref(false)
const loading = ref(false)

const userId = computed(() => userStore.profile?.id ?? null)

/** 仅用于展示：最终应付金额以后端返回为准 */
const previewCent = computed(() =>
  items.value.reduce((sum, item) => sum + item.price_cent * item.quantity, 0)
)

const selectedAddress = computed(() =>
  addresses.value.find((address) => address.id === addressId.value) || null
)

async function load() {
  loading.value = true
  try {
    const [cart, list] = await Promise.all([fetchCart(), fetchAddresses()])
    const selected = new Set(loadSelection(userId.value))
    // 只结算勾选条目；勾选为空时视为异常，回购物车重选
    const valid = cart.filter((item) => selected.has(item.id) && item.available !== false)
    if (valid.length !== selected.size) {
      toast.error('部分商品已失效，请重新确认购物车')
      await router.replace('/cart')
      return
    }
    items.value = valid
    addresses.value = list || []
    addressId.value = addresses.value.find((address) => address.is_default)?.id ?? addresses.value[0]?.id ?? null
  } catch (error) {
    toast.error(error?.message || '结算信息加载失败')
  } finally {
    loading.value = false
  }
}

async function submit() {
  if (submitting.value || !items.value.length) return
  if (!addressId.value) {
    toast.error('请先选择收货地址')
    return
  }
  submitting.value = true
  try {
    // 只提交条目 id 与地址 id，金额由后端计算（谢、朱的口径）
    const order = await createOrder({
      cart_item_ids: items.value.map((item) => item.id),
      address_id: addressId.value
    })
    clearSelection(userId.value)
    toast.success('下单成功，请完成支付')
    router.replace(`/orders/${order.id}`)
  } catch (error) {
    // 40911 库存不足、40003 业务规则不通过都直接用后端文案
    toast.error(error?.message || '下单失败')
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  if (!userStore.profile) await userStore.loadProfile().catch(() => null)
  await load()
})
</script>

<template>
  <div class="page checkout">
    <div class="page-header">
      <button class="btn btn--plain btn--sm" type="button" @click="router.back()">返回</button>
      <div class="page-header__title">确认订单</div>
    </div>

    <div class="section">
      <div class="section__title">
        <span>收货地址</span>
        <button class="btn btn--plain btn--sm" type="button" @click="router.push('/address')">
          管理
        </button>
      </div>
      <div v-if="selectedAddress" class="section__body">
        <div class="addr-line">
          <span class="addr-line__name">{{ selectedAddress.recipient_name }}</span>
          <span class="muted">{{ selectedAddress.recipient_phone }}</span>
          <span v-if="selectedAddress.is_default" class="tag tag--info">默认</span>
        </div>
        <div class="addr-detail">{{ selectedAddress.address_line }}</div>
        <select v-if="addresses.length > 1" v-model.number="addressId" class="input addr-select">
          <option v-for="address in addresses" :key="address.id" :value="address.id">
            {{ address.recipient_name }} · {{ address.address_line }}
          </option>
        </select>
      </div>
      <EmptyState v-else text="还没有收货地址" hint="先去「我的 → 收货地址」添加一条">
        <button class="btn btn--primary btn--sm" type="button" @click="router.push('/address')">
          去添加
        </button>
      </EmptyState>
    </div>

    <div class="section">
      <div class="section__title">
        <span>商品明细</span>
        <span class="muted">共 {{ items.length }} 件</span>
      </div>
      <EmptyState v-if="!loading && !items.length" text="没有待结算的商品" hint="回购物车重新勾选" />
      <div v-for="item in items" :key="item.id" class="checkout-item">
        <CoverThumb :url="item.cover_url" :size="52" />
        <div class="checkout-item__body">
          <div class="checkout-item__name">{{ item.product_name }}</div>
          <div class="muted">¥{{ formatCent(item.price_cent) }} × {{ item.quantity }}</div>
        </div>
        <div class="price">¥{{ formatCent(item.price_cent * item.quantity) }}</div>
      </div>
    </div>

    <aside class="section checkout-summary">
      <h2>结算明细</h2>
      <div class="section__body stack">
        <div class="row">
          <span>商品金额</span>
          <span>¥{{ formatCent(previewCent) }}</span>
        </div>
        <div class="row">
          <span>运费</span>
          <span class="muted">免运费</span>
        </div>
        <div class="divider" />
        <div class="row">
          <span>应付金额</span>
          <span class="price total">¥{{ formatCent(previewCent) }}</span>
        </div>
        <p class="muted tip">实际应付金额以提交订单时为准</p>
      </div>
      <div class="submit-bar">
        <button
          class="btn btn--primary"
          type="button"
          :disabled="submitting || !items.length || !addressId"
          @click="submit"
        >
          {{ submitting ? '提交中…' : '提交订单' }}
        </button>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.checkout { display: grid; gap: 16px 24px; grid-template-columns: minmax(0, 1fr) minmax(230px, 30%); align-content: start; align-items: start; }
.checkout > .page-header { grid-column: 1 / -1; }
.checkout > .section { grid-column: 1; margin: 0; padding: 8px; border: 1px solid var(--color-border); }
.checkout > .checkout-summary { grid-column: 2; grid-row: 2 / span 2; position: sticky; top: 18px; padding: 14px; }
.checkout-summary h2 { margin: 4px 12px; font-size: 20px; }
.checkout-summary .btn { width: 100%; border-radius: 999px; padding: 12px; }
.addr-line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.addr-line__name {
  font-size: 14px;
  font-weight: 600;
}

.addr-detail {
  margin-top: 6px;
  font-size: 13px;
  color: #646566;
}

.addr-select {
  margin-top: 10px;
  font-size: 13px;
}

.checkout-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-top: 1px solid #f2f3f5;
}

.checkout-item__body {
  flex: 1;
  min-width: 0;
}

.checkout-item__name {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.total {
  font-size: 16px;
}

.tip {
  margin: 0;
}

.submit-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: #fff;
  border-top: 1px solid #ebedf0;
}

</style>
