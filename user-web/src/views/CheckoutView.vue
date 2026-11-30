<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import CoverThumb from '@/components/CoverThumb.vue'
import EmptyState from '@/components/EmptyState.vue'
import { fetchAddresses } from '@/api/auth'
import { fetchCart } from '@/api/cart'
import { createOrder } from '@/api/order'
import { formatCent } from '@/config/api'
import { loadSelection, saveSelection } from '@/utils/cartSelection'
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
    items.value = (cart?.list || []).filter((item) => selected.has(item.id))
    addresses.value = list || []
    addressId.value = addresses.value.find((address) => address.is_default)?.id ?? addresses.value[0]?.id ?? null
  } catch (error) {
    toast.error(error?.message || '结算信息加载失败')
  } finally {
    loading.value = false
  }
}

async function submit() {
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
    saveSelection(userId.value, [])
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
  <div class="page">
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

    <div class="section">
      <div class="section__body stack">
        <div class="row">
          <span>商品金额</span>
          <span>¥{{ formatCent(previewCent) }}</span>
        </div>
        <div class="row">
          <span>运费</span>
          <span class="muted">首版无运费</span>
        </div>
        <div class="divider" />
        <div class="row">
          <span>应付金额</span>
          <span class="price total">¥{{ formatCent(previewCent) }}</span>
        </div>
        <p class="muted tip">金额以后端计算为准，此处仅为展示</p>
      </div>
    </div>

    <div class="submit-bar">
      <div class="submit-bar__total">
        应付 <span class="price">¥{{ formatCent(previewCent) }}</span>
      </div>
      <button
        class="btn btn--primary"
        type="button"
        :disabled="submitting || !items.length || !addressId"
        @click="submit"
      >
        {{ submitting ? '提交中…' : '提交订单' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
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
  position: sticky;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: #fff;
  border-top: 1px solid #ebedf0;
}

.submit-bar__total {
  flex: 1;
  font-size: 13px;
}
</style>
