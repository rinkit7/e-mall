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

      <el-table :data="tree" v-loading="loading" row-key="id" border default-expand-all
        :tree-props="{ children: 'children', hasChildren: 'hasChildren' }">
        <el-table-column prop="name" label="分类名称" min-width="200" />
        <el-table-column prop="sort" label="排序" width="90" />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="Number(row.status) === 1 ? 'success' : 'info'">
              {{ Number(row.status) === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">编辑</el-button>
            <el-button link type="primary" @click="openDialog(row, true)">新增子级</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑分类' : '新增分类'" width="460px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="分类名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入分类名称" />
        </el-form-item>
        <el-form-item label="上级分类">
          <el-tree-select v-model="form.parent_id" :data="tree" :props="{ label: 'name', value: 'id' }"
            check-strictly clearable placeholder="不选则为顶级分类" style="width: 100%" />
        </el-form-item>
        <el-form-item label="排序">
          <el-input-number v-model="form.sort" :min="0" :max="999" />
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :label="1">启用</el-radio>
            <el-radio :label="0">停用</el-radio>
          </el-radio-group>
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
import { listCategories, saveCategory, deleteCategory } from '@/api'

const loading = ref(false)
const tree = ref([])
const dialogVisible = ref(false)
const formRef = ref()
// 状态用后端整数语义：1 启用 / 0 停用；顶级分类 parent_id 为 0
const form = reactive({ id: null, name: '', parent_id: 0, sort: 0, status: 1 })
const rules = { name: [{ required: true, message: '请输入分类名称', trigger: 'blur' }] }

async function load() {
  loading.value = true
  try {
    const data = await listCategories()
    tree.value = data || []
  } finally {
    loading.value = false
  }
}
function openDialog(row, asChild = false) {
  Object.assign(form, {
    id: row && !asChild ? row.id : null,
    name: asChild ? '' : row?.name || '',
    parent_id: asChild ? row?.id : (row?.parent_id ?? 0),
    sort: asChild ? 0 : row?.sort || 0,
    // 后端 category.status 是整数；兼容历史字符串值
    status: asChild ? 1 : normalizeStatus(row?.status),
  })
  dialogVisible.value = true
}
// 把后端状态统一成整数 1/0
function normalizeStatus(status) {
  if (status === 'ENABLED' || status === 1 || status === '1') return 1
  return 0
}
async function submit() {
  await formRef.value.validate()
  await saveCategory({
    ...form,
    parent_id: form.parent_id ?? 0,
    status: normalizeStatus(form.status),
  })
  ElMessage.success('保存成功')
  dialogVisible.value = false
  load()
}
async function remove(row) {
  await ElMessageBox.confirm(`确认删除分类「${row.name}」？`, '提示', { type: 'warning' })
  await deleteCategory(row.id)
  ElMessage.success('删除成功')
  load()
}
load()
</script>
