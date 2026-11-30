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
        <el-table-column label="操作" width="200">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">调整库存</el-button>
            <el-button link type="info" disabled title="库存流水接口待后端提供">流水（待联调）</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination">
        <el-pagination background layout="total, sizes, prev, pager, next" :total="total"
          v-model:current-page="query.page" v-model:page-size="query.page_size"
          :page-sizes="[10, 20, 50]" @current-change="load" @size-change="load" />
      </div>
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

  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listStock, updateStock } from '@/api'
import { PRODUCT_STATUS } from '@/utils/format'

const LOW_STOCK_THRESHOLD = 10

const loading = ref(false)
const list = ref([])
const onlyLow = ref(false)
const total = ref(0)
// 后端分页上限为 50，page_size 不超过该值
const query = reactive({ keyword: '', page: 1, page_size: 20 })

const dialogVisible = ref(false)
const current = ref(null)
const quantity = ref(0)

async function load() {
  loading.value = true
  try {
    // 统一走商品分页接口（后端 page_size 上限 50）；低库存接口不分页，
    // 仅在「仅看低库存」时叠加前端阈值过滤，分页以商品分页结果为准
    const res = await listStock({ page: query.page, page_size: query.page_size, keyword: query.keyword })
    const rows = res.list || []
    total.value = res.total || 0
    list.value = onlyLow.value
      ? rows.filter((i) => (i.stock_quantity ?? 0) <= LOW_STOCK_THRESHOLD)
      : rows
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
load()
</script>
