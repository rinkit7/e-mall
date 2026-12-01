<template>
  <div class="page">
    <PendingModuleNotice
      title="订单管理与发货"
      description="管理端订单分页查询与录入物流发货（IT-MAIN-07）待交易模块交付后联调，当前页面不发起无效请求。"
      contract-hint="docs/api/user-web-order.md（total_amount_cent / recipient_name / recipient_phone / address_line）"
    />

    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input
          v-model="query.keyword"
          placeholder="搜索订单号 / 收货人"
          clearable
          disabled
          style="width: 240px"
        />
        <el-select v-model="query.status" placeholder="订单状态" clearable disabled style="width: 150px">
          <el-option v-for="(v, k) in ORDER_STATUS" :key="k" :label="v.text" :value="k" />
        </el-select>
        <el-button type="primary" disabled>查询（待联调）</el-button>
        <div class="spacer"></div>
        <el-tag type="info">待发货 — 笔</el-tag>
      </div>

      <el-table :data="[]" border stripe empty-text="等待后端交付 /api/v1/admin/orders 与发货接口后启用">
        <el-table-column prop="order_no" label="订单号" width="210" />
        <el-table-column prop="recipient_name" label="收货人" width="120" />
        <el-table-column prop="total_amount_cent" label="应付金额" width="120" />
        <el-table-column prop="status" label="状态" width="120" />
        <el-table-column prop="carrier_name" label="承运方" width="120" />
        <el-table-column prop="tracking_no" label="运单号" width="160" />
        <el-table-column prop="created_at" label="下单时间" min-width="175" />
        <el-table-column label="操作" width="180" fixed="right">
          <template #default>
            <el-button link type="info" disabled>详情</el-button>
            <el-button link type="info" disabled>发货</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { reactive } from 'vue'
import PendingModuleNotice from '@/components/PendingModuleNotice.vue'
import { ORDER_STATUS } from '@/utils/format'

const query = reactive({ keyword: '', status: '' })
</script>
