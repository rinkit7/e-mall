<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import EmptyState from '@/components/EmptyState.vue'
import { createAfterSale, fetchAfterSales, fetchOrderDetail, fetchOrders } from '@/api/order'
import { AFTER_SALE_STATUS, AFTER_SALE_STATUS_TEXT, formatCent, ORDER_STATUS } from '@/config/api'
import { useToast } from '@/composables/useToast'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const orders = ref([])
const records = ref([])
const orderId = ref(null)
const reason = ref('')
const submitting = ref(false)
const loading = ref(false)
const orderLoadError = ref('')
const hasTargetOrder = computed(() => route.query.order_id !== undefined)
let selectedOrderIsDemo
let loadVersion = 0

/** 只允许对已完成、且尚无售后记录的订单申请 */
const availableOrders = computed(() =>
  orders.value.filter(
    (order) => order.status === ORDER_STATUS.COMPLETED && !order.after_sale
  )
)

/** 审核结论用不同底色区分：待审核待处理、已退款通过、已驳回不通过 */
function statusClass(status) {
  if (status === AFTER_SALE_STATUS.REFUNDED) return 'tag--on'
  if (status === AFTER_SALE_STATUS.REJECTED) return 'tag--danger'
  return 'tag--warn'
}

async function loadOrderOptions(rawId, expectedIsDemo) {
  if (rawId === undefined) {
    const page = await fetchOrders({ page: 1, page_size: 50 })
    return { list: page?.list || [] }
  }

  const id = Number(rawId)
  if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId) || !Number.isSafeInteger(id)) {
    throw new Error('订单编号无效')
  }

  const { order, isDemo } = await fetchOrderDetail(id)
  if (expectedIsDemo !== undefined && isDemo !== expectedIsDemo) {
    throw new Error('订单数据来源已变化，请返回订单详情后重试')
  }
  if (order?.id !== id) throw new Error('订单不存在')
  return { list: [order], isDemo }
}

async function load() {
  const version = ++loadVersion
  const rawId = route.query.order_id
  const expectedIsDemo = hasTargetOrder.value
    ? router.options.history.state?.afterSaleOrderIsDemo
    : undefined
  loading.value = true
  orderId.value = null
  orderLoadError.value = ''
  reason.value = ''

  const orderOptions = loadOrderOptions(rawId, expectedIsDemo)
  const recordSource = hasTargetOrder.value && expectedIsDemo === undefined
    ? orderOptions.then(({ isDemo }) => isDemo, () => undefined)
    : Promise.resolve(expectedIsDemo)
  const [orderResult, saleResult] = await Promise.allSettled([
    orderOptions,
    recordSource.then((isDemo) => fetchAfterSales({ page: 1, page_size: 20 }, isDemo))
  ])
  if (version !== loadVersion) return

  if (orderResult.status === 'fulfilled') {
    orders.value = orderResult.value.list
    selectedOrderIsDemo = orderResult.value.isDemo
    orderId.value = availableOrders.value[0]?.id ?? null
    if (hasTargetOrder.value && !orderId.value) {
      orderLoadError.value = '此订单尚未完成或已有售后申请'
    }
  } else {
    orders.value = []
    orderLoadError.value = orderResult.reason?.message || '订单加载失败'
  }
  if (saleResult.status === 'fulfilled') {
    records.value = saleResult.value?.list || []
  } else {
    records.value = []
    toast.error(saleResult.reason?.message || '售后记录加载失败')
  }
  loading.value = false
}

async function submit() {
  if (submitting.value || loading.value) return
  if (!availableOrders.value.some((order) => order.id === orderId.value)) {
    toast.error('请选择要申请售后的订单')
    return
  }
  const text = reason.value.trim()
  if (!text) {
    toast.error('请填写售后理由')
    return
  }
  if (text.length > 500) {
    toast.error('售后理由不能超过 500 字')
    return
  }
  submitting.value = true
  const version = loadVersion
  try {
    await createAfterSale({ order_id: orderId.value, reason: text }, selectedOrderIsDemo)
    toast.success('售后申请已提交')
    if (version === loadVersion) await load()
  } catch (error) {
    // 40003：已有售后申请
    toast.error(error?.message || '提交失败')
  } finally {
    submitting.value = false
  }
}

function orderNo(id) {
  return orders.value.find((order) => order.id === id)?.order_no || `#${id}`
}

watch(() => route.query.order_id, load, { immediate: true })
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div class="page-header__title">售后</div>
    </div>

    <div class="section">
      <div class="section__title">申请售后</div>
      <div class="section__body stack">
        <p v-if="loading" class="muted" role="status">加载中…</p>
        <EmptyState
          v-else-if="!availableOrders.length"
          :text="orderLoadError || '暂无可申请售后的订单'"
          hint="只有已完成的订单可以申请，且每单只能申请一次"
        />
        <template v-else>
          <div class="field">
            <label class="field__label">选择订单</label>
            <select v-model.number="orderId" class="input" :disabled="hasTargetOrder || submitting">
              <option v-for="order in availableOrders" :key="order.id" :value="order.id">
                {{ order.order_no }} · ¥{{ formatCent(order.total_amount_cent) }}
              </option>
            </select>
          </div>
          <div class="field">
            <label class="field__label">售后理由</label>
            <textarea
              v-model="reason"
              class="textarea"
              rows="3"
              maxlength="500"
              placeholder="说明问题，例如商品破损、少件等（1-500 字）"
            />
            <div class="field__hint">{{ reason.trim().length }} / 500</div>
          </div>
          <button
            class="btn btn--primary btn--block"
            type="button"
            :disabled="submitting"
            @click="submit"
          >
            {{ submitting ? '提交中…' : '提交申请' }}
          </button>
        </template>
      </div>
    </div>

    <div class="section">
      <div class="section__title">
        <span>我的售后</span>
        <span class="muted">{{ records.length }} 条</span>
      </div>
      <EmptyState v-if="!records.length" text="暂无售后记录" />
      <div v-for="record in records" :key="record.id" class="record">
        <div class="row">
          <span class="muted">{{ record.order_no || orderNo(record.order_id) }}</span>
          <span class="tag" :class="statusClass(record.status)">{{ AFTER_SALE_STATUS_TEXT[record.status] || record.status }}</span>
        </div>
        <p class="record__reason">{{ record.reason }}</p>
        <div class="row muted">
          <span>{{ record.created_at?.replace('T', ' ').slice(0, 19) }}</span>
          <span v-if="record.resolved_at">
            {{ record.resolved_at.replace('T', ' ').slice(5, 16) }} 已处理
          </span>
          <span v-if="record.refunded_amount_cent !== null">
            退款 ¥{{ formatCent(record.refunded_amount_cent) }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.record {
  padding: 12px;
  border-top: 1px solid #f2f3f5;
}

.record__reason {
  margin: 8px 0;
  font-size: 13px;
  line-height: 1.6;
}
</style>
