<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import EmptyState from '@/components/EmptyState.vue'
import { createAfterSale, fetchAfterSales, fetchOrders } from '@/api/order'
import { AFTER_SALE_STATUS_TEXT, formatCent, ORDER_STATUS, ORDER_STATUS_TEXT } from '@/config/api'
import { useToast } from '@/composables/useToast'

const route = useRoute()
const toast = useToast()

const orders = ref([])
const records = ref([])
const orderId = ref(null)
const reason = ref('')
const submitting = ref(false)
const loading = ref(false)

/** 只允许对已完成、且尚无售后记录的订单申请 */
const availableOrders = computed(() =>
  orders.value.filter(
    (order) => order.status === ORDER_STATUS.COMPLETED && !order.after_sale
  )
)

async function load() {
  loading.value = true
  try {
    const [orderPage, salePage] = await Promise.all([
      fetchOrders({ page: 1, page_size: 50 }),
      fetchAfterSales({ page: 1, page_size: 20 })
    ])
    orders.value = orderPage?.list || []
    records.value = salePage?.list || []

    const preselect = Number(route.query.order_id)
    if (preselect && availableOrders.value.some((order) => order.id === preselect)) {
      orderId.value = preselect
    } else {
      orderId.value = availableOrders.value[0]?.id ?? null
    }
  } catch (error) {
    toast.error(error?.message || '加载失败')
  } finally {
    loading.value = false
  }
}

async function submit() {
  if (!orderId.value) {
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
  try {
    await createAfterSale({ order_id: orderId.value, reason: text })
    toast.success('售后申请已提交')
    reason.value = ''
    await load()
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

onMounted(load)
</script>

<template>
  <div class="page">
    <div class="page-header">
      <div class="page-header__title">售后</div>
    </div>

    <div class="section">
      <div class="section__title">申请售后</div>
      <div class="section__body stack">
        <EmptyState
          v-if="!availableOrders.length && !loading"
          text="暂无可申请售后的订单"
          hint="只有已完成的订单可以申请，且每单只能申请一次"
        />
        <template v-else>
          <div class="field">
            <label class="field__label">选择订单</label>
            <select v-model.number="orderId" class="input">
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
          <span class="muted">{{ orderNo(record.order_id) }}</span>
          <span class="tag tag--warn">{{ AFTER_SALE_STATUS_TEXT[record.status] || record.status }}</span>
        </div>
        <p class="record__reason">{{ record.reason }}</p>
        <div class="row muted">
          <span>{{ record.created_at?.replace('T', ' ').slice(0, 19) }}</span>
          <span v-if="record.refunded_amount_cent !== null">
            退款 ¥{{ formatCent(record.refunded_amount_cent) }}
          </span>
        </div>
      </div>
      <p class="muted note">
        售后状态枚举（{{ Object.values(AFTER_SALE_STATUS_TEXT).join(' / ') }}）为谢的草案，未定稿
      </p>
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

.note {
  padding: 0 12px 12px;
  line-height: 1.6;
}
</style>
