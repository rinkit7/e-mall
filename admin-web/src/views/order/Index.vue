<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input
          v-model="query.keyword"
          placeholder="搜索订单号 / 收货人"
          clearable
          style="width: 260px"
          @keyup.enter="search"
        />
        <el-select v-model="query.status" placeholder="订单状态" clearable style="width: 150px">
          <el-option v-for="(v, k) in ORDER_STATUS" :key="k" :label="v.text" :value="k" />
        </el-select>
        <!-- min 取 0 而非 1：输入 0 或负数交给 normalizeUserIdFilter 归为「未填」。
             若在这里夹到 1，用户以为清空了筛选，实际查的是用户 1 的订单。 -->
        <el-input-number
          v-model="query.user_id"
          placeholder="用户 ID"
          :min="0"
          :precision="0"
          :controls="false"
          :value-on-clear="null"
          style="width: 130px"
        />
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="reset">重置</el-button>
        <div class="spacer"></div>
        <el-tag v-if="pendingShipmentCount !== null" type="warning" effect="plain">
          待发货 {{ pendingShipmentCount }} 笔
        </el-tag>
      </div>

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="order_no" label="订单号" min-width="230" />
        <el-table-column prop="user_id" label="用户 ID" width="90" />
        <el-table-column prop="recipient_name" label="收货人" width="110">
          <template #default="{ row }">{{ row.recipient_name || '-' }}</template>
        </el-table-column>
        <el-table-column prop="total_amount_cent" label="应付金额" width="110" align="right">
          <template #default="{ row }">{{ formatPrice(row.total_amount_cent) }}</template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="105">
          <template #default="{ row }">
            <el-tag :type="ORDER_STATUS[row.status]?.type">
              {{ ORDER_STATUS[row.status]?.text || row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="carrier_name" label="承运方" width="120">
          <template #default="{ row }">{{ row.carrier_name || '-' }}</template>
        </el-table-column>
        <el-table-column prop="tracking_no" label="运单号" width="150">
          <template #default="{ row }">{{ row.tracking_no || '-' }}</template>
        </el-table-column>
        <el-table-column prop="created_at" label="下单时间" width="175">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-tooltip
              v-if="!isShippableStatus(row.status)"
              :content="shipDisabledHint(row)"
              placement="top"
            >
              <span class="btn-disabled-wrap">
                <el-button link type="primary" disabled>发货</el-button>
              </span>
            </el-tooltip>
            <el-button v-else link type="primary" @click="openShip(row)">发货</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination">
        <el-pagination
          background
          layout="total, sizes, prev, pager, next"
          :total="total"
          :current-page="query.page"
          :page-size="query.page_size"
          :page-sizes="[10, 20, 50]"
          @current-change="onPageChange"
          @size-change="onSizeChange"
        />
      </div>
    </el-card>

    <el-drawer
      v-model="detailVisible"
      title="订单详情"
      size="640px"
      @closed="onDetailClosed"
    >
      <div v-loading="detailLoading">
        <template v-if="detail">
          <el-descriptions :column="2" border>
            <el-descriptions-item label="订单号" :span="2">{{ detail.order_no }}</el-descriptions-item>
            <el-descriptions-item label="用户 ID">{{ detail.user_id ?? '-' }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="ORDER_STATUS[detail.status]?.type">
                {{ ORDER_STATUS[detail.status]?.text || detail.status }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="应付金额">{{ formatPrice(detail.total_amount_cent) }}</el-descriptions-item>
            <el-descriptions-item label="收货人">{{ detail.recipient_name || '-' }}</el-descriptions-item>
            <el-descriptions-item label="联系电话">{{ detail.recipient_phone || '-' }}</el-descriptions-item>
            <el-descriptions-item label="收货地址" :span="2">{{ detail.address_line || '-' }}</el-descriptions-item>
            <el-descriptions-item label="承运方">{{ detail.carrier_name || '-' }}</el-descriptions-item>
            <el-descriptions-item label="运单号">{{ detail.tracking_no || '-' }}</el-descriptions-item>
            <el-descriptions-item label="下单时间">{{ formatTime(detail.created_at) }}</el-descriptions-item>
            <el-descriptions-item label="支付时间">{{ formatTime(detail.paid_at) }}</el-descriptions-item>
            <el-descriptions-item label="发货时间">{{ formatTime(detail.shipped_at) }}</el-descriptions-item>
            <el-descriptions-item label="收货时间">{{ formatTime(detail.received_at) }}</el-descriptions-item>
          </el-descriptions>

          <h4 class="section-title">商品明细</h4>
          <el-table :data="detail.items || []" border size="small">
            <el-table-column prop="product_name" label="商品" min-width="180" />
            <el-table-column prop="unit_price_cent" label="单价" width="100" align="right">
              <template #default="{ row }">{{ formatPrice(row.unit_price_cent) }}</template>
            </el-table-column>
            <el-table-column prop="quantity" label="数量" width="80" align="center" />
            <el-table-column label="小计" width="110" align="right">
              <template #default="{ row }">
                {{ formatPrice((row.unit_price_cent || 0) * (row.quantity || 0)) }}
              </template>
            </el-table-column>
            <el-table-column prop="reviewed" label="已评价" width="90" align="center">
              <template #default="{ row }">{{ row.reviewed ? '是' : '否' }}</template>
            </el-table-column>
          </el-table>

          <template v-if="detail.after_sale">
            <h4 class="section-title">售后信息</h4>
            <el-descriptions :column="2" border>
              <el-descriptions-item label="售后状态">
                <el-tag :type="AFTER_SALE_STATUS[detail.after_sale.status]?.type">
                  {{ AFTER_SALE_STATUS[detail.after_sale.status]?.text || detail.after_sale.status }}
                </el-tag>
              </el-descriptions-item>
              <el-descriptions-item label="退款金额">
                {{
                  detail.after_sale.refunded_amount_cent === null
                    ? '-'
                    : formatPrice(detail.after_sale.refunded_amount_cent)
                }}
              </el-descriptions-item>
              <el-descriptions-item label="申请原因" :span="2">{{ detail.after_sale.reason || '-' }}</el-descriptions-item>
              <el-descriptions-item label="申请时间">{{ formatTime(detail.after_sale.created_at) }}</el-descriptions-item>
              <el-descriptions-item label="处理时间">{{ formatTime(detail.after_sale.resolved_at) }}</el-descriptions-item>
            </el-descriptions>
          </template>

          <div class="drawer-actions">
            <el-button
              v-if="isShippableStatus(detail.status)"
              type="primary"
              @click="openShip(detail)"
            >
              录入物流发货
            </el-button>
            <el-button @click="detailVisible = false">关闭</el-button>
          </div>
        </template>
        <el-empty v-else-if="!detailLoading" description="未获取到订单详情" :image-size="80" />
      </div>
    </el-drawer>

    <el-dialog v-model="shipVisible" title="录入物流发货" width="460px">
      <el-form ref="shipFormRef" :model="shipForm" :rules="shipRules" label-width="90px">
        <el-form-item label="订单号">
          <span class="mono">{{ shipTarget?.order_no || '-' }}</span>
        </el-form-item>
        <el-form-item label="承运方" prop="carrier_name">
          <el-input
            v-model="shipForm.carrier_name"
            placeholder="如：校园驿站"
            maxlength="64"
            show-word-limit
          />
        </el-form-item>
        <el-form-item label="运单号" prop="tracking_no">
          <el-input
            v-model="shipForm.tracking_no"
            placeholder="保留前导零，如：000123"
            maxlength="64"
            show-word-limit
          />
        </el-form-item>
        <el-alert
          type="info"
          :closable="false"
          show-icon
          title="发货后订单进入待收货并通知用户；物流信息与已保存记录不一致时后端返回 40003。"
        />
      </el-form>
      <template #footer>
        <el-button @click="shipVisible = false">取消</el-button>
        <el-button type="primary" :loading="shipSubmitting" @click="submitShip">确认发货</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listOrders, getOrder, shipOrder } from '@/api'
import { usePagedList } from '@/composables/usePagedList'
import {
  createLatestRequestGuard,
  isShippableStatus,
  normalizeShipPayload,
  normalizeUserIdFilter,
  SHIP_FIELD_MAX_LENGTH,
} from '@/utils/domain'
import { formatPrice, formatTime, ORDER_STATUS, AFTER_SALE_STATUS } from '@/utils/format'

function fetchOrders(params) {
  return listOrders({ ...params, user_id: normalizeUserIdFilter(params.user_id) })
}

const {
  loading,
  list,
  total,
  query,
  load,
  search,
  reset,
  onPageChange,
  onSizeChange,
} = usePagedList(fetchOrders, { keyword: '', status: '', user_id: null })

const pendingShipmentCount = ref(null)

/** 待发货笔数：单独取一次总数，失败时保持「—」不干扰列表 */
async function loadPendingCount() {
  try {
    const data = await listOrders(
      { status: 'PENDING_SHIPMENT', page: 1, page_size: 1 },
      { silent: true }
    )
    pendingShipmentCount.value = Number(data?.total ?? 0)
  } catch {
    pendingShipmentCount.value = null
  }
}

const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref(null)
const detailGuard = createLatestRequestGuard()

function onDetailClosed() {
  detailGuard.invalidate()
}

async function openDetail(row) {
  const token = detailGuard.next()
  detailVisible.value = true
  detail.value = null
  detailLoading.value = true
  try {
    const result = await getOrder(row.id)
    if (!detailGuard.isCurrent(token)) return
    detail.value = result
  } catch {
    // 请求层已提示失败原因；抽屉保持空态，不把异常抛给点击事件
    if (detailGuard.isCurrent(token)) detail.value = null
  } finally {
    if (detailGuard.isCurrent(token)) detailLoading.value = false
  }
}

const shipVisible = ref(false)
const shipSubmitting = ref(false)
const shipTarget = ref(null)
const shipFormRef = ref()
const shipForm = reactive({ carrier_name: '', tracking_no: '' })

function makeLengthValidator(label) {
  return (rule, value, callback) => {
    const text = typeof value === 'string' ? value.trim() : ''
    if (!text) {
      callback(new Error(`请填写${label}`))
      return
    }
    if (text.length > SHIP_FIELD_MAX_LENGTH) {
      callback(new Error(`${label}不能超过 ${SHIP_FIELD_MAX_LENGTH} 个字符`))
      return
    }
    callback()
  }
}

const shipRules = {
  carrier_name: [{ validator: makeLengthValidator('承运方'), trigger: 'blur' }],
  tracking_no: [{ validator: makeLengthValidator('运单号'), trigger: 'blur' }],
}

function shipDisabledHint(row) {
  if (row.status === 'PENDING_PAYMENT') return '订单待支付，支付后才可发货'
  if (row.status === 'PENDING_RECEIPT') return '已发货，等待用户确认收货'
  if (row.status === 'COMPLETED') return '订单已完成，不可再发货'
  if (row.status === 'CANCELLED') return '订单已取消，不可发货'
  return '当前状态不可发货'
}

function openShip(row) {
  shipTarget.value = row
  shipForm.carrier_name = row.carrier_name || ''
  shipForm.tracking_no = row.tracking_no || ''
  shipVisible.value = true
  shipFormRef.value?.clearValidate?.()
}

async function submitShip() {
  try {
    await shipFormRef.value.validate()
  } catch {
    return
  }

  const { valid, message, payload } = normalizeShipPayload(shipForm)
  if (!valid) {
    ElMessage.warning(message)
    return
  }

  shipSubmitting.value = true
  try {
    await shipOrder(shipTarget.value.id, payload)
    ElMessage.success('发货成功')
    shipVisible.value = false
    await load()
    loadPendingCount()
    if (detailVisible.value && detail.value?.id === shipTarget.value.id) {
      const token = detailGuard.next()
      const refreshed = await getOrder(shipTarget.value.id)
      if (detailGuard.isCurrent(token)) {
        detail.value = refreshed
      }
    }
  } catch {
    // 40003 / 网络异常等由请求层提示；保留弹窗与已填内容，便于直接重试
  } finally {
    shipSubmitting.value = false
  }
}

load()
loadPendingCount()
</script>

<style scoped>
.btn-disabled-wrap {
  display: inline-block;
  margin-left: 8px;
}
.section-title {
  margin: 20px 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}
.drawer-actions {
  margin-top: 20px;
  display: flex;
  gap: 8px;
}
.mono {
  font-family: Consolas, Monaco, monospace;
  font-size: 13px;
}
</style>
