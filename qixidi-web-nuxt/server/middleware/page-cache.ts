import { defineEventHandler, getMethod, getQuery, getRequestHeader, setResponseHeader } from 'h3'
import { buildPageCacheKey, claimPageRevalidate, lookupPage, matchPageCacheRule, releasePageRevalidate } from '../utils/page-cache'

/**
 * SSR 页面缓存 —— 读。
 * 命中就直接返回缓存的 HTML，不再走 Nuxt 渲染（也就不打后端）；未命中放行，由 server/plugins/page-cache.ts 存档。
 * 规则与边界见 server/utils/page-cache.ts
 */
const REVALIDATE_HEADER = 'x-page-cache-revalidate'
// 开关取 runtimeConfig.ssrPageCache（nuxt.config 按构建环境给默认值；线上应急关闭用环境变量 NUXT_SSR_PAGE_CACHE=false）。
// 不能用 import.meta.prod 判断：Nitro 运行时里它是 undefined，缓存会永远不生效
const isEnabled = () => useRuntimeConfig().ssrPageCache === true

export default defineEventHandler((event) => {
  if (!isEnabled()) return
  try {
    const method = getMethod(event)
    if (method !== 'GET' && method !== 'HEAD') return

    const pathname = (event.path.split('?')[0] || '/').replace(/\/+$/, '') || '/'
    const rule = matchPageCacheRule(pathname)
    if (!rule) return

    // 登录用户的页面带个人状态（已赞 / 已收藏、只有作者才有的按钮），不读也不写缓存
    if (/(?:^|;\s*)auth=/.test(getRequestHeader(event, 'cookie') || '')) return

    const key = buildPageCacheKey(pathname, getQuery(event))
    // 交给 render:response 钩子存档
    event.context.pageCache = { key }

    // 后台刷新发出的内部请求：跳过缓存去渲染
    if (getRequestHeader(event, REVALIDATE_HEADER)) return

    const hit = lookupPage(key, rule.maxAge)
    if (hit.state === 'miss') return

    setResponseHeader(event, 'content-type', 'text/html; charset=utf-8')
    // 页面内容随登录态不同：任何中间缓存都必须按 Cookie 区分；浏览器每次回源确认
    setResponseHeader(event, 'vary', 'Cookie')
    setResponseHeader(event, 'cache-control', 'no-cache')
    // 排查用：fresh = 新鲜缓存直接返回，stale = 缓存已过期、先回旧页面并在后台刷新
    setResponseHeader(event, 'x-page-cache', hit.state)

    if (hit.state === 'stale' && claimPageRevalidate(key)) {
      // 过期：先把旧页面给出去，再在后台渲染一次刷新缓存
      globalThis
        .$fetch(event.path, { headers: { [REVALIDATE_HEADER]: '1' } })
        .catch(() => {})
        .finally(() => releasePageRevalidate(key))
    }

    return hit.html
  } catch {
    // 缓存逻辑出任何问题都不影响正常渲染
  }
})
