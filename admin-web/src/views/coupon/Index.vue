<template>
  <div class="page">
    <PendingModuleNotice
      title="优惠券管理"
      description="优惠券属于 P2 扩展方向，当前后端尚未立项实现相关接口，页面入口已保留但暂不发起请求。"
      contract-hint="docs/project-status.md（P2 扩展范围确认后接入）"
    />

    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input v-model="query.keyword" placeholder="搜索优惠券名称" clearable disabled style="width: 240px" />
        <el-button type="primary" disabled>查询（待联调）</el-button>
        <div class="spacer"></div>
        <el-button type="primary" disabled>新建优惠券（待联调）</el-button>
      </div>

      <el-table :data="[]" border stripe empty-text="优惠券接口待 P2 范围确认并交付后启用">
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="name" label="名称" min-width="160" />
        <el-table-column prop="type" label="类型" width="110" />
        <el-table-column prop="discount_cent" label="面额" width="110" />
        <el-table-column prop="threshold_cent" label="使用门槛" width="120" />
        <el-table-column label="有效期" min-width="220" />
        <el-table-column prop="status" label="状态" width="100" />
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { reactive } from 'vue'
import PendingModuleNotice from '@/components/PendingModuleNotice.vue'

const query = reactive({ keyword: '' })
</script>
