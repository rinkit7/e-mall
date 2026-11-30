<template>
  <div class="page">
    <el-card shadow="never">
      <template #header>
        <div class="page-toolbar" style="margin: 0">
          <span>系统配置</span>
          <div class="spacer"></div>
          <el-button type="primary" @click="openDialog()">新增配置</el-button>
        </div>
      </template>

      <el-alert type="warning" :closable="false" show-icon style="margin-bottom: 16px"
        title="敏感配置（JWT 密钥、数据库口令等）不在此处维护，请通过服务端环境变量配置。" />

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="config_key" label="配置键" min-width="200" />
        <el-table-column prop="config_value" label="配置值" min-width="220" show-overflow-tooltip />
        <el-table-column prop="remark" label="说明" min-width="180" />
        <el-table-column label="操作" width="140">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑配置' : '新增配置'" width="480px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="配置键" prop="config_key">
          <el-input v-model="form.config_key" :disabled="!!form.id" />
        </el-form-item>
        <el-form-item label="配置值" prop="config_value">
          <el-input v-model="form.config_value" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.remark" type="textarea" :rows="3" />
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
import { ElMessage, ElMessageBox } from 'element-plus'
import { listConfigs, saveConfig, deleteConfig } from '@/api'

const loading = ref(false)
const list = ref([])
const dialogVisible = ref(false)
const formRef = ref()
const emptyForm = () => ({ id: null, config_key: '', config_value: '', remark: '' })
const form = reactive(emptyForm())
const rules = {
  config_key: [{ required: true, message: '请输入配置键', trigger: 'blur' }],
  config_value: [{ required: true, message: '请输入配置值', trigger: 'blur' }],
}

async function load() {
  loading.value = true
  try {
    list.value = (await listConfigs()) || []
  } finally {
    loading.value = false
  }
}
function openDialog(row) {
  Object.assign(form, emptyForm())
  if (row) Object.assign(form, row)
  dialogVisible.value = true
}
async function submit() {
  await formRef.value.validate()
  await saveConfig({ ...form })
  ElMessage.success('保存成功')
  dialogVisible.value = false
  load()
}
async function remove(row) {
  await ElMessageBox.confirm(`确认删除配置「${row.config_key}」？`, '提示', { type: 'warning' })
  await deleteConfig(row.id)
  ElMessage.success('删除成功')
  load()
}
load()
</script>
