import { reactive, ref } from 'vue'
// 用相对路径而不是 @ 别名，便于 node --test 直接导入本模块做行为测试
import { clampPageSize } from '../utils/domain.js'

/**
 * 通用分页列表 Composable：
 * - 内置请求序号防竞态，仅采纳最新一次请求结果；
 * - 查询、重置与修改每页条数时自动回到第 1 页；
 * - page_size 遵循后端上限（默认 50）；
 * - 请求失败时保留上一次列表并返回 null，不把异常抛给事件处理器。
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
      // 请求层已经用 ElMessage 提示过失败原因。这里吞掉异常：
      // load/search/reset/翻页都直接绑定在模板事件上，再抛会变成未处理的 Promise rejection，
      // 同时保留上一次的列表与总数，避免一次抖动把表格清空。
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
