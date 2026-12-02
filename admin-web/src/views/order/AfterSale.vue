<template>
  <div class="page">
    <el-card shadow="never">
      <div class="page-toolbar">
        <el-select v-model="query.status" placeholder="售后状态" clearable style="width: 150px">
          <el-option v-for="(v, k) in AFTER_SALE_STATUS" :key="k" :label="v.text" :value="k" />
        </el-select>
        <el-button type="primary" :loading="loading" @click="search">查询</el-button>
        <el-button @click="reset">重置</el-button>
        <div class="spacer"></div>
        <el-tag v-if="pendingCount !== null" type="warning" effect="plain">
          待审核 {{ pendingCount }} 笔
        </el-tag>
      </div>

      <el-table :data="list" v-loading="loading" border stripe>
        <el-table-column prop="id" label="ID" width="60" />
        <el-table-column prop="order_no" label="订单号" min-width="200" />
        <el-table-column prop="refunded_amount_cent" label="退款金额" width="110" align="right">
          <!-- 只有已退款的记录才有金额；待审核/已驳回显示「—」，避免被读成「退了 0 元」 -->
          <template #default="{ row }">
            {{ row.status === 'REFUNDED' ? formatPrice(row.refunded_amount_cent) : '—' }}
          </template>
        </el-table-column>
        <el-table-column prop="reason" label="申请原因" min-width="180" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="AFTER_SALE_STATUS[row.status]?.type">
              {{ AFTER_SALE_STATUS[row.status]?.text || row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="申请时间" width="165">
          <template #default="{ row }">{{ formatTime(row.created_at) }}</template>
        </el-table-column>
        <el-table-column prop="resolved_at" label="处理时间" width="165">
          <template #default="{ row }">{{ formatTime(row.resolved_at) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <template v-if="canResolveAfterSale(row.status)">
              <el-button
                link
                type="primary"
                :loading="resolvingId === row.id && resolvingStatus === 'REFUNDED'"
                :disabled="resolvingId !== null"
                @click="approve(row)"
              >
                同意退款
              </el-button>
              <el-button
                link
                type="danger"
                :loading="resolvingId === row.id && resolvingStatus === 'REJECTED'"
                :disabled="resolvingId !== null"
                @click="reject(row)"
              >
                驳回
              </el-button>
            </template>
            <el-tooltip v-else :content="afterSaleActionHint(row.status)" placement="top">
              <span class="btn-disabled-wrap">
                <el-button link type="info" disabled>已处理</el-button>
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
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { listAfterSales, resolveAfterSale } from '@/api'
import { usePagedList } from '@/composables/usePagedList'
import { AFTER_SALE_RESOLVE_STATUS, afterSaleActionHint, canResolveAfterSale } from '@/utils/domain'
import { AFTER_SALE_STATUS, formatPrice, formatTime } from '@/utils/format'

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
} = usePagedList(listAfterSales, { status: '' })

const pendingCount = ref(null)

/** 待审核笔数：单独取一次总数，失败时保持「—」不干扰列表 */
async function loadPendingCount() {
  try {
    const data = await listAfterSales({ status: 'PENDING', page: 1, page_size: 1 }, { silent: true })
    pendingCount.value = Number(data?.total ?? 0)
  } catch {
    pendingCount.value = null
  }
}

/**
 * 审核进行中的行：同一时刻只允许一条记录处于提交状态。
 * 不做这层限制时，连点「同意退款」会发出两次 POST，第二次虽然幂等返回同一结果，
 * 但两次成功提示与两次列表刷新会让执行人误以为处理了两笔。
 */
const resolvingId = ref(null)
const resolvingStatus = ref('')

async function submitResolve(row, status) {
  resolvingId.value = row.id
  resolvingStatus.value = status
  try {
    const result = await resolveAfterSale(row.id, status)
    ElMessage.success(
      status === AFTER_SALE_RESOLVE_STATUS.REFUNDED
        ? `已退款 ${formatPrice(result?.refunded_amount_cent)}`
        : '已驳回'
    )
    // 成功后再刷新：失败时保留原列表与总数，避免一次失败把待审核记录刷没
    await Promise.all([load(), loadPendingCount()])
  } catch {
    // 请求层已用 ElMessage 提示失败原因（改判 40003、记录不存在 40401 等）
  } finally {
    resolvingId.value = null
    resolvingStatus.value = ''
  }
}

async function approve(row) {
  try {
    await ElMessageBox.confirm(
      `确认对订单 ${row.order_no} 执行全额模拟退款？退款金额按原订单实付金额计算，` +
        '处理后买家会收到一条「售后已处理」通知，结论不可更改。',
      '同意退款',
      { type: 'warning', confirmButtonText: '确认退款', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  await submitResolve(row, AFTER_SALE_RESOLVE_STATUS.REFUNDED)
}

async function reject(row) {
  try {
    await ElMessageBox.confirm(
      `确认驳回订单 ${row.order_no} 的售后申请？驳回后该订单不可再次申请，` +
        '买家会收到一条「售后已处理」通知，结论不可更改。',
      '驳回申请',
      { type: 'warning', confirmButtonText: '确认驳回', cancelButtonText: '取消' }
    )
  } catch {
    return
  }
  await submitResolve(row, AFTER_SALE_RESOLVE_STATUS.REJECTED)
}

load()
loadPendingCount()
</script>

<style scoped>
.btn-disabled-wrap {
  display: inline-block;
  margin-left: 8px;
}
</style>
