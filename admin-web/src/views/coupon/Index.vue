<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input v-model="query.keyword" placeholder="搜索优惠券名称" clearable style="width: 240px" @keyup.enter="load" />
        <el-button type="primary" @click="load">查询</el-button>
        <div class="spacer"></div>
        <el-button type="primary" @click="openDialog()">新建优惠券</el-button>
      </div>

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column prop="name" label="名称" min-width="150" />
        <el-table-column prop="type" label="类型" width="110">
          <template #default="{ row }">{{ row.type === 'FIXED' ? '满减券' : row.type === 'DISCOUNT' ? '折扣券' : row.type }}</template>
        </el-table-column>
        <el-table-column prop="discount_cent" label="面额" width="110">
          <template #default="{ row }">{{ formatPrice(row.discount_cent) }}</template>
        </el-table-column>
        <el-table-column prop="threshold_cent" label="使用门槛" width="120">
          <template #default="{ row }">{{ formatPrice(row.threshold_cent) }}</template>
        </el-table-column>
        <el-table-column label="有效期" width="240">
          <template #default="{ row }">{{ formatTime(row.valid_from) }} ~ {{ formatTime(row.valid_to) }}</template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 'ENABLED' ? 'success' : 'info'">
              {{ row.status === 'ENABLED' ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">编辑</el-button>
            <el-button link :type="row.status === 'ENABLED' ? 'warning' : 'success'" @click="toggle(row)">
              {{ row.status === 'ENABLED' ? '停用' : '启用' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination">
        <el-pagination background layout="total, prev, pager, next" :total="total"
          v-model:current-page="query.page" v-model:page-size="query.page_size" @current-change="load" />
      </div>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑优惠券' : '新建优惠券'" width="540px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="名称" prop="name">
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="类型" prop="type">
          <el-select v-model="form.type" style="width: 100%">
            <el-option label="满减券" value="FIXED" />
            <el-option label="折扣券" value="DISCOUNT" />
          </el-select>
        </el-form-item>
        <el-form-item label="面额（元）" prop="discountYuan">
          <el-input-number v-model="form.discountYuan" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="门槛（元）">
          <el-input-number v-model="form.thresholdYuan" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="有效期" prop="range">
          <el-date-picker v-model="form.range" type="datetimerange" range-separator="至"
            start-placeholder="开始" end-placeholder="结束" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listCoupons, saveCoupon, updateCouponStatus } from '@/api'
import { formatPrice, formatTime } from '@/utils/format'

const loading = ref(false)
const list = ref([])
const total = ref(0)
const query = reactive({ page: 1, page_size: 10, keyword: '' })

const dialogVisible = ref(false)
const formRef = ref()
const emptyForm = () => ({ id: null, name: '', type: 'FIXED', discountYuan: 0, thresholdYuan: 0, range: [] })
const form = reactive(emptyForm())
const rules = {
  name: [{ required: true, message: '请输入名称', trigger: 'blur' }],
  range: [{ required: true, message: '请选择有效期', trigger: 'change' }],
}

async function load() {
  loading.value = true
  try {
    const data = await listCoupons(query)
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}
function openDialog(row) {
  Object.assign(form, emptyForm())
  if (row) {
    Object.assign(form, {
      id: row.id,
      name: row.name,
      type: row.type,
      discountYuan: (row.discount_cent || 0) / 100,
      thresholdYuan: (row.threshold_cent || 0) / 100,
      range: row.valid_from && row.valid_to ? [new Date(row.valid_from), new Date(row.valid_to)] : [],
    })
  }
  dialogVisible.value = true
}
async function submit() {
  await formRef.value.validate()
  await saveCoupon({
    ...form,
    discount_cent: Math.round(form.discountYuan * 100),
    threshold_cent: Math.round(form.thresholdYuan * 100),
    valid_from: form.range[0],
    valid_to: form.range[1],
  })
  ElMessage.success('保存成功')
  dialogVisible.value = false
  load()
}
async function toggle(row) {
  const next = row.status === 'ENABLED' ? 'DISABLED' : 'ENABLED'
  await updateCouponStatus(row.id, next)
  ElMessage.success('状态已更新')
  load()
}
load()
</script>
