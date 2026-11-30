<template>
  <div class="page">
    <el-alert v-if="loadFailed" type="warning" :closable="false" show-icon style="margin-bottom: 16px"
      title="统计接口暂不可用，以下数值显示为「—」。请稍后重试或联系后端确认 /admin/stats 服务状态。" />

    <!-- 核心指标：字段来自后端 OverviewVO（/admin/stats/overview） -->
    <el-row :gutter="16">
      <el-col v-for="card in cards" :key="card.title" :span="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">{{ card.title }}</div>
          <div class="stat-value" :style="{ color: card.color }">{{ card.value }}</div>
          <div class="stat-foot">{{ card.foot }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :span="16">
        <el-card shadow="never">
          <template #header>各分类商品数</template>
          <div v-if="categoryStats.length" ref="categoryChartRef" class="chart"></div>
          <el-empty v-else description="暂无数据（分类接口未返回）" :image-size="80" />
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="never">
          <template #header>商品上下架分布</template>
          <div v-if="hasSaleStat" ref="statusChartRef" class="chart"></div>
          <el-empty v-else description="暂无数据" :image-size="80" />
        </el-card>
      </el-col>
    </el-row>

    <!-- 后端 OverviewVO 提供的其余运营概览 -->
    <el-card shadow="never" class="todo-card">
      <template #header>运营概览</template>
      <el-descriptions :column="2" border>
        <el-descriptions-item label="商品总数">{{ show(stats.product_count, '个') }}</el-descriptions-item>
        <el-descriptions-item label="上架商品">{{ show(stats.on_sale_count, '个') }}</el-descriptions-item>
        <el-descriptions-item label="下架商品">{{ show(stats.off_sale_count, '个') }}</el-descriptions-item>
        <el-descriptions-item label="分类总数">{{ show(stats.category_count, '个') }}</el-descriptions-item>
        <el-descriptions-item label="收货地址总数">{{ show(stats.address_count, '个') }}</el-descriptions-item>
        <el-descriptions-item label="低库存商品">{{ show(stats.low_stock_count, '个') }}</el-descriptions-item>
      </el-descriptions>
      <div class="todo-actions">
        <el-button type="primary" @click="$router.push('/product/stock')">查看低库存</el-button>
        <el-button @click="$router.push('/user/list')">查看用户</el-button>
      </div>
    </el-card>

    <!-- 交易类指标后端统计尚未提供，明确标注未接入，不用 0 冒充 -->
    <el-card shadow="never" class="todo-card pending-card">
      <template #header>交易指标（待后端接入）</template>
      <el-descriptions :column="2" border>
        <el-descriptions-item label="今日销售额">未接入</el-descriptions-item>
        <el-descriptions-item label="今日订单数">未接入</el-descriptions-item>
        <el-descriptions-item label="待发货订单">未接入</el-descriptions-item>
        <el-descriptions-item label="待处理售后">未接入</el-descriptions-item>
      </el-descriptions>
    </el-card>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref, reactive, computed, nextTick } from 'vue'
import * as echarts from 'echarts'
import { getDashboard, getCategoryStats } from '@/api'

const stats = reactive({})
const categoryStats = ref([])
const loadFailed = ref(false)

// value 为 null 表示未取到，展示「—」而不是 0
const cards = reactive([
  { title: '用户总数', value: null, foot: '累计注册用户', color: '#67c23a' },
  { title: '今日新增用户', value: null, foot: '今日新注册', color: '#409eff' },
  { title: '商品总数', value: null, foot: '全部商品', color: '#909399' },
  { title: '低库存商品', value: null, foot: '需要及时补货', color: '#f56c6c' },
])

const categoryChartRef = ref()
const statusChartRef = ref()
let categoryChart, statusChart

const hasSaleStat = computed(() =>
  stats.on_sale_count != null || stats.off_sale_count != null
)

function show(v, unit = '') {
  return v == null ? '—' : `${v}${unit}`
}

async function load() {
  loadFailed.value = false
  const [overviewRes, categoryRes] = await Promise.allSettled([
    getDashboard(),
    getCategoryStats(),
  ])

  if (overviewRes.status === 'fulfilled') {
    const data = overviewRes.value || {}
    Object.assign(stats, data)
    cards[0].value = data.user_count ?? null
    cards[1].value = data.today_new_user_count ?? null
    cards[2].value = data.product_count ?? null
    cards[3].value = data.low_stock_count ?? null
  } else {
    loadFailed.value = true
  }

  if (categoryRes.status === 'fulfilled') {
    categoryStats.value = categoryRes.value || []
  }

  // v-if 控制图表容器，需等数据驱动的 DOM 渲染完成后再初始化 / 更新图表
  await nextTick()
  renderCharts()
}

function renderCharts() {
  // 容器在 v-if 为真时才存在，此时才 init
  if (categoryStats.value.length && categoryChartRef.value) {
    if (!categoryChart) categoryChart = echarts.init(categoryChartRef.value)
    categoryChart.setOption({
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: categoryStats.value.map((i) => i.category_name) },
      yAxis: { type: 'value', minInterval: 1 },
      series: [{ type: 'bar', data: categoryStats.value.map((i) => i.product_count) }],
    })
  }
  if (hasSaleStat.value && statusChartRef.value) {
    if (!statusChart) statusChart = echarts.init(statusChartRef.value)
    statusChart.setOption({
      tooltip: { trigger: 'item' },
      series: [{
        type: 'pie',
        radius: '65%',
        data: [
          { name: '上架', value: stats.on_sale_count || 0 },
          { name: '下架', value: stats.off_sale_count || 0 },
        ],
      }],
    })
  }
}

function resize() {
  categoryChart?.resize()
  statusChart?.resize()
}

onMounted(() => {
  if (categoryChartRef.value) categoryChart = echarts.init(categoryChartRef.value)
  if (statusChartRef.value) statusChart = echarts.init(statusChartRef.value)
  load()
  window.addEventListener('resize', resize)
})
onUnmounted(() => {
  window.removeEventListener('resize', resize)
  categoryChart?.dispose()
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
.pending-card { opacity: 0.85; }
</style>
