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
            <el-button link type="primary" @click="openStockLogs(row)">库存流水</el-button>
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
      <el-form ref="stockFormRef" :model="stockForm" :rules="stockRules" label-width="90px">
        <el-form-item label="商品">{{ current?.name }}</el-form-item>
        <el-form-item label="当前库存">{{ current?.stock_quantity }}</el-form-item>
        <el-form-item label="目标库存" prop="quantity">
          <el-input-number
            v-model="stockForm.quantity"
            :min="0"
            :precision="0"
            :value-on-clear="null"
            placeholder="请输入非负整数"
            style="width: 100%"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="submit">确定</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="logsVisible" :title="`库存流水 · ${logProduct?.name || ''}`" size="min(720px, 100%)">
      <div class="page-toolbar">
        <el-select v-model="logQuery.type" aria-label="流水类型" placeholder="全部类型" clearable style="width: 155px" @change="searchLogs">
          <el-option v-for="(label, type) in stockLogTypes" :key="type" :label="label" :value="type" />
        </el-select>
        <el-button @click="loadLogs">刷新</el-button>
      </div>
      <el-table :data="logRows" v-loading="logsLoading" empty-text="暂无库存流水" border>
        <el-table-column label="时间" width="165">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="类型" width="102">
          <template #default="{ row }">{{ stockLogTypes[row.type] || row.type }}</template>
        </el-table-column>
        <el-table-column prop="quantity" label="业务数量" width="86" />
        <el-table-column label="库存变动" width="86">
          <template #default="{ row }">{{ row.stock_delta > 0 ? '+' : '' }}{{ row.stock_delta }}</template>
        </el-table-column>
        <el-table-column prop="order_no" label="订单号 / 调整单号" min-width="160" show-overflow-tooltip />
      </el-table>
      <div class="pagination">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :total="logsTotal"
          :current-page="logQuery.page"
          :page-size="logQuery.page_size"
          @current-change="onLogPageChange"
        />
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listConfigs, listLowStock, listProducts, listStockLogs, updateStock } from '@/api'
import { usePagedList } from '@/composables/usePagedList'
import { parseTargetStock } from '@/utils/domain'
import { formatTime, PRODUCT_STATUS } from '@/utils/format'

const onlyLow = ref(false)
const threshold = ref(10)
const submitLoading = ref(false)
const dialogVisible = ref(false)
const current = ref(null)
const stockFormRef = ref()
const stockForm = reactive({ quantity: null })
const logsVisible = ref(false)
const logProduct = ref(null)
const stockLogTypes = {
  DEDUCT: '下单扣减',
  RELEASE: '取消回补',
  SALES: '支付销量',
  ADJUST: '手工调库',
}

const stockRules = {
  quantity: [
    {
      validator: (_rule, value, callback) => {
        const parsed = parseTargetStock(value)
        if (!parsed.valid) {
          callback(new Error(parsed.message))
          return
        }
        callback()
      },
      trigger: ['blur', 'change'],
    },
  ],
}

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

const {
  loading: logsLoading,
  list: logRows,
  total: logsTotal,
  query: logQuery,
  load: loadLogs,
  search: searchLogs,
  reset: resetLogs,
  onPageChange: onLogPageChange,
} = usePagedList((params) => listStockLogs(logProduct.value.id, params), { type: '' })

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
  stockForm.quantity = row.stock_quantity ?? null
  dialogVisible.value = true
  nextTick(() => stockFormRef.value?.clearValidate())
}

function openStockLogs(row) {
  logProduct.value = row
  logRows.value = []
  logsTotal.value = 0
  logsVisible.value = true
  resetLogs()
}

async function submit() {
  if (!current.value) return
  try {
    await stockFormRef.value.validate()
  } catch {
    return
  }

  const parsed = parseTargetStock(stockForm.quantity)
  if (!parsed.valid) {
    ElMessage.warning(parsed.message)
    return
  }

  submitLoading.value = true
  try {
    await updateStock(current.value.id, parsed.value)
    ElMessage.success('库存已更新')
    dialogVisible.value = false
    load()
  } catch {
    // 接口错误由请求层提示，弹窗保持打开以便重试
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
