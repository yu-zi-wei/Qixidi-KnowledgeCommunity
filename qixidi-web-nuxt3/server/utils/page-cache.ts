/**
 * SSR 页面缓存（只缓存匿名访客的公共页面，只在生产环境启用）
 *
 * 为什么不用 routeRules 的 swr：那条规则不区分登录态，会把某个用户的「已赞 / 已收藏 / 作者才有的按钮」
 * 缓存给所有人。这里自己做一层，规则更明确：
 * - 只缓存不带登录 cookie 的 GET / HEAD 请求，且只缓存 200 响应
 * - 过期前直接回缓存；过期后先把旧页面给出去，再在后台渲染一次刷新（同一页面同时只刷一次）
 * - 缓存键只认白名单里的地址栏参数，?utm_source= 之类的杂项参数不会把缓存打散
 * - 条目数封顶，最久没用的先淘汰
 *
 * 这个文件不依赖 h3 / Nitro，方便单测；middleware 负责「读」，plugin 的 render:response 钩子负责「写」
 */

export interface PageCacheRule {
  /** 精确匹配的路径 */
  path?: string
  /** 前缀匹配（详情页这类带 id 的路径） */
  prefix?: string
  /** 新鲜期（毫秒）：超过后进入「先回旧的、后台刷新」 */
  maxAge: number
}

/** 最多把旧页面回多久：超过这个时长（后台刷新一直失败）就丢弃，改为现场渲染 */
export const PAGE_CACHE_MAX_STALE_MS = 24 * 60 * 60 * 1000
const MAX_ENTRIES = 200
/** 参与缓存键的地址栏参数（会影响页面内容的那些） */
const QUERY_WHITELIST = ['id', 'groupId', 'groupingId', 'page', 'month', 'albumId', 'label', 'author', 'search', 'tab']

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE

// 列表页内容变得勤（发新文章就该出现），新鲜期 1 分钟；详情页内容基本不变，5 分钟
const RULES: PageCacheRule[] = [
  { path: '/', maxAge: MINUTE },
  { path: '/latest', maxAge: MINUTE },
  { path: '/featured', maxAge: MINUTE },
  { prefix: '/category/', maxAge: MINUTE },
  { path: '/time-notes', maxAge: MINUTE },
  { path: '/reading-essays', maxAge: MINUTE },
  { path: '/album', maxAge: MINUTE },
  { prefix: '/user-home/', maxAge: MINUTE },
  { path: '/archive', maxAge: 5 * MINUTE },
  { path: '/friend-link', maxAge: 5 * MINUTE },
  { path: '/users', maxAge: 5 * MINUTE },
  { prefix: '/articles/', maxAge: 5 * MINUTE },
  { prefix: '/time-notes/', maxAge: 5 * MINUTE },
  { prefix: '/reading-essays/', maxAge: 5 * MINUTE },
  { prefix: '/public/', maxAge: 5 * MINUTE },
  { path: '/label', maxAge: HOUR },
  { path: '/tool', maxAge: HOUR },
  { path: '/changelog', maxAge: HOUR },
  { prefix: '/regarding/', maxAge: HOUR }
]

interface CacheEntry {
  html: string
  fetchedAt: number
}

export type PageCacheLookup = { state: 'miss' } | { state: 'fresh' | 'stale'; html: string }

const entries = new Map<string, CacheEntry>()
const revalidating = new Set<string>()

/** 路径（不带参数、无结尾斜杠）命中的缓存规则 */
export const matchPageCacheRule = (pathname: string): PageCacheRule | null =>
  RULES.find(rule => (rule.path ? rule.path === pathname : rule.prefix !== undefined && pathname.startsWith(rule.prefix))) ?? null

/** 缓存键：路径 + 白名单参数（按固定顺序，同一页面的各种参数排列得到同一个键） */
export const buildPageCacheKey = (pathname: string, query: Record<string, unknown>) => {
  const params = new URLSearchParams()
  for (const key of QUERY_WHITELIST) {
    const value = query[key]
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const search = params.toString()
  return search ? `${pathname}?${search}` : pathname
}

export const lookupPage = (key: string, maxAgeMs: number, now: number = Date.now()): PageCacheLookup => {
  const entry = entries.get(key)
  if (!entry) return { state: 'miss' }
  const age = now - entry.fetchedAt
  if (age < maxAgeMs) return { state: 'fresh', html: entry.html }
  if (age < PAGE_CACHE_MAX_STALE_MS) return { state: 'stale', html: entry.html }
  entries.delete(key)
  return { state: 'miss' }
}

export const storePage = (key: string, html: string, now: number = Date.now()) => {
  // 重新放到队尾：最近写入 / 命中的最后淘汰
  entries.delete(key)
  entries.set(key, { html, fetchedAt: now })
  if (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value
    if (oldest !== undefined) entries.delete(oldest)
  }
}

/** 领取某个页面的后台刷新权；同一个页面同时只刷一次 */
export const claimPageRevalidate = (key: string) => {
  if (revalidating.has(key)) return false
  revalidating.add(key)
  return true
}

export const releasePageRevalidate = (key: string) => {
  revalidating.delete(key)
}

/** 清空缓存（单测用） */
export const clearPageCache = () => {
  entries.clear()
  revalidating.clear()
}
