import { reactive, ref } from 'vue'
// 用相对路径而不是 @ 别名，便于 node --test 直接导入本模块做行为测试
import { clampPageSize } from '../utils/domain.js'

/**
 * 通用分页列表 Composable：
 * - 内置请求序号防竞态，仅采纳最新一次请求结果；
 * - 查询、重置与修改每页条数时自动回到第 1 页；
 * - page_size 遵循后端上限（默认 50）；
 * - 请求失败时保留上一次列表并返回 null，不把异常抛给事件处理器。
 *
 * 失败提示的前提：本函数不弹提示，默认假定 fetcher 不是 silent 调用，
 * 由 src/api/request.js 统一用 ElMessage 报错。若传入的是 `silent: true`
 * 的 fetcher（如 Stock.vue 的 listConfigs、订单页 loadPendingCount、看板统计），
 * 失败不会有任何提示，调用方需自行补一次提示。
 */
export function usePagedList(fetcher, initialFilters = {}, options = {}) {
  const maxPageSize = options.maxPageSize ?? 50
  const defaultPageSize = clampPageSize(options.pageSize ?? 10, maxPageSize)

  const loading = ref(false)
  const list = ref([])
  const total = ref(0)
  const query = reactive({
    page: 1,
    page_size: defaultPageSize,
    ...initialFilters,
  })

  let requestSeq = 0

  async function load() {
    const seq = ++requestSeq
    loading.value = true
    try {
      const data = await fetcher({
        ...query,
        page_size: clampPageSize(query.page_size, maxPageSize),
      })
      if (seq !== requestSeq) return null
      list.value = data?.list || []
      total.value = Number(data?.total ?? 0)
      return data
    } catch {
      // 失败提示由请求层负责，前提见文件头注释：fetcher 不能是 silent 调用。
      // 这里吞掉异常：load/search/reset/翻页都直接绑定在模板事件上，再抛会变成未处理的
      // Promise rejection；同时保留上一次的列表与总数，避免一次抖动把表格清空。
      return null
    } finally {
      if (seq === requestSeq) {
        loading.value = false
      }
    }
  }

  function search() {
    query.page = 1
    return load()
  }

  function reset() {
    for (const [key, value] of Object.entries(initialFilters)) {
      query[key] = value
    }
    query.page = 1
    return load()
  }

  function onPageChange(page) {
    query.page = page
    return load()
  }

  function onSizeChange(size) {
    query.page_size = clampPageSize(size, maxPageSize)
    query.page = 1
    return load()
  }

  return {
    loading,
    list,
    total,
    query,
    load,
    search,
    reset,
    onPageChange,
    onSizeChange,
  }
}
