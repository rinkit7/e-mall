/**
 * 应用级开关与本地存储键
 * 接口口径不在这里（见 src/config/api.js），这里只放前端自身的行为配置。
 */

/**
 * 真实接口不可用时是否降级到 Mock。
 * - main 已实现：认证、地址、商品、评价
 * - 尚未合并到 main：购物车、订单、售后、消息
 * 因此开发/联调期保持 true，页面始终可点；后端就绪后页面代码不用改。
 * 启动时通过 VITE_USE_MOCK=false 关闭。
 */
export const MOCK_FALLBACK = import.meta.env.VITE_USE_MOCK !== 'false'

/** 购物车勾选状态的存储键前缀（design.md：勾选由前端按设备和登录账号保存） */
export const CART_SELECTION_PREFIX = 'emall_cart_checked_'

/** Mock 模式下的当前登录用户（切换演示账号用） */
export const MOCK_USER_KEY = 'emall_mock_user_id'
