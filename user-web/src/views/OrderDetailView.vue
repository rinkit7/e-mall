<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CoverThumb from '@/components/CoverThumb.vue'
import EmptyState from '@/components/EmptyState.vue'
import ReviewForm from '@/components/ReviewForm.vue'
import { cancelOrder, confirmReceipt, fetchOrderDetail, payOrder, shipOrderDemo } from '@/api/order'
import {
  AFTER_SALE_STATUS_TEXT,
  formatCent,
  ORDER_STATUS,
  ORDER_STATUS_TEXT
} from '@/config/api'
import { useToast } from '@/composables/useToast'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const orderId = Number(route.params.id)
const order = ref(null)
const isDemo = ref(false)
const loading = ref(false)
const acting = ref(false)
/** 正在评价的明细 id；null 表示不显示评价表单 */
const reviewItemId = ref(null)

const reviewItem = computed(() =>
  (order.value?.items || []).find((item) => item.id === reviewItemId.value) || null
)

/** 状态时间线：只用后端已有时间戳，不猜中间态 */
const timeline = computed(() => {
  if (!order.value) return []
  const nodes = [
    { label: '下单', at: order.value.created_at },
    { label: '支付', at: order.value.paid_at },
    { label: '发货', at: order.value.shipped_at },
    { label: '收货', at: order.value.received_at }
  ]
  return nodes.filter((node) => node.at)
})

const isPendingPayment = computed(() => order.value?.status === ORDER_STATUS.PENDING_PAYMENT)
// 真实取消和支付入口随 O4、O5 接口一起开放。
const canChangePendingOrder = computed(() => isDemo.value && isPendingPayment.value)
const canReceive = computed(() => isDemo.value && order.value?.status === ORDER_STATUS.PENDING_RECEIPT)
const canShipDemo = computed(() => isDemo.value && order.value?.status === ORDER_STATUS.PENDING_SHIPMENT)
const canAfterSale = computed(() => isDemo.value && order.value?.status === ORDER_STATUS.COMPLETED)
const canReview = computed(() => order.value?.status === ORDER_STATUS.COMPLETED)

function formatTime(value) {
  return value ? value.replace('T', ' ').slice(0, 19) : ''
}

async function load() {
  loading.value = true
  try {
    const detail = await fetchOrderDetail(orderId)
    order.value = detail.order
    isDemo.value = detail.isDemo
  } catch (error) {
    toast.error(error?.message || '订单不存在')
  } finally {
    loading.value = false
  }
}

async function run(action, successText) {
  if (acting.value) return
  acting.value = true
  try {
    order.value = await action()
    toast.success(successText)
  } catch (error) {
    // 40003 业务规则不通过（如已支付不可取消）直接用后端文案
    toast.error(error?.message || '操作失败')
  } finally {
    acting.value = false
  }
}

const onCancel = () => run(() => cancelOrder(orderId, isDemo.value), '订单已取消')
const onPay = () => run(() => payOrder(orderId, isDemo.value), '支付成功')
const onReceive = () => run(() => confirmReceipt(orderId, isDemo.value), '已确认收货')
const onShipDemo = () => run(() => shipOrderDemo(orderId, isDemo.value), '已模拟发货')

function openReview(item) {
  reviewItemId.value = item.id
}

function onReviewed() {
  reviewItemId.value = null
  load()
}

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-header">
      <button class="btn btn--plain btn--sm" type="button" @click="router.push('/orders')">
        返回
      </button>
      <div class="page-header__title">订单详情</div>
    </div>

    <EmptyState v-if="!loading && !order" text="订单不存在" hint="可能已被删除，或不属于当前账号" />

    <template v-if="order">
      <div class="section">
        <div class="section__body stack">
          <div class="row">
            <span class="status">{{ ORDER_STATUS_TEXT[order.status] }}</span>
            <span class="muted">{{ order.order_no }}</span>
          </div>
          <!-- 售后成功后订单状态不变，用标签附加展示（谢的口径） -->
          <div v-if="order.after_sale" class="row">
            <span class="muted">售后进度</span>
            <span class="tag tag--warn">{{ AFTER_SALE_STATUS_TEXT[order.after_sale.status] }}</span>
          </div>
        </div>
      </div>

      <div class="section">
        <div class="section__title">收货信息</div>
        <div class="section__body stack">
          <div class="row">
            <span>{{ order.recipient_name }}</span>
            <span class="muted">{{ order.recipient_phone }}</span>
          </div>
          <div class="muted">{{ order.address_line }}</div>
          <div v-if="order.tracking_no" class="row">
            <span class="muted">{{ order.carrier_name }}</span>
            <span class="muted">{{ order.tracking_no }}</span>
          </div>
        </div>
      </div>

      <div class="section">
        <div class="section__title">商品明细</div>
        <div v-for="item in order.items" :key="item.id" class="item">
          <CoverThumb :url="item.product_cover_url" :size="56" />
          <div class="item__body">
            <div class="item__name">{{ item.product_name }}</div>
            <div class="muted">¥{{ formatCent(item.unit_price_cent) }} × {{ item.quantity }}</div>
            <div class="item__tags">
              <span v-if="item.reviewed" class="tag tag--on">已评价</span>
              <button
                v-else-if="canReview"
                class="btn btn--plain btn--sm"
                type="button"
                @click="openReview(item)"
              >
                评价
              </button>
            </div>
          </div>
          <div class="price">¥{{ formatCent(item.unit_price_cent * item.quantity) }}</div>
        </div>
        <div class="section__body row">
          <span class="muted">{{ order.paid_at ? '实付金额' : '应付金额' }}</span>
          <span class="price total">¥{{ formatCent(order.total_amount_cent) }}</span>
        </div>
      </div>

      <div v-if="reviewItem" class="section">
        <ReviewForm
          :order-item-id="reviewItem.id"
          :product-name="reviewItem.product_name"
          @submitted="onReviewed"
          @cancel="reviewItemId = null"
        />
      </div>

      <div class="section">
        <div class="section__title">状态时间线</div>
        <div class="section__body">
          <div v-for="node in timeline" :key="node.label" class="timeline">
            <span class="timeline__dot" />
            <span class="timeline__label">{{ node.label }}</span>
            <span class="muted">{{ formatTime(node.at) }}</span>
          </div>
        </div>
      </div>

      <p v-if="isPendingPayment && !canChangePendingOrder" class="section__body muted">
        支付和取消暂未开放
      </p>
      <div v-if="canChangePendingOrder || canAfterSale || canShipDemo || canReceive" class="actions">
        <button
          v-if="canChangePendingOrder"
          class="btn btn--plain"
          type="button"
          :disabled="acting"
          @click="onCancel"
        >
          取消订单
        </button>
        <button v-if="canAfterSale" class="btn btn--plain" type="button" @click="router.push(`/aftersale?order_id=${order.id}`)">
          申请售后
        </button>
        <!-- 演示专用按钮：真实项目里发货由运营后台（张）完成，用户端不出现入口 -->
        <button
          v-if="canShipDemo"
          class="btn btn--plain"
          type="button"
          :disabled="acting"
          @click="onShipDemo"
        >
          模拟发货（演示）
        </button>
        <button
          v-if="canReceive"
          class="btn btn--primary"
          type="button"
          :disabled="acting"
          @click="onReceive"
        >
          确认收货
        </button>
        <button
          v-if="canChangePendingOrder"
          class="btn btn--primary"
          type="button"
          :disabled="acting"
          @click="onPay"
        >
          去支付
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.status {
  font-size: 16px;
  font-weight: 700;
}

.item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-top: 1px solid #f2f3f5;
}

.item__body {
  flex: 1;
  min-width: 0;
}

.item__name {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item__tags {
  margin-top: 4px;
}

.total {
  font-size: 16px;
}

.timeline {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  font-size: 13px;
}

.timeline__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #ee0a24;
}

.timeline__label {
  width: 36px;
  color: #646566;
}

.actions {
  position: sticky;
  bottom: 0;
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  padding: 10px 12px;
  background: #fff;
  border-top: 1px solid #ebedf0;
}
</style>
