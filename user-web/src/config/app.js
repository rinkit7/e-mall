/**
 * 应用级开关与本地存储键
 * 接口口径不在这里（见 src/config/api.js），这里只放前端自身的行为配置。
 */

/**
 * 演示数据降级开关。真实联调时在启动 Vite 前设置 VITE_USE_MOCK=false。
 */
export const MOCK_FALLBACK = import.meta.env.VITE_USE_MOCK !== 'false'

/** 购物车勾选状态的存储键前缀（design.md：勾选由前端按设备和登录账号保存） */
export const CART_SELECTION_PREFIX = 'emall_cart_checked_'

/** Mock 模式下的当前登录用户（切换演示账号用） */
export const MOCK_USER_KEY = 'emall_mock_user_id'
