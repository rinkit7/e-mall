<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input
          v-model="query.keyword"
          placeholder="搜索学号 / 昵称 / 手机号"
          clearable
          style="width: 260px"
          @keyup.enter="search"
        />
        <el-select v-model="query.status" placeholder="状态" clearable style="width: 120px">
          <el-option label="启用" value="ACTIVE" />
          <el-option label="禁用" value="DISABLED" />
        </el-select>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="student_no" label="学号" min-width="120" />
        <el-table-column prop="nickname" label="昵称" min-width="120">
          <template #default="{ row }">{{ row.nickname || '-' }}</template>
        </el-table-column>
        <el-table-column prop="phone" label="手机号" width="130" />
        <el-table-column prop="gender" label="性别" width="80">
          <template #default="{ row }">{{ USER_GENDER[row.gender] || '未知' }}</template>
        </el-table-column>
        <el-table-column prop="points" label="积分" width="80" />
        <el-table-column prop="is_verified" label="认证" width="90">
          <template #default="{ row }">
            <el-tag :type="row.is_verified ? 'success' : 'info'" size="small">
              {{ row.is_verified ? '已认证' : '未认证' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="USER_STATUS[row.status]?.type">
              {{ USER_STATUS[row.status]?.text || row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="注册时间" width="175">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="toggleStatus(row)">
              {{ row.status === 'ACTIVE' ? '禁用' : '启用' }}
            </el-button>
            <el-tooltip content="后端 AdminUserController 暂未提供角色调整接口" placement="top">
              <el-button link type="info" disabled>调整角色（待联调）</el-button>
            </el-tooltip>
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
  </div>
</template>

<script setup>
import { ElMessage, ElMessageBox } from 'element-plus'
import { listUsers, updateUserStatus } from '@/api'
import { usePagedList } from '@/composables/usePagedList'
import { getUserDisplayLabel } from '@/utils/domain'
import { formatTime, USER_GENDER, USER_STATUS } from '@/utils/format'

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
} = usePagedList(listUsers, { keyword: '', status: '' })

async function toggleStatus(row) {
  const next = row.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE'
  const actionText = next === 'ACTIVE' ? '启用' : '禁用'
  try {
    await ElMessageBox.confirm(
      `确认将用户「${getUserDisplayLabel(row)}」${actionText}？`,
      '提示',
      { type: 'warning' }
    )
  } catch {
    return
  }

  try {
    await updateUserStatus(row.id, next)
  } catch {
    // 请求层已提示失败原因，保持列表原状
    return
  }
  ElMessage.success(`已${actionText}`)
  load()
}

load()
</script>
