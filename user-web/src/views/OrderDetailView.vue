<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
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
import { formatCountdown, secondsUntil } from '@/utils/paymentCountdown'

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

const canChangePendingOrder = computed(() => order.value?.status === ORDER_STATUS.PENDING_PAYMENT)
const canReceive = computed(() => order.value?.status === ORDER_STATUS.PENDING_RECEIPT)
const canShipDemo = computed(() => isDemo.value && order.value?.status === ORDER_STATUS.PENDING_SHIPMENT)
/** 整单售后：已完成且尚无售后记录才可申请；真实与降级模式同一条判据（降级模式 Mock 也会写 after_sale） */
const canAfterSale = computed(
  () => order.value?.status === ORDER_STATUS.COMPLETED && !order.value?.after_sale
)
const canReview = computed(() => order.value?.status === ORDER_STATUS.COMPLETED)

/* ---------------- 支付倒计时 ---------------- */
/** 每秒推进的时间基准；只有待支付且后端给了截止时间才启动 */
const nowMs = ref(Date.now())
let ticker = null
let retryTimer = null
/** 组件已卸载：停止定时器与重试回读 */
let disposed = false
/** 已按某个截止时间刷新过状态，避免同一笔订单反复重取 */
let refreshedFor = null
/** 到期确认的间隔与总时长：服务器每 5 秒扫一次，一次刷新常常还拿到待支付 */
const CONFIRM_INTERVAL_MS = 4000
const CONFIRM_WINDOW_MS = 20000
let confirming = false
/** 确认进行中用户又点了「刷新状态」，本轮结束后重新计时，而不是被忽略 */
let restartConfirm = false

const remainingSeconds = computed(() =>
  canChangePendingOrder.value ? secondsUntil(order.value?.payment_expires_at, nowMs.value) : null
)
const paymentExpired = computed(() => remainingSeconds.value === 0)
const countdownText = computed(() =>
  remainingSeconds.value === null ? '' : formatCountdown(remainingSeconds.value)
)

function stopTicker() {
  if (ticker) {
    clearInterval(ticker)
    ticker = null
  }
  if (retryTimer) {
    clearTimeout(retryTimer)
    retryTimer = null
  }
}

function startTicker() {
  if (ticker || remainingSeconds.value === null) return
  ticker = setInterval(() => {
    nowMs.value = Date.now()
  }, 1000)
}

/** 到期后停秒，并重取一次详情确认后端是否已关单（服务器约每 5 秒扫描） */
watch(paymentExpired, async (expired) => {
  if (!expired) return
  stopTicker()
  const key = order.value?.payment_expires_at
  if (!key || refreshedFor === key) return
  refreshedFor = key
  await confirmClosed()
})

/**
 * 到期时后端可能还没扫到这笔订单，单次刷新容易停在「已超时但仍是待支付」。
 * 在 CONFIRM_WINDOW_MS 内每 4 秒回读一次，状态一旦离开待支付就收工；
 * 窗口用尽仍不行，就交给「刷新状态」按钮，不无限轮询。
 */
async function confirmClosed() {
  if (confirming) {
    restartConfirm = true
    return
  }
  confirming = true
  let deadline = Date.now() + CONFIRM_WINDOW_MS
  try {
    while (Date.now() < deadline) {
      if (disposed) return
      if (!order.value || order.value.status !== ORDER_STATUS.PENDING_PAYMENT) return
      await load()
      if (order.value?.status !== ORDER_STATUS.PENDING_PAYMENT) return
      await new Promise((resolve) => {
        retryTimer = setTimeout(resolve, CONFIRM_INTERVAL_MS)
      })
      if (restartConfirm) {
        restartConfirm = false
        deadline = Date.now() + CONFIRM_WINDOW_MS
      }
    }
  } finally {
    confirming = false
  }
}

/** 「刷新状态」：重开一轮确认，避免自动轮次已用尽时点了没反应 */
function onRefreshStatus() {
  if (confirming) {
    restartConfirm = true
    return
  }
  refreshedFor = null
  load()
}

function formatTime(value) {
  return value ? value.replace('T', ' ').slice(0, 19) : ''
}

async function load() {
  loading.value = true
  try {
    const detail = await fetchOrderDetail(orderId)
    order.value = detail.order
    isDemo.value = detail.isDemo
    nowMs.value = Date.now()
    // 只在真的有待支付截止时间时走秒；已支付、已取消或旧订单不占定时器
    if (remainingSeconds.value === 0) {
      stopTicker()
      // 打开页面时就已经过期（或手动刷新时后端还没扫到），同样做有限次确认
      const key = order.value?.payment_expires_at
      if (key && refreshedFor !== key) {
        refreshedFor = key
        confirmClosed()
      }
    } else {
      startTicker()
    }
  } catch (error) {
    toast.error(error?.message || '订单不存在')
  } finally {
    loading.value = false
  }
}

async function run(action, successText) {
  if (acting.value) return false
  acting.value = true
  try {
    order.value = await action()
    toast.success(successText)
    return true
  } catch (error) {
    // 40003 业务规则不通过（如已支付不可取消）直接用后端文案
    toast.error(error?.message || '操作失败')
    return false
  } finally {
    acting.value = false
  }
}

const onCancel = () => run(() => cancelOrder(orderId, isDemo.value), '订单已取消')
/**
 * 支付被拒不一定是本地倒计时到点：本机时钟快几秒时界面还在倒计时，服务端已判超时。
 * 因此失败后只要订单仍是待支付，就回读一次服务端状态，避免界面停在「可支付」。
 */
async function onPay() {
  const paid = await run(() => payOrder(orderId, isDemo.value), '支付成功')
  if (!paid && order.value?.status === ORDER_STATUS.PENDING_PAYMENT) {
    refreshedFor = null
    load()
  }
}
const onReceive = () => run(() => confirmReceipt(orderId, isDemo.value), '已确认收货')
const onShipDemo = () => run(() => shipOrderDemo(orderId, isDemo.value), '已模拟发货')

function openAfterSale() {
  router.push({
    name: 'aftersale',
    query: { order_id: order.value.id },
    state: { afterSaleOrderIsDemo: isDemo.value }
  })
}

function openReview(item) {
  reviewItemId.value = item.id
}

function onReviewed() {
  reviewItemId.value = null
  load()
}

onMounted(load)
onBeforeUnmount(() => {
  disposed = true
  stopTicker()
})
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
          <!-- 待支付才显示；截止时间由后端下发，本地不推算 -->
          <div v-if="remainingSeconds !== null" class="row">
            <span class="muted">支付剩余</span>
            <span v-if="paymentExpired" class="countdown countdown--over">
              已超时，等待系统关闭
            </span>
            <span v-else class="countdown">{{ countdownText }}</span>
          </div>
          <div v-if="paymentExpired" class="muted countdown__hint">
            超过 3 分钟未支付的订单会自动关闭并回补库存。支付按钮已停用，可点下方按钮重新获取状态。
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
        <button v-if="canAfterSale" class="btn btn--plain" type="button" @click="openAfterSale">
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
          v-if="canChangePendingOrder && paymentExpired"
          class="btn btn--plain"
          type="button"
          @click="onRefreshStatus"
        >
          刷新状态
        </button>
        <button
          v-if="canChangePendingOrder"
          class="btn btn--primary"
          type="button"
          :disabled="acting || paymentExpired"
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

.countdown {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: #ee0a24;
}

.countdown--over {
  color: #969799;
  font-weight: 400;
}

.countdown__hint {
  font-size: 12px;
  line-height: 1.5;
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
