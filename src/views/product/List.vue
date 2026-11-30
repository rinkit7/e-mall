<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-toolbar">
        <el-input v-model="query.keyword" placeholder="搜索商品名称" clearable style="width: 240px" @keyup.enter="load" />
        <el-tree-select v-model="query.category_id" placeholder="分类" :data="categories"
          :props="{ label: 'name', value: 'id', children: 'children' }" check-strictly clearable
          style="width: 180px" />
        <el-select v-model="query.status" placeholder="状态" clearable style="width: 120px">
          <el-option label="上架" value="ON_SALE" />
          <el-option label="下架" value="OFF_SALE" />
        </el-select>
        <el-button type="primary" @click="load">查询</el-button>
        <div class="spacer"></div>
        <el-button type="primary" @click="openDialog()">新增商品</el-button>
      </div>

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="70" />
        <el-table-column label="封面" width="80">
          <template #default="{ row }">
            <el-image v-if="row.cover_url" :src="row.cover_url" style="width: 48px; height: 48px" fit="cover" />
            <span v-else class="text-muted">无</span>
          </template>
        </el-table-column>
        <el-table-column prop="name" label="商品名称" min-width="160" />
        <el-table-column prop="price_cent" label="价格" width="110">
          <template #default="{ row }">{{ formatPrice(row.price_cent) }}</template>
        </el-table-column>
        <el-table-column prop="stock_quantity" label="库存" width="90" />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="PRODUCT_STATUS[row.status]?.type">{{ PRODUCT_STATUS[row.status]?.text || row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="创建时间" width="180">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">编辑</el-button>
            <el-button link :type="row.status === 'ON_SALE' ? 'warning' : 'success'" @click="toggleStatus(row)">
              {{ row.status === 'ON_SALE' ? '下架' : '上架' }}
            </el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination">
        <el-pagination background layout="total, sizes, prev, pager, next" :total="total"
          v-model:current-page="query.page" v-model:page-size="query.page_size" :page-sizes="[10, 20, 50]"
          @current-change="load" @size-change="load" />
      </div>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑商品' : '新增商品'" width="560px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="商品名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入商品名称" />
        </el-form-item>
        <el-form-item label="分类" prop="category_id">
          <el-tree-select v-model="form.category_id" placeholder="请选择分类（含二三级）"
            :data="categories" :props="{ label: 'name', value: 'id', children: 'children' }"
            check-strictly style="width: 100%" />
        </el-form-item>
        <el-form-item label="售价（元）" prop="priceYuan">
          <el-input-number v-model="form.priceYuan" :min="0" :precision="2" :step="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="划线价（元）">
          <el-input-number v-model="form.originalPriceYuan" :min="0" :precision="2" :step="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="库存" prop="stock_quantity">
          <el-input-number v-model="form.stock_quantity" :min="0" style="width: 100%" />
        </el-form-item>
        <el-form-item label="封面地址">
          <el-input v-model="form.cover_url" placeholder="图片 URL" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="商品描述" />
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
import { listProducts, listCategories, getProduct, saveProduct, updateProductStatus, deleteProduct } from '@/api'
import { formatPrice, formatTime, PRODUCT_STATUS } from '@/utils/format'

const loading = ref(false)
const list = ref([])
const categories = ref([])
const total = ref(0)
const query = reactive({ page: 1, page_size: 10, keyword: '', category_id: '', status: '' })

const dialogVisible = ref(false)
const formRef = ref()
// 保存详情接口的完整字段（status/images/skus 等列表不返回），提交时原样带回避免丢字段
const detail = ref(null)
// 记录打开表单时的库存，编辑提交时只有改动才带上，避免覆盖期间订单扣减的库存
const originalStock = ref(null)
const emptyForm = () => ({
  id: null, name: '', category_id: null, priceYuan: 0, originalPriceYuan: 0,
  stock_quantity: 0, cover_url: '', description: '',
})
const form = reactive(emptyForm())
const rules = {
  name: [{ required: true, message: '请输入商品名称', trigger: 'blur' }],
  category_id: [{ required: true, message: '请选择分类', trigger: 'change' }],
}

async function load() {
  loading.value = true
  try {
    const [p, c] = await Promise.all([listProducts(query), listCategories()])
    list.value = p.list || []
    total.value = p.total || 0
    categories.value = c || []
  } finally {
    loading.value = false
  }
}
async function openDialog(row) {
  Object.assign(form, emptyForm())
  detail.value = null
  originalStock.value = null
  if (row) {
    // 列表 VO 不含 description/original_price_cent/status/images/skus，
    // 必须拉详情接口再用它初始化表单，否则保存会清空这些字段
    const d = await getProduct(row.id)
    detail.value = d
    originalStock.value = d.stock_quantity
    Object.assign(form, {
      id: d.id,
      name: d.name,
      category_id: d.category_id,
      priceYuan: (d.price_cent || 0) / 100,
      originalPriceYuan: (d.original_price_cent || 0) / 100,
      stock_quantity: d.stock_quantity || 0,
      cover_url: d.cover_url || '',
      description: d.description || '',
    })
  }
  dialogVisible.value = true
}
async function submit() {
  await formRef.value.validate()
  const isEdit = !!form.id
  // 前端元转分，后端只认整数分；只提交后端 ProductSaveRequest 接受的字段
  const payload = {
    id: form.id,
    name: form.name,
    category_id: form.category_id,
    cover_url: form.cover_url,
    price_cent: Math.round(form.priceYuan * 100),
    original_price_cent: form.originalPriceYuan ? Math.round(form.originalPriceYuan * 100) : null,
    description: form.description,
    images: detail.value?.images || [],
  }
  if (isEdit) {
    // 编辑：不提交 status（后端空值跳过，避免覆盖他人上下架操作）；
    // stock_quantity 只有管理员主动改动时才提交，避免把期间订单扣减的库存加回
    if (form.stock_quantity !== originalStock.value) {
      payload.stock_quantity = form.stock_quantity
    }
  } else {
    // 新增：库存与状态走默认（后端 stock 缺省 0、status 缺省 ON_SALE）
    payload.stock_quantity = form.stock_quantity
  }
  await saveProduct(payload)
  ElMessage.success('保存成功')
  dialogVisible.value = false
  load()
}
async function toggleStatus(row) {
  const next = row.status === 'ON_SALE' ? 'OFF_SALE' : 'ON_SALE'
  await updateProductStatus(row.id, next)
  ElMessage.success(next === 'ON_SALE' ? '已上架' : '已下架')
  load()
}
async function remove(row) {
  await ElMessageBox.confirm(`确认删除商品「${row.name}」？`, '提示', { type: 'warning' })
  await deleteProduct(row.id)
  ElMessage.success('删除成功')
  load()
}
load()
</script>
