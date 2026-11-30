<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-toolbar">
        <el-select v-model="query.status" placeholder="售后状态" clearable style="width: 150px">
          <el-option v-for="(v, k) in AFTER_SALE_STATUS" :key="k" :label="v.text" :value="k" />
        </el-select>
        <el-button type="primary" @click="load">查询</el-button>
      </div>

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="order_no" label="订单号" width="180" />
        <el-table-column prop="username" label="用户" width="120" />
        <el-table-column prop="type" label="类型" width="100">
          <template #default="{ row }">{{ row.type === 'REFUND' ? '仅退款' : row.type }}</template>
        </el-table-column>
        <el-table-column prop="amount_cent" label="退款金额" width="120">
          <template #default="{ row }">{{ formatPrice(row.amount_cent) }}</template>
        </el-table-column>
        <el-table-column prop="reason" label="原因" min-width="160" />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="AFTER_SALE_STATUS[row.status]?.type">{{ AFTER_SALE_STATUS[row.status]?.text || row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="申请时间" width="180">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <template v-if="row.status === 'PENDING'">
              <el-button link type="success" @click="handle(row, 'APPROVED')">同意退款</el-button>
              <el-button link type="danger" @click="handle(row, 'REJECTED')">拒绝</el-button>
            </template>
            <span v-else class="text-muted">已处理</span>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination">
        <el-pagination background layout="total, prev, pager, next" :total="total"
          v-model:current-page="query.page" v-model:page-size="query.page_size" @current-change="load" />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { listAfterSales, handleAfterSale } from '@/api'
import { formatPrice, formatTime, AFTER_SALE_STATUS } from '@/utils/format'

const loading = ref(false)
const list = ref([])
const total = ref(0)
const query = reactive({ page: 1, page_size: 10, status: '' })

async function load() {
  loading.value = true
  try {
    const data = await listAfterSales(query)
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}
async function handle(row, status) {
  const text = status === 'APPROVED' ? '同意退款' : '拒绝申请'
  await ElMessageBox.confirm(`确认${text}？（当前口径：仅退款不自动回补库存）`, '提示', { type: 'warning' })
  await handleAfterSale(row.id, { status })
  ElMessage.success('处理成功')
  load()
}
load()
</script>
