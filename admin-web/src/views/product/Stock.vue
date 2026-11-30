<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input v-model="query.keyword" placeholder="搜索商品名称" clearable style="width: 240px" @keyup.enter="load" />
        <el-checkbox v-model="onlyLow" @change="load">仅看低库存（≤ {{ LOW_STOCK_THRESHOLD }}）</el-checkbox>
        <el-button type="primary" @click="load">查询</el-button>
      </div>

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="name" label="商品名称" min-width="180" />
        <el-table-column prop="stock_quantity" label="当前库存" width="120">
          <template #default="{ row }">
            <span :style="{ color: row.stock_quantity <= LOW_STOCK_THRESHOLD ? '#f56c6c' : '#303133', fontWeight: row.stock_quantity <= LOW_STOCK_THRESHOLD ? 600 : 400 }">
              {{ row.stock_quantity }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="PRODUCT_STATUS[row.status]?.type">{{ PRODUCT_STATUS[row.status]?.text || row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">调整库存</el-button>
            <el-button link type="primary" @click="openLogs(row)">流水</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" title="调整库存" width="420px">
      <el-form label-width="100px">
        <el-form-item label="商品">{{ current?.name }}</el-form-item>
        <el-form-item label="新库存">
          <el-input-number v-model="quantity" :min="0" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submit">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="logsVisible" title="库存流水" width="700px">
      <el-table :data="logs" border size="small">
        <el-table-column prop="order_no" label="订单号" />
        <el-table-column prop="type" label="类型" width="100" />
        <el-table-column prop="quantity" label="数量" width="80" />
        <el-table-column prop="created_at" label="时间" width="180">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="logsVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listStock, listLowStock, updateStock, listStockLogs } from '@/api'
import { formatTime, PRODUCT_STATUS } from '@/utils/format'

const LOW_STOCK_THRESHOLD = 10

const loading = ref(false)
const list = ref([])
const onlyLow = ref(false)
const query = reactive({ keyword: '' })

const dialogVisible = ref(false)
const current = ref(null)
const quantity = ref(0)
const logsVisible = ref(false)
const logs = ref([])

async function load() {
  loading.value = true
  try {
    if (onlyLow.value) {
      // 后端低库存接口：GET /admin/products/low-stock?threshold=
      const low = await listLowStock(LOW_STOCK_THRESHOLD)
      list.value = (low || []).filter((i) =>
        !query.keyword || (i.name || '').includes(query.keyword)
      )
    } else {
      const res = await listStock({ page: 1, page_size: 100, keyword: query.keyword })
      list.value = res.list || []
    }
  } finally {
    loading.value = false
  }
}
function openDialog(row) {
  current.value = row
  quantity.value = row.stock_quantity
  dialogVisible.value = true
}
async function submit() {
  await updateStock(current.value.id, quantity.value)
  ElMessage.success('库存已更新')
  dialogVisible.value = false
  load()
}
async function openLogs(row) {
  logs.value = (await listStockLogs({ product_id: row.id })) || []
  logsVisible.value = true
}
load()
</script>
