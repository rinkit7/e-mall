<template>
  <div class="page">
    <PendingModuleNotice
      title="站内消息管理"
      description="当前主线仅实现用户端读取与已读标记（GET /api/v1/messages），管理端消息列表与群发/定向发送接口尚未交付。"
      contract-hint="docs/api/review-message-api.md"
    />

    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input v-model="query.keyword" placeholder="搜索标题 / 接收人" clearable disabled style="width: 240px" />
        <el-select v-model="query.read_state" placeholder="已读状态" clearable disabled style="width: 130px">
          <el-option label="未读" value="unread" />
          <el-option label="已读" value="read" />
        </el-select>
        <el-button type="primary" disabled>查询（待联调）</el-button>
        <div class="spacer"></div>
        <el-button type="primary" disabled>发送通知（待联调）</el-button>
      </div>

      <el-table :data="[]" border stripe empty-text="等待后端交付管理端消息查询与发送接口后启用">
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="title" label="标题" min-width="180" />
        <el-table-column prop="content" label="内容" min-width="240" />
        <el-table-column prop="recipient_id" label="接收人 ID" width="120" />
        <el-table-column prop="is_read" label="已读状态" width="100" />
        <el-table-column prop="created_at" label="创建时间" width="175" />
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { reactive } from 'vue'
import PendingModuleNotice from '@/components/PendingModuleNotice.vue'

const query = reactive({ keyword: '', read_state: '' })
</script>
