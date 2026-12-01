<template>
  <div class="page">
    <el-card shadow="never">
      <template #header>
        <div class="page-toolbar" style="margin: 0">
          <span>系统配置</span>
          <div class="spacer"></div>
          <el-button :loading="loading" @click="load">刷新</el-button>
        </div>
      </template>

      <el-alert
        type="info"
        :closable="false"
        show-icon
        style="margin-bottom: 12px"
        title="此处仅可修改已有配置项的值（后端提供 PUT /admin/configs/{key}）；新增或删除配置项暂不支持。"
      />
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        style="margin-bottom: 16px"
        title="敏感配置（JWT 密钥、数据库口令等）不在此处维护，请通过服务端环境变量配置。"
      />

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="config_key" label="配置键" min-width="200" />
        <el-table-column prop="config_value" label="配置值" min-width="220" show-overflow-tooltip />
        <el-table-column prop="remark" label="说明" min-width="180" />
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">修改值</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" title="修改配置值" width="480px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="配置键">
          <el-input v-model="form.config_key" disabled />
        </el-form-item>
        <el-form-item label="配置值" prop="config_value">
          <el-input v-model="form.config_value" placeholder="请输入配置值" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.remark" type="textarea" :rows="3" disabled />
          <div class="field-hint">当前接口仅保存配置值，说明由服务端维护。</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="submit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { listConfigs, updateConfig } from '@/api'

const loading = ref(false)
const submitLoading = ref(false)
const list = ref([])
const dialogVisible = ref(false)
const formRef = ref()

const emptyForm = () => ({ config_key: '', config_value: '', remark: '' })
const form = reactive(emptyForm())
const rules = {
  config_value: [{ required: true, message: '请输入配置值', trigger: 'blur' }],
}

async function load() {
  loading.value = true
  try {
    const data = await listConfigs()
    list.value = Array.isArray(data) ? data : []
  } catch {
    // 请求层已提示失败原因，保留上一次的配置列表
  } finally {
    loading.value = false
  }
}

function openDialog(row) {
  Object.assign(form, {
    config_key: row.config_key,
    config_value: row.config_value ?? '',
    remark: row.remark || '',
  })
  dialogVisible.value = true
}

async function submit() {
  try {
    await formRef.value.validate()
  } catch {
    return
  }

  submitLoading.value = true
  try {
    await updateConfig(form.config_key, form.config_value)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    load()
  } catch {
    // 接口错误由请求层提示，弹窗保持打开
  } finally {
    submitLoading.value = false
  }
}

load()
</script>

<style scoped>
.field-hint {
  margin-top: 4px;
  font-size: 12px;
  color: #909399;
}
</style>
