<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input
          v-model="query.keyword"
          placeholder="搜索商品名称"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <el-checkbox v-model="onlyLow" @change="onModeChange">
          仅看在售低库存（≤ 阈值）
        </el-checkbox>
        <template v-if="onlyLow">
          <span class="threshold-label">阈值</span>
          <el-input-number
            v-model="threshold"
            :min="0"
            :max="9999"
            :precision="0"
            style="width: 120px"
            @change="search"
          />
        </template>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>

      <el-alert
        v-if="onlyLow"
        type="info"
        :closable="false"
        show-icon
        style="margin-bottom: 12px"
        :title="`低库存视图来自 /admin/products/low-stock?threshold=${threshold}，返回按库存升序的前 100 条在售商品。`"
      />

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="name" label="商品名称" min-width="200" show-overflow-tooltip />
        <el-table-column prop="stock_quantity" label="当前库存" width="120">
          <template #default="{ row }">
            <span
              :style="{
                color: row.stock_quantity <= threshold ? '#f56c6c' : '#303133',
                fontWeight: row.stock_quantity <= threshold ? 600 : 400,
              }"
            >
              {{ row.stock_quantity }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="sales_count" label="累计销量" width="100" />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="PRODUCT_STATUS[row.status]?.type">
              {{ PRODUCT_STATUS[row.status]?.text || row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">调整库存</el-button>
            <el-tooltip content="库存流水接口待后端提供" placement="top">
              <el-button link type="info" disabled>流水（待联调）</el-button>
            </el-tooltip>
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

    <el-dialog v-model="dialogVisible" title="调整库存" width="420px">
      <el-form label-width="90px">
        <el-form-item label="商品">{{ current?.name }}</el-form-item>
        <el-form-item label="当前库存">{{ current?.stock_quantity }}</el-form-item>
        <el-form-item label="目标库存">
          <el-input-number v-model="quantity" :min="0" :precision="0" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="submit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listConfigs, listLowStock, listProducts, updateStock } from '@/api'
import { usePagedList } from '@/composables/usePagedList'
import { PRODUCT_STATUS } from '@/utils/format'

const onlyLow = ref(false)
const threshold = ref(10)
const submitLoading = ref(false)
const dialogVisible = ref(false)
const current = ref(null)
const quantity = ref(0)

async function fetchStockRows(params) {
  if (!onlyLow.value) {
    return listProducts(params)
  }
  const items = (await listLowStock(threshold.value)) || []
  const kw = (params.keyword || '').trim().toLowerCase()
  const filtered = kw
    ? items.filter((item) => (item.name || '').toLowerCase().includes(kw))
    : items
  const start = (params.page - 1) * params.page_size
  return {
    list: filtered.slice(start, start + params.page_size),
    total: filtered.length,
    page: params.page,
    page_size: params.page_size,
  }
}

const {
  loading,
  list,
  total,
  query,
  load,
  search,
  reset: resetPageQuery,
  onPageChange,
  onSizeChange,
} = usePagedList(fetchStockRows, { keyword: '' }, { pageSize: 20 })

function onModeChange() {
  query.page = 1
  load()
}

function reset() {
  onlyLow.value = false
  resetPageQuery()
}

function openDialog(row) {
  current.value = row
  quantity.value = row.stock_quantity ?? 0
  dialogVisible.value = true
}

async function submit() {
  if (!current.value) return
  submitLoading.value = true
  try {
    await updateStock(current.value.id, Number(quantity.value ?? 0))
    ElMessage.success('库存已更新')
    dialogVisible.value = false
    load()
  } finally {
    submitLoading.value = false
  }
}

async function initThresholdFromConfig() {
  try {
    const configs = (await listConfigs({ silent: true })) || []
    const item = configs.find((c) => c.config_key === 'low_stock_threshold')
    const parsed = Number.parseInt(item?.config_value ?? '', 10)
    if (Number.isFinite(parsed) && parsed >= 0) {
      threshold.value = parsed
    }
  } catch {
    // 配置接口不可用时保留默认阈值 10
  }
}

onMounted(() => {
  initThresholdFromConfig()
  load()
})
</script>

<style scoped>
.threshold-label {
  font-size: 13px;
  color: #606266;
}
</style>
