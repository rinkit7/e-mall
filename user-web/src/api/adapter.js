/**
 * 真实接口 → Mock 的降级适配器
 *
 * 为什么需要：后端目前只实现了评价两个接口，其余模块没有实现。
 * 页面代码按真实接口写，调用时若后端不可用则降级到 Mock，保证页面始终可点。
 * 降级不会掩盖业务错误：调用方用 keepCodes 声明「这些码必须抛给页面」，
 * 例如提交评价的 40003（未收货/重复评价）必须让用户看到，不能被 Mock 吞掉。
 */
import { ref } from 'vue'
import { ApiError, isMockToken } from './http'
import { CODE } from '@/config/api'
import { MOCK_FALLBACK } from '@/config/app'

/** 当前页面数据是否来自 Mock（用于顶部「演示数据」提示，避免误以为已联调） */
export const usingMock = ref(false)
export const mockReason = ref('')

function markMock(reason) {
  usingMock.value = true
  mockReason.value = reason
}

/**
 * @param {Function} realCall 真实接口调用
 * @param {Function} mockCall Mock 实现
 * @param {{ keepCodes?: number[] }} [options] 必须向上抛出的业务码
 */
export async function withFallback(realCall, mockCall, options = {}) {
  if (!MOCK_FALLBACK) return realCall()

  const keepCodes = new Set(options.keepCodes || [])
  try {
    return await realCall()
  } catch (error) {
    const code = error instanceof ApiError ? error.code : null

    // 业务语义明确、页面需要展示的错误：原样抛出
    if (code !== null && keepCodes.has(code)) throw error

    // 朱的真实认证尚未交付，Mock token 访问受保护接口必然 40101；
    // 此时降级到 Mock，避免把用户踢回登录页形成死循环。
    if (code === CODE.UNAUTHORIZED && isMockToken()) {
      markMock('登录接口未交付，使用本地演示账号')
      return mockCall()
    }

    // 网络异常（-1 超时 / -2 断开）与 Vite 代理的 500（code 50000）都视为「后端没起来」，
    // 对使用者显示原因即可，不必暴露内部业务码。
    markMock(
      code === null || code < 0 || code >= 50000
        ? '后端未启动，使用本地演示数据'
        : `接口未就绪（${code}），使用本地演示数据`
    )
    return mockCall()
  }
}
