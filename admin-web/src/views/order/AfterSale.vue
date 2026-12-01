<template>
  <div class="page">
    <PendingModuleNotice
      title="售后退款审核"
      description="售后申请与管理端退款审核接口尚在后端待交付列表中（口径按整单申请、PENDING / REJECTED / REFUNDED），当前页面不发起无效请求。"
      contract-hint="docs/api/user-web-order.md#待实现的售后接口（refunded_amount_cent）"
    />

    <el-card shadow="never">
      <div class="page-toolbar">
        <el-select v-model="query.status" placeholder="售后状态" clearable disabled style="width: 150px">
          <el-option v-for="(v, k) in AFTER_SALE_STATUS" :key="k" :label="v.text" :value="k" />
        </el-select>
        <el-button type="primary" disabled>查询（待联调）</el-button>
      </div>

      <el-table :data="[]" border stripe empty-text="等待后端交付管理端售后接口后启用">
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="order_no" label="订单号" width="210" />
        <el-table-column prop="refunded_amount_cent" label="退款金额" width="120" />
        <el-table-column prop="reason" label="申请原因" min-width="200" />
        <el-table-column prop="status" label="状态" width="110" />
        <el-table-column prop="created_at" label="申请时间" width="175" />
        <el-table-column prop="resolved_at" label="处理时间" width="175" />
        <el-table-column label="操作" width="150" fixed="right">
          <template #default>
            <el-button link type="info" disabled>同意退款</el-button>
            <el-button link type="info" disabled>拒绝</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { reactive } from 'vue'
import PendingModuleNotice from '@/components/PendingModuleNotice.vue'
import { AFTER_SALE_STATUS } from '@/utils/format'

const query = reactive({ status: '' })
</script>
