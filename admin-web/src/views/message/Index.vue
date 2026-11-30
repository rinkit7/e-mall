<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input v-model="query.keyword" placeholder="搜索标题 / 接收人" clearable style="width: 240px" @keyup.enter="load" />
        <el-select v-model="query.read_state" placeholder="已读状态" clearable style="width: 130px">
          <el-option label="未读" value="unread" />
          <el-option label="已读" value="read" />
        </el-select>
        <el-button type="primary" @click="load">查询</el-button>
        <div class="spacer"></div>
        <el-button type="primary" @click="sendVisible = true">发送通知</el-button>
      </div>

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="title" label="标题" min-width="160" />
        <el-table-column prop="content" label="内容" min-width="220" show-overflow-tooltip />
        <el-table-column prop="recipient_name" label="接收人" width="120" />
        <el-table-column label="已读" width="100">
          <template #default="{ row }">
            <el-tag :type="row.read ? 'success' : 'warning'">{{ row.read ? '已读' : '未读' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="创建时间" width="180">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
        </el-table-column>
      </el-table>

      <div class="pagination">
        <el-pagination background layout="total, prev, pager, next" :total="total"
          v-model:current-page="query.page" v-model:page-size="query.page_size" @current-change="load" />
      </div>
    </el-card>

    <el-dialog v-model="sendVisible" title="发送通知" width="520px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="接收人ID" prop="recipient_id">
          <el-input-number v-model="form.recipient_id" :min="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="标题" prop="title">
          <el-input v-model="form.title" />
        </el-form-item>
        <el-form-item label="内容" prop="content">
          <el-input v-model="form.content" type="textarea" :rows="4" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="sendVisible = false">取消</el-button>
        <el-button type="primary" @click="submit">发送</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listMessages, sendMessage } from '@/api'
import { formatTime } from '@/utils/format'

const loading = ref(false)
const list = ref([])
const total = ref(0)
const query = reactive({ page: 1, page_size: 10, keyword: '', read_state: '' })

const sendVisible = ref(false)
const formRef = ref()
const form = reactive({ recipient_id: null, title: '', content: '' })
const rules = {
  recipient_id: [{ required: true, message: '请输入接收人ID', trigger: 'blur' }],
  title: [{ required: true, message: '请输入标题', trigger: 'blur' }],
  content: [{ required: true, message: '请输入内容', trigger: 'blur' }],
}

async function load() {
  loading.value = true
  try {
    const data = await listMessages(query)
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}
async function submit() {
  await formRef.value.validate()
  await sendMessage({ ...form })
  ElMessage.success('通知已发送')
  sendVisible.value = false
  load()
}
load()
</script>
