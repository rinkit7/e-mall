<template>
  <div class="page">
    <div class="page-toolbar">
      <h3 class="page-heading">经营数据看板</h3>
      <div class="spacer"></div>
      <el-button :loading="loading" @click="load">刷新数据</el-button>
    </div>

    <el-alert
      v-if="overviewFailed || categoryFailed"
      type="warning"
      :closable="false"
      show-icon
      style="margin-bottom: 16px"
      :title="errorBannerText"
    />

    <!-- 核心指标：字段来自后端 OverviewVO（/admin/stats/overview） -->
    <el-row :gutter="16">
      <el-col v-for="card in cards" :key="card.title" :xs="12" :sm="12" :md="6">
        <el-card shadow="never" class="stat-card">
          <div class="stat-label">{{ card.title }}</div>
          <div class="stat-value" :style="{ color: card.color }">{{ formatMetric(card.value) }}</div>
          <div class="stat-foot">{{ card.foot }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="chart-row">
      <el-col :xs="24" :md="16">
        <el-card shadow="never">
          <template #header>各分类在售商品数</template>
          <div v-if="categoryStats.length" ref="categoryChartRef" class="chart"></div>
          <el-empty v-else description="暂无分类统计数据" :image-size="80" />
        </el-card>
      </el-col>
      <el-col :xs="24" :md="8">
        <el-card shadow="never">
          <template #header>商品上下架分布</template>
          <div v-if="hasSaleStat" ref="statusChartRef" class="chart"></div>
          <el-empty v-else description="暂无商品状态数据" :image-size="80" />
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="todo-card">
      <template #header>运营概览</template>
      <el-descriptions :column="2" border>
        <el-descriptions-item label="商品总数">{{ formatMetric(stats.product_count, ' 个') }}</el-descriptions-item>
        <el-descriptions-item label="上架商品">{{ formatMetric(stats.on_sale_count, ' 个') }}</el-descriptions-item>
        <el-descriptions-item label="下架商品">{{ formatMetric(stats.off_sale_count, ' 个') }}</el-descriptions-item>
        <el-descriptions-item label="分类总数">{{ formatMetric(stats.category_count, ' 个') }}</el-descriptions-item>
        <el-descriptions-item label="收货地址总数">{{ formatMetric(stats.address_count, ' 个') }}</el-descriptions-item>
        <el-descriptions-item label="低库存商品">{{ formatMetric(stats.low_stock_count, ' 个') }}</el-descriptions-item>
      </el-descriptions>
      <div class="todo-actions">
        <el-button type="primary" @click="router.push('/product/stock')">查看低库存</el-button>
        <el-button @click="router.push('/product/list')">管理商品</el-button>
        <el-button @click="router.push('/users')">查看用户</el-button>
      </div>
    </el-card>

    <el-card shadow="never" class="todo-card">
      <template #header>交易指标</template>
      <el-descriptions :column="2" border>
        <el-descriptions-item label="待发货订单">{{ formatMetric(pendingShipmentCount, ' 笔') }}</el-descriptions-item>
        <el-descriptions-item label="待处理售后">{{ pendingAfterSaleText }}</el-descriptions-item>
        <el-descriptions-item label="今日销售额">{{ todaySalesText }}</el-descriptions-item>
        <el-descriptions-item label="今日订单数">{{ todayOrderText }}</el-descriptions-item>
      </el-descriptions>
      <div class="todo-actions">
        <el-button type="primary" @click="router.push('/order/list')">处理待发货订单</el-button>
        <el-button @click="router.push('/order/after-sale')">处理待处理售后</el-button>
      </div>
      <div class="metric-hint">
        今日按北京时间当天零点至次日零点计算：销售额按支付时间汇总当日支付成功的订单金额（退款另算），
        订单数按下单时间统计当日新建订单（含待支付与已取消），待处理售后统计所有当前为待审核的申请。
        <template v-if="missingTodayFields.length">
          后端总览暂未返回{{ missingTodayFields.join('、') }}，对应项显示「未接入」。
        </template>
        <template v-else-if="!overviewLoaded">统计总览接口不可用，依赖它的指标显示「—」。</template>
        <template v-if="missingAfterSaleField">
          待处理售后暂按售后列表计数显示，后端补齐总览字段后自动切换。
        </template>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts/core'
import { BarChart, PieChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([BarChart, PieChart, GridComponent, LegendComponent, TooltipComponent, CanvasRenderer])
import { getCategoryStats, getOverviewStats, listAfterSales, listOrders } from '@/api'
import { createEmptyOverviewStats } from '@/utils/domain'
import { formatDashboardMetric, formatMetric } from '@/utils/format'

const router = useRouter()
const loading = ref(false)
const overviewFailed = ref(false)
const categoryFailed = ref(false)

const stats = reactive(createEmptyOverviewStats())
const categoryStats = ref([])
/** 待发货笔数：stats 接口没有该字段，取管理端订单列表 status=PENDING_SHIPMENT 的 total */
const pendingShipmentCount = ref(null)
/**
 * 待处理售后笔数的回退来源：管理端售后列表 status=PENDING 的 total。
 * 总览接口已按新口径给出 `pending_after_sale_count` 后以字段为准，
 * 但在后端字段上线前（或缺字段的旧 jar）仍要能显示真实笔数，所以保留这条取值路径。
 * 只取 1 条是为了让 total 承担计数，不把整页记录拉回来。
 */
const pendingAfterSaleCount = ref(null)
/** 总览接口是否成功：失败时「—」，与「字段未交付」的「未接入」必须分开 */
const overviewLoaded = ref(false)
/** 后端实际返回了哪些字段：字段缺失要能认出来，不能把 null 当作「今天 0 笔」 */
const overviewFieldSet = ref(new Set())

const missingTodayFields = computed(() =>
  [
    ['today_sales_amount_cent', '今日销售额'],
    ['today_order_count', '今日订单数'],
  ]
    .filter(([key]) => overviewLoaded.value && !overviewFieldSet.value.has(key))
    .map(([, label]) => label)
)
/** 待处理售后有回退路径（售后列表 total），缺字段不等于显示「未接入」 */
const missingAfterSaleField = computed(
  () => overviewLoaded.value && !overviewFieldSet.value.has('pending_after_sale_count')
)

const todaySalesText = computed(() =>
  formatDashboardMetric({
    type: 'money',
    overviewLoaded: overviewLoaded.value,
    fieldPresent: overviewFieldSet.value.has('today_sales_amount_cent'),
    value: stats.today_sales_amount_cent,
  })
)
const todayOrderText = computed(() =>
  formatDashboardMetric({
    overviewLoaded: overviewLoaded.value,
    fieldPresent: overviewFieldSet.value.has('today_order_count'),
    value: stats.today_order_count,
  })
)
/** 优先总览字段；字段没上线时退回售后列表 total；两条路都取不到才显示「—」 */
const pendingAfterSaleText = computed(() =>
  formatDashboardMetric({
    overviewLoaded: overviewLoaded.value,
    fieldPresent: overviewFieldSet.value.has('pending_after_sale_count'),
    value: stats.pending_after_sale_count,
    fallbackValue: pendingAfterSaleCount.value,
  })
)

const cards = computed(() => [
  { title: '用户总数', value: stats.user_count, foot: '累计注册用户', color: '#67c23a' },
  { title: '今日新增用户', value: stats.today_new_user_count, foot: '今日新注册', color: '#409eff' },
  { title: '商品总数', value: stats.product_count, foot: '全部商品', color: '#909399' },
  { title: '低库存商品', value: stats.low_stock_count, foot: '需要及时补货', color: '#f56c6c' },
])

const hasSaleStat = computed(
  () => stats.on_sale_count !== null || stats.off_sale_count !== null
)

const errorBannerText = computed(() => {
  if (overviewFailed.value && categoryFailed.value) {
    return '统计总览与分类统计接口暂不可用，相关数值显示为「—」。'
  }
  if (overviewFailed.value) {
    return '统计总览接口暂不可用，概览数值显示为「—」。'
  }
  return '分类统计接口暂不可用，分类柱状图暂无法展示。'
})

const categoryChartRef = ref(null)
const statusChartRef = ref(null)
let categoryChart = null
let statusChart = null

function ensureChart(currentInstance, el) {
  if (!el) {
    currentInstance?.dispose()
    return null
  }
  if (currentInstance && currentInstance.getDom() === el) {
    return currentInstance
  }
  currentInstance?.dispose()
  return echarts.getInstanceByDom(el) || echarts.init(el)
}

function renderCharts() {
  if (categoryStats.value.length && categoryChartRef.value) {
    categoryChart = ensureChart(categoryChart, categoryChartRef.value)
    categoryChart.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 20, top: 24, bottom: 36 },
      xAxis: {
        type: 'category',
        data: categoryStats.value.map((i) => i.category_name),
        axisLabel: { interval: 0, rotate: categoryStats.value.length > 6 ? 20 : 0 },
      },
      yAxis: { type: 'value', minInterval: 1 },
      series: [
        {
          name: '在售商品数',
          type: 'bar',
          barMaxWidth: 36,
          data: categoryStats.value.map((i) => i.product_count),
        },
      ],
    })
  } else {
    categoryChart?.dispose()
    categoryChart = null
  }

  if (hasSaleStat.value && statusChartRef.value) {
    statusChart = ensureChart(statusChart, statusChartRef.value)
    statusChart.setOption({
      tooltip: { trigger: 'item' },
      legend: { bottom: 0 },
      series: [
        {
          type: 'pie',
          radius: ['42%', '68%'],
          center: ['50%', '45%'],
          data: [
            { name: '上架', value: stats.on_sale_count || 0 },
            { name: '下架', value: stats.off_sale_count || 0 },
          ],
        },
      ],
    })
  } else {
    statusChart?.dispose()
    statusChart = null
  }
}

async function load() {
  loading.value = true
  overviewFailed.value = false
  categoryFailed.value = false

  try {
    const [overviewRes, categoryRes, pendingRes, afterSaleRes] = await Promise.allSettled([
      getOverviewStats({ silent: true }),
      getCategoryStats({ silent: true }),
      listOrders({ status: 'PENDING_SHIPMENT', page: 1, page_size: 1 }, { silent: true }),
      listAfterSales({ status: 'PENDING', page: 1, page_size: 1 }, { silent: true }),
    ])

    if (overviewRes.status === 'fulfilled' && overviewRes.value) {
      const overview = overviewRes.value
      Object.assign(stats, createEmptyOverviewStats(), overview)
      overviewFieldSet.value = new Set(Object.keys(overview))
      overviewLoaded.value = true
    } else {
      overviewFailed.value = true
      overviewLoaded.value = false
      overviewFieldSet.value = new Set()
      Object.assign(stats, createEmptyOverviewStats())
    }

    if (categoryRes.status === 'fulfilled') {
      categoryStats.value = Array.isArray(categoryRes.value) ? categoryRes.value : []
    } else {
      categoryFailed.value = true
      categoryStats.value = []
    }

    pendingShipmentCount.value =
      pendingRes.status === 'fulfilled' ? Number(pendingRes.value?.total ?? 0) : null
    // 取不到就显示「—」，不要退回 0：0 会被读成「没有待处理售后」
    pendingAfterSaleCount.value =
      afterSaleRes.status === 'fulfilled' ? Number(afterSaleRes.value?.total ?? 0) : null

    // 等待 v-if 控制的数据驱动图表容器渲染完成后再初始化/更新 ECharts
    await nextTick()
    renderCharts()
  } finally {
    loading.value = false
  }
}

function handleResize() {
  categoryChart?.resize()
  statusChart?.resize()
}

onMounted(() => {
  load()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  categoryChart?.dispose()
  statusChart?.dispose()
  categoryChart = null
  statusChart = null
})
</script>

<style scoped>
.page-heading {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
.stat-card {
  text-align: center;
  margin-bottom: 12px;
}
.stat-label {
  font-size: 13px;
  color: #909399;
}
.stat-value {
  font-size: 26px;
  font-weight: 600;
  margin: 8px 0;
}
.stat-foot {
  font-size: 12px;
  color: #c0c4cc;
}
.chart-row {
  margin-top: 4px;
}
.chart {
  height: 280px;
}
.todo-card {
  margin-top: 16px;
}
.todo-actions {
  margin-top: 16px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.metric-hint {
  margin-top: 8px;
  font-size: 12px;
  color: #909399;
}
</style>
