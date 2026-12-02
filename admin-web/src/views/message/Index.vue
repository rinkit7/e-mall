<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input
          v-model="query.keyword"
          placeholder="搜索标题 / 接收人 / 用户 ID"
          :maxlength="MESSAGE_KEYWORD_MAX_LENGTH"
          clearable
          style="width: 260px"
          @keyup.enter="search"
        />
        <el-select v-model="query.read_state" placeholder="已读状态" clearable style="width: 130px">
          <el-option label="全部" value="all" />
          <el-option label="未读" value="unread" />
          <el-option label="已读" value="read" />
        </el-select>
        <el-button type="primary" :loading="loading" @click="search">查询</el-button>
        <el-button @click="reset">重置</el-button>
        <div class="spacer"></div>
        <el-button type="primary" @click="openSendDialog">发送通知</el-button>
      </div>

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="message_id" label="ID" width="70" />
        <el-table-column prop="recipient" label="接收人" min-width="140">
          <template #default="{ row }">
            <span>{{ row.recipient || '—' }}</span>
            <span class="recipient-id"> (#{{ row.recipient_user_id }})</span>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="标题" min-width="170" show-overflow-tooltip />
        <el-table-column prop="content" label="内容" min-width="240" show-overflow-tooltip />
        <el-table-column prop="order_id" label="来源" width="110">
          <template #default="{ row }">
            <el-tag v-if="row.order_id !== null && row.order_id !== undefined" size="small" type="info">
              订单 #{{ row.order_id }}
            </el-tag>
            <el-tag v-else size="small" effect="plain">定向通知</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="read" label="已读状态" width="95">
          <template #default="{ row }">
            <el-tag :type="row.read ? 'success' : 'warning'" size="small">
              {{ row.read ? '已读' : '未读' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="read_at" label="已读时间" width="165">
          <template #default="{ row }">{{ row.read ? formatTime(row.read_at) : '—' }}</template>
        </el-table-column>
        <el-table-column prop="created_at" label="发送时间" width="165">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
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

    <el-dialog
      v-model="dialogVisible"
      title="发送站内通知"
      width="540px"
      destroy-on-close
      @closed="onDialogClosed"
    >
      <el-form :model="form" label-width="84px">
        <el-form-item label="接收用户" required>
          <el-select
            v-model="form.recipient_user_id"
            filterable
            remote
            clearable
            reserve-keyword
            placeholder="搜索学号 / 昵称 / 手机号选择活跃用户"
            :remote-method="searchRecipients"
            :loading="recipientLoading"
            style="width: 100%"
          >
            <el-option
              v-for="user in recipientOptions"
              :key="user.id"
              :label="formatRecipientOption(user)"
              :value="user.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="通知标题" required>
          <el-input
            v-model="form.title"
            placeholder="请输入 1–128 字标题"
            :maxlength="MESSAGE_TITLE_MAX_LENGTH"
            show-word-limit
          />
        </el-form-item>
        <el-form-item label="通知内容" required>
          <el-input
            v-model="form.content"
            type="textarea"
            :rows="4"
            placeholder="请输入 1–500 字通知内容"
            :maxlength="MESSAGE_CONTENT_MAX_LENGTH"
            show-word-limit
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="submitting" @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitSend">发送</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listMessages, listUsers, sendMessage } from '@/api'
import { usePagedList } from '@/composables/usePagedList'
import {
  createLatestRequestGuard,
  getUserDisplayLabel,
  MESSAGE_CONTENT_MAX_LENGTH,
  MESSAGE_KEYWORD_MAX_LENGTH,
  MESSAGE_TITLE_MAX_LENGTH,
  normalizeAdminMessagePayload,
} from '@/utils/domain'
import { formatTime } from '@/utils/format'

const {
  loading,
  list,
  total,
  query,
  load,
  search,
  reset,
  onPageChange,
  onSizeChange,
} = usePagedList(listMessages, { keyword: '', read_state: '' })

const dialogVisible = ref(false)
const submitting = ref(false)
const recipientLoading = ref(false)
const recipientOptions = ref([])
const recipientGuard = createLatestRequestGuard()

const form = reactive({
  recipient_user_id: null,
  title: '',
  content: '',
})

function formatRecipientOption(user) {
  const label = getUserDisplayLabel(user)
  const meta = user.student_no ? ` · ${user.student_no}` : ''
  return `${label} (ID: ${user.id}${meta})`
}

async function searchRecipients(keyword = '') {
  const token = recipientGuard.next()
  recipientLoading.value = true
  try {
    const data = await listUsers({
      keyword: typeof keyword === 'string' ? keyword.trim() : '',
      status: 'ACTIVE',
      page: 1,
      page_size: 50,
    })
    if (!recipientGuard.isCurrent(token)) return
    recipientOptions.value = data?.list || []
  } catch {
    if (!recipientGuard.isCurrent(token)) return
  } finally {
    if (recipientGuard.isCurrent(token)) {
      recipientLoading.value = false
    }
  }
}

function openSendDialog() {
  form.recipient_user_id = null
  form.title = ''
  form.content = ''
  dialogVisible.value = true
  searchRecipients('')
}

function onDialogClosed() {
  recipientGuard.invalidate()
}

async function submitSend() {
  const result = normalizeAdminMessagePayload(form)
  if (!result.valid) {
    ElMessage.warning(result.message)
    return
  }

  submitting.value = true
  try {
    await sendMessage(result.payload)
    ElMessage.success('通知已发送')
    dialogVisible.value = false
    await search()
  } catch {
    // 请求层已提示错误原因，保留表单内容方便修正重试
  } finally {
    submitting.value = false
  }
}

load()
</script>

<style scoped>
.recipient-id {
  color: #909399;
  font-size: 12px;
}
</style>
