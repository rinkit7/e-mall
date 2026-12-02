import { yuanToCent } from './format.js'

/** 后端分类状态为整数 1（启用）/ 0（停用），兼容历史字符串 */
export function normalizeCategoryStatus(status) {
  if (status === 'ENABLED' || status === 1 || status === '1') return 1
  return 0
}

/** 构造符合 Dtos.CategorySaveRequest 的请求体（顶级父级必须为 0） */
export function normalizeCategoryPayload(form) {
  const parentId = form?.parent_id === null || form?.parent_id === undefined || form?.parent_id === ''
    ? 0
    : Number(form.parent_id)
  const iconUrl = typeof form?.icon_url === 'string' ? form.icon_url.trim() : ''
  return {
    name: (form?.name || '').trim(),
    parent_id: Number.isFinite(parentId) ? parentId : 0,
    icon_url: iconUrl || null,
    sort: Number(form?.sort ?? 0),
    status: normalizeCategoryStatus(form?.status),
  }
}

/**
 * 克隆分类树并禁用当前编辑分类及其所有子孙节点，
 * 避免提交与后端 CategoryService.validateParent 冲突的环形父级。
 */
export function buildCategoryTreeOptions(tree, disabledId = null) {
  if (!Array.isArray(tree)) return []

  const cloneNodes = (nodes, parentDisabled) =>
    nodes.map((node) => {
      const isDisabled = parentDisabled || (disabledId !== null && disabledId !== undefined && node.id === disabledId)
      const children = Array.isArray(node.children) && node.children.length
        ? cloneNodes(node.children, isDisabled)
        : []
      return {
        ...node,
        disabled: isDisabled,
        children,
      }
    })

  return cloneNodes(tree, false)
}

/** 递归构建 category_id -> 分类名称 映射，覆盖多级分类 */
export function buildCategoryNameMap(tree) {
  const map = new Map()
  if (!Array.isArray(tree)) return map

  const walk = (nodes) => {
    for (const node of nodes) {
      if (node && node.id !== undefined && node.id !== null) {
        map.set(node.id, node.name || '')
      }
      if (Array.isArray(node?.children) && node.children.length) {
        walk(node.children)
      }
    }
  }

  walk(tree)
  return map
}

/**
 * 构造符合 Dtos.ProductSaveRequest 的请求体：
 * - 编辑时省略 status，避免覆盖其他管理员的上下架操作；
 * - 编辑时省略 images，避免重复清空/重建图库；
 * - 编辑时仅当库存确实被管理员改动才传 stock_quantity，避免把期间订单扣减的库存加回；
 * - 编辑时仅当封面地址改动才传 cover_url（清空时传空串 "" 显式清除，未改时省略保留原封面与图库）。
 */
export function buildProductSavePayload(
  form,
  { isEdit = false, originalStock = null, originalCoverUrl = null } = {}
) {
  const trimmedCover = typeof form?.cover_url === 'string' ? form.cover_url.trim() : ''
  const prevCover = typeof originalCoverUrl === 'string' ? originalCoverUrl.trim() : ''
  const hasOriginalPrice =
    form?.originalPriceYuan !== null &&
    form?.originalPriceYuan !== undefined &&
    form?.originalPriceYuan !== ''

  const payload = {
    name: (form?.name || '').trim(),
    category_id: form?.category_id,
    price_cent: yuanToCent(form?.priceYuan),
    original_price_cent: hasOriginalPrice ? yuanToCent(form.originalPriceYuan) : null,
    description: form?.description ?? '',
  }

  if (isEdit) {
    if (trimmedCover !== prevCover) {
      payload.cover_url = trimmedCover
    }
    if (
      form?.stock_quantity !== null &&
      form?.stock_quantity !== undefined &&
      form.stock_quantity !== originalStock
    ) {
      payload.stock_quantity = Number(form.stock_quantity)
    }
  } else {
    payload.cover_url = trimmedCover || null
    payload.stock_quantity = Number(form?.stock_quantity ?? 0)
    payload.status = form?.status || 'ON_SALE'
  }

  return payload
}

/** 校验库存调整目标值：禁止空值静默转 0，允许显式输入 0 与正整数 */
export function parseTargetStock(value) {
  if (value === null || value === undefined || value === '') {
    return { valid: false, message: '请输入目标库存' }
  }
  const num = Number(value)
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
    return { valid: false, message: '目标库存必须为非负整数' }
  }
  return { valid: true, value: num }
}

/** 看板总览空状态，刷新失败时用于清空旧快照 */
export function createEmptyOverviewStats() {
  return {
    user_count: null,
    today_new_user_count: null,
    product_count: null,
    on_sale_count: null,
    off_sale_count: null,
    low_stock_count: null,
    category_count: null,
    address_count: null,
    today_sales_amount_cent: null,
    today_order_count: null,
  }
}

/**
 * 弹窗/详情异步操作最新序号守卫：
 * 每次打开新增、切换编辑或关闭弹窗都推进序号，丢弃迟到的旧详情响应。
 */
export function createLatestRequestGuard() {
  let seq = 0
  return {
    next() {
      seq += 1
      return seq
    },
    isCurrent(token) {
      return token === seq
    },
    invalidate() {
      seq += 1
    },
  }
}

/** 用户展示名：AdminUserVO 不含 username，按昵称/学号/手机号回退 */
export function getUserDisplayLabel(row) {
  if (row?.nickname) return row.nickname
  if (row?.student_no) return row.student_no
  if (row?.phone) return row.phone
  if (row?.id !== null && row?.id !== undefined) return `#${row.id}`
  return '该用户'
}

/**
 * 订单列表用户 ID 筛选：仅接受大于 0 的整数。
 * 清空、0、负数、小数和非数字一律返回 null，交给请求层剔除，避免后端 40001/400。
 */
export function normalizeUserIdFilter(value) {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  if (!Number.isInteger(num) || num <= 0) return null
  return num
}

/** 后端分页 page_size 上限为 50 */
export function clampPageSize(size, max = 50) {
  const n = Number(size)
  if (!Number.isFinite(n) || n < 1) return 10
  return Math.min(Math.floor(n), max)
}

/** 校验登录回跳地址，拒绝协议相对路径与循环跳回登录页 */
export function safeRedirectPath(redirect) {
  const target = Array.isArray(redirect) ? redirect[0] : redirect
  if (
    typeof target === 'string' &&
    target.startsWith('/') &&
    !target.startsWith('//') &&
    !target.startsWith('/login')
  ) {
    return target
  }
  return '/dashboard'
}

/** 承运方与运单号长度上限，与后端 AdminOrderController.ShipOrder 的 @Size(max = 64) 对齐 */
export const SHIP_FIELD_MAX_LENGTH = 64

/** 仅「待发货」订单允许录入物流；其余状态后端返回 40003 */
export function isShippableStatus(status) {
  return status === 'PENDING_SHIPMENT'
}

/**
 * 规范化并校验发货表单：两个字段去除首尾空白后均须为 1-64 字符。
 * 运单号保持字符串形态，避免前导零被数字转换吞掉。
 * 返回的 payload 可直接作为 POST /admin/orders/{id}/ship 的请求体。
 */
export function normalizeShipPayload(form) {
  const carrierName = typeof form?.carrier_name === 'string' ? form.carrier_name.trim() : ''
  const trackingNo = typeof form?.tracking_no === 'string' ? form.tracking_no.trim() : ''

  if (!carrierName) {
    return { valid: false, message: '请填写承运方', payload: null }
  }
  if (carrierName.length > SHIP_FIELD_MAX_LENGTH) {
    return { valid: false, message: `承运方不能超过 ${SHIP_FIELD_MAX_LENGTH} 个字符`, payload: null }
  }
  if (!trackingNo) {
    return { valid: false, message: '请填写运单号', payload: null }
  }
  if (trackingNo.length > SHIP_FIELD_MAX_LENGTH) {
    return { valid: false, message: `运单号不能超过 ${SHIP_FIELD_MAX_LENGTH} 个字符`, payload: null }
  }

  return { valid: true, message: '', payload: { carrier_name: carrierName, tracking_no: trackingNo } }
}

/** 售后审核的两个结论，与后端 AfterSaleService.resolve 接受的取值一致 */
export const AFTER_SALE_RESOLVE_STATUS = { REJECTED: 'REJECTED', REFUNDED: 'REFUNDED' }

/**
 * 仅「待审核」的售后申请允许审核；已驳回、已退款都表示已处理完结。
 * 后端对已完结记录的相同结论是幂等的，但改判会返回 40003，页面不该给出这个入口。
 */
export function canResolveAfterSale(status) {
  return status === 'PENDING'
}

/** 不可审核时操作列禁用按钮的提示文案 */
export function afterSaleActionHint(status) {
  if (status === 'REJECTED') return '已驳回，不可再审核'
  if (status === 'REFUNDED') return '已退款，不可再审核'
  return '当前状态不可审核'
}

/** 管理端消息字段长度上限，与后端 AdminMessageService 对齐 */
export const MESSAGE_TITLE_MAX_LENGTH = 128
export const MESSAGE_CONTENT_MAX_LENGTH = 500
export const MESSAGE_KEYWORD_MAX_LENGTH = 128

/**
 * 规范化并校验管理端定向发送消息表单：
 * - recipient_user_id 必须为正整数；
 * - title 去首尾空白后 1-128 字符；
 * - content 去首尾空白后 1-500 字符；
 * - 返回的 payload 仅包含契约允许的三个字段。
 */
export function normalizeAdminMessagePayload(form) {
  const recipientId = normalizeUserIdFilter(form?.recipient_user_id)
  if (recipientId === null) {
    return { valid: false, message: '请选择有效的接收用户', payload: null }
  }

  const title = typeof form?.title === 'string' ? form.title.trim() : ''
  if (!title) {
    return { valid: false, message: '请填写通知标题', payload: null }
  }
  if (title.length > MESSAGE_TITLE_MAX_LENGTH) {
    return {
      valid: false,
      message: `通知标题不能超过 ${MESSAGE_TITLE_MAX_LENGTH} 个字符`,
      payload: null,
    }
  }

  const content = typeof form?.content === 'string' ? form.content.trim() : ''
  if (!content) {
    return { valid: false, message: '请填写通知内容', payload: null }
  }
  if (content.length > MESSAGE_CONTENT_MAX_LENGTH) {
    return {
      valid: false,
      message: `通知内容不能超过 ${MESSAGE_CONTENT_MAX_LENGTH} 个字符`,
      payload: null,
    }
  }

  return {
    valid: true,
    message: '',
    payload: {
      recipient_user_id: recipientId,
      title,
      content,
    },
  }
}
