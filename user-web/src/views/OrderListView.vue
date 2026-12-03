<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import EmptyState from '@/components/EmptyState.vue'
import CoverThumb from '@/components/CoverThumb.vue'
import { fetchOrders } from '@/api/order'
import { formatCent, ORDER_STATUS, ORDER_STATUS_TEXT } from '@/config/api'
import { useToast } from '@/composables/useToast'
import { formatCountdown, secondsUntil } from '@/utils/paymentCountdown'

const router = useRouter()
const toast = useToast()

const TABS = [
  { key: '', label: '全部' },
  { key: ORDER_STATUS.PENDING_PAYMENT, label: '待支付' },
  { key: ORDER_STATUS.PENDING_SHIPMENT, label: '待发货' },
  { key: ORDER_STATUS.PENDING_RECEIPT, label: '待收货' },
  { key: ORDER_STATUS.COMPLETED, label: '已完成' },
  { key: ORDER_STATUS.CANCELLED, label: '已取消' }
]

const PAGE_SIZE = 20
const activeTab = ref('')
const orders = ref([])
const loading = ref(false)
const page = ref(1)
const total = ref(0)
const pageCount = computed(() => Math.ceil(total.value / PAGE_SIZE))
let latestRequest = 0

const emptyText = computed(() =>
  activeTab.value ? `暂无${ORDER_STATUS_TEXT[activeTab.value]}订单` : '还没有订单'
)

async function load(nextPage = 1) {
  const request = ++latestRequest
  loading.value = true
  try {
    const data = await fetchOrders({
      status: activeTab.value || undefined,
      page: nextPage,
      page_size: PAGE_SIZE
    })
    if (request !== latestRequest) return
    orders.value = data?.list || []
    page.value = data?.page ?? nextPage
    total.value = data?.total ?? 0
  } catch (error) {
    if (request === latestRequest) toast.error(error?.message || '订单加载失败')
  } finally {
    if (request === latestRequest) loading.value = false
  }
}

function switchTab(key) {
  if (activeTab.value === key) return
  activeTab.value = key
  orders.value = []
  total.value = 0
  page.value = 1
  load()
}

/** 已完成且有未评价明细 → 显示「去评价」 */
function needReview(order) {
  return order.status === ORDER_STATUS.COMPLETED && (order.items || []).some((item) => !item.reviewed)
}

/* ---------------- 待支付倒计时 ---------------- */
/** 当前列表里还有几笔业务在倒计时；都没有就不开定时器 */
const nowMs = ref(Date.now())
let ticker = null
/** 每笔到期订单最多回读 3 次、间隔 4 秒：服务器每 5 秒扫一次，单次回读常拿不到关单结果 */
const MAX_RELOAD_ATTEMPTS = 3
const RELOAD_GAP_MS = 4000
const reloadState = new Map()

function remainingOf(order) {
  return order.status === ORDER_STATUS.PENDING_PAYMENT
    ? secondsUntil(order.payment_expires_at, nowMs.value)
    : null
}

function stopTicker() {
  if (ticker) {
    clearInterval(ticker)
    ticker = null
  }
}

/** 到点且还没用完回读次数 */
function dueForReload(order, now) {
  if (remainingOf(order) !== 0) return false
  const state = reloadState.get(order.id) || { attempts: 0, nextAt: 0 }
  return state.attempts < MAX_RELOAD_ATTEMPTS && state.nextAt <= now
}

function planReload(order, now) {
  const state = reloadState.get(order.id) || { attempts: 0, nextAt: 0 }
  reloadState.set(order.id, { attempts: state.attempts + 1, nextAt: now + RELOAD_GAP_MS })
}

function startTicker() {
  if (ticker) return
  ticker = setInterval(() => {
    nowMs.value = Date.now()
    if (loading.value) return
    // 到期后回读列表，让后端关单后的状态落到界面
    const due = orders.value.find((order) => dueForReload(order, nowMs.value))
    if (due) {
      planReload(due, nowMs.value)
      load(page.value)
    }
  }, 1000)
}

watch(
  () => orders.value.some((order) => remainingOf(order) !== null),
  (hasCountdown) => {
    if (hasCountdown) startTicker()
    else stopTicker()
  }
)

onMounted(load)
onBeforeUnmount(stopTicker)
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div class="page-header__title">我的订单</div>
    </div>

    <div class="tabs">
      <button
        v-for="tab in TABS"
        :key="tab.key"
        class="tabs__item"
        :class="{ 'is-active': activeTab === tab.key }"
        type="button"
        @click="switchTab(tab.key)"
      >
        {{ tab.label }}
      </button>
    </div>

    <EmptyState v-if="!loading && !orders.length" :text="emptyText" />

    <div
      v-for="order in orders"
      :key="order.id"
      class="order"
      @click="router.push(`/orders/${order.id}`)"
    >
      <div class="order__head">
        <span class="muted">{{ order.order_no }}</span>
        <span class="tag" :class="`tag--${
          order.status === 'CANCELLED' ? 'off'
          : order.status === 'COMPLETED' ? 'on'
          : order.status === 'PENDING_PAYMENT' ? 'danger'
          : 'info'
        }`">{{ ORDER_STATUS_TEXT[order.status] }}</span>
      </div>

      <div v-if="remainingOf(order) !== null" class="order__countdown" :class="{ 'is-over': remainingOf(order) === 0 }">
        {{ remainingOf(order) === 0
          ? '支付已超时，等待系统关闭'
          : `支付剩余 ${formatCountdown(remainingOf(order))}` }}
      </div>

      <div class="order__items">
        <div v-for="item in order.items" :key="item.id" class="order__item">
          <CoverThumb :url="item.product_cover_url" :size="44" />
          <div class="order__item-body">
            <div class="order__item-name">{{ item.product_name }}</div>
            <div class="muted">¥{{ formatCent(item.unit_price_cent) }} × {{ item.quantity }}</div>
          </div>
          <span v-if="item.reviewed" class="tag tag--on">已评价</span>
        </div>
      </div>

      <div class="order__foot">
        <span class="muted">{{ order.created_at?.replace('T', ' ').slice(0, 19) }}</span>
        <span>
          {{ order.paid_at ? '实付' : '应付' }} <span class="price">¥{{ formatCent(order.total_amount_cent) }}</span>
        </span>
      </div>

      <div v-if="needReview(order)" class="order__actions">
        <button
          class="btn btn--primary btn--sm"
          type="button"
          @click.stop="router.push(`/orders/${order.id}`)"
        >
          去评价
        </button>
      </div>
    </div>

    <nav v-if="pageCount > 1" class="pagination" aria-label="订单分页">
      <button class="btn btn--plain btn--sm" type="button" :disabled="loading || page <= 1" @click="load(page - 1)">
        上一页
      </button>
      <span class="muted">第 {{ page }} / {{ pageCount }} 页</span>
      <button class="btn btn--plain btn--sm" type="button" :disabled="loading || page >= pageCount" @click="load(page + 1)">
        下一页
      </button>
    </nav>
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 4px;
  padding: 8px 12px;
  overflow-x: auto;
  background: #fff;
  border-bottom: 1px solid #ebedf0;
}

.tabs__item {
  flex: none;
  padding: 4px 10px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #646566;
  font-size: 12px;
  cursor: pointer;
}

.tabs__item.is-active {
  background: var(--color-tint);
  color: var(--color-primary);
  font-weight: 600;
}

.order {
  margin-top: 10px;
  padding: 12px;
  background: #fff;
  cursor: pointer;
}

.order__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.order__items {
  margin: 8px 0;
}

.order__countdown {
  margin-top: 6px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--color-primary);
}

.order__countdown.is-over {
  color: #969799;
}

.order__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
}

.order__item-body {
  flex: 1;
  min-width: 0;
}

.order__item-name {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 8px;
  border-top: 1px solid #f2f3f5;
  font-size: 12px;
}

.order__actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 12px;
}
</style>
