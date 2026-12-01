<template>
  <div class="page">
    <el-card shadow="never">
      <template #header>
        <div class="page-toolbar" style="margin: 0">
          <span>商品分类树</span>
          <div class="spacer"></div>
          <el-button type="primary" @click="openDialog()">新增分类</el-button>
        </div>
      </template>

      <el-table
        :data="tree"
        v-loading="loading"
        row-key="id"
        border
        default-expand-all
        :tree-props="{ children: 'children' }"
      >
        <el-table-column prop="name" label="分类名称" min-width="200" />
        <el-table-column prop="icon_url" label="图标" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <span v-if="row.icon_url">{{ row.icon_url }}</span>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="sort" label="排序" width="90" />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusMeta(row.status).type">
              {{ statusMeta(row.status).text }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">编辑</el-button>
            <el-button link type="primary" @click="openDialog(row, true)">新增子级</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑分类' : '新增分类'" width="480px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="分类名称" prop="name">
          <el-input v-model="form.name" maxlength="20" show-word-limit placeholder="请输入分类名称" />
        </el-form-item>
        <el-form-item label="上级分类">
          <el-tree-select
            v-model="form.parent_id"
            :data="parentOptions"
            :props="{ label: 'name', value: 'id', children: 'children', disabled: 'disabled' }"
            check-strictly
            clearable
            placeholder="不选则为顶级分类"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="图标地址">
          <el-input v-model="form.icon_url" maxlength="255" placeholder="选填，如 /icons/book.png" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" :max="999" :precision="0" />
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">启用</el-radio>
            <el-radio :value="0">停用</el-radio>
          </el-radio-group>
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
import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { createCategory, deleteCategory, listCategories, updateCategory } from '@/api'
import {
  buildCategoryTreeOptions,
  normalizeCategoryPayload,
  normalizeCategoryStatus,
} from '@/utils/domain'
import { CATEGORY_STATUS } from '@/utils/format'

const loading = ref(false)
const submitLoading = ref(false)
const tree = ref([])
const dialogVisible = ref(false)
const formRef = ref()

const emptyForm = () => ({
  id: null,
  name: '',
  parent_id: null,
  icon_url: '',
  sort: 0,
  status: 1,
})
const form = reactive(emptyForm())

const rules = {
  name: [{ required: true, message: '请输入分类名称', trigger: 'blur' }],
}

const parentOptions = computed(() => buildCategoryTreeOptions(tree.value, form.id))

function statusMeta(status) {
  return CATEGORY_STATUS[normalizeCategoryStatus(status)]
}

async function load() {
  loading.value = true
  try {
    const data = await listCategories()
    tree.value = Array.isArray(data) ? data : []
  } catch {
    // 请求层已提示失败原因，保留上一棵树
  } finally {
    loading.value = false
  }
}

function openDialog(row = null, asChild = false) {
  Object.assign(form, emptyForm())
  if (asChild && row) {
    form.parent_id = row.id
  } else if (row) {
    Object.assign(form, {
      id: row.id,
      name: row.name || '',
      parent_id: row.parent_id && row.parent_id !== 0 ? row.parent_id : null,
      icon_url: row.icon_url || '',
      sort: row.sort ?? 0,
      status: normalizeCategoryStatus(row.status),
    })
  }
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
    const payload = normalizeCategoryPayload(form)
    if (form.id) {
      await updateCategory(form.id, payload)
    } else {
      await createCategory(payload)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    load()
  } catch {
    // 接口错误由请求层提示，弹窗保持打开
  } finally {
    submitLoading.value = false
  }
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(`确认删除分类「${row.name}」？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    await deleteCategory(row.id)
  } catch {
    return
  }
  ElMessage.success('删除成功')
  load()
}

load()
</script>
