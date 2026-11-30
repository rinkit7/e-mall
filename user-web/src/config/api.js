/**
 * 用户端全局接口约定
 *
 * 所有接口口径集中在此，定稿变更时只改本文件与 src/api/http.js。
 * 依据：docs/api/user-web-assumptions.md
 */

/** 基础路径（朱：/api/v1，请求只写后半段如 /auth/login） */
export const API_BASE = '/api/v1'

/** token 在 localStorage 中的键名 */
export const TOKEN_KEY = 'emall_user_token'

/** 请求头与凭证前缀 */
export const TOKEN_HEADER = 'Authorization'
export const TOKEN_PREFIX = 'Bearer '

/** 登录后跳转时携带的 query 参数名 */
export const REDIRECT_QUERY = 'redirect'

/** 业务码（朱：业务码 = HTTP 状态码 × 100 + 序号） */
export const CODE = {
  SUCCESS: 0,
  PARAM_INVALID: 40001,
  BAD_CREDENTIALS: 40002, // 登录失败用这个，不是 40101
  RULE_REJECTED: 40003,
  UNAUTHORIZED: 40101,
  FORBIDDEN: 40301,
  ACCOUNT_DISABLED: 40302,
  NOT_FOUND: 40401,
  ALREADY_REGISTERED: 40901,
  STOCK_INSUFFICIENT: 40911, // 谢的 Mock 草案，待朱统一核对
  TOO_MANY_REQUESTS: 42901,
  SERVER_ERROR: 50001
}

/** 业务码兜底文案，后端 message 为空时使用 */
export const CODE_MESSAGE = {
  [CODE.PARAM_INVALID]: '参数不合法',
  [CODE.BAD_CREDENTIALS]: '账号或密码错误',
  [CODE.RULE_REJECTED]: '操作不符合规则',
  [CODE.UNAUTHORIZED]: '登录已过期，请重新登录',
  [CODE.FORBIDDEN]: '没有访问权限',
  [CODE.ACCOUNT_DISABLED]: '账号已被禁用',
  [CODE.NOT_FOUND]: '资源不存在',
  [CODE.ALREADY_REGISTERED]: '学号或手机号已注册',
  [CODE.STOCK_INSUFFICIENT]: '库存不足',
  [CODE.TOO_MANY_REQUESTS]: '操作过于频繁，请稍后再试',
  [CODE.SERVER_ERROR]: '服务异常，请稍后再试'
}

/** 分页（朱：{ list, total, page, page_size }，page 从 1 开始，上限 50） */
export const PAGE_SIZE_DEFAULT = 10
export const PAGE_SIZE_MAX = 50

/** 商品状态（朱：只有两种；售罄看 stock_quantity === 0，不是状态） */
export const PRODUCT_STATUS = {
  ON_SALE: 'ON_SALE',
  OFF_SALE: 'OFF_SALE'
}

export const PRODUCT_STATUS_TEXT = {
  [PRODUCT_STATUS.ON_SALE]: '在售',
  [PRODUCT_STATUS.OFF_SALE]: '已下架'
}

/** 订单状态（谢：沿用 schema 五种） */
export const ORDER_STATUS = {
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PENDING_SHIPMENT: 'PENDING_SHIPMENT',
  PENDING_RECEIPT: 'PENDING_RECEIPT',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED'
}

export const ORDER_STATUS_TEXT = {
  [ORDER_STATUS.PENDING_PAYMENT]: '待支付',
  [ORDER_STATUS.PENDING_SHIPMENT]: '待发货',
  [ORDER_STATUS.PENDING_RECEIPT]: '待收货',
  [ORDER_STATUS.COMPLETED]: '已完成',
  [ORDER_STATUS.CANCELLED]: '已取消'
}

/** 售后状态（谢：Mock 草案，未定稿） */
export const AFTER_SALE_STATUS = {
  PENDING: 'PENDING',
  REJECTED: 'REJECTED',
  REFUNDED: 'REFUNDED'
}

export const AFTER_SALE_STATUS_TEXT = {
  [AFTER_SALE_STATUS.PENDING]: '待审核',
  [AFTER_SALE_STATUS.REJECTED]: '已驳回',
  [AFTER_SALE_STATUS.REFUNDED]: '已退款'
}

/** 金额：整数分 → 展示字符串（朱：(v/100).toFixed(2)） */
export function formatCent(cent) {
  const n = Number(cent)
  return Number.isFinite(n) ? (n / 100).toFixed(2) : '0.00'
}

/** 商品是否售罄（由库存判断，不是状态字段） */
export function isSoldOut(product) {
  return Number(product?.stock_quantity) <= 0
}

/** 开发环境固定验证码（朱：不真发短信） */
export const DEV_SMS_CODE = '123456'
