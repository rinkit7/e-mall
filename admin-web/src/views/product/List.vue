<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input
          v-model="query.keyword"
          placeholder="搜索商品名称"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <el-tree-select
          v-model="query.category_id"
          placeholder="全部分类"
          :data="categories"
          :props="{ label: 'name', value: 'id', children: 'children' }"
          check-strictly
          clearable
          style="width: 190px"
        />
        <el-select v-model="query.status" placeholder="状态" clearable style="width: 120px">
          <el-option label="上架" value="ON_SALE" />
          <el-option label="下架" value="OFF_SALE" />
        </el-select>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="reset">重置</el-button>
        <div class="spacer"></div>
        <el-button type="primary" :disabled="detailLoading" @click="openDialog()">新增商品</el-button>
      </div>

      <el-table :data="list" v-loading="loading || detailLoading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column label="封面" width="80">
          <template #default="{ row }">
            <el-image
              v-if="row.cover_url"
              :src="row.cover_url"
              style="width: 48px; height: 48px; border-radius: 4px"
              fit="cover"
            >
              <template #error>
                <span class="text-muted">无图</span>
              </template>
            </el-image>
            <span v-else class="text-muted">无</span>
          </template>
        </el-table-column>
        <el-table-column prop="name" label="商品名称" min-width="180" show-overflow-tooltip />
        <el-table-column label="分类" min-width="120">
          <template #default="{ row }">
            {{ categoryNameMap.get(row.category_id) || `#${row.category_id}` }}
          </template>
        </el-table-column>
        <el-table-column label="价格" width="150">
          <template #default="{ row }">
            <span>{{ formatPrice(row.price_cent) }}</span>
            <span v-if="row.original_price_cent != null" class="origin-price">
              {{ formatPrice(row.original_price_cent) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="stock_quantity" label="库存" width="90" />
        <el-table-column prop="sales_count" label="销量" width="90" />
        <el-table-column prop="status" label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="PRODUCT_STATUS[row.status]?.type">
              {{ PRODUCT_STATUS[row.status]?.text || row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">编辑</el-button>
            <el-button
              link
              :type="row.status === 'ON_SALE' ? 'warning' : 'success'"
              @click="toggleStatus(row)"
            >
              {{ row.status === 'ON_SALE' ? '下架' : '上架' }}
            </el-button>
            <el-tooltip
              :disabled="row.status !== 'ON_SALE'"
              content="请先下架商品再删除"
              placement="top"
            >
              <span>
                <el-button
                  link
                  type="danger"
                  :disabled="row.status === 'ON_SALE'"
                  @click="remove(row)"
                >
                  删除
                </el-button>
              </span>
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

    <el-dialog
      v-model="dialogVisible"
      :title="form.id ? '编辑商品' : '新增商品'"
      width="560px"
      @close="onDialogClose"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="商品名称" prop="name">
          <el-input v-model="form.name" maxlength="100" show-word-limit placeholder="请输入商品名称" />
        </el-form-item>
        <el-form-item label="分类" prop="category_id">
          <el-tree-select
            v-model="form.category_id"
            placeholder="请选择分类（含二三级）"
            :data="categories"
            :props="{ label: 'name', value: 'id', children: 'children' }"
            check-strictly
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="售价（元）" prop="priceYuan">
          <el-input-number v-model="form.priceYuan" :min="0" :precision="2" :step="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="划线价（元）">
          <el-input-number
            v-model="form.originalPriceYuan"
            :min="0"
            :precision="2"
            :step="1"
            :value-on-clear="null"
            placeholder="留空表示无划线价"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="库存" prop="stock_quantity">
          <el-input-number v-model="form.stock_quantity" :min="0" :precision="0" style="width: 100%" />
          <div v-if="form.id" class="field-hint">
            仅当修改数值时才会更新库存，避免覆盖期间订单扣减；日常调库建议前往库存管理。
          </div>
        </el-form-item>
        <el-form-item label="封面地址">
          <el-input v-model="form.cover_url" maxlength="255" placeholder="图片 URL（选填）" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="商品描述" />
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
import { computed, nextTick, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  createProduct,
  deleteProduct,
  getProduct,
  listCategories,
  listProducts,
  updateProduct,
  updateProductStatus,
} from '@/api'
import { usePagedList } from '@/composables/usePagedList'
import {
  buildCategoryNameMap,
  buildProductSavePayload,
  createLatestRequestGuard,
} from '@/utils/domain'
import { centToYuan, formatPrice, PRODUCT_STATUS } from '@/utils/format'

const categories = ref([])
const categoryNameMap = computed(() => buildCategoryNameMap(categories.value))

const {
  loading,
  list,
  total,
  query,
  load: loadProductPage,
  search,
  reset,
  onPageChange,
  onSizeChange,
} = usePagedList(listProducts, { keyword: '', category_id: null, status: '' })

const dialogVisible = ref(false)
const detailLoading = ref(false)
const submitLoading = ref(false)
const formRef = ref()
const originalStock = ref(null)
const originalCoverUrl = ref('')
const dialogGuard = createLatestRequestGuard()

const emptyForm = () => ({
  id: null,
  name: '',
  category_id: null,
  priceYuan: 0,
  originalPriceYuan: null,
  stock_quantity: 0,
  cover_url: '',
  description: '',
})
const form = reactive(emptyForm())

const rules = {
  name: [{ required: true, message: '请输入商品名称', trigger: 'blur' }],
  category_id: [{ required: true, message: '请选择分类', trigger: 'change' }],
  priceYuan: [{ required: true, message: '请输入售价', trigger: 'change' }],
}

async function loadCategoriesTree() {
  const data = await listCategories()
  categories.value = Array.isArray(data) ? data : []
}

async function loadAll() {
  // 分类树单独失败不应连带阻断商品列表，两个请求各自提示
  await Promise.allSettled([loadProductPage(), loadCategoriesTree()])
}

function onDialogClose() {
  dialogGuard.invalidate()
  detailLoading.value = false
}

async function openDialog(row = null) {
  const token = dialogGuard.next()
  if (!row) {
    detailLoading.value = false
    Object.assign(form, emptyForm())
    originalStock.value = null
    originalCoverUrl.value = ''
    dialogVisible.value = true
    nextTick(() => formRef.value?.clearValidate())
    return
  }

  detailLoading.value = true
  try {
    const d = await getProduct(row.id)
    if (!dialogGuard.isCurrent(token)) return
    Object.assign(form, emptyForm())
    originalStock.value = d.stock_quantity ?? 0
    originalCoverUrl.value = (d.cover_url || '').trim()
    Object.assign(form, {
      id: d.id,
      name: d.name || '',
      category_id: d.category_id ?? null,
      priceYuan: centToYuan(d.price_cent) ?? 0,
      originalPriceYuan: centToYuan(d.original_price_cent),
      stock_quantity: d.stock_quantity ?? 0,
      cover_url: d.cover_url || '',
      description: d.description || '',
    })
    dialogVisible.value = true
    nextTick(() => formRef.value?.clearValidate())
  } catch {
    // 详情拉取失败时不打开弹窗，避免用空表单覆盖原商品
    if (dialogGuard.isCurrent(token)) dialogVisible.value = false
  } finally {
    if (dialogGuard.isCurrent(token)) {
      detailLoading.value = false
    }
  }
}

async function submit() {
  try {
    await formRef.value.validate()
  } catch {
    return
  }

  submitLoading.value = true
  try {
    const isEdit = Boolean(form.id)
    const payload = buildProductSavePayload(form, {
      isEdit,
      originalStock: originalStock.value,
      originalCoverUrl: originalCoverUrl.value,
    })
    if (isEdit) {
      await updateProduct(form.id, payload)
    } else {
      await createProduct(payload)
    }
    ElMessage.success('保存成功')
    dialogVisible.value = false
    loadProductPage()
  } catch {
    // 接口错误由请求层提示，弹窗保持打开以便修正后重试
  } finally {
    submitLoading.value = false
  }
}

async function toggleStatus(row) {
  const next = row.status === 'ON_SALE' ? 'OFF_SALE' : 'ON_SALE'
  try {
    await updateProductStatus(row.id, next)
  } catch {
    return
  }
  ElMessage.success(next === 'ON_SALE' ? '已上架' : '已下架')
  loadProductPage()
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(`确认删除商品「${row.name}」？`, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    await deleteProduct(row.id)
  } catch {
    return
  }
  ElMessage.success('删除成功')
  loadProductPage()
}

loadAll()
</script>

<style scoped>
.origin-price {
  margin-left: 6px;
  font-size: 12px;
  color: #909399;
  text-decoration: line-through;
}
.field-hint {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.4;
  color: #909399;
}
</style>
