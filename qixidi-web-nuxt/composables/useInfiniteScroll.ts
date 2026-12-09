import type { Ref, ComputedRef } from 'vue'
import type { NuxtApp } from '#app'
import type { ArticleInfo } from '~/types'

interface UseInfiniteScrollOptions {
  // 数据获取函数
  fetchFn: (page: number) => Promise<{ rows: ArticleInfo[]; total: number }>
  // Store 键（用于区分不同页面，可以是 computed）
  storeKey: string | Ref<string> | ComputedRef<string>
  // 页面大小
  pageSize?: number
}

// Tab 切换页面路径：这些页面间切换时需要刷新数据
const tabPaths = ['/', '/featured', '/follow', '/latest']

function isTabNavigation(path: string): boolean {
  if (tabPaths.includes(path)) return true
  if (path.match(/^\/category\//)) return true
  return false
}

// 记录哪些 storeKey 应该在返回时使用缓存（从详情页返回）
const preserveCacheKeys = new Set<string>()

/**
 * 无限滚动 Hook
 * - 首屏第 1 页在 SSR 阶段预取，列表正文直接进 HTML（搜索引擎可见）；水合时沿用 payload，不重复请求
 * - 自动管理分页状态、触底加载
 * - 自动保存/恢复滚动位置
 * - 数据持久化到 Store
 * - 支持 storeKey 动态变化
 *
 * 首屏之后的刷新（切页签、切分类）仍走 initArticles()：每次都拿最新数据
 */
export const useInfiniteScroll = (options: UseInfiniteScrollOptions) => {
  const { fetchFn, storeKey, pageSize = 10 } = options

  const articlesStore = useArticlesStore()
  const nuxtApp = useNuxtApp()

  // 追加加载中
  const loadingMoreState = ref(false)

  // 计算当前的 storeKey（响应式）
  const currentStoreKey = computed(() => {
    return typeof storeKey === 'string' ? storeKey : storeKey.value
  })

  // ==================== 首屏第 1 页 ====================
  // key 用进入页面时的 storeKey（固定字符串）：之后切页签改了 storeKey 不会触发这里重新请求，由 initArticles() 负责
  const initialKey = currentStoreKey.value
  // 进入页面时是不是「从详情页返回」：是的话 store 里已加载的多页数据要原样保留，首屏不重新请求
  const restoringCachedList = !import.meta.server && preserveCacheKeys.has(initialKey)

  const { data: firstPage, status: firstPageStatus } = useLazyAsyncData(
    `infinite-scroll-first:${initialKey}`,
    () => fetchFn(1),
    {
      // 服务端总是预取；浏览器里只有需要全新加载时才取
      immediate: import.meta.server || !restoringCachedList,
      // 水合时用 payload 里 SSR 取到的结果；客户端导航进本页时不读旧缓存，拿最新数据
      getCachedData: (key: string, nuxtApp: NuxtApp) =>
        nuxtApp.isHydrating ? nuxtApp.payload.data[key] : undefined
    }
  )

  watch(firstPage, (page) => {
    if (!page) return
    articlesStore.replacePage(initialKey, page.rows || [], page.total || 0)
    // 同步触发：SSR 时服务端预取的结果一到位就写进 store，赶在渲染之前（默认的 pre 时机在服务端渲染之后才执行）
  }, { immediate: true, flush: 'sync' })

  // 从 Store 获取数据（响应式）
  const articles = computed(() => articlesStore.getArticles(currentStoreKey.value))
  const pageNum = computed(() => articlesStore.getPageNum(currentStoreKey.value))
  const total = computed(() => articlesStore.getTotal(currentStoreKey.value))
  const hasMore = computed(() => articlesStore.hasMore(currentStoreKey.value))

  // 首屏第 1 页还在路上时也算加载中：空态不闪、触底加载不抢跑
  const loadingMore = computed(
    () => loadingMoreState.value || firstPageStatus.value === 'pending'
  )

  // 判断是否已加载完所有数据
  const noMore = computed(() => {
    if (total.value === 0 && !loadingMore.value) return true
    return articles.value.length >= total.value && total.value > 0
  })

  /**
   * 恢复滚动位置（从详情页返回时）
   */
  const restoreScrollPosition = (key: string) => {
    nextTick(() => {
      const savedPosition = localStorage.getItem(`scroll-${key}`)
      if (savedPosition) {
        window.scrollTo({ top: Number(savedPosition), behavior: 'instant' })
      }
    })
  }

  /**
   * 加载更多文章
   */
  const loadMore = async () => {
    if (loadingMore.value || noMore.value) return

    loadingMoreState.value = true
    try {
      const nextPage = pageNum.value + 1
      const result = await fetchFn(nextPage)

      // 追加到 Store（Store 会自动更新 pageNum）
      articlesStore.appendArticles(currentStoreKey.value, result.rows, result.total)
    } catch (error) {
      console.error('加载文章失败:', error)
    } finally {
      loadingMoreState.value = false
    }
  }

  /**
   * 重新加载第 1 页（切页签 / 切分类时调用）
   * - 从详情页返回：保留 Store 里的缓存，只恢复滚动位置
   * - 其他场景：获取最新数据
   */
  const initArticles = async () => {
    if (loadingMoreState.value) return

    const key = currentStoreKey.value

    // 从详情页返回 → 使用缓存，恢复滚动位置
    if (preserveCacheKeys.has(key)) {
      preserveCacheKeys.delete(key)
      restoreScrollPosition(key)
      return
    }

    // 其他场景 → 获取最新数据
    loadingMoreState.value = true
    try {
      const result = await fetchFn(1)
      articlesStore.replacePage(key, result.rows, result.total)
    } catch (error) {
      console.error('加载文章失败:', error)
    } finally {
      loadingMoreState.value = false
    }
  }

  /**
   * 保存当前滚动位置
   */
  const saveScrollPosition = () => {
    if (import.meta.client) {
      localStorage.setItem(`scroll-${currentStoreKey.value}`, String(window.pageYOffset))
    }
  }

  /**
   * 监听滚动事件，自动保存位置
   */
  let scrollTimer: ReturnType<typeof setTimeout> | null = null
  const handleScroll = () => {
    if (scrollTimer) clearTimeout(scrollTimer)
    scrollTimer = setTimeout(() => {
      saveScrollPosition()
    }, 100) // 防抖，避免频繁保存
  }

  onMounted(() => {
    window.addEventListener('scroll', handleScroll, { passive: true })

    // 从详情页返回：首屏在 setup 里已经跳过请求，这里恢复滚动位置
    if (restoringCachedList) {
      preserveCacheKeys.delete(initialKey)
      restoreScrollPosition(initialKey)
    }
  })

  onBeforeUnmount(() => {
    window.removeEventListener('scroll', handleScroll)
    if (scrollTimer) clearTimeout(scrollTimer)
  })

  // 离开页面时：保存滚动位置，非 Tab 切换时标记保留缓存
  onBeforeRouteLeave((to) => {
    saveScrollPosition()
    if (!isTabNavigation(to.path)) {
      preserveCacheKeys.add(currentStoreKey.value)
    }
  })

  return {
    articles,
    pageNum,
    total,
    loadingMore,
    noMore,
    hasMore,
    loadMore,
    initArticles
  }
}
