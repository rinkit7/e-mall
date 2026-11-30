<template>
  <div class="page">
    <el-row :gutter="16">
      <el-col v-for="card in cards" :key="card.title" :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">{{ card.title }}</div>
          <div class="stat-value" :style="{ color: card.color }">{{ card.value }}</div>
          <div class="stat-foot">较昨日 {{ card.delta }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :span="16">
        <el-card shadow="never">
          <template #header>订单趋势（近 7 日）</template>
          <div ref="orderChartRef" class="chart"></div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="never">
          <template #header>订单状态分布</template>
          <div ref="statusChartRef" class="chart"></div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="todo-card">
      <template #header>待办事项</template>
      <el-descriptions :column="2" border>
        <el-descriptions-item label="待发货订单">{{ stats.pending_shipment ?? 0 }} 笔</el-descriptions-item>
        <el-descriptions-item label="待处理售后">{{ stats.pending_after_sale ?? 0 }} 笔</el-descriptions-item>
        <el-descriptions-item label="低库存商品">{{ stats.low_stock ?? 0 }} 个</el-descriptions-item>
        <el-descriptions-item label="今日新增用户">{{ stats.today_users ?? 0 }} 人</el-descriptions-item>
      </el-descriptions>
      <div class="todo-actions">
        <el-button type="primary" @click="$router.push('/order/list')">去处理订单</el-button>
        <el-button @click="$router.push('/order/after-sale')">查看售后</el-button>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref, reactive } from 'vue'
import * as echarts from 'echarts'
import { getDashboard } from '@/api'
import { formatPrice } from '@/utils/format'

const stats = reactive({})
const cards = reactive([
  { title: '今日销售额', value: '¥0.00', delta: '+0%', color: '#f56c6c' },
  { title: '今日订单数', value: 0, delta: '+0%', color: '#409eff' },
  { title: '待发货', value: 0, delta: '-', color: '#e6a23c' },
  { title: '用户总数', value: 0, delta: '+0%', color: '#67c23a' },
])

const orderChartRef = ref()
const statusChartRef = ref()
let orderChart, statusChart

async function load() {
  let data
  try {
    data = await getDashboard()
  } catch (e) {
    data = {} // 接口未就绪时保持占位，不影响页面渲染
  }
  Object.assign(stats, data)
  cards[0].value = formatPrice(data.today_sales_cent || 0)
  cards[1].value = data.today_orders ?? 0
  cards[2].value = data.pending_shipment ?? 0
  cards[3].value = data.total_users ?? 0

  orderChart?.setOption({
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: (data.order_trend || []).map((i) => i.date) },
    yAxis: { type: 'value' },
    series: [{ type: 'line', smooth: true, data: (data.order_trend || []).map((i) => i.count) }],
  })
  statusChart?.setOption({
    tooltip: { trigger: 'item' },
    series: [
      {
        type: 'pie',
        radius: '65%',
        data: (data.order_status || []).map((i) => ({ name: i.name, value: i.value })),
      },
    ],
  })
}

onMounted(() => {
  orderChart = echarts.init(orderChartRef.value)
  statusChart = echarts.init(statusChartRef.value)
  load()
  window.addEventListener('resize', resize)
})
function resize() {
  orderChart?.resize()
  statusChart?.resize()
}
onUnmounted(() => {
  window.removeEventListener('resize', resize)
  orderChart?.dispose()
  statusChart?.dispose()
})
</script>

<style scoped>
.stat-card { text-align: center; }
.stat-label { font-size: 13px; color: #909399; }
.stat-value { font-size: 26px; font-weight: 600; margin: 8px 0; }
.stat-foot { font-size: 12px; color: #c0c4cc; }
.chart-row { margin-top: 16px; }
.chart { height: 280px; }
.todo-card { margin-top: 16px; }
.todo-actions { margin-top: 16px; }
</style>
