<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input v-model="query.keyword" placeholder="搜索订单号 / 用户名" clearable style="width: 240px" @keyup.enter="load" />
        <el-select v-model="query.status" placeholder="订单状态" clearable style="width: 150px">
          <el-option v-for="(v, k) in ORDER_STATUS" :key="k" :label="v.text" :value="k" />
        </el-select>
        <el-button type="primary" @click="load">查询</el-button>
        <div class="spacer"></div>
        <el-tag type="warning">待发货 {{ pendingCount }} 笔</el-tag>
      </div>

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="order_no" label="订单号" width="180" />
        <el-table-column prop="username" label="用户" width="120" />
        <el-table-column prop="pay_amount_cent" label="应付金额" width="120">
          <template #default="{ row }">{{ formatPrice(row.pay_amount_cent) }}</template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="120">
          <template #default="{ row }">
            <el-tag :type="ORDER_STATUS[row.status]?.type">{{ ORDER_STATUS[row.status]?.text || row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="carrier_name" label="承运方" width="110" />
        <el-table-column prop="tracking_no" label="运单号" width="150" />
        <el-table-column prop="created_at" label="下单时间" width="180">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-button v-if="row.status === 'PENDING_SHIPMENT'" link type="primary" @click="openShip(row)">发货</el-button>
            <el-button v-if="row.status === 'PENDING_PAYMENT'" link type="warning" @click="cancel(row)">取消</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination">
        <el-pagination background layout="total, sizes, prev, pager, next" :total="total"
          v-model:current-page="query.page" v-model:page-size="query.page_size" :page-sizes="[10, 20, 50]"
          @current-change="load" @size-change="load" />
      </div>
    </el-card>

    <!-- 订单详情 -->
    <el-dialog v-model="detailVisible" title="订单详情" width="720px">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="订单号">{{ detail?.order_no }}</el-descriptions-item>
        <el-descriptions-item label="状态">
          <el-tag :type="ORDER_STATUS[detail?.status]?.type">{{ ORDER_STATUS[detail?.status]?.text || detail?.status }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="收货人">{{ detail?.receiver_name }}</el-descriptions-item>
        <el-descriptions-item label="手机号">{{ detail?.receiver_phone }}</el-descriptions-item>
        <el-descriptions-item label="收货地址" :span="2">{{ detail?.full_address }}</el-descriptions-item>
        <el-descriptions-item label="应付金额">{{ formatPrice(detail?.pay_amount_cent) }}</el-descriptions-item>
        <el-descriptions-item label="支付方式">模拟支付</el-descriptions-item>
        <el-descriptions-item label="承运方">{{ detail?.carrier_name || '-' }}</el-descriptions-item>
        <el-descriptions-item label="运单号">{{ detail?.tracking_no || '-' }}</el-descriptions-item>
      </el-descriptions>
      <el-table :data="detail?.items || []" border size="small" style="margin-top: 16px">
        <el-table-column prop="product_name" label="商品" />
        <el-table-column prop="price_cent" label="单价">
          <template #default="{ row }">{{ formatPrice(row.price_cent) }}</template>
        </el-table-column>
        <el-table-column prop="quantity" label="数量" width="80" />
      </el-table>
      <template #footer><el-button @click="detailVisible = false">关闭</el-button></template>
    </el-dialog>

    <!-- 发货弹窗：IT-MAIN-07 后台录入物流并发货 -->
    <el-dialog v-model="shipVisible" title="录入物流并发货" width="460px">
      <el-form ref="shipRef" :model="shipForm" :rules="shipRules" label-width="90px">
        <el-form-item label="订单号">{{ current?.order_no }}</el-form-item>
        <el-form-item label="承运方" prop="carrier_name">
          <el-input v-model="shipForm.carrier_name" placeholder="如：校园驿站" />
        </el-form-item>
        <el-form-item label="运单号" prop="tracking_no">
          <el-input v-model="shipForm.tracking_no" placeholder="请输入运单号" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="shipVisible = false">取消</el-button>
        <el-button type="primary" @click="submitShip">确认发货</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { listOrders, getOrder, shipOrder, cancelOrder } from '@/api'
import { formatPrice, formatTime, ORDER_STATUS } from '@/utils/format'

const loading = ref(false)
const list = ref([])
const total = ref(0)
const query = reactive({ page: 1, page_size: 10, keyword: '', status: '' })
const pendingCount = computed(() => list.value.filter((i) => i.status === 'PENDING_SHIPMENT').length)

const detailVisible = ref(false)
const detail = ref(null)
const shipVisible = ref(false)
const current = ref(null)
const shipRef = ref()
const shipForm = reactive({ carrier_name: '', tracking_no: '' })
const shipRules = {
  carrier_name: [{ required: true, message: '请输入承运方', trigger: 'blur' }],
  tracking_no: [{ required: true, message: '请输入运单号', trigger: 'blur' }],
}

async function load() {
  loading.value = true
  try {
    const data = await listOrders(query)
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}
async function openDetail(row) {
  detail.value = await getOrder(row.id)
  detailVisible.value = true
}
function openShip(row) {
  current.value = row
  shipForm.carrier_name = ''
  shipForm.tracking_no = ''
  shipVisible.value = true
}
async function submitShip() {
  await shipRef.value.validate()
  await shipOrder(current.value.id, { ...shipForm })
  ElMessage.success('发货成功，订单已转为待收货')
  shipVisible.value = false
  load()
}
async function cancel(row) {
  await ElMessageBox.confirm(`确认取消订单「${row.order_no}」？`, '提示', { type: 'warning' })
  await cancelOrder(row.id)
  ElMessage.success('订单已取消')
  load()
}
load()
</script>
